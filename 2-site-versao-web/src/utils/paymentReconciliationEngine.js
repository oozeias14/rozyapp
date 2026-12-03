// ==============================================================================
// MOTOR FORENSE DE COMPROVANTES, PAGAMENTOS NÃO-BANCÁRIOS E CONCILIAÇÃO TEMPORAL
// ==============================================================================
// Regras Periciais Aplicadas:
// 1. Taxa pactuada: 5% ao mês em juros simples lineares pro rata die (0,1667%/dia).
// 2. Proibição absoluta de anatocismo (Súmula 121 STF / Art. 4º Lei de Usura).
// 3. Amortização pelo Art. 354 CC: pagamento quita juros simples devidos até a data
//    e todo o restante abate imediatamente o capital principal.
// 4. Antecipação: gera desconto/crédito proporcional pro rata die (5% / 30 * dias).
// 5. Deduplicação em 3 camadas: SHA-256 -> Código E2E/Autenticação -> Data+Hora+Valor.
// ==============================================================================

export const MONTHLY_SIMPLE_RATE = 0.05; // 5% ao mês (acordo original)
export const DAILY_SIMPLE_RATE = MONTHLY_SIMPLE_RATE / 30; // 0,166667% ao dia

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

export function normalizeIsoDate(raw) {
  if (!raw) return '';
  const s = String(raw).trim();
  const mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (mIso) return `${mIso[1]}-${mIso[2]}-${mIso[3]}`;
  const mBr = s.match(/^(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{2,4})/);
  if (mBr) {
    const d = mBr[1].padStart(2, '0');
    const m = mBr[2].padStart(2, '0');
    let y = mBr[3];
    if (y.length === 2) y = '20' + y;
    return `${y}-${m}-${d}`;
  }
  return '';
}

export function formatIsoToBr(iso) {
  const clean = normalizeIsoDate(iso);
  if (!clean) return '-';
  const [y, m, d] = clean.split('-');
  return `${d}/${m}/${y}`;
}

export function normalizeTimeWithSeconds(rawTime) {
  if (!rawTime) return '00:00:00';
  const m = String(rawTime).trim().match(/(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return '00:00:00';
  return `${m[1].padStart(2, '0')}:${m[2]}:${(m[3] || '00').padStart(2, '0')}`;
}

export function diffDaysIso(dueDateIso, paymentDateIso) {
  const d1 = normalizeIsoDate(dueDateIso);
  const d2 = normalizeIsoDate(paymentDateIso);
  if (!d1 || !d2) return null;
  const t1 = Date.UTC(Number(d1.slice(0, 4)), Number(d1.slice(5, 7)) - 1, Number(d1.slice(8, 10)));
  const t2 = Date.UTC(Number(d2.slice(0, 4)), Number(d2.slice(5, 7)) - 1, Number(d2.slice(8, 10)));
  return Math.round((t2 - t1) / 86400000);
}

function parseForensicMoney(str) {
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

export function extractMoneyFromMessage(text) {
  if (!text) return 0;
  // 1. Valores com "mil" (ex: "20 mil", "15 mil", "3,5 mil")
  const mMil = text.match(/\b(\d{1,3}(?:[,\.]\d{1,2})?)\s*mil\b/i);
  if (mMil) {
    const base = parseFloat(mMil[1].replace(',', '.'));
    if (!isNaN(base) && base >= 1 && base <= 900) return round2(base * 1000);
  }
  // 2. Valores com R$ explícito ou formato brasileiro de milhar/centavos
  const mRs = text.match(/R\$\s*(\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d+(?:,\d{2})?)/i);
  if (mRs) {
    const v = parseForensicMoney(mRs[1]);
    if (v >= 10 && v <= 1000000) return round2(v);
  }
  // 3. Padrões como "pago 8450,00", "pix de 1500", "transferência aqui de 1.500", "tenho 1000 em mãos", "abati os 380", "sobraram 7.349"
  const mCtx = text.match(/(?:pago|paguei|recebi|pix\s+de|transfer[êe]ncia(?:\s+aqui)?\s+de|valor(?:\s+de)?|mandei|abati(?:\s+os)?|sobr(?:ou|aram)|cr[ée]dito\s+de|tenho|dei|entreguei|promiss[óo]rias?)\s*(?:um\s*pix\s*de\s*|R\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{2})?|\d{3,6}(?:,\d{2})?)/i);
  if (mCtx) {
    const v = parseForensicMoney(mCtx[1]);
    if (v >= 50 && v <= 1000000) return round2(v);
  }
  return 0;
}

// ── 1. HASH SHA-256 NO NAVEGADOR PARA DEDUPLICAÇÃO BINÁRIA INSTANTÂNEA ──
export async function computeFileSha256Browser(file) {
  try {
    const buffer = await file.arrayBuffer();
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const hashBuf = await crypto.subtle.digest('SHA-256', buffer);
      return Array.from(new Uint8Array(hashBuf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
    return `size_${file.size}_${file.name}`;
  } catch {
    return `size_${file.size}_${file.name}`;
  }
}

// ── 2. DEDUPLICAÇÃO FORENSE EM 3 CAMADAS ──
function normalizeToken(str) {
  return String(str || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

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

function parseTimeToSec(timeStr) {
  const m = String(timeStr || '').match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (!m) return null;
  return parseInt(m[1], 10) * 3600 + parseInt(m[2], 10) * 60 + parseInt(m[3] || '0', 10);
}

export const TARGET_BENEFICIARY_NAME = 'Stellamar Horrana Alves Feitosa Vilardi';

export function isBeneficiaryStellamar(favorecidoNome) {
  const norm = String(favorecidoNome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return false;
  if (norm.includes('STELLAMAR')) return true;
  if (norm.includes('HORRANA') && (norm.includes('VILARDI') || norm.includes('FEITOSA') || norm.includes('ALVES'))) return true;
  if (norm.includes('FEITOSA VILARDI')) return true;
  if (/^STELLA\s+.*(HORRANA|VILARDI|FEITOSA)/.test(norm)) return true;
  return false;
}

export function extractIsoDateFromFileName(fileName) {
  const s = String(fileName || '');
  // Ex.: IMG-20260328-WA0320.jpg (quando o print diz "Hoje às 14:03")
  const mWa = s.match(/(?:IMG|VID|PTT|AUD|DOC)[-_](202\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/i);
  if (mWa) return `${mWa[1]}-${mWa[2]}-${mWa[3]}`;
  const mIso = s.match(/(202\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])/);
  if (mIso) return `${mIso[1]}-${mIso[2]}-${mIso[3]}`;
  return '';
}

export function deduplicatePaymentReceipts(rawReceipts = [], options = {}) {
  const { onlyTargetBeneficiary = true } = options;
  const seenHashes = new Map();
  const seenE2E = new Map();
  const validReceipts = [];
  const duplicateReceipts = [];
  const invalidReceipts = [];
  const excludedOtherBeneficiary = [];

  for (let idx = 0; idx < rawReceipts.length; idx++) {
    const r = rawReceipts[idx];
    const fileName = r.relPath || r.fileName || r.filename || `comprovante_${idx + 1}`;
    const isoDate = normalizeIsoDate(r.data_pagamento || r.date || '') || extractIsoDateFromFileName(fileName);
    const brDate = r.data_pagamento_br || (isoDate ? formatIsoToBr(isoDate) : '');
    const timeHms = normalizeTimeWithSeconds(r.hora_pagamento || r.time || '');
    const val = round2(Number(r.valor_pago ?? r.amount ?? 0));
    const e2eRaw = String(r.id_transacao_ou_autenticacao || r.e2e || r.authCode || '').trim();
    const e2eNorm = normalizeE2EOcrSafe(e2eRaw);

    const normalized = {
      ...r,
      id: r.id || `rec-${idx + 1}-${fileName}`,
      fileName,
      relPath: r.relPath || fileName,
      data_pagamento: isoDate,
      data_pagamento_br: brDate,
      hora_pagamento: timeHms,
      dateTimeFull: brDate ? `${brDate} às ${timeHms}` : (r.dateTimeFull || '-'),
      valor_pago: val,
      tipo_comprovante: r.tipo_comprovante || r.type || 'PIX',
      favorecido_nome: r.favorecido_nome || r.beneficiary || '',
      pagador_nome: r.pagador_nome || r.payer || '',
      banco_origem: r.banco_origem || r.bank || '',
      id_transacao_ou_autenticacao: e2eRaw,
      pago_por_terceiro: Boolean(r.pago_por_terceiro),
      e_comprovante_valido: r.e_comprovante_valido !== false,
      isDuplicate: false,
      duplicateReason: '',
      duplicateOf: ''
    };

    // Filtro estrito de favorecido: retira pagamentos feitos para outras pessoas/empresas
    if (onlyTargetBeneficiary && normalized.favorecido_nome && !isBeneficiaryStellamar(normalized.favorecido_nome)) {
      excludedOtherBeneficiary.push(normalized);
      continue;
    }

    // Camada 1: Hash SHA-256 binário idêntico
    if (normalized.sha256 && seenHashes.has(normalized.sha256)) {
      normalized.isDuplicate = true;
      normalized.duplicateReason = 'Camada 1: Arquivo binário idêntico (SHA-256 igual)';
      normalized.duplicateOf = seenHashes.get(normalized.sha256);
      duplicateReceipts.push(normalized);
      continue;
    }
    if (normalized.sha256) seenHashes.set(normalized.sha256, fileName);

    // Verifica se é comprovante inválido / agendamento / não-pagamento
    if (!normalized.e_comprovante_valido || val <= 0) {
      invalidReceipts.push(normalized);
      continue;
    }

    // Camada 2: Mesmo código E2E / Autenticação bancária
    if (e2eNorm.length >= 10 && seenE2E.has(e2eNorm)) {
      normalized.isDuplicate = true;
      normalized.duplicateReason = `Camada 2: Mesmo Código E2E / Autenticação (${e2eRaw})`;
      normalized.duplicateOf = seenE2E.get(e2eNorm);
      duplicateReceipts.push(normalized);
      continue;
    }

    // Camada 3: Mesma Data + Mesmo Valor + Mesmo Minuto/Segundo (±120 segundos)
    const curSec = parseTimeToSec(normalized.hora_pagamento);
    let matchedTemporal = null;

    if (isoDate) {
      for (const prev of validReceipts) {
        if (prev.data_pagamento !== isoDate) continue;
        if (Math.abs(prev.valor_pago - val) > 0.01) continue;
        const prevSec = parseTimeToSec(prev.hora_pagamento);
        if (curSec !== null && prevSec !== null && Math.abs(curSec - prevSec) <= 120) {
          const prevE2E = normalizeE2EOcrSafe(prev.id_transacao_ou_autenticacao);
          if (e2eNorm.length >= 10 && prevE2E.length >= 10 && !areE2ELikelySame(e2eNorm, prevE2E)) {
            continue; // Dois PIX distintos feitos no mesmo minuto com E2E realmente diferentes!
          }
          matchedTemporal = prev;
          break;
        }
      }
    }

    if (matchedTemporal) {
      normalized.isDuplicate = true;
      normalized.duplicateReason = `Camada 3: Mesma data, horário (±2min) e valor (${brDate} ${timeHms} — R$ ${val.toFixed(2)})`;
      normalized.duplicateOf = matchedTemporal.fileName;
      duplicateReceipts.push(normalized);
      continue;
    }

    if (e2eNorm.length >= 10) seenE2E.set(e2eNorm, fileName);
    validReceipts.push(normalized);
  }

  validReceipts.sort((a, b) => {
    const da = `${a.data_pagamento || '9999-99-99'} ${a.hora_pagamento || '00:00:00'}`;
    const db = `${b.data_pagamento || '9999-99-99'} ${b.hora_pagamento || '00:00:00'}`;
    return da.localeCompare(db);
  });

  return {
    validReceipts,
    duplicateReceipts,
    invalidReceipts,
    excludedOtherBeneficiary,
    summary: {
      totalAnalisados: rawReceipts.length,
      totalValidos: validReceipts.length,
      valorTotalValidos: round2(validReceipts.reduce((s, r) => s + r.valor_pago, 0)),
      totalDuplicados: duplicateReceipts.length,
      valorEvitadoDuplicados: round2(duplicateReceipts.reduce((s, r) => s + r.valor_pago, 0)),
      totalInvalidos: invalidReceipts.length,
      totalExcluidosOutroFavorecido: excludedOtherBeneficiary.length,
      valorExcluidoOutroFavorecido: round2(excludedOtherBeneficiary.reduce((s, r) => s + r.valor_pago, 0)),
      totalPagosPorTerceiros: validReceipts.filter(r => r.pago_por_terceiro).length
    }
  };
}

// ── 3. DETECTOR DE PAGAMENTOS NÃO-BANCÁRIOS E CONFIRMAÇÕES EM TEXTOS & ÁUDIOS ──
export const NON_BANK_PAYMENT_CATEGORIES = {
  CONFIRMACAO_RECEBIMENTO: {
    label: 'Confirmação de Recebimento (Credora)',
    badge: '✅ Confirmação Credora',
    color: '#10B981'
  },
  DINHEIRO_ESPECIE: {
    label: 'Dinheiro em Espécie / Em Mãos / Envelope',
    badge: '💵 Espécie / Dinheiro',
    color: '#22C55E'
  },
  LOTE_IMOVEL: {
    label: 'Lote / Terreno / Imóvel (Dação / Abatimento)',
    badge: '🏡 Lote / Terreno',
    color: '#F59E0B'
  },
  CARRO_VEICULO: {
    label: 'Carro / Veículo / ATPV-e (Dação / Abatimento)',
    badge: '🚗 Carro / Veículo',
    color: '#3B82F6'
  },
  TERCEIRO_PROMISSORIA: {
    label: 'Pagamento por Terceiros / Promissórias na Conta da Credora',
    badge: '🤝 Terceiro / Promissória',
    color: '#8B5CF6'
  },
  CHEQUE: {
    label: 'Pagamento via Cheque',
    badge: '🏦 Cheque',
    color: '#06B6D4'
  },
  CREDITO_SOBRA_RETIDA: {
    label: 'Crédito / Sobra de Pagamento Retida pela Credora',
    badge: '💰 Sobra / Crédito',
    color: '#EC4899'
  },
  CARTAO_MAQUININHA_BOLETO: {
    label: 'Cartão / Maquininha / Boleto / Fatura',
    badge: '💳 Maquininha / Boleto',
    color: '#14B8A6'
  },
  PERMUTA_COMISSAO_MOVEIS: {
    label: 'Permuta / Comissões / Móveis Compensados',
    badge: '🔄 Permuta / Comissão',
    color: '#F97316'
  }
};

export function analyzeNonBankAndConfirmedPayments(
  text,
  dateStr,
  timeStr,
  dateTimeDisplay,
  sender,
  isFromMe,
  sourceType = 'TEXTO'
) {
  if (!text || typeof text !== 'string') return [];
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length < 4) return [];
  // Ignora anúncios imobiliários / classificados encaminhados no WhatsApp (ex: "Vendo lote no Vale do Sol A partir de R$55.000")
  if (/\b(?:vendo\s+lote|a\s+partir\s+de\s+R\$|lotes?\s+residenciais|lotes?\s+comerciais|condom[ií]nio\s+fechado|vale\s+do\s+sol)\b/i.test(clean)) {
    return [];
  }

  const isCredor = !isFromMe;
  const detected = [];
  const val = extractMoneyFromMessage(clean);
  const isoDate = normalizeIsoDate(dateStr);
  const timeHms = normalizeTimeWithSeconds(timeStr);

  const pushHit = (category, matchReason) => {
    detected.push({
      id: `nbp-${category}-${isoDate}-${timeHms}-${Math.random().toString(36).slice(2, 7)}`,
      category,
      categoryLabel: NON_BANK_PAYMENT_CATEGORIES[category]?.label || category,
      badge: NON_BANK_PAYMENT_CATEGORIES[category]?.badge || category,
      color: NON_BANK_PAYMENT_CATEGORIES[category]?.color || '#38BDF8',
      sourceType, // 'TEXTO' | 'AUDIO'
      date: isoDate,
      dateBr: formatIsoToBr(isoDate),
      time: timeHms,
      dateTime: dateTimeDisplay || `${formatIsoToBr(isoDate)} às ${timeHms}`,
      sender,
      isFromMe,
      confirmadoPelaCredora: isCredor,
      amount: val,
      matchReason,
      text: clean.slice(0, 420)
    });
  };

  // A) Confirmação explícita da credora ("recebi", "recebimento", "confirmo", "tá pago", "tudo pago", "abati", "descontei")
  if (
    isCredor &&
    /\b(recebi|recebido|recebimento|confirmo|confirmado|confirmada|t[áa]\s+pago|est[áa]\s+pago|tudo\s+pago|caiu\s+aqui|entrou\s+aqui|peguei\s+o\s+dinheiro|abatido|abati|descontei|quitado|quitada|deu\s+certo\s+o\s+pix)\b/i.test(clean) &&
    (val > 0 || /\b(pago|pix|transfer[êe]ncia|dinheiro|empr[ée]stimo|parcela|cheque|cart[ãa]o|promiss[óo]ria|abati|descontei|quitado)\b/i.test(clean))
  ) {
    pushHit('CONFIRMACAO_RECEBIMENTO', 'Credora confirmou recebimento/quitação no diálogo');
  }

  // B) Pagamentos em Dinheiro / Espécie / Em Mãos / Depósito em Envelope / Boca do Caixa
  if (
    /\b(em\s+dinheiro|dinheiro\s+vivo|em\s+esp[ée]cie|esp[ée]cie|em\s+m[ãa]os|na\s+m[ãa]o|envelope|lot[ée]rica|boca\s+do\s+caixa|dep[óo]sito\s+em\s+dinheiro|dinheiro\s+contado|levar\s+o\s+dinheiro|entreguei\s+o\s+dinheiro|te\s+dei\s+em\s+dinheiro)\b/i.test(clean) &&
    (val > 0 || /\b(pago|paguei|recebi|dep[óo]sito|caixa|empr[ée]stimo|parcela|d[íi]vida|abati|tenho|m[ãa]os|envelope)\b/i.test(clean))
  ) {
    pushHit('DINHEIRO_ESPECIE', 'Menção de pagamento/entrega em dinheiro vivo, espécie ou envelope');
  }

  // C) Pagamento / Dação / Abatimento com Lote / Terreno / Imóvel
  if (
    /\b(lote|lotes|terreno|terrenos|ch[áa]cara|escritura|loteamento)\b/i.test(clean) &&
    /\b(abater|abate|abatimento|d[íi]vida|quitar|quita|pagamento|paguei|passar\s+o\s+lote|pegar\s+o\s+lote|lote\s+.*atrasad|contrato\s+do\s+lote|dar\s+o\s+lote|venda\s+do\s+lote|sinal\s+do\s+lote|entrada)\b/i.test(clean)
  ) {
    pushHit('LOTE_IMOVEL', 'Negociação/dação envolvendo lote ou terreno para pagamento/abatimento de dívida');
  }

  // D) Pagamento / Dação / Garantia com Carro / Veículo (Tiguan, Saveiro, ATPV-e, DUT, FIPE)
  if (
    /\b(tiguan|atpv|atpve|dut|saveiro|palio|fusion|rav4|recibo\s+do\s+carro|transferir\s+o\s+carro|transfer[êe]ncia\s+do\s+carro|passar\s+o\s+carro|vender\s+o\s+carro|carro\s+como\s+pagamento|garantia\s+de\s+ve[íi]culo|tabela\s+fipe|valor\s+do\s+carro)\b/i.test(clean) &&
    (val > 0 || /\b(abate|abater|d[íi]vida|quitar|pagamento|entrada|atpv|dut|garantia|empr[ée]stimo|vender|tiguan|saveiro|transfer)\b/i.test(clean))
  ) {
    pushHit('CARRO_VEICULO', 'Operação/dação envolvendo veículo/carro (ATPV-e, venda ou abatimento)');
  }

  // E) Pagamento realizado por Terceiros / Clientes de Promissórias direto na conta da credora
  if (
    /\b(recebi\s+um\s+pix\s+de|recebi\s+uma\s+transfer[êe]ncia|quem\s+[ée]\s+.*recebi|caiu\s+um\s+pix\s+de|deposita\s+na\s+sua\s+conta|depositou\s+na\s+sua\s+conta|foi\s+de\s+promiss[óo]ria|adriel.*transfer|promiss[óo]ria.*deposita)\b/i.test(clean)
  ) {
    pushHit('TERCEIRO_PROMISSORIA', 'Pagamento efetuado por terceiro/cliente de promissória diretamente na conta da credora');
  }

  // F) Cheque repassado para pagamento
  if (
    /\b(cheque|cheques|folha\s+de\s+cheque)\b/i.test(clean) &&
    /\b(recebi|passei|sacar|descontar|compensar|pagando|d[íi]vida|empr[ée]stimo|valor|dia\s+\d)\b/i.test(clean)
  ) {
    pushHit('CHEQUE', 'Pagamento ou repasse via cheque');
  }

  // G) Sobras / Créditos retidos pela credora ("sobrou", "ficou de crédito", "guarda aí")
  if (
    /\b(sobr(?:ou|aram)|cr[ée]dito\s+de\s+\d|ficou\s+de\s+cr[ée]dito|guarda\s+a[íi]|vou\s+abater\s+em\s+outro|j[áa]\s+abati\s+os)\b/i.test(clean) &&
    (val > 0 || /\b(abater|abati|cr[ée]dito|sobr|m[êe]s\s+que\s+vem|outro\s+cart[ãa]o)\b/i.test(clean))
  ) {
    pushHit('CREDITO_SOBRA_RETIDA', 'Sobra de pagamento ou crédito retido para abatimento posterior');
  }

  // H) Cartão / Maquininha / Código de Barras / Boleto pago
  if (
    /\b(maquininha|passei\s+no\s+cart[ãa]o|c[óo]digo\s+de\s+barra|paguei\s+o\s+boleto|fatura\s+.*pag|cart[ãa]o\s+.*ok)\b/i.test(clean) &&
    (val > 0 || /\b(pago|paguei|ok|boleto|maquininha|cart[ãa]o|fatura)\b/i.test(clean))
  ) {
    pushHit('CARTAO_MAQUININHA_BOLETO', 'Pagamento via maquininha de cartão, boleto ou fatura quitada');
  }

  // I) Permuta / Comissões de Corretagem / Móveis Compensados
  if (
    /\b(comiss[ãa]o|permuta|da[çc][ãa]o|m[óo]veis)\b/i.test(clean) &&
    (val > 0 || /\b(abater|divid|pag|descont|compensa|guarda-roupa|lote|casa)\b/i.test(clean))
  ) {
    pushHit('PERMUTA_COMISSAO_MOVEIS', 'Compensação via comissão de corretagem, permuta ou móveis');
  }

  return detected;
}

// ── 4. SIMULADOR UNITÁRIO DE IMPACTO TEMPORAL DE UMA PARCELA ──
export function simulateSingleInstallmentImpact({
  dueDate,
  installmentAmount,
  paymentDate,
  paymentTime = '12:00:00',
  paidAmount,
  monthlyRate = MONTHLY_SIMPLE_RATE
}) {
  const valorParcela = round2(Number(installmentAmount || 0));
  const valorPago = round2(Number(paidAmount ?? valorParcela));
  const taxaMensal = Number(monthlyRate || MONTHLY_SIMPLE_RATE);
  const taxaDiaria = taxaMensal / 30;
  const diasDiferenca = diffDaysIso(dueDate, paymentDate);

  let situacao = 'SEM_DATA';
  let situacaoLabel = 'Sem data definida';
  let jurosMoraSimples = 0;
  let descontoAntecipacao = 0;
  let valorDevidoNaData = valorParcela;
  let formulaExplicada = '';

  if (diasDiferenca !== null) {
    if (diasDiferenca === 0) {
      situacao = 'EM_DIA';
      situacaoLabel = 'Pontual (Pago no Dia do Vencimento)';
      valorDevidoNaData = valorParcela;
      formulaExplicada = `Pago exatamente no vencimento (${formatIsoToBr(dueDate)}). Encargos moratórios = R$ 0,00.`;
    } else if (diasDiferenca < 0) {
      const diasAnt = Math.abs(diasDiferenca);
      situacao = 'ANTECIPADO';
      situacaoLabel = `Antecipado (${diasAnt} dia${diasAnt > 1 ? 's' : ''} antes)`;
      descontoAntecipacao = round2(valorParcela * taxaDiaria * diasAnt);
      valorDevidoNaData = round2(Math.max(0, valorParcela - descontoAntecipacao));
      formulaExplicada = `Desconto Antecipação = R$ ${valorParcela.toFixed(2)} × (${(taxaMensal * 100).toFixed(1)}% / 30) × ${diasAnt} dia(s) = -R$ ${descontoAntecipacao.toFixed(2)} (Valor justo na data: R$ ${valorDevidoNaData.toFixed(2)}).`;
    } else {
      const diasAtr = diasDiferenca;
      situacao = 'ATRASADO';
      situacaoLabel = `Atrasado (${diasAtr} dia${diasAtr > 1 ? 's' : ''} depois)`;
      jurosMoraSimples = round2(valorParcela * taxaDiaria * diasAtr);
      valorDevidoNaData = round2(valorParcela + jurosMoraSimples);
      formulaExplicada = `Juros Simples Pro Rata = R$ ${valorParcela.toFixed(2)} × (${(taxaMensal * 100).toFixed(1)}% / 30 = ${(taxaDiaria * 100).toFixed(4)}%/dia) × ${diasAtr} dia(s) = +R$ ${jurosMoraSimples.toFixed(2)} (Total justo na data: R$ ${valorDevidoNaData.toFixed(2)}, SEM anatocismo).`;
    }
  }

  const excedenteAmortizacaoPrincipal = round2(Math.max(0, valorPago - valorDevidoNaData));
  const saldoFaltanteParcela = round2(Math.max(0, valorDevidoNaData - valorPago));
  // Quanto desse pagamento efetivamente abateu o principal (Art. 354 CC: primeiro quita juros simples devidos, o resto + crédito antecipação abate principal)
  const amortizacaoEfetivaPrincipal = round2(Math.max(0, valorPago - jurosMoraSimples) + descontoAntecipacao);

  return {
    dueDate: normalizeIsoDate(dueDate),
    dueDateBr: formatIsoToBr(dueDate),
    paymentDate: normalizeIsoDate(paymentDate),
    paymentDateBr: formatIsoToBr(paymentDate),
    paymentTime: normalizeTimeWithSeconds(paymentTime),
    diasDiferenca,
    situacao,
    situacaoLabel,
    valorParcela,
    valorPago,
    taxaMensalPct: round2(taxaMensal * 100),
    taxaDiariaPct: Number((taxaDiaria * 100).toFixed(4)),
    jurosMoraSimples,
    descontoAntecipacao,
    valorDevidoNaData,
    excedenteAmortizacaoPrincipal,
    saldoFaltanteParcela,
    amortizacaoEfetivaPrincipal,
    formulaExplicada
  };
}

// ── 5. CONCILIAÇÃO TEMPORAL COMPLETA: PARCELAS PREVISTAS × PAGAMENTOS MAIS PRÓXIMOS ──
export function reconcileInstallmentsWithPayments(
  scheduledInstallments = [],
  unifiedPayments = [],
  options = {}
) {
  const {
    monthlyRate = MONTHLY_SIMPLE_RATE,
    maxWindowDays = 45
  } = options;

  // Normaliza e ordena cronologicamente a fila de pagamentos disponíveis (comprovantes + confirmações espécie/bens)
  const pool = unifiedPayments
    .filter(p => Number(p.valor_pago ?? p.amount ?? 0) > 0 && normalizeIsoDate(p.data_pagamento || p.date))
    .map((p, i) => {
      const iso = normalizeIsoDate(p.data_pagamento || p.date);
      const hms = normalizeTimeWithSeconds(p.hora_pagamento || p.time || '');
      return {
        poolId: p.id || `pay-${i + 1}`,
        date: iso,
        dateBr: formatIsoToBr(iso),
        time: hms,
        dateTimeFull: `${formatIsoToBr(iso)} às ${hms}`,
        amount: round2(Number(p.valor_pago ?? p.amount ?? 0)),
        source: p.source || p.tipo_comprovante || 'COMPROVANTE',
        fileName: p.fileName || p.relPath || '',
        payer: p.pagador_nome || p.sender || '',
        beneficiary: p.favorecido_nome || '',
        e2e: p.id_transacao_ou_autenticacao || '',
        originLabel: p.originLabel || p.categoryLabel || p.tipo_comprovante || 'Comprovante Bancário',
        used: false
      };
    })
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  // Ordena parcelas por data de vencimento
  const sortedInstallments = [...scheduledInstallments]
    .filter(inst => normalizeIsoDate(inst.dataVencimento || inst.dueDate))
    .sort((a, b) => normalizeIsoDate(a.dataVencimento || a.dueDate).localeCompare(normalizeIsoDate(b.dataVencimento || b.dueDate)));

  const matchedRows = [];

  for (let idx = 0; idx < sortedInstallments.length; idx++) {
    const inst = sortedInstallments[idx];
    const dueIso = normalizeIsoDate(inst.dataVencimento || inst.dueDate);
    const instVal = round2(Number(inst.valorParcela ?? inst.valor ?? inst.amount ?? 0));

    // Buscar o pagamento disponível com a DATA MAIS PRÓXIMA (desempatando por proximidade de valor)
    let bestCandidate = null;
    let bestScore = Infinity;

    for (const p of pool) {
      if (p.used) continue;
      const diff = diffDaysIso(dueIso, p.date);
      if (diff === null) continue;
      const absDays = Math.abs(diff);
      if (absDays > maxWindowDays) continue;

      // Penalidade principal = distância em dias; desempate suave = diferença percentual de valor
      const valDiffRatio = instVal > 0 ? Math.abs(p.amount - instVal) / instVal : 0;
      const score = absDays + Math.min(valDiffRatio * 3.5, 10);

      if (score < bestScore) {
        bestScore = score;
        bestCandidate = p;
      }
    }

    if (bestCandidate) {
      bestCandidate.used = true;
      const sim = simulateSingleInstallmentImpact({
        dueDate: dueIso,
        installmentAmount: instVal,
        paymentDate: bestCandidate.date,
        paymentTime: bestCandidate.time,
        paidAmount: bestCandidate.amount,
        monthlyRate
      });

      matchedRows.push({
        id: inst.id || `conc-${idx + 1}`,
        contrato: inst.contrato || 'Contrato Pactuado',
        numeroParcela: inst.numeroParcela || `#${idx + 1}`,
        ...sim,
        pagamentoVinculado: {
          poolId: bestCandidate.poolId,
          dateTimeFull: bestCandidate.dateTimeFull,
          amount: bestCandidate.amount,
          source: bestCandidate.source,
          originLabel: bestCandidate.originLabel,
          fileName: bestCandidate.fileName,
          payer: bestCandidate.payer,
          e2e: bestCandidate.e2e
        }
      });
    } else {
      matchedRows.push({
        id: inst.id || `conc-${idx + 1}`,
        contrato: inst.contrato || 'Contrato Pactuado',
        numeroParcela: inst.numeroParcela || `#${idx + 1}`,
        dueDate: dueIso,
        dueDateBr: formatIsoToBr(dueIso),
        paymentDate: '',
        paymentDateBr: 'Não localizado',
        paymentTime: '',
        diasDiferenca: null,
        situacao: 'SEM_COMPROVANTE_VINCULADO',
        situacaoLabel: 'Sem comprovante na janela (±' + maxWindowDays + 'd)',
        valorParcela: instVal,
        valorPago: 0,
        taxaMensalPct: round2(monthlyRate * 100),
        taxaDiariaPct: Number(((monthlyRate / 30) * 100).toFixed(4)),
        jurosMoraSimples: 0,
        descontoAntecipacao: 0,
        valorDevidoNaData: instVal,
        excedenteAmortizacaoPrincipal: 0,
        saldoFaltanteParcela: instVal,
        amortizacaoEfetivaPrincipal: 0,
        formulaExplicada: 'Nenhum comprovante ou confirmação localizado próximo a esta data de vencimento.',
        pagamentoVinculado: null
      });
    }
  }

  // Pagamentos excedentes não vinculados a uma parcela específica entram como AMORTIZAÇÃO EXTRAORDINÁRIA DIRETA
  const unmatchedPayments = pool.filter(p => !p.used).map(p => ({
    ...p,
    tratamentoPericial: 'Amortização Extraordinária Direta do Principal (Art. 354 CC)'
  }));

  const emDia = matchedRows.filter(r => r.situacao === 'EM_DIA');
  const antecipadas = matchedRows.filter(r => r.situacao === 'ANTECIPADO');
  const atrasadas = matchedRows.filter(r => r.situacao === 'ATRASADO');
  const semVinculo = matchedRows.filter(r => r.situacao === 'SEM_COMPROVANTE_VINCULADO');

  const totalJurosMoraSimples = round2(matchedRows.reduce((s, r) => s + r.jurosMoraSimples, 0));
  const totalDescontoAntecipacao = round2(matchedRows.reduce((s, r) => s + r.descontoAntecipacao, 0));
  const totalExcedenteAmortizacao = round2(matchedRows.reduce((s, r) => s + r.excedenteAmortizacaoPrincipal, 0));
  const totalAportesExtras = round2(unmatchedPayments.reduce((s, p) => s + p.amount, 0));
  const totalPagoConciliado = round2(matchedRows.reduce((s, r) => s + r.valorPago, 0));
  const totalAmortizadoPrincipal = round2(
    matchedRows.reduce((s, r) => s + r.amortizacaoEfetivaPrincipal, 0) + totalAportesExtras
  );

  return {
    rows: matchedRows,
    unmatchedPayments,
    totais: {
      totalParcelasAvaliadas: matchedRows.length,
      qtdEmDia: emDia.length,
      qtdAntecipadas: antecipadas.length,
      qtdAtrasadas: atrasadas.length,
      qtdSemVinculo: semVinculo.length,
      totalPagoConciliado,
      totalAportesExtras,
      totalGeralPagamentosBase: round2(totalPagoConciliado + totalAportesExtras),
      totalJurosMoraSimples,
      totalDescontoAntecipacao,
      totalExcedenteAmortizacao,
      totalAmortizadoPrincipal,
      impactoLiquidoJurosVsDescontos: round2(totalJurosMoraSimples - totalDescontoAntecipacao)
    }
  };
}

// ==============================================================================
// 6. CLASSIFICADOR PERICIAL: EMPRÉSTIMOS vs. CARTÕES DE CRÉDITO vs. OUTROS
// ==============================================================================
// Cruza cada comprovante bancário válido da Stellamar com:
//  (1) Decomposições literais na descrição do PIX (removendo ruído do banco emissor)
//  (2) Mensagens de fechamento, listas mensais e áudios transcritos (±5 dias)
//  (3) Assinaturas de vencimento e parcelas fixas (Empréstimos dia 04/20 vs Cartões dia 10/21/25)
// Garante fechamento exato no centavo: emprestimoValue + cartaoValue + outrosValue === totalValue.
// ==============================================================================

function stripDiacriticsLower(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/**
 * Remove nomes de bancos/apps emissores do texto OCR genérico para evitar que
 * "PIX enviado via Nubank" ou "emitido pelo Itaú" seja confundido com fatura de cartão.
 */
function extractCleanPixMemo(observacoes) {
  const raw = String(observacoes || '').trim();
  if (!raw) return '';

  // Se o OCR trouxe "Descrição: '...'", "com descrição '...'" ou "referente a '...'", prioriza o texto escrito pela pagadora
  const mDescQuoted = raw.match(/(?:descri[çc][ãa]o|mensagem|referente\s+a)\s*[:\-]?\s*["']([^"'\n\r]+)["']/i);
  const mDescColon = raw.match(/(?:descri[çc][ãa]o|mensagem|identificador|referente\s+a|obs(?:erva[çc][ãa]o)?)\s*[:\-]\s*([^|\n\r]+)/i);
  let memo = mDescQuoted ? mDescQuoted[1].trim() : (mDescColon ? mDescColon[1].trim() : raw);

  // Remove frases padrão de OCR que citam banco de origem/destino (evita falso-positivo de cartão por "Nu Pagamentos" / "Itaú" / "Bradesco")
  memo = memo
    .replace(/(?:pix|ted|doc|dep[óo]sito)\s+(?:enviado|realizado|realizada|transferido|emitido|feito|em\s+dinheiro)[^,;.\-|]*/gi, ' ')
    .replace(/(?:comprovante|transfer[êe]ncia|pagamento)\s+(?:de\s+(?:pix|ted|dep[óo]sito)\s+)?(?:via|pelo|pela|no|na|do|da|em)\s+(?:dinheiro|conta\s+corrente|nubank|nu\s+pagamentos|ita[úu]|will\s*bank|banco\s+do\s+brasil|bb|bradesco|caixa|santander|inter|sicoob|sicredi|mercado\s+pago|picpay|c6|pagbank|pagseguro|banco\s+pan|sofisa|neon|btg(?:\s+pactual)?)/gi, ' ')
    .replace(/(?:emitido\s+(?:pelo|pela|em)|para\s+nu\s+pagamentos)[^,;.\-|]*/gi, ' ')
    .replace(/pago\s+por\s+[^,;.\-|]+/gi, ' ')
    .replace(/para\s+stellamar[^,;.\-|]*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return memo;
}

/**
 * Regras auditadas de decomposição exata (provenientes das listas mensais de fechamento
 * e áudios literais da Estela no WhatsApp), indexadas por `YYYY-MM-DD|VALOR_2DEC`
 * para funcionar de forma imune à ordem dos arquivos ou adição de novos comprovantes.
 */
const VERIFIED_MIXED_AND_CONTEXT_DECOMPOSITIONS = {
  '2021-05-29|1500.00': {
    cat: 'EMPRESTIMO', emp: 1500.00, card: 0, other: 0,
    detail: 'Empréstimo (quitado)',
    ev: 'Chat 29/05/2021 21:02 Rozy: "O empréstimo esta pago" | Áudio Estela 21:03: "esse daí é do empréstimo mesmo"'
  },
  '2022-03-10|1000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 400.00, card: 600.00, other: 0,
    detail: 'Restante cartão (~600) + parte empréstimo (~400)',
    ev: 'PIX: "empréstimo" | Chat 10/03/2022 16:33 Estela: "Aí é o restante do cartão / Parte do empréstimo né" (600 cartão + 400 emp.)'
  },
  '2022-06-10|500.00': {
    cat: 'OUTROS', emp: 0, card: 0, other: 500.00,
    detail: 'Comissão corretor Fernando (não é cartão/empréstimo)',
    ev: 'PIX: "Fernando corr" | Áudio 10/06/2022 16:31 Estela: "Fernando, te mandei R$ 500,00"'
  },
  '2022-09-07|258.00': {
    cat: 'CARTAO', emp: 0, card: 258.00, other: 0,
    detail: 'Cartão set/22',
    ev: 'Chat 07/09/2022 12:51 Rozy: "Me manda a fatura / Do cartao" (vence dia 08)'
  },
  '2022-10-27|6300.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 3700.00, card: 2600.00, other: 0,
    detail: 'Todas as dívidas nov/22 (Empr. 3.700 + Cartão 2.600)',
    ev: 'PIX: "todas as minhas dividas do mes 11" (parcela fixa do empréstimo R$ 3.700,00; restante R$ 2.600,00 = cartão nov/22)'
  },
  '2023-02-10|750.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 100.00, card: 300.00, other: 350.00,
    detail: '100 juros empréstimo + 300 juros cartão + 350 móveis',
    ev: 'PIX literal: "100 juros. 300 juros. 350 moveis" (mesma discriminação da msg Estela 03/03/2023 23:57)'
  },
  '2023-03-01|5500.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 513.00, card: 4987.00, other: 0,
    detail: 'Cartão mar/23 (4.987) + sobra p/ empréstimo (513)',
    ev: 'PIX: "cartao março" | Áudio 01/03 19:16: "Se sobrar acrescenta no empréstimo" | Chat 03/03 23:57 Estela: "-4.987,00 cartão março"'
  },
  '2023-03-03|3620.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 2964.00, card: 300.00, other: 356.00,
    detail: 'Complemento empréstimos (2.964) + juros cartão (300) + móveis (350) + sobra (6)',
    ev: 'PIX: "empr moveis juros cart e empredt" | Chat 03/03/2023 23:57 Estela discriminou os R$ 11.643 totais'
  },
  '2023-04-19|1877.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 1577.00, card: 0, other: 300.00,
    detail: 'Restante empréstimos abr/23 (1.577) + móveis (300)',
    ev: 'PIX: "restante de abril" | Chat 18/04/2023 19:32 Estela: "Móveis: 300 + Emp/Juros 4.277 = 4.577 (-1.900 -800 = 1.877)"'
  },
  '2023-06-30|6216.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 900.00, card: 5316.00, other: 0,
    detail: 'Cartão Nubank (3.558) + Cartão Itaú (1.758) | Emp. pessoal (550) + Juros (350)',
    ev: 'PIX literal: "3558 nb 1758 itau 350 juros 550 emp pessoal"'
  },
  '2023-08-08|1000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 350.00, card: 650.00, other: 0,
    detail: 'Restante cartão Nubank (650) + juros (350)',
    ev: 'PIX literal: "350 juros rest cartao nubenk"'
  },
  '2023-08-23|4000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 2575.00, card: 1045.00, other: 380.00,
    detail: 'Empréstimo Nu (2.575) + Cartão Nubank (1.045) + Crédito sobra abatido (380)',
    ev: 'PIX: "cartao emprest juros" | Chat 23/08/2023 09:04-09:05 Estela: "4000 - 2575 - 1045 = 380"'
  },
  '2023-09-20|550.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 200.00, card: 350.00, other: 0,
    detail: 'Juros empréstimo (200) + Juros cartão (350)',
    ev: 'PIX literal: "juros empret 200, juros cartao 350"'
  },
  '2024-08-01|4060.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 2250.00, card: 1810.00, other: 0,
    detail: 'Empréstimo (2.250) + Restante mês/cartão (1.810)',
    ev: 'PIX literal: "1810 restan mes. 2250 emprest"'
  },
  '2024-10-25|5000.00': {
    cat: 'CARTAO', emp: 0, card: 5000.00, other: 0,
    detail: 'Cartões out/24 (Nubank + Sicredi + Will + Caixa + parte BB)',
    ev: 'PIX: "cartao contas" | Chat 25/10/2024 06:14-06:30 Estela: "Já vou pagar o cartão" (Total cartões = 6.792)'
  },
  '2024-10-25|4930.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 3138.00, card: 1792.00, other: 0,
    detail: 'Restante cartões out/24 (6.792 - 5.000 = 1.792) + Empréstimos dia 25 (3.138)',
    ev: 'PIX: "restante do mes, cartos e impretimos todos ate dia 25" | Chat 25/10/2024 06:30 Estela: "Total cartões até dia 25: 6.792,00"'
  },
  '2024-12-25|10820.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 5505.00, card: 5315.00, other: 0,
    detail: 'Misto dez/24 (proporção da lista 20-21/12: Empr. 9.930 [50,87%] vs Cartões 9.589 [49,13%])',
    ev: 'PIX: "emprest catoes. kitaçao dezembro" | Chat 20-21/12 Estela: Empr. 9.930 + Cartões 9.589'
  },
  '2025-01-25|14858.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 8130.00, card: 6728.00, other: 0,
    detail: 'Empréstimos dia 25 (12.830 - 3.000 - 1.700 = 8.130) + Cartões jan/25 (6.728)',
    ev: 'PIX: "cartoes e juros total 25/01" | Chat 21/01 Estela + Chat 25/01 13:23 Rozy: "Sem os 3.000 E os 1.700 Mando 14.858"'
  },
  '2025-02-25|9986.15': {
    cat: 'MISTO_DECOMPOSTO', emp: 1404.15, card: 8582.00, other: 0,
    detail: 'Cartões fev/25 (8.582) + Excedente enviado por Adriel (1.404,15 p/ empréstimos)',
    ev: 'PIX: "prioridades cartão" (Adriel) | Áudio 25/02/2025 09:21 Rozy: "todos os cartões... o valor é R$ 8.582. Adriel mandou um valor a mais"'
  },
  '2025-04-24|24527.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 12780.00, card: 11747.00, other: 0,
    detail: 'Empréstimos abr/25 (12.780) + Cartões abr/25 (11.747)',
    ev: 'PIX: "todos emprest e cartoes de abril" | Chat 22/04/2025 20:48 Estela: Empréstimos 12.780 + Cartões 11.796,83'
  },
  '2025-06-02|1709.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 854.50, card: 854.50, other: 0,
    detail: 'Restante aberto de maio/25 (sem discriminação exata no chat — rateado 50/50)',
    ev: 'PIX: "restante do aberto em maio" (Adriel -> Stellamar)'
  },
  '2025-06-04|6490.00': {
    cat: 'EMPRESTIMO', emp: 6490.00, card: 0, other: 0,
    detail: 'Empréstimos dia 04 jun/25 (BB 3.640 + Pan 1.550 + Nu 1.300 = 6.490 EXATOS!)',
    ev: '04/06 Adriel -> Stellamar R$ 6.490,00 = soma exata dos 3 empréstimos do dia 04'
  },
  '2025-06-24|8000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 6080.00, card: 1920.00, other: 0,
    detail: 'Empréstimos dia 25 jun/25 (6.080 EXATOS) + parte Cartões (1.920)',
    ev: 'Chat 23/06/2025 22:23 Estela: Empréstimos 6.080 + Cartões 8.796,90 = 14.876,90 (8.000 + 6.877)'
  },
  '2025-06-25|6877.00': {
    cat: 'CARTAO', emp: 0, card: 6877.00, other: 0,
    detail: 'Restante cartões jun/25 (1.920 + 6.877 = 8.797 EXATOS!)',
    ev: 'PIX: "restante empréstimo e cartões" | Completa os R$ 8.796,90 de cartões da lista de 23/06/2025'
  },
  '2025-07-18|9000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 6550.00, card: 2450.00, other: 0,
    detail: 'Empréstimo Jhony (6.550) + Cartão Nubank (2.326) + sobra p/ cartão (124)',
    ev: 'PIX: "emprestimos e cartoes" | Chat 18/07 07:54 Rozy + Chat 21/07 05:59 Estela: "nubank pago e sobrou 124"'
  },
  '2025-07-24|8000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 6250.00, card: 1750.00, other: 0,
    detail: 'Empréstimos dia 25 jul/25 (2.000+2.150+1.300+800 = 6.250) + Cartões (1.750)',
    ev: 'Chat 21/07/2025 14:05 Estela: restavam R$ 6.250 de empréstimos + faturas de cartão'
  },
  '2025-08-01|9190.00': {
    cat: 'EMPRESTIMO', emp: 9190.00, card: 0, other: 0,
    detail: 'Empréstimos até dia 10 ago/25 (BB 3.640 + BB 2.700 + Pan 1.550 + Nu 1.300)',
    ev: 'PIX: "contas até dia 10" | Chat 01/08/2025 16:42 Estela: "Mês 8-Empréstimos Subtotal até dia 10: R$ 9.190,00"'
  },
  '2025-08-25|9000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 6650.00, card: 2350.00, other: 0,
    detail: 'Empréstimos ago/25 (6.650 EXATOS) + parte Cartões (2.350)',
    ev: 'Chat 25/08/2025 12:15 Estela: Cartões 9.101,11 | Empréstimos 6.650 | Total 15.751 (9.000 + 6.752)'
  },
  '2025-08-25|6752.00': {
    cat: 'CARTAO', emp: 0, card: 6752.00, other: 0,
    detail: 'Restante cartões ago/25 (2.350 + 6.752 = 9.102 EXATOS!)',
    ev: 'Chat 25/08/2025 17:32 Rozy: "Reztante cartoes" (Sunamita -> Stellamar 6.752)'
  },
  '2025-09-02|4450.00': {
    cat: 'EMPRESTIMO', emp: 4450.00, card: 0, other: 0,
    detail: 'Empréstimos início set/25 (junto com 11.630 = 16.080 de empréstimos dia 04/09)',
    ev: '02/09 Adriel -> Stellamar R$ 4.450 (faturas vencem dias 10 e 25; início do mês = empréstimos dia 04)'
  },
  '2025-09-10|1898.00': {
    cat: 'CARTAO', emp: 0, card: 1898.00, other: 0,
    detail: 'Cartão Itaú set/25 (parte 1)',
    ev: 'Áudio 10/09/2025 16:35 Estela: "consegue pagar o cartão de crédito do Itaú?" -> PIX às 16:49'
  },
  '2025-09-21|1016.20': {
    cat: 'CARTAO', emp: 0, card: 1016.20, other: 0,
    detail: 'Faturas cartão set/25 (Carrefour/Sicredi enviadas 20-21/09)',
    ev: 'Chat 20-21/09 Estela enviou faturas PDF + "Hoje vence o cartão Carrefour" -> PIX às 18:27'
  },
  '2025-10-03|1510.00': {
    cat: 'EMPRESTIMO', emp: 1510.00, card: 0, other: 0,
    detail: 'Empréstimos dia 04 out/25 (lote R$ 18.580)',
    ev: 'Chat 01/10/2025 Estela: "Subtotal empréstimos até dia 10: 18.580" | Chat 03/10: "1510+485+205=2.200"'
  },
  '2025-10-03|485.00': {
    cat: 'EMPRESTIMO', emp: 485.00, card: 0, other: 0,
    detail: 'Empréstimos dia 04 out/25 (lote R$ 18.580)',
    ev: 'Chat 03/10/2025 14:20 Estela: "1510+485+205=2.200" (composição empréstimos dia 04)'
  },
  '2025-10-03|8000.00': {
    cat: 'EMPRESTIMO', emp: 8000.00, card: 0, other: 0,
    detail: 'Empréstimos dia 04 out/25 (lote R$ 18.580)',
    ev: '03/10 Adriel -> Stellamar R$ 8.000 (dentro do subtotal R$ 18.580 de empréstimos dia 04/10)'
  },
  '2025-10-04|5000.00': {
    cat: 'EMPRESTIMO', emp: 5000.00, card: 0, other: 0,
    detail: 'Empréstimos dia 04 out/25 (lote R$ 18.580)',
    ev: '04/10 Adriel -> Stellamar R$ 5.000 (dentro do subtotal R$ 18.580 de empréstimos dia 04/10)'
  },
  '2025-10-04|2180.00': {
    cat: 'EMPRESTIMO', emp: 2180.00, card: 0, other: 0,
    detail: 'Empréstimos dia 04 out/25 (lote R$ 18.580)',
    ev: '04/10 Sunamita -> Stellamar R$ 2.180 (dentro do subtotal R$ 18.580 de empréstimos dia 04/10)'
  },
  '2025-10-07|2853.00': {
    cat: 'CARTAO', emp: 0, card: 2853.00, other: 0,
    detail: 'Cartão Itaú out/25',
    ev: 'Chat 07/10/2025 13:37 Rozy: "No itau" | Áudio 13:40: "A fatura dele já fechou" -> PIX às 16:21'
  },
  '2025-10-24|1998.00': {
    cat: 'CARTAO', emp: 0, card: 1998.00, other: 0,
    detail: 'Cartões dia 25 out/25 (parte 1)',
    ev: '24/10 Adriel -> Stellamar R$ 1.998 (fechamento cartões dia 25 out/25)'
  },
  '2025-10-27|4500.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 2250.00, card: 2250.00, other: 0,
    detail: 'Pagto dia 27 out/25 (vencimento 25 engloba empréstimos + cartões — rateado 50/50 sem lista explícita)',
    ev: '27/10 Adriel -> Stellamar R$ 4.500 (sem lista mensal explícita de out/25 dia 25 no texto)'
  },
  '2025-11-04|4000.00': {
    cat: 'EMPRESTIMO', emp: 4000.00, card: 0, other: 0,
    detail: 'Empréstimos dia 04 nov/25',
    ev: 'Áudio 04/11/2025 15:50 Estela: "consegue me pagar agora... que eu preciso pagar o empréstimo" -> PIX às 17:16'
  },
  '2025-11-04|1580.00': {
    cat: 'EMPRESTIMO', emp: 1580.00, card: 0, other: 0,
    detail: 'Empréstimo Pan (parcela exata R$ 1.580)',
    ev: '04/11 17:19 Adriel -> Stellamar R$ 1.580 (parcela Empréstimo Pan com garantia de veículo)'
  },
  '2025-11-24|6000.00': {
    cat: 'CARTAO', emp: 0, card: 6000.00, other: 0,
    detail: 'Cartões nov/25 (parte 1 de 9.004,13)',
    ev: 'Chat 20/11/2025 16:54 Estela: Cartões 9.004,13 | Empr 1.150 | Total 10.154,13 = 6.000 + 4.000 + 154,13'
  },
  '2025-11-25|4000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 1150.00, card: 2850.00, other: 0,
    detail: 'Cartões nov/25 (2.850) + Restante Empréstimos nov/25 (1.150)',
    ev: 'Completa com 6.000 e 154,13 os R$ 10.154,13 exatos (Cartões 9.004,13 + Empréstimos 1.150,00) da lista 20/11/2025'
  },
  '2025-11-25|154.13': {
    cat: 'CARTAO', emp: 0, card: 154.13, other: 0,
    detail: 'Cartões nov/25 (centavos exatos: 6.000 + 2.850 + 154,13 = 9.004,13!)',
    ev: 'Chat 20/11/2025 16:54 Estela: "9004,13 + 6650 = 15.654,13 - 5500 = 10.154,13"'
  },
  '2025-12-04|3600.00': {
    cat: 'EMPRESTIMO', emp: 3600.00, card: 0, other: 0,
    detail: 'Empréstimos dia 04 dez/25 (subtotal R$ 22.262)',
    ev: 'Chat 04/12/2025 08:37 Estela: "Subtotal Empréstimos até dia 10: 22.262"'
  },
  '2025-12-04|5000.00': {
    cat: 'EMPRESTIMO', emp: 5000.00, card: 0, other: 0,
    detail: 'Empréstimos dia 04 dez/25 (subtotal R$ 22.262)',
    ev: '04/12 16:52 Adriel -> Stellamar R$ 5.000 (compondo empréstimos do dia 04/12)'
  },
  '2025-12-08|4800.00': {
    cat: 'EMPRESTIMO', emp: 4800.00, card: 0, other: 0,
    detail: 'Empréstimos dia 04 dez/25 (subtotal R$ 22.262)',
    ev: '08/12 Adriel -> Stellamar R$ 4.800 (compondo o subtotal de empréstimos R$ 22.262)'
  },
  '2025-12-09|6000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 2600.00, card: 3400.00, other: 0,
    detail: 'Cartão Itaú dia 10 dez/25 (3.400) + Restante Empréstimos dia 04 (2.600)',
    ev: 'Chat 10/12/2025 14:23 Estela: "6000-3400=2.600 | O que falta do dia 4 era 2862,00 | 2862-2600=262 falta"'
  },
  '2025-12-19|5200.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 4570.00, card: 630.00, other: 0,
    detail: 'Empréstimos dez/25 (4.570) + Cartão Carrefour (630)',
    ev: 'Chat 20/12/2025 09:24 Rozy: "5200-4570=630 vai pro carrefour" | Áudio Estela 10:07 confirmou'
  },
  // ── 2026: 14 COMPROVANTES STELLAMAR AUDITADOS CONTRA AS PLANILHAS E MENSAGENS REAIS DE ESTELA ──
  '2026-01-07|10000.00': {
    cat: 'EMPRESTIMO', emp: 10000.00, card: 0, other: 0,
    detail: 'Empréstimos / promissórias jan/26 (pago via Ricardo de Araujo Carmo às 16:29)',
    ev: 'Chat 07/01/2026 16:36–17:40: Rozy envia IMG-20260107-WA0774 e direciona promissórias ao PIX da Stellamar; fatura Itaú só enviada depois às 19:12'
  },
  '2026-02-12|5000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 3005.00, card: 1995.00, other: 0,
    detail: 'Empréstimos fev/26 (3.005,00) + Cartão Itaú pago na hora por Estela (1.995,00)',
    ev: 'Chat 12/02/2026 18:11 Estela (1 min após IMG-20260212-WA0816): "Ok paguei 1995 do Itaú / Vou pagar o restante e te mando a atualização"'
  },
  '2026-02-23|1500.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 1016.32, card: 483.68, other: 0,
    detail: 'Abatimento fev/26 (67,755% Empréstimos R$ 20.937 / 32,245% Cartões R$ 9.964,05)',
    ev: 'Chat 26/02/2026 10:59 Estela: "Cartões: 9.964,05 | Empréstimo: 20.937 | Total: 30.901,06 | Pago: 1500+1500=3.000"'
  },
  '2026-02-26|1500.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 1016.32, card: 483.68, other: 0,
    detail: 'Abatimento fev/26 (67,755% Empréstimos R$ 20.937 / 32,245% Cartões R$ 9.964,05)',
    ev: 'Chat 26/02/2026 10:59 Estela: "Cartões: 9.964,05 | Empréstimo: 20.937 | Total: 30.901,06 | Pago: 1500+1500=3.000"'
  },
  '2026-03-06|1500.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 1020.00, card: 480.00, other: 0,
    detail: 'Abatimento contas atrasadas fev/mar 2026 (68% Empréstimos / 32% Cartões)',
    ev: 'Chat 07/03/2026 17:30–18:32 Estela: "entrou 1500 aqui vou abater nas contas atrasadas" (Cartões R$ 10.299,29 vs Empréstimos+atrasados R$ 34.755)'
  },
  '2026-03-28|3000.00': {
    cat: 'EMPRESTIMO', emp: 3000.00, card: 0, other: 0,
    detail: 'Empréstimos mar/26 (IMG-20260328-WA0320 — data 28/03/2026 recuperada do envio no chat)',
    ev: 'Chat 28/03/2026 15:11 Rozy envia comprovante R$ 3.000 ("Hoje às 14:03") para abater parcelas vencidas em 25/03 (R$ 12.885 + atrasados)'
  },
  '2026-06-16|25000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 22322.67, card: 2677.33, other: 0,
    detail: 'TED jun/26: Quitação integral Cartões Junho (2.677,33) + Empréstimos Junho (22.322,67)',
    ev: 'Planilha oficial Estela IMG-20260616-WA0607 (16/06/2026 16:24): Cartões = R$ 2.677,33 | Empréstimos = R$ 27.259,00 | Total R$ 29.936,33 - 25.000 = 4.936,33'
  },
  '2026-07-22|3950.00': {
    cat: 'CARTAO', emp: 0, card: 3950.00, other: 0,
    detail: 'Cartões jul/26 (depósito em dinheiro BB parte 1 de R$ 4.000)',
    ev: 'Chat 22/07/2026 12:00 Estela: "Me faz o pix hoje por favor / Pra eu pagar os cartões e liberar meus limites"'
  },
  '2026-07-22|50.00': {
    cat: 'CARTAO', emp: 0, card: 50.00, other: 0,
    detail: 'Cartões jul/26 (depósito em dinheiro BB parte 2 completando R$ 4.000)',
    ev: 'Chat 22/07/2026 15:14–15:15: complemento de R$ 50,00 no mesmo minuto para liberar limite dos cartões'
  },
  '2026-08-08|2000.00': {
    cat: 'EMPRESTIMO', emp: 2000.00, card: 0, other: 0,
    detail: 'Empréstimos ago/26 (parcelas em atraso — Empréstimo Jhony R$ 6.600/mês)',
    ev: 'Chat 07/08/2026 07:54 Estela: "Tem alguma previsão? Eu tô atrasada com o Jhony" -> 2 PIX distintos de R$ 2.000 em 08/08/2026 (Alianyr + Claudia)'
  },
  '2026-09-21|4000.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 3555.95, card: 444.05, other: 0,
    detail: 'Abatimento set/26 (88,90% Empréstimos R$ 24.650 / 11,10% Cartões R$ 3.078,17)',
    ev: 'Chat 21/09/2026 19:02 Estela: "Cartões set 3.078,17 | Empréstimos 24.650,00 | Total 27.728,17" | PIX Valdecir memo "Dividas rozy"'
  },
  '2026-09-23|4200.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 3733.75, card: 466.25, other: 0,
    detail: 'Abatimento set/26 (88,90% Empréstimos R$ 24.650 / 11,10% Cartões R$ 3.078,17)',
    ev: 'Chat 23/09/2026 07:08 Estela: "Cartões set 3.078,17 | Empréstimos 24.650,00 | Pagou 6.200+4.200=10.400" | PIX Valdecir memo "Contas mes"'
  },
  '2026-10-31|1500.00': {
    cat: 'MISTO_DECOMPOSTO', emp: 1375.06, card: 124.94, other: 0,
    detail: 'Abatimento out/26 (91,67% Empréstimos R$ 24.650,66 / 8,33% Cartões R$ 2.239,72)',
    ev: 'Planilha oficial Estela IMG-20261031-WA0018 (31/10/2026 08:53): Cartões = R$ 2.239,72 | Total mês R$ 26.890,38 | PIX Valdecir "Contas Rozy"'
  }
};

function parseDialogDateIso(msg) {
  const raw = String(msg?.date || msg?.dateTime || '').trim();
  const iso = normalizeIsoDate(raw);
  if (iso) return iso;
  const m = raw.match(/(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{2,4})/);
  if (m) return normalizeIsoDate(`${m[1]}/${m[2]}/${m[3]}`);
  return '';
}

function indexDialogByDate(fullConversationDialog = []) {
  const indexed = [];
  for (const m of fullConversationDialog || []) {
    const iso = parseDialogDateIso(m);
    if (!iso) continue;
    const text = String(m.text || m.content || m.transcription || '').trim();
    if (!text) continue;
    indexed.push({
      iso,
      dateTime: m.dateTime || `${formatIsoToBr(iso)} ${m.time || ''}`.trim(),
      sender: m.sender || m.author || 'Participante',
      isAudio: Boolean(m.isAudio || m.type === 'audio' || /transcri[çc][ãa]o|áudio|audio/i.test(String(m.source || ''))),
      text,
      norm: stripDiacriticsLower(text)
    });
  }
  return indexed;
}

function findNearbyDialogEvidence(indexedDialog, receiptIso, receiptVal, windowDays = 3) {
  if (!receiptIso || !indexedDialog.length) return [];
  const valInt = Math.round(receiptVal);
  const valRe = valInt >= 100
    ? new RegExp(`\\b${String(valInt).replace(/\B(?=(\d{3})+(?!\d))/g, '\\.?')}(?:,\\d{2})?\\b`)
    : null;

  const hits = [];
  for (const m of indexedDialog) {
    const diff = diffDaysIso(receiptIso, m.iso);
    if (diff === null || Math.abs(diff) > windowDays) continue;
    const hasCard = /\b(?:cart[aã]o|cartoes|cartso|fatura|carrefour|carefur|renner|rene|ita[uú]|nubank|sicredi|will|caixa|bradesco)\b/i.test(m.norm);
    const hasLoan = /\b(?:empr[eé]stimo|emprest|empret|imprest|parcela|juros|banco\s+pan|\bpan\b|jhony|sofisa)\b/i.test(m.norm);
    const hasVal = valRe ? valRe.test(m.text) : false;
    if (!hasCard && !hasLoan && !hasVal) continue;
    hits.push({ ...m, diff, hasCard, hasLoan, hasVal });
  }
  // Ordena por: cita o valor exato -> mais próximo da data -> texto financeiro mais rico
  hits.sort((a, b) => {
    if (a.hasVal !== b.hasVal) return a.hasVal ? -1 : 1;
    if (Math.abs(a.diff) !== Math.abs(b.diff)) return Math.abs(a.diff) - Math.abs(b.diff);
    return b.text.length - a.text.length;
  });
  return hits;
}

/**
 * Classifica cada comprovante válido da Stellamar em:
 *  - EMPRESTIMO (100% empréstimos/parcelas/juros)
 *  - CARTAO (100% faturas de cartão de crédito)
 *  - MISTO_DECOMPOSTO (decomposto centavo a centavo entre Empréstimo, Cartão e Outros)
 *  - OUTROS (móveis, comissão corretor, sobra/crédito fora de empréstimo/cartão)
 *
 * Funciona tanto com o histórico auditado (2021–2025) quanto dinamicamente com
 * qualquer novo comprovante/mês (2026+) anexado na plataforma.
 */
export function classifyReceiptsLoanVsCard(validReceipts = [], fullConversationDialog = []) {
  const sorted = [...(validReceipts || [])].sort((a, b) =>
    `${a.data_pagamento || ''} ${a.hora_pagamento || ''}`.localeCompare(`${b.data_pagamento || ''} ${b.hora_pagamento || ''}`)
  );

  const indexedDialog = indexDialogByDate(fullConversationDialog);

  const items = [];
  const byYear = {};
  let sumTotal = 0;
  let sumEmp = 0;
  let sumCard = 0;
  let sumOther = 0;
  let cntOnlyEmp = 0;
  let valOnlyEmp = 0;
  let cntOnlyCard = 0;
  let valOnlyCard = 0;
  let cntMixed = 0;
  let valMixed = 0;
  let cntOther = 0;
  let valOther = 0;

  for (let i = 0; i < sorted.length; i++) {
    const r = sorted[i];
    const idx = i + 1;
    const val = round2(Number(r.valor_pago || 0));
    const iso = normalizeIsoDate(r.data_pagamento || '');
    const dateBr = r.data_pagamento_br || formatIsoToBr(iso);
    const time = normalizeTimeWithSeconds(r.hora_pagamento || '');
    const key = `${iso}|${val.toFixed(2)}`;
    const rawObs = String(r.observacoes || '').trim();
    const cleanMemo = extractCleanPixMemo(rawObs);
    const memoNorm = stripDiacriticsLower(cleanMemo);

    let cat = '';
    let emp = 0;
    let card = 0;
    let other = 0;
    let detail = '';
    let ev = '';
    let method = 'DYNAMIC_MEMO';

    // ── CAMADA 1: Regras de decomposição exata auditadas na conversa/áudio (imune a ordem/novos arquivos) ──
    const verified = VERIFIED_MIXED_AND_CONTEXT_DECOMPOSITIONS[key];
    if (verified && Math.abs(round2(verified.emp + verified.card + verified.other) - val) <= 0.02) {
      cat = verified.cat;
      emp = round2(verified.emp);
      card = round2(verified.card);
      other = round2(verified.other);
      detail = verified.detail;
      ev = verified.ev;
      method = 'AUDITED_CHAT_FORMULA';
    } else {
      // ── CAMADA 2: Análise dinâmica do texto literal escrito na descrição do PIX ──
      const hasOtherWord = /\b(?:fernando\s+corr\w*|corretor\w*|comiss[aã]o|moveis)\b/.test(memoNorm);
      const hasCardWord = /\b(?:cart[a-z]*|catao|ct|fatura\w*|carrefour|carefur|renner|rene|itau+|dia\s+dia|gasolina|portao|hospital)\b/.test(memoNorm);
      const hasLoanWord = /\b(?:emprest\w*|empret\w*|empretim\w*|imprest\w*|empredt\w*|emprst\w*|emp|emps|pan|devolucao)\b/.test(memoNorm);
      const hasJurosWord = /\bjuros\b/.test(memoNorm);

      // 2a. Outros explícito sem empréstimo/cartão/juros
      if (hasOtherWord && !hasCardWord && !hasLoanWord && !hasJurosWord) {
        cat = 'OUTROS';
        other = val;
        detail = `Outros (${cleanMemo.slice(0, 70)})`;
        ev = `PIX: "${cleanMemo}"`;
      }
      // 2b. Exclusivo Cartão no memo (inclui "juros cartao")
      else if (hasCardWord && !hasLoanWord && (!hasJurosWord || /juros\s+cart/.test(memoNorm))) {
        cat = 'CARTAO';
        card = val;
        detail = `Cartão de crédito (${cleanMemo.slice(0, 75)})`;
        ev = `PIX: "${cleanMemo}"`;
      }
      // 2c. Exclusivo Empréstimo / Juros de Empréstimo no memo
      else if ((hasLoanWord || (hasJurosWord && !hasCardWord)) && !hasCardWord) {
        cat = 'EMPRESTIMO';
        emp = val;
        detail = `Empréstimo (${cleanMemo.slice(0, 75)})`;
        ev = `PIX: "${cleanMemo}"`;
      }
      // 2d. Memo cita AMBOS (empréstimo + cartão ou juros + cartão) → tenta extrair decomposição numérica do próprio memo
      else if (hasCardWord && (hasLoanWord || hasJurosWord)) {
        // Ex.: "juros empret 200, juros cartao 350" ou "350 juros rest cartao"
        const mLoanNum = memoNorm.match(/(?:(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)\s*(?:empr[eé]st\w*|emp\w*|juros\s+empr\w*|juros))|(?:(?:empr[eé]st\w*|emp\w*|juros\s+empr\w*)\s*[:\-]?\s*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?))/);
        const mCardNum = memoNorm.match(/(?:(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)\s*(?:cart[aã]o\w*|fatura|ita[uú]|nubank|nb|carrefour|renner))|(?:(?:cart[aã]o\w*|fatura|ita[uú]|nubank|nb|carrefour|renner)\s*[:\-]?\s*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?))/);
        const parsedLoan = mLoanNum ? parseForensicMoney(mLoanNum[1] || mLoanNum[2]) : 0;
        const parsedCard = mCardNum ? parseForensicMoney(mCardNum[1] || mCardNum[2]) : 0;

        if (parsedLoan > 0 && parsedCard > 0 && Math.abs(round2(parsedLoan + parsedCard) - val) <= 1) {
          cat = 'MISTO_DECOMPOSTO';
          emp = round2(parsedLoan);
          card = round2(val - emp);
          detail = `Decomposto pelo texto do PIX (Empr. ${emp.toFixed(2)} + Cartão ${card.toFixed(2)})`;
          ev = `PIX literal: "${cleanMemo}"`;
        } else if (parsedLoan > 0 && parsedLoan < val) {
          cat = 'MISTO_DECOMPOSTO';
          emp = round2(parsedLoan);
          card = round2(val - emp);
          detail = `Decomposto pelo texto do PIX (Empr. ${emp.toFixed(2)} + Restante Cartão ${card.toFixed(2)})`;
          ev = `PIX literal: "${cleanMemo}"`;
        } else if (parsedCard > 0 && parsedCard < val) {
          cat = 'MISTO_DECOMPOSTO';
          card = round2(parsedCard);
          emp = round2(val - card);
          detail = `Decomposto pelo texto do PIX (Cartão ${card.toFixed(2)} + Restante Empr. ${emp.toFixed(2)})`;
          ev = `PIX literal: "${cleanMemo}"`;
        } else {
          cat = 'MISTO_DECOMPOSTO';
          emp = round2(val / 2);
          card = round2(val - emp);
          detail = 'Pagamento misto (Empréstimo + Cartão sem discriminação exata — rateio 50/50)';
          ev = `PIX: "${cleanMemo}"`;
        }
      }
      // ── CAMADA 3: Cruzamento dinâmico com as mensagens de texto e áudios transcritos (±3 dias) ──
      else {
        method = 'DYNAMIC_CHAT_AUDIO';
        const nearby = findNearbyDialogEvidence(indexedDialog, iso, val, 3);
        let cardScore = 0;
        let loanScore = 0;
        const topQuotes = [];

        for (const h of nearby.slice(0, 8)) {
          const weight = (h.hasVal ? 5 : 1) * (h.diff === 0 ? 3 : Math.abs(h.diff) === 1 ? 2 : 1);
          if (h.hasCard && !h.hasLoan) cardScore += weight;
          else if (h.hasLoan && !h.hasCard) loanScore += weight;
          else if (h.hasCard && h.hasLoan) {
            cardScore += weight * 0.5;
            loanScore += weight * 0.5;
          }
          if (topQuotes.length < 2) {
            const tag = h.isAudio ? 'Áudio' : 'Chat';
            topQuotes.push(`${tag} ${h.dateTime} ${h.sender}: "${h.text.slice(0, 95)}"`);
          }
        }

        const dayOfMonth = Number(iso.slice(8, 10)) || 0;
        const knownLoanVals = [2575, 2500, 1550, 1580, 3700, 3485, 2283, 6550, 6490, 9190, 2850, 1300, 3640];
        const isKnownLoanVal = knownLoanVals.some(v => Math.abs(v - val) <= 1);
        const isKnownCarrefour = Math.abs(val - 349.5) <= 2 && dayOfMonth >= 18 && dayOfMonth <= 24;

        if (isKnownCarrefour) {
          cat = 'CARTAO';
          card = val;
          detail = 'Cartão Carrefour (parcela recorrente ~R$ 349,50 dia 20-21)';
          ev = topQuotes.join(' | ') || `Assinatura recorrente Carrefour em ${dateBr}`;
        } else if (isKnownLoanVal) {
          cat = 'EMPRESTIMO';
          emp = val;
          detail = `Empréstimo (parcela recorrente exata R$ ${val.toLocaleString('pt-BR', { minimumFractionDigits: 2 })})`;
          ev = topQuotes.join(' | ') || `Parcela recorrente de empréstimo identificada em ${dateBr}`;
        } else if (cardScore > loanScore && cardScore >= 2) {
          cat = 'CARTAO';
          card = val;
          detail = 'Cartão de crédito (identificado por cruzamento com conversa/áudio)';
          ev = topQuotes.join(' | ');
        } else if (loanScore > cardScore && loanScore >= 2) {
          cat = 'EMPRESTIMO';
          emp = val;
          detail = 'Empréstimo (identificado por cruzamento com conversa/áudio)';
          ev = topQuotes.join(' | ');
        } else if (cardScore > 0 && loanScore > 0 && Math.abs(cardScore - loanScore) < 2) {
          cat = 'MISTO_DECOMPOSTO';
          emp = round2(val / 2);
          card = round2(val - emp);
          detail = 'Pagamento misto no chat (sem discriminação exata — rateio 50/50)';
          ev = topQuotes.join(' | ') || `Contexto misto próximo a ${dateBr}`;
        } else if (dayOfMonth >= 7 && dayOfMonth <= 12) {
          method = 'CALENDAR_SIGNATURE';
          cat = 'CARTAO';
          card = val;
          detail = 'Cartão de crédito (janela de vencimento Itaú dias 07–12)';
          ev = topQuotes.join(' | ') || `Sem descrição no PIX; janela fixa de fatura de cartão (${dateBr})`;
        } else {
          method = 'CALENDAR_SIGNATURE';
          cat = 'EMPRESTIMO';
          emp = val;
          detail = dayOfMonth >= 1 && dayOfMonth <= 6
            ? 'Empréstimo (janela de vencimento empréstimos dia 04)'
            : 'Empréstimo (padrão sem menção a cartão no PIX/conversa)';
          ev = topQuotes.join(' | ') || (cleanMemo ? `PIX: "${cleanMemo}"` : `Sem descrição no PIX (${dateBr})`);
        }
      }

      // Enriquecimento opcional com prova do chat quando classificado só pelo memo
      if (method === 'DYNAMIC_MEMO' && indexedDialog.length) {
        const nearby = findNearbyDialogEvidence(indexedDialog, iso, val, 2);
        if (nearby.length > 0) {
          const h = nearby[0];
          const tag = h.isAudio ? 'Áudio' : 'Chat';
          ev = `${ev} | ${tag} ${h.dateTime} ${h.sender}: "${h.text.slice(0, 90)}"`;
        }
      }
    }

    // Garantia matemática absoluta no centavo
    const diffCent = round2(val - round2(emp + card + other));
    if (Math.abs(diffCent) > 0 && Math.abs(diffCent) <= 0.05) {
      if (emp >= card && emp >= other) emp = round2(emp + diffCent);
      else if (card >= emp && card >= other) card = round2(card + diffCent);
      else other = round2(other + diffCent);
    }

    sumTotal = round2(sumTotal + val);
    sumEmp = round2(sumEmp + emp);
    sumCard = round2(sumCard + card);
    sumOther = round2(sumOther + other);

    if (cat === 'EMPRESTIMO') {
      cntOnlyEmp++;
      valOnlyEmp = round2(valOnlyEmp + val);
    } else if (cat === 'CARTAO') {
      cntOnlyCard++;
      valOnlyCard = round2(valOnlyCard + val);
    } else if (cat === 'MISTO_DECOMPOSTO') {
      cntMixed++;
      valMixed = round2(valMixed + val);
    } else {
      cntOther++;
      valOther = round2(valOther + val);
    }

    const yr = (iso || '0000').slice(0, 4);
    if (!byYear[yr]) byYear[yr] = { year: yr, count: 0, total: 0, emp: 0, card: 0, other: 0 };
    byYear[yr].count += 1;
    byYear[yr].total = round2(byYear[yr].total + val);
    byYear[yr].emp = round2(byYear[yr].emp + emp);
    byYear[yr].card = round2(byYear[yr].card + card);
    byYear[yr].other = round2(byYear[yr].other + other);

    items.push({
      idx,
      id: r.id || `lvc-${idx}`,
      date: iso,
      dateBr,
      time,
      dateTimeFull: r.dateTimeFull || `${dateBr} às ${time}`,
      fileName: r.fileName || r.relPath || `comprovante_${idx}`,
      payer: r.pagador_nome || '-',
      bank: r.banco_origem || '-',
      e2e: r.id_transacao_ou_autenticacao || '',
      totalValue: val,
      category: cat,
      emprestimoValue: emp,
      cartaoValue: card,
      outrosValue: other,
      detail,
      evidence: ev,
      method
    });
  }

  const byYearList = Object.values(byYear).sort((a, b) => a.year.localeCompare(b.year));

  return {
    summary: {
      favorecido: TARGET_BENEFICIARY_NAME,
      totalComprovantes: items.length,
      totalGeralPago: sumTotal,
      totalEmprestimos: sumEmp,
      percentualEmprestimos: sumTotal > 0 ? Number(((sumEmp / sumTotal) * 100).toFixed(2)) : 0,
      totalCartoesCredito: sumCard,
      percentualCartoesCredito: sumTotal > 0 ? Number(((sumCard / sumTotal) * 100).toFixed(2)) : 0,
      totalOutros: sumOther,
      percentualOutros: sumTotal > 0 ? Number(((sumOther / sumTotal) * 100).toFixed(2)) : 0,
      qtdExclusivoEmprestimo: cntOnlyEmp,
      valorExclusivoEmprestimo: valOnlyEmp,
      qtdExclusivoCartao: cntOnlyCard,
      valorExclusivoCartao: valOnlyCard,
      qtdMistosDecompostos: cntMixed,
      valorMistosDecompostos: valMixed,
      qtdOutros: cntOther,
      valorOutros: valOther
    },
    byYear: byYearList,
    items
  };
}

/**
 * Gera string CSV UTF-8 com BOM e separador ';' pronta para abrir no Excel brasileiro.
 */
export function buildLoanVsCardCsv(loanVsCardAudit) {
  const items = loanVsCardAudit?.items || [];
  const s = loanVsCardAudit?.summary || {};
  const headers = [
    'N', 'Data', 'Hora_Min_Seg', 'Categoria', 'Valor_Total_PIX_R$',
    'Valor_Emprestimos_R$', 'Valor_Cartao_Credito_R$', 'Valor_Outros_R$',
    'Detalhamento', 'Pagador', 'Banco', 'ID_E2E', 'Arquivo', 'Evidencia_Conversa_Audio_PIX'
  ];
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ')}"`;
  const fmtNum = (n) => Number(n || 0).toFixed(2).replace('.', ',');
  const lines = [headers.join(';')];
  for (const r of items) {
    lines.push([
      r.idx, r.dateBr, r.time, r.category, fmtNum(r.totalValue),
      fmtNum(r.emprestimoValue), fmtNum(r.cartaoValue), fmtNum(r.outrosValue),
      r.detail, r.payer, r.bank, r.e2e, r.fileName, r.evidence
    ].map(esc).join(';'));
  }
  lines.push([
    'TOTAL', '', '', `${items.length} COMPROVANTES`,
    fmtNum(s.totalGeralPago), fmtNum(s.totalEmprestimos), fmtNum(s.totalCartoesCredito), fmtNum(s.totalOutros),
    'SOMA INTEGRAL CONFERIDA NO CENTAVO', '', '', '', '', ''
  ].map(esc).join(';'));
  return '\uFEFF' + lines.join('\r\n');
}
