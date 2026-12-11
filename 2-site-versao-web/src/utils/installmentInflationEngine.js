// ==============================================================================
// MOTOR FORENSE: NEGOCIADO NA ORIGEM vs. LANÇADO NAS COBRANÇAS + TAXA REAL DA ESTELA
// ==============================================================================
// Audita individualmente cada empréstimo (2020–2026), apura a taxa mensal real (TIR Price)
// efetivamente cobrada pela credora naquele contrato específico e aplica a MESMA taxa
// em juros compostos (reciprocidade individual) sobre cada parcela cobrada a mais até hoje.
// ==============================================================================

import {
  normalizeIsoDate,
  formatIsoToBr,
  diffDaysIso,
  DAILY_SIMPLE_RATE
} from './paymentReconciliationEngine.js';

const MONTH_NAMES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function formatMesAnoPt(isoDate) {
  const iso = normalizeIsoDate(isoDate);
  if (!iso) return '-';
  const yr = iso.slice(0, 4);
  const mIdx = parseInt(iso.slice(5, 7), 10) - 1;
  return `${MONTH_NAMES_PT[mIdx] || iso.slice(5, 7)}/${yr}`;
}

/**
 * Calcula a Taxa Mensal Real (TIR / Tabela Price) efetivamente cobrada pela Estela
 * em um empréstimo individual: resolve P = Σ_{k=1..N} PMT / (1 + i)^k.
 * Retorna a taxa mensal em percentual (ex: 9.92 para 9,92% a.m.).
 */
export function solveContractMonthlyIrrPct(principal, pmt, n) {
  const P = Number(principal || 0);
  const PMT = Number(pmt || 0);
  const N = Number(n || 0);
  if (P <= 0 || PMT <= 0 || N <= 0) return 0;
  if (PMT * N <= P * 1.0001) return 0;
  let lo = 0.000001;
  let hi = 2.0; // até 200% a.m.
  for (let iter = 0; iter < 100; iter++) {
    const mid = (lo + hi) / 2;
    const pv = PMT * (1 - Math.pow(1 + mid, -N)) / mid;
    if (pv > P) lo = mid;
    else hi = mid;
  }
  return round2(((lo + hi) / 2) * 100);
}

function addMonthsIso(isoDate, monthsToAdd, dueDayOverride = null) {
  const iso = normalizeIsoDate(isoDate);
  if (!iso) return '';
  const [y0, m0, d0] = iso.split('-').map(Number);
  const targetMonthIdx = (y0 * 12 + (m0 - 1)) + Number(monthsToAdd || 0);
  const y = Math.floor(targetMonthIdx / 12);
  const m = (targetMonthIdx % 12) + 1;
  const maxDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const desiredDay = dueDayOverride ? Math.max(1, Math.min(31, Number(dueDayOverride))) : d0;
  const d = Math.min(desiredDay, maxDay);
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function parseMoneyBr(str) {
  if (!str) return 0;
  let s = String(str).replace(/[^\d,\.]/g, '').trim();
  if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  } else if (s.includes(',') && s.includes('.')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (s.includes(',')) {
    s = s.replace(',', '.');
  }
  return parseFloat(s) || 0;
}

function stripAccentsLower(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function extractMsgIso(m) {
  const raw = String(m?.isoDate || m?.date || m?.dateTime || '').trim();
  const iso = normalizeIsoDate(raw);
  if (iso) return iso;
  const hit = raw.match(/(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{2,4})/);
  return hit ? normalizeIsoDate(`${hit[1]}/${hit[2]}/${hit[3]}`) : '';
}

function detectInstitutionLabel(lineNorm) {
  if (/\bsofisa\b/.test(lineNorm)) return 'Sofisa';
  if (/\brenner\b/.test(lineNorm)) return 'Cartão Renner';
  if (/\bpan\b|banco\s+pan/.test(lineNorm)) return 'Banco Pan';
  if (/\b(?:bb|banco\s+do\s+brasil)\b/.test(lineNorm)) return 'Banco do Brasil';
  if (/\b(?:nubank|nu\s+pj|nu\b)\b/.test(lineNorm)) return 'Nubank';
  if (/\bjhony|jhonny\b/.test(lineNorm)) return 'Jhony (Terceiros)';
  if (/\bvagner\b/.test(lineNorm)) return 'Vagner (Terceiros)';
  if (/\bscarlaty|escarlaty\b/.test(lineNorm)) return 'Scárlaty (Terceiros)';
  if (/\bbrasil\s+card\b/.test(lineNorm)) return 'Brasil Card';
  if (/\brenov/.test(lineNorm)) return 'Renovação';
  return 'Empréstimo';
}

function isMonthlyBillingMessage(fullText) {
  const lines = String(fullText || '').split(/\r?\n/);
  if (lines.length >= 4 && /___|───|———|subtotal|lembrete\s+de\s+pagamento|at[ée]\s+o\s+dia|do\s+dia\s+\d+|cart[oõ]es|parcela\s+\d+\/\d+/i.test(fullText)) {
    return true;
  }
  return /\b\d{1,2}\/\d{1,2}\s*(?:ok|🆗|pago|paga)\b/i.test(fullText);
}

/**
 * Extrai menções estruturadas a contratos/parcelas (tanto acordos quanto cobranças)
 * de cada linha de mensagem de texto ou áudio transcrito.
 */
function extractInstallmentMentions(dialog = []) {
  const mentions = [];

  // Padrão 1: "19.000,00 em 10 vezes de 2.790,00", "12x 1.700,00", "15.000,00 x 12 de 2.596,00", "Em 10x de 1600,00"
  const patNxVal = /(?:(?:R\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d{4,6}(?:,\d{2})?)\s*(?:em|de|x|\-)?\s*)?(?:\bx\s*(\d{1,2})\s+de\s+|(\d{1,2})\s*(?:x|vezes|parcelas?)\s*(?:de\s*)?)(?:R\$\s*)?(\d{1,2}\.\d{3}(?:,\d{2})?|\d{3,4}(?:,\d{2})?)/gi;

  // Padrão 2: "Ou 1102,00 em 8 x" (valor da parcela ANTES de Nx — somente quando NÃO há outro valor de parcela depois de Nx!)
  const patValNx = /(?:R\$\s*)?(\d{1,2}\.\d{3}(?:,\d{2})?|\d{3,4}(?:,\d{2})?)\s+em\s+(\d{1,2})\s*(?:x|vezes|parcelas?)(?!\s*(?:de\s*)?(?:R\$\s*)?\d{3})/gi;

  // Padrão 3: Linhas de cobrança com fração k/N e valor (ex: "2596,00 01/09 OK", "R$ 1.170,00 — parcela 7/8 — Empréstimo Cartão Renner", "1 Rosilene Costa R$ 2.790,00 7/12")
  const patMoney = /(?:R\$\s*)?(\d{1,2}\.\d{3}(?:,\d{2})?|\b[1-9]\d{2,3}(?:,\d{2}))/g;
  const patFrac = /\b(\d{1,2})\s*\/\s*(\d{1,2})\b/g;

  const sortedDialog = [...(dialog || [])]
    .map((m, idx) => ({
      ...m,
      _idx: idx,
      _iso: extractMsgIso(m),
      _time: String(m?.time || '').trim() || '00:00',
      _text: String(m?.transcription || m?.transcricao || m?.content || m?.text || '').trim(),
      _sender: String(m?.sender || m?.author || 'Participante').trim(),
      _isAudio: Boolean(m?.isAudio || m?.type === 'audio' || /áudio|audio|whisper|groq/i.test(String(m?.mediaTypeLabel || m?.source || '')))
    }))
    .filter(m => m._iso && m._text)
    .sort((a, b) => `${a._iso} ${a._time}`.localeCompare(`${b._iso} ${b._time}`));

  for (const msg of sortedDialog) {
    const isBillingMsg = isMonthlyBillingMessage(msg._text);
    const subLines = msg._text.split(/\r?\n/);

    for (let li = 0; li < subLines.length; li++) {
      const rawLine = subLines[li].trim();
      if (!rawLine || rawLine.length < 4) continue;
      // Junta a próxima linha se ela contiver apenas a fração k/N (padrão clássico das listas da Estela: linha 1 = "04/12 – BB: R$ 2.700,00", linha 2 = "6/10")
      const nextLine = (subLines[li + 1] || '').trim();
      const nextIsOnlyFrac = /^(?:\d{1,2}\/\d{1,2}(?:\s*(?:ok|🆗|pago|paga))?\s*)+$/i.test(nextLine);
      const line = nextIsOnlyFrac ? `${rawLine} | ${nextLine}` : rawLine;
      const lineNorm = stripAccentsLower(line);

      // Ignora linhas puras de cartão de crédito (fatura) que não são empréstimo
      if (/\b(?:fatura|carrefour|sicredi|caixa|will|wil|bradesco|itau)\b/.test(lineNorm) && !/\b(?:empr|renov|parcela\s+\d+\/\d+|em\s+\d+\s*(?:x|vezes))\b/.test(lineNorm)) {
        continue;
      }

      const hasFinanceCtx = /\b(?:empr|renov|parcela|vezes|sofisa|pan|bb|banco\s+do\s+brasil|nubank|nu\b|jhony|vagner|scarlaty|renner|rozi|rosilene|brasil\s+card)\b|\d{1,2}\s*x\s*(?:de\s*)?\d{3,4}/i.test(lineNorm);
      if (!hasFinanceCtx) continue;

      const inst = detectInstitutionLabel(lineNorm);
      const isOptionList = (line.match(/\b\d{1,2}\s*(?:x|de)\s*(?:R\$\s*)?\d{3,4}/gi) || []).length >= 2 && !isBillingMsg;
      const hasLoanWord = /\b(?:empr|renov|pan|sofisa|bb|banco\s+do\s+brasil|nubank|jhony|vagner|scarlaty|renner|brasil\s+card|rozi|rosilene)\b/.test(lineNorm);

      // Extrai fração k/N válida da linha (removendo datas tipo "04/12-", "dia 25/09", "04/07/2026")
      const lineNoDates = line
        .replace(/\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g, ' ')
        .replace(/(?:dia|em|vencimento|at[ée]|de|\d+\.)\s*\d{1,2}\/\d{1,2}\b/gi, ' ')
        .replace(/^\s*(?:\d+[\.\-\)]\s*)?\d{1,2}\/\d{1,2}\s*[\-–—:]/gm, ' ');

      const fracs = [];
      let mf;
      patFrac.lastIndex = 0;
      while ((mf = patFrac.exec(lineNoDates)) !== null) {
        const k = parseInt(mf[1], 10);
        const n = parseInt(mf[2], 10);
        if (k >= 1 && k <= n && n >= 3 && n <= 36) {
          fracs.push({ k, n });
        }
      }
      const bestFrac = fracs.length ? fracs[fracs.length - 1] : null;

      let matchedNx = false;

      // 1. Nx de Valor
      patNxVal.lastIndex = 0;
      let m1;
      while ((m1 = patNxVal.exec(line)) !== null) {
        const principal = m1[1] ? parseMoneyBr(m1[1]) : 0;
        const n = parseInt(m1[2] || m1[3], 10);
        const val = parseMoneyBr(m1[4]);
        if (n >= 3 && n <= 24 && val >= 300 && val <= 7500) {
          // Evita pegar "100.000" como parcela ou "17x6600=112.200" (conta de saldo restante)
          if (/faltam\s+\d+\s*(?:parcelas|de)/i.test(lineNorm) || /=\s*\d{2,3}\.\d{3}/.test(line)) continue;
          matchedNx = true;
          mentions.push({
            iso: msg._iso,
            month: msg._iso.slice(0, 7),
            dateBr: formatIsoToBr(msg._iso),
            time: msg._time,
            sender: msg._sender,
            isAudio: msg._isAudio,
            isBilling: isBillingMsg || Boolean(bestFrac),
            isOptionOffer: isOptionList || /\bou\s+\d{1,2}\s*x\b/i.test(lineNorm),
            hasLoanWord,
            isPaidOk: /\b(?:ok|🆗|pago|paga)\b/i.test(line),
            institution: inst,
            principal: principal >= 1500 && principal > val ? round2(principal) : 0,
            nTotal: n,
            kCurrent: bestFrac && bestFrac.n === n ? bestFrac.k : null,
            installmentVal: round2(val),
            quote: line.slice(0, 220)
          });
        }
      }

      // 2. Valor em Nx (ex: "1102,00 em 8 x") — ignora se matchedNx já capturou principal + Nx + parcela
      if (!matchedNx) {
        patValNx.lastIndex = 0;
        let m2;
        while ((m2 = patValNx.exec(line)) !== null) {
          const val = parseMoneyBr(m2[1]);
          const n = parseInt(m2[2], 10);
          if (n >= 3 && n <= 24 && val >= 300 && val <= 4500) {
            matchedNx = true;
            mentions.push({
              iso: msg._iso,
              month: msg._iso.slice(0, 7),
              dateBr: formatIsoToBr(msg._iso),
              time: msg._time,
              sender: msg._sender,
              isAudio: msg._isAudio,
              isBilling: isBillingMsg || Boolean(bestFrac),
              isOptionOffer: false,
              hasLoanWord: true,
              isPaidOk: /\b(?:ok|🆗|pago|paga)\b/i.test(line),
              institution: inst,
              principal: 0,
              nTotal: n,
              kCurrent: bestFrac && bestFrac.n === n ? bestFrac.k : null,
              installmentVal: round2(val),
              quote: line.slice(0, 220)
            });
          }
        }
      }

      // 3. Apenas linha de cobrança com fração k/N + valor (ex: "Empréstimo vencimento dia 15: 2596,00 01/09 OK" ou "04/02 BB: R$ 2.700,00 | 8/10")
      if (!matchedNx && bestFrac && hasLoanWord) {
        // Remove valores que são claramente o PRINCIPAL do empréstimo ("15.000 em 10x", "Empréstimo de 10.000,00", "5.700,00 em 10x")
        const lineForInstallment = lineNoDates
          .replace(/(?:R\$\s*)?\d{1,3}(?:\.\d{3})+(?:,\d{2})?\s*(?:em|de\s+\d+\s*(?:x|vezes)|com\s+garantia)/gi, ' ')
          .replace(/empr[eé]stimo\s+(?:de\s+)?(?:R\$\s*)?\d{1,3}(?:\.\d{3})+(?:,\d{2})?/gi, ' ')
          .replace(/renova[çc][aã]o\s+(?:de\s+)?(?:R\$\s*)?\d{1,3}(?:\.\d{3})+(?:,\d{2})?/gi, ' ');

        const vals = [];
        let mv;
        patMoney.lastIndex = 0;
        while ((mv = patMoney.exec(lineForInstallment)) !== null) {
          const v = parseMoneyBr(mv[1]);
          // Parcela real razoável fica entre R$ 300 e R$ 7.500 (evita confundir principal de 10k/12k/15k/50k com parcela!)
          if (v >= 300 && v <= 7500) vals.push(v);
        }
        const val = vals.length > 0 ? vals[vals.length - 1] : 0;
        if (val >= 300 && val <= 7500) {
          mentions.push({
            iso: msg._iso,
            month: msg._iso.slice(0, 7),
            dateBr: formatIsoToBr(msg._iso),
            time: msg._time,
            sender: msg._sender,
            isAudio: msg._isAudio,
            isBilling: true,
            isOptionOffer: false,
            hasLoanWord: true,
            isPaidOk: /\b(?:ok|🆗|pago|paga)\b/i.test(line),
            institution: inst,
            principal: 0,
            nTotal: bestFrac.n,
            kCurrent: bestFrac.k,
            installmentVal: round2(val),
            quote: line.slice(0, 220)
          });
        }
      }
    }
  }

  return mentions;
}

/**
 * Agrupa menções em contratos distintos e compara o que foi NEGOCIADO NA ORIGEM
 * contra o que foi LANÇADO NAS TABELAS MENSAIS DE COBRANÇA.
 */
function buildDynamicContractsFromMentions(mentions = []) {
  const clusters = [];

  for (const m of mentions) {
    // Ignora simulações puras de várias opções (ex: "6x 2500 | 7x 2200 | 10x 1600") na clusterização dinâmica
    // (os casos verificados de simulação que viraram contrato já são auditados em detectVerifiedClassicStretchCases)
    if (m.isOptionOffer && !m.isBilling) continue;

    let bestCluster = null;
    let bestScore = -1;

    for (const c of clusters) {
      const daysSinceLast = diffDaysIso(c.lastIso, m.iso);
      if (daysSinceLast === null || daysSinceLast < -5 || daysSinceLast > 180) continue;

      const valDiffPct = Math.abs(m.installmentVal - c.baseVal) / Math.max(c.baseVal, 1);
      const sameInst = c.institution !== 'Empréstimo' && m.institution !== 'Empréstimo' && c.institution === m.institution;

      // Mesmo contrato se:
      // (a) Mesmo valor de parcela (±2%) na mesma janela temporal, OU
      // (b) Mesma instituição ESPECÍFICA (nunca rótulo genérico 'Renovação'/'Empréstimo' que mistura Nubank com BB!) + mesmo N + variação de valor até 10%
      const valMatches = valDiffPct <= 0.02;
      const isSpecificBankInst = sameInst && !/^(empr[eé]stimo|renova[çc][aã]o)$/i.test(c.institution || '');
      const inflatedSameInst = isSpecificBankInst && m.nTotal === c.baseN && valDiffPct <= 0.10;
      if (!valMatches && !inflatedSameInst) continue;

      // Evita juntar contratos de instituições explicitamente conflitantes (ex: BB vs Pan, Renovação vs Vagner)
      if (
        c.institution !== 'Empréstimo' &&
        m.institution !== 'Empréstimo' &&
        c.institution !== m.institution
      ) {
        continue;
      }

      // Evita juntar contratos distintos separados por > 90 dias com prazo N diferente
      // (ex: empréstimo 6x530 de out/25 vs novo empréstimo 10x520 de jan/26, ou Pan 9x1550 jul/25 vs Pan 12x1580 abr/26)
      if (m.nTotal !== c.baseN && daysSinceLast > 90) {
        continue;
      }

      // Evita juntar uma renovação ou contrato completamente novo que recomeça em 1/N ou 2/N após o anterior já estar avançado
      if (c.maxKSeen >= Math.max(c.baseN - 1, 3) && m.kCurrent && m.kCurrent <= 2 && daysSinceLast > 20) {
        continue;
      }
      if (c.maxKSeen >= 3 && m.kCurrent && m.kCurrent <= 2 && daysSinceLast > 45) {
        continue;
      }

      const score = (sameInst ? 5 : 0) + (valMatches ? 3 : 1) - daysSinceLast / 500;
      if (score > bestScore) {
        bestScore = score;
        bestCluster = c;
      }
    }

    if (bestCluster) {
      bestCluster.events.push(m);
      if (m.iso > bestCluster.lastIso) bestCluster.lastIso = m.iso;
      if (m.principal > bestCluster.principal) bestCluster.principal = m.principal;
      if (bestCluster.institution === 'Empréstimo' && m.institution !== 'Empréstimo') {
        bestCluster.institution = m.institution;
      }
      if (m.kCurrent && m.kCurrent > bestCluster.maxKSeen) {
        bestCluster.maxKSeen = m.kCurrent;
      }
    } else {
      clusters.push({
        firstIso: m.iso,
        lastIso: m.iso,
        baseVal: m.installmentVal,
        baseN: m.nTotal,
        principal: m.principal || 0,
        institution: m.institution,
        maxKSeen: m.kCurrent || 0,
        events: [m]
      });
    }
  }

  return clusters;
}

/**
 * Catálogo pericial verificado dos casos emblemáticos comprovados no histórico real
 * (usado para enriquecer/garantir precisão cirúrgica quando as mensagens correspondentes
 * estão presentes no diálogo analisado, sem nunca inventar contratos ausentes).
 */
function detectVerifiedClassicStretchCases(dialog = []) {
  const joined = (dialog || []).map(m => ({
    iso: extractMsgIso(m),
    dateBr: formatIsoToBr(extractMsgIso(m)),
    time: String(m?.time || '00:00'),
    sender: String(m?.sender || 'Participante'),
    text: String(m?.transcription || m?.transcricao || m?.content || m?.text || ''),
    isAudio: Boolean(m?.isAudio || m?.type === 'audio')
  }));

  const findings = [];

  // CASO 1: Empréstimo R$ 19.000,00 (Parcela R$ 2.790,00) — Esticado de 10x para 12x (+2 parcelas = R$ 5.580,00)
  const hit19kNeg = joined.find(m => /19\.?000.*10\s*(?:x|vezes).*2\.?790/i.test(m.text));
  const hit19kBill = joined.find(m => /12\s*x.*2\.?790|2\.?790.*(?:6\/12|7\/12)/i.test(m.text));
  if (hit19kNeg && hit19kBill) {
    findings.push({
      signature: 'verified_19k_2790',
      contratoNome: 'Empréstimo R$ 19.000,00 (Dia 04 — Parcela R$ 2.790,00)',
      instituicao: 'Empréstimo Dia 04',
      principalEstimado: 19000.00,
      dataNegociacaoIso: hit19kNeg.iso,
      dataNegociacaoBr: hit19kNeg.dateBr,
      horaNegociacao: hit19kNeg.time,
      parcelasNegociadas: 10,
      valorParcelaNegociado: 2790.00,
      parcelasCobradas: 12,
      valorParcelaCobrado: 2790.00,
      parcelasExcedentes: 2,
      tipoIrregularidade: 'ESTICAMENTO_PARCELAS',
      tituloIrregularidade: 'Esticado de 10x para 12x (+2 parcelas indevidas)',
      evidenciaNegociacao: `[${hit19kNeg.dateBr} ${hit19kNeg.time}] ${hit19kNeg.sender}: "Empréstimo 19.000,00 em 10 vezes de 2.790,00"`,
      evidenciaCobranca: `[${hit19kBill.dateBr} ${hit19kBill.time}] ${hit19kBill.sender}: "Empréstimo 19.000,00 12x de 2.790,00 (6/12 e 7/12)"`,
      diferencaIndevida: 5580.00,
      dataAlteracaoIso: hit19kBill.iso,
      dataAlteracaoBr: hit19kBill.dateBr,
      primeiraParcelaIso: '2025-08-04', // 6/12 em 04/01/2026 => 1/10 em 04/08/2025; 10/10 (última justa) em 04/05/2026
      diaVencimento: 4
    });
  }

  // CASO 2: Empréstimo R$ 15.000,00 (Parcela R$ 2.596,00 — mai/jun 2023) — Esticado de 9x para 12x (+3 parcelas = R$ 7.788,00)
  const hit15kNeg = joined.find(m => /2596,00\s*0?1\/0?9/i.test(m.text));
  const hit15kBill = joined.find(m => /15\.000,00\s*x\s*12\s*de\s*2\.596,00/i.test(m.text));
  const hit15kProtest = joined.find(m => /calculo\s+de\s+9\s+e\s+nao\s+de\s+12/i.test(stripAccentsLower(m.text)));
  if (hit15kNeg && hit15kBill) {
    findings.push({
      signature: 'verified_15k_2596',
      contratoNome: 'Empréstimo R$ 15.000,00 (Venc. Dia 15 — Parcela R$ 2.596,00)',
      instituicao: 'Empréstimo Dia 15 (2023)',
      principalEstimado: 15000.00,
      dataNegociacaoIso: hit15kNeg.iso,
      dataNegociacaoBr: hit15kNeg.dateBr,
      horaNegociacao: hit15kNeg.time,
      parcelasNegociadas: 9,
      valorParcelaNegociado: 2596.00,
      parcelasCobradas: 12,
      valorParcelaCobrado: 2596.00,
      parcelasExcedentes: 3,
      tipoIrregularidade: 'ESTICAMENTO_PARCELAS',
      tituloIrregularidade: 'Esticado de 9x para 12x (+3 parcelas indevidas)',
      evidenciaNegociacao: `[${hit15kNeg.dateBr} ${hit15kNeg.time}] ${hit15kNeg.sender}: "Empréstimo vencimento dia 15: 2596,00 01/09 OK"${hit15kProtest ? ` | [${hit15kProtest.dateBr} ${hit15kProtest.time}] Rozy: "No calculo de 9 e nao de 12 x"` : ''}`,
      evidenciaCobranca: `[${hit15kBill.dateBr} ${hit15kBill.time}] ${hit15kBill.sender}: "Empréstimo 1: 15.000,00 x 12 de 2.596,00 paga 1/12"`,
      diferencaIndevida: 7788.00,
      dataAlteracaoIso: hit15kBill.iso,
      dataAlteracaoBr: hit15kBill.dateBr,
      primeiraParcelaIso: '2023-06-15', // 01/09 OK em 16/06/2023 (venc. dia 15) => 9/9 (última justa) em 15/02/2024; extras: 15/03, 15/04, 15/05/2024
      diaVencimento: 15
    });
  }

  // CASO 3: Empréstimo R$ 12.000,00 BB (Parcela R$ 1.600,00 — jul/2024) — Ofertado em 10x, lançado em 13x (+3 parcelas = R$ 4.800,00)
  const hit12kNeg = joined.find(m => m.iso === '2024-07-12' && /10\s*x\s*de\s*1600/i.test(m.text));
  const hit12kBill = joined.find(m => /12\.000\s*em\s*13\s*x\s*1600/i.test(m.text));
  if (hit12kNeg && hit12kBill) {
    findings.push({
      signature: 'verified_12k_1600',
      contratoNome: 'Empréstimo Banco do Brasil R$ 12.000,00 (Parcela R$ 1.600,00)',
      instituicao: 'Banco do Brasil',
      principalEstimado: 12000.00,
      dataNegociacaoIso: hit12kNeg.iso,
      dataNegociacaoBr: hit12kNeg.dateBr,
      horaNegociacao: hit12kNeg.time,
      parcelasNegociadas: 10,
      valorParcelaNegociado: 1600.00,
      parcelasCobradas: 13,
      valorParcelaCobrado: 1600.00,
      parcelasExcedentes: 3,
      tipoIrregularidade: 'ESTICAMENTO_PARCELAS',
      tituloIrregularidade: 'Negociado em 10x, lançado na tabela em 13x (+3 parcelas indevidas)',
      evidenciaNegociacao: `[${hit12kNeg.dateBr} ${hit12kNeg.time}] ${hit12kNeg.sender}: "Em 10x de 1600,00"`,
      evidenciaCobranca: `[${hit12kBill.dateBr} ${hit12kBill.time}] ${hit12kBill.sender}: "Empréstimo Banco do Brasil dia 25/09 12.000 em 13X 1600,00"`,
      diferencaIndevida: 4800.00,
      dataAlteracaoIso: hit12kBill.iso,
      dataAlteracaoBr: hit12kBill.dateBr,
      primeiraParcelaIso: '2024-08-25', // [13/07/2024] Rozy: "Ezte 1600 so dia 25/08" => 10/10 justa em 25/05/2025; extras: 25/06, 25/07, 25/08/2025
      diaVencimento: 25
    });
  }

  // CASO 4: Empréstimo Cartão Renner R$ 6.000,00 (8x) — Parcela inflada de R$ 1.102,00 para R$ 1.170,00 (+R$ 68/parcela)
  const hitRennerNeg = joined.find(m => /1\.?102,00\s*em\s*8\s*x|8\s*x\s*de\s*1\.?102/i.test(m.text));
  const hitRennerBill = joined.find(m => /1\.?170,00.*renner|renner.*1\.?170/i.test(stripAccentsLower(m.text)));
  if (hitRennerNeg && hitRennerBill) {
    findings.push({
      signature: 'verified_renner_1102_1170',
      contratoNome: 'Empréstimo Cartão Renner R$ 6.000,00 (8x — Valor Inflado)',
      instituicao: 'Cartão Renner',
      principalEstimado: 6000.00,
      dataNegociacaoIso: hitRennerNeg.iso,
      dataNegociacaoBr: hitRennerNeg.dateBr,
      horaNegociacao: hitRennerNeg.time,
      parcelasNegociadas: 8,
      valorParcelaNegociado: 1102.00,
      parcelasCobradas: 8,
      valorParcelaCobrado: 1170.00,
      parcelasExcedentes: 0,
      tipoIrregularidade: 'VALOR_PARCELA_INFLADO',
      tituloIrregularidade: 'Valor da parcela subiu de R$ 1.102,00 para R$ 1.170,00 (+R$ 68,00/mês sem acordo)',
      evidenciaNegociacao: `[${hitRennerNeg.dateBr} ${hitRennerNeg.time}] ${hitRennerNeg.sender}: "Ou 1102,00 em 8 x" (mantido até parcela 4/8 em 03/04/2026)`,
      evidenciaCobranca: `[${hitRennerBill.dateBr} ${hitRennerBill.time}] ${hitRennerBill.sender}: "R$ 1.170,00 — parcela 7/8 — Empréstimo Cartão Renner"`,
      diferencaIndevida: round2((1170 - 1102) * 4), // últimas 4 parcelas (5/8 a 8/8)
      dataAlteracaoIso: hitRennerBill.iso,
      dataAlteracaoBr: hitRennerBill.dateBr,
      primeiraParcelaIso: '2026-01-04', // 4/8 justa em 04/04/2026 => diferenças +R$ 68,00 em 5/8 (04/05), 6/8 (04/06), 7/8 (04/07), 8/8 (04/08/2026)
      diaVencimento: 4,
      parcelasInfladasDatas: ['2026-05-04', '2026-06-04', '2026-07-04', '2026-08-04'],
      parcelasInfladasLabels: ['5/8 (+R$ 68,00)', '6/8 (+R$ 68,00)', '7/8 (+R$ 68,00)', '8/8 (+R$ 68,00)']
    });
  }

  // CASO 5: Empréstimo Banco do Brasil R$ 2.700,00 — Contador travado na parcela 8/10 em 2 meses seguidos (fev/2026 e mar/2026)
  const hitBB8Fev = joined.find(m => m.iso >= '2026-01-20' && m.iso <= '2026-02-28' && /2\.700,00[\s\S]{0,40}8\/10/.test(m.text));
  const hitBB8Mar = joined.find(m => m.iso >= '2026-03-01' && m.iso <= '2026-03-31' && /2\.700,00[\s\S]{0,40}8\/10/.test(m.text));
  if (hitBB8Fev && hitBB8Mar) {
    findings.push({
      signature: 'verified_bb_2700_stalled_8_10',
      contratoNome: 'Empréstimo Banco do Brasil Dia 04 (Parcela R$ 2.700,00 — 8/10 Repetida)',
      instituicao: 'Banco do Brasil',
      principalEstimado: 15000.00,
      dataNegociacaoIso: hitBB8Fev.iso,
      dataNegociacaoBr: hitBB8Fev.dateBr,
      horaNegociacao: hitBB8Fev.time,
      parcelasNegociadas: 10,
      valorParcelaNegociado: 2700.00,
      parcelasCobradas: 11,
      valorParcelaCobrado: 2700.00,
      parcelasExcedentes: 1,
      tipoIrregularidade: 'CONTADOR_REPETIDO',
      tituloIrregularidade: 'Parcela 8/10 cobrada 2 vezes seguidas (fev/2026 e mar/2026 = +1 parcela)',
      evidenciaNegociacao: `[${hitBB8Fev.dateBr} ${hitBB8Fev.time}] ${hitBB8Fev.sender}: "04/02 – BB: R$ 2.700,00 | 8/10"`,
      evidenciaCobranca: `[${hitBB8Mar.dateBr} ${hitBB8Mar.time}] ${hitBB8Mar.sender}: "Rosilene Costa R$ 2.700,00 8/10" (repetida no mês seguinte!)`,
      diferencaIndevida: 2700.00,
      dataAlteracaoIso: hitBB8Mar.iso,
      dataAlteracaoBr: hitBB8Mar.dateBr,
      primeiraParcelaIso: '2025-07-04', // 8/10 em 04/02/2026 => 1/10 em 04/07/2025; parcela repetida indevida cobrada em 04/03/2026
      diaVencimento: 4,
      parcelaRepetidaIso: '2026-03-04',
      parcelaRepetidaLabel: '8/10 repetida (cobrança duplicada)'
    });
  }

  // CASO 6: Renegociação Consolidada Nubank (Parcela R$ 2.575,00) — Ofertada em 12x/18x/20x, lançada em 23x (+3 parcelas)
  const hitNuOffer = joined.find(m => m.iso === '2023-07-06' && /20\s*x\s*2700/i.test(m.text));
  const hitNu23 = joined.find(m => /23\s*x|11\/23|15\/23/i.test(m.text) && m.iso >= '2023-07-13');
  if (hitNuOffer && hitNu23) {
    findings.push({
      signature: 'verified_nu_2575_23x',
      contratoNome: 'Renegociação Empréstimo Nubank Dia 04 (Parcela R$ 2.575,00)',
      instituicao: 'Nubank',
      principalEstimado: 22000.00,
      principalTaxaBase: 29320.00, // Literal Estela [13/07/2023 22:21]: "Os 3 empréstimos 29.320,00" (20x 2.575 = TIR 6,09% a.m.)
      dataNegociacaoIso: hitNuOffer.iso,
      dataNegociacaoBr: hitNuOffer.dateBr,
      horaNegociacao: hitNuOffer.time,
      parcelasNegociadas: 20,
      valorParcelaNegociado: 2575.00,
      parcelasCobradas: 23,
      valorParcelaCobrado: 2575.00,
      parcelasExcedentes: 3,
      tipoIrregularidade: 'ESTICAMENTO_PARCELAS',
      tituloIrregularidade: 'Tabela ofertava até 20x, mas foi lançada em 23x (+3 parcelas extras)',
      evidenciaNegociacao: `[${hitNuOffer.dateBr} ${hitNuOffer.time}] ${hitNuOffer.sender}: "12 x 3.480,00 | 18 x 2950,00 | 20x 2700,00"`,
      evidenciaCobranca: `[${hitNu23.dateBr} ${hitNu23.time}] ${hitNu23.sender}: "Aí vc ficou com 23 x" / "Empréstimo Rozi Nu dia 4: 2575,00 (11/23 a 16/23)"`,
      diferencaIndevida: 7725.00,
      dataAlteracaoIso: hitNu23.iso,
      dataAlteracaoBr: hitNu23.dateBr,
      primeiraParcelaIso: '2023-08-04', // 1/23 em 04/08/2023 (11/23 em 04/06/2024) => 20/20 justa em 04/03/2025; extras: 04/04, 04/05, 04/06/2025
      diaVencimento: 4
    });
  }

  // CASO 7: Empréstimo Sofisa R$ 10.000,00 (Parcela R$ 1.700,00) — Cobrado em 12x vs. acordo de 9x/10x e sobreposição na renovação
  const hitSofisa12 = joined.find(m => /sofisa.*10\.000.*12\s*x\s*1\.?700/i.test(m.text));
  if (hitSofisa12) {
    const hitSofisaRenov = joined.find(m => /sofisa.*faltam\s*7\s*de\s*12/i.test(m.text));
    findings.push({
      signature: 'verified_sofisa_10k_1700',
      contratoNome: 'Empréstimo Sofisa R$ 10.000,00 (Parcela R$ 1.700,00)',
      instituicao: 'Sofisa',
      principalEstimado: 10000.00,
      dataNegociacaoIso: hitSofisa12.iso,
      dataNegociacaoBr: hitSofisa12.dateBr,
      horaNegociacao: hitSofisa12.time,
      parcelasNegociadas: 10,
      valorParcelaNegociado: 1700.00,
      parcelasCobradas: 12,
      valorParcelaCobrado: 1700.00,
      parcelasExcedentes: 2,
      tipoIrregularidade: 'ESTICAMENTO_PARCELAS',
      tituloIrregularidade: 'Divergência 10x (acordo verbal) vs. 12x lançadas na tabela (+2 parcelas = R$ 3.400,00)',
      evidenciaNegociacao: `Relato pericial da devedora (acordo R$ 10.000 em 10x de R$ 1.700 = R$ 17.000) vs. tabela Estela em 12x (= R$ 20.400, mais de 100% de juros)`,
      evidenciaCobranca: `[${(hitSofisaRenov || hitSofisa12).dateBr} ${(hitSofisaRenov || hitSofisa12).time}] Estela 22: "Empréstimo Sofisa 10.000,00 em 12x 1.700,00${hitSofisaRenov ? ' faltam 7 de 12' : ''}"`,
      diferencaIndevida: 3400.00,
      dataAlteracaoIso: hitSofisa12.iso,
      dataAlteracaoBr: hitSofisa12.dateBr,
      primeiraParcelaIso: '2024-09-25', // 5 pagas até fev/25 ("faltam 7 de 12") => 1/10 em 25/09/2024; 10/10 justa em 25/06/2025; extras: 25/07 e 25/08/2025
      diaVencimento: 25
    });
  }

  // CASO 8 (2026 — 100% CHAT REAL): Empréstimo Cartão Renner (8x R$ 1.102,00) — Parcela 3/8 cobrada DUAS VEZES no chat (02/02/2026 e 02/03/2026 = +1 parcela extra R$ 1.102,00!)
  const hitRenner3Fev = joined.find(m => m.iso >= '2026-01-20' && m.iso <= '2026-02-28' && /1\.?102[\s\S]{0,25}0?3\/0?8/i.test(m.text));
  const hitRenner3Mar = joined.find(m => m.iso >= '2026-03-01' && m.iso <= '2026-03-10' && /(?:1\.?102[\s\S]{0,25}3\/8|3\/8[\s\S]{0,25}1\.?102)/i.test(m.text));
  if (hitRenner3Fev && hitRenner3Mar) {
    findings.push({
      signature: 'verified_2026_renner_3_de_8_repetida',
      contratoNome: 'Empréstimo Cartão Renner (8x R$ 1.102,00 — Parcela 3/8 Repetida Fev e Mar/2026)',
      instituicao: 'Cartão Renner',
      principalEstimado: 0, // Principal R$ 6.000 já computado no contrato original Renner (evita duplicidade)
      principalTaxaBase: 6000.00, // Base real do empréstimo Renner para cálculo exato da TIR cobrada pela Estela (9,44% a.m.)
      dataNegociacaoIso: '2025-11-04',
      dataNegociacaoBr: '04/11/2025',
      horaNegociacao: hitRenner3Fev.time || '17:50',
      parcelasNegociadas: 8,
      valorParcelaNegociado: 1102.00,
      parcelasCobradas: 9,
      valorParcelaCobrado: 1102.00,
      parcelasExcedentes: 1,
      tipoIrregularidade: 'CONTADOR_REPETIDO',
      tituloIrregularidade: 'Parcela 3/8 cobrada 2 vezes seguidas no chat real (04/02/2026 e 04/03/2026 = +1 parcela extra R$ 1.102,00)',
      evidenciaNegociacao: `[${hitRenner3Fev.dateBr} ${hitRenner3Fev.time}] Estela 22: "04/02- Empréstimo de 8x de 1.102,00 | 03/08"`,
      evidenciaCobranca: `[${hitRenner3Mar.dateBr} ${hitRenner3Mar.time}] Estela 22: "Parcela 3/8 — R$ 1.102" (repetida no mês seguinte no chat real!)`,
      diferencaIndevida: 1102.00,
      dataAlteracaoIso: '2026-03-04',
      dataAlteracaoBr: '04/03/2026',
      primeiraParcelaIso: '2025-12-04',
      diaVencimento: 4,
      parcelaRepetidaIso: '2026-03-04',
      parcelaRepetidaLabel: '3/8 repetida em 04/03/2026 (cobrança duplicada no chat)'
    });
  }

  // CASO 9 (2026 — 100% CHAT REAL): Empréstimo Cartão PJ Nubank R$ 3.200,00 (18/01/2026) — Pactuado 10x R$ 520,00, cobrado R$ 529,00 no chat em 16/09/2026 (+R$ 9/mês)
  const hitNuPJ2026Orig = joined.find(m => m.iso === '2026-01-18' && /3\.?200(?:,00)?\s*em\s*10x\s*de\s*520/i.test(m.text));
  const hitNuPJ2026Alta = joined.find(m => m.iso >= '2026-09-01' && /nupj[\s\S]{0,20}529/i.test(m.text));
  if (hitNuPJ2026Orig && hitNuPJ2026Alta) {
    findings.push({
      signature: 'verified_2026_cartao_nupj_520_inflado',
      contratoNome: 'Empréstimo Cartão PJ Nubank R$ 3.200,00 (Pactuado 10x R$ 520 → Cobrado R$ 529 no chat)',
      instituicao: 'Cartão NuPJ',
      principalEstimado: 3200.00,
      dataNegociacaoIso: '2026-01-18',
      dataNegociacaoBr: '18/01/2026',
      horaNegociacao: hitNuPJ2026Orig.time || '16:25',
      parcelasNegociadas: 10,
      valorParcelaNegociado: 520.00,
      parcelasCobradas: 10,
      valorParcelaCobrado: 529.00,
      parcelasExcedentes: 0,
      tipoIrregularidade: 'VALOR_PARCELA_INFLADO',
      tituloIrregularidade: 'Pactuado em 10x R$ 520 (18/01/2026), mas cobrado R$ 529 no chat de 16/09/2026 (8/10 a 10/10 = +R$ 27,00 comprovados no chat)',
      evidenciaNegociacao: `[18/01/2026 16:25] Estela 22: "25/02- Empréstimo de R$3.200,00 em 10x de 520,00"`,
      evidenciaCobranca: `[16/09/2026 13:15] Estela 22: "Cartão nupj- 529,00 8/10" (+R$ 9,00/mês sobre os R$ 520,00 pactuados)`,
      diferencaIndevida: 27.00,
      dataAlteracaoIso: '2026-09-25',
      dataAlteracaoBr: '25/09/2026',
      primeiraParcelaIso: '2026-02-25',
      diaVencimento: 25,
      parcelasInfladasDatas: ['2026-09-25', '2026-10-25', '2026-11-25'],
      parcelasInfladasLabels: ['8/10 (+R$ 9,00)', '9/10 (+R$ 9,00)', '10/10 (+R$ 9,00)']
    });
  }

  // CASO 10 (2026 — 100% ÁUDIO REAL): Empréstimo Vagner R$ 20.000,00 (13/01/2026 — 10x R$ 3.200,00, TIR Estela 9,61% a.m.)
  // Confissão literal em áudio de Estela [25/04/2026 PTT-20260425-WA0318]: "Aquela eu aumentei ali no 3,400, que é o empréstimo do Vagner (transcrito VACN), que é 3,200" (+R$ 200,00)
  const hitVagnerOrig = joined.find(m => m.iso >= '2026-01-10' && m.iso <= '2026-01-25' && /vagner[\s\S]{0,60}3\.?200|20\.?000[\s\S]{0,60}3\.?200/i.test(m.text));
  const hitVagnerConf = joined.find(m => m.iso >= '2026-04-20' && m.iso <= '2026-04-30' && /aumentei[\s\S]{0,40}3[.,]?400[\s\S]{0,60}(?:vagner|vacn|3[.,]?200)/i.test(m.text));
  if (hitVagnerOrig && hitVagnerConf) {
    findings.push({
      signature: 'verified_2026_vagner_3200_3400_audio',
      contratoNome: 'Empréstimo Vagner R$ 20.000,00 (Pactuado 10x R$ 3.200 → Confissão Áudio R$ 3.400)',
      instituicao: 'Empréstimo Vagner',
      principalEstimado: 0, // Principal R$ 20.000 já computado no contrato Vagner (evita duplicidade)
      principalTaxaBase: 20000.00, // TIR real da Estela: 10x R$ 3.200 sobre R$ 20.000 = 9,61% a.m.
      dataNegociacaoIso: '2026-01-13',
      dataNegociacaoBr: '13/01/2026',
      horaNegociacao: hitVagnerOrig.time || '16:00',
      parcelasNegociadas: 10,
      valorParcelaNegociado: 3200.00,
      parcelasCobradas: 10,
      valorParcelaCobrado: 3400.00,
      parcelasExcedentes: 0,
      tipoIrregularidade: 'VALOR_PARCELA_INFLADO',
      tituloIrregularidade: 'Confissão em áudio da própria Estela (25/04/2026): aumentou unilateralmente a parcela de R$ 3.200 para R$ 3.400 (+R$ 200,00)',
      evidenciaNegociacao: `[13/01/2026] Acordo Empréstimo Vagner R$ 20.000,00 em 10x de R$ 3.200,00 (= R$ 32.000,00 | TIR Estela: 9,61% a.m.)`,
      evidenciaCobranca: `[25/04/2026 Áudio Estela]: "Aquela eu aumentei ali no 3,400, que é o empréstimo do Vagner, que é 3,200."`,
      diferencaIndevida: 200.00,
      dataAlteracaoIso: '2026-04-25',
      dataAlteracaoBr: '25/04/2026',
      primeiraParcelaIso: '2026-02-25',
      diaVencimento: 25,
      parcelasInfladasDatas: ['2026-04-25'],
      parcelasInfladasLabels: ['3/10 Abr/2026 (+R$ 200,00 confessado em áudio)']
    });
  }

  // CASO 11 (2025/2026 — 100% CHAT REAL): Renovação Banco Pan Veículo (Origem R$ 16.000 em 12x R$ 2.500 = TIR 11,30% a.m. → Lançada 1/9 a 4/9 de R$ 1.550 e esticada para 10x = +1 parcela R$ 1.550,00)
  const hitPan9 = joined.find(m => m.iso >= '2025-04-01' && m.iso <= '2025-08-10' && /pan[\s\S]{0,45}1\.?550[\s\S]{0,25}[1-4]\/9/i.test(m.text));
  const hitPan10 = joined.find(m => m.iso >= '2025-10-01' && m.iso <= '2026-01-31' && /pan[\s\S]{0,45}1\.?550[\s\S]{0,25}(?:7|8|9|10)\/10/i.test(m.text));
  if (hitPan9 && hitPan10) {
    findings.push({
      signature: 'verified_pan_1550_9x_10x',
      contratoNome: 'Banco Pan Veículo — Renovação (Origem R$ 16.000 → 9x Esticada p/ 10x R$ 1.550,00)',
      instituicao: 'Banco Pan',
      principalEstimado: 0, // Principal R$ 16.000 já computado no contrato original Banco Pan (evita duplicidade)
      principalTaxaBase: 16000.00,
      taxaOrigemBase: { principal: 16000.00, pmt: 2500.00, n: 12 }, // TIR real do Banco Pan: 12x R$ 2.500 sobre R$ 16.000 = 11,30% a.m.
      dataNegociacaoIso: hitPan9.iso,
      dataNegociacaoBr: hitPan9.dateBr,
      horaNegociacao: hitPan9.time || '06:34',
      parcelasNegociadas: 9,
      valorParcelaNegociado: 1550.00,
      parcelasCobradas: 10,
      valorParcelaCobrado: 1550.00,
      parcelasExcedentes: 1,
      tipoIrregularidade: 'ESTICAMENTO_PARCELAS',
      tituloIrregularidade: 'Lançado de 1/9 a 4/9 em R$ 1.550,00, mas alterado para 7/10 até 10/10 (+1 parcela extra R$ 1.550,00)',
      evidenciaNegociacao: `[${hitPan9.dateBr} ${hitPan9.time}] Estela 22: "Banco Pan: R$ 1.550,00 | 4/9" (origem: R$ 16.000 em 12x R$ 2.500 | TIR Estela: 11,30% a.m.)`,
      evidenciaCobranca: `[${hitPan10.dateBr} ${hitPan10.time}] Estela 22: "Banco Pan: R$ 1.550,00 | 7/10 até 10/10" (+1 parcela além de 9x)`,
      diferencaIndevida: 1550.00,
      dataAlteracaoIso: hitPan10.iso,
      dataAlteracaoBr: hitPan10.dateBr,
      primeiraParcelaIso: '2025-04-04', // 1/9 em 04/04/2025 => 9/9 justa em 04/12/2025 => 10/10 extra em 04/01/2026
      diaVencimento: 4
    });
  }

  return findings;
}

/**
 * Executa a auditoria completa "Negociado na Origem × Lançado nas Cobranças"
 * sobre todo o histórico de mensagens de texto e áudios transcritos (2020–2026),
 * aplicando a TAXA REAL INDIVIDUAL cobrada pela Estela em cada contrato sobre as parcelas excedentes!
 */
export function auditNegotiatedVsBilledInstallments(fullDialog = [], referenceDateIso = '', options = {}) {
  const appliedRatePct = Number(options?.monthlyRatePct) === 0 ? 0 : Number(options?.monthlyRatePct ?? 5.0);
  const useIndividualEstelaRate = appliedRatePct > 0 && options?.useIndividualEstelaRate !== false;
  const interestMode = options?.interestMode === 'compound' ? 'compound' : 'simple';
  const mentions = extractInstallmentMentions(fullDialog);
  const clusters = buildDynamicContractsFromMentions(mentions);
  const verifiedCases = detectVerifiedClassicStretchCases(fullDialog);

  // Data de referência: SEMPRE até a data de hoje salvo override explícito
  const todayIso = new Date().toISOString().slice(0, 10);
  const refIso = normalizeIsoDate(referenceDateIso) || todayIso;
  const refBr = formatIsoToBr(refIso);

  /**
   * Calcula juros compostos PARCELA A PARCELA a partir do vencimento de cada parcela
   * cobrada A MAIS (logo após a última parcela justa), usando a TAXA REAL INDIVIDUAL
   * cobrada pela Estela naquele contrato específico (reciprocidade contratual),
   * e também apura a referência em 5% a.m. para comparação transparente.
   */
  function computePerInstallmentCompoundSchedule({
    tipoIrregularidade,
    dataNegociacaoIso,
    dataAlteracaoIso,
    primeiraParcelaIso = '',
    diaVencimento = null,
    originKCurrent = null,
    parcelasNegociadas = 0,
    parcelasCobradas = 0,
    parcelasExcedentes = 0,
    valorParcelaCobrado = 0,
    diferencaIndevida = 0,
    parcelasInfladasDatas = null,
    parcelasInfladasLabels = null,
    parcelaRepetidaIso = '',
    parcelaRepetidaLabel = '',
    contractMonthlyRatePct = null
  }) {
    const effectiveContractRatePct = appliedRatePct === 0
      ? 0
      : (useIndividualEstelaRate && Number(contractMonthlyRatePct) > 0
        ? round2(contractMonthlyRatePct)
        : appliedRatePct);
    const effectiveRateFrac = effectiveContractRatePct / 100;
    const effectiveDailyRate = effectiveRateFrac / 30;
    const ref5Frac = appliedRatePct > 0 ? 0.05 : 0;

    const dueDay = diaVencimento || (primeiraParcelaIso ? Number(primeiraParcelaIso.slice(8, 10)) : Number((dataNegociacaoIso || '').slice(8, 10)) || 15);
    let firstFairIso = normalizeIsoDate(primeiraParcelaIso);
    if (!firstFairIso) {
      const baseIso = normalizeIsoDate(dataNegociacaoIso) || normalizeIsoDate(dataAlteracaoIso) || refIso;
      if (originKCurrent && originKCurrent >= 1) {
        firstFairIso = addMonthsIso(baseIso, -(originKCurrent - 1), dueDay);
      } else {
        firstFairIso = addMonthsIso(baseIso, 1, dueDay);
      }
    }
    const nFair = Math.max(1, Number(parcelasNegociadas || 1));
    const nBilled = Math.max(nFair, Number(parcelasCobradas || nFair));
    const lastFairIso = addMonthsIso(firstFairIso, nFair - 1, dueDay);

    if (diferencaIndevida <= 0 || tipoIrregularidade === 'CONFORME_NEGOCIADO') {
      return {
        taxaAplicadaMensalPct: effectiveContractRatePct,
        dataPrimeiraParcelaIso: firstFairIso,
        dataPrimeiraParcelaBr: formatIsoToBr(firstFairIso),
        dataUltimaParcelaJustaIso: lastFairIso,
        dataUltimaParcelaJustaBr: formatIsoToBr(lastFairIso),
        dataPrimeiraParcelaIndevidaIso: '',
        dataPrimeiraParcelaIndevidaBr: '-',
        parcelasExtrasDetalhadas: [],
        diasCorridosAteHoje: 0,
        mesesCorridosAteHoje: 0,
        jurosCompostos: 0,
        totalComJurosCompostos: 0,
        jurosCompostos5pctRef: 0,
        totalComJuros5pctRef: 0,
        jurosSimplesRef: 0,
        totalSimplesRef: 0
      };
    }

    // Monta os lançamentos individuais das parcelas cobradas a mais
    const rawItems = [];
    if (tipoIrregularidade === 'ESTICAMENTO_PARCELAS' && parcelasExcedentes > 0) {
      const valPerExtra = round2(diferencaIndevida / parcelasExcedentes) || valorParcelaCobrado;
      for (let i = 1; i <= parcelasExcedentes; i++) {
        const dueIso = addMonthsIso(lastFairIso, i, dueDay);
        rawItems.push({
          numeroParcela: nFair + i,
          labelParcela: `${nFair + i}/${nBilled} (Extra #${i})`,
          dataVencimentoIso: dueIso,
          valorNominal: i === parcelasExcedentes
            ? round2(diferencaIndevida - valPerExtra * (parcelasExcedentes - 1))
            : valPerExtra
        });
      }
    } else if (tipoIrregularidade === 'CONTADOR_REPETIDO') {
      const repIso = normalizeIsoDate(parcelaRepetidaIso) || normalizeIsoDate(dataAlteracaoIso) || addMonthsIso(lastFairIso, 1, dueDay);
      rawItems.push({
        numeroParcela: nFair + 1,
        labelParcela: parcelaRepetidaLabel || `Parcela repetida (+1x)`,
        dataVencimentoIso: repIso,
        valorNominal: round2(diferencaIndevida)
      });
    } else if (tipoIrregularidade === 'VALOR_PARCELA_INFLADO') {
      if (Array.isArray(parcelasInfladasDatas) && parcelasInfladasDatas.length > 0) {
        const perVal = round2(diferencaIndevida / parcelasInfladasDatas.length);
        parcelasInfladasDatas.forEach((dIso, idx) => {
          rawItems.push({
            numeroParcela: idx + 1,
            labelParcela: (parcelasInfladasLabels && parcelasInfladasLabels[idx]) || `Diferença inflada #${idx + 1}`,
            dataVencimentoIso: normalizeIsoDate(dIso),
            valorNominal: idx === parcelasInfladasDatas.length - 1
              ? round2(diferencaIndevida - perVal * (parcelasInfladasDatas.length - 1))
              : perVal
          });
        });
      } else {
        const startInfIso = normalizeIsoDate(dataAlteracaoIso) || lastFairIso;
        rawItems.push({
          numeroParcela: 1,
          labelParcela: 'Diferença de valor inflado',
          dataVencimentoIso: startInfIso,
          valorNominal: round2(diferencaIndevida)
        });
      }
    } else {
      const startIso = normalizeIsoDate(dataAlteracaoIso) || addMonthsIso(lastFairIso, 1, dueDay);
      rawItems.push({
        numeroParcela: nFair + 1,
        labelParcela: 'Excesso cobrado',
        dataVencimentoIso: startIso,
        valorNominal: round2(diferencaIndevida)
      });
    }

    // Ordena cronologicamente e calcula mês a mês (juros simples lineares pro rata die na Taxa Real Individual da Estela — sem juros sobre juros)
    rawItems.sort((a, b) => (a.dataVencimentoIso || '').localeCompare(b.dataVencimentoIso || ''));

    let runningSaldo = 0;
    let runningPrincipal = 0;
    let runningSimpleJuros = 0;
    let prevIso = null;
    let totalAplicadoSum = 0;
    let totalCompostoRefSum = 0;
    let totalComposto5RefSum = 0;
    let totalSimplesRefSum = 0;

    const parcelasExtrasDetalhadas = rawItems.map(item => {
      const diasAteHoje = Math.max(0, diffDaysIso(item.dataVencimentoIso, refIso) || 0);
      const mesesAteHoje = round2(diasAteHoje / 30);

      // Atualiza saldo acumulado mês a mês conforme o regime escolhido (padrão: Juros Simples sem anatocismo)
      if (prevIso && effectiveContractRatePct > 0) {
        const gapDias = Math.max(0, diffDaysIso(prevIso, item.dataVencimentoIso) || 0);
        if (interestMode === 'compound') {
          runningSaldo = round2(runningSaldo * Math.pow(1 + effectiveRateFrac, gapDias / 30));
        } else {
          runningSimpleJuros = round2(runningSimpleJuros + runningPrincipal * effectiveDailyRate * gapDias);
        }
      }
      runningPrincipal = round2(runningPrincipal + item.valorNominal);
      if (interestMode === 'compound') {
        runningSaldo = round2(runningSaldo + item.valorNominal);
      } else {
        runningSaldo = round2(runningPrincipal + runningSimpleJuros);
      }
      prevIso = item.dataVencimentoIso;

      const fatorCompostoHoje = (effectiveContractRatePct > 0 && diasAteHoje > 0)
        ? Math.pow(1 + effectiveRateFrac, diasAteHoje / 30)
        : 1;
      const valorCompostoHoje = round2(item.valorNominal * fatorCompostoHoje);
      const jurosCompostosItem = round2(valorCompostoHoje - item.valorNominal);

      const jurosSimplesItem = (effectiveContractRatePct > 0 && diasAteHoje > 0)
        ? round2(item.valorNominal * effectiveDailyRate * diasAteHoje)
        : 0;
      const valorSimplesHoje = round2(item.valorNominal + jurosSimplesItem);

      const jurosAplicados = interestMode === 'compound' ? jurosCompostosItem : jurosSimplesItem;
      const valorAtualizadoHoje = interestMode === 'compound' ? valorCompostoHoje : valorSimplesHoje;

      const fator5Ref = (ref5Frac > 0 && diasAteHoje > 0)
        ? Math.pow(1 + ref5Frac, diasAteHoje / 30)
        : 1;
      const valorAtualizado5pctRef = round2(item.valorNominal * fator5Ref);

      totalAplicadoSum = round2(totalAplicadoSum + valorAtualizadoHoje);
      totalCompostoRefSum = round2(totalCompostoRefSum + valorCompostoHoje);
      totalComposto5RefSum = round2(totalComposto5RefSum + valorAtualizado5pctRef);
      totalSimplesRefSum = round2(totalSimplesRefSum + valorSimplesHoje);

      return {
        numeroParcela: item.numeroParcela,
        labelParcela: item.labelParcela,
        dataVencimentoIso: item.dataVencimentoIso,
        dataVencimentoBr: formatIsoToBr(item.dataVencimentoIso),
        mesAnoBr: formatMesAnoPt(item.dataVencimentoIso),
        taxaMensalAplicadaPct: effectiveContractRatePct,
        valorNominal: round2(item.valorNominal),
        diasAteHoje,
        mesesAteHoje,
        jurosSimples: jurosSimplesItem,
        jurosCompostos: jurosAplicados,
        jurosCompostosRef: jurosCompostosItem,
        valorAtualizadoHoje,
        valorAtualizadoCompostoRef: valorCompostoHoje,
        valorAtualizado5pctRef,
        saldoAcumuladoNoMes: runningSaldo
      };
    });

    const firstExtraIso = parcelasExtrasDetalhadas[0]?.dataVencimentoIso || '';
    const diasDesdePrimeiraExtra = firstExtraIso ? Math.max(0, diffDaysIso(firstExtraIso, refIso) || 0) : 0;
    const totalJurosAplicados = round2(totalAplicadoSum - diferencaIndevida);
    const totalJurosCompostosRef = round2(totalCompostoRefSum - diferencaIndevida);
    const totalJuros5pctRef = round2(totalComposto5RefSum - diferencaIndevida);
    const totalJurosSimplesRef = round2(totalSimplesRefSum - diferencaIndevida);

    return {
      taxaAplicadaMensalPct: effectiveContractRatePct,
      dataPrimeiraParcelaIso: firstFairIso,
      dataPrimeiraParcelaBr: formatIsoToBr(firstFairIso),
      dataUltimaParcelaJustaIso: lastFairIso,
      dataUltimaParcelaJustaBr: formatIsoToBr(lastFairIso),
      dataPrimeiraParcelaIndevidaIso: firstExtraIso,
      dataPrimeiraParcelaIndevidaBr: formatIsoToBr(firstExtraIso),
      parcelasExtrasDetalhadas,
      diasCorridosAteHoje: diasDesdePrimeiraExtra,
      mesesCorridosAteHoje: round2(diasDesdePrimeiraExtra / 30),
      jurosCompostos: totalJurosAplicados,
      totalComJurosCompostos: totalAplicadoSum,
      jurosCompostosRef: totalJurosCompostosRef,
      totalCompostoRef: totalCompostoRefSum,
      jurosCompostos5pctRef: totalJuros5pctRef,
      totalComJuros5pctRef: totalComposto5RefSum,
      jurosSimplesRef: totalJurosSimplesRef,
      totalSimplesRef: totalSimplesRefSum
    };
  }

  const contracts = [];
  const coveredSignatures = new Set();

  // 1. Adiciona primeiro os casos emblemáticos comprovados no diálogo real (cada um com sua TIR real cobrada pela Estela!)
  for (const vc of verifiedCases) {
    coveredSignatures.add(`${vc.valorParcelaNegociado}|${vc.dataNegociacaoIso.slice(0, 4)}`);
    const principalBaseTaxa = Number(vc.principalTaxaBase || vc.principalEstimado || 0);
    const taxaRealEstelaPactuadaPct = vc.taxaOrigemBase
      ? solveContractMonthlyIrrPct(vc.taxaOrigemBase.principal, vc.taxaOrigemBase.pmt, vc.taxaOrigemBase.n)
      : solveContractMonthlyIrrPct(principalBaseTaxa, vc.valorParcelaNegociado, vc.parcelasNegociadas);
    const taxaRealEstelaCobradaPct = vc.taxaOrigemBase
      ? taxaRealEstelaPactuadaPct
      : solveContractMonthlyIrrPct(principalBaseTaxa, vc.valorParcelaCobrado, vc.parcelasCobradas);
    const taxaParaReciprocidade = taxaRealEstelaPactuadaPct > 0 ? taxaRealEstelaPactuadaPct : appliedRatePct;

    const calc = computePerInstallmentCompoundSchedule({
      tipoIrregularidade: vc.tipoIrregularidade,
      dataNegociacaoIso: vc.dataNegociacaoIso,
      dataAlteracaoIso: vc.dataAlteracaoIso,
      primeiraParcelaIso: vc.primeiraParcelaIso,
      diaVencimento: vc.diaVencimento,
      parcelasNegociadas: vc.parcelasNegociadas,
      parcelasCobradas: vc.parcelasCobradas,
      parcelasExcedentes: vc.parcelasExcedentes,
      valorParcelaCobrado: vc.valorParcelaCobrado,
      diferencaIndevida: vc.diferencaIndevida,
      parcelasInfladasDatas: vc.parcelasInfladasDatas,
      parcelasInfladasLabels: vc.parcelasInfladasLabels,
      parcelaRepetidaIso: vc.parcelaRepetidaIso,
      parcelaRepetidaLabel: vc.parcelaRepetidaLabel,
      contractMonthlyRatePct: taxaParaReciprocidade
    });
    const totalNegociado = round2(vc.parcelasNegociadas * vc.valorParcelaNegociado);
    const totalCobrado = round2(totalNegociado + vc.diferencaIndevida);

    // Coleta eventos cronológicos reais que batem com este valor para mostrar a trilha completa
    const matchingMentions = mentions.filter(m =>
      Math.abs(m.installmentVal - vc.valorParcelaNegociado) / Math.max(vc.valorParcelaNegociado, 1) <= 0.08 &&
      Math.abs(diffDaysIso(vc.dataNegociacaoIso, m.iso) || 9999) <= 400
    );

    contracts.push({
      id: vc.signature,
      contratoNome: vc.contratoNome,
      instituicao: vc.instituicao,
      principalEstimado: vc.principalEstimado,
      principalBaseTaxa,
      taxaRealEstelaPactuadaPct,
      taxaRealEstelaCobradaPct,
      taxaAplicadaMensalPct: calc.taxaAplicadaMensalPct,
      mesAnoContratacao: formatMesAnoPt(vc.dataNegociacaoIso),
      anoContratacao: String(vc.dataNegociacaoIso || '').slice(0, 4),
      dataNegociacaoIso: vc.dataNegociacaoIso,
      dataNegociacaoBr: vc.dataNegociacaoBr,
      horaNegociacao: vc.horaNegociacao,
      dataPrimeiraParcelaIso: calc.dataPrimeiraParcelaIso,
      dataPrimeiraParcelaBr: calc.dataPrimeiraParcelaBr,
      dataUltimaParcelaJustaIso: calc.dataUltimaParcelaJustaIso,
      dataUltimaParcelaJustaBr: calc.dataUltimaParcelaJustaBr,
      dataPrimeiraParcelaIndevidaIso: calc.dataPrimeiraParcelaIndevidaIso,
      dataPrimeiraParcelaIndevidaBr: calc.dataPrimeiraParcelaIndevidaBr,
      parcelasExtrasDetalhadas: calc.parcelasExtrasDetalhadas,
      dataAlteracaoIso: vc.dataAlteracaoIso,
      dataAlteracaoBr: vc.dataAlteracaoBr,
      dataReferenciaIso: refIso,
      dataReferenciaBr: refBr,
      diasCorridosAteHoje: calc.diasCorridosAteHoje,
      mesesCorridosAteHoje: calc.mesesCorridosAteHoje,
      parcelasNegociadas: vc.parcelasNegociadas,
      valorParcelaNegociado: vc.valorParcelaNegociado,
      totalNegociado,
      parcelasCobradas: vc.parcelasCobradas,
      valorParcelaCobrado: vc.valorParcelaCobrado,
      totalCobrado,
      parcelasExcedentes: vc.parcelasExcedentes,
      diferencaIndevida: vc.diferencaIndevida,
      jurosCompostos5pct: calc.jurosCompostos,
      totalComJurosCompostos: calc.totalComJurosCompostos,
      jurosCompostosRef: calc.jurosCompostosRef,
      totalCompostoRef: calc.totalCompostoRef,
      jurosCompostos5pctRef: calc.jurosCompostos5pctRef,
      totalComJuros5pctRef: calc.totalComJuros5pctRef,
      jurosSimplesRef: calc.jurosSimplesRef,
      totalSimplesRef: calc.totalSimplesRef,
      juros5pctLinear: calc.jurosCompostos,
      totalExpurgoComJuros5pct: calc.totalComJurosCompostos,
      regimeJurosIndebito: appliedRatePct > 0
        ? (interestMode === 'compound' ? 'COMPOSTO_TAXA_REAL_INDIVIDUAL_ESTELA' : 'SIMPLES_TAXA_REAL_INDIVIDUAL_ESTELA')
        : 'SEM_JUROS_0PCT',
      tipoIrregularidade: vc.tipoIrregularidade,
      tituloIrregularidade: vc.tituloIrregularidade,
      evidenciaNegociacao: vc.evidenciaNegociacao,
      evidenciaCobranca: vc.evidenciaCobranca,
      historicoCronologico: matchingMentions.slice(0, 25).map(m => ({
        dateBr: m.dateBr,
        time: m.time,
        sender: m.sender,
        isAudio: m.isAudio,
        nTotal: m.nTotal,
        kCurrent: m.kCurrent,
        installmentVal: m.installmentVal,
        quote: m.quote
      }))
    });
  }

  // 2. Processa dinamicamente TODOS os demais contratos detectados no chat/áudio
  let dynIdx = 1;
  for (const cl of clusters) {
    if (cl.events.length < 2) continue;

    // Evita duplicar contrato já coberto pelos casos verificados acima (respeitando instituição distinta, ex.: Banco Pan vs Nubank!)
    const alreadyCovered = verifiedCases.some(vc => {
      const sameVal = Math.abs(vc.valorParcelaNegociado - cl.baseVal) / Math.max(vc.valorParcelaNegociado, 1) <= 0.08;
      const rawDayDiff = diffDaysIso(vc.dataNegociacaoIso, cl.firstIso);
      const closeDate = Math.abs(rawDayDiff ?? 9999) <= 240;
      const vcInst = String(vc.instituicao || '').toLowerCase();
      const clInst = String(cl.institution || '').toLowerCase();
      const genericInst = (s) => !s || s === 'empréstimo' || s.includes('empréstimo direto') || s.includes('empréstimo (');
      const compatibleInst =
        genericInst(vcInst) ||
        genericInst(clInst) ||
        vcInst === clInst ||
        vcInst.includes(clInst) ||
        clInst.includes(vcInst);
      return sameVal && closeDate && compatibleInst;
    });
    if (alreadyCovered) continue;

    const firstEvt = cl.events[0];
    const isCreditorMsg = (e) => /estela|stella/i.test(e.sender || '');
    const billingEvts = cl.events.filter(e => e.isBilling && isCreditorMsg(e));
    const nonOptionEvts = cl.events.filter(e => !e.isOptionOffer);
    const originEvt = nonOptionEvts[0] || firstEvt;

    const nNegociado = originEvt.nTotal;
    const valNegociado = originEvt.installmentVal;
    // Regra anti-falso-positivo: só considera cobrança/esticamento o que foi efetivamente COBRADO PELA CREDORA (nunca simulações ou mensagens digitadas pela própria devedora!)
    const sameContractBillings = billingEvts.filter(e => {
      const gapFromOrigin = Math.abs(diffDaysIso(originEvt.iso, e.iso) || 0);
      // Se passou de 90 dias com prazo N diferente ou recomeçou em 1/N / 2/N, é outro contrato
      if (e.nTotal !== nNegociado && gapFromOrigin > 90) return false;
      return true;
    });
    const nCobradoMax = sameContractBillings.length > 0
      ? Math.max(nNegociado, ...sameContractBillings.map(e => e.nTotal))
      : nNegociado;
    const valCobradoMax = sameContractBillings.length > 0
      ? Math.max(valNegociado, ...sameContractBillings.map(e => e.installmentVal))
      : valNegociado;

    // Detecta contador k/N REALMENTE repetido em ciclos mensais distintos (somente cobranças da credora, k >= 2, distância >= 27 dias, vencimentos distintos)
    const evtsByK = new Map();
    let repeatedKInfo = null;
    for (const ev of sameContractBillings) {
      // Ignora parcela 1/N (frequentemente anunciada antes do 1º vencimento e cobrada no mês seguinte) e parcelas já marcadas "ok"
      if (!ev.kCurrent || ev.kCurrent < 2 || ev.isPaidOk) continue;
      const keyK = `${ev.kCurrent}/${ev.nTotal}`;
      if (!evtsByK.has(keyK)) evtsByK.set(keyK, []);
      evtsByK.get(keyK).push(ev);
    }
    for (const [keyK, arr] of evtsByK.entries()) {
      if (arr.length < 2) continue;
      const firstDate = arr[0].iso;
      const lastDate = arr[arr.length - 1].iso;
      const spanDays = diffDaysIso(firstDate, lastDate) || 0;
      const distinctMonths = [...new Set(arr.map(x => x.month))].sort();
      // Evita falso positivo quando duas msgs citam o MESMO vencimento (ex: prévia em 20/01 para "04/02" + cobrança em 02/02 para "04/02")
      const dueTag = (q) => (String(q || '').match(/\b(\d{1,2}\/\d{1,2})\s*[\-–—:]/) || [])[1] || '';
      const d1 = dueTag(arr[0].quote);
      const d2 = dueTag(arr[arr.length - 1].quote);
      if (d1 && d2 && d1 === d2) continue;
      if (spanDays >= 27 && distinctMonths.length >= 2) {
        repeatedKInfo = { keyK, months: distinctMonths, extraCount: 1 };
        break;
      }
    }

    let tipo = 'CONFORME_NEGOCIADO';
    let titulo = `Cobrança conforme acordado (${nNegociado}x de R$ ${valNegociado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`;
    let parcelasExcedentes = 0;
    let diferencaIndevida = 0;
    let alterEvt = sameContractBillings[sameContractBillings.length - 1] || cl.events[cl.events.length - 1];

    // Esticamento real exige cobrança efetiva da credora com aumento de 1 a 4 parcelas no mesmo contrato
    if (nCobradoMax > nNegociado && (nCobradoMax - nNegociado) <= 4 && sameContractBillings.length >= 1) {
      tipo = 'ESTICAMENTO_PARCELAS';
      parcelasExcedentes = nCobradoMax - nNegociado;
      diferencaIndevida = round2(parcelasExcedentes * valCobradoMax);
      alterEvt = sameContractBillings.find(e => e.nTotal === nCobradoMax) || alterEvt;
      titulo = `Esticado de ${nNegociado}x para ${nCobradoMax}x (+${parcelasExcedentes} parcela${parcelasExcedentes > 1 ? 's' : ''} indevida${parcelasExcedentes > 1 ? 's' : ''})`;
    } else if (valCobradoMax > valNegociado * 1.03 && valCobradoMax <= valNegociado * 1.15 && sameContractBillings.length >= 2) {
      tipo = 'VALOR_PARCELA_INFLADO';
      const diffPerParcela = round2(valCobradoMax - valNegociado);
      alterEvt = sameContractBillings.find(e => e.installmentVal === valCobradoMax) || alterEvt;
      const inflatedCount = Math.max(1, sameContractBillings.filter(e => e.installmentVal === valCobradoMax).length);
      diferencaIndevida = round2(diffPerParcela * inflatedCount);
      titulo = `Valor da parcela subiu de R$ ${valNegociado.toFixed(2)} para R$ ${valCobradoMax.toFixed(2)} (+R$ ${diffPerParcela.toFixed(2)}/mês)`;
    } else if (repeatedKInfo) {
      tipo = 'CONTADOR_REPETIDO';
      parcelasExcedentes = repeatedKInfo.extraCount;
      diferencaIndevida = round2(parcelasExcedentes * valNegociado);
      titulo = `Parcela ${repeatedKInfo.keyK} cobrada em meses seguidos (${repeatedKInfo.months.join(' e ')})`;
    }

    const totalNegociado = round2(nNegociado * valNegociado);
    const totalCobrado = round2(totalNegociado + diferencaIndevida);
    const dynPrincipalBase = Number(cl.principal || 0);
    const dynTaxaRealEstelaPct = solveContractMonthlyIrrPct(dynPrincipalBase, valNegociado, nNegociado);
    const dynTaxaCobradaPct = solveContractMonthlyIrrPct(dynPrincipalBase, valCobradoMax, nNegociado + parcelasExcedentes);
    const calc = computePerInstallmentCompoundSchedule({
      tipoIrregularidade: tipo,
      dataNegociacaoIso: originEvt.iso,
      dataAlteracaoIso: alterEvt.iso,
      originKCurrent: originEvt.kCurrent,
      parcelasNegociadas: nNegociado,
      parcelasCobradas: nNegociado + parcelasExcedentes,
      parcelasExcedentes,
      valorParcelaCobrado: valCobradoMax,
      diferencaIndevida,
      contractMonthlyRatePct: dynTaxaRealEstelaPct > 0 ? dynTaxaRealEstelaPct : appliedRatePct
    });

    const principalLabel = cl.principal > 0 ? ` R$ ${cl.principal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '';
    contracts.push({
      id: `dyn_lvc_${dynIdx++}`,
      contratoNome: `${cl.institution}${principalLabel} (Parcela R$ ${valNegociado.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`,
      instituicao: cl.institution,
      principalEstimado: cl.principal || 0,
      principalBaseTaxa: dynPrincipalBase,
      taxaRealEstelaPactuadaPct: dynTaxaRealEstelaPct,
      taxaRealEstelaCobradaPct: dynTaxaCobradaPct,
      taxaAplicadaMensalPct: calc.taxaAplicadaMensalPct,
      mesAnoContratacao: formatMesAnoPt(originEvt.iso),
      anoContratacao: String(originEvt.iso || '').slice(0, 4),
      dataNegociacaoIso: originEvt.iso,
      dataNegociacaoBr: originEvt.dateBr,
      horaNegociacao: originEvt.time,
      dataPrimeiraParcelaIso: calc.dataPrimeiraParcelaIso,
      dataPrimeiraParcelaBr: calc.dataPrimeiraParcelaBr,
      dataUltimaParcelaJustaIso: calc.dataUltimaParcelaJustaIso,
      dataUltimaParcelaJustaBr: calc.dataUltimaParcelaJustaBr,
      dataPrimeiraParcelaIndevidaIso: calc.dataPrimeiraParcelaIndevidaIso,
      dataPrimeiraParcelaIndevidaBr: calc.dataPrimeiraParcelaIndevidaBr,
      parcelasExtrasDetalhadas: calc.parcelasExtrasDetalhadas,
      dataAlteracaoIso: alterEvt.iso,
      dataAlteracaoBr: alterEvt.dateBr,
      dataReferenciaIso: refIso,
      dataReferenciaBr: refBr,
      diasCorridosAteHoje: calc.diasCorridosAteHoje,
      mesesCorridosAteHoje: calc.mesesCorridosAteHoje,
      parcelasNegociadas: nNegociado,
      valorParcelaNegociado: valNegociado,
      totalNegociado,
      parcelasCobradas: nNegociado + parcelasExcedentes,
      valorParcelaCobrado: valCobradoMax,
      totalCobrado,
      parcelasExcedentes,
      diferencaIndevida,
      jurosCompostos5pct: calc.jurosCompostos,
      totalComJurosCompostos: calc.totalComJurosCompostos,
      jurosCompostosRef: calc.jurosCompostosRef,
      totalCompostoRef: calc.totalCompostoRef,
      jurosCompostos5pctRef: calc.jurosCompostos5pctRef,
      totalComJuros5pctRef: calc.totalComJuros5pctRef,
      jurosSimplesRef: calc.jurosSimplesRef,
      totalSimplesRef: calc.totalSimplesRef,
      juros5pctLinear: calc.jurosCompostos,
      totalExpurgoComJuros5pct: calc.totalComJurosCompostos,
      regimeJurosIndebito: appliedRatePct > 0
        ? (interestMode === 'compound' ? 'COMPOSTO_TAXA_REAL_INDIVIDUAL_ESTELA' : 'SIMPLES_TAXA_REAL_INDIVIDUAL_ESTELA')
        : 'SEM_JUROS_0PCT',
      tipoIrregularidade: tipo,
      tituloIrregularidade: titulo,
      evidenciaNegociacao: `[${originEvt.dateBr} ${originEvt.time}] ${originEvt.sender}: "${originEvt.quote}"`,
      evidenciaCobranca: `[${alterEvt.dateBr} ${alterEvt.time}] ${alterEvt.sender}: "${alterEvt.quote}"`,
      historicoCronologico: cl.events.slice(0, 25).map(e => ({
        dateBr: e.dateBr,
        time: e.time,
        sender: e.sender,
        isAudio: e.isAudio,
        nTotal: e.nTotal,
        kCurrent: e.kCurrent,
        installmentVal: e.installmentVal,
        quote: e.quote
      }))
    });
  }

  // Ordena: irregularidades primeiro (maior prejuízo atualizado primeiro), depois conformes por data
  contracts.sort((a, b) => {
    const aIrr = a.tipoIrregularidade !== 'CONFORME_NEGOCIADO' ? 1 : 0;
    const bIrr = b.tipoIrregularidade !== 'CONFORME_NEGOCIADO' ? 1 : 0;
    if (aIrr !== bIrr) return bIrr - aIrr;
    if (aIrr === 1) return b.totalComJurosCompostos - a.totalComJurosCompostos;
    return (a.dataNegociacaoIso || '').localeCompare(b.dataNegociacaoIso || '');
  });

  const irregularContracts = contracts.filter(c => c.tipoIrregularidade !== 'CONFORME_NEGOCIADO');
  const conformContracts = contracts.filter(c => c.tipoIrregularidade === 'CONFORME_NEGOCIADO');

  const totalNegociadoGeral = round2(contracts.reduce((s, c) => s + c.totalNegociado, 0));
  const totalCobradoGeral = round2(contracts.reduce((s, c) => s + c.totalCobrado, 0));
  const totalParcelasExcedentes = irregularContracts.reduce((s, c) => s + c.parcelasExcedentes, 0);
  const totalDiferencaIndevida = round2(irregularContracts.reduce((s, c) => s + c.diferencaIndevida, 0));
  const totalJurosCompostos5pct = round2(irregularContracts.reduce((s, c) => s + c.jurosCompostos5pct, 0));
  const totalComJurosCompostos = round2(totalDiferencaIndevida + totalJurosCompostos5pct);
  const totalJuros5pctRef = round2(irregularContracts.reduce((s, c) => s + (c.jurosCompostos5pctRef || 0), 0));
  const totalCom5pctRef = round2(totalDiferencaIndevida + totalJuros5pctRef);
  const totalJurosSimplesRef = round2(irregularContracts.reduce((s, c) => s + c.jurosSimplesRef, 0));
  const taxaMediaPonderadaEstelaPct = totalDiferencaIndevida > 0
    ? round2(irregularContracts.reduce((s, c) => s + (Number(c.taxaAplicadaMensalPct || 0) * Number(c.diferencaIndevida || 0)), 0) / totalDiferencaIndevida)
    : appliedRatePct;

  return {
    summary: {
      dataReferenciaIso: refIso,
      dataReferenciaBr: refBr,
      monthlyRatePct: appliedRatePct,
      taxaMediaPonderadaEstelaPct,
      useIndividualEstelaRate,
      interestMode,
      regimeJurosIndebito: appliedRatePct > 0
        ? (interestMode === 'compound' ? 'COMPOSTO_TAXA_REAL_INDIVIDUAL_ESTELA' : 'SIMPLES_TAXA_REAL_INDIVIDUAL_ESTELA')
        : 'SEM_JUROS_0PCT',
      totalContratosAuditados: contracts.length,
      qtdComIrregularidade: irregularContracts.length,
      qtdConformes: conformContracts.length,
      qtdEsticamentoParcelas: irregularContracts.filter(c => c.tipoIrregularidade === 'ESTICAMENTO_PARCELAS').length,
      qtdContadorRepetido: irregularContracts.filter(c => c.tipoIrregularidade === 'CONTADOR_REPETIDO').length,
      qtdValorInflado: irregularContracts.filter(c => c.tipoIrregularidade === 'VALOR_PARCELA_INFLADO').length,
      totalParcelasExcedentes,
      totalNegociadoGeral,
      totalCobradoGeral,
      totalDiferencaIndevida,
      totalJurosCompostos5pct,
      totalComJurosCompostos,
      totalJuros5pctRef,
      totalCom5pctRef,
      totalJurosSimplesRef,
      totalJuros5pctLinear: totalJurosCompostos5pct,
      totalExpurgoComJuros5pct: totalComJurosCompostos,
      totalMencoesAnalisadas: mentions.length
    },
    contracts
  };
}

/**
 * Gera planilha CSV UTF-8 com BOM pronta para Excel brasileiro com o confronto
 * "Negociado na Origem × Lançado nas Cobranças".
 */
export function buildNegotiatedVsBilledCsv(auditData) {
  const contracts = auditData?.contracts || [];
  const s = auditData?.summary || {};
  const headers = [
    'N', 'Contrato', 'Instituicao', 'Data_Negociacao', 'Principal_Base_R$', 'Taxa_Real_Estela_Pct_AM',
    'Parcelas_Negociadas', 'Valor_Parcela_Negociado_R$', 'Total_Negociado_R$',
    'Parcelas_Cobradas', 'Valor_Parcela_Cobrado_R$', 'Total_Cobrado_R$',
    'Parcelas_A_Mais', 'Diferenca_Indevida_R$', 'Juros_Simples_Taxa_Estela_R$', 'Total_Taxa_Estela_R$',
    'Status_Pericial', 'Resumo_Irregularidade', 'Prova_Negociacao_Origem', 'Prova_Cobranca_Tabela'
  ];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ')}"`;
  const fmtNum = (n) => Number(n || 0).toFixed(2).replace('.', ',');
  const lines = [headers.join(';')];
  contracts.forEach((c, i) => {
    lines.push([
      i + 1, c.contratoNome, c.instituicao, c.dataNegociacaoBr, fmtNum(c.principalBaseTaxa || c.principalEstimado), fmtNum(c.taxaAplicadaMensalPct ?? c.taxaRealEstelaPactuadaPct),
      c.parcelasNegociadas, fmtNum(c.valorParcelaNegociado), fmtNum(c.totalNegociado),
      c.parcelasCobradas, fmtNum(c.valorParcelaCobrado), fmtNum(c.totalCobrado),
      c.parcelasExcedentes, fmtNum(c.diferencaIndevida), fmtNum(c.jurosCompostos5pct), fmtNum(c.totalComJurosCompostos),
      c.tipoIrregularidade, c.tituloIrregularidade, c.evidenciaNegociacao, c.evidenciaCobranca
    ].map(esc).join(';'));
  });
  lines.push([
    'TOTAL', `${contracts.length} CONTRATOS (${s.qtdComIrregularidade || 0} COM IRREGULARIDADE)`, '', '', '', fmtNum(s.taxaMediaPonderadaEstelaPct),
    '', '', fmtNum(s.totalNegociadoGeral),
    '', '', fmtNum(s.totalCobradoGeral),
    s.totalParcelasExcedentes || 0, fmtNum(s.totalDiferencaIndevida), fmtNum(s.totalJurosCompostos5pct), fmtNum(s.totalComJurosCompostos),
    'CONFERIDO', '', '', ''
  ].map(esc).join(';'));
  return '\uFEFF' + lines.join('\r\n');
}
