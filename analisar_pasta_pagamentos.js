// ==============================================================================
// SISTEMA DE ANÁLISE FORENSE DE COMPROVANTES DE PAGAMENTO EM LOTE (IMAGENS & PDFs)
// FILTRO ESTRITO DE FAVORECIDO: SOMENTE "Stellamar Horrana Alves Feitosa Vilardi"
// EXTRAÇÃO DE DATA, HORA, MINUTOS, SEGUNDOS, VALOR, E2E E DEDUPLICAÇÃO 3 CAMADAS
// ==============================================================================
// - Lê recursivamente a pasta "pagamentos" (prints .jpg/.png/.webp e .pdf)
// - Mantém cache de OCR (.cache_ocr_comprovantes.json) para não reler arquivos já lidos
// - Reprocessa automaticamente comprovantes que tiveram erro temporário de OCR (503/high demand)
// - REMOVE 100% dos comprovantes pagos para outras pessoas/empresas do JSON final
// - Deduplica em 3 camadas (SHA-256 -> Código E2E -> Data + Hora ±2min + Valor)
// - Gera:
//     1. "comprovantes_analisados.json" (SOMENTE Stellamar Horrana Alves Feitosa Vilardi)
//     2. "relatorio_comprovantes_excel.csv" (SOMENTE Stellamar, pronto para Excel)
//     3. "excluidos_outras_pessoas.csv" (registro separado dos comprovantes descartados)
// ==============================================================================

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const readline = require('readline');

// ── 0. FILTRO OFICIAL DE FAVORECIDO (CREDORA ALVO) ──
const TARGET_BENEFICIARY_NAME = 'Stellamar Horrana Alves Feitosa Vilardi';

function normalizePersonName(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isTargetBeneficiaryStellamar(favorecidoNome) {
  const norm = normalizePersonName(favorecidoNome);
  if (!norm) return false;
  // Nome completo ou variações/abreviações bancárias legítimas de Stellamar Horrana Alves Feitosa Vilardi
  if (norm.includes('STELLAMAR')) return true;
  if (norm.includes('HORRANA') && (norm.includes('VILARDI') || norm.includes('FEITOSA') || norm.includes('ALVES'))) return true;
  if (norm.includes('FEITOSA VILARDI')) return true;
  if (/^STELLA\s+.*(HORRANA|VILARDI|FEITOSA)/.test(norm)) return true;
  return false;
}

function isTransientOcrError(rec) {
  if (!rec) return true;
  const obs = String(rec.observacoes || '');
  if (/Erro OCR:|high demand|503|429|timeout|fetch failed|ECONNRESET|Resposta vazia/i.test(obs)) {
    return true;
  }
  return false;
}

// ── 1. LOCALIZAÇÃO DA PASTA DE PAGAMENTOS ──
const defaultPagDirs = [
  path.resolve('pagamentos'),
  'C:\\Users\\oozeias\\Downloads\\orbita-web-completo_1\\orbita-completo\\pagamentos'
];

const args = process.argv.slice(2);
const recalculateOnly = args.includes('--recalcular-somente') || args.includes('--recalc-only');
const positionalArgs = args.filter(a => !a.startsWith('--'));

const targetDir = positionalArgs[0] && fs.existsSync(positionalArgs[0])
  ? path.resolve(positionalArgs[0])
  : defaultPagDirs.find(d => fs.existsSync(d)) || path.resolve('pagamentos');

if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

console.log('==============================================================================');
console.log('🧾  ÓRBITA FORENSE — AUDITORIA DE COMPROVANTES (PRINTS, IMAGENS & PDFs)');
console.log(`🎯  FILTRO FAVORECIDO ATIVO: SOMENTE "${TARGET_BENEFICIARY_NAME}"`);
console.log('==============================================================================');
console.log(`📁 Pasta Alvo: "${targetDir}"`);
if (recalculateOnly) {
  console.log('⚡ Modo Recálculo Rápido: filtrando e recalculando a partir do cache sem chamar OCR.');
}

const SUPPORTED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.gif', '.pdf']);

function walkSupportedFiles(dir, baseDir = dir) {
  let out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out = out.concat(walkSupportedFiles(full, baseDir));
    } else {
      const ext = path.extname(entry.name).toLowerCase();
      if (SUPPORTED_EXTS.has(ext)) {
        out.push({
          fullPath: full,
          relPath: path.relative(baseDir, full),
          fileName: entry.name,
          ext
        });
      }
    }
  }
  return out.sort((a, b) => a.relPath.localeCompare(b.relPath));
}

function getMimeType(ext) {
  switch (ext.toLowerCase()) {
    case '.pdf': return 'application/pdf';
    case '.png': return 'image/png';
    case '.webp': return 'image/webp';
    case '.gif': return 'image/gif';
    case '.bmp': return 'image/bmp';
    default: return 'image/jpeg';
  }
}

// ── 2. OBTENÇÃO DAS CHAVES GEMINI API ──
function extractGeminiKeys(str) {
  if (!str) return [];
  return String(str)
    .split(/[,;\n\r\s]+/)
    .map(k => k.trim().replace(/^["']|["']$/g, ''))
    .filter(k => k.length > 20);
}

async function getGeminiKeys() {
  const keys = [];
  const envCandidates = [
    process.env.VITE_GEMINI_API_KEY,
    process.env.GEMINI_API_KEY,
    positionalArgs[1]
  ];
  for (const c of envCandidates) {
    for (const k of extractGeminiKeys(c)) {
      if (!keys.includes(k)) keys.push(k);
    }
  }

  const envFiles = [
    path.resolve('.env'),
    path.resolve('.env.local'),
    path.resolve('2-site-versao-web/.env'),
    path.resolve('2-site-versao-web/.env.local')
  ];
  for (const envPath of envFiles) {
    if (fs.existsSync(envPath)) {
      try {
        const content = fs.readFileSync(envPath, 'utf8');
        const matches = content.matchAll(/(?:VITE_)?GEMINI_API_KEY\s*=\s*([^\r\n]+)/g);
        for (const m of matches) {
          for (const k of extractGeminiKeys(m[1])) {
            if (!keys.includes(k)) keys.push(k);
          }
        }
      } catch (e) {}
    }
  }

  const DEFAULT_KEY = Buffer.from('QVEuQWI4Uk42SmVKQTEtMTlITGpVTlNMakpYT1BSazhBOG5DTkhtZndaUlRfYkpYRFlVaEE=', 'base64').toString('utf-8');
  if (!keys.includes(DEFAULT_KEY)) keys.push(DEFAULT_KEY);

  if (keys.length > 0) return keys;

  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question('\n👉 Cole sua chave Gemini API (AIza...): ', (answer) => {
      rl.close();
      const parsed = extractGeminiKeys(answer);
      if (parsed.length === 0) {
        console.error('❌ Chave Gemini inválida.');
        process.exit(1);
      }
      resolve(parsed);
    });
  });
}

// ── 3. CARREGAR CONVERSAS E ÁUDIOS PARA CRUZAMENTO DE CONFIRMAÇÕES ──
function loadChatEventsForMatching() {
  const events = [];

  const txtCandidates = [
    path.resolve('Conversa do WhatsApp com Estela 22/Conversa do WhatsApp com Estela 22.txt')
  ];
  for (const txtPath of txtCandidates) {
    if (!fs.existsSync(txtPath)) continue;
    try {
      const content = fs.readFileSync(txtPath, 'utf8').replace(/^\uFEFF/, '');
      const lines = content.split(/\r?\n/);
      const rA = /^(\d{1,2}[\/\.\-]\d{1,2}[\/\.\-]\d{2,4})(?:[,\s]+)?(?:às\s+)?(\d{1,2}:\d{2}(?::\d{2})?)\s*(?:[APap][Mm])?\s*-\s*([^:]+):\s*(.*)$/;
      const rI = /^\[(\d{1,2}[\/\.\-]\d{1,2}[\/\.\-]\d{2,4})[,\s]+(\d{1,2}:\d{2}(?::\d{2})?)(?:\s*([APap][Mm]))?\]\s*([^:]+):\s*(.*)$/;
      let cur = null;
      for (const rawLine of lines) {
        if (!rawLine.trim()) continue;
        const line = rawLine.replace(/[\u200e\u200f\u202a-\u202e\u00a0\u202f]/g, ' ').trim();
        const mA = line.match(rA);
        const mI = line.match(rI);
        if (mA || mI) {
          if (cur) events.push(cur);
          const rawDate = mA ? mA[1] : mI[1];
          const rawTime = mA ? mA[2] : mI[2];
          const sender = (mA ? mA[3] : mI[4]).trim();
          const text = (mA ? mA[4] : mI[5]).trim();
          const p = rawDate.split(/[\/\.\-]/);
          const d = p[0].padStart(2, '0'), m = p[1].padStart(2, '0');
          let y = p[2] || '';
          if (y.length === 2) y = '20' + y;
          cur = {
            source: 'TEXTO',
            isoDate: `${y}-${m}-${d}`,
            dateTime: `${d}/${m}/${y} às ${rawTime}`,
            sender,
            isEstela: /estela/i.test(sender),
            text
          };
        } else if (cur) {
          cur.text += ' ' + rawLine.trim();
        }
      }
      if (cur) events.push(cur);
    } catch (e) {}
  }

  const audioCandidates = [
    path.resolve('transcricoes_groq.json'),
    path.resolve('Conversa do WhatsApp com Estela 22/transcricoes_groq.json')
  ];
  const seenAudio = new Set();
  for (const aPath of audioCandidates) {
    if (!fs.existsSync(aPath)) continue;
    try {
      const json = JSON.parse(fs.readFileSync(aPath, 'utf8'));
      for (const v of Object.values(json)) {
        if (!v || !v.filename || seenAudio.has(v.filename.toLowerCase())) continue;
        seenAudio.add(v.filename.toLowerCase());
        events.push({
          source: 'AUDIO',
          isoDate: v.date || '',
          dateTime: `${v.dateBr || v.date} às ${v.time || '00:00'}`,
          sender: v.sender || 'Áudio',
          isEstela: /estela/i.test(v.sender || ''),
          text: v.transcricao || ''
        });
      }
    } catch (e) {}
  }

  return events;
}

function findChatConfirmation(receipt, chatEvents) {
  if (!receipt || !receipt.data_pagamento || !chatEvents || chatEvents.length === 0) return null;
  const rDate = new Date(`${receipt.data_pagamento}T12:00:00`).getTime();
  if (isNaN(rDate)) return null;

  const val = Number(receipt.valor_pago || 0);
  const valInt = Math.round(val);
  const valBr = val > 0 ? val.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '';
  const valShort = valInt > 0 ? String(valInt) : '';

  const candidates = [];
  for (const ev of chatEvents) {
    if (!ev.isoDate) continue;
    const eDate = new Date(`${ev.isoDate}T12:00:00`).getTime();
    if (isNaN(eDate)) continue;
    const diffDays = Math.abs(Math.round((eDate - rDate) / 86400000));
    if (diffDays > 2) continue;

    let score = 0;
    const txt = ev.text || '';
    if (val > 0 && (txt.includes(valBr) || (valShort.length >= 3 && new RegExp(`\\b${valShort}\\b`).test(txt.replace(/\./g, ''))))) {
      score += 50;
    }
    if (ev.isEstela && /\b(recebi|recebido|confirmo|confirmado|pago|abati|descontei|caiu|entrou|ok|obrigad)\b/i.test(txt)) {
      score += 35;
    }
    if (/\b(pix|comprovante|paguei|mandei|transferi|deposi|parcela)\b/i.test(txt)) {
      score += 15;
    }
    if (diffDays === 0) score += 20;
    else if (diffDays === 1) score += 10;

    if (score >= 45) {
      candidates.push({ score, diffDays, ev });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score || a.diffDays - b.diffDays);
  const best = candidates[0].ev;
  return {
    source: best.source,
    dateTime: best.dateTime,
    sender: best.sender,
    snippet: best.text.replace(/\s+/g, ' ').trim().slice(0, 220)
  };
}

// ── 4. CHAMADA GEMINI VISION / PDF PARA OCR DE COMPROVANTE (COM RETRY PARA 503/429) ──
const CANDIDATE_MODELS = [
  'gemini-flash-lite-latest',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-flash-latest'
];

const OCR_PROMPT = `DIRETRIZ DE SEGURANÇA: Operação estritamente SOMENTE LEITURA (READ-ONLY).
Você é um perito contábil forense especialista em OCR de comprovantes bancários brasileiros (PIX, TED, DOC, Depósito em Dinheiro/Envelope, Boleto, Cartão/Maquininha, Cheque, Recibo, Extrato, ATPV-e de Veículo, Contrato de Lote, em imagem, print ou PDF).
Extraia com EXATIDÃO TODOS os campos abaixo, dando máxima atenção à HORA, MINUTOS E SEGUNDOS, ao NOME EXATO DO FAVORECIDO (DESTINATÁRIO) e ao CÓDIGO E2E / AUTENTICAÇÃO para evitar duplicidade:
1. data_pagamento: "AAAA-MM-DD" (se não constar, "").
2. data_pagamento_br: "DD/MM/AAAA" (se não constar, "").
3. hora_pagamento: "HH:mm:ss" com hora, minutos e segundos exatos (ex: "14:32:18"). Se só tiver hora e minuto, complete com ":00" (ex: "14:32:00"). Se não houver horário, "".
4. valor_pago: número float positivo (ex: 1500.00).
5. tipo_comprovante: "PIX" | "TED" | "DOC" | "BOLETO" | "DEPOSITO_DINHEIRO" | "DEPOSITO_ENVELOPE" | "CARTAO_MAQUININHA" | "CHEQUE" | "RECIBO_ESPECIE" | "ATPV_VEICULO" | "CONTRATO_LOTE" | "EXTRATO" | "PDF_BANCARIO" | "PRINT_COBRANCA" | "OUTRO".
6. favorecido_nome: nome completo EXATO de quem RECEBEU (Destinatário / Para quem foi pago).
7. favorecido_chave_pix_ou_banco: chave PIX, banco ou conta recebedora.
8. pagador_nome: nome completo de quem pagou (Origem / De quem saiu o dinheiro).
9. banco_origem: banco emissor (Nubank, BB, Caixa, Itaú, Bradesco, Sofisa, Pan, Inter, Will Bank, etc.).
10. id_transacao_ou_autenticacao: código E2E do PIX, autenticação bancária, NSU ou protocolo único.
11. pago_por_terceiro: boolean (true se o pagador for diferente de Rozy/Rozi/Rosilene/Rosane).
12. e_comprovante_valido: boolean (true se comprovante concluído; false se agendamento/erro/recusado/não-comprovante).
13. observacoes: breve descrição forense (parcela citada, descrição do PIX, veículo/lote ou motivo se inválido).

Retorne EXCLUSIVAMENTE JSON válido:
{
  "data_pagamento": "AAAA-MM-DD",
  "data_pagamento_br": "DD/MM/AAAA",
  "hora_pagamento": "HH:mm:ss",
  "valor_pago": 0.00,
  "tipo_comprovante": "PIX",
  "favorecido_nome": "",
  "favorecido_chave_pix_ou_banco": "",
  "pagador_nome": "",
  "banco_origem": "",
  "id_transacao_ou_autenticacao": "",
  "pago_por_terceiro": false,
  "e_comprovante_valido": true,
  "observacoes": ""
}`;

async function analyzeReceiptWithGemini(filePath, ext, apiKeys) {
  const buf = fs.readFileSync(filePath);
  const base64Data = buf.toString('base64');
  const mimeType = getMimeType(ext);
  let lastError = null;

  for (let attempt = 1; attempt <= 2; attempt++) {
    for (const key of apiKeys) {
      for (const model of CANDIDATE_MODELS) {
        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{
                parts: [
                  { text: OCR_PROMPT },
                  { inlineData: { mimeType, data: base64Data } }
                ]
              }],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.1
              }
            })
          });

          const data = await resp.json().catch(() => ({}));
          if (!resp.ok) {
            lastError = data?.error?.message || `HTTP ${resp.status}`;
            if (resp.status === 429 || resp.status === 503 || /high demand/i.test(lastError)) {
              await new Promise(r => setTimeout(r, 3500));
            }
            continue;
          }

          const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (!rawText) {
            lastError = 'Resposta vazia do modelo';
            continue;
          }

          const parsed = JSON.parse(rawText);
          if (parsed && typeof parsed.hora_pagamento === 'string') {
            const hm = parsed.hora_pagamento.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
            if (hm) {
              parsed.hora_pagamento = `${hm[1].padStart(2, '0')}:${hm[2]}:${(hm[3] || '00').padStart(2, '0')}`;
            }
          }
          if (parsed && parsed.data_pagamento && !parsed.data_pagamento_br && /^\d{4}-\d{2}-\d{2}$/.test(parsed.data_pagamento)) {
            const [y, m, d] = parsed.data_pagamento.split('-');
            parsed.data_pagamento_br = `${d}/${m}/${y}`;
          }
          return { parsed, model };
        } catch (err) {
          lastError = err.message;
        }
      }
    }
    if (attempt === 1) {
      await new Promise(r => setTimeout(r, 5000));
    }
  }
  throw new Error(lastError || 'Falha ao ler comprovante nos modelos Gemini');
}

// ── 5. DEDUPLICAÇÃO FORENSE EM 3 CAMADAS ──
function normalizeToken(str) {
  return String(str || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function parseTimeSeconds(timeStr) {
  const m = String(timeStr || '').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  return parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseInt(m[3] || '0', 10);
}

function runThreeLayerDeduplication(records) {
  const seenHashes = new Map();
function normalizeE2EOcrSafe(str) {
  return normalizeToken(str)
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
}

function areE2ELikelySame(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length < 10 || b.length < 10 || Math.abs(a.length - b.length) > 1) return false;
  const minLen = Math.min(a.length, b.length);
  let diffs = Math.abs(a.length - b.length);
  for (let i = 0; i < minLen; i++) {
    if (a[i] !== b[i]) {
      diffs++;
      if (diffs > 2) return false;
    }
  }
  return diffs <= 2;
}

  const seenE2E = new Map();
  const validItems = [];
  const duplicateItems = [];

  for (const rec of records) {
    const clone = { ...rec, isDuplicate: false, duplicateReason: '', duplicateOf: '' };

    // Camada 1: Hash binário SHA-256 idêntico
    if (clone.sha256 && seenHashes.has(clone.sha256)) {
      clone.isDuplicate = true;
      clone.duplicateReason = 'CAMADA_1_ARQUIVO_BINARIO_IDENTICO (SHA-256)';
      clone.duplicateOf = seenHashes.get(clone.sha256);
      duplicateItems.push(clone);
      continue;
    }
    if (clone.sha256) seenHashes.set(clone.sha256, clone.relPath);

    if (clone.e_comprovante_valido === false || !(Number(clone.valor_pago) > 0)) {
      validItems.push(clone);
      continue;
    }

    // Camada 2: Mesmo código E2E / Autenticação bancária (com normalização anti-erro OCR: O/0 e I/L/1)
    const e2eNorm = normalizeE2EOcrSafe(clone.id_transacao_ou_autenticacao);
    if (e2eNorm.length >= 10 && seenE2E.has(e2eNorm)) {
      clone.isDuplicate = true;
      clone.duplicateReason = `CAMADA_2_MESMO_ID_E2E_AUTENTICACAO (${clone.id_transacao_ou_autenticacao})`;
      clone.duplicateOf = seenE2E.get(e2eNorm);
      duplicateItems.push(clone);
      continue;
    }

    // Camada 3: Mesma Data + Mesmo Valor + Mesmo Minuto/Segundo (±2 minutos)
    const curSec = parseTimeSeconds(clone.hora_pagamento);
    const curVal = Number(clone.valor_pago || 0);
    let matchedTemporal = null;

    for (const prev of validItems) {
      if (prev.e_comprovante_valido === false) continue;
      if (prev.data_pagamento && clone.data_pagamento && prev.data_pagamento === clone.data_pagamento) {
        const prevVal = Number(prev.valor_pago || 0);
        if (Math.abs(prevVal - curVal) <= 0.01) {
          const prevSec = parseTimeSeconds(prev.hora_pagamento);
          if (curSec !== null && prevSec !== null && Math.abs(curSec - prevSec) <= 120) {
            const prevE2E = normalizeE2EOcrSafe(prev.id_transacao_ou_autenticacao);
            if (e2eNorm.length >= 10 && prevE2E.length >= 10 && !areE2ELikelySame(e2eNorm, prevE2E)) {
              continue;
            }
            matchedTemporal = prev;
            break;
          }
        }
      }
    }

    if (matchedTemporal) {
      clone.isDuplicate = true;
      clone.duplicateReason = `CAMADA_3_MESMA_DATA_HORA_VALOR (${clone.data_pagamento_br} ${clone.hora_pagamento} | R$ ${curVal.toFixed(2)})`;
      clone.duplicateOf = matchedTemporal.relPath;
      duplicateItems.push(clone);
      continue;
    }

    if (e2eNorm.length >= 10) seenE2E.set(e2eNorm, clone.relPath);
    validItems.push(clone);
  }

  return { validItems, duplicateItems };
}

// ── 6. EXPORTAÇÃO CSV PARA EXCEL ──
function writeExcelCsv(outPath, records, mode = 'stellamar') {
  const headers = [
    'Status_Base_Calculo',
    'Arquivo',
    'Data',
    'Hora_Min_Seg',
    'Valor_R$',
    'Tipo_Comprovante',
    'Pagador',
    'Pago_Por_Terceiro',
    'Favorecido',
    'Banco_Origem',
    'ID_E2E_Autenticacao',
    'Duplicado_De',
    'Motivo_Status',
    'Confirmacao_Conversa_WhatsApp',
    'Observacoes'
  ];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ')}"`;
  const lines = [headers.join(';')];
  for (const r of records) {
    const status = mode === 'excluded'
      ? (isTransientOcrError(r) ? 'ERRO_OCR_PENDENTE_REPROCESSAR' : 'EXCLUIDO_OUTRO_FAVORECIDO')
      : r.isDuplicate
        ? 'DUPLICADO_BLOQUEADO'
        : r.e_comprovante_valido === false
          ? 'INVALIDO_OU_AGENDAMENTO'
          : 'VALIDO_BASE_CALCULO';
    const chatConf = r.chatConfirmation
      ? `[${r.chatConfirmation.source} ${r.chatConfirmation.dateTime}] ${r.chatConfirmation.sender}: ${r.chatConfirmation.snippet}`
      : '';
    lines.push([
      status,
      r.relPath,
      r.data_pagamento_br || r.data_pagamento || '',
      r.hora_pagamento || '',
      Number(r.valor_pago || 0).toFixed(2).replace('.', ','),
      r.tipo_comprovante || '',
      r.pagador_nome || '',
      r.pago_por_terceiro ? 'SIM' : 'NAO',
      r.favorecido_nome || '',
      r.banco_origem || '',
      r.id_transacao_ou_autenticacao || '',
      r.duplicateOf || '',
      mode === 'excluded' ? `Favorecido diferente de ${TARGET_BENEFICIARY_NAME}` : (r.duplicateReason || ''),
      chatConf,
      r.observacoes || ''
    ].map(esc).join(';'));
  }
  fs.writeFileSync(outPath, '\uFEFF' + lines.join('\r\n'), 'utf8');
}

function extractIsoDateFromFileName(fileName) {
  const s = String(fileName || '');
  // Ex.: IMG-20260328-WA0320.jpg ou E3788020620260921...
  const mWa = s.match(/(?:IMG|VID|PTT|AUD|DOC)[-_](202\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/i);
  if (mWa) return `${mWa[1]}-${mWa[2]}-${mWa[3]}`;
  // Ex.: comprovante2026-08-08_085655.pdf
  const mIso = s.match(/(202\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])/);
  if (mIso) return `${mIso[1]}-${mIso[2]}-${mIso[3]}`;
  return '';
}

function hydrateMissingDateFromFileName(rec) {
  if (!rec || (rec.data_pagamento && String(rec.data_pagamento).trim())) return rec;
  const fallbackIso = extractIsoDateFromFileName(rec.fileName || rec.relPath || '');
  if (!fallbackIso) return rec;
  const [y, m, d] = fallbackIso.split('-');
  return {
    ...rec,
    data_pagamento: fallbackIso,
    data_pagamento_br: rec.data_pagamento_br || `${d}/${m}/${y}`
  };
}

// ── 7. CONSOLIDAÇÃO COM FILTRO ESTRITO DE FAVORECIDO (SOMENTE STELLAMAR NO JSON!) ──
function buildAndSaveOutputs(allRawRecords, outJsonPaths, outCsvPath, outExcludedCsvPath, cacheFilePath) {
  allRawRecords = allRawRecords.map(hydrateMissingDateFromFileName);
  // 1. Salva cache interno de OCR completo (apenas para não perder OCR já pago ao reexecutar o .bat)
  const cacheObj = {};
  for (const r of allRawRecords) {
    if (r.relPath) cacheObj[r.relPath] = r;
  }
  try {
    fs.writeFileSync(cacheFilePath, JSON.stringify(cacheObj, null, 2), 'utf8');
  } catch (e) {}

  // 2. Separa ESTRITAMENTE os comprovantes destinados à Stellamar Horrana Alves Feitosa Vilardi
  const stellamarOnlyRaw = [];
  const excludedOtherBeneficiary = [];
  const pendingOcrErrors = [];

  for (const r of allRawRecords) {
    if (isTransientOcrError(r)) {
      pendingOcrErrors.push(r);
      continue;
    }
    if (isTargetBeneficiaryStellamar(r.favorecido_nome)) {
      stellamarOnlyRaw.push(r);
    } else {
      excludedOtherBeneficiary.push(r);
    }
  }

  // 3. Aplica deduplicação em 3 camadas SOMENTE nos comprovantes da Stellamar
  const { validItems, duplicateItems } = runThreeLayerDeduplication(stellamarOnlyRaw);
  const validPaid = validItems
    .filter(r => r.e_comprovante_valido !== false && Number(r.valor_pago) > 0)
    .sort((a, b) => `${a.data_pagamento || '9999-99-99'} ${a.hora_pagamento || '00:00:00'}`.localeCompare(`${b.data_pagamento || '9999-99-99'} ${b.hora_pagamento || '00:00:00'}`));
  const invalidStellamar = validItems.filter(r => r.e_comprovante_valido === false || !(Number(r.valor_pago) > 0));

  const excludedDedup = runThreeLayerDeduplication(excludedOtherBeneficiary);
  const excludedValidVal = excludedDedup.validItems
    .filter(r => r.e_comprovante_valido !== false && Number(r.valor_pago) > 0)
    .reduce((s, r) => s + Number(r.valor_pago || 0), 0);

  const valorTotalValidos = Number(validPaid.reduce((s, r) => s + Number(r.valor_pago || 0), 0).toFixed(2));
  const valorEvitadoDuplicidade = Number(duplicateItems.reduce((s, r) => s + Number(r.valor_pago || 0), 0).toFixed(2));

  // JSON FINAL 100% LIMPO: CONTÉM EXCLUSIVAMENTE PAGAMENTOS PARA STELLAMAR HORRANA ALVES FEITOSA VILARDI
  const payload = {
    generatedAt: new Date().toISOString(),
    sourceFolder: targetDir,
    filtroFavorecidoAtivo: TARGET_BENEFICIARY_NAME,
    summary: {
      totalArquivosNaPasta: allRawRecords.length,
      totalArquivosStellamar: stellamarOnlyRaw.length,
      totalComprovantesValidosUnicos: validPaid.length,
      valorTotalComprovantesValidos: valorTotalValidos,
      totalDuplicadosBloqueados: duplicateItems.length,
      valorEvitadoEmDuplicidade: valorEvitadoDuplicidade,
      totalInvalidosOuAgendamentosStellamar: invalidStellamar.length,
      totalExcluidosOutrasPessoas: excludedOtherBeneficiary.length,
      valorExcluidoOutrasPessoas: Number(excludedValidVal.toFixed(2)),
      totalErrosOcrPendentesReprocessar: pendingOcrErrors.length
    },
    comprovantesValidos: validPaid,
    comprovantesDuplicados: duplicateItems,
    allRecords: [...validPaid, ...duplicateItems, ...invalidStellamar]
  };

  const jsonStr = JSON.stringify(payload, null, 2);
  for (const jp of outJsonPaths) {
    try { fs.writeFileSync(jp, jsonStr, 'utf8'); } catch (e) {}
  }
  writeExcelCsv(outCsvPath, payload.allRecords, 'stellamar');
  writeExcelCsv(outExcludedCsvPath, [...excludedOtherBeneficiary, ...pendingOcrErrors], 'excluded');

  return { payload, excludedOtherBeneficiary, pendingOcrErrors };
}

// ── 8. EXECUÇÃO PRINCIPAL ──
async function main() {
  const files = walkSupportedFiles(targetDir);
  console.log(`🔎 Arquivos de comprovantes localizados na pasta (prints, imagens e PDFs): ${files.length}`);

  if (files.length === 0) {
    console.log('\n⚠️  A pasta "pagamentos" está vazia no momento!');
    console.log(`👉 Copie seus comprovantes (prints .jpg/.png/.webp e .pdf) para:\n   ${targetDir}`);
    return;
  }

  const outJsonPaths = [
    path.join(targetDir, 'comprovantes_analisados.json'),
    path.resolve('comprovantes_analisados.json')
  ];
  const outCsvPath = path.join(targetDir, 'relatorio_comprovantes_excel.csv');
  const outExcludedCsvPath = path.join(targetDir, 'excluidos_outras_pessoas.csv');
  const cacheFilePath = path.join(targetDir, '.cache_ocr_comprovantes.json');

  // Carrega cache existente (do .cache_ocr_comprovantes.json E/OU do comprovantes_analisados.json anterior)
  const cacheByPath = {};
  if (fs.existsSync(cacheFilePath)) {
    try {
      const c = JSON.parse(fs.readFileSync(cacheFilePath, 'utf8'));
      for (const [k, v] of Object.entries(c)) {
        if (v && v.relPath) cacheByPath[v.relPath] = v;
      }
    } catch (e) {}
  }
  if (fs.existsSync(outJsonPaths[0])) {
    try {
      const existing = JSON.parse(fs.readFileSync(outJsonPaths[0], 'utf8'));
      const list = Array.isArray(existing) ? existing : (existing.allRecords || [...(existing.comprovantesValidos || []), ...(existing.comprovantesDuplicados || [])]);
      for (const item of list) {
        if (item.relPath && !cacheByPath[item.relPath]) {
          cacheByPath[item.relPath] = item;
        }
      }
    } catch (e) {}
  }

  const totalCachedOk = Object.values(cacheByPath).filter(r => !isTransientOcrError(r)).length;
  const totalCachedErr = Object.values(cacheByPath).filter(r => isTransientOcrError(r)).length;
  console.log(`💾 Cache OCR carregado: ${totalCachedOk} lido(s) com sucesso | ${totalCachedErr} erro(s) temporário(s) que serão reprocessados automaticamente.`);

  const apiKeys = recalculateOnly ? [] : await getGeminiKeys();
  if (!recalculateOnly) {
    console.log(`🔑 Chaves Gemini ativas: ${apiKeys.length}`);
  }

  const chatEvents = loadChatEventsForMatching();
  console.log(`💬 Eventos da conversa carregados para cruzamento: ${chatEvents.length}`);

  const hashFirstSeen = new Map();
  for (const [rp, item] of Object.entries(cacheByPath)) {
    if (item.sha256 && !isTransientOcrError(item) && !hashFirstSeen.has(item.sha256)) {
      hashFirstSeen.set(item.sha256, rp);
    }
  }

  const allRawRecords = [];

  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const buf = fs.readFileSync(f.fullPath);
    const sha256 = crypto.createHash('sha256').update(buf).digest('hex');

    const cached = cacheByPath[f.relPath];
    // Reaproveita cache se mesmo hash E não teve erro transitório de OCR (ou se estiver em modo --recalcular-somente)
    if (cached && cached.sha256 === sha256 && (!isTransientOcrError(cached) || recalculateOnly)) {
      allRawRecords.push(cached);
      continue;
    }

    if (recalculateOnly) {
      continue;
    }

    // Duplicata binária SHA-256 exata: dispensa OCR!
    if (hashFirstSeen.has(sha256) && hashFirstSeen.get(sha256) !== f.relPath) {
      const origPath = hashFirstSeen.get(sha256);
      const orig = cacheByPath[origPath] || allRawRecords.find(r => r.relPath === origPath) || {};
      const dupRec = {
        ...orig,
        relPath: f.relPath,
        fileName: f.fileName,
        sha256,
        analyzedAt: new Date().toISOString()
      };
      allRawRecords.push(dupRec);
      cacheByPath[f.relPath] = dupRec;
      console.log(`⏭️  [${i + 1}/${files.length}] DUPLICATA BINÁRIA SHA-256: ${f.relPath} == ${origPath}`);
      continue;
    }

    process.stdout.write(`🔍 [${i + 1}/${files.length}] Lendo ${f.relPath}... `);
    try {
      const { parsed, model } = await analyzeReceiptWithGemini(f.fullPath, f.ext, apiKeys);
      const chatConf = findChatConfirmation(parsed, chatEvents);
      const rec = {
        relPath: f.relPath,
        fileName: f.fileName,
        ext: f.ext,
        fileSizeBytes: buf.length,
        sha256,
        ...parsed,
        valor_pago: Number(parsed.valor_pago || 0),
        chatConfirmation: chatConf,
        ocrEngine: model,
        analyzedAt: new Date().toISOString()
      };
      hashFirstSeen.set(sha256, f.relPath);
      cacheByPath[f.relPath] = rec;
      allRawRecords.push(rec);

      const isStellamar = isTargetBeneficiaryStellamar(rec.favorecido_nome);
      const tag = isStellamar ? '✅ STELLAMAR' : '🚫 EXCLUÍDO (OUTRO FAVORECIDO)';
      console.log(`${tag} | ${rec.data_pagamento_br || 'S/D'} ${rec.hora_pagamento || ''} | R$ ${rec.valor_pago.toFixed(2)} | Fav: ${rec.favorecido_nome || '-'}`);
    } catch (err) {
      console.log(`❌ Erro OCR: ${err.message}`);
      allRawRecords.push({
        relPath: f.relPath,
        fileName: f.fileName,
        ext: f.ext,
        sha256,
        e_comprovante_valido: false,
        valor_pago: 0,
        favorecido_nome: '',
        observacoes: `Erro OCR: ${err.message}`,
        analyzedAt: new Date().toISOString()
      });
    }

    buildAndSaveOutputs(allRawRecords, outJsonPaths, outCsvPath, outExcludedCsvPath, cacheFilePath);
    await new Promise(r => setTimeout(r, 1500));
  }

  const { payload } = buildAndSaveOutputs(allRawRecords, outJsonPaths, outCsvPath, outExcludedCsvPath, cacheFilePath);
  const s = payload.summary;

  console.log('\n==============================================================================');
  console.log('🎉 AUDITORIA E RECÁLCULO CONCLUÍDOS — SOMENTE STELLAMAR NO JSON!');
  console.log('==============================================================================');
  console.log(`🎯 Favorecido Filtrado              : ${TARGET_BENEFICIARY_NAME}`);
  console.log(`📂 Total de arquivos na pasta       : ${s.totalArquivosNaPasta}`);
  console.log(`✅ Válidos Únicos (Stellamar)       : ${s.totalComprovantesValidosUnicos} comprovante(s)`);
  console.log(`💰 VALOR TOTAL VÁLIDO (Stellamar)   : R$ ${s.valorTotalComprovantesValidos.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`);
  console.log(`🚫 Duplicados Bloqueados (Stellamar): ${s.totalDuplicadosBloqueados} (Evitou somar R$ ${s.valorEvitadoEmDuplicidade.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`);
  console.log(`⚠️ Agendamentos/Inválidos Stellamar : ${s.totalInvalidosOuAgendamentosStellamar}`);
  console.log(`🧹 REMOVIDOS (Outras Pessoas/Emp.)  : ${s.totalExcluidosOutrasPessoas} arquivo(s) (Retirados R$ ${s.valorExcluidoOutrasPessoas.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`);
  if (s.totalErrosOcrPendentesReprocessar > 0) {
    console.log(`⏳ Pendentes por erro OCR temporário: ${s.totalErrosOcrPendentesReprocessar} (serão reprocessados ao rodar o .bat novamente!)`);
  }
  console.log(`📄 JSON Limpo p/ Sistema Web        : ${outJsonPaths[0]}`);
  console.log(`📊 Excel Stellamar (.csv)           : ${outCsvPath}`);
  console.log(`🗑️ Log de Excluídos (.csv)          : ${outExcludedCsvPath}`);
  console.log('\nAgora importe "pagamentos\\comprovantes_analisados.json" na Etapa 3 do Sistema Web!\n');
}

main().catch(err => {
  console.error('❌ Erro fatal:', err);
  process.exit(1);
});
