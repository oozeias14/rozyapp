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
    const isoDate = normalizeIsoDate(r.data_pagamento || r.date || '');
    const brDate = r.data_pagamento_br || (isoDate ? formatIsoToBr(isoDate) : '');
    const timeHms = normalizeTimeWithSeconds(r.hora_pagamento || r.time || '');
    const val = round2(Number(r.valor_pago ?? r.amount ?? 0));
    const fileName = r.relPath || r.fileName || r.filename || `comprovante_${idx + 1}`;
    const e2eRaw = String(r.id_transacao_ou_autenticacao || r.e2e || r.authCode || '').trim();
    const e2eNorm = normalizeToken(e2eRaw);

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
          const prevE2E = normalizeToken(prev.id_transacao_ou_autenticacao);
          if (e2eNorm.length >= 10 && prevE2E.length >= 10 && e2eNorm !== prevE2E) {
            continue; // Dois PIX distintos feitos no mesmo minuto com E2E diferentes!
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
