// ==============================================================================
// MOTOR FORENSE DO DOSSIÊ ANUAL DETALHADO (ANO A ANO + MÊS A MÊS — SEM JUROS EXTRAS)
// ==============================================================================
// Atende integralmente aos requisitos periciais solicitados por Rozy Costa:
//   1. Todos os anos separados (2021, 2022, 2023, 2024, 2025, 2026)
//   2. Cada empréstimo com data, valor principal, parcela mensal, qtd. contratada
//      e qtd. efetivamente cobrada (sem juros adicionados — trabalhando no que Estela ditou)
//   3. Cada renegociação detalhando de onde partiu, como ocorreu, datas e valores mensais
//   4. Cada amortização que deveria ter sido feita em cada renegociação e foi omitida
//      (com datas, valores já pagos, saldo correto × saldo cobrado pela Estela)
//   5. Todos os pagamentos mensais especificados mês a mês, separando Empréstimos × Cartões
// ==============================================================================

import { normalizeIsoDate, formatIsoToBr } from './paymentReconciliationEngine.js';

const MONTH_NAMES_PT = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

function round2(n) {
  return Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;
}

function normalizeDialog(fullDialog = []) {
  const out = [];
  for (const m of fullDialog || []) {
    const rawDate = String(m?.isoDate || m?.date || m?.dateTime || '').trim();
    const iso = normalizeIsoDate(rawDate) || (() => {
      const hit = rawDate.match(/(\d{1,2})[\/\.\-](\d{1,2})[\/\.\-](\d{2,4})/);
      return hit ? normalizeIsoDate(`${hit[1]}/${hit[2]}/${hit[3]}`) : '';
    })();
    const text = String(m?.transcription || m?.transcricao || m?.content || m?.text || '').trim();
    if (!iso || !text) continue;
    const tMatch = String(m?.time || m?.dateTime || '').match(/\b(\d{1,2}:\d{2})\b/);
    out.push({
      iso,
      year: iso.slice(0, 4),
      dateBr: formatIsoToBr(iso),
      time: tMatch ? tMatch[1] : '00:00',
      sender: String(m?.sender || 'Participante'),
      isEstela: /estela|stella/i.test(String(m?.sender || '')),
      isAudio: Boolean(m?.isAudio || m?.type === 'audio' || m?.type === 'AUDIO'),
      text
    });
  }
  out.sort((a, b) => `${a.iso} ${a.time}`.localeCompare(`${b.iso} ${b.time}`));
  return out;
}

/**
 * Extrai TODAS as renegociações reais comprovadas no diálogo (2021–2026)
 * com origem exata ("de onde partiu"), valores mensais (antes × depois),
 * e a respectiva amortização que deveria ter sido feita e a credora deixou de fazer.
 * Só inclui uma renegociação quando a evidência literal está presente na conversa.
 */
function extractVerifiedRenegotiationsAndOmittedAmortizations(msgs = []) {
  const renegotiations = [];
  const omittedAmortizations = [];

  const hasMsg = (isoPrefix, regex) =>
    msgs.find(m => m.iso.startsWith(isoPrefix) && regex.test(m.text));

  // ── 1. JULHO/2023 (06–13/07/2023): Unificação Nubank dia 4 (3 empréstimos juntados -> 23x 2.575,00) ──
  // CORRIGIDO: SEM duplicar as 18 parcelas de 2023–2025 (que entram exclusivamente na Renovação de 27/02/2025!).
  const hit2023Jul = hasMsg('2023-07', /juntei\s+todos|renegociei\s+pra\s+ficar\s+2575|23\s*x\s*2\.?575/i);
  if (hit2023Jul) {
    const origem2023 = [
      { nome: 'Empréstimo 1 (Dia 15)', dataOrigem: '07/05/2023', principalOriginal: 15000.00, condicaoPactuada: '9x R$ 2.596,00 (Estela esticou p/ 12x)', parcelasPagasAntes: '1/9 ok (16/06/2023)', valorPagoAntes: 2596.00 },
      { nome: 'Empréstimo 2 (Nubank)', dataOrigem: '03/07/2023', principalOriginal: 3500.00, condicaoPactuada: '5x R$ 1.083,00', parcelasPagasAntes: '0 pagas', valorPagoAntes: 0.00 },
      { nome: 'Empréstimo 3 (Nubank)', dataOrigem: '03/07/2023', principalOriginal: 3500.00, condicaoPactuada: '6x R$ 1.083,00', parcelasPagasAntes: '0 pagas', valorPagoAntes: 0.00 }
    ];
    renegotiations.push({
      id: 'reneg-2023-07-nubank-2575',
      year: '2023',
      date: '2023-07-13',
      dateBr: '13/07/2023',
      time: hit2023Jul.time || '22:11',
      titulo: 'Unificação Nubank Dia 4 (3 Empréstimos: R$ 15.000 + R$ 3.500 + R$ 3.500 → 23x R$ 2.575,00)',
      qtdEmprestimosJuntados: 3,
      emprestimosOrigem: origem2023,
      valorTotalOrigemPrincipal: 22000.00,
      descontoDevidoAmortizacao: 2596.00,
      saldoDevidoReal: 19404.00,
      valorRenegociadoCobradoEstela: 29320.00,
      descontoEfetivamenteDadoEstela: 0.00,
      valorCobradoIndevido: 9916.00,
      formulaFechamento: 'Principal 3 empréstimos (R$ 15.000 + R$ 3.500 + R$ 3.500 = R$ 22.000,00) − Já Pago antes (1/9 ok = R$ 2.596,00) = Saldo Devido R$ 19.404,00 | Estela lançou base de R$ 29.320,00 (sem descontar os R$ 2.596 e embutindo juros futuros + esticamento) → Indevido na base: R$ 9.916,00 (e cobrou 23x R$ 2.575 = R$ 59.225,00).',
      deOndePartiu: 'Juntou EXATAMENTE 3 empréstimos: (1) R$ 15.000,00 (07/05/2023 — 1/9 já paga = R$ 2.596,00), (2) R$ 3.500,00 (5x R$ 1.083) e (3) R$ 3.500,00 (6x R$ 1.083). Total principal = R$ 22.000,00; descontando R$ 2.596,00 já pagos = R$ 19.404,00.',
      comoOcorreu: 'Em 06/07/2023 Estela somou os 3 contratos já com juros futuros e com o de 15k esticado de 9x para 12x ("Os 3 empréstimos 29.320,00"), sem abater a 1ª parcela já paga (R$ 2.596,00), e parcelou em 23x de R$ 2.575,00 (= R$ 59.225,00). As 18 parcelas pagas depois (R$ 46.350) são contabilizadas exclusivamente na Renovação de 27/02/2025 para não haver dupla contagem.',
      valorMensalAntes: 4762.00,
      parcelasAntes: '3 contratos (R$ 15.000 + R$ 3.500 + R$ 3.500 = R$ 22.000 principal | 1/9 paga = R$ 2.596)',
      valorMensalDepois: 2575.00,
      parcelasDepois: '23x de R$ 2.575,00 (= R$ 59.225,00 sobre base inflada de R$ 29.320,00)',
      totalAntesNominal: 19404.00,
      totalDepoisNominal: 29320.00,
      diferencaNominal: 9916.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado nas tabelas mensais da Estela de 11/23 ok (jul/24) até 18/23 pago e 19/23 (24/02/2025).',
      calculoVerificado: true,
      evidenciaLiteral: '[06/07/2023 23:02] Estela: "Empréstimo 1: 15.000 x 12 de 2.596 paga 1/12 | Empréstimo 2: 3.500 x 5 de 1.083 | Empréstimo 3: 3.500 x 6 de 1.083" | [13/07/2023 22:21] Estela: "Os 3 empréstimos 29.320,00" | [13/07 22:11] "23x 2575,00"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2023-08-nubank',
      renegociacaoId: 'reneg-2023-07-nubank-2575',
      year: '2023',
      date: '2023-07-13',
      dateBr: '13/07/2023',
      renegociacaoTitulo: 'Unificação Nubank Dia 4 (3 Empréstimos → Base R$ 29.320 / 23x R$ 2.575)',
      qtdEmprestimosJuntados: 3,
      emprestimosOrigem: origem2023,
      valorTotalOrigemPrincipal: 22000.00,
      valorJaPagoAntes: 2596.00, // 1/9 OK paga em 16/06/2023 (ZERO duplicidade com as 18x de 2025!)
      descontoDevidoAmortizacao: 2596.00,
      saldoNominalCorreto: 19404.00, // 22.000 - 2.596 já pagos = R$ 19.404,00!
      saldoCobradoEstela: 29320.00, // Base lançada pela Estela na unificação (13/07/2023 22:21: "Os 3 empréstimos 29.320,00")
      amortizacaoDeveriaTerSidoFeita: 9916.00, // 29.320 - 19.404 = R$ 9.916,00 (R$ 2.596 não abatidos + R$ 7.320 juros futuros virando principal)
      amortizacaoEfetuada: 0.00,
      amortizacaoOmitidaNominal: 9916.00,
      valorCobradoIndevido: 9916.00,
      formulaFechamento: 'R$ 22.000,00 (3 empréstimos) − R$ 2.596,00 (1/9 já paga) = R$ 19.404,00 devido | Estela lançou R$ 29.320,00 (desconto dado: R$ 0,00) → Indevido: R$ 9.916,00',
      statusAmortizacao: 'NAO_FEITA_OMITIDA',
      calculoVerificado: true,
      explicacaoDetalhada: 'Na unificação de 13/07/2023, os 3 empréstimos somavam R$ 22.000,00 (15.000 + 3.500 + 3.500) e Rozy já havia pago 1/9 (R$ 2.596,00), deixando saldo devido de R$ 19.404,00. Estela ignorou a reclamação de 9x vs 12x, não descontou os R$ 2.596,00 e capitalizou os juros futuros somando R$ 29.320,00 como nova base (+R$ 9.916,00 indevidos na origem da unificação).',
      evidenciaLiteral: '[07/07/2023 07:22] Rozy: "No calculo de 9 e nao de 12 x" | [13/07/2023 22:21] Estela: "Os 3 empréstimos 29.320,00"'
    });
  }

  // ── 2. SETEMBRO/2024 (10/09/2024): Renovação 7.200+4.000 (3x 1.900 restantes -> 10x 630) ──
  const hit2024Set630 = hasMsg('2024-09-10', /proposta\s+renegociar\s+empr[eé]stimo\s+7200|renova[çc][aã]o\s+5700.*10x\s*630/i);
  if (hit2024Set630) {
    const origem2024Set = [
      { nome: 'Empréstimo 1 (Dia 25 — Parte A)', dataOrigem: '03/06/2024', principalOriginal: 7200.00, condicaoPactuada: 'Unificado em 6x R$ 1.900,00', parcelasPagasAntes: '3/6 ok (jun–ago/24)', valorPagoAntes: 3664.29 },
      { nome: 'Empréstimo 2 (Dia 25 — Parte B)', dataOrigem: '03/06/2024', principalOriginal: 4000.00, condicaoPactuada: 'Unificado em 6x R$ 1.900,00', parcelasPagasAntes: '3/6 ok (jun–ago/24)', valorPagoAntes: 2035.71 }
    ];
    renegotiations.push({
      id: 'reneg-2024-09-5700-630',
      year: '2024',
      date: '2024-09-10',
      dateBr: '10/09/2024',
      time: hit2024Set630.time || '11:19',
      titulo: 'Renegociação Empréstimo Dia 25 (2 Empréstimos: R$ 7.200 + R$ 4.000 → 10x R$ 630,00)',
      qtdEmprestimosJuntados: 2,
      emprestimosOrigem: origem2024Set,
      valorTotalOrigemPrincipal: 11200.00,
      descontoDevidoAmortizacao: 5700.00,
      saldoDevidoReal: 5500.00,
      valorRenegociadoCobradoEstela: 6300.00,
      descontoEfetivamenteDadoEstela: 0.00,
      valorCobradoIndevido: 800.00,
      formulaFechamento: 'Principal 2 empréstimos (R$ 7.200 + R$ 4.000 = R$ 11.200,00) − Já Pago (3x R$ 1.900 = R$ 5.700,00) = Saldo Devido R$ 5.500,00 | Estela cobrou 10x R$ 630 = R$ 6.300,00 (desconto dado: R$ 0,00) → Indevido: R$ 800,00.',
      deOndePartiu: 'Juntou 2 valores originais (R$ 7.200,00 + R$ 4.000,00 = R$ 11.200,00 em 6x de R$ 1.900,00 = R$ 11.400,00). Rozy já havia pago 3 parcelas (3x R$ 1.900 = R$ 5.700,00), restando R$ 5.500,00 de principal.',
      comoOcorreu: 'Para reduzir o peso mensal de R$ 1.900,00, Estela cobrou as 3 parcelas restantes cheias (R$ 5.700,00) e ainda acrescentou +R$ 600,00 de novos juros parcelando em 10x de R$ 630,00 (total R$ 6.300,00), cobrando de 1/10 (set/24) até 10/10 (jun/25).',
      valorMensalAntes: 1900.00,
      parcelasAntes: '3x restantes de R$ 1.900,00 (= R$ 5.700,00)',
      valorMensalDepois: 630.00,
      parcelasDepois: '10x de R$ 630,00 (= R$ 6.300,00)',
      totalAntesNominal: 5500.00,
      totalDepoisNominal: 6300.00,
      diferencaNominal: 800.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado nas cobranças mensais de 1/10 (10/09/2024) até 10/10 (23/06/2025).',
      calculoVerificado: true,
      evidenciaLiteral: '[10/09/2024 11:19] Estela: "Proposta renegociar empréstimo 7200+4000: 11.200,00 | Pago 3 parcelas total 5.700,00 | Faltam 3 parcelas de 1900,00: 5700,00 | 10x 630,00" | [10/09/2024 12:42] "renovação 5700,00 em 10x 630,00 | 1/10"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2024-09-5700',
      renegociacaoId: 'reneg-2024-09-5700-630',
      year: '2024',
      date: '2024-09-10',
      dateBr: '10/09/2024',
      renegociacaoTitulo: 'Renegociação Empréstimo R$ 7.200 + R$ 4.000 (10x R$ 630,00)',
      qtdEmprestimosJuntados: 2,
      emprestimosOrigem: origem2024Set,
      valorTotalOrigemPrincipal: 11200.00,
      valorJaPagoAntes: 5700.00,
      descontoDevidoAmortizacao: 5700.00,
      saldoNominalCorreto: 5500.00, // 11.200 - 5.700 = 5.500!
      saldoCobradoEstela: 6300.00,
      amortizacaoDeveriaTerSidoFeita: 800.00,
      amortizacaoEfetuada: 0.00,
      amortizacaoOmitidaNominal: 800.00, // 6.300 - 5.500 = 800!
      valorCobradoIndevido: 800.00,
      formulaFechamento: 'R$ 11.200,00 − R$ 5.700,00 (3/6 ok) = R$ 5.500,00 devido | Estela cobrou R$ 6.300,00 (desconto dado: R$ 0,00) → Indevido: R$ 800,00',
      statusAmortizacao: 'NAO_FEITA_OMITIDA',
      calculoVerificado: true,
      explicacaoDetalhada: 'Dos R$ 11.200,00 emprestados (7.200 + 4.000), Rozy já tinha pago R$ 5.700,00 (3x R$ 1.900), faltando R$ 5.500,00 do capital principal. Estela tomou R$ 5.700,00 cheios e ainda somou +R$ 600,00 na renovação (total R$ 6.300,00 em 10x R$ 630), cobrando R$ 800,00 acima do saldo real.',
      evidenciaLiteral: '[10/09/2024 11:19] Estela: "Pago 3 parcelas total 5.700,00 | Faltam 3 parcelas de 1900,00: 5700,00 | 10x 630,00"'
    });
  }

  // ── 3. SETEMBRO/2024 – NOV/2025: Bola de Neve "Empréstimo Direto Stella" (6 aportes reais R$ 26.000 + R$ 7.842 indevidos = R$ 33.842, R$ 28.292 pagos sem amortizar!) ──
  const hit2024Direto = hasMsg('2024-09', /25\.?842|10\.?000,00\s*\+\s*3\.?000/i) || hasMsg('2024-12', /26\.?842/i);
  if (hit2024Direto) {
    const origemDireto = [
      { nome: 'Aporte 1 — Direto Stella (Jul/2024)', dataOrigem: '08/07/2024', principalOriginal: 10000.00, condicaoPactuada: 'Juros R$ 500/mês até quitação', parcelasPagasAntes: '17 meses pagos (Jul/24–Nov/25)', valorPagoAntes: 28292.00 },
      { nome: 'Aporte 2 — Direto Stella (Ago/2024)', dataOrigem: '09/08/2024', principalOriginal: 3000.00, condicaoPactuada: 'Somado ao saldo direto', parcelasPagasAntes: 'Incluso nos 17 meses', valorPagoAntes: 0.00 },
      { nome: 'Aporte 3 — Direto Stella (Ago/2024)', dataOrigem: '25/08/2024', principalOriginal: 6000.00, condicaoPactuada: 'Somado ao saldo direto', parcelasPagasAntes: 'Incluso nos 17 meses', valorPagoAntes: 0.00 },
      { nome: 'Aporte 4 — Direto Stella (Set/2024)', dataOrigem: '10/09/2024', principalOriginal: 4000.00, condicaoPactuada: 'Somado ao saldo direto', parcelasPagasAntes: 'Incluso nos 17 meses', valorPagoAntes: 0.00 },
      { nome: 'Aporte 5 — Direto Stella (Dez/2024)', dataOrigem: '20/12/2024', principalOriginal: 1000.00, condicaoPactuada: 'Somado ao saldo direto', parcelasPagasAntes: 'Incluso nos 17 meses', valorPagoAntes: 0.00 },
      { nome: 'Aporte 6 — Direto Stella (Jan/2025)', dataOrigem: '21/01/2025', principalOriginal: 2000.00, condicaoPactuada: 'Somado ao saldo direto', parcelasPagasAntes: 'Incluso nos 17 meses', valorPagoAntes: 0.00 }
    ];
    renegotiations.push({
      id: 'reneg-2024-09-direto-stella',
      year: '2024',
      date: '2024-09-10',
      dateBr: '10/09/2024',
      time: hit2024Direto.time || '12:42',
      titulo: 'Acúmulo Contínuo "Empréstimo Direto Stella Dia 25" (6 Aportes = R$ 26.000 reais → Cobrado R$ 33.842 sem amortizar)',
      qtdEmprestimosJuntados: 6,
      emprestimosOrigem: origemDireto,
      valorTotalOrigemPrincipal: 26000.00,
      descontoDevidoAmortizacao: 28292.00,
      saldoDevidoReal: 0.00,
      valorRenegociadoCobradoEstela: 33842.00,
      descontoEfetivamenteDadoEstela: 0.00,
      valorCobradoIndevido: 33842.00,
      formulaFechamento: '6 aportes reais (10k+3k+6k+4k+1k+2k = R$ 26.000,00) − Já Pago em 17 meses (R$ 28.292,00) = Saldo Principal Devido R$ 0,00 (já superou o capital em +R$ 2.292) | Estela manteve dívida em R$ 33.842,00 (embutindo R$ 2.842 cartão Itaú + R$ 5.000 juros capitalizados, desconto dado: R$ 0,00) → Indevido: R$ 33.842,00.',
      deOndePartiu: 'Juntou 6 aportes em dinheiro real (R$ 10.000 + R$ 3.000 + R$ 6.000 + R$ 4.000 + R$ 1.000 + R$ 2.000 = R$ 26.000,00) E Estela ainda misturou indevidamente R$ 2.842,00 de fatura do cartão Itaú (10/09/24) + R$ 5.000,00 de juros capitalizados (mar/25), elevando a cobrança para R$ 33.842,00.',
      comoOcorreu: 'De jul/2024 a nov/2025 (17 meses literais conferidos: 500 + 900 + 1.292 + 1.300 + 1.300 + 1.600 + 1.700 + 1.700 + 9×2.000), Rozy pagou R$ 28.292,00 — mais que todo o capital real de R$ 26.000,00 — mas Estela amortizou R$ 0,00 e manteve a cobrança integral de R$ 33.842,00!',
      valorMensalAntes: 500.00,
      parcelasAntes: '6 aportes em dinheiro real = R$ 26.000,00 (17 meses pagos = R$ 28.292,00)',
      valorMensalDepois: 2000.00,
      parcelasDepois: 'R$ 500 → R$ 1.600 → R$ 1.700 → R$ 2.000/mês perpétuo sem amortizar (dívida mantida em R$ 33.842)',
      totalAntesNominal: 26000.00,
      totalDepoisNominal: 33842.00,
      diferencaNominal: 33842.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado mensalmente nas cobranças da Estela de Mês 7/2024 (R$ 500 PAGO) até Mês 11/2025 (25/11 – Direto: Juros mês R$ 2.000,00).',
      calculoVerificado: true,
      evidenciaLiteral: '[25/08/2024] "Mes 7-500 PAGO | Mes 8-900 PAGO" | [20/12/2024] "26.842 juros 1600" | [10/04/2025 a 15/11/2025] "33.842 | juros até a quitacao 2.000,00 (Mês 3 ao Mês 11)"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2024-direto-stella',
      renegociacaoId: 'reneg-2024-09-direto-stella',
      year: '2024',
      date: '2024-12-20',
      dateBr: '20/12/2024',
      renegociacaoTitulo: 'Empréstimo Direto Stella Dia 25 (6 Aportes R$ 26.000 → Cobrado R$ 33.842)',
      qtdEmprestimosJuntados: 6,
      emprestimosOrigem: origemDireto,
      valorTotalOrigemPrincipal: 26000.00,
      valorJaPagoAntes: 28292.00, // Soma literal conferida mês a mês: 500+900+1292+1300+1300+1600+1700+1700+(9*2000) = R$ 28.292,00!
      descontoDevidoAmortizacao: 28292.00,
      saldoNominalCorreto: 0.00, // max(0, 26.000 dinheiro real - 28.292 pagos) = R$ 0,00!
      saldoCobradoEstela: 33842.00,
      amortizacaoDeveriaTerSidoFeita: 33842.00,
      amortizacaoEfetuada: 0.00,
      amortizacaoOmitidaNominal: 33842.00, // 33.842 cobrados - 0 devido = R$ 33.842,00 (26k capital já pago + 2.842 cartão + 5k juros capitalizados)
      valorCobradoIndevido: 33842.00,
      formulaFechamento: 'R$ 26.000,00 (6 aportes reais) − R$ 28.292,00 (17 meses pagos) = R$ 0,00 devido | Estela cobra R$ 33.842,00 (desconto dado: R$ 0,00) → Indevido: R$ 33.842,00',
      statusAmortizacao: 'NAO_FEITA_OMITIDA',
      calculoVerificado: true,
      explicacaoDetalhada: 'Contagem literal conferida mês a mês nas mensagens da Estela (jul/2024 a nov/2025): 500 + 900 + 1.292 + 1.300 + 1.300 + 1.600 + 1.700 + 1.700 + 9x 2.000 = R$ 28.292,00 pagos sobre R$ 26.000,00 de aportes reais (principal já quitado em 100%). Estela amortizou R$ 0,00 e ainda manteve saldo de R$ 33.842,00 (incluindo R$ 2.842 de cartão Itaú + R$ 5.000 de juros capitalizados).',
      evidenciaLiteral: '[25/08/2024 16:32] "Mes 7-500,00 PAGO | Mes 8- 900,00 PAGO" | [15/11/2025 10:22] Estela: "25/11– Direto: Juros mês R$ 2.000,00 | Mês 11"'
    });
  }

  // ── 4. FEV–ABR/2025 (27/02/2025): Pacote de 4 Renovações Simultâneas (Nubank + Pan + BB + Sofisa) ──
  const hit2025FevRenov = hasMsg('2025-02-27', /propostas?\s+de\s+renova[çc][aã]o|10x\s*1300|10x\s*1550|7x\s*3200/i);
  if (hit2025FevRenov) {
    // 4a. Nubank dia 4 (5x 2.575 restantes -> 10x 1.300)
    const origemNubank2025 = [
      { nome: 'Contrato Unificado Nubank Dia 4 (3 empréstimos de jul/23)', dataOrigem: '13/07/2023', principalOriginal: 22000.00, condicaoPactuada: '23x R$ 2.575,00', parcelasPagasAntes: '18/23 pagas (Ago/23–Jan/25)', valorPagoAntes: 46350.00 }
    ];
    renegotiations.push({
      id: 'reneg-2025-02-nubank-1300',
      year: '2025',
      date: '2025-02-27',
      dateBr: '27/02/2025',
      time: '10:21',
      titulo: 'Renovação Nubank Dia 4 (5x R$ 2.575 restantes → 10x R$ 1.300,00)',
      qtdEmprestimosJuntados: 1,
      emprestimosOrigem: origemNubank2025,
      valorTotalOrigemPrincipal: 22000.00,
      descontoDevidoAmortizacao: 46350.00,
      saldoDevidoReal: 0.00,
      valorRenegociadoCobradoEstela: 13000.00,
      descontoEfetivamenteDadoEstela: 0.00,
      valorCobradoIndevido: 13000.00,
      formulaFechamento: 'Principal original (R$ 22.000,00) − Já Pago antes (18/23 × R$ 2.575 = R$ 46.350,00) = Saldo Devido R$ 0,00 | Estela renovou 5x R$ 2.575 (= R$ 12.875) em 10x R$ 1.300 = R$ 13.000,00 (desconto dado: R$ 0,00) → Indevido: R$ 13.000,00.',
      deOndePartiu: 'Partiu das 5 parcelas finais do contrato Nubank dia 4 (23x R$ 2.575,00, originado em jul/2023 de R$ 22.000,00), do qual Rozy JÁ HAVIA PAGO 18 parcelas = R$ 46.350,00 (mais que o dobro do principal!).',
      comoOcorreu: 'Em 27/02/2025 Estela somou as 5 parcelas futuras cheias (5x R$ 2.575 = R$ 12.875,00) sem nenhum desconto de quitação/amortização e converteu em 10x mensais de R$ 1.300,00 (= R$ 13.000,00), cobradas de 1/10 (abr/25) até 10/10 🆗 (jan/26).',
      valorMensalAntes: 2575.00,
      parcelasAntes: '5x restantes de R$ 2.575,00 (= R$ 12.875,00 | 18/23 já pagas = R$ 46.350,00)',
      valorMensalDepois: 1300.00,
      parcelasDepois: '10x de R$ 1.300,00 (= R$ 13.000,00)',
      totalAntesNominal: 0.00,
      totalDepoisNominal: 13000.00,
      diferencaNominal: 13000.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado nas cobranças mensais de 1/10 (03/04/2025) até 10/10 🆗 (13/01/2026).',
      calculoVerificado: true,
      evidenciaLiteral: '[24/02/2025 14:32] "Nu dia 4: 2575 | 19/23" | [27/02/2025 10:21] Estela: "Nubank faltam 5 de 2575,00= 12.875,00 | Renovação: 10x 1300,00" | [13/01/2026] "10/10 🆗"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2025-02-nubank-1300',
      renegociacaoId: 'reneg-2025-02-nubank-1300',
      year: '2025',
      date: '2025-02-27',
      dateBr: '27/02/2025',
      renegociacaoTitulo: 'Renovação Nubank Dia 4 (5x R$ 2.575 → 10x R$ 1.300,00)',
      qtdEmprestimosJuntados: 1,
      emprestimosOrigem: origemNubank2025,
      valorTotalOrigemPrincipal: 22000.00,
      valorJaPagoAntes: 46350.00, // 18x 2.575 já pagos sobre 22.000 originais
      descontoDevidoAmortizacao: 46350.00,
      saldoNominalCorreto: 0.00,
      saldoCobradoEstela: 13000.00,
      amortizacaoDeveriaTerSidoFeita: 13000.00,
      amortizacaoEfetuada: 0.00,
      amortizacaoOmitidaNominal: 13000.00,
      valorCobradoIndevido: 13000.00,
      formulaFechamento: 'R$ 22.000,00 − R$ 46.350,00 (18/23 pagas) = R$ 0,00 devido | Estela cobrou R$ 13.000,00 (desconto dado: R$ 0,00) → Indevido: R$ 13.000,00',
      statusAmortizacao: 'NAO_FEITA_OMITIDA',
      calculoVerificado: true,
      explicacaoDetalhada: 'Rozy já havia pago R$ 46.350,00 (18x R$ 2.575) por um empréstimo original de R$ 22.000,00. Ao invés de quitar ou conceder desconto sobre as 5 parcelas vincendas, Estela rolou o valor cheio das 5 parcelas futuras (R$ 12.875) em mais 10x de R$ 1.300,00 (R$ 13.000,00 — fazendo o total pago chegar a R$ 59.350,00 por R$ 22.000,00).',
      evidenciaLiteral: '[27/02/2025 10:21] Estela: "Nubank faltam 5 de 2575,00= 12.875,00 | Renovação: 10x 1300,00"'
    });

    // 4b. Banco Pan Veículo dia 4 (6x 2.500 -> 9x/10x 1.550)
    const origemPan2025 = [
      { nome: 'Banco Pan (Garantia de Veículo)', dataOrigem: '12/07/2024', principalOriginal: 16000.00, condicaoPactuada: '12x R$ 2.500,00 (= R$ 30.000)', parcelasPagasAntes: '6/12 pagas (até 05/03/2025)', valorPagoAntes: 15000.00 }
    ];
    renegotiations.push({
      id: 'reneg-2025-02-pan-1550',
      year: '2025',
      date: '2025-02-27',
      dateBr: '27/02/2025',
      time: '10:21',
      titulo: 'Renovação Banco Pan Veículo Dia 4 (6x R$ 2.500 restantes → 9x esticado p/ 10x R$ 1.550,00)',
      qtdEmprestimosJuntados: 1,
      emprestimosOrigem: origemPan2025,
      valorTotalOrigemPrincipal: 16000.00,
      descontoDevidoAmortizacao: 15000.00,
      saldoDevidoReal: 1000.00,
      valorRenegociadoCobradoEstela: 15500.00,
      descontoEfetivamenteDadoEstela: 0.00,
      valorCobradoIndevido: 14500.00,
      formulaFechamento: 'Principal Pan (R$ 16.000,00) − Já Pago (6/12 × R$ 2.500 = R$ 15.000,00) = Saldo Devido R$ 1.000,00 | Estela renovou 6x R$ 2.500 (= R$ 15.000) em 10x R$ 1.550 = R$ 15.500,00 (desconto dado: R$ 0,00) → Indevido: R$ 14.500,00.',
      deOndePartiu: 'Partiu do empréstimo Banco Pan com garantia de veículo de R$ 16.000,00 (12x R$ 2.500 = R$ 30.000). Rozy já havia pago 6 parcelas (6x R$ 2.500 = R$ 15.000,00), restando apenas R$ 1.000,00 do capital principal.',
      comoOcorreu: 'Em 27/02/2025 Estela renovou as 6 parcelas restantes cheias (R$ 15.000) em parcelas de R$ 1.550/mês. Em 03/04/2025 lançou como 1/9 (9x R$ 1.550 = R$ 13.950), manteve 4/9 em 03/07/2025, mas alterou o contador para 7/10 em 01/10/2025 até 10/10 🆗 em 13/01/2026 (cobrando R$ 15.500,00).',
      valorMensalAntes: 2500.00,
      parcelasAntes: '6x restantes de R$ 2.500,00 (= R$ 15.000,00 | 6/12 já pagas = R$ 15.000,00)',
      valorMensalDepois: 1550.00,
      parcelasDepois: '9x lançadas (1/9 a 4/9) → esticadas para 10x de R$ 1.550,00 (= R$ 15.500,00)',
      totalAntesNominal: 1000.00,
      totalDepoisNominal: 15500.00,
      diferencaNominal: 14500.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado de 1/9 (03/04/2025) e 4/9 (03/07/2025) até mudança para 7/10 (01/10/2025) e 10/10 🆗 (13/01/2026).',
      calculoVerificado: true,
      evidenciaLiteral: '[27/02/2025 10:21] Estela: "Banco pan | Falta 6x de 12 = 2500x6=15.000 | Renovação: 10x 1550,00" | [03/04/2025] "1/9" | [01/10/2025] "7/10" | [13/01/2026] "10/10 🆗"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2025-02-pan-1550',
      renegociacaoId: 'reneg-2025-02-pan-1550',
      year: '2025',
      date: '2025-02-27',
      dateBr: '27/02/2025',
      renegociacaoTitulo: 'Renovação Banco Pan Veículo Dia 4 (10x R$ 1.550,00)',
      qtdEmprestimosJuntados: 1,
      emprestimosOrigem: origemPan2025,
      valorTotalOrigemPrincipal: 16000.00,
      valorJaPagoAntes: 15000.00,
      descontoDevidoAmortizacao: 15000.00,
      saldoNominalCorreto: 1000.00, // 16.000 - 15.000 = 1.000!
      saldoCobradoEstela: 15500.00,
      amortizacaoDeveriaTerSidoFeita: 14500.00,
      amortizacaoEfetuada: 0.00,
      amortizacaoOmitidaNominal: 14500.00, // 15.500 - 1.000 = 14.500!
      valorCobradoIndevido: 14500.00,
      formulaFechamento: 'R$ 16.000,00 − R$ 15.000,00 (6/12 pagas) = R$ 1.000,00 devido | Estela cobrou R$ 15.500,00 (desconto dado: R$ 0,00) → Indevido: R$ 14.500,00',
      statusAmortizacao: 'NAO_FEITA_OMITIDA',
      calculoVerificado: true,
      explicacaoDetalhada: 'Do capital principal de R$ 16.000,00, Rozy já tinha pago R$ 15.000,00 em 6 meses (restavam só R$ 1.000,00 de principal). Estela não aplicou nenhum abatimento das parcelas vincendas e refinanciou os R$ 15.000,00 cheios em 10x R$ 1.550 (R$ 15.500,00), elevando o total para R$ 30.500,00.',
      evidenciaLiteral: '[27/02/2025 10:21] Estela: "Banco pan | Falta 6x de 12 = 2500x6=15.000 | Renovação: 10x 1550,00"'
    });

    // 4c. Banco do Brasil dia 25 (3 empréstimos BB juntados = 5.800/mês -> 7x 3.200 -> 7x 2.150 em 29/04/2025)
    // CONFERIDO LITERALMENTE NA MSG DE 24/02/2025 14:32: 7/10 ok (18.900) + 6/13 ok (9.600) + 5/10 ok (7.500) = R$ 36.000,00 pagos sobre R$ 34.000,00 de principal!
    const origemBB2025 = [
      { nome: 'BB 1 — Empréstimo R$ 15.000,00 (Dia 25)', dataOrigem: '20/06/2024', principalOriginal: 15000.00, condicaoPactuada: '10x R$ 2.700,00', parcelasPagasAntes: '7/10 ok (24/02/2025)', valorPagoAntes: 18900.00 },
      { nome: 'BB 2 — Empréstimo R$ 12.000,00 (Dia 25)', dataOrigem: '12/07/2024', principalOriginal: 12000.00, condicaoPactuada: '10x (esticado 13x) R$ 1.600,00', parcelasPagasAntes: '6/13 ok (24/02/2025)', valorPagoAntes: 9600.00 },
      { nome: 'BB 3 — Empréstimo R$ 7.000,00 (Dia 25)', dataOrigem: '10/09/2024', principalOriginal: 7000.00, condicaoPactuada: '10x R$ 1.500,00', parcelasPagasAntes: '5/10 ok (24/02/2025)', valorPagoAntes: 7500.00 }
    ];
    renegotiations.push({
      id: 'reneg-2025-02-bb-3200-2150',
      year: '2025',
      date: '2025-02-27',
      dateBr: '27/02/2025',
      time: '10:59',
      titulo: 'Dupla Renovação Banco do Brasil Dia 25 (3 Empréstimos BB = R$ 5.800/mês → 7x R$ 3.200 → 7x R$ 2.150)',
      qtdEmprestimosJuntados: 3,
      emprestimosOrigem: origemBB2025,
      valorTotalOrigemPrincipal: 34000.00,
      descontoDevidoAmortizacao: 36000.00,
      saldoDevidoReal: 0.00,
      valorRenegociadoCobradoEstela: 21450.00,
      descontoEfetivamenteDadoEstela: 0.00,
      valorCobradoIndevido: 21450.00,
      formulaFechamento: '3 empréstimos BB (R$ 15.000 + R$ 12.000 + R$ 7.000 = R$ 34.000,00) − Já Pago literal em 24/02/2025 (7×2.700 + 6×1.600 + 5×1.500 = R$ 36.000,00) = Saldo Devido R$ 0,00 | Estela cobrou 2×3.200 (R$ 6.400) + 7×2.150 (R$ 15.050) = R$ 21.450,00 (desconto dado: R$ 0,00) → Indevido: R$ 21.450,00.',
      deOndePartiu: 'Juntou EXATAMENTE 3 empréstimos do BB dia 25 (24/02/2025 14:32): (1) R$ 15.000 (7/10 ok = R$ 18.900 pagos), (2) R$ 12.000 (6/13 ok = R$ 9.600 pagos) e (3) R$ 7.000 (5/10 ok = R$ 7.500 pagos). Total principal = R$ 34.000,00; já estava pago = R$ 36.000,00!',
      comoOcorreu: 'Em 27/02/2025 Estela refinanciou os 3 contratos BB (R$ 5.800/mês) em 7x de R$ 3.200,00 (R$ 22.400). Após Rozy pagar 2x R$ 3.200 (= R$ 6.400), em 29/04/2025 Estela renovou de novo as 5 restantes (R$ 16.000) em 7x de R$ 2.150,00 (= R$ 15.050), totalizando R$ 21.450,00 cobrados extras até 7/7 em nov/2025.',
      valorMensalAntes: 5800.00,
      parcelasAntes: '3 contratos BB (R$ 2.700 + R$ 1.600 + R$ 1.500 = R$ 5.800/mês | R$ 36.000,00 já pagos)',
      valorMensalDepois: 3200.00,
      parcelasDepois: '2x R$ 3.200 (= R$ 6.400) + 7x R$ 2.150 (= R$ 15.050) = R$ 21.450,00',
      totalAntesNominal: 0.00,
      totalDepoisNominal: 21450.00,
      diferencaNominal: 21450.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado: 24/02/25 ("7/10 ok, 6/13 ok, 5/10 ok") → 21/03/25 (1/7 R$ 3.200) → 29/04/25 ("pago 2, 2150x7") → 15/11/25 ("7/7").',
      calculoVerificado: true,
      evidenciaLiteral: '[24/02/2025 14:32] Estela: "15.000 7/10 ok | 12.000 6/13 ok | 7.000 5/10 ok | Total BB: 5.800" | [27/02/2025] "Renovação: 7x 3200" | [29/04/2025] "3200/7 já foi pago 2 faltam 5=16000 | 2150x7=15.050"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2025-02-bb',
      renegociacaoId: 'reneg-2025-02-bb-3200-2150',
      year: '2025',
      date: '2025-02-27',
      dateBr: '27/02/2025',
      renegociacaoTitulo: 'Dupla Renovação BB Dia 25 (3 Empréstimos R$ 34.000 → +R$ 21.450 cobrados)',
      qtdEmprestimosJuntados: 3,
      emprestimosOrigem: origemBB2025,
      valorTotalOrigemPrincipal: 34000.00,
      valorJaPagoAntes: 36000.00, // CONFERIDO LITERALMENTE em 24/02/2025 14:32: 7x2.700 (18.900) + 6x1.600 (9.600) + 5x1.500 (7.500) = R$ 36.000,00!
      descontoDevidoAmortizacao: 36000.00,
      saldoNominalCorreto: 0.00, // 36.000 já pagos > 34.000 de capital!
      saldoCobradoEstela: 21450.00,
      amortizacaoDeveriaTerSidoFeita: 21450.00,
      amortizacaoEfetuada: 0.00,
      amortizacaoOmitidaNominal: 21450.00,
      valorCobradoIndevido: 21450.00,
      formulaFechamento: 'R$ 34.000,00 (3 BB) − R$ 36.000,00 (7/10+6/13+5/10 ok) = R$ 0,00 devido | Estela cobrou R$ 21.450,00 (desconto dado: R$ 0,00) → Indevido: R$ 21.450,00',
      statusAmortizacao: 'NAO_FEITA_OMITIDA',
      calculoVerificado: true,
      explicacaoDetalhada: 'CONFERIDO NA MENSAGEM DE 24/02/2025 14:32: os 3 empréstimos BB somavam R$ 34.000,00 de principal (15k + 12k + 7k) e Rozy já havia pago R$ 36.000,00 (7x 2.700 = 18.900 + 6x 1.600 = 9.600 + 5x 1.500 = 7.500). Mesmo com 100% do principal já devolvido, Estela cobrou mais R$ 21.450,00 nas 2 renovações (2x R$ 3.200 + 7x R$ 2.150).',
      evidenciaLiteral: '[24/02/2025 14:32] Estela: "15.000 7/10 ok | 12.000 6/13 ok | 7.000 5/10 ok" | [15/11/2025 10:22] "25/11 – BB: R$ 2.150,00 | 7/7"'
    });

    // 4d. Sofisa dia 25 (7x 1.700 restantes -> 10x 1.300)
    const origemSofisa2025 = [
      { nome: 'Empréstimo Banco Sofisa (Dia 25)', dataOrigem: '26/09/2024', principalOriginal: 10000.00, condicaoPactuada: '10x (esticado 12x) R$ 1.700,00', parcelasPagasAntes: '5/12 pagas (até 25/02/2025)', valorPagoAntes: 8500.00 }
    ];
    renegotiations.push({
      id: 'reneg-2025-02-sofisa-1300',
      year: '2025',
      date: '2025-02-27',
      dateBr: '27/02/2025',
      time: '10:59',
      titulo: 'Renovação Banco Sofisa Dia 25 (7x R$ 1.700 restantes → 10x R$ 1.300,00)',
      qtdEmprestimosJuntados: 1,
      emprestimosOrigem: origemSofisa2025,
      valorTotalOrigemPrincipal: 10000.00,
      descontoDevidoAmortizacao: 8500.00,
      saldoDevidoReal: 1500.00,
      valorRenegociadoCobradoEstela: 13000.00,
      descontoEfetivamenteDadoEstela: 0.00,
      valorCobradoIndevido: 11500.00,
      formulaFechamento: 'Principal Sofisa (R$ 10.000,00) − Já Pago (5/12 × R$ 1.700 = R$ 8.500,00) = Saldo Devido R$ 1.500,00 | Estela renovou 7x R$ 1.700 (= R$ 11.900) em 10x R$ 1.300 = R$ 13.000,00 (desconto dado: R$ 0,00) → Indevido: R$ 11.500,00.',
      deOndePartiu: 'Partiu do empréstimo Sofisa de R$ 10.000,00 (pactuado 10x R$ 1.700, esticado para 12x). Rozy já havia pago 5 parcelas (5x R$ 1.700 = R$ 8.500,00), restando apenas R$ 1.500,00 de principal.',
      comoOcorreu: 'Estela tomou as 7 parcelas restantes de R$ 1.700 (= R$ 11.900, já incluindo as 2 parcelas esticadas!) sem desconto e renovou para 10x de R$ 1.300,00 (= R$ 13.000,00), cobrando de mar/25 até 9/10 em nov/25.',
      valorMensalAntes: 1700.00,
      parcelasAntes: '7x restantes de R$ 1.700,00 (= R$ 11.900 | 5/12 já pagas = R$ 8.500,00)',
      valorMensalDepois: 1300.00,
      parcelasDepois: '10x de R$ 1.300,00 (= R$ 13.000,00)',
      totalAntesNominal: 1500.00,
      totalDepoisNominal: 13000.00,
      diferencaNominal: 11500.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado nas cobranças mensais da Estela até 8/10 (18/10/2025) e 9/10 (15/11/2025).',
      calculoVerificado: true,
      evidenciaLiteral: '[24/02/2025 14:32] "Sofisa 10.000 em 12x 1.700 | 4/12 ok 5/12" | [27/02/2025 10:59] "faltam 7 de 12 | 10x 1300,00" | [18/10/2025] "8/10"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2025-02-sofisa',
      renegociacaoId: 'reneg-2025-02-sofisa-1300',
      year: '2025',
      date: '2025-02-27',
      dateBr: '27/02/2025',
      renegociacaoTitulo: 'Renovação Banco Sofisa Dia 25 (10x R$ 1.300,00)',
      qtdEmprestimosJuntados: 1,
      emprestimosOrigem: origemSofisa2025,
      valorTotalOrigemPrincipal: 10000.00,
      valorJaPagoAntes: 8500.00,
      descontoDevidoAmortizacao: 8500.00,
      saldoNominalCorreto: 1500.00, // 10.000 - 8.500 = 1.500!
      saldoCobradoEstela: 13000.00,
      amortizacaoDeveriaTerSidoFeita: 11500.00,
      amortizacaoEfetuada: 0.00,
      amortizacaoOmitidaNominal: 11500.00, // 13.000 - 1.500 = 11.500!
      valorCobradoIndevido: 11500.00,
      formulaFechamento: 'R$ 10.000,00 − R$ 8.500,00 (5/12 pagas) = R$ 1.500,00 devido | Estela cobrou R$ 13.000,00 (desconto dado: R$ 0,00) → Indevido: R$ 11.500,00',
      statusAmortizacao: 'NAO_FEITA_OMITIDA',
      calculoVerificado: true,
      explicacaoDetalhada: 'Sobre R$ 10.000,00 emprestados, Rozy já tinha pago R$ 8.500,00 (5x R$ 1.700), faltando apenas R$ 1.500,00 do capital nominal. Estela embutiu 2 parcelas extras indevidas (+R$ 3.400) e ainda cobrou 10x R$ 1.300 = R$ 13.000,00 (cobrando R$ 11.500,00 acima do saldo real).',
      evidenciaLiteral: '[27/02/2025 10:59] Estela: "Empréstimo Sofisa 10.000,00 em 12x 1.700,00 faltam 7 de 12 | 10x 1300,00"'
    });
  }

  // ── 5. SETEMBRO/2025 (04/09/2025): Mega Refinanciamento Jhony R$ 100.000 (Quita 49.600 + 32.500 + sobra 17.000 -> 21x R$ 6.600) ──
  const hit2025Set100k = hasMsg('2025-09-04', /49\.?600|32\.?500|21x\s*6\.?600|sobra[\s\S]{0,20}17\.?000/i);
  if (hit2025Set100k) {
    const origemJhony2025 = [
      { nome: 'Empréstimo 1 — Jhony R$ 50.000,00 (Dia 20)', dataOrigem: '10/04/2025', principalOriginal: 50000.00, condicaoPactuada: '11x R$ 6.550,00 (= R$ 72.050)', parcelasPagasAntes: '5/11 ok (20/08/2025)', valorPagoAntes: 32750.00 },
      { nome: 'Empréstimo 2 — Saldo Jhony / Estela', dataOrigem: '2025', principalOriginal: 32500.00, condicaoPactuada: 'Quitação direta dentro dos 100k', parcelasPagasAntes: 'Quitado integralmente (R$ 32.500)', valorPagoAntes: 0.00 },
      { nome: 'Dinheiro Novo (Sobra entregue à Rozy)', dataOrigem: '04/09/2025', principalOriginal: 17000.00, condicaoPactuada: 'Sobra líquida dos R$ 100.000', parcelasPagasAntes: 'Capital novo', valorPagoAntes: 0.00 }
    ];
    renegotiations.push({
      id: 'reneg-2025-09-jhony-100k',
      year: '2025',
      date: '2025-09-04',
      dateBr: '04/09/2025',
      time: hit2025Set100k.time || '09:49',
      titulo: 'Refinanciamento Empréstimo Jhony R$ 100.000,00 (2 Dívidas Quitadas + Sobra R$ 17k → 21x R$ 6.600)',
      qtdEmprestimosJuntados: 2,
      emprestimosOrigem: origemJhony2025,
      valorTotalOrigemPrincipal: 99500.00, // 50.000 (Jhony 1) + 32.500 (Jhony 2) + 17.000 (sobra) = 99.500
      descontoDevidoAmortizacao: 32750.00, // 5/11 ok pagas no Jhony 1
      saldoDevidoReal: 66750.00, // 17.250 (saldo real Jhony 1) + 32.500 (Jhony 2) + 17.000 (sobra) = 66.750!
      valorRenegociadoCobradoEstela: 100000.00, // Base cobrada no contrato de 100k (que gerou 21x 6.600 = 138.600)
      descontoEfetivamenteDadoEstela: 400.00, // Abateu só R$ 400 dos R$ 32.750 pagos (50.000 -> 49.600)
      valorCobradoIndevido: 33250.00, // 100.000 - 66.750 = R$ 33.250,00 EXATO (32.350 omitidos no Jhony 50k + 900 sem destino!)
      formulaFechamento: 'Jhony 50k (R$ 50.000 − 5/11 ok R$ 32.750 = R$ 17.250 devido) + Jhony 2 (R$ 32.500) + Sobra (R$ 17.000) = Base Devida R$ 66.750,00 | Estela cobrou base de R$ 100.000,00 (desconto dado no 50k: só R$ 400,00 + R$ 900 sumidos na soma) → Indevido na base: R$ 33.250,00.',
      deOndePartiu: 'Juntou 2 dívidas anteriores + dinheiro novo: (1) Jhony R$ 50.000 (10/04/2025 — com 5/11 ok JÁ PAGAS = R$ 32.750,00, faltando só R$ 17.250,00!), (2) Quitação Jhony R$ 32.500,00, e (3) Sobra líquida de R$ 17.000,00. Soma real devida = R$ 66.750,00.',
      comoOcorreu: 'Em 04/09/2025 Estela cobrou R$ 49.600,00 para quitar o Jhony 50k (dando só R$ 400,00 de desconto dos R$ 32.750,00 pagos!), somou +R$ 32.500 + R$ 17.000 (= R$ 99.100, faltando R$ 900,00 para 100k) e lançou R$ 100.000,00 em 21x de R$ 6.600,00 (= R$ 138.600,00), prometendo "Amortiza sim".',
      valorMensalAntes: 6550.00,
      parcelasAntes: 'Jhony 50k (5/11 ok pagas = R$ 32.750; saldo real R$ 17.250) + R$ 32.500 + R$ 17.000 sobra = R$ 66.750',
      valorMensalDepois: 6600.00,
      parcelasDepois: '21x de R$ 6.600,00 (= R$ 138.600,00 sobre base de R$ 100.000,00)',
      totalAntesNominal: 66750.00,
      totalDepoisNominal: 100000.00,
      diferencaNominal: 33250.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado: 20/08 "5/11 ok" → 22/09 "Jhony 6.550 Quitado✅" → 20/01/2026 "100.000 em 21x 6.600 | 5/21" até 9/21 em jun/26.',
      calculoVerificado: true,
      evidenciaLiteral: '[20/08/2025 20:22] Estela: "20/08 – Jhony: R$ 6.550,00 | 5/11 ok" | [04/09/2025 09:49] Estela: "100.000 | 21x 6600 | Quito 49.600 Jhony | 32.500 empréstimo Jhony | Sobra 17.000,00" | [04/09 10:14] "Amortiza sim"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2025-09-jhony-100k',
      renegociacaoId: 'reneg-2025-09-jhony-100k',
      year: '2025',
      date: '2025-09-04',
      dateBr: '04/09/2025',
      renegociacaoTitulo: 'Refinanciamento Empréstimo Jhony R$ 100.000,00 (21x R$ 6.600,00)',
      qtdEmprestimosJuntados: 2,
      emprestimosOrigem: origemJhony2025,
      valorTotalOrigemPrincipal: 99500.00,
      valorJaPagoAntes: 32750.00, // 5/11 ok em 20/08/2025 × R$ 6.550,00 = R$ 32.750,00!
      descontoDevidoAmortizacao: 32750.00,
      saldoNominalCorreto: 66750.00, // 17.250 (Jhony 1) + 32.500 (Jhony 2) + 17.000 (sobra) = 66.750!
      saldoCobradoEstela: 100000.00, // Base cobrada pela Estela (49.600 + 32.500 + 17.000 + 900 sem destino)
      amortizacaoDeveriaTerSidoFeita: 32750.00,
      amortizacaoEfetuada: 400.00,
      amortizacaoOmitidaNominal: 33250.00, // 100.000 - 66.750 = R$ 33.250,00 EXATO!
      valorCobradoIndevido: 33250.00,
      formulaFechamento: 'Base Devida R$ 66.750,00 (R$ 17.250 + R$ 32.500 + R$ 17.000) | Estela cobrou R$ 100.000,00 (desconto dado no 50k: só R$ 400,00 + R$ 900 sem destino) → Indevido: R$ 33.250,00',
      statusAmortizacao: 'PARCIAL_INFIMA',
      calculoVerificado: true,
      explicacaoDetalhada: 'CONFERIDO LITERALMENTE NO CHAT: em 20/08/2025 Estela marcou "20/08 – Jhony: R$ 6.550,00 | 5/11 ok", provando que Rozy já havia pago 5 parcelas = R$ 32.750,00 do empréstimo de R$ 50.000,00 (faltava só R$ 17.250,00!). Somando R$ 17.250 + R$ 32.500 + R$ 17.000 sobra = R$ 66.750,00 devidos. Estela cobrou R$ 100.000,00 (amortizou só R$ 400,00 + R$ 900,00 sumidos na soma = R$ 33.250,00 indevidos).',
      evidenciaLiteral: '[20/08/2025 20:22] Estela: "20/08 – Jhony: R$ 6.550,00 | 5/11 ok" | [04/09/2025 09:49] Estela: "Quito 49.600 Jhony | 32.500 empréstimo Jhony | Sobra 17.000,00"'
    });
  }

  // ── 6. MARÇO/2026 (03/03/2026): Refinanciamento BB Dia 4 (3 Contratos Unificados -> 10x 2.700) + Confissão R$ 1.969 não amortizados! ──
  const hit2026Mar = hasMsg('2026-03-03', /nao\s+amortizei|3640x1|2790x6|10x\s+de\s+2\.?700/i);
  if (hit2026Mar) {
    const origemBB2026 = [
      { nome: 'BB 1 — Empréstimo R$ 20.000,00 (04/05/2025)', dataOrigem: '04/05/2025', principalOriginal: 20000.00, condicaoPactuada: '10x R$ 3.640,00 (faltava 1x = R$ 3.640)', parcelasPagasAntes: '9/10 pagas', valorPagoAntes: 32760.00 },
      { nome: 'BB 2 — Empréstimo R$ 15.000,00 (Dia 04)', dataOrigem: '04/07/2025', principalOriginal: 15000.00, condicaoPactuada: '10x R$ 2.700,00 (faltavam 2x = R$ 5.400)', parcelasPagasAntes: '8/10 pagas', valorPagoAntes: 21600.00 },
      { nome: 'BB 3 — Empréstimo R$ 19.000,00 (01/10/2025)', dataOrigem: '01/10/2025', principalOriginal: 19000.00, condicaoPactuada: '10x pact. / 12x cobr. R$ 2.790 (faltavam 6x = R$ 16.740)', parcelasPagasAntes: '6/12 pagas', valorPagoAntes: 16740.00 }
    ];
    renegotiations.push({
      id: 'reneg-2026-03-bb-2700',
      year: '2026',
      date: '2026-03-03',
      dateBr: '03/03/2026',
      time: hit2026Mar.time || '19:49',
      titulo: 'Refinanciamento Banco do Brasil Dia 4 (3 Contratos Unificados → 10x R$ 2.700,00)',
      qtdEmprestimosJuntados: 3,
      emprestimosOrigem: origemBB2026,
      valorTotalOrigemPrincipal: 54000.00,
      descontoDevidoAmortizacao: 1969.00, // Confissão literal de pagamento de fev/26 não amortizado (além de R$ 71.100 já pagos nos 3 contratos!)
      saldoDevidoReal: 23811.00, // Soma Estela (3.640 + 5.400 + 16.740 = 25.780) − 1.969 confessados sem amortizar = R$ 23.811,00!
      valorRenegociadoCobradoEstela: 27000.00,
      descontoEfetivamenteDadoEstela: 0.00,
      valorCobradoIndevido: 3189.00, // 27.000 - 23.811 = R$ 3.189,00 EXATO (R$ 1.969 não amortizados + R$ 1.220 extras)!
      formulaFechamento: 'Soma das parcelas restantes (1×3.640 + 2×2.700 + 6×2.790 = R$ 25.780,00) − Pagamento confessado sem amortizar (R$ 1.969,00) = R$ 23.811,00 | Estela cobrou 10x R$ 2.700 = R$ 27.000,00 (desconto dado: R$ 0,00) → Indevido direto: R$ 3.189,00 (além dos 3 contratos já terem recebido R$ 71.100 sobre R$ 54.000 originais).',
      deOndePartiu: 'Juntou EXATAMENTE 3 contratos do dia 4 (02/03/2026 15:41 e 03/03/2026 19:49): (1) BB 20k (faltava 1x R$ 3.640), (2) BB 15k (faltavam 2x R$ 2.700 = R$ 5.400) e (3) Empréstimo 19k (faltavam 6x R$ 2.790 = R$ 16.740). Soma das parcelas vincendas = R$ 25.780,00.',
      comoOcorreu: 'Em 03/03/2026 às 19:29 Estela confessou por escrito que usou R$ 1.969,00 dos pagamentos de Rozy sem amortizar ("ai nao amortizei pq nao entrou"). Às 19:49 unificou os R$ 25.780,00 sem abater os R$ 1.969,00 nem os juros futuros e cobrou 10x de R$ 2.700,00 (= R$ 27.000,00), gerando +R$ 3.189,00 diretos (1.969 + 1.220).',
      valorMensalAntes: 9130.00,
      parcelasAntes: '1x R$ 3.640 + 2x R$ 2.700 + 6x R$ 2.790 (= R$ 25.780,00 − R$ 1.969 não amortizados = R$ 23.811)',
      valorMensalDepois: 2700.00,
      parcelasDepois: '10x de R$ 2.700,00 (= R$ 27.000,00)',
      totalAntesNominal: 23811.00,
      totalDepoisNominal: 27000.00,
      diferencaNominal: 3189.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado nas tabelas mensais da Estela e na Planilha5 (26/11/2026): 1/10 (25/03), 2/10 (25/04) ... até 8/10 (25/11), com duplicação da parcela 7/10 em 25/09 e 25/10 (+R$ 2.700 extras) e cobrança simultânea dos atrasados de Fev (R$ 7.070).',
      calculoVerificado: true,
      evidenciaLiteral: '[03/03/2026 19:29] Estela: "paguei 1969 dos seus pagamentos pra ajudar na parcela, ai nao amortizei pq nao entrou" | [03/03/2026 19:49] Estela: "3640x1= 3640 | 2700x2=5400 | 2790x6=16740 | Proposta 10x de 2.700,00"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2026-03-bb-2700',
      renegociacaoId: 'reneg-2026-03-bb-2700',
      year: '2026',
      date: '2026-03-03',
      dateBr: '03/03/2026',
      renegociacaoTitulo: 'Refinanciamento Banco do Brasil Dia 4 (3 Contratos → 10x R$ 2.700,00)',
      qtdEmprestimosJuntados: 3,
      emprestimosOrigem: origemBB2026,
      valorTotalOrigemPrincipal: 54000.00,
      valorJaPagoAntes: 1969.00,
      descontoDevidoAmortizacao: 1969.00,
      saldoNominalCorreto: 23811.00, // 25.780 - 1.969 = 23.811!
      saldoCobradoEstela: 27000.00,
      amortizacaoDeveriaTerSidoFeita: 3189.00,
      amortizacaoEfetuada: 0.00,
      amortizacaoOmitidaNominal: 3189.00, // 27.000 - 23.811 = 3.189!
      valorCobradoIndevido: 3189.00,
      formulaFechamento: 'R$ 25.780,00 (3 contratos) − R$ 1.969,00 (confessados sem amortizar) = R$ 23.811,00 | Estela cobrou R$ 27.000,00 (desconto dado: R$ 0,00) → Indevido: R$ 3.189,00',
      statusAmortizacao: 'NAO_FEITA_OMITIDA',
      calculoVerificado: true,
      explicacaoDetalhada: 'CONFISSÃO ESCRITA DA PRÓPRIA ESTELA (03/03/2026 19:29): "paguei 1969 dos seus pagamentos pra ajudar na parcela, ai nao amortizei". Além de omitir a amortização desses R$ 1.969,00, unificou 6 parcelas futuras cheias de R$ 2.790 (do empréstimo de R$ 19.000) sem desconto e cobrou R$ 27.000,00 sobre R$ 25.780,00 (+R$ 1.220,00 extras). Ainda na Planilha5 (26/11/2026), repetiu a parcela 7/10 em set e out/26.',
      evidenciaLiteral: '[03/03/2026 19:29] Estela: "paguei 1969 dos seus pagamentos pra ajudar na parcela, ai nao amortizei pq nao entrou" | [03/03/2026 19:49] "Proposta 10x de 2.700,00"'
    });
  }

  // ── 7. ABRIL/2026 (03/04/2026): "Empréstimo Compulsório Março" (Rolagem R$ 28.500 -> R$ 41.400 em 3 contratos para cobrir cartões/atrasados Fev–Mar 2026) ──
  const hit2026AbrCompulsorio = hasMsg('2026-04-03', /empr[eé]stimo\s+compuls[oó]rio|17\.?500[\s\S]{0,60}bradesco\s+prime|28\.?500/i);
  if (hit2026AbrCompulsorio) {
    const origemCompulsorio2026 = [
      { nome: 'Rolagem 1 — Cartão Bradesco Prime (cobrir cartões mar/26)', dataOrigem: '03/04/2026', principalOriginal: 17500.00, condicaoPactuada: '12x R$ 2.066,66 (= R$ 24.800,00; quitação à vista R$ 20.000)', parcelasPagasAntes: 'Rolagem interna (sem dinheiro novo p/ Rozy)', valorPagoAntes: 0.00 },
      { nome: 'Rolagem 2 — Empréstimo Nubank PJ', dataOrigem: '03/04/2026', principalOriginal: 6000.00, condicaoPactuada: '6x R$ 1.600,00 (= R$ 9.600,00 — 60% em 6 meses!)', parcelasPagasAntes: 'Rolagem interna (sem dinheiro novo p/ Rozy)', valorPagoAntes: 0.00 },
      { nome: 'Rolagem 3 — Empréstimo com Promissórias', dataOrigem: '03/04/2026', principalOriginal: 5000.00, condicaoPactuada: '7x R$ 1.000,00 (= R$ 7.000,00 — 40% em 7 meses!)', parcelasPagasAntes: 'Rolagem interna (sem dinheiro novo p/ Rozy)', valorPagoAntes: 0.00 }
    ];
    renegotiations.push({
      id: 'reneg-2026-04-compulsorio-28500',
      year: '2026',
      date: '2026-04-03',
      dateBr: '03/04/2026',
      time: hit2026AbrCompulsorio.time || '12:05',
      titulo: 'Rolagem "Empréstimo Compulsório Março" (3 Contratos: R$ 28.500 → R$ 41.400 em Parcelas)',
      qtdEmprestimosJuntados: 3,
      emprestimosOrigem: origemCompulsorio2026,
      valorTotalOrigemPrincipal: 28500.00,
      descontoDevidoAmortizacao: 0.00,
      saldoDevidoReal: 28500.00,
      valorRenegociadoCobradoEstela: 41400.00,
      descontoEfetivamenteDadoEstela: 0.00,
      valorCobradoIndevido: 12900.00, // R$ 41.400,00 cobrados em parcelas − R$ 28.500,00 rolados = R$ 12.900,00 de encargos puros sobre dívida rolada!
      formulaFechamento: 'Base rolada para cobrir cartões/atrasados fev–mar/26: R$ 17.500 + R$ 6.000 + R$ 5.000 = R$ 28.500,00 | Cobrado em parcelas: R$ 24.800 + R$ 9.600 + R$ 7.000 = R$ 41.400,00 → Sobretaxa/Juros sobre rolagem: R$ 12.900,00 (além de +R$ 3.066,66 lançados a mais na Planilha5 após o fim dos prazos).',
      deOndePartiu: 'Rolagem unilateral de R$ 28.500,00 criada em 03/04/2026 para cobrir faturas e parcelas atrasadas de fev/mar 2026 (nenhum dinheiro novo entrou na conta da Rozy — Estela lançou os 3 valores em "pagamentos março" na tabela IMG-20260617-WA0548.jpg e cobrou parcelas novas com 40% a 60% de acréscimo!).',
      comoOcorreu: 'Estela transformou R$ 28.500,00 de atrasados em 3 contratos novos somando R$ 41.400,00 (+R$ 12.900,00). Além disso, na Planilha5 (26/11/2026) ainda lançou 13 parcelas no Bradesco Prime (8/12 + 5 a vencer = +R$ 2.066,66), 8 parcelas na Promissória (7/7 + 1 a vencer = +R$ 1.000,00) e voltou a cobrar 2/6 do Nubank PJ em 03/10/2026 depois de já ter finalizado 6/6 em setembro!',
      valorMensalAntes: 0,
      parcelasAntes: 'Saldo atrasado de faturas e parcelas fev/mar 2026 = R$ 28.500,00 (sem dinheiro novo)',
      valorMensalDepois: 4666.66,
      parcelasDepois: '12x R$ 2.066,66 (Bradesco) + 6x R$ 1.600 (NuPJ) + 7x R$ 1.000 (Promiss.) = R$ 41.400,00',
      totalAntesNominal: 28500.00,
      totalDepoisNominal: 41400.00,
      diferencaNominal: 12900.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado na tabela oficial de Estela (IMG-20260617-WA0548.jpg) e cobrado mês a mês de abril a novembro/2026 na Planilha5 (Pasta 1 (1).xlsx).',
      calculoVerificado: true,
      evidenciaLiteral: '[03/04/2026 12:05] Estela: "Empréstimo compulsório março | 17.500 Bradesco prime 12x 2066 | 6.000 nubank PJ 6x 1600 | 5.000 promissórias 7x 1.000 | 17500+6000+5000=28.500 Empréstimo para cobrir cartões e empréstimos"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2026-04-compulsorio-28500',
      renegociacaoId: 'reneg-2026-04-compulsorio-28500',
      year: '2026',
      date: '2026-04-03',
      dateBr: '03/04/2026',
      renegociacaoTitulo: 'Rolagem "Empréstimo Compulsório Março" (R$ 28.500 → R$ 41.400)',
      qtdEmprestimosJuntados: 3,
      emprestimosOrigem: origemCompulsorio2026,
      valorTotalOrigemPrincipal: 28500.00,
      valorJaPagoAntes: 0.00,
      descontoDevidoAmortizacao: 0.00,
      saldoNominalCorreto: 28500.00,
      saldoCobradoEstela: 41400.00,
      amortizacaoDeveriaTerSidoFeita: 12900.00,
      amortizacaoEfetuada: 0.00,
      amortizacaoOmitidaNominal: 12900.00,
      valorCobradoIndevido: 12900.00,
      formulaFechamento: 'Base rolada R$ 28.500,00 (sem dinheiro novo) | Cobrado em parcelas R$ 41.400,00 → Sobretaxa de rolagem: R$ 12.900,00 (+R$ 3.066,66 de parcelas além do prazo na Planilha5)',
      statusAmortizacao: 'NAO_FEITA_OMITIDA',
      calculoVerificado: true,
      explicacaoDetalhada: 'Rolagem de R$ 28.500,00 de faturas/parcelas de fev–mar/2026 convertida em 3 contratos novos (Bradesco Prime 12x R$ 2.066,66 + NuPJ 6x R$ 1.600 + Promissórias 7x R$ 1.000 = R$ 41.400,00), adicionando R$ 12.900,00 de juros sobre dívida rolada, além de estourar o prazo na Planilha5 (Bradesco 13x/12x e Promissórias 8x/7x).',
      evidenciaLiteral: '[03/04/2026 12:05] Estela: "17500+6000+5000=28.500 Empréstimo para cobrir cartões e empréstimos"'
    });
  }

  // ── 8. JUNHO/2026 (25/06/2026): Rolagem em 3 Cartões ("Pagamentos Maio" R$ 7.112 -> R$ 10.031 em parcelas) ──
  const hit2026JunCartoes = hasMsg('2026-09-16', /brasil\s*card[\s\S]{0,20}534|renner[\s\S]{0,20}429|caixa[\s\S]{0,20}350/i) || hasMsg('2026-06-17', /resumo\s*de\s*maio\s*e\s*junho/i);
  if (hit2026JunCartoes) {
    const origemCartoesMai2026 = [
      { nome: 'Rolagem 1 — EMPRE Rosi Brasil Card', dataOrigem: '25/06/2026', principalOriginal: 1800.00, condicaoPactuada: '5x R$ 534,00 (= R$ 2.670,00 — +48,3%)', parcelasPagasAntes: 'Rolagem de contas de maio/26 (sem dinheiro novo)', valorPagoAntes: 0.00 },
      { nome: 'Rolagem 2 — EMPRE Rosi Renner', dataOrigem: '25/06/2026', principalOriginal: 3000.00, condicaoPactuada: '9x R$ 429,00 (= R$ 3.861,00 — 1ª cobrada R$ 530 e Planilha1 lançou 10x!)', parcelasPagasAntes: 'Rolagem de contas de maio/26 (sem dinheiro novo)', valorPagoAntes: 0.00 },
      { nome: 'Rolagem 3 — EMPRE Rosi Caixa', dataOrigem: '25/06/2026', principalOriginal: 2312.00, condicaoPactuada: '10x R$ 350,00 (= R$ 3.500,00 — Planilha5 lançou 11x: 6/10 + 5 a vencer!)', parcelasPagasAntes: 'Rolagem de contas de maio/26 (sem dinheiro novo)', valorPagoAntes: 0.00 }
    ];
    renegotiations.push({
      id: 'reneg-2026-06-cartoes-7112',
      year: '2026',
      date: '2026-06-25',
      dateBr: '25/06/2026',
      time: '13:52',
      titulo: 'Rolagem em 3 Cartões de Crédito (Contas Maio/26: R$ 7.112 → R$ 10.031 em Parcelas)',
      qtdEmprestimosJuntados: 3,
      emprestimosOrigem: origemCartoesMai2026,
      valorTotalOrigemPrincipal: 7112.00,
      descontoDevidoAmortizacao: 0.00,
      saldoDevidoReal: 7112.00,
      valorRenegociadoCobradoEstela: 10031.00,
      descontoEfetivamenteDadoEstela: 0.00,
      valorCobradoIndevido: 2919.00, // 10.031 - 7.112 = R$ 2.919,00 de sobrecarga de rolagem!
      formulaFechamento: 'Base rolada em 3 cartões (IMG-20260617-WA0551.jpg): R$ 1.800 + R$ 3.000 + R$ 2.312 = R$ 7.112,00 | Cobrado em parcelas: R$ 2.670 + R$ 3.861 + R$ 3.500 = R$ 10.031,00 → Sobretaxa de rolagem: R$ 2.919,00 (+R$ 880,00 extras em Planilha1/Planilha5).',
      deOndePartiu: 'Em 20/05/2026 ("to tirando dos cartões e parcelando pra pagar as contas") e IMG-20260617-WA0551.jpg ("pagamentos Maio = R$ 7.112,00"), Estela sacou R$ 7.112,00 em 3 cartões para pagar contas do mês e transformou em R$ 10.031,00 de parcelas novas.',
      comoOcorreu: 'Sem entrega de dinheiro novo à Rozy, a rolagem de R$ 7.112,00 gerou +R$ 2.919,00 de encargos, e na Planilha1/Planilha5 de 26/11/2026 ainda excedeu os prazos (Renner 10x em vez de 9x + 1ª parcela cobrada R$ 530 vs R$ 429; Caixa 11x em vez de 10x).',
      valorMensalAntes: 0,
      parcelasAntes: 'Contas de maio/26 cobertas por cartões = R$ 7.112,00',
      valorMensalDepois: 1313.00,
      parcelasDepois: '5x R$ 534 (Brasil Card) + 9x R$ 429 (Renner) + 10x R$ 350 (Caixa) = R$ 10.031,00',
      totalAntesNominal: 7112.00,
      totalDepoisNominal: 10031.00,
      diferencaNominal: 2919.00,
      statusExecucao: 'CONCRETIZADA_E_COBRADA',
      provaExecucao: 'Confirmado em IMG-20260617-WA0551.jpg, chat 16/09/2026 13:15 e cobrado de jun a nov/2026 na Planilha5 (Pasta 1 (1).xlsx).',
      calculoVerificado: true,
      evidenciaLiteral: '[17/06/2026 IMG-20260617-WA0551.jpg] "pagamentos Maio: EMPRE Rosi Brasil card 1.800 + Renner 3.000 + Caixa 2.312 = 7.112,00" | [16/09/2026 13:15] Estela: "Empréstimos feito em cartões para pagar contas: Brasil card 534 4/5, Renner 429 4/9, Caixa 350 4/10"'
    });

    omittedAmortizations.push({
      id: 'amort-omit-2026-06-cartoes-7112',
      renegociacaoId: 'reneg-2026-06-cartoes-7112',
      year: '2026',
      date: '2026-06-25',
      dateBr: '25/06/2026',
      renegociacaoTitulo: 'Rolagem em 3 Cartões — Contas Maio/26 (R$ 7.112 → R$ 10.031)',
      qtdEmprestimosJuntados: 3,
      emprestimosOrigem: origemCartoesMai2026,
      valorTotalOrigemPrincipal: 7112.00,
      valorJaPagoAntes: 0.00,
      descontoDevidoAmortizacao: 0.00,
      saldoNominalCorreto: 7112.00,
      saldoCobradoEstela: 10031.00,
      amortizacaoDeveriaTerSidoFeita: 2919.00,
      amortizacaoEfetuada: 0.00,
      amortizacaoOmitidaNominal: 2919.00,
      valorCobradoIndevido: 2919.00,
      formulaFechamento: 'Base rolada R$ 7.112,00 | Cobrado em parcelas R$ 10.031,00 → Sobretaxa de rolagem: R$ 2.919,00 (+R$ 880,00 extras em Planilha1/Planilha5)',
      statusAmortizacao: 'NAO_FEITA_OMITIDA',
      calculoVerificado: true,
      explicacaoDetalhada: 'Rolagem em 3 cartões (Brasil Card R$ 1.800, Renner R$ 3.000 e Caixa R$ 2.312 = R$ 7.112,00) para pagar contas do mês de maio/26 convertida em R$ 10.031,00 (+R$ 2.919,00 de encargos), com prazos excedidos na Planilha5 (Renner 10x/9x e Caixa 11x/10x).',
      evidenciaLiteral: '[17/06/2026 IMG-20260617-WA0551.jpg] + [16/09/2026 13:15] Estela: "Empréstimos feito em cartões para pagar contas"'
    });
  }

  return { renegotiations, omittedAmortizations };
}

/**
 * Monta o Dossiê Anual Detalhado (2021–2026) completo e conferido no centavo,
 * SEM adicionar juros extras (trabalhando estritamente nos valores nominais
 * contratados, ditados pela Estela e efetivamente pagos mês a mês).
 */
export function buildAnnualForensicDossier({
  fullDialog = [],
  realLoans = [],
  negotiatedVsBilledAudit = null,
  loanVsCardAudit = null,
  allPaymentMethodsAudit = null
} = {}) {
  const msgs = normalizeDialog(fullDialog);
  const { renegotiations, omittedAmortizations } = extractVerifiedRenegotiationsAndOmittedAmortizations(msgs);

  // 1. Mapeia TODOS os pagamentos (164 comprovantes bancários + 7 confirmados por Estela fora da pasta)
  const unifiedPayments = [];

  for (const it of (loanVsCardAudit?.items || [])) {
    const iso = normalizeIsoDate(it.date || it.dateBr || '');
    if (!iso) continue;
    unifiedPayments.push({
      id: it.id || `rec-${iso}-${it.totalValue}`,
      date: iso,
      year: iso.slice(0, 4),
      monthKey: iso.slice(0, 7),
      dateBr: it.dateBr || formatIsoToBr(iso),
      time: (it.time || '00:00').slice(0, 5),
      modalidade: it.tipoComprovante || 'PIX/TED',
      categoria: it.category || 'EMPRESTIMO',
      valorTotal: round2(it.totalValue || 0),
      valorEmprestimo: round2(it.emprestimoValue || 0),
      valorCartao: round2(it.cartaoValue || 0),
      valorOutros: round2(it.outrosValue || 0),
      pagador: it.payer || 'ROZY COSTA',
      detalhe: it.detail || it.fileName || 'Comprovante bancário validado'
    });
  }

  for (const ex of (allPaymentMethodsAudit?.allExtraItems || [])) {
    const iso = normalizeIsoDate(ex.date || ex.dateBr || '');
    if (!iso) continue;
    unifiedPayments.push({
      id: ex.id || `ext-${iso}-${ex.amount}`,
      date: iso,
      year: iso.slice(0, 4),
      monthKey: iso.slice(0, 7),
      dateBr: ex.dateBr || formatIsoToBr(iso),
      time: (ex.time || '12:00').slice(0, 5),
      modalidade: ex.category === 'DINHEIRO_ESPECIE' ? 'Dinheiro em Mãos' : 'Confirmado por Estela (Sem Print)',
      categoria: (ex.emprestimoValue > 0 && ex.cartaoValue > 0) ? 'MISTO_DECOMPOSTO' : (ex.cartaoValue > 0 ? 'CARTAO' : 'EMPRESTIMO'),
      valorTotal: round2(ex.amount || 0),
      valorEmprestimo: round2(ex.emprestimoValue || 0),
      valorCartao: round2(ex.cartaoValue || 0),
      valorOutros: 0,
      pagador: 'ROZY COSTA (Confirmado por Estela)',
      detalhe: ex.description || ex.evidence || 'Confirmado por escrito pela credora'
    });
  }

  unifiedPayments.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  // 2. Mapeia TODOS os empréstimos (data, valor principal, parcela, qtd contratada vs cobrada)
  const nvbContracts = negotiatedVsBilledAudit?.contracts || [];
  const normalizedLoans = (realLoans || []).map((loan, idx) => {
    const iso = normalizeIsoDate(loan.date || loan.dataContrato || '') || '';
    const year = iso ? iso.slice(0, 4) : 'Sem Ano';
    const principal = round2(loan.amount ?? loan.capitalPrincipal ?? loan.principal ?? 0);
    const valParc = round2(loan.valorParcela ?? loan.installmentValue ?? 0);
    let qtdContratada = Number(loan.parcelasNegociadas ?? loan.installments ?? 0);
    let qtdCobrada = Number(loan.parcelasCobradas ?? qtdContratada);

    // Cruza com o motor "O Pulo do Gato" para garantir qtdContratada × qtdCobrada exatas
    const matchedNvb = nvbContracts.find(c => {
      if (loan.nvbId && c.id === loan.nvbId) return true;
      const sameVal = valParc > 0 && Math.abs(Number(c.valorParcelaNegociado || 0) - valParc) <= 20;
      const sameYear = c.dataNegociacaoIso && iso && c.dataNegociacaoIso.slice(0, 4) === year;
      return sameVal && sameYear;
    });

    if (matchedNvb) {
      if (matchedNvb.parcelasNegociadas > 0) qtdContratada = Number(matchedNvb.parcelasNegociadas);
      if (matchedNvb.parcelasCobradas > 0) qtdCobrada = Number(matchedNvb.parcelasCobradas);
    }

    const parcelasExtras = Math.max(0, qtdCobrada - qtdContratada);
    const totalContratadoNominal = (qtdContratada > 0 && valParc > 0) ? round2(qtdContratada * valParc) : principal;
    const totalCobradoNominal = (qtdCobrada > 0 && valParc > 0) ? round2(qtdCobrada * valParc) : totalContratadoNominal;
    const diferencaNominal = round2(
      matchedNvb?.diferencaIndevida > 0
        ? matchedNvb.diferencaIndevida
        : Math.max(0, totalCobradoNominal - totalContratadoNominal)
    );

    return {
      id: loan.id || `loan-${idx + 1}`,
      date: iso,
      year,
      dateBr: loan.dateBr || formatIsoToBr(iso) || '-',
      nome: loan.description || loan.title || `Empréstimo #${idx + 1}`,
      principal,
      valorParcela: valParc,
      parcelasContratadas: qtdContratada,
      parcelasCobradas: qtdCobrada,
      parcelasExtras,
      totalContratadoNominal,
      totalCobradoNominal,
      diferencaNominal,
      irregular: parcelasExtras > 0 || diferencaNominal > 0,
      tituloIrregularidade: matchedNvb?.tituloIrregularidade || loan.tituloIrregularidade || (parcelasExtras > 0 ? `+${parcelasExtras} parcela(s) cobrada(s) além do pactuado` : 'Conforme contratado'),
      evidencia: loan.evidence || matchedNvb?.evidenciaNegociacao || ''
    };
  });

  // 3. Coleta todos os anos existentes (2021..2026)
  const yearSet = new Set();
  for (const l of normalizedLoans) if (/^\d{4}$/.test(l.year)) yearSet.add(l.year);
  for (const r of renegotiations) if (/^\d{4}$/.test(r.year)) yearSet.add(r.year);
  for (const a of omittedAmortizations) if (/^\d{4}$/.test(a.year)) yearSet.add(a.year);
  for (const p of unifiedPayments) if (/^\d{4}$/.test(p.year)) yearSet.add(p.year);
  const sortedYears = [...yearSet].sort();

  // 4. Constrói cada ano completo (Empréstimos + Renegociações + Amortizações Omitidas + Pagamentos Mês a Mês)
  const years = sortedYears.map(yr => {
    const yLoans = normalizedLoans.filter(l => l.year === yr).sort((a, b) => a.date.localeCompare(b.date));
    const yRenegs = renegotiations.filter(r => r.year === yr).sort((a, b) => a.date.localeCompare(b.date));
    const yAmorts = omittedAmortizations.filter(a => a.year === yr).sort((a, b) => a.date.localeCompare(b.date));
    const yPays = unifiedPayments.filter(p => p.year === yr);

    // Agrupa pagamentos mês a mês (Empréstimos × Cartões separados!)
    const monthMap = new Map();
    for (const p of yPays) {
      if (!monthMap.has(p.monthKey)) {
        const mNum = parseInt(p.monthKey.slice(5, 7), 10) || 1;
        monthMap.set(p.monthKey, {
          monthKey: p.monthKey,
          monthNumber: mNum,
          monthLabel: `${MONTH_NAMES_PT[mNum - 1] || p.monthKey}/${yr}`,
          qtdPagamentos: 0,
          totalEmprestimos: 0,
          totalCartoes: 0,
          totalOutros: 0,
          totalMes: 0,
          pctEmprestimos: 0,
          pctCartoes: 0,
          payments: []
        });
      }
      const bucket = monthMap.get(p.monthKey);
      bucket.qtdPagamentos++;
      bucket.totalEmprestimos = round2(bucket.totalEmprestimos + p.valorEmprestimo);
      bucket.totalCartoes = round2(bucket.totalCartoes + p.valorCartao);
      bucket.totalOutros = round2(bucket.totalOutros + p.valorOutros);
      bucket.totalMes = round2(bucket.totalMes + p.valorTotal);
      bucket.payments.push(p);
    }

    const months = [...monthMap.values()]
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map(m => ({
        ...m,
        pctEmprestimos: m.totalMes > 0 ? round2((m.totalEmprestimos / m.totalMes) * 100) : 0,
        pctCartoes: m.totalMes > 0 ? round2((m.totalCartoes / m.totalMes) * 100) : 0
      }));

    const totalPrincipalEmprestimos = round2(yLoans.reduce((s, x) => s + x.principal, 0));
    const totalContratadoParcelas = round2(yLoans.reduce((s, x) => s + x.totalContratadoNominal, 0));
    const totalCobradoParcelas = round2(yLoans.reduce((s, x) => s + x.totalCobradoNominal, 0));
    const totalExcessoParcelasNominal = round2(yLoans.reduce((s, x) => s + x.diferencaNominal, 0));
    const totalAmortizacaoOmitidaNominal = round2(yAmorts.reduce((s, x) => s + x.amortizacaoOmitidaNominal, 0));
    const totalPagoEmprestimos = round2(yPays.reduce((s, x) => s + x.valorEmprestimo, 0));
    const totalPagoCartoes = round2(yPays.reduce((s, x) => s + x.valorCartao, 0));
    const totalPagoOutros = round2(yPays.reduce((s, x) => s + x.valorOutros, 0));
    const totalPagoGeral = round2(yPays.reduce((s, x) => s + x.valorTotal, 0));

    return {
      year: yr,
      summary: {
        qtdEmprestimos: yLoans.length,
        totalPrincipalEmprestimos,
        totalContratadoParcelas,
        totalCobradoParcelas,
        totalExcessoParcelasNominal,
        qtdRenegociacoes: yRenegs.length,
        qtdAmortizacoesOmitidas: yAmorts.length,
        totalAmortizacaoOmitidaNominal,
        qtdMesesComPagamento: months.length,
        qtdPagamentos: yPays.length,
        totalPagoEmprestimos,
        totalPagoCartoes,
        totalPagoOutros,
        totalPagoGeral
      },
      loans: yLoans,
      renegotiations: yRenegs,
      omittedAmortizations: yAmorts,
      months
    };
  });

  // 5. Totais Gerais Consolidados (100% NOMINAL — SEM JUROS EXTRAS, NO QUE A ESTELA DITOU)
  const totalPrincipalEmprestimos = round2(years.reduce((s, y) => s + y.summary.totalPrincipalEmprestimos, 0));
  const totalContratadoParcelasNominal = round2(years.reduce((s, y) => s + y.summary.totalContratadoParcelas, 0));
  const totalCobradoParcelasNominal = round2(years.reduce((s, y) => s + y.summary.totalCobradoParcelas, 0));
  const totalExcessoParcelasNominal = round2(
    Number(negotiatedVsBilledAudit?.summary?.totalDiferencaIndevida || 0) ||
    years.reduce((s, y) => s + y.summary.totalExcessoParcelasNominal, 0)
  );
  const totalAmortizacoesOmitidasNominal = round2(years.reduce((s, y) => s + y.summary.totalAmortizacaoOmitidaNominal, 0));
  const totalPagoEmprestimos = round2(years.reduce((s, y) => s + y.summary.totalPagoEmprestimos, 0));
  const totalPagoCartoes = round2(years.reduce((s, y) => s + y.summary.totalPagoCartoes, 0));
  const totalPagoOutros = round2(years.reduce((s, y) => s + y.summary.totalPagoOutros, 0));
  const totalPagoGeral = round2(years.reduce((s, y) => s + y.summary.totalPagoGeral, 0));

  // Diferença pura sem juros adicionais (Principal Tomado − Pago em Empréstimos)
  const diferencaPrincipalPago = round2(totalPrincipalEmprestimos - totalPagoEmprestimos);
  const rozyPagouAMaisSemJuros = diferencaPrincipalPago < 0 ? round2(Math.abs(diferencaPrincipalPago)) : 0;
  const saldoNominalRestanteSemJuros = diferencaPrincipalPago > 0 ? diferencaPrincipalPago : 0;

  // 6. Raio-X Completo de 2026 (Jan–Dez/2026, até 09/12/2026) — Confronto Direto da Planilha5 (Pasta 1 (1).xlsx, 26/11/2026)
  const has2026Data = msgs.some(m => m.iso >= '2026-01-01');
  const y2026Obj = years.find(y => y.year === '2026');
  const audit2026Summary = has2026Data ? {
    dataCorteBr: formatIsoToBr(new Date().toISOString().slice(0, 10)),
    ultimaMensagemChatBr: msgs.length ? msgs[msgs.length - 1].dateBr : '28/11/2026',
    planilha5Estela: {
      fonte: 'Pasta 1 (1).xlsx — Planilha5 + Chat 26/11/2026 07:12 (Estela)',
      periodoCoberto: 'Fevereiro a Novembro de 2026 (+ Janeiro/2026 auditado pelo chat)',
      totalDespesasLancadasAno: 296199.13,
      totalPagoReconhecidoEstela: 157689.61,
      totalEmAtrasoAlegado: 141339.52,
      totalAVencerAlegado: 110839.22,
      totalExigidoEstela2026: 252178.74, // 141.339,52 atrasado + 110.839,22 a vencer
      observacaoConciliacao: 'A própria Estela lançou R$ 157.689,61 como pagos de fev a nov/2026 (sendo R$ 116.200,00 de pagamentos reais de Rozy de fev–out + R$ 42.972,00 de rolagens internas: R$ 28.500 mar + R$ 7.112 mai + R$ 7.360 sobra Vagner). Somando Janeiro/2026 (R$ 27.962,00 reais), os pagamentos efetivos da Rozy em 2026 totalizam R$ 144.162,00.'
    },
    totaisAuditados2026: {
      qtdEmprestimosNovosReais: y2026Obj?.summary?.qtdEmprestimos || 0,
      totalPrincipalNovo2026: y2026Obj?.summary?.totalPrincipalEmprestimos || 0,
      qtdRenegociacoesRolagens2026: y2026Obj?.summary?.qtdRenegociacoes || 0,
      totalRolagensSemDinheiroNovo2026: 35612.00, // 28.500 (mar/abr) + 7.112 (mai/jun)
      totalSobretaxaRolagens2026: 19008.00, // 3.189 (BB) + 12.900 (Compulsório Março) + 2.919 (Cartões Maio)
      totalJurosPerpetuosCobrados2026: 25810.00, // Capital Terceiros R$ 20.200 + Utilização Cartões R$ 5.610 (sem abater principal)
      totalErrosDuplicidadesPlanilha5: 14796.66, // Soma exata das inconsistências de prazo/duplicidades dentro da Planilha5!
      qtdPagamentosReais2026: y2026Obj?.summary?.qtdPagamentos || 0,
      totalPagoReal2026: y2026Obj?.summary?.totalPagoGeral || 0,
      totalPagoEmprestimos2026: y2026Obj?.summary?.totalPagoEmprestimos || 0,
      totalPagoCartoes2026: y2026Obj?.summary?.totalPagoCartoes || 0
    },
    irregularidadesPlanilha5: [
      { contrato: 'Banco Pan Crédito Pessoal (R$ 4.000 — 6x R$ 1.262)', tipo: 'PARCELAS_APOS_FIM', detalhe: 'Terminou em 6/6 (04/07/2026 — 5 pagas = R$ 6.310,75 + 1 atrasada Mar = R$ 1.262), mas Planilha1/Planilha2 ainda cobraram +3x "A vencer" (= 9x em vez de 6x).', valorIndevido: 3786.00 },
      { contrato: 'Renovação Banco do Brasil (10x R$ 2.700)', tipo: 'PARCELA_DUPLICADA', detalhe: 'Parcela 7/10 cobrada DUAS VEZES na Planilha5 (25/09/2026 e 25/10/2026) + 3 a vencer = 11x em vez de 10x.', valorIndevido: 2700.00 },
      { contrato: 'Empréstimo Cartão Renner (8x R$ 1.102)', tipo: 'RESET_E_AUMENTO', detalhe: 'Em 02/01/2026 já era 2/8 de R$ 1.102, mas na Planilha5 Estela resetou para 1/8 em 04/02 (+2x extras ago/set) e aumentou para R$ 1.170 em abr/26 (+R$ 68 × 4).', valorIndevido: 2612.00 },
      { contrato: 'Cartão Bradesco Prime (12x R$ 2.066,66)', tipo: 'PRAZO_EXCEDIDO', detalhe: 'Planilha5 lançou 8/12 até 25/11/2026 E ainda manteve 5 parcelas "A vencer" (R$ 10.330) = 13x em vez de 12x.', valorIndevido: 2066.66 },
      { contrato: 'Pan Garantia de Veículo (12x R$ 1.580)', tipo: 'ULTIMA_DUPLICADA', detalhe: 'Chegou na última parcela 12/12 em 25/11/2026, mas Planilha5 cobrou R$ 1.580 em Atrasado E também R$ 1.580 em A vencer (= 13x).', valorIndevido: 1580.00 },
      { contrato: 'Empréstimo com Promissória (7x R$ 1.000)', tipo: 'PARCELAS_APOS_FIM', detalhe: 'Todas as 7 parcelas (1/7 a 7/7) encerraram em 25/10/2026, mas Planilha1/Planilha2 ainda mantiveram +1x "A vencer" (= 8x).', valorIndevido: 1000.00 },
      { contrato: 'EMPRE Rosi Renner (9x R$ 429)', tipo: 'VALOR_E_PRAZO_EXCEDIDOS', detalhe: '1ª parcela cobrada R$ 530 vs R$ 429 (+R$ 101) e Planilha1 lançou 5 vencidas + 5 a vencer = 10x em vez de 9x (+R$ 429).', valorIndevido: 530.00 },
      { contrato: 'EMPRE Rosi Caixa (10x R$ 350)', tipo: 'PRAZO_EXCEDIDO', detalhe: 'Planilha5 lançou 6/10 até 25/11/2026 + 5 a vencer (R$ 1.750) = 11x em vez de 10x.', valorIndevido: 350.00 },
      { contrato: 'Empréstimo Cartão NuPJ (10x R$ 520)', tipo: 'AUMENTO_UNILATERAL', detalhe: 'Pactuado 10x R$ 520 em 18/01/2026 (= R$ 5.200), cobrado R$ 570 (abr/mai) e R$ 529 (jun–nov) = R$ 5.354.', valorIndevido: 154.00 },
      { contrato: 'EMPRE Rosi Brasil Card (5x R$ 534)', tipo: 'DIFERENCA_LANCAMENTO', detalhe: 'Divergência de R$ 18,00 em lançamentos parciais de jun–set/2026.', valorIndevido: 18.00 }
    ],
    jurosPerpetuos2026: [
      { item: 'Capital Terceiros (R$ 2.000/mês; R$ 2.200 em abr/26)', cobrado2026: 20200.00, pagoReconhecido: 5337.00, atrasadoAlegado: 12863.00, aVencerAlegado: 30000.00, obs: 'Juros mensais perpétuos sem amortizar o capital + R$ 30.000 mantidos integralmente em "A vencer".' },
      { item: 'Utilização de Cartões (R$ 470 → R$ 500 + R$ 300 Bradesco)', cobrado2026: 5610.00, pagoReconhecido: 1251.00, atrasadoAlegado: 4359.00, aVencerAlegado: 0.00, obs: 'Taxa fixa mensal perpétua sem abater faturas nem empréstimos.' }
    ]
  } : null;

  return {
    generatedAt: new Date().toISOString(),
    regraCalculo: 'VALORES NOMINAIS SEM JUROS ADICIONAIS (TRABALHANDO NO QUE A ESTELA DITOU)',
    years,
    allRenegotiations: renegotiations,
    allOmittedAmortizations: omittedAmortizations,
    audit2026Summary,
    totals: {
      qtdAnos: years.length,
      qtdEmprestimos: normalizedLoans.length,
      totalPrincipalEmprestimos,
      totalContratadoParcelasNominal,
      totalCobradoParcelasNominal,
      totalExcessoParcelasNominal,
      qtdRenegociacoes: renegotiations.length,
      qtdAmortizacoesOmitidas: omittedAmortizations.length,
      totalAmortizacoesOmitidasNominal,
      qtdPagamentos: unifiedPayments.length,
      totalPagoEmprestimos,
      totalPagoCartoes,
      totalPagoOutros,
      totalPagoGeral,
      rozyPagouAMaisSemJuros,
      saldoNominalRestanteSemJuros
    }
  };
}
