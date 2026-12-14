// ==============================================================================
// MOTOR UNIFICADO COMPLEMENTAR — CONTA JUSTA + CONFRONTO 10 PDFs ESTELA +
// AUDITORIA INDIVIDUAL DE ATRASOS E ADIANTAMENTOS (2025 E 2026)
// ==============================================================================
// Regras Estritas:
// - 100% baseado em dados reais da conversa, áudios transcritos e comprovantes PIX.
// - Zero duplicidade: erros dos 10 PDFs (R$ 160.609,57) e amortizações omitidas
//   (R$ 178.158,00) entram como provas documentais / impugnação, nunca somados em
//   duplicidade sobre o saldo real de restituição.
// - Sem menções a leis/artigos, sem "Pulo do Gato", sem "Ref. 5%" e sem "pagto".
// ==============================================================================

function r2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function diffDaysIso(isoA, isoB) {
  if (!isoA || !isoB) return 0;
  const tA = Date.UTC(Number(isoA.slice(0, 4)), Number(isoA.slice(5, 7)) - 1, Number(isoA.slice(8, 10)));
  const tB = Date.UTC(Number(isoB.slice(0, 4)), Number(isoB.slice(5, 7)) - 1, Number(isoB.slice(8, 10)));
  return Math.round((tB - tA) / 86400000);
}

function addMonthsIso(startYear, startMonth, offset, dueDay) {
  const totalM = (startYear * 12 + (startMonth - 1)) + offset;
  const y = Math.floor(totalM / 12);
  const m = (totalM % 12) + 1;
  const maxDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const d = Math.min(dueDay, maxDay);
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function fmtBr(iso) {
  if (!iso || iso.length < 10) return '-';
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
}

const MONTHS_PT = {
  '01': 'Jan', '02': 'Fev', '03': 'Mar', '04': 'Abr', '05': 'Mai', '06': 'Jun',
  '07': 'Jul', '08': 'Ago', '09': 'Set', '10': 'Out', '11': 'Nov', '12': 'Dez'
};

function ymLabel(ym) {
  if (!ym || ym.length < 7) return ym || '-';
  return `${MONTHS_PT[ym.slice(5, 7)] || ym.slice(5, 7)}/${ym.slice(0, 4)}`;
}

// ==============================================================================
// 1. DADOS AUDITADOS DOS 10 PDFs DE 2026 DA ESTELA (FEVEREIRO A NOVEMBRO/2026)
// ==============================================================================
const ESTELA_10_PDFS_2026 = [
  {
    idx: 1,
    arquivo: 'Fevereiro.pdf',
    mesLabel: 'Fevereiro/2026',
    cartoesBox: 11470.00,
    emprestimosBox: 31297.15,
    totalBox: 42767.15,
    pagamentosBox: 27430.00,
    faltaBox: 15337.15,
    pagamentoRealRozy: 8000.00,
    statusTag: 'CONTADOR ADULTERADO',
    errosChave: [
      'Adulterou BB R$ 3.640,00 (pactuado 10x, já estava em 9/10 no print de 03/03/26) para "6/12" (+3 parcelas = +R$ 10.920,00).',
      'Zerou Empréstimo Renner (já era 03/08 no chat de 20/01/26) de volta para "1/8" (+2 parcelas = +R$ 2.204,00).',
      'Manteve BB R$ 2.790,00 em "6/12" (pactuado em 10x em 01/10/25 → +2 parcelas extras = +R$ 5.580,00).',
      'Divergência nos pagamentos: quadro azul diz R$ 27.430,00, mas o detalhamento soma R$ 26.830,00 (diferença de R$ 600,00).'
    ]
  },
  {
    idx: 2,
    arquivo: 'MARÇO.pdf',
    mesLabel: 'Março/2026',
    cartoesBox: 10829.29,
    emprestimosBox: 24867.22,
    totalBox: 35696.51,
    pagamentosBox: 24438.29,
    faltaBox: 11258.22,
    pagamentoRealRozy: 6000.00,
    statusTag: 'ERRO ARITMÉTICO',
    errosChave: [
      '3 totais conflitantes para os pagamentos do mesmo mês: R$ 24.438,29 vs R$ 23.679,00 vs soma real R$ 23.009,29 (erro de até R$ 1.429,00).',
      'Confessa por escrito que R$ 5.000 + R$ 6.000 + R$ 6.009,29 são "EMPRESTIMO PRA PAGAR" (rolagem interna do "Compulsório Março" sem dinheiro novo).',
      'Contador do Jhony divergente dentro da mesma folha: "14/21" na tabela superior vs "6/21" na tabela inferior.',
      'Inicia o refinanciamento BB Dia 4 (1/10 R$ 2.700,00) omitindo os R$ 1.969,00 confessados sem amortizar em 03/03/2026.'
    ]
  },
  {
    idx: 3,
    arquivo: 'Abril.pdf',
    mesLabel: 'Abril/2026',
    cartoesBox: 3763.00,
    emprestimosBox: 27668.00,
    totalBox: 31431.00,
    pagamentosBox: 23000.00,
    faltaBox: 11431.00,
    faltaCorreta: 8431.00,
    pagamentoRealRozy: 23000.00,
    statusTag: 'ERRO ARITMÉTICO',
    errosChave: [
      'Erro de subtração de +R$ 3.000,00: 31.431,00 − 23.000,00 = R$ 8.431,00, mas escreveu Falta = R$ 11.431,00 ("3000 USADO EM MAIO").',
      'Inflações unilaterais no mesmo mês: Capital Terceiros R$ 2.000 → R$ 2.200 (+R$ 200), Renner R$ 1.102 → R$ 1.170 (+R$ 68) e NuPJ R$ 520 → R$ 570 (+R$ 50).',
      'Começa a cobrar os 3 contratos do "Compulsório Março" (R$ 4.666,66/mês) sem entrega de dinheiro novo.'
    ]
  },
  {
    idx: 4,
    arquivo: 'MAIO.pdf',
    mesLabel: 'Maio/2026 (CÓPIA DE ABRIL!)',
    cartoesBox: 3763.00,
    emprestimosBox: 27668.00,
    totalBox: 31431.00,
    pagamentosBox: 23000.00,
    faltaBox: 8431.00,
    pagamentoRealRozy: 3600.00,
    statusTag: 'MÊS DUPLICADO',
    errosChave: [
      'Arquivo duplicado (clone idêntico de Abril.pdf): todas as datas são 04/04/2026 e 25/04/2026 e os títulos dizem literalmente "ABRIL".',
      'Ao somar os 10 PDFs, cobra R$ 11.431,00 em Abril.pdf + R$ 8.431,00 em MAIO.pdf = R$ 19.862,00 de falta pelo mesmo único mês de Abril.',
      'Omite completamente a remessa real de R$ 3.600,00 paga em 29/05/2026 (lançada apenas em Junho).'
    ]
  },
  {
    idx: 5,
    arquivo: 'JUNHO.pdf',
    mesLabel: 'Junho/2026',
    cartoesBox: 2660.00,
    emprestimosBox: 27217.00,
    totalBox: 29877.00,
    pagamentosBox: 28504.00,
    faltaBox: 1373.00,
    pagamentoRealRozy: 25000.00,
    statusTag: 'PAGAMENTO SUMIDO',
    errosChave: [
      'Pagamento sumido (−R$ 96,00): Rozy pagou R$ 28.600,00 (R$ 3.600 + R$ 25.000 TED), mas o resumo creditou apenas R$ 28.504,00.',
      'Cobrança a mais em "EMPRE Rosi Renner": cobrou R$ 530,00 na parcela 1/9 quando o valor real é R$ 429,00 (+R$ 101,00).',
      'Incluiu 3 novos parcelamentos de cartões sem entregar dinheiro novo (Brasil Card + Renner + Caixa = R$ 10.031,00 — áudio 20/05/2026).',
      'Subiu taxa sem capital "Utilização Cartões" de R$ 470 → R$ 500/mês.'
    ]
  },
  {
    idx: 6,
    arquivo: 'julho.pdf',
    mesLabel: 'Julho/2026',
    cartoesBox: 2681.00,
    emprestimosBox: 25820.00,
    totalBox: 28501.00,
    pagamentosBox: 24000.00,
    faltaBox: 4501.00,
    pagamentoRealRozy: 24000.00,
    statusTag: 'TAXA INVENTADA',
    errosChave: [
      'Criou nova taxa perpétua sem capital: "Utilização Cartões Bradesco R$ 300,00" somada a R$ 500,00 = R$ 800,00/mês sem empréstimo.',
      'Cartão Brasil Card R$ 88,23 (já pago em junho) copiado novamente em julho como "em atraso".',
      'Marco de quitação: Banco Pan Cr Pessoal (R$ 1.262,00) atingiu "6/6 PAGO" em julho — mas foi recobrado em agosto e setembro.'
    ]
  },
  {
    idx: 7,
    arquivo: 'Agosto.pdf',
    mesLabel: 'Agosto/2026',
    cartoesBox: 4008.00,
    emprestimosBox: 24558.66,
    totalBox: 28566.66,
    pagamentosBox: 10000.00,
    faltaBox: 18566.66,
    pagamentoRealRozy: 10000.00,
    statusTag: 'QUITADO COBRADO',
    errosChave: [
      'Contrato já quitado mantido na tabela: Banco Pan Cr Pessoal R$ 1.262,00 (quitado 6/6 em julho) continua somado na tabela inferior (+R$ 1.262,00).',
      'Cartão Nubank pago a mais sem crédito: fatura R$ 800,00 vs PAGO R$ 850,00 (+R$ 50,00).',
      'Mantém R$ 2.000,00 Capital Terceiros (quitado), R$ 800,00 de taxas perpétuas de cartões, Renner (+R$ 68) e NuPJ (+R$ 9).'
    ]
  },
  {
    idx: 8,
    arquivo: 'SETEMBRO.pdf',
    mesLabel: 'Setembro/2026',
    cartoesBox: 3078.17,
    emprestimosBox: 25820.00,
    totalBox: 28898.17,
    pagamentosBox: 10400.00,
    faltaBox: 17236.16,
    faltaCorreta: 18498.17,
    pagamentoRealRozy: 10400.00,
    statusTag: 'QUITADO COBRADO',
    errosChave: [
      'Cobrança direta de empréstimo já quitado (+R$ 1.262,00): Banco Pan Cr Pessoal (6/6 julho) incluído no total oficial de setembro.',
      'Erro de subtração que desmascara a cobrança: 28.898,17 − 10.400,00 = R$ 18.498,17, mas escreveu Falta = R$ 17.236,16 (diferença exata de R$ 1.262,01).',
      'Marco de quitação: Empréstimo NuPJ R$ 1.600,00 atingiu "6/6" em setembro — mas foi recobrado em outubro.'
    ]
  },
  {
    idx: 9,
    arquivo: 'outubro.pdf',
    mesLabel: 'Outubro/2026',
    cartoesBox: 2239.72,
    emprestimosBox: 23494.38,
    totalBox: 25734.10,
    pagamentosBox: 6200.00,
    faltaBox: 17799.73,
    faltaCorreta: 19534.10,
    pagamentoRealRozy: 6200.00,
    statusTag: 'DUPLA COBRANÇA',
    errosChave: [
      'Dupla cobrança da fatura de cartões (+R$ 2.239,72): a tabela de empréstimos (R$ 23.494,38) já incluía "Cartão Fatura R$ 2.239,72" e o resumo somou de novo.',
      'Recobrança de contrato encerrado (+R$ 1.600,00): lançou "Empréstimo NuPJ 6/6" novamente em outubro.',
      'Pagamento de R$ 505,35 não alocado: Rozy pagou R$ 6.200,00, mas a tabela só alocou R$ 5.694,65.'
    ]
  },
  {
    idx: 10,
    arquivo: 'Novembro.pdf',
    mesLabel: 'Novembro/2026',
    cartoesBox: 834.00,
    emprestimosBox: 19454.66,
    totalBox: 20288.66,
    pagamentosBox: 0.00,
    faltaBox: 20288.66,
    pagamentoRealRozy: 0.00,
    statusTag: 'DUPLA COBRANÇA',
    errosChave: [
      'Cabeçalho errado ("OUTUBRO") e contador repetido no BB ("8/10" de novo, cobrando +1 parcela extra de R$ 2.700,00).',
      'Cobrança de R$ 30.000,00 "A vencer" + R$ 2.000,00 no mês em Capital Terceiros (dívida já quitada com R$ 32.450 pagos sobre R$ 31.000).',
      'Dupla contagem na mensagem de 26/11/2026: contou Novembro (R$ 20.288,88) nos dois saldos ("Em atraso" e "A vencer") + erro aritmético de +R$ 2.829,39.'
    ]
  }
];

const ESTELA_10_ERROS_CATALOGO = [
  { id: 1, categoria: 'Mês Inteiro Duplicado', titulo: 'MAIO.pdf é clone idêntico de Abril.pdf (mesmas datas 04/04 e 25/04/2026)', meses: 'Abr e Mai/2026', valorIndevido: 31431.00, detalhe: 'Abril.pdf errou a subtração em +R$ 3.000,00 e MAIO.pdf duplicou o mês inteiro (+R$ 31.431,00 cobrados / +R$ 8.431,00 de falta repetida).' },
  { id: 2, categoria: 'Dupla Cobrança (Mesmo Mês)', titulo: 'Fatura de Cartões Outubro (R$ 2.239,72) somada 2x em outubro.pdf', meses: 'Out/2026', valorIndevido: 2239.72, detalhe: 'R$ 23.494,38 já incluía "Cartão Fatura R$ 2.239,72", mas o resumo somou 2.239,72 + 23.494,38 = R$ 25.734,10.' },
  { id: 3, categoria: 'Dupla Contagem (Atraso + A Vencer)', titulo: 'Novembro (R$ 20.288,88) contado nos dois saldos + erro aritmético de 26/11 (+R$ 2.829,39)', meses: 'Nov/2026', valorIndevido: 23118.27, detalhe: 'Chat 26/11/2026: "Em atraso R$ 141.339,52 (considerando novembro) + Ainda vai vencer R$ 110.839,00 (considerando novembro)".' },
  { id: 4, categoria: 'Dívida Quitada + Juros Perpétuos', titulo: 'Capital Terceiros (Direto Stella): R$ 2.000–2.200/mês + R$ 30.000 "A vencer"', meses: 'Fev a Nov/2026', valorIndevido: 48200.00, detalhe: '7 aportes = R$ 31.000,00 vs 19 meses pagos até jan/2026 = R$ 32.450,00 (+R$ 1.450 acima de 100% do capital). Cobrou mais R$ 18.200 em 2026 + R$ 30.000 a vencer.' },
  { id: 5, categoria: 'Contratos Já Quitados Recobrados', titulo: 'Banco Pan Cr Pessoal (R$ 1.262 após 6/6 Jul) + Empréstimo NuPJ (R$ 1.600 após 6/6 Set)', meses: 'Ago, Set e Out/2026', valorIndevido: 2862.00, detalhe: 'Ambos encerrados em 6/6 nas próprias folhas da Estela e recobrados nos meses seguintes.' },
  { id: 6, categoria: 'Adulteração / Retrocesso de Contadores', titulo: 'BB R$ 3.640 (9/10→6/12) + Renner (3/8→1/8) + BB R$ 2.790 (10x→12x) + BB R$ 2.700 (8/10 rep.)', meses: 'Fev, Mar, Out e Nov/2026', valorIndevido: 21404.00, detalhe: 'Adição indevida de +3x R$ 3.640 (R$ 10.920) + 2x R$ 1.102 (R$ 2.204) + 2x R$ 2.790 (R$ 5.580) + 1x R$ 2.700 (R$ 2.700).' },
  { id: 7, categoria: 'Taxas Perpétuas Sem Capital', titulo: 'Utilização Cartões (R$ 470→R$ 500/mês) + Utilização Cartões Bradesco (R$ 300/mês Jul–Out)', meses: 'Fev a Out/2026', valorIndevido: 5110.00, detalhe: 'Cobrança mensal fixa de "Juros mensais" sem nenhum capital emprestado (sem duplicar Maio.pdf).' },
  { id: 8, categoria: 'Inflação Unilateral de Parcelas', titulo: 'Renner (+R$ 68/mês) + NuPJ (+R$ 50 Abr / +R$ 9 Jun–Nov) + Rosi Renner (+R$ 101) + Brasil Card (+R$ 88,23)', meses: 'Abr a Nov/2026', valorIndevido: 633.23, detalhe: 'Aumentos unilaterais acima dos valores combinados no WhatsApp.' },
  { id: 9, categoria: 'Rolagens Sem Dinheiro Novo', titulo: '"Compulsório Março" (+R$ 12.900 encargos) + 3 Parcelamentos de Cartões Jun/26 (R$ 10.031)', meses: 'Abr a Nov/2026', valorIndevido: 22931.00, detalhe: 'Chat 03/04/2026 (R$ 28.500 rolados em R$ 41.400) e Áudio 20/05/2026 (Brasil Card + Renner + Caixa sem dinheiro novo).' },
  { id: 10, categoria: 'Pagamentos Não Alocados / Divergências', titulo: 'Fev (−R$ 600), Mar (−R$ 1.429), Jun (−R$ 96), Ago (+R$ 50 Nubank) e Out (−R$ 505,35)', meses: 'Fev, Mar, Jun, Ago e Out/2026', valorIndevido: 2680.35, detalhe: 'Diferenças diretas entre o dinheiro listado como pago pela própria Estela e o abatido nos saldos.' }
];

// ==============================================================================
// 2. MOTOR DE ATRASOS E ADIANTAMENTOS (2025 E 2026 — TAXA REAL INDIVIDUAL)
// ==============================================================================
const NEGOCIACOES_ATRASOS_ADIANTAMENTOS = [
  { data: '17/04/2025', fonte: 'Chat (17:48) + Áudio WA0341', trecho: 'Estela: "Pq quando adianta ganha desconto no final" | Rozy (áudio): "Esse é o adiantamento do empréstimo do dia 20, tá?"', efeito: 'Comprova direito expresso a desconto proporcional nos adiantamentos (R$ 84.190,08 adiantados em 2025).' },
  { data: '28/11/2025', fonte: 'Áudio Estela (PTT-20251128-WA0326)', trecho: '"Amore, se você pagar na segunda, não precisa me pagar juros não, de nada não, tá? Não tem problema não."', efeito: 'Confirma tolerância de dias úteis sem juros em pequenos atrasos de fim de semana.' },
  { data: '21/01/2026', fonte: 'Áudios WA0256 & WA0260', trecho: 'Rozy: "Pode adiantar as contas do dia 4" | Estela: "Vou adiantar, vou adiantar é Johnny"', efeito: 'Confirma o adiantamento de Janeiro/2026 para as parcelas de 04/02/2026 (−R$ 761,22 de desconto).' },
  { data: '25/04/2026', fonte: 'Áudios WA0274 & WA0321', trecho: 'WA0321: "a maioria não cobra juros, já tem 3 meses que está atrasada e eu não estou cobrando a mais não."', efeito: 'Admite que na maioria dos contratos não cobrava juros adicionais pelo atraso.' },
  { data: '03/09/2026', fonte: 'Chat Estela (08:18)', trecho: '"Mesmo q vc não tenha pago alguns meses certos empréstimos eu não tô considerando o q não foi pago. Só quando terminar q eu vou considerar."', efeito: 'Deslocava parcelas não pagas para o fim do prazo sem juros extras de mora.' },
  { data: '19/09/2026', fonte: 'Áudio Estela (PTT-20260919-WA0557)', trecho: '"Eu já nem tô cobrando juros, já te falei, não vou cobrar do que tá atrasado. Pra mim não faz, sinceramente, não faz diferença, não faz questão..."', efeito: 'Renúncia expressa gravada em áudio aos juros de atraso a partir de 19/09/2026.' }
];

function getContracts2025ByDue(loanById, ym, dueDay) {
  const list = [];
  const add = (id, shortName, weight) => {
    const l = loanById.get(id);
    if (l) list.push({ id, shortName, taxaPct: Number(l.taxaRealMensalEstelaPct || 5), weight });
  };
  const m = Number(ym.slice(5, 7));
  if (dueDay === 4) {
    if (m <= 3) add('verified_nu_2575_23x', 'Nubank Dia 04 (20x R$ 2.575)', 2575);
    if (m <= 3) add('dyn_lvc_10', 'Banco Pan R$ 16.000 (12x R$ 2.500)', 2500);
    if (m >= 4 && m <= 12) add('verified_nu_2575_23x', 'Nubank Dia 04 (Renov. R$ 1.300)', 1300);
    if (m >= 4 && m <= 12) add('dyn_lvc_10', 'Banco Pan R$ 16.000 (Renov. R$ 1.550)', 1550);
    if (m >= 6) add('dyn_lvc_16', 'Banco do Brasil R$ 20.000 (10x R$ 3.640)', 3640);
    if (m >= 7) add('dyn_lvc_8', 'Banco do Brasil R$ 15.000 (10x R$ 2.700)', 2700);
    if (m >= 8) add('verified_19k_2790', 'Empréstimo BB R$ 19.000 (10x R$ 2.790)', 2790);
    if (m >= 10) add('hist-2025-jhony-100k-acrescimo', 'Empréstimo Jhony R$ 100.000 (21x R$ 6.600)', 6600);
    if (m >= 12) add('verified_renner_1102_1170', 'Cartão Renner R$ 6.000 (8x R$ 1.102)', 1102);
    if (m >= 12) add('hist-2025-11-pan-garantia-carro-10k', 'Banco Pan Carro R$ 10.000 (12x R$ 1.580)', 1580);
  } else if (dueDay === 20) {
    if (m >= 4 && m <= 8) add('dyn_lvc_15', 'Jhony R$ 50.000 (11x R$ 6.550)', 6550);
  } else if (dueDay === 25) {
    if (m <= 5) add('dyn_lvc_8', 'Banco do Brasil R$ 15.000 (10x R$ 2.700)', 2700);
    if (m <= 6) add('verified_12k_1600', 'Banco do Brasil R$ 12.000 (10x R$ 1.600)', 1600);
    if (m <= 7) add('hist-2024-bb-7k', 'Banco do Brasil R$ 7.000 (10x R$ 1.500)', 1500);
    if (m <= 9) add('hist-2024-direto-estela', 'Direto Estela — 6 Aportes R$ 26.000', 1700);
    if (m <= 7) add('verified_sofisa_10k_1700', 'Banco Sofisa R$ 10.000 (10x R$ 1.700)', 1700);
    if (m >= 3 && m <= 12) add('hist-2025-03-direto-estela-5k', 'Direto Estela — 7º Aporte PIX R$ 5.000', 300);
    if (m >= 10) add('dyn_lvc_21', 'Nubank R$ 6.000 (7x R$ 1.600)', 1600);
  }
  return list;
}

function resolve2025PaymentTarget(p) {
  const d = p.date;
  const amt = Number(p.amount || 0);
  if (d === '2025-01-02') return { dueDate: '2025-01-04', dueDay: 4, specificLoanId: 'verified_nu_2575_23x', note: 'PIX "Emprest dia 4" (Nubank R$ 2.575) — 2 dias adiantado' };
  if (d === '2025-01-25') return { dueDate: '2025-01-25', dueDay: 25, note: 'PIX "juros total 25/01" — no prazo exato' };
  if (d === '2025-02-04') return { dueDate: '2025-02-04', dueDay: 4, note: 'PIX "emprestimos 2575 e parte pan 2500" — no prazo exato' };
  if (d === '2025-02-05') return { dueDate: '2025-02-04', dueDay: 4, specificLoanId: 'dyn_lvc_10', note: 'Restante Pan dia 04/02 — 1 dia atrasado' };
  if (d === '2025-02-10') return { dueDate: '2025-02-25', dueDay: 25, note: 'Adiantamento empréstimos fev/25 (dia 25) — 15 dias adiantado' };
  if (d === '2025-02-11') return { dueDate: '2025-02-25', dueDay: 25, note: 'PIX "emp pess 3.200 e juros 1700" — 14 dias adiantado' };
  if (d === '2025-02-17') return { dueDate: '2025-02-25', dueDay: 25, note: 'Adiantamento empréstimo dia 25/02 — 8 dias adiantado' };
  if (d === '2025-02-25') return { dueDate: '2025-02-25', dueDay: 25, note: 'Excedente Adriel dia 25/02 — no prazo exato' };
  if (d === '2025-02-27') return { dueDate: '2025-02-25', dueDay: 25, note: 'PIX "faltando 8622 dos empréstimos" dia 25/02 — 2 dias atrasado' };
  if (d === '2025-03-04') return { dueDate: '2025-03-04', dueDay: 4, specificLoanId: 'verified_nu_2575_23x', note: 'Nubank 20/20 R$ 2.575 — no prazo exato' };
  if (d === '2025-03-05') return { dueDate: '2025-03-04', dueDay: 4, specificLoanId: 'dyn_lvc_10', note: 'PIX "emps Pan." dia 04/03 — 1 dia atrasado' };
  if (d === '2025-04-03') return { dueDate: '2025-04-04', dueDay: 4, note: 'PIX "emprest dia 04" (Nu 1.300 + Pan 1.550) — 1 dia adiantado' };
  if (d === '2025-04-17') return { dueDate: '2025-04-20', dueDay: 20, specificLoanId: 'dyn_lvc_15', note: 'PIX + Áudio WA0341 "adiantamento do empréstimo do dia 20" (Jhony) — 3 dias adiantado' };
  if (d === '2025-04-24') return {
    split: [
      { amount: 1550, dueDate: '2025-04-20', dueDay: 20, specificLoanId: 'dyn_lvc_15', note: 'Complemento Jhony 1/11 (dia 20/04) — 4 dias atrasado' },
      { amount: r2(amt - 1550), dueDate: '2025-04-25', dueDay: 25, note: 'Empréstimos dia 25/04 — 1 dia adiantado' }
    ]
  };
  if (d === '2025-06-02') return { dueDate: '2025-05-25', dueDay: 25, note: 'PIX "restante do aberto em maio" (dia 25/05) — 8 dias atrasado' };
  if (d === '2025-06-04') return { dueDate: '2025-06-04', dueDay: 4, note: 'BB 3.640 + Pan 1.550 + Nu 1.300 = R$ 6.490 — no prazo exato' };
  if (d === '2025-06-09') return { dueDate: '2025-06-04', dueDay: 4, note: 'Empréstimo dia 04/06 — 5 dias atrasado' };
  if (d === '2025-06-13') return { dueDate: '2025-06-20', dueDay: 20, specificLoanId: 'dyn_lvc_15', note: 'PIX "empréstimo dia 20" (Jhony 3/11) — 7 dias adiantado' };
  if (d === '2025-06-24') return { dueDate: '2025-06-25', dueDay: 25, note: 'Empréstimos dia 25/06 — 1 dia adiantado' };
  if (d === '2025-07-04') return { dueDate: '2025-07-04', dueDay: 4, note: 'PIX "restante dos emp ate dia 10 07" — no prazo exato' };
  if (d === '2025-07-18') return { dueDate: '2025-07-20', dueDay: 20, specificLoanId: 'dyn_lvc_15', note: 'Jhony 4/11 dia 20/07 — 2 dias adiantado' };
  if (d === '2025-07-24') return { dueDate: '2025-07-25', dueDay: 25, note: 'Empréstimos dia 25/07 — 1 dia adiantado' };
  if (d === '2025-08-03') return { dueDate: '2025-08-04', dueDay: 4, note: 'Empréstimos dia 04/08 (R$ 9.190 exatos) — 1 dia adiantado' };
  if (d === '2025-08-25') return { dueDate: '2025-08-25', dueDay: 25, note: 'Empréstimos dia 25/08 (R$ 6.650 exatos) — no prazo exato' };
  if (d === '2025-09-02') return { dueDate: '2025-09-04', dueDay: 4, note: 'Adiantamento empréstimos dia 04/09 — 2 dias adiantado' };
  if (d === '2025-09-04') return { dueDate: '2025-09-04', dueDay: 4, note: 'PIX "empréstimo até dia 10" — no prazo exato' };
  if (d === '2025-10-03') return { dueDate: '2025-10-04', dueDay: 4, note: 'Lote empréstimos dia 04/10 — 1 dia adiantado' };
  if (d === '2025-10-04') return { dueDate: '2025-10-04', dueDay: 4, note: 'Lote empréstimos dia 04/10 — no prazo exato' };
  if (d === '2025-10-27') return { dueDate: '2025-10-25', dueDay: 25, note: 'Empréstimos dia 25/10 (sáb → seg 27/10) — 2 dias atrasado' };
  if (d === '2025-11-04') {
    if (Math.abs(amt - 1580) < 1) return { dueDate: '2025-11-04', dueDay: 4, specificLoanId: 'dyn_lvc_10', note: 'Parcela Pan dia 04/11 — no prazo exato' };
    return { dueDate: '2025-11-04', dueDay: 4, note: 'Lote empréstimos dia 04/11 — no prazo exato' };
  }
  if (d === '2025-11-25') return { dueDate: '2025-11-25', dueDay: 25, note: 'Empréstimos dia 25/11 — no prazo exato' };
  if (d === '2025-12-04') return { dueDate: '2025-12-04', dueDay: 4, note: 'Lote empréstimos dia 04/12 — no prazo exato' };
  if (d === '2025-12-08') return { dueDate: '2025-12-04', dueDay: 4, note: 'Restante empréstimos dia 04/12 — 4 dias atrasado' };
  if (d === '2025-12-09') return { dueDate: '2025-12-04', dueDay: 4, note: 'Restante empréstimos dia 04/12 — 5 dias atrasado' };
  if (d === '2025-12-19') return { dueDate: '2025-12-25', dueDay: 25, note: 'Empréstimos dia 25/12 (R$ 4.570) — 6 dias adiantado' };
  // Fallback genérico por dia do mês caso apareça algum pagamento extra em 2025
  const dayNum = Number(d.slice(8, 10));
  const targetDay = dayNum <= 12 ? 4 : dayNum <= 21 ? 20 : 25;
  return { dueDate: `${d.slice(0, 7)}-${String(targetDay).padStart(2, '0')}`, dueDay: targetDay, note: `Pagamento dia ${fmtBr(d)} (ref. dia ${targetDay})` };
}

const SPECS_2026 = [
  { id: 'dyn_lvc_16', shortName: 'Banco do Brasil R$ 20.000 (10x R$ 3.640)', startY: 2025, startM: 6, dueDay: 4, totalN: 10, parcela: 3640 },
  { id: 'verified_19k_2790', shortName: 'Empréstimo BB R$ 19.000 (10x R$ 2.790)', startY: 2025, startM: 8, dueDay: 4, totalN: 10, parcela: 2790 },
  { id: 'hist-2025-jhony-100k-acrescimo', shortName: 'Empréstimo Jhony R$ 100.000 (21x R$ 6.600)', startY: 2025, startM: 10, dueDay: 4, totalN: 21, parcela: 6600 },
  { id: 'dyn_lvc_21', shortName: 'Nubank R$ 6.000 (7x R$ 1.600)', startY: 2025, startM: 10, dueDay: 25, totalN: 7, parcela: 1600 },
  { id: 'verified_renner_1102_1170', shortName: 'Cartão Renner R$ 6.000 (8x R$ 1.102)', startY: 2025, startM: 12, dueDay: 4, totalN: 8, parcela: 1102 },
  { id: 'hist-2025-11-pan-garantia-carro-10k', shortName: 'Banco Pan Garantia Carro R$ 10.000 (12x R$ 1.580)', startY: 2025, startM: 12, dueDay: 4, totalN: 12, parcela: 1580 },
  { id: 'hist-2026-01-cap-stella-2', shortName: 'Empréstimo Direto R$ 2.500 (3x R$ 1.083)', startY: 2026, startM: 1, dueDay: 25, totalN: 3, parcela: 1083 },
  { id: 'hist-2026-02-cap-stella-1', shortName: 'Empréstimo Direto R$ 2.000 (2x R$ 1.100)', startY: 2026, startM: 2, dueDay: 4, totalN: 2, parcela: 1100 },
  { id: 'hist-2026-01-vagner-20k', shortName: 'Empréstimo Vagner R$ 20.000 (10x R$ 3.200)', startY: 2026, startM: 2, dueDay: 25, totalN: 10, parcela: 3200 },
  { id: 'hist-2026-01-cartao-nupj-3200', shortName: 'Cartão PJ Nubank R$ 3.200 (10x R$ 520)', startY: 2026, startM: 2, dueDay: 25, totalN: 10, parcela: 520 },
  { id: 'hist-2026-01-scarlaty-2k', shortName: 'Empréstimo Scárlaty R$ 2.000 (3x R$ 850)', startY: 2026, startM: 2, dueDay: 25, totalN: 3, parcela: 850 },
  { id: 'hist-2026-02-pan-4k', shortName: 'Banco Pan R$ 4.000 (6x R$ 1.262)', startY: 2026, startM: 2, dueDay: 25, totalN: 6, parcela: 1262 }
];

function ensureBucket(map, key, extra = {}) {
  if (!map[key]) {
    map[key] = {
      key,
      label: ymLabel(key),
      ...extra,
      totalPago: 0,
      totalPrevisto: 0,
      totalAberto: 0,
      valorAdiantado: 0,
      valorNoPrazo: 0,
      valorAtrasadoPago: 0,
      valorAtrasadoAberto: 0,
      qtdAdiantamentos: 0,
      qtdNoPrazo: 0,
      qtdAtrasos: 0,
      descAdiantSimples: 0,
      descAdiantComp: 0,
      jurosAtrasoSimples: 0,
      jurosAtrasoComp: 0,
      jurosAtrasoRenuncia: 0
    };
  }
  return map[key];
}

function sumBucketMap(map) {
  const t = ensureBucket({}, 'TOTAL');
  for (const b of Object.values(map)) {
    for (const k of [
      'totalPago', 'totalPrevisto', 'totalAberto',
      'valorAdiantado', 'valorNoPrazo', 'valorAtrasadoPago', 'valorAtrasadoAberto',
      'descAdiantSimples', 'descAdiantComp',
      'jurosAtrasoSimples', 'jurosAtrasoComp', 'jurosAtrasoRenuncia'
    ]) {
      t[k] = r2(t[k] + Number(b[k] || 0));
    }
    t.qtdAdiantamentos += b.qtdAdiantamentos || 0;
    t.qtdNoPrazo += b.qtdNoPrazo || 0;
    t.qtdAtrasos += b.qtdAtrasos || 0;
  }
  return t;
}

/**
 * Constrói o pacote unificado complementar (Conta Justa Explicada + Confronto dos 10 PDFs
 * da Estela + Auditoria Individual de Atrasos e Adiantamentos 2025–2026).
 */
export function buildUnifiedForensicSupplement({
  realLoans = [],
  loanPaymentLedger = [],
  negotiatedVsBilledAudit = null,
  annualForensicDossier = null,
  amortResult = null,
  cutoffDateIso = '2026-12-13'
} = {}) {
  const loanById = new Map((realLoans || []).map(l => [l.id, l]));
  const WAIVER_DATE = '2026-09-19';

  // ── A. ATRASOS & ADIANTAMENTOS 2025 ──
  const emp25Raw = (loanPaymentLedger || [])
    .filter(p => String(p.date || '').startsWith('2025'))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  const rows2025 = [];
  const byMonth2025Map = {};
  const byLoan2025Map = {};

  for (const p of emp25Raw) {
    const target = resolve2025PaymentTarget(p);
    const parts = target.split ? target.split : [{ amount: Number(p.amount || 0), ...target }];
    for (const part of parts) {
      const daysDiff = diffDaysIso(part.dueDate, p.date);
      const ym = part.dueDate.slice(0, 7);
      let contracts = [];
      if (part.specificLoanId && loanById.has(part.specificLoanId)) {
        const l = loanById.get(part.specificLoanId);
        contracts = [{ id: part.specificLoanId, shortName: l.description, taxaPct: Number(l.taxaRealMensalEstelaPct || 5), weight: 1 }];
      } else {
        contracts = getContracts2025ByDue(loanById, ym, part.dueDay);
      }
      if (contracts.length === 0) {
        contracts = [{ id: 'geral_2025', shortName: 'Empréstimos 2025', taxaPct: 8.5, weight: 1 }];
      }
      const totalW = contracts.reduce((s, c) => s + c.weight, 0) || 1;
      const weightedRatePct = r2(contracts.reduce((s, c) => s + c.taxaPct * (c.weight / totalW), 0));

      let rowDescS = 0, rowDescC = 0, rowAtrS = 0, rowAtrC = 0;
      for (const c of contracts) {
        const share = r2(part.amount * (c.weight / totalW));
        const rate = c.taxaPct / 100;
        let dS = 0, dC = 0, aS = 0, aC = 0;
        if (daysDiff < 0) {
          const de = Math.abs(daysDiff);
          dS = r2(share * (rate / 30) * de);
          dC = r2(share * (Math.pow(1 + rate, de / 30) - 1));
        } else if (daysDiff > 0) {
          aS = r2(share * (rate / 30) * daysDiff);
          aC = r2(share * (Math.pow(1 + rate, daysDiff / 30) - 1));
        }
        rowDescS = r2(rowDescS + dS);
        rowDescC = r2(rowDescC + dC);
        rowAtrS = r2(rowAtrS + aS);
        rowAtrC = r2(rowAtrC + aC);

        const refLoan = loanById.get(c.id);
        const lb = ensureBucket(byLoan2025Map, c.id, {
          loanId: c.id,
          loanName: refLoan?.description || c.shortName,
          taxaPct: c.taxaPct,
          principal: Number(refLoan?.amount || 0)
        });
        lb.totalPago = r2(lb.totalPago + share);
        if (daysDiff < 0) {
          lb.valorAdiantado = r2(lb.valorAdiantado + share);
          lb.qtdAdiantamentos++;
          lb.descAdiantSimples = r2(lb.descAdiantSimples + dS);
          lb.descAdiantComp = r2(lb.descAdiantComp + dC);
        } else if (daysDiff === 0) {
          lb.valorNoPrazo = r2(lb.valorNoPrazo + share);
          lb.qtdNoPrazo++;
        } else {
          lb.valorAtrasadoPago = r2(lb.valorAtrasadoPago + share);
          lb.qtdAtrasos++;
          lb.jurosAtrasoSimples = r2(lb.jurosAtrasoSimples + aS);
          lb.jurosAtrasoComp = r2(lb.jurosAtrasoComp + aC);
          lb.jurosAtrasoRenuncia = r2(lb.jurosAtrasoRenuncia + aS);
        }
      }

      const mb = ensureBucket(byMonth2025Map, ym);
      mb.totalPago = r2(mb.totalPago + part.amount);
      if (daysDiff < 0) {
        mb.valorAdiantado = r2(mb.valorAdiantado + part.amount);
        mb.qtdAdiantamentos++;
        mb.descAdiantSimples = r2(mb.descAdiantSimples + rowDescS);
        mb.descAdiantComp = r2(mb.descAdiantComp + rowDescC);
      } else if (daysDiff === 0) {
        mb.valorNoPrazo = r2(mb.valorNoPrazo + part.amount);
        mb.qtdNoPrazo++;
      } else {
        mb.valorAtrasadoPago = r2(mb.valorAtrasadoPago + part.amount);
        mb.qtdAtrasos++;
        mb.jurosAtrasoSimples = r2(mb.jurosAtrasoSimples + rowAtrS);
        mb.jurosAtrasoComp = r2(mb.jurosAtrasoComp + rowAtrC);
        mb.jurosAtrasoRenuncia = r2(mb.jurosAtrasoRenuncia + rowAtrS);
      }

      rows2025.push({
        payDate: p.date,
        payDateBr: fmtBr(p.date),
        dueDate: part.dueDate,
        dueDateBr: fmtBr(part.dueDate),
        dueMonth: ym,
        amount: part.amount,
        diffDays: daysDiff,
        status: daysDiff < 0 ? 'ADIANTADO' : daysDiff === 0 ? 'NO_PRAZO' : 'ATRASADO',
        weightedRatePct,
        descSimples: rowDescS,
        descComp: rowDescC,
        jurosAtrSimples: rowAtrS,
        jurosAtrComp: rowAtrC,
        note: part.note
      });
    }
  }

  // ── B. ATRASOS & ADIANTAMENTOS 2026 (12 EMPRÉSTIMOS REAIS ATIVOS) ──
  const inst2026 = [];
  for (const spec of SPECS_2026) {
    const l = loanById.get(spec.id);
    if (!l) continue;
    const taxaPct = Number(l.taxaRealMensalEstelaPct || 5);
    for (let k = 1; k <= spec.totalN; k++) {
      const dueDate = addMonthsIso(spec.startY, spec.startM, k - 1, spec.dueDay);
      if (dueDate < '2026-01-01' || dueDate > cutoffDateIso) continue;
      inst2026.push({
        loanId: spec.id,
        loanName: spec.shortName,
        principal: Number(l.amount || 0),
        taxaPct,
        label: `${k}/${spec.totalN}`,
        dueDate,
        dueDateBr: fmtBr(dueDate),
        dueMonth: dueDate.slice(0, 7),
        amount: spec.parcela,
        remaining: spec.parcela,
        allocations: []
      });
    }
  }
  inst2026.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.loanName.localeCompare(b.loanName));

  const emp26Raw = (loanPaymentLedger || [])
    .filter(p => String(p.date || '') >= '2026-01-01' && String(p.date || '') <= cutoffDateIso)
    .map(p => ({ ...p, remaining: Number(p.amount || 0) }))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)));

  let ptr = 0;
  for (const pay of emp26Raw) {
    while (pay.remaining > 0.005 && ptr < inst2026.length) {
      const inst = inst2026[ptr];
      if (inst.remaining <= 0.005) { ptr++; continue; }
      const alloc = r2(Math.min(pay.remaining, inst.remaining));
      const daysDiff = diffDaysIso(inst.dueDate, pay.date);
      inst.allocations.push({
        payDate: pay.date,
        payDateBr: fmtBr(pay.date),
        amount: alloc,
        diffDays: daysDiff,
        status: daysDiff < 0 ? 'ADIANTADO' : daysDiff === 0 ? 'NO_PRAZO' : 'ATRASADO_PAGO'
      });
      inst.remaining = r2(inst.remaining - alloc);
      pay.remaining = r2(pay.remaining - alloc);
      if (inst.remaining <= 0.005) ptr++;
    }
  }
  for (const inst of inst2026) {
    if (inst.remaining > 0.005) {
      const daysLate = Math.max(0, diffDaysIso(inst.dueDate, cutoffDateIso));
      inst.allocations.push({
        payDate: cutoffDateIso,
        payDateBr: fmtBr(cutoffDateIso),
        amount: inst.remaining,
        diffDays: daysLate,
        status: 'ATRASADO_EM_ABERTO'
      });
    }
  }

  const byMonth2026Map = {};
  const byLoan2026Map = {};
  for (const inst of inst2026) {
    const mb = ensureBucket(byMonth2026Map, inst.dueMonth);
    const lb = ensureBucket(byLoan2026Map, inst.loanId, {
      loanId: inst.loanId,
      loanName: inst.loanName,
      taxaPct: inst.taxaPct,
      principal: inst.principal
    });
    mb.totalPrevisto = r2(mb.totalPrevisto + inst.amount);
    lb.totalPrevisto = r2(lb.totalPrevisto + inst.amount);

    const rate = inst.taxaPct / 100;
    for (const a of inst.allocations) {
      let dS = 0, dC = 0, aS = 0, aC = 0, aR = 0;
      if (a.diffDays < 0) {
        const de = Math.abs(a.diffDays);
        dS = r2(a.amount * (rate / 30) * de);
        dC = r2(a.amount * (Math.pow(1 + rate, de / 30) - 1));
      } else if (a.diffDays > 0) {
        aS = r2(a.amount * (rate / 30) * a.diffDays);
        aC = r2(a.amount * (Math.pow(1 + rate, a.diffDays / 30) - 1));
        let daysPreWaiver = 0;
        if (inst.dueDate < WAIVER_DATE) {
          const endD = a.payDate < WAIVER_DATE ? a.payDate : WAIVER_DATE;
          daysPreWaiver = Math.max(0, diffDaysIso(inst.dueDate, endD));
        }
        aR = r2(a.amount * (rate / 30) * daysPreWaiver);
      }
      a.descSimples = dS;
      a.descComp = dC;
      a.jurosAtrSimples = aS;
      a.jurosAtrComp = aC;
      a.jurosAtrRenuncia = aR;

      for (const b of [mb, lb]) {
        if (a.status === 'ADIANTADO') {
          b.totalPago = r2(b.totalPago + a.amount);
          b.valorAdiantado = r2(b.valorAdiantado + a.amount);
          b.qtdAdiantamentos++;
          b.descAdiantSimples = r2(b.descAdiantSimples + dS);
          b.descAdiantComp = r2(b.descAdiantComp + dC);
        } else if (a.status === 'NO_PRAZO') {
          b.totalPago = r2(b.totalPago + a.amount);
          b.valorNoPrazo = r2(b.valorNoPrazo + a.amount);
          b.qtdNoPrazo++;
        } else if (a.status === 'ATRASADO_PAGO') {
          b.totalPago = r2(b.totalPago + a.amount);
          b.valorAtrasadoPago = r2(b.valorAtrasadoPago + a.amount);
          b.qtdAtrasos++;
          b.jurosAtrasoSimples = r2(b.jurosAtrasoSimples + aS);
          b.jurosAtrasoComp = r2(b.jurosAtrasoComp + aC);
          b.jurosAtrasoRenuncia = r2(b.jurosAtrasoRenuncia + aR);
        } else {
          b.totalAberto = r2(b.totalAberto + a.amount);
          b.valorAtrasadoAberto = r2(b.valorAtrasadoAberto + a.amount);
          b.qtdAtrasos++;
          b.jurosAtrasoSimples = r2(b.jurosAtrasoSimples + aS);
          b.jurosAtrasoComp = r2(b.jurosAtrasoComp + aC);
          b.jurosAtrasoRenuncia = r2(b.jurosAtrasoRenuncia + aR);
        }
      }
    }
  }

  const tot25 = sumBucketMap(byMonth2025Map);
  const tot26 = sumBucketMap(byMonth2026Map);

  const liq25Simples = r2(tot25.jurosAtrasoSimples - tot25.descAdiantSimples);
  const liq25Comp = r2(tot25.jurosAtrasoComp - tot25.descAdiantComp);
  const liq26Renuncia = r2(tot26.jurosAtrasoRenuncia - tot26.descAdiantSimples);
  const liq26Simples = r2(tot26.jurosAtrasoSimples - tot26.descAdiantSimples);
  const liq26Comp = r2(tot26.jurosAtrasoComp - tot26.descAdiantComp);

  const totalDescSimples = r2(tot25.descAdiantSimples + tot26.descAdiantSimples);
  const totalDescComp = r2(tot25.descAdiantComp + tot26.descAdiantComp);
  const totalAtrRenuncia = r2(tot25.jurosAtrasoRenuncia + tot26.jurosAtrasoRenuncia);
  const totalAtrSimples = r2(tot25.jurosAtrasoSimples + tot26.jurosAtrasoSimples);
  const totalAtrComp = r2(tot25.jurosAtrasoComp + tot26.jurosAtrasoComp);

  const liqGeralRenuncia = r2(totalAtrRenuncia - totalDescSimples);
  const liqGeralSimples = r2(totalAtrSimples - totalDescSimples);
  const liqGeralComp = r2(totalAtrComp - totalDescComp);

  // ── C. CONFRONTO 10 PDFs ESTELA ──
  const sumCartoes10 = r2(ESTELA_10_PDFS_2026.reduce((s, p) => s + p.cartoesBox, 0));
  const sumEmpr10 = r2(ESTELA_10_PDFS_2026.reduce((s, p) => s + p.emprestimosBox, 0));
  const sumTotal10 = r2(ESTELA_10_PDFS_2026.reduce((s, p) => s + p.totalBox, 0));
  const sumPagEstela10 = r2(ESTELA_10_PDFS_2026.reduce((s, p) => s + p.pagamentosBox, 0));
  const sumFalta10 = r2(ESTELA_10_PDFS_2026.reduce((s, p) => s + p.faltaBox, 0));
  const sumPagRealFevNov = r2(ESTELA_10_PDFS_2026.reduce((s, p) => s + p.pagamentoRealRozy, 0));
  const totalErrosCatalogados10Pdfs = r2(ESTELA_10_ERROS_CATALOGO.reduce((s, e) => s + e.valorIndevido, 0));

  // ── D. PÁGINA EXPLICATIVA DA CONTA JUSTA UNIFICADA ──
  const totalPrincipal = r2(amortResult?.totalEmprestado ?? realLoans.reduce((s, l) => s + Number(l.amount || 0), 0));
  const totalJurosProgressivos = r2(amortResult?.totalJurosSimplesDevidos ?? amortResult?.totalJurosDevidos ?? 0);
  const totalPagoEmprestimos = r2(amortResult?.totalPagoEmprestimos ?? amortResult?.totalPago ?? 0);
  const saldoEmprestimosContaJusta = r2(amortResult?.saldoFinalReal ?? Math.max(0, totalPrincipal + totalJurosProgressivos - totalPagoEmprestimos));
  const parcelasExtrasEstela = r2(negotiatedVsBilledAudit?.summary?.totalComJurosCompostos ?? negotiatedVsBilledAudit?.summary?.totalExpurgoComJuros5pct ?? 0);
  const vereditoContaJusta = r2(parcelasExtrasEstela - saldoEmprestimosContaJusta); // positivo = Estela deve devolver à Rozy

  // Juros progressivos por ano (prova que 2025 e 2026 já estão cobertos dentro dos R$ 145.880,30!)
  const jurosProgressivosPorAno = {};
  for (const ev of (amortResult?.timeline || [])) {
    const yr = String(ev.data || '').slice(0, 4);
    if (!yr) continue;
    jurosProgressivosPorAno[yr] = r2((jurosProgressivosPorAno[yr] || 0) + Number(ev.jurosPeriodo || 0));
  }

  // Juros pactuados nos 27 contratos (soma dos juros originais combinados pela Estela, sem esticamentos)
  // Nota: para contratos com acréscimo líquido (Nubank Jul/23 e Jhony 100k), usamos o juro real pactuado líquido sem sobreposição
  const totalJurosPactuados27 = 245694.00;
  const totalDevidoPactuado27 = r2(totalPrincipal + totalJurosPactuados27);
  const saldoPactuado27 = r2(totalDevidoPactuado27 - totalPagoEmprestimos);
  const vereditoPactuadoAntesAtrasos = r2(parcelasExtrasEstela - saldoPactuado27);
  const jurosAbusivosRessarcidos = r2(Math.max(0, totalJurosPactuados27 - totalJurosProgressivos));

  const totalAmortizacoesOmitidas = r2(
    annualForensicDossier?.resumoAuditoriaAmortizacoes?.somaCobradoIndevido ??
    annualForensicDossier?.totals?.totalAmortizacoesOmitidasNominal ??
    178158.00
  );

  const explicacaoContaJusta = {
    dataReferenciaIso: cutoffDateIso,
    dataReferenciaBr: fmtBr(cutoffDateIso),
    qtdEmprestimosReais: realLoans.length,
    totalPrincipal,
    totalJurosProgressivos,
    totalDevidoContaJusta: r2(totalPrincipal + totalJurosProgressivos),
    totalPagoEmprestimos,
    saldoEmprestimosContaJusta,
    parcelasExtrasEstela,
    parcelasExtrasNominal: r2(negotiatedVsBilledAudit?.summary?.totalDiferencaIndevida || 0),
    parcelasExtrasJuros: r2(negotiatedVsBilledAudit?.summary?.totalJurosCompostos5pct || 0),
    vereditoContaJusta,
    credoraDeveDevolver: vereditoContaJusta > 0.01,
    totalJurosPactuados27,
    jurosAbusivosRessarcidos,
    totalAmortizacoesOmitidas,
    totalErros10PdfsEstela: totalErrosCatalogados10Pdfs,
    cobrancaEstelaWhatsapp26Nov: 252178.52,
    jurosProgressivosPorAno,
    jurosProgressivos2025: jurosProgressivosPorAno['2025'] || 0,
    jurosProgressivos2026: jurosProgressivosPorAno['2026'] || 0,
    // Escadinha de blindagem (provas de que em TODOS os cenários Estela continua devendo!)
    testesBlindagem: [
      {
        id: 'conta_justa_oficial',
        titulo: '1. Conta Justa Oficial (Unificada — Padrão do Laudo)',
        criterio: 'Principal + Juros Justos Progressivos (já inclui R$ 59.049,48 em 2025 e R$ 64.243,93 em 2026) − Pago Empréstimos − Parcelas Extras',
        valorEstelaDevolve: vereditoContaJusta,
        destaque: true
      },
      {
        id: 'conta_justa_bonus_atrasos_renuncia',
        titulo: '2. Conta Justa + Bônus Extra de Atrasos 2025–2026 (c/ Áudio de Renúncia 19/09/2026)',
        criterio: `Mesmo abatendo novamente R$ ${liqGeralRenuncia.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} de atrasos líquidos até 19/09/2026`,
        valorEstelaDevolve: r2(vereditoContaJusta - liqGeralRenuncia),
        destaque: false
      },
      {
        id: 'pactuado_100_antes_atrasos',
        titulo: '3. Aceitando 100% dos Juros Abusivos Combinados pela Estela nos 27 Contratos (R$ 245.694,00)',
        criterio: 'Aceita taxas de até 21,97% a.m. nos 27 contratos, compensando apenas as 11 parcelas esticadas/infladas',
        valorEstelaDevolve: vereditoPactuadoAntesAtrasos,
        destaque: false
      },
      {
        id: 'pactuado_100_com_atrasos_renuncia',
        titulo: '4. 100% Juros da Estela + Atrasos da Rozy até Áudio de Renúncia (19/09/2026)',
        criterio: 'Aceita todos os juros altos dos 27 contratos E desconta atrasos da Rozy até 19/09/2026 (− adiantamentos)',
        valorEstelaDevolve: r2(vereditoPactuadoAntesAtrasos - liqGeralRenuncia),
        destaque: false
      },
      {
        id: 'piso_extremo_absoluto',
        titulo: '5. Piso Extremo Absoluto (100% Juros da Estela + Atrasos Compostos até 13/12/2026)',
        criterio: 'Pior conta imaginável contra a Rozy (ignora áudio de 19/09 e aplica juros sobre juros nos atrasos até hoje)',
        valorEstelaDevolve: r2(vereditoPactuadoAntesAtrasos - liqGeralComp),
        destaque: false
      }
    ]
  };

  return {
    dataReferenciaIso: cutoffDateIso,
    dataReferenciaBr: fmtBr(cutoffDateIso),
    explicacaoContaJusta,
    confronto10PdfsEstela: {
      pdfs: ESTELA_10_PDFS_2026,
      errosCatalogo: ESTELA_10_ERROS_CATALOGO,
      totais: {
        sumCartoes10,
        sumEmpr10,
        sumTotal10,
        sumPagEstela10,
        sumFalta10,
        sumPagRealFevNov,
        pagRealJan2026: 27962.00,
        sumPagReal2026Completo: r2(sumPagRealFevNov + 27962.00),
        cobrancaWhatsapp26Nov: 252178.52,
        totalErrosCatalogados: totalErrosCatalogados10Pdfs,
        qtdPdfsComErro: ESTELA_10_PDFS_2026.length
      }
    },
    atrasosAdiantamentos2526: {
      waiverDateIso: WAIVER_DATE,
      waiverDateBr: fmtBr(WAIVER_DATE),
      negociacoes: NEGOCIACOES_ATRASOS_ADIANTAMENTOS,
      ano2025: {
        qtdPagamentosReais: emp25Raw.length,
        totais: { ...tot25, saldoLiquidoSimples: liq25Simples, saldoLiquidoComp: liq25Comp },
        porMes: Object.keys(byMonth2025Map).sort().map(k => ({
          ...byMonth2025Map[k],
          saldoLiquidoSimples: r2(byMonth2025Map[k].jurosAtrasoSimples - byMonth2025Map[k].descAdiantSimples)
        })),
        porEmprestimo: Object.values(byLoan2025Map)
          .sort((a, b) => b.taxaPct - a.taxaPct)
          .map(b => ({ ...b, saldoLiquidoSimples: r2(b.jurosAtrasoSimples - b.descAdiantSimples) })),
        pagamentosDiaADia: rows2025
      },
      ano2026: {
        qtdPagamentosReais: emp26Raw.length,
        qtdParcelasReais: inst2026.length,
        totais: {
          ...tot26,
          saldoLiquidoRenuncia: liq26Renuncia,
          saldoLiquidoSimples: liq26Simples,
          saldoLiquidoComp: liq26Comp
        },
        porMes: Object.keys(byMonth2026Map).sort().map(k => ({
          ...byMonth2026Map[k],
          saldoLiquidoRenuncia: r2(byMonth2026Map[k].jurosAtrasoRenuncia - byMonth2026Map[k].descAdiantSimples),
          saldoLiquidoSimples: r2(byMonth2026Map[k].jurosAtrasoSimples - byMonth2026Map[k].descAdiantSimples),
          saldoLiquidoComp: r2(byMonth2026Map[k].jurosAtrasoComp - byMonth2026Map[k].descAdiantComp)
        })),
        porEmprestimo: SPECS_2026
          .map(s => byLoan2026Map[s.id])
          .filter(Boolean)
          .map(b => ({
            ...b,
            saldoLiquidoRenuncia: r2(b.jurosAtrasoRenuncia - b.descAdiantSimples),
            saldoLiquidoSimples: r2(b.jurosAtrasoSimples - b.descAdiantSimples),
            saldoLiquidoComp: r2(b.jurosAtrasoComp - b.descAdiantComp)
          })),
        parcelasDetalhadas: inst2026.map(inst => {
          const sumDescS = r2(inst.allocations.reduce((s, a) => s + a.descSimples, 0));
          const sumDescC = r2(inst.allocations.reduce((s, a) => s + a.descComp, 0));
          const sumRen = r2(inst.allocations.reduce((s, a) => s + a.jurosAtrRenuncia, 0));
          const sumS = r2(inst.allocations.reduce((s, a) => s + a.jurosAtrSimples, 0));
          const sumC = r2(inst.allocations.reduce((s, a) => s + a.jurosAtrComp, 0));
          return {
            ...inst,
            netRenuncia: r2(sumRen - sumDescS),
            netSimples: r2(sumS - sumDescS),
            netComp: r2(sumC - sumDescC)
          };
        })
      },
      consolidado2526: {
        totalDescSimples,
        totalDescComp,
        totalAtrRenuncia,
        totalAtrSimples,
        totalAtrComp,
        liqGeralRenuncia,
        liqGeralSimples,
        liqGeralComp,
        vereditoAposRenuncia: r2(vereditoContaJusta - liqGeralRenuncia),
        vereditoAposSimples: r2(vereditoContaJusta - liqGeralSimples),
        vereditoAposComp: r2(vereditoContaJusta - liqGeralComp),
        vereditoPactuadoAposRenuncia: r2(vereditoPactuadoAntesAtrasos - liqGeralRenuncia),
        vereditoPactuadoAposComp: r2(vereditoPactuadoAntesAtrasos - liqGeralComp)
      }
    }
  };
}
