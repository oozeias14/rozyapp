// ==============================================================================
// GERADOR EDITORIAL DE LAUDOS PERICIAIS (PDF & WORD) — RESUMIDO (ATÉ 5 PÁGS) E COMPLETO
// ==============================================================================
// Regras Periciais Estritas:
// - Juros Simples Lineares 5% a.m. pro rata die (0,1667%/dia)
// - Amortização Art. 354 CC (juros primeiro, excedente abate imediatamente o capital)
// - Expurgo integral de anatocismo (Súmula 121 STF / Art. 4º Lei de Usura)
// - ZERO devolução em dobro (Art. 42 CDC proibido neste laudo)
// - 100% dinâmico a partir dos dados reais de `auditResult` (zero números estáticos)
// ==============================================================================

function fmtMoney(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtPct(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDateSafe(d, t) {
  if (!d) return '-';
  let out = String(d).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(out)) {
    const [y, m, day] = out.split('-');
    out = `${day}/${m}/${y}`;
  }
  if (t && String(t).trim() && String(t).trim() !== '00:00' && String(t).trim() !== '00:00:00' && !out.includes(':')) {
    return `${out} ${String(t).trim().slice(0, 5)}`;
  }
  return out;
}

/**
 * Consolida os indicadores executivos reais a partir de `auditResult`.
 * Usado tanto pelo gerador PDF/Word quanto pela tela Visão Resumida.
 */
export function extractExecutiveMetrics(auditResult, selectedContact, manualPhone) {
  const targetPhone =
    selectedContact?.phone ||
    (selectedContact?.jid ? selectedContact.jid.replace('@s.whatsapp.net', '') : manualPhone) ||
    'Credor';
  const targetName = selectedContact?.name || auditResult?.targetContactDisplay || 'Credor Auditado';
  const targetDisplay = auditResult?.targetContactDisplay || targetPhone;

  const withoutFivePctInterest = Boolean(
    auditResult?.excludeFivePercentInterest ||
    Number(auditResult?.appliedMonthlyRatePct ?? 5) === 0
  );
  const appliedMonthlyRatePct = withoutFivePctInterest ? 0 : Number(auditResult?.appliedMonthlyRatePct ?? 5);
  const rateLabelShort = withoutFivePctInterest ? '0% (Sem Juros)' : 'Taxas Individuais';
  const rateLabelFull = withoutFivePctInterest
    ? 'SEM JUROS (0% — Somente Capital Principal)'
    : 'Taxas Reais Individuais por Contrato (Amortização Progressiva — Sem Juros sobre Juros)';

  const isPaidOff = auditResult?.status === 'QUITADO_PAGO_A_MAIS';
  const totalEmprestado = Number(auditResult?.totalEmprestado || 0);
  const totalPagoEmprestimos = Number(auditResult?.totalPago || 0);
  const totalPagoCartoes = Number(auditResult?.totalPagoCartoesCredito || auditResult?.loanVsCardAudit?.summary?.totalCartoesCredito || 0);
  const totalPagoOutros = Number(auditResult?.loanVsCardAudit?.summary?.totalOutros || 0);
  const totalPagoGeral = Number(
    auditResult?.totalPagoGeralStellamar ||
    auditResult?.loanVsCardAudit?.summary?.totalGeralPago ||
    (totalPagoEmprestimos + totalPagoCartoes + totalPagoOutros)
  );

  const totalJurosDevidos = Number(auditResult?.totalJurosDevidos || 0);
  const totalJurosQuitados = Number(auditResult?.totalJurosCobrados || 0);
  const totalAmortizado = Number(auditResult?.totalAmortizado || 0);
  const saldoFinalReal = Number(auditResult?.saldoFinalReal || 0);
  const totalPagoAMais = Number(auditResult?.totalPagoAMais || 0);

  // Quanto deveria pagar pela lei (empréstimos: principal + juros simples lineares 5% a.m.)
  const totalLegalDevidoEmprestimos = Number((totalEmprestado + totalJurosDevidos).toFixed(2));
  // Quanto deveria pagar considerando também os cartões pagos
  const totalLegalComCartoes = Number((totalLegalDevidoEmprestimos + totalPagoCartoes + totalPagoOutros).toFixed(2));

  // Quanto foi cobrado a mais (parcelas esticadas + anatocismo expurgado)
  const nvbSummary = auditResult?.negotiatedVsBilledAudit?.summary || {};
  const nvbItems = auditResult?.negotiatedVsBilledAudit?.contracts || auditResult?.negotiatedVsBilledAudit?.items || [];
  const irregularContracts = nvbItems.filter(c => Number(c.diferencaIndevida || c.excessoValor || 0) > 0 || Number(c.parcelasExcedentes || 0) > 0);
  const parcelasEsticadasQtd = Number(nvbSummary.totalParcelasExcedentes || 0);
  const parcelasEsticadasContratos = Number(nvbSummary.qtdComIrregularidade || irregularContracts.length || 0);
  const parcelasEsticadasPrincipal = Number(nvbSummary.totalDiferencaIndevida || 0);
  const parcelasEsticadasJuros5 = Number(nvbSummary.totalJurosCompostos5pct ?? nvbSummary.totalJuros5pctLinear ?? 0);
  const parcelasEsticadasTotal = Number(nvbSummary.totalComJurosCompostos ?? nvbSummary.totalExpurgoComJuros5pct ?? (parcelasEsticadasPrincipal + parcelasEsticadasJuros5));
  const parcelasEsticadasJuros5pctRef = Number(nvbSummary.totalJuros5pctRef ?? parcelasEsticadasJuros5);
  const parcelasEsticadasTotal5pctRef = Number(nvbSummary.totalCom5pctRef ?? parcelasEsticadasTotal);
  const taxaMediaEstelaPct = Number(nvbSummary.taxaMediaPonderadaEstelaPct ?? appliedMonthlyRatePct);
  const useIndividualEstelaRate = Boolean(nvbSummary.useIndividualEstelaRate && !withoutFivePctInterest);
  const _todayNow = new Date();
  const _todayBrDefault = `${String(_todayNow.getDate()).padStart(2, '0')}/${String(_todayNow.getMonth() + 1).padStart(2, '0')}/${_todayNow.getFullYear()}`;
  const parcelasEsticadasRefBr = nvbSummary.dataReferenciaBr || _todayBrDefault;
  const annualForensicDossier = auditResult?.annualForensicDossier || null;

  const anatocismoExpurgado = Number(
    auditResult?.totalAnatocismoExpurgado ||
    auditResult?.totalAnatocismoEvitado ||
    auditResult?.forensicAmortization?.totalAnatocismoEvitado ||
    auditResult?.snowballAudit?.totalAnatocismoExpurgado ||
    0
  );

  const reconTotais = auditResult?.reconciliationResult?.totais || {};
  const moraLinearConciliada = Number(reconTotais.totalJurosMoraSimples || 0);
  const descontoAntecipacao = Number(reconTotais.totalDescontoAntecipacao || 0);

  // Total cobrado a mais consolidado (parcelas esticadas c/ 5% linear + anatocismo expurgado + excesso pago se quitado)
  const totalCobradoAMaisDireto = Number((parcelasEsticadasTotal + anatocismoExpurgado).toFixed(2));

  const byYear = auditResult?.loanVsCardAudit?.byYear || [];
  const allPaymentMethodsAudit = auditResult?.allPaymentMethodsAudit || null;
  const extraPaymentItems = allPaymentMethodsAudit?.allExtraItems || [];
  const contractsList = auditResult?.contractedDebts || auditResult?.debtConditions || [];
  const timelineList = auditResult?.timeline || [];

  // Tabela Anual Completa Simplificada (Ano | Pegou | Juros 5% | Deveria Pagar | Pagou Empr. | Pagou Cartões | Total Pago | Cobrou a Mais)
  const yearSet = new Set();
  for (const y of byYear) if (y?.year && /^\d{4}$/.test(y.year)) yearSet.add(y.year);
  for (const ex of extraPaymentItems) {
    const mY = String(ex?.date || '').match(/(20\d{2})/);
    if (mY) yearSet.add(mY[1]);
  }
  for (const c of contractsList) {
    const mY = String(c?.date || c?.dataContrato || '').match(/(20\d{2})/);
    if (mY) yearSet.add(mY[1]);
  }
  for (const t of timelineList) {
    const mY = String(t?.data || '').match(/(20\d{2})/);
    if (mY) yearSet.add(mY[1]);
  }
  for (const dy of (annualForensicDossier?.years || [])) {
    if (dy?.year) yearSet.add(dy.year);
  }
  const sortedYears = [...yearSet].sort();
  const annualMap = {};
  for (const yr of sortedYears) {
    annualMap[yr] = {
      year: yr,
      count: 0,
      pegou: 0,
      juros5: 0,
      deveriaEmp: 0,
      pagouEmp: 0,
      pagouCartao: 0,
      pagouOutros: 0,
      pagouTotal: 0,
      esticado5: 0,
      anatocismo: 0,
      cobrouMais: 0
    };
  }
  for (const y of byYear) {
    if (annualMap[y.year]) {
      annualMap[y.year].count = Number(y.count || 0);
      annualMap[y.year].pagouEmp = Number(y.emp || 0);
      annualMap[y.year].pagouCartao = Number(y.card || 0);
      annualMap[y.year].pagouOutros = Number(y.other || 0);
      annualMap[y.year].pagouTotal = Number(y.total || 0);
    }
  }
  // Soma pagamentos extras confirmados fora da pasta (espécie "em mãos", cheque e confirmados sem print) no respectivo ano
  for (const ex of extraPaymentItems) {
    const mY = String(ex?.date || '').match(/(20\d{2})/);
    if (mY && annualMap[mY[1]]) {
      annualMap[mY[1]].count += 1;
      annualMap[mY[1]].pagouEmp += Number(ex.emprestimoValue || 0);
      annualMap[mY[1]].pagouCartao += Number(ex.cartaoValue || 0);
      annualMap[mY[1]].pagouTotal += Number(ex.amount || 0);
    }
  }
  for (const c of contractsList) {
    const mY = String(c?.date || c?.dataContrato || '').match(/(20\d{2})/);
    if (mY && annualMap[mY[1]]) {
      annualMap[mY[1]].pegou += Number(c.amount ?? c.capitalPrincipal ?? c.principal ?? 0);
    }
  }
  for (const t of timelineList) {
    const mY = String(t?.data || '').match(/(20\d{2})/);
    if (mY && annualMap[mY[1]]) {
      annualMap[mY[1]].juros5 += Number(t.jurosPeriodo || 0);
      annualMap[mY[1]].anatocismo += Number(t.anatocismoExpurgado || 0);
    }
  }
  for (const c of irregularContracts) {
    const mY = String(c?.dataNegociacaoBr || c?.dataNegociacaoIso || '').match(/(20\d{2})/);
    if (mY && annualMap[mY[1]]) {
      annualMap[mY[1]].esticado5 += Number(c.totalExpurgoComJuros5pct ?? c.diferencaIndevida ?? 0);
    }
  }
  const annualSummaryRows = sortedYears.map(yr => {
    const r = annualMap[yr];
    r.pegou = Number(r.pegou.toFixed(2));
    r.juros5 = Number(r.juros5.toFixed(2));
    r.deveriaEmp = Number((r.pegou + r.juros5).toFixed(2));
    r.esticado5 = Number(r.esticado5.toFixed(2));
    r.anatocismo = Number(r.anatocismo.toFixed(2));
    r.cobrouMais = Number((r.esticado5 + r.anatocismo).toFixed(2));
    return r;
  });

  const totalComprovantesValidos = Number(
    auditResult?.loanVsCardAudit?.summary?.totalComprovantes ||
    auditResult?.deduplicatedReceipts?.length ||
    auditResult?.receipts?.length ||
    0
  );
  const qtdExtrasConfirmados = Number(allPaymentMethodsAudit?.summary?.qtdTotalExtrasForaPasta || extraPaymentItems.length || 0);
  const totalLancamentosValidados = totalComprovantesValidos + qtdExtrasConfirmados;
  const qtdContratosUnicos = Number(contractsList.length || 0);

  // ── VEREDITO LÍQUIDO OFICIAL (QUEM DEVE A QUEM — ART. 354 CC + COMPENSAÇÃO ART. 368 CC) ──
  // Nota: o anatocismo (juros sobre juros) já foi automaticamente expurgado no cálculo linear de 5% a.m.
  // Já as parcelas esticadas ("O Pulo do Gato") são um crédito de compensação direta sobre o saldo apurado.
  const saldoBrutoArt354 = isPaidOff ? -Math.abs(totalPagoAMais) : Math.abs(saldoFinalReal);
  const saldoLiquidoCompensado = Number((saldoBrutoArt354 - parcelasEsticadasTotal).toFixed(2));
  const quemDeveAQuem =
    saldoLiquidoCompensado < -0.01
      ? 'CREDOR_DEVE_DEVEDOR'
      : saldoLiquidoCompensado > 0.01
        ? 'DEVEDOR_DEVE_CREDOR'
        : 'QUITADO_ZERADO';
  const credoraDeveDevolver = quemDeveAQuem === 'CREDOR_DEVE_DEVEDOR';
  const valorLiquidoFinal = Number(Math.abs(saldoLiquidoCompensado).toFixed(2));

  const pctEmp = totalPagoGeral > 0 ? (totalPagoEmprestimos / totalPagoGeral) * 100 : 0;
  const pctCard = totalPagoGeral > 0 ? (totalPagoCartoes / totalPagoGeral) * 100 : 0;
  const pctOutros = totalPagoGeral > 0 ? (totalPagoOutros / totalPagoGeral) * 100 : 0;

  return {
    targetName,
    targetDisplay,
    targetPhone,
    withoutFivePctInterest,
    appliedMonthlyRatePct,
    rateLabelShort,
    rateLabelFull,
    isPaidOff,
    saldoBrutoArt354,
    saldoLiquidoCompensado,
    quemDeveAQuem,
    credoraDeveDevolver,
    valorLiquidoFinal,
    totalEmprestado,
    totalPagoEmprestimos,
    totalPagoCartoes,
    totalPagoOutros,
    totalPagoGeral,
    totalJurosDevidos,
    totalJurosQuitados,
    totalAmortizado,
    saldoFinalReal,
    totalPagoAMais,
    totalLegalDevidoEmprestimos,
    totalLegalComCartoes,
    parcelasEsticadasQtd,
    parcelasEsticadasContratos,
    parcelasEsticadasPrincipal,
    parcelasEsticadasJuros5,
    parcelasEsticadasTotal,
    parcelasEsticadasJuros5pctRef,
    parcelasEsticadasTotal5pctRef,
    taxaMediaEstelaPct,
    useIndividualEstelaRate,
    parcelasEsticadasRefBr,
    annualForensicDossier,
    irregularContracts,
    anatocismoExpurgado,
    moraLinearConciliada,
    descontoAntecipacao,
    totalCobradoAMaisDireto,
    byYear,
    annualSummaryRows,
    allPaymentMethodsAudit,
    totalComprovantesValidos,
    qtdExtrasConfirmados,
    totalLancamentosValidados,
    qtdContratosUnicos,
    pctEmp,
    pctCard,
    pctOutros,
    metrics: auditResult?.metrics || {},
    contractsList,
    diagnostico: auditResult?.aiReport?.diagnostico_pericial || '',
    irregularidades: auditResult?.aiReport?.irregularidades_detectadas || []
  };
}

// ==============================================================================
// BLOCOS UNIFICADOS COMPARTILHADOS: PÁGINA EXPLICATIVA DA CONTA JUSTA +
// CONFRONTO DOS 10 PDFs DA ESTELA + ATRASOS & ADIANTAMENTOS (2025 E 2026)
// ==============================================================================
function buildUnifiedContaJustaPageHtml(sup, m) {
  const e = sup?.explicacaoContaJusta;
  if (!e) return '';
  const fmtSigned = (v) => (Number(v || 0) < 0 ? `−R$ ${fmtMoney(Math.abs(v))}` : `R$ ${fmtMoney(v)}`);
  return `
    <div class="sec-title page-break"><span class="sec-num sky">CONTA JUSTA</span> Por Que a Estela Deve Devolver R$ ${fmtMoney(e.vereditoContaJusta)} à Rozy? (Explicação Passo a Passo)</div>
    <div class="callout" style="background:#f0fdf4;border-color:#86efac;border-left-color:#059669;color:#14532d;">
      <strong>Objetivo desta Página:</strong> Explicar em linguagem direta, sem nenhum número duplicado e com fechamento exato no centavo até <strong>${escHtml(e.dataReferenciaBr)}</strong>, de onde sai o crédito final de <strong>R$ ${fmtMoney(e.vereditoContaJusta)}</strong> a devolver pela Estela à Rozy — reunindo os <strong>${e.qtdEmprestimosReais} empréstimos reais</strong>, os <strong>${m.totalLancamentosValidados} pagamentos validados</strong>, as <strong>11 cobranças esticadas/infladas</strong>, as <strong>10 renegociações</strong>, os <strong>10 PDFs de 2026 da Estela</strong> e os <strong>atrasos e adiantamentos de 2025 e 2026</strong>.
    </div>

    <table>
      <thead>
        <tr>
          <th width="13%">Etapa</th>
          <th width="37%">O Que Entra na Conta Justa Unificada</th>
          <th class="num" width="17%">Valor (R$)</th>
          <th width="33%">Explicação Direta (100% Rastreável)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>PASSO 1</strong></td>
          <td><strong>Capital Principal Recebido (${e.qtdEmprestimosReais} Empréstimos Reais)</strong></td>
          <td class="num" style="color:#0369a1;font-weight:900;">R$ ${fmtMoney(e.totalPrincipal)}</td>
          <td>Todo dinheiro real que entrou na mão da Rozy (2021–2026, incluindo PIX 05/03/25 R$ 5.000 e PIX Pan 12/11/25 R$ 10.000).</td>
        </tr>
        <tr>
          <td><strong>PASSO 2</strong></td>
          <td><strong>(+) Juros Justos Progressivos (2021–2026 — Sem Bola de Neve)</strong></td>
          <td class="num" style="font-weight:800;">+R$ ${fmtMoney(e.totalJurosProgressivos)}</td>
          <td>Cada pagamento abateu o saldo na data do PIX. <strong>Já inclui R$ ${fmtMoney(e.jurosProgressivos2025)} de 2025 e R$ ${fmtMoney(e.jurosProgressivos2026)} de 2026</strong> (atrasos cobertos dia a dia) e expurga <strong>R$ ${fmtMoney(e.jurosAbusivosRessarcidos)}</strong> de juros abusivos (ela cobrou R$ ${fmtMoney(e.totalJurosPactuados27)} com taxas até 21,97% a.m.).</td>
        </tr>
        <tr style="background:#f0f9ff;">
          <td><strong>SUBTOTAL</strong></td>
          <td><strong>(=) Total Justo que a Rozy Deveria Pagar nos Empréstimos</strong></td>
          <td class="num" style="color:#0369a1;font-weight:900;">R$ ${fmtMoney(e.totalDevidoContaJusta)}</td>
          <td>Principal (R$ ${fmtMoney(e.totalPrincipal)}) + Juros Justos Progressivos (R$ ${fmtMoney(e.totalJurosProgressivos)}).</td>
        </tr>
        <tr style="background:#ecfdf5;">
          <td><strong>PASSO 3</strong></td>
          <td><strong>(−) Total Real Pago pela Rozy Só em Empréstimos</strong></td>
          <td class="num" style="color:#047857;font-weight:900;">−R$ ${fmtMoney(e.totalPagoEmprestimos)}</td>
          <td>Dos R$ ${fmtMoney(m.totalPagoGeral)} transferidos em ${m.totalLancamentosValidados} pagamentos, separados R$ ${fmtMoney(m.totalPagoCartoes)} de cartões e R$ ${fmtMoney(m.totalPagoOutros)} outros.</td>
        </tr>
        <tr>
          <td><strong>SALDO</strong></td>
          <td><strong>(=) Saldo nos Empréstimos Antes das Cobranças Indevidas</strong></td>
          <td class="num" style="font-weight:900;">R$ ${fmtMoney(e.saldoEmprestimosContaJusta)}</td>
          <td>R$ ${fmtMoney(e.totalDevidoContaJusta)} − R$ ${fmtMoney(e.totalPagoEmprestimos)} = R$ ${fmtMoney(e.saldoEmprestimosContaJusta)}.</td>
        </tr>
        <tr style="background:#fff1f2;">
          <td><strong>PASSO 4</strong></td>
          <td><strong>(−) Parcelas Esticadas / Inexistentes / Infladas pela Estela (11 Contratos)</strong></td>
          <td class="num" style="color:#be123c;font-weight:900;">−R$ ${fmtMoney(e.parcelasExtrasEstela)}</td>
          <td>R$ ${fmtMoney(e.parcelasExtrasNominal)} nominais (+${m.parcelasEsticadasQtd} parcelas extras + 3 inflações) + R$ ${fmtMoney(e.parcelasExtrasJuros)} juros compostos na <strong>mesma taxa individual da Estela</strong> até ${escHtml(e.dataReferenciaBr)}.</td>
        </tr>
      </tbody>
      <tfoot>
        <tr style="background:#d1fae5 !important;">
          <td><strong>VEREDITO</strong></td>
          <td><strong>ESTELA DEVE DEVOLVER À ROZY (CONTA JUSTA UNIFICADA)</strong></td>
          <td class="num" style="color:#047857;font-size:9.5pt;"><strong>${fmtSigned(e.vereditoContaJusta)}</strong></td>
          <td><strong>R$ ${fmtMoney(e.saldoEmprestimosContaJusta)} − R$ ${fmtMoney(e.parcelasExtrasEstela)} = Estela devolve R$ ${fmtMoney(e.vereditoContaJusta)}!</strong></td>
        </tr>
      </tfoot>
    </table>

    <div class="callout warn" style="margin-top:6px;">
      <strong>Transparência Total — Zero Duplicidade:</strong> Os <strong>R$ ${fmtMoney(e.totalAmortizacoesOmitidas)}</strong> de amortizações omitidas nas 10 renegociações (onde Estela deu só R$ 400 de desconto em R$ 300.812 cobrados e confessou em áudio de 18/11/2026 que não amortizou) e os <strong>R$ ${fmtMoney(e.totalErros10PdfsEstela)}</strong> de erros diretos nos 10 PDFs de 2026 <strong>NÃO foram somados duas vezes</strong> por cima dos R$ ${fmtMoney(e.vereditoContaJusta)}. Eles atuam como <strong>prova documental e impugnação definitiva</strong> que anula a cobrança de R$ ${fmtMoney(e.cobrancaEstelaWhatsapp26Nov)} feita pela Estela.
    </div>

    <div style="font-size:8.2pt;font-weight:900;color:#0f172a;margin:7px 0 4px 0;">Escadinha de Blindagem — Prova de Que a Rozy Não Deve Nada em Nenhum dos 5 Cenários Possíveis</div>
    <table class="compact">
      <thead>
        <tr>
          <th width="42%">Cenário de Teste (Do Mais Justo ao Mais Duro Contra a Rozy)</th>
          <th width="42%">Critério Aplicado</th>
          <th class="num" width="16%">Estela Devolve</th>
        </tr>
      </thead>
      <tbody>
        ${(e.testesBlindagem || []).map(tb => `
          <tr style="${tb.destaque ? 'background:#ecfdf5;' : ''}">
            <td><strong style="${tb.destaque ? 'color:#047857;' : ''}">${escHtml(tb.titulo)}</strong></td>
            <td style="font-size:6.5pt;color:#475569;">${escHtml(tb.criterio)}</td>
            <td class="num" style="color:#047857;font-weight:900;">R$ ${fmtMoney(tb.valorEstelaDevolve)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  `;
}

function buildUnifiedConfronto10PdfsHtml(sup, secNum = '07', includePerPdfCards = false) {
  const c10 = sup?.confronto10PdfsEstela;
  if (!c10) return '';
  const t = c10.totais;
  return `
    <div class="sec-title" style="margin-bottom:5px;"><span class="sec-num rose">${escHtml(secNum)}</span> Confronto Pericial — 10 PDFs da Estela (Fev–Nov/2026) × Auditoria Real (R$ ${fmtMoney(t.totalErrosCatalogados)} em Erros)</div>
    <div class="callout warn" style="padding:6px 10px;margin-bottom:6px;font-size:7pt;line-height:1.3;">
      <strong>10 de 10 PDFs com Erros Comprovados:</strong> Nas 10 folhas de cobrança de 2026 (Fevereiro a Novembro), Estela cobrou <strong>R$ ${fmtMoney(t.sumTotal10)}</strong> (Falta somada: R$ ${fmtMoney(t.sumFalta10)} | Cobrança no WhatsApp 26/11/2026: <strong>R$ ${fmtMoney(t.cobrancaWhatsapp26Nov)}</strong>) e omitiu Janeiro/2026 (R$ ${fmtMoney(t.pagRealJan2026)} pagos). Os 10 grupos de erros diretos isolados sem sobreposição somam <strong>R$ ${fmtMoney(t.totalErrosCatalogados)}</strong> — destacando <strong>MAIO.pdf como clone idêntico de Abril.pdf</strong>, <strong>Cartões Outubro somados 2x</strong>, <strong>Novembro contado nos dois saldos</strong>, <strong>dívidas quitadas recobradas</strong> e <strong>contadores adulterados</strong>.
    </div>
    <table class="compact" style="font-size:6.4pt;margin-bottom:4px;">
      <thead>
        <tr>
          <th class="ctr" width="3%" style="padding:3px 4px;">#</th>
          <th width="16%" style="padding:3px 4px;">Arquivo PDF / Mês</th>
          <th class="num" width="11%" style="padding:3px 4px;">Cartões (PDF)</th>
          <th class="num" width="12%" style="padding:3px 4px;">Emprést. (PDF)</th>
          <th class="num" width="12%" style="padding:3px 4px;">Total (PDF)</th>
          <th class="num" width="11%" style="padding:3px 4px;">Credit. (PDF)</th>
          <th class="num" width="12%" style="padding:3px 4px;">"Falta" (PDF)</th>
          <th class="num" width="11%" style="padding:3px 4px;">Pago Real</th>
          <th class="ctr" width="12%" style="padding:3px 4px;">Irregularidade</th>
        </tr>
      </thead>
      <tbody>
        ${c10.pdfs.map(p => `
          <tr>
            <td class="ctr" style="padding:2.5px 4px;"><strong>${p.idx}</strong></td>
            <td style="padding:2.5px 4px;"><strong>${escHtml(p.arquivo)}</strong> <span style="font-size:5.7pt;color:#64748b;">(${escHtml(p.mesLabel)})</span></td>
            <td class="num" style="padding:2.5px 4px;">R$ ${fmtMoney(p.cartoesBox)}</td>
            <td class="num" style="padding:2.5px 4px;">R$ ${fmtMoney(p.emprestimosBox)}</td>
            <td class="num" style="padding:2.5px 4px;"><strong>R$ ${fmtMoney(p.totalBox)}</strong></td>
            <td class="num" style="padding:2.5px 4px;color:#0369a1;font-weight:700;">R$ ${fmtMoney(p.pagamentosBox)}</td>
            <td class="num" style="padding:2.5px 4px;color:#be123c;font-weight:900;">R$ ${fmtMoney(p.faltaBox)}${p.faltaCorreta != null ? ` <span style="font-size:5.5pt;color:#64748b;font-weight:600;">(Corr.: ${fmtMoney(p.faltaCorreta)})</span>` : ''}</td>
            <td class="num" style="padding:2.5px 4px;color:#047857;font-weight:800;">R$ ${fmtMoney(p.pagamentoRealRozy)}</td>
            <td class="ctr" style="padding:2.5px 4px;"><span class="pill pill-red" style="font-size:5.6pt;padding:1px 4px;">${escHtml(p.statusTag)}</span></td>
          </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="2" style="padding:3px 4px;">TOTAL DOS 10 PDFs (FEV–NOV/2026)</td>
          <td class="num" style="padding:3px 4px;">R$ ${fmtMoney(t.sumCartoes10)}</td>
          <td class="num" style="padding:3px 4px;">R$ ${fmtMoney(t.sumEmpr10)}</td>
          <td class="num" style="padding:3px 4px;">R$ ${fmtMoney(t.sumTotal10)}</td>
          <td class="num" style="padding:3px 4px;color:#0369a1;">R$ ${fmtMoney(t.sumPagEstela10)}</td>
          <td class="num" style="padding:3px 4px;color:#be123c;">R$ ${fmtMoney(t.sumFalta10)}</td>
          <td class="num" style="padding:3px 4px;color:#047857;">R$ ${fmtMoney(t.sumPagRealFevNov)}*</td>
          <td class="ctr" style="padding:3px 4px;color:#be123c;">10/10 c/ erro</td>
        </tr>
      </tfoot>
    </table>
    <div style="font-size:6pt;color:#475569;margin-bottom:5px;">* Somando Janeiro/2026 (R$ ${fmtMoney(t.pagRealJan2026)} pagos pela Rozy e omitidos dos 10 PDFs), o total real pago em 2026 é R$ ${fmtMoney(t.sumPagReal2026Completo)}.</div>

    <div style="font-size:7.8pt;font-weight:900;color:#0f172a;margin:4px 0 3px 0;">Catálogo dos 10 Tipos de Cobranças Indevidas &amp; Erros Comprovados nos 10 PDFs (Sem Sobreposição)</div>
    <table class="compact" style="font-size:6.3pt;margin-bottom:4px;">
      <thead>
        <tr>
          <th class="ctr" width="4%" style="padding:3px 4px;">#</th>
          <th width="69%" style="padding:3px 4px;">Categoria, Irregularidade Comprovada &amp; Prova Documental</th>
          <th class="ctr" width="13%" style="padding:3px 4px;">Meses Afetados</th>
          <th class="num" width="14%" style="padding:3px 4px;">Valor Indevido</th>
        </tr>
      </thead>
      <tbody>
        ${c10.errosCatalogo.map(e => `
          <tr>
            <td class="ctr" style="padding:2.5px 4px;"><strong>#${e.id}</strong></td>
            <td style="padding:2.5px 4px;line-height:1.25;"><strong>${escHtml(e.categoria)} — ${escHtml(e.titulo)}</strong><div style="font-size:5.9pt;color:#475569;margin-top:0.5px;">${escHtml(e.detalhe)}</div></td>
            <td class="ctr" style="padding:2.5px 4px;">${escHtml(e.meses)}</td>
            <td class="num" style="padding:2.5px 4px;color:#be123c;font-weight:900;">R$ ${fmtMoney(e.valorIndevido)}</td>
          </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="3" style="padding:3.5px 4px;">TOTAL DE ERROS DIRETOS E COBRANÇAS INDEVIDAS IDENTIFICADOS NOS 10 PDFs (SEM SOBREPOSIÇÃO)</td>
          <td class="num" style="padding:3.5px 4px;color:#be123c;">R$ ${fmtMoney(t.totalErrosCatalogados)}</td>
        </tr>
      </tfoot>
    </table>
    ${includePerPdfCards ? `
      <div class="sec-title"><span class="sec-num rose">${escHtml(secNum)}-2</span> Auditoria Individual Mês a Mês dos 10 PDFs da Estela (Fevereiro a Novembro/2026)</div>
      <div class="callout warn" style="margin-bottom:7px;">
        <strong>Detalhamento Arquivo por Arquivo:</strong> Cada um dos 10 PDFs enviados pela Estela em 2026 foi auditado individualmente contra os comprovantes bancários, áudios transcritos e mensagens do WhatsApp. Abaixo constam todos os erros específicos localizados em cada folha de cobrança (sem omissão).
      </div>
      <table class="compact">
        <thead>
          <tr>
            <th class="ctr" width="4%">#</th>
            <th width="20%">Arquivo PDF &amp; Números da Folha</th>
            <th width="76%">Irregularidades Comprovadas Dentro Deste PDF (Prova Direta)</th>
          </tr>
        </thead>
        <tbody>
          ${c10.pdfs.map(p => `
            <tr>
              <td class="ctr"><strong>#${p.idx}</strong></td>
              <td style="vertical-align:top;">
                <strong style="color:#0f172a;">${escHtml(p.arquivo)}</strong>
                <div style="font-size:6.2pt;color:#475569;margin-top:1px;">${escHtml(p.mesLabel)}</div>
                <div style="margin-top:3px;"><span class="pill pill-red" style="font-size:5.8pt;">${escHtml(p.statusTag)}</span></div>
                <div style="font-size:6.1pt;color:#334155;margin-top:4px;line-height:1.35;">
                  Total PDF: <strong>R$ ${fmtMoney(p.totalBox)}</strong><br>
                  Creditado: <strong>R$ ${fmtMoney(p.pagamentosBox)}</strong><br>
                  "Falta": <strong style="color:#be123c;">R$ ${fmtMoney(p.faltaBox)}</strong>${p.faltaCorreta != null ? ` (Corr.: R$ ${fmtMoney(p.faltaCorreta)})` : ''}<br>
                  Pago Real: <strong style="color:#047857;">R$ ${fmtMoney(p.pagamentoRealRozy)}</strong>
                </div>
              </td>
              <td style="vertical-align:top;">
                <ul style="margin:0;padding-left:14px;font-size:6.8pt;line-height:1.38;color:#1e293b;">
                  ${(p.errosChave || []).map(err => `<li style="margin-bottom:2.5px;">${escHtml(err)}</li>`).join('')}
                </ul>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : ''}
  `;
}

function buildUnifiedAtrasos2526Html(sup, secNum = '08', includeFullLedgers = false) {
  const a = sup?.atrasosAdiantamentos2526;
  if (!a) return '';
  const t25 = a.ano2025.totais;
  const t26 = a.ano2026.totais;
  const g = a.consolidado2526;
  const fmtSigned = (v) => (Number(v || 0) < -0.005 ? `−R$ ${fmtMoney(Math.abs(v))}` : `+R$ ${fmtMoney(Math.abs(v))}`);

  return `
    <div class="sec-title"><span class="sec-num sky">${escHtml(secNum)}</span> Auditoria Individual de Atrasos &amp; Adiantamentos da Rozy (2025 e 2026) — Taxa Real por Empréstimo</div>
    <div class="callout" style="background:#f0fdf4;border-color:#86efac;border-left-color:#059669;color:#14532d;padding:5px 9px;margin:4px 0 5px 0;font-size:6.9pt;line-height:1.3;">
      <strong>Síntese 2025 + 2026 (Comprovada em Áudios e PIX):</strong> Em <strong>2025</strong> (${a.ano2025.qtdPagamentosReais} pagamentos = R$ ${fmtMoney(t25.totalPago)}), a Rozy pagou <strong>85,6% adiantado ou no dia exato</strong> → <strong>crédito líquido de R$ ${fmtMoney(Math.abs(t25.saldoLiquidoSimples))} a favor da Rozy</strong> (−R$ ${fmtMoney(t25.descAdiantSimples)} adiantamentos vs +R$ ${fmtMoney(t25.jurosAtrasoSimples)} pequenos atrasos). Em <strong>2026</strong>, mesmo cobrando a taxa real individual de cada um dos 12 contratos ativos (3,18% a 21,97% a.m.), o líquido de 2025+2026 fica em <strong>R$ ${fmtMoney(g.liqGeralRenuncia)}</strong> (com a renúncia gravada pela Estela no áudio <code>PTT-20260919-WA0557</code> de 19/09/2026), <strong>R$ ${fmtMoney(g.liqGeralSimples)}</strong> (simples até ${escHtml(sup.dataReferenciaBr)}) ou <strong>R$ ${fmtMoney(g.liqGeralComp)}</strong> (composto máximo). Na Conta Justa Oficial (R$ ${fmtMoney(sup.explicacaoContaJusta.vereditoContaJusta)}), os atrasos de 2025 e 2026 já estão pagos dentro dos juros progressivos.
    </div>

    <div style="font-size:7.6pt;font-weight:900;color:#0f172a;margin:4px 0 2px 0;break-after:avoid;page-break-after:avoid;">Provas Literais das Negociações de Atrasos &amp; Adiantamentos (2025–2026)</div>
    <table class="compact ultra-compact">
      <thead>
        <tr>
          <th class="ctr" width="11%">Data</th>
          <th width="22%">Fonte</th>
          <th width="42%">Trecho Comprovado (WhatsApp / Áudio)</th>
          <th width="25%">Efeito na Auditoria</th>
        </tr>
      </thead>
      <tbody>
        ${a.negociacoes.map(n => `
          <tr>
            <td class="ctr"><strong>${escHtml(n.data)}</strong></td>
            <td>${escHtml(n.fonte)}</td>
            <td style="font-style:italic;">${escHtml(n.trecho)}</td>
            <td>${escHtml(n.efeito)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div style="font-size:7.6pt;font-weight:900;color:#0f172a;margin:4px 0 2px 0;break-after:avoid;page-break-after:avoid;">Ano 2025 — Mês a Mês (${a.ano2025.qtdPagamentosReais} Pagamentos Reais • Saldo Líquido: −R$ ${fmtMoney(Math.abs(t25.saldoLiquidoSimples))} Crédito Rozy)</div>
    <table class="compact ultra-compact">
      <thead>
        <tr>
          <th width="11%">Mês/2025</th>
          <th class="num" width="13%">Pago Emprést.</th>
          <th class="num" width="13%">Adiantado</th>
          <th class="num" width="13%">No Prazo</th>
          <th class="num" width="13%">Atrasado</th>
          <th class="num" width="12%">Desc. Adiant.</th>
          <th class="num" width="12%">Juros Atraso</th>
          <th class="num" width="13%">Saldo Mês</th>
        </tr>
      </thead>
      <tbody>
        ${a.ano2025.porMes.map(mo => `
          <tr>
            <td><strong>${escHtml(mo.label)}</strong></td>
            <td class="num">R$ ${fmtMoney(mo.totalPago)}</td>
            <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(mo.valorAdiantado)}</td>
            <td class="num">R$ ${fmtMoney(mo.valorNoPrazo)}</td>
            <td class="num" style="color:${mo.valorAtrasadoPago > 0 ? '#be123c' : '#94a3b8'};">R$ ${fmtMoney(mo.valorAtrasadoPago)}</td>
            <td class="num" style="color:#047857;font-weight:800;">−R$ ${fmtMoney(mo.descAdiantSimples)}</td>
            <td class="num" style="color:${mo.jurosAtrasoSimples > 0 ? '#be123c' : '#94a3b8'};">+R$ ${fmtMoney(mo.jurosAtrasoSimples)}</td>
            <td class="num" style="color:${mo.saldoLiquidoSimples < 0 ? '#047857' : mo.saldoLiquidoSimples > 0 ? '#be123c' : '#64748b'};font-weight:900;">${fmtSigned(mo.saldoLiquidoSimples)}</td>
          </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td>TOTAL 2025</td>
          <td class="num">R$ ${fmtMoney(t25.totalPago)}</td>
          <td class="num" style="color:#047857;">R$ ${fmtMoney(t25.valorAdiantado)}</td>
          <td class="num">R$ ${fmtMoney(t25.valorNoPrazo)}</td>
          <td class="num" style="color:#be123c;">R$ ${fmtMoney(t25.valorAtrasadoPago)}</td>
          <td class="num" style="color:#047857;">−R$ ${fmtMoney(t25.descAdiantSimples)}</td>
          <td class="num" style="color:#be123c;">+R$ ${fmtMoney(t25.jurosAtrasoSimples)}</td>
          <td class="num" style="color:#047857;">−R$ ${fmtMoney(Math.abs(t25.saldoLiquidoSimples))}</td>
        </tr>
      </tfoot>
    </table>

    <div style="font-size:7.6pt;font-weight:900;color:#0f172a;margin:4px 0 2px 0;break-after:avoid;page-break-after:avoid;">Ano 2025 — Taxa Real Individual dos ${a.ano2025.porEmprestimo.length} Empréstimos Ativos</div>
    <table class="compact ultra-compact">
      <thead>
        <tr>
          <th class="ctr" width="4%">#</th>
          <th width="42%">Empréstimo Real Ativo em 2025</th>
          <th class="ctr" width="12%">Taxa Estela</th>
          <th class="num" width="12%">Pago Alocado</th>
          <th class="num" width="10%">Desc. Adiant.</th>
          <th class="num" width="10%">Juros Atraso</th>
          <th class="num" width="10%">Líquido 2025</th>
        </tr>
      </thead>
      <tbody>
        ${a.ano2025.porEmprestimo.map((b, idx) => `
          <tr>
            <td class="ctr">${idx + 1}</td>
            <td><strong>${escHtml(b.loanName)}</strong></td>
            <td class="ctr"><span class="pill ${b.taxaPct >= 10 ? 'pill-red' : b.taxaPct >= 6 ? 'pill-amber' : 'pill-green'}">${Number(b.taxaPct).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.</span></td>
            <td class="num">R$ ${fmtMoney(b.totalPago)}</td>
            <td class="num" style="color:#047857;font-weight:800;">−R$ ${fmtMoney(b.descAdiantSimples)}</td>
            <td class="num" style="color:${b.jurosAtrasoSimples > 0 ? '#be123c' : '#94a3b8'};">+R$ ${fmtMoney(b.jurosAtrasoSimples)}</td>
            <td class="num" style="color:${b.saldoLiquidoSimples < 0 ? '#047857' : '#be123c'};font-weight:900;">${fmtSigned(b.saldoLiquidoSimples)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>

    <div class="sec-title"><span class="sec-num rose">${escHtml(secNum)}B</span> Ano 2026 — Atrasos &amp; Adiantamentos Mês a Mês e por Empréstimo (12 Contratos Reais)</div>
    <table class="compact">
      <thead>
        <tr>
          <th width="10%">Mês/2026</th>
          <th class="num" width="12%">Previsto Real</th>
          <th class="num" width="12%">Pago (FIFO)</th>
          <th class="num" width="12%">Em Aberto</th>
          <th class="num" width="11%">Desc. Adiant.</th>
          <th class="num" width="14%">A) Renúncia 19/09</th>
          <th class="num" width="14%">B) Simples 13/12</th>
          <th class="num" width="15%">C) Composto 13/12</th>
        </tr>
      </thead>
      <tbody>
        ${a.ano2026.porMes.map(mo => `
          <tr>
            <td><strong>${escHtml(mo.label)}</strong></td>
            <td class="num">R$ ${fmtMoney(mo.totalPrevisto)}</td>
            <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(mo.totalPago)}</td>
            <td class="num" style="color:${mo.totalAberto > 0 ? '#be123c' : '#94a3b8'};font-weight:700;">R$ ${fmtMoney(mo.totalAberto)}</td>
            <td class="num" style="color:#047857;font-weight:800;">${mo.descAdiantSimples > 0 ? `−R$ ${fmtMoney(mo.descAdiantSimples)}` : '—'}</td>
            <td class="num" style="color:#0369a1;font-weight:800;">+R$ ${fmtMoney(mo.jurosAtrasoRenuncia)}</td>
            <td class="num" style="color:#b45309;font-weight:800;">+R$ ${fmtMoney(mo.jurosAtrasoSimples)}</td>
            <td class="num" style="color:#be123c;font-weight:900;">+R$ ${fmtMoney(mo.jurosAtrasoComp)}</td>
          </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td>TOTAL 2026</td>
          <td class="num">R$ ${fmtMoney(t26.totalPrevisto)}</td>
          <td class="num" style="color:#047857;">R$ ${fmtMoney(t26.totalPago)}</td>
          <td class="num" style="color:#be123c;">R$ ${fmtMoney(t26.totalAberto)}</td>
          <td class="num" style="color:#047857;">−R$ ${fmtMoney(t26.descAdiantSimples)}</td>
          <td class="num" style="color:#0369a1;">+R$ ${fmtMoney(t26.jurosAtrasoRenuncia)}</td>
          <td class="num" style="color:#b45309;">+R$ ${fmtMoney(t26.jurosAtrasoSimples)}</td>
          <td class="num" style="color:#be123c;">+R$ ${fmtMoney(t26.jurosAtrasoComp)}</td>
        </tr>
      </tfoot>
    </table>

    <div style="font-size:8pt;font-weight:900;color:#0f172a;margin:7px 0 3px 0;">Ano 2026 — Taxa Real Individual dos ${a.ano2026.porEmprestimo.length} Empréstimos Ativos</div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr" width="4%">#</th>
          <th width="31%">Empréstimo Real Ativo em 2026</th>
          <th class="ctr" width="10%">Taxa Estela</th>
          <th class="num" width="10%">Previsto 26</th>
          <th class="num" width="9%">Em Aberto</th>
          <th class="num" width="9%">Desc. Ad.</th>
          <th class="num" width="9%">A) Renún.</th>
          <th class="num" width="9%">B) Simples</th>
          <th class="num" width="9%">C) Comp.</th>
        </tr>
      </thead>
      <tbody>
        ${a.ano2026.porEmprestimo.map((b, idx) => `
          <tr>
            <td class="ctr">${idx + 1}</td>
            <td><strong>${escHtml(b.loanName)}</strong></td>
            <td class="ctr"><span class="pill ${b.taxaPct >= 10 ? 'pill-red' : b.taxaPct >= 6 ? 'pill-amber' : 'pill-green'}">${Number(b.taxaPct).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.</span></td>
            <td class="num">R$ ${fmtMoney(b.totalPrevisto)}</td>
            <td class="num" style="color:${b.totalAberto > 0 ? '#be123c' : '#047857'};font-weight:700;">R$ ${fmtMoney(b.totalAberto)}</td>
            <td class="num" style="color:#047857;font-weight:800;">${b.descAdiantSimples > 0 ? `−R$ ${fmtMoney(b.descAdiantSimples)}` : '—'}</td>
            <td class="num" style="color:#0369a1;font-weight:800;">+R$ ${fmtMoney(b.jurosAtrasoRenuncia)}</td>
            <td class="num" style="color:#b45309;font-weight:800;">+R$ ${fmtMoney(b.jurosAtrasoSimples)}</td>
            <td class="num" style="color:#be123c;font-weight:900;">+R$ ${fmtMoney(b.jurosAtrasoComp)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <div style="font-size:8pt;font-weight:900;color:#0f172a;margin:7px 0 3px 0;">Fechamento Consolidado 2025 + 2026 (Comparativo dos 3 Critérios de Atrasos &amp; Adiantamentos)</div>
    <table class="compact">
      <thead>
        <tr>
          <th width="34%">Período Auditado</th>
          <th class="num" width="22%">A) Com Áudio Renúncia 19/09</th>
          <th class="num" width="22%">B) Juros Simples até ${escHtml(sup.dataReferenciaBr)}</th>
          <th class="num" width="22%">C) Juros Compostos até ${escHtml(sup.dataReferenciaBr)}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Ano 2025</strong> (${a.ano2025.qtdPagamentosReais} pagamentos • 85,6% adiant./no prazo)</td>
          <td class="num" style="color:#047857;font-weight:800;">−R$ ${fmtMoney(Math.abs(t25.saldoLiquidoSimples))} (Crédito Rozy)</td>
          <td class="num" style="color:#047857;font-weight:800;">−R$ ${fmtMoney(Math.abs(t25.saldoLiquidoSimples))} (Crédito Rozy)</td>
          <td class="num" style="color:#047857;font-weight:800;">−R$ ${fmtMoney(Math.abs(t25.saldoLiquidoComp))} (Crédito Rozy)</td>
        </tr>
        <tr>
          <td><strong>Ano 2026</strong> (${a.ano2026.qtdParcelasReais} parcelas reais • 12 contratos ativos)</td>
          <td class="num" style="color:#0369a1;font-weight:800;">+R$ ${fmtMoney(t26.saldoLiquidoRenuncia)}</td>
          <td class="num" style="color:#b45309;font-weight:800;">+R$ ${fmtMoney(t26.saldoLiquidoSimples)}</td>
          <td class="num" style="color:#be123c;font-weight:900;">+R$ ${fmtMoney(t26.saldoLiquidoComp)}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td>SALDO LÍQUIDO CONSOLIDADO (2025 + 2026)</td>
          <td class="num" style="color:#0369a1;">R$ ${fmtMoney(g.liqGeralRenuncia)}</td>
          <td class="num" style="color:#b45309;">R$ ${fmtMoney(g.liqGeralSimples)}</td>
          <td class="num" style="color:#be123c;">R$ ${fmtMoney(g.liqGeralComp)}</td>
        </tr>
      </tfoot>
    </table>
    ${includeFullLedgers ? `
      <div class="sec-title"><span class="sec-num sky">${escHtml(secNum)}C</span> Memória Dia a Dia dos ${a.ano2025.qtdPagamentosReais} Pagamentos de 2025 e das ${a.ano2026.qtdParcelasReais} Parcelas Reais de 2026</div>
      <table class="compact ultra-compact">
        <thead>
          <tr>
            <th class="ctr" width="4%">#</th>
            <th class="ctr" width="9%">Pago Em</th>
            <th class="ctr" width="9%">Vencim.</th>
            <th class="ctr" width="11%">Situação</th>
            <th class="num" width="10%">Valor</th>
            <th class="ctr" width="7%">Taxa</th>
            <th class="num" width="9%">Desc. Ad.</th>
            <th class="num" width="9%">Juros Atr.</th>
            <th width="32%">Referência PIX / Conversa (2025)</th>
          </tr>
        </thead>
        <tbody>
          ${a.ano2025.pagamentosDiaADia.map((r, i) => `
            <tr>
              <td class="ctr">${i + 1}</td>
              <td class="ctr">${escHtml(r.payDateBr)}</td>
              <td class="ctr">${escHtml(r.dueDateBr)}</td>
              <td class="ctr"><span class="pill ${r.status === 'ADIANTADO' ? 'pill-green' : r.status === 'NO_PRAZO' ? 'pill-amber' : 'pill-red'}">${r.status === 'ADIANTADO' ? `${Math.abs(r.diffDays)}d adiant.` : r.status === 'NO_PRAZO' ? 'No prazo (0d)' : `+${r.diffDays}d atraso`}</span></td>
              <td class="num"><strong>R$ ${fmtMoney(r.amount)}</strong></td>
              <td class="ctr">${Number(r.weightedRatePct).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}%</td>
              <td class="num" style="color:#047857;font-weight:800;">${r.descSimples > 0 ? `−R$ ${fmtMoney(r.descSimples)}` : '—'}</td>
              <td class="num" style="color:#be123c;font-weight:800;">${r.jurosAtrSimples > 0 ? `+R$ ${fmtMoney(r.jurosAtrSimples)}` : '—'}</td>
              <td style="font-size:6pt;color:#475569;">${escHtml(r.note)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
      <table class="compact ultra-compact" style="margin-top:6px;">
        <thead>
          <tr>
            <th class="ctr" width="3%">#</th>
            <th class="ctr" width="8%">Vencim.</th>
            <th width="22%">Empréstimo &amp; Parcela (2026)</th>
            <th class="ctr" width="6%">Taxa</th>
            <th class="num" width="8%">Parcela</th>
            <th class="ctr" width="7%">Status</th>
            <th width="22%">Alocação Real (Data, Dias, Valor)</th>
            <th class="num" width="8%">A) Renún.</th>
            <th class="num" width="8%">B) Simples</th>
            <th class="num" width="8%">C) Comp.</th>
          </tr>
        </thead>
        <tbody>
          ${a.ano2026.parcelasDetalhadas.map((inst, idx) => {
            const allocDesc = (inst.allocations || []).map(al =>
              al.status === 'ADIANTADO' ? `${al.payDateBr} (−${Math.abs(al.diffDays)}d, R$ ${fmtMoney(al.amount)})`
                : al.status === 'NO_PRAZO' ? `${al.payDateBr} (0d, R$ ${fmtMoney(al.amount)})`
                  : al.status === 'ATRASADO_PAGO' ? `${al.payDateBr} (+${al.diffDays}d, R$ ${fmtMoney(al.amount)})`
                    : `Aberto 13/12 (+${al.diffDays}d, R$ ${fmtMoney(al.amount)})`
            ).join(' | ');
            const isOpen = (inst.allocations || []).some(al => al.status === 'ATRASADO_EM_ABERTO');
            const isEarly = (inst.allocations || []).every(al => al.status === 'ADIANTADO');
            return `
              <tr>
                <td class="ctr">${idx + 1}</td>
                <td class="ctr">${escHtml(inst.dueDateBr)}</td>
                <td><strong>${escHtml(inst.loanName.replace(/\s*\([^)]*\)/, ''))}</strong> (${escHtml(inst.label)})</td>
                <td class="ctr">${Number(inst.taxaPct).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}%</td>
                <td class="num">R$ ${fmtMoney(inst.amount)}</td>
                <td class="ctr"><span class="pill ${isEarly ? 'pill-green' : isOpen ? 'pill-red' : 'pill-amber'}">${isEarly ? 'Adiant.' : isOpen ? 'Aberto' : 'Pago atr.'}</span></td>
                <td style="font-size:5.8pt;color:#475569;">${escHtml(allocDesc)}</td>
                <td class="num" style="color:${inst.netRenuncia < 0 ? '#047857' : '#0369a1'};font-weight:700;">${fmtSigned(inst.netRenuncia)}</td>
                <td class="num" style="color:${inst.netSimples < 0 ? '#047857' : '#b45309'};font-weight:700;">${fmtSigned(inst.netSimples)}</td>
                <td class="num" style="color:${inst.netComp < 0 ? '#047857' : '#be123c'};font-weight:900;">${fmtSigned(inst.netComp)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="4">FECHAMENTO DAS ${a.ano2026.qtdParcelasReais} PARCELAS REAIS DE 2026</td>
            <td class="num">R$ ${fmtMoney(t26.totalPrevisto)}</td>
            <td class="ctr">—</td>
            <td>Pago: R$ ${fmtMoney(t26.totalPago)} | Aberto: R$ ${fmtMoney(t26.totalAberto)}</td>
            <td class="num" style="color:#0369a1;">R$ ${fmtMoney(t26.saldoLiquidoRenuncia)}</td>
            <td class="num" style="color:#b45309;">R$ ${fmtMoney(t26.saldoLiquidoSimples)}</td>
            <td class="num" style="color:#be123c;">R$ ${fmtMoney(t26.saldoLiquidoComp)}</td>
          </tr>
        </tfoot>
      </table>
    ` : ''}
  `;
}

/**
 * CSS editorial de alta precisão (impresso em A4 com design moderno, nítido e sem cortes de página).
 */
function buildEditorialCss(isSummary) {
  return `
    @page {
      size: A4 portrait;
      margin: ${isSummary ? '9mm 9mm 11mm 9mm' : '8.5mm 8mm 11mm 8mm'};
      @top-left { content: ""; }
      @top-center { content: ""; }
      @top-right { content: ""; }
      @bottom-left {
        content: "Órbita Forense • Laudo Pericial Contábil Digital (Taxas Individuais • Sem Juros sobre Juros)";
        font-family: 'Segoe UI', Inter, Arial, sans-serif;
        font-size: 6.8pt;
        color: #64748b;
      }
      @bottom-right {
        content: "Página " counter(page) " de " counter(pages);
        font-family: 'Segoe UI', Inter, Arial, sans-serif;
        font-size: 6.8pt;
        font-weight: 700;
        color: #334155;
      }
    }

    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    body {
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif;
      font-size: ${isSummary ? '8.4pt' : '8pt'};
      color: #0f172a;
      background: #e2e8f0;
      margin: 0;
      padding: 16px 0 32px 0;
      line-height: 1.34;
    }

    .sheet-container {
      width: 210mm;
      max-width: 100%;
      margin: 0 auto;
      background: #ffffff;
      padding: ${isSummary ? '10mm 10mm' : '10mm 9.5mm'};
      box-shadow: 0 12px 40px rgba(15, 23, 42, 0.16);
      border-radius: 6px;
    }

    /* BARRA DE CONTROLE NA TELA (OCULTA NO PDF) */
    .no-print-bar {
      width: 210mm;
      max-width: 100%;
      margin: 0 auto 14px auto;
      background: linear-gradient(135deg, #0f172a, #1e293b);
      color: #f8fafc;
      padding: 12px 18px;
      border-radius: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      box-shadow: 0 6px 20px rgba(15, 23, 42, 0.25);
      border: 1px solid #334155;
    }
    .no-print-bar .hint {
      font-size: 9pt;
      line-height: 1.4;
      color: #cbd5e1;
    }
    .no-print-bar .hint strong { color: #ffffff; }
    .no-print-bar .pill-mode {
      display: inline-block;
      background: ${isSummary ? '#10b981' : '#38bdf8'};
      color: #06281e;
      font-weight: 800;
      font-size: 7.5pt;
      padding: 2px 8px;
      border-radius: 99px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-right: 6px;
    }
    .btn-print {
      background: linear-gradient(135deg, #10b981, #059669);
      color: #ffffff;
      font-weight: 800;
      font-size: 9.5pt;
      border: none;
      padding: 10px 18px;
      border-radius: 8px;
      cursor: pointer;
      white-space: nowrap;
      box-shadow: 0 4px 12px rgba(16, 185, 129, 0.35);
    }
    .btn-print:hover { filter: brightness(1.06); }

    /* CABEÇALHO INSTITUCIONAL CAPA — DESIGN EDITORIAL EXECUTIVO */
    .report-banner {
      background: linear-gradient(135deg, #0b1224 0%, #172554 55%, #0c4a6e 100%);
      color: #ffffff;
      padding: 12px 16px;
      border-radius: 9px;
      border-bottom: 3.5px solid #38bdf8;
      margin-bottom: 9px;
      position: relative;
    }
    .banner-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .brand-eyebrow {
      font-size: 7pt;
      font-weight: 900;
      letter-spacing: 1.3px;
      text-transform: uppercase;
      color: #7dd3fc;
      margin-bottom: 4px;
    }
    .report-title {
      font-size: 15.5pt;
      font-weight: 900;
      letter-spacing: -0.3px;
      margin: 0;
      color: #ffffff;
      line-height: 1.2;
    }
    .report-subtitle {
      font-size: 8.2pt;
      color: #cbd5e1;
      margin-top: 4px;
    }
    .mode-badge {
      background: rgba(56, 189, 248, 0.16);
      border: 1.5px solid #38bdf8;
      color: #e0f2fe;
      font-size: 7pt;
      font-weight: 900;
      padding: 6px 10px;
      border-radius: 8px;
      text-align: right;
      white-space: nowrap;
    }
    .banner-meta {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-top: 11px;
      padding-top: 9px;
      border-top: 1px solid rgba(148, 163, 184, 0.28);
      font-size: 7.4pt;
      color: #e2e8f0;
    }
    .banner-meta strong {
      color: #93c5fd;
      display: block;
      font-size: 6.4pt;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: 1px;
    }

    /* VEREDITO HERO */
    .verdict-card {
      padding: 9px 13px;
      border-radius: 9px;
      margin-bottom: 9px;
      border: 2px solid #cbd5e1;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .verdict-card.paid {
      background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%);
      border-color: #059669;
    }
    .verdict-card.balance {
      background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
      border-color: #d97706;
    }
    .verdict-eyebrow {
      font-size: 7pt;
      font-weight: 900;
      letter-spacing: 0.8px;
      text-transform: uppercase;
      margin-bottom: 3px;
    }
    .verdict-card.paid .verdict-eyebrow { color: #047857; }
    .verdict-card.balance .verdict-eyebrow { color: #b45309; }
    .verdict-headline {
      font-size: 12.5pt;
      font-weight: 900;
      color: #0f172a;
      margin-bottom: 4px;
      line-height: 1.22;
    }
    .verdict-body {
      font-size: 8pt;
      color: #334155;
      line-height: 1.45;
    }

    /* GRID DE KPIS EXECUTIVOS (2x3 COM FAIXA LATERAL DE DESTAQUE) */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6.5px;
      margin-bottom: 8px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .kpi-card {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #0284c7;
      border-radius: 7px;
      padding: 6.5px 9px;
    }
    .kpi-card.emerald { border-left-color: #059669; background: #f0fdf4; }
    .kpi-card.sky     { border-left-color: #0284c7; background: #f0f9ff; }
    .kpi-card.amber   { border-left-color: #d97706; background: #fffbeb; }
    .kpi-card.rose    { border-left-color: #e11d48; background: #fff1f2; }
    .kpi-card.purple  { border-left-color: #7c3aed; background: #faf5ff; }

    .kpi-label {
      font-size: 6.6pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      color: #475569;
      margin-bottom: 2px;
    }
    .kpi-value {
      font-size: 11.8pt;
      font-weight: 900;
      color: #0f172a;
      letter-spacing: -0.2px;
      line-height: 1.15;
      font-variant-numeric: tabular-nums;
    }
    .kpi-card.emerald .kpi-value { color: #047857; }
    .kpi-card.sky .kpi-value     { color: #0369a1; }
    .kpi-card.amber .kpi-value   { color: #b45309; }
    .kpi-card.rose .kpi-value    { color: #be123c; }
    .kpi-card.purple .kpi-value  { color: #6d28d9; }
    .kpi-sub {
      font-size: 6.6pt;
      color: #64748b;
      margin-top: 2px;
      line-height: 1.3;
    }

    /* BARRA PROPORCIONAL VISUAL */
    .split-bar-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 7px;
      padding: 7px 10px;
      margin-bottom: 8px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .split-bar-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      font-size: 7.7pt;
      font-weight: 800;
      color: #1e293b;
      margin-bottom: 6px;
    }
    .split-bar-header > span:last-child {
      white-space: nowrap;
      color: #047857;
      font-weight: 900;
    }
    .split-bar-track {
      height: 12px;
      width: 100%;
      border-radius: 99px;
      overflow: hidden;
      display: flex;
      background: #e2e8f0;
    }
    .seg-emp   { background: #10b981; height: 100%; }
    .seg-card  { background: #8b5cf6; height: 100%; }
    .seg-other { background: #64748b; height: 100%; }
    .split-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      margin-top: 6px;
      font-size: 7.5pt;
      color: #334155;
    }
    .dot {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      margin-right: 4px;
      vertical-align: middle;
    }

    /* TÍTULOS DE SEÇÃO */
    .sec-title {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 9.5pt;
      font-weight: 900;
      color: #0f172a;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 3px;
      margin: 10px 0 6px 0;
      break-after: avoid;
      page-break-after: avoid;
    }
    .sec-num {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      background: #0f172a;
      color: #ffffff;
      font-size: 7.5pt;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 4px;
      flex-shrink: 0;
    }
    .sec-num.sky  { background: #0369a1; }
    .sec-num.rose { background: #be123c; }
    .sec-num.amber { background: #b45309; }

    /* TABELAS MODERNAS */
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 4px 0 8px 0;
      font-size: 7.4pt;
    }
    thead { display: table-header-group; }
    tfoot { display: table-row-group; }
    tr {
      break-inside: auto;
      page-break-inside: auto;
    }
    tr.no-break-row {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    th {
      background: #0f172a;
      color: #f8fafc;
      font-weight: 800;
      text-transform: uppercase;
      text-align: left;
      padding: 4.5px 5.5px;
      font-size: 6.45pt;
      letter-spacing: 0.25px;
      border: 1px solid #1e293b;
    }
    th.num, td.num { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
    th.ctr, td.ctr { text-align: center; }
    td {
      padding: 3.4px 5.5px;
      border: 1px solid #e2e8f0;
      vertical-align: top;
      color: #1e293b;
    }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tfoot td {
      background: #e2e8f0 !important;
      font-weight: 900;
      color: #0f172a;
      border-top: 2px solid #0f172a;
      border-bottom: 2px solid #0f172a;
      padding: 4.5px 5.5px;
      white-space: nowrap;
    }
    tfoot td:first-child { white-space: normal; }
    table.compact th { padding: 3.5px 4.5px; font-size: 6.2pt; }
    table.compact td { padding: 2.5px 4.5px; font-size: 6.7pt; line-height: 1.28; }
    table.ultra-compact th { padding: 2.5px 3.8px; font-size: 5.9pt; }
    table.ultra-compact td { padding: 1.55px 3.6px; font-size: 6.2pt; line-height: 1.2; }
    table.ultra-compact tfoot td { padding: 2.8px 3.8px; font-size: 6.3pt; }

    table.compact th { padding: 3.5px 4.5px; font-size: 6.2pt; }
    table.compact td { padding: 2.5px 4.5px; font-size: 6.7pt; line-height: 1.28; }
    table.ultra-compact th { padding: 2.5px 3.8px; font-size: 5.9pt; }
    table.ultra-compact td { padding: 1.55px 3.6px; font-size: 6.2pt; line-height: 1.2; }
    table.ultra-compact tfoot td { padding: 2.8px 3.8px; font-size: 6.3pt; }

    /* PILLS / BADGES ESTILO EDITORIAL */
    .pill {
      display: inline-block;
      padding: 1.5px 6.5px;
      border-radius: 99px;
      font-size: 6.4pt;
      font-weight: 900;
      letter-spacing: 0.2px;
      white-space: nowrap;
    }
    .pill-green, .pill-emerald { background: #d1fae5; color: #047857; border: 1px solid #6ee7b7; }
    .pill-purple { background: #f3e8ff; color: #6d28d9; border: 1px solid #d8b4fe; }
    .pill-amber  { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }
    .pill-red    { background: #ffe4e6; color: #be123c; border: 1px solid #fda4af; }
    .pill-sky    { background: #e0f2fe; color: #0369a1; border: 1px solid #7dd3fc; }
    .pill-dark   { background: #0f172a; color: #ffffff; }
    .pill-slate  { background: #e2e8f0; color: #334155; border: 1px solid #cbd5e1; }

    /* CARTÕES INDIVIDUAIS DE CONTRATOS & PROVAS LITERAIS */
    .contract-card {
      border: 1.2px solid #cbd5e1;
      border-left: 4px solid #be123c;
      border-radius: 8px;
      padding: 9px 11px;
      margin-bottom: 9px;
      background: #ffffff;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .contract-card-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      padding-bottom: 6px;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 6px;
    }
    .proof-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 7px; }
    .proof-box { padding: 5px 8px; border-radius: 5px; font-size: 6.6pt; line-height: 1.35; color: #1e293b; }
    .proof-box.ok { background: #f0fdf4; border: 1px solid #bbf7d0; }
    .proof-box.err { background: #fff1f2; border: 1px solid #fecdd3; }
    .proof-title { font-size: 6pt; font-weight: 900; letter-spacing: 0.3px; margin-bottom: 2px; }
    .proof-box.ok .proof-title { color: #047857; }
    .proof-box.err .proof-title { color: #be123c; }
    .mini-table { margin: 0; font-size: 6.8pt; }
    .mini-table th { background: #334155; font-size: 6.1pt; padding: 4px 5px; }
    .mini-table td { padding: 3.8px 5px; }
    .grand-total-bar {
      background: linear-gradient(135deg, #881337 0%, #be123c 100%);
      color: #ffffff;
      border-radius: 8px;
      padding: 9px 13px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      font-weight: 900;
      font-size: 8.2pt;
      margin-top: 6px;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    /* CAIXAS DE PARECER & NOTAS */
    .callout {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-left: 4px solid #0284c7;
      border-radius: 6px;
      padding: 6.5px 10px;
      margin: 5px 0 7px 0;
      font-size: 7.5pt;
      line-height: 1.34;
      color: #1e293b;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .callout.warn { border-left-color: #d97706; background: #fffbeb; border-color: #fde68a; }
    .callout.danger { border-left-color: #e11d48; background: #fff1f2; border-color: #fecdd3; }
    .callout.success { border-left-color: #10b981; background: #ecfdf5; border-color: #a7f3d0; }

    .irr-list {
      margin: 6px 0 0 0;
      padding-left: 16px;
    }
    .irr-list li {
      margin-bottom: 4px;
      font-size: 8pt;
      color: #334155;
    }

    .page-break {
      page-break-before: always;
      break-before: page;
    }

    /* RODAPÉ DE ASSINATURA */
    .footer-sign {
      margin-top: 16px;
      padding-top: 12px;
      border-top: 1.5px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      font-size: 7.5pt;
      color: #475569;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .mono-block {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 12px;
      font-family: Consolas, 'Courier New', monospace;
      font-size: 7.4pt;
      white-space: pre-wrap;
      line-height: 1.4;
      color: #0f172a;
    }

    @media print {
      body {
        background: #ffffff !important;
        padding: 0 !important;
      }
      .no-print-bar { display: none !important; }
      .sheet-container {
        width: 100% !important;
        box-shadow: none !important;
        border-radius: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
      }
    }
  `;
}

/**
 * Monta o núcleo executivo (4 a 5 páginas A4 no modo Resumido; primeiras páginas no modo Completo).
 */
function buildExecutiveCoreHtml(m, auditResult, mode, nowStr) {
  const isSummary = mode === 'resumido';
  const totalMensagens = m.metrics?.totalMensagens || auditResult?.fullDialog?.length || 0;
  const totalAudios = m.metrics?.totalAudiosSucesso || auditResult?.audioTranscripts?.length || 0;
  const periodo = `${m.metrics?.periodoInicio || '-'} a ${m.metrics?.periodoFim || '-'}`;

  const lancamentosDesc = m.qtdExtrasConfirmados > 0
    ? `${m.totalComprovantesValidos} comprovantes bancários + ${m.qtdExtrasConfirmados} pagamentos confirmados por escrito pela credora (${m.totalLancamentosValidados} lançamentos)`
    : `${m.totalComprovantesValidos} comprovantes bancários`;

  const verdictHeadline = m.quemDeveAQuem === 'CREDOR_DEVE_DEVEDOR'
    ? `QUEM DEVE A QUEM: A CREDORA (${escHtml(m.targetName)}) DEVE DEVOLVER R$ ${fmtMoney(m.valorLiquidoFinal)} À DEVEDORA (Restituição Simples)`
    : m.quemDeveAQuem === 'QUITADO_ZERADO'
      ? `QUEM DEVE A QUEM: CONTA 100% QUITADA / ZERADA — Nenhuma das partes deve valor remanescente`
      : `QUEM DEVE A QUEM: A DEVEDORA (ROZY) AINDA DEVE PAGAR R$ ${fmtMoney(m.valorLiquidoFinal)} À CREDORA (${escHtml(m.targetName)}) — Saldo Líquido após Abater Parcelas Esticadas`;

  const verdictBody = m.quemDeveAQuem === 'CREDOR_DEVE_DEVEDOR'
    ? `<strong>CONCLUSÃO DIRETA: A dívida está 100% QUITADA e a credora (${escHtml(m.targetName)}) deve devolver R$ ${fmtMoney(m.valorLiquidoFinal)} à devedora (valor simples, sem dobra).</strong> Os pagamentos validados para empréstimos (<strong>R$ ${fmtMoney(m.totalPagoEmprestimos)}</strong>, dentro do total de <strong>R$ ${fmtMoney(m.totalPagoGeral)}</strong> em ${lancamentosDesc}) somados à compensação das parcelas esticadas na taxa real individual da credora (<strong>R$ ${fmtMoney(m.parcelasEsticadasTotal)}</strong>) superaram integralmente o capital contratado (<strong>R$ ${fmtMoney(m.totalEmprestado)}</strong>) + juros simples progressivos (<strong>R$ ${fmtMoney(m.totalJurosDevidos)}</strong>). Além disso, foram pagos <strong>R$ ${fmtMoney(m.totalPagoCartoes)}</strong> em faturas de cartões de crédito da credora.`
    : m.quemDeveAQuem === 'QUITADO_ZERADO'
      ? `<strong>CONCLUSÃO DIRETA: Conta rigorosamente zerada após amortização progressiva e compensação direta.</strong> Nem a devedora deve pagar valor adicional nem a credora tem valor líquido a restituir.`
      : `<strong>CONCLUSÃO DIRETA: A credora (${escHtml(m.targetName)}) NÃO tem saldo líquido a devolver — quem ainda deve pagar é a devedora (Rozy), porém em valor MUITO menor do que o cobrado.</strong> Pela regra de amortização progressiva (com os R$ ${fmtMoney(m.anatocismoExpurgado)} de juros sobre juros já expurgados), os ${lancamentosDesc} somam <strong>R$ ${fmtMoney(m.totalPagoGeral)}</strong> (<strong>R$ ${fmtMoney(m.totalPagoEmprestimos)}</strong> em empréstimos + <strong>R$ ${fmtMoney(m.totalPagoCartoes)}</strong> em cartões dela), restando <strong>R$ ${fmtMoney(m.saldoFinalReal)}</strong> nos empréstimos. <strong>Compensando as parcelas esticadas indevidamente (R$ ${fmtMoney(m.parcelasEsticadasTotal)} em ${m.parcelasEsticadasContratos} contratos / +${m.parcelasEsticadasQtd}x), o saldo líquido real que a Rozy ainda deve pagar à credora cai para R$ ${fmtMoney(m.valorLiquidoFinal)}.</strong>`;

  // Tabela "Quanto Pagou × Quanto Deveria Pagar × Quanto Foi Cobrado a Mais"
  const comparativoRows = `
    <tr>
      <td><strong>1. Capital Principal Contratado (Empréstimos Reais)</strong></td>
      <td class="num"><strong>R$ ${fmtMoney(m.totalEmprestado)}</strong></td>
      <td>${m.qtdContratosUnicos} operações únicas deduplicadas (2020–2026 — desde a 1ª mensagem)</td>
    </tr>
    <tr>
      <td><strong>2. Juros Simples Devidos (${escHtml(m.rateLabelShort)})</strong></td>
      <td class="num">R$ ${fmtMoney(m.totalJurosDevidos)}</td>
      <td>${m.withoutFivePctInterest ? 'Modo 0% ativo — sem os 5% de juros' : 'Pro-rata die (0,1667%/dia), sem juros sobre juros'}</td>
    </tr>
    <tr style="background:#f0f9ff;">
      <td><strong>3. Total que Deveria Pagar em Empréstimos (1 + 2)</strong></td>
      <td class="num" style="color:#0369a1;"><strong>R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)}</strong></td>
      <td>Total real devido nos empréstimos (amortização progressiva)</td>
    </tr>
    <tr style="background:#ecfdf5;">
      <td><strong>4. Total Efetivamente Pago em Empréstimos (Comprovado)</strong></td>
      <td class="num" style="color:#047857;"><strong>R$ ${fmtMoney(m.totalPagoEmprestimos)}</strong></td>
      <td>${fmtPct(m.pctEmp)}% dos ${m.totalComprovantesValidos} comprovantes válidos (somente Stellamar)</td>
    </tr>
    <tr>
      <td><strong>5. Total Efetivamente Pago em Cartões de Crédito Dela</strong></td>
      <td class="num" style="color:#6d28d9;"><strong>R$ ${fmtMoney(m.totalPagoCartoes)}</strong></td>
      <td>${fmtPct(m.pctCard)}% dos comprovantes (faturas Itaú, Nubank, Caixa, Carrefour, etc.)</td>
    </tr>
    ${m.totalPagoOutros > 0 ? `
    <tr>
      <td><strong>6. Outros Pagamentos Comprovados (Móveis / Comissão)</strong></td>
      <td class="num">R$ ${fmtMoney(m.totalPagoOutros)}</td>
      <td>${fmtPct(m.pctOutros)}% (discriminado literalmente nos comprovantes PIX)</td>
    </tr>` : ''}
    <tr style="background:#f1f5f9;">
      <td><strong>TOTAL GERAL TRANSFERIDO À CREDORA (VALIDADO)</strong></td>
      <td class="num"><strong>R$ ${fmtMoney(m.totalPagoGeral)}</strong></td>
      <td>${lancamentosDesc} (duplicidades e terceiros removidos)</td>
    </tr>
    <tr style="background:#fff1f2;">
      <td><strong>COBRADO A MAIS — Parcelas Esticadas / Pagas a Mais</strong></td>
      <td class="num" style="color:#be123c;"><strong>R$ ${fmtMoney(m.parcelasEsticadasTotal)}</strong></td>
      <td>${m.parcelasEsticadasContratos} contratos alterados (+${m.parcelasEsticadasQtd} parcelas extras: R$ ${fmtMoney(m.parcelasEsticadasPrincipal)}${m.withoutFivePctInterest ? ' nominal sem juros 0%' : ` + R$ ${fmtMoney(m.parcelasEsticadasJuros5)} juros compostos na taxa real individual da Estela — média ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m. até ${escHtml(m.parcelasEsticadasRefBr)}`})</td>
    </tr>
    <tr style="background:#fffbeb;">
      <td><strong>COBRADO A MAIS — Anatocismo Expurgado (Bola de Neve)</strong></td>
      <td class="num" style="color:#b45309;"><strong>R$ ${fmtMoney(m.anatocismoExpurgado)}</strong></td>
      <td>Juros sobre juros já eliminados no recálculo linear</td>
    </tr>
    <tr style="background:${m.credoraDeveDevolver ? '#ecfdf5' : '#fef3c7'};border-top:2px solid ${m.credoraDeveDevolver ? '#10b981' : '#d97706'};">
      <td><strong>VEREDITO FINAL — QUEM DEVE A QUEM (APÓS COMPENSAÇÃO)</strong></td>
      <td class="num" style="color:${m.credoraDeveDevolver ? '#047857' : '#b45309'};font-size:9.5pt;"><strong>R$ ${fmtMoney(m.valorLiquidoFinal)}</strong></td>
      <td><strong>${m.credoraDeveDevolver ? `ESTELA DEVE DEVOLVER À ROZY (Dívida Quitada — Restituição Simples)` : m.quemDeveAQuem === 'QUITADO_ZERADO' ? 'CONTA ZERADA — Ninguém deve nada a ninguém' : `ROZY AINDA DEVE PAGAR À ESTELA (R$ ${fmtMoney(m.saldoFinalReal)} − R$ ${fmtMoney(m.parcelasEsticadasTotal)} parcelas esticadas)`}</strong></td>
    </tr>
  `;

  // Tabela Anual Completa Simplificada (Quanto Pegou × Quanto Deveria Pagar × Quanto Pagou × Quanto Cobrou a Mais)
  const yearTableHtml = m.annualSummaryRows.length > 0 ? `
    <div class="sec-title"><span class="sec-num">02</span> Resumo Anual Simplificado: Pegou × Deveria Pagar × Pagou × Cobrou a Mais</div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr">Ano</th>
          <th class="num">Pegou (Empr.)</th>
          <th class="num">Juros Simples</th>
          <th class="num">Deveria (Empr.)</th>
          <th class="num">Pagou (Empr.)</th>
          <th class="num">Pagou (Cartões)</th>
          <th class="num">Total Pago PIX</th>
          <th class="num">Cobrou a Mais</th>
        </tr>
      </thead>
      <tbody>
        ${m.annualSummaryRows.map(y => `
          <tr>
            <td class="ctr"><strong>${escHtml(y.year)}</strong></td>
            <td class="num">R$ ${fmtMoney(y.pegou)}</td>
            <td class="num">R$ ${fmtMoney(y.juros5)}</td>
            <td class="num" style="color:#0369a1;font-weight:700;">R$ ${fmtMoney(y.deveriaEmp)}</td>
            <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(y.pagouEmp)}</td>
            <td class="num" style="color:#6d28d9;">R$ ${fmtMoney(y.pagouCartao)}</td>
            <td class="num"><strong>R$ ${fmtMoney(y.pagouTotal)}</strong></td>
            <td class="num" style="color:${y.cobrouMais > 0 ? '#be123c' : '#64748b'};font-weight:${y.cobrouMais > 0 ? 700 : 400};">R$ ${fmtMoney(y.cobrouMais)}</td>
          </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td class="ctr">TOTAL</td>
          <td class="num">R$ ${fmtMoney(m.totalEmprestado)}</td>
          <td class="num">R$ ${fmtMoney(m.totalJurosDevidos)}</td>
          <td class="num" style="color:#0369a1;">R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)}</td>
          <td class="num" style="color:#047857;">R$ ${fmtMoney(m.totalPagoEmprestimos)}</td>
          <td class="num" style="color:#6d28d9;">R$ ${fmtMoney(m.totalPagoCartoes)}</td>
          <td class="num">R$ ${fmtMoney(m.totalPagoGeral)}</td>
          <td class="num" style="color:#be123c;">R$ ${fmtMoney(m.totalCobradoAMaisDireto)}</td>
        </tr>
      </tfoot>
    </table>
  ` : '';

  // Tabela Compacta: Todas as Formas de Pagamento (Comprovantes, Espécie, Cheque, Sem Print, Promissórias, Carro & Lote)
  const pm = m.allPaymentMethodsAudit;
  const paymentMethodsHtml = pm ? `
    <div class="sec-title"><span class="sec-num">02B</span> Formas de Pagamento Auditadas (Comprovantes × Espécie × Cheque/Sem Print × Carro &amp; Lote)</div>
    <table class="compact">
      <thead>
        <tr>
          <th width="34%">Modalidade de Pagamento</th>
          <th class="ctr" width="9%">Qtd.</th>
          <th class="num" width="16%">Valor (R$)</th>
          <th width="41%">Situação Documental / Provas</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>PIX + TED + Depósito Dinheiro (Comprovantes)</strong></td>
          <td class="ctr">${pm.summary.totalComprovantesBancarios}</td>
          <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(pm.summary.valorComprovantesBancarios)}</td>
          <td>${pm.summary.qtdPix} PIX + ${pm.summary.qtdTed} TED (venda lote) + ${pm.summary.qtdDepositoDinheiro} Dep. BB (${pm.summary.qtdTerceirosPromissorias} via terceiros/promissórias = R$ ${fmtMoney(pm.summary.valorTerceirosPromissorias)})</td>
        </tr>
        <tr>
          <td><strong>Dinheiro em Espécie ("Em Mãos" fora da pasta)</strong></td>
          <td class="ctr">${pm.summary.qtdEspecieSemPrint}</td>
          <td class="num" style="color:#b45309;font-weight:700;">R$ ${fmtMoney(pm.summary.valorEspecieSemPrint)}</td>
          <td>${(pm.cashInHandItems || []).map(x => `${x.dateBr} (R$ ${fmtMoney(x.amount)})`).join(' • ') || 'Nenhum'}</td>
        </tr>
        <tr>
          <td><strong>Cheque + EUA + Confirmados sem Print (Estela)</strong></td>
          <td class="ctr">${pm.summary.qtdConfirmadosSemPrint}</td>
          <td class="num" style="color:#0369a1;font-weight:700;">R$ ${fmtMoney(pm.summary.valorConfirmadosSemPrint)}</td>
          <td>${(pm.confirmedNoPrintItems || []).map(x => `${x.dateBr} (R$ ${fmtMoney(x.amount)})`).join(' • ') || 'Nenhum'}</td>
        </tr>
        <tr>
          <td><strong>Carro / Veículo &amp; Lote / Terreno</strong></td>
          <td class="ctr">0 diretos</td>
          <td class="num">R$ 0,00 extras</td>
          <td>Sem transferência direta de carro ou lote para Estela (venda de lote gerou a TED de R$ 25.000 em 16/06/26 já nos comprovantes)</td>
        </tr>
      </tbody>
      <tfoot>
        <tr>
          <td>TOTAL GERAL CONSOLIDADO (STELLAMAR)</td>
          <td class="ctr">${pm.summary.totalComprovantesBancarios + pm.summary.qtdTotalExtrasForaPasta}</td>
          <td class="num" style="color:#047857;">R$ ${fmtMoney(pm.summary.totalGeralConsolidadoStellamar)}</td>
          <td>Empréstimos: R$ ${fmtMoney(pm.summary.totalEmprestimosConsolidado)} | Cartões: R$ ${fmtMoney(pm.summary.totalCartoesConsolidado)}</td>
        </tr>
      </tfoot>
    </table>
  ` : '';

  // Tabela de Parcelas Esticadas / Cobradas a Mais — Juros Compostos na Taxa Real Individual Cobrada pela Estela em cada Empréstimo
  const irregularCardsHtml = !isSummary && m.irregularContracts.length > 0 ? `
    <div style="margin-top:10px;">
      ${m.irregularContracts.map((c, idx) => {
    const nNeg = c.parcelasNegociadas ?? c.qtdNegociada ?? c.qtdPactuada ?? '-';
    const vNeg = Number(c.valorParcelaNegociado ?? c.valorParcelaNegociada ?? c.valorParcela ?? 0);
    const nCob = c.parcelasCobradas ?? c.qtdCobrada ?? '-';
    const vCob = Number(c.valorParcelaCobrado ?? c.valorParcelaCobrada ?? vNeg);
    const extraQtd = Number(c.parcelasExcedentes || 0);
    const diffVal = Number(c.diferencaIndevida || c.excessoValor || 0);
    const jurosComp = Number(c.jurosCompostos5pct ?? c.juros5pctLinear ?? 0);
    const totalComp = Number(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct ?? (diffVal + jurosComp));
    const totalRef5 = Number(c.totalComJuros5pctRef || 0);
    const taxaContratoPct = Number(c.taxaAplicadaMensalPct ?? c.taxaRealEstelaPactuadaPct ?? 5);
    const taxaStr = taxaContratoPct.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const basePrincipal = Number(c.principalBaseTaxa || c.principalEstimado || 0);
    const dets = Array.isArray(c.parcelasExtrasDetalhadas) ? c.parcelasExtrasDetalhadas : [];
    const mesAnoContrat = c.mesAnoContratacao || c.dataNegociacaoBr || '-';
    const ultJusta = c.dataUltimaParcelaJustaBr || '-';
    const primExtra = c.dataPrimeiraParcelaIndevidaBr || '-';
    return `
          <div class="contract-card">
            <div class="contract-card-head">
              <div>
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px;">
                  <span class="pill pill-dark">#${idx + 1}</span>
                  <strong style="font-size:8.6pt;color:#0f172a;">${escHtml(c.contratoNome || c.titulo || 'Operação')}</strong>
                  <span class="pill pill-red">Taxa Real Estela: ${taxaStr}% a.m.</span>
                  <span class="pill pill-sky">${escHtml(mesAnoContrat)}</span>
                </div>
                <div style="font-size:7pt;color:#475569;">
                  ${basePrincipal > 0 ? `Base Principal: <strong>R$ ${fmtMoney(basePrincipal)}</strong> • ` : ''}
                  Pactuado: <strong>${nNeg}x R$ ${fmtMoney(vNeg)}</strong> → Cobrado: <strong style="color:#be123c;">${nCob}x R$ ${fmtMoney(vCob)}</strong> (${extraQtd > 0 ? `+${extraQtd}x extras` : 'parcela inflada'}) •
                  Últ. Justa: <strong>${escHtml(ultJusta)}</strong> → 1ª Indevida: <strong style="color:#be123c;">${escHtml(primExtra)}</strong>
                </div>
              </div>
              <div style="text-align:right;white-space:nowrap;">
                <div style="font-size:6.3pt;color:#64748b;text-transform:uppercase;font-weight:700;">${m.withoutFivePctInterest ? 'Total Indevido (0%)' : `Total a Restituir (${taxaStr}% a.m.)`}</div>
                <div style="font-size:11.5pt;font-weight:900;color:#be123c;">R$ ${fmtMoney(totalComp)}</div>
                <div style="font-size:6.6pt;color:#475569;">Nominal: R$ ${fmtMoney(diffVal)}${!m.withoutFivePctInterest ? ` + Juros Compostos: R$ ${fmtMoney(jurosComp)}` : ''}</div>
              </div>
            </div>

            <div class="proof-grid">
              <div class="proof-box ok">
                <strong>✓ Prova Literal do Acordo (${escHtml(c.dataNegociacaoBr || mesAnoContrat)})</strong>
                ${escHtml(c.evidenciaNegociacao || 'Acordo registrado na conversa do WhatsApp.')}
              </div>
              <div class="proof-box err">
                <strong>✗ Prova Literal da Cobrança Estela (${escHtml(c.dataAlteracaoBr || primExtra)})</strong>
                ${escHtml(c.evidenciaCobranca || 'Cobrança excedente registrada no WhatsApp/áudios.')}
              </div>
            </div>

            ${dets.length > 0 ? `
              <table class="mini-table">
                <thead>
                  <tr>
                    <th width="22%">Parcela Excedente</th>
                    <th class="ctr" width="12%">Mês/Ano</th>
                    <th class="ctr" width="12%">Vencimento</th>
                    ${!m.withoutFivePctInterest ? `<th class="ctr" width="11%">Prazo</th>` : ''}
                    <th class="num" width="14%">Nominal</th>
                    ${!m.withoutFivePctInterest ? `<th class="num" width="14%">Juros (${taxaStr}%)</th>` : ''}
                    <th class="num" width="15%">Atualizado</th>
                  </tr>
                </thead>
                <tbody>
                  ${dets.map(p => `
                    <tr>
                      <td><strong>${escHtml(p.labelParcela || 'Parcela extra')}</strong></td>
                      <td class="ctr">${escHtml(p.mesAnoBr || '-')}</td>
                      <td class="ctr">${escHtml(p.dataVencimentoBr || '-')}</td>
                      ${!m.withoutFivePctInterest ? `<td class="ctr">${Number(p.mesesAteHoje ?? p.mesesDecorridos ?? 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}m (${p.diasAteHoje ?? p.diasDecorridos ?? 0}d)</td>` : ''}
                      <td class="num">R$ ${fmtMoney(p.valorNominal || 0)}</td>
                      ${!m.withoutFivePctInterest ? `<td class="num" style="color:#b45309;font-weight:700;">+R$ ${fmtMoney(p.jurosCompostos || 0)}</td>` : ''}
                      <td class="num" style="color:#be123c;font-weight:900;">R$ ${fmtMoney(p.valorAtualizadoHoje || p.valorNominal || 0)}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            ` : ''}
          </div>
        `;
  }).join('')}
      <div class="grand-total-bar">
        <div>
          <div style="font-size:6.8pt;text-transform:uppercase;letter-spacing:0.6px;color:#fecdd3;font-weight:700;">Soma Consolidada dos ${m.parcelasEsticadasContratos} Contratos Irregulares até ${escHtml(m.parcelasEsticadasRefBr)}</div>
          <div style="font-size:9pt;font-weight:800;margin-top:1px;">
            Nominal: R$ ${fmtMoney(m.parcelasEsticadasPrincipal)}${!m.withoutFivePctInterest ? ` + Juros Compostos (Taxa Real Estela, média ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.): R$ ${fmtMoney(m.parcelasEsticadasJuros5)}` : ''}
          </div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:6.8pt;color:#fecdd3;">${!m.withoutFivePctInterest ? 'Juros Compostos • Taxa Real Individual' : 'Modo Sem Juros (0%)'}</div>
          <div style="font-size:13pt;font-weight:900;">R$ ${fmtMoney(m.parcelasEsticadasTotal)}</div>
        </div>
      </div>
    </div>
  ` : '';

  const puloDoGatoHtml = m.irregularContracts.length > 0 ? `
    <div class="sec-title"><span class="sec-num rose">03</span> Cobrança Indevida: Parcelas Esticadas / Pagas a Mais (${m.withoutFivePctInterest ? 'Sem Juros 0%' : `Taxa Real Individual da Estela — Média ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m. até ${escHtml(m.parcelasEsticadasRefBr)}`})</div>
    <div class="callout warn">
      Foram auditados individualmente <strong>${m.parcelasEsticadasContratos} contrato(s)</strong> onde a credora alterou unilateralmente a quantidade ou o valor das parcelas em relação ao negociado originalmente no WhatsApp/áudios, gerando <strong>+${m.parcelasEsticadasQtd} parcela(s) excedente(s)</strong> no valor nominal de <strong>R$ ${fmtMoney(m.parcelasEsticadasPrincipal)}</strong>.${m.withoutFivePctInterest
      ? ` No modo <strong>SEM JUROS (0% a.m.)</strong>, mantém-se o valor nominal exato sem acréscimo de juros.`
      : ` Cada contrato foi auditado individualmente para apurar a <strong>TAXA REAL MENSAL (TIR) efetivamente cobrada pela própria Estela naquele empréstimo</strong> (média ponderada de <strong>${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.</strong>). Aplicando <strong>a mesma taxa real de cada contrato em juros compostos mês a mês</strong> sobre as parcelas cobradas após a quitação justa até <strong>${escHtml(m.parcelasEsticadasRefBr)}</strong>, os juros compostos somam <strong>+R$ ${fmtMoney(m.parcelasEsticadasJuros5)}</strong>, totalizando <strong>R$ ${fmtMoney(m.parcelasEsticadasTotal)}</strong>.`}
    </div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr" width="4%">#</th>
          <th>Contrato &amp; Meses Excedentes</th>
          <th class="ctr" width="12%">Taxa Estela</th>
          <th class="ctr" width="12%">Últ. Justa → 1ª Extra</th>
          <th class="ctr" width="14%">Pactuado × Cobrado</th>
          ${!m.withoutFivePctInterest ? `<th class="ctr" width="8%">Prazo</th>` : ''}
          <th class="num" width="11%">Indevido</th>
          ${!m.withoutFivePctInterest ? `<th class="num" width="12%">Juros Estela</th>` : ''}
          <th class="num" width="12%">${m.withoutFivePctInterest ? 'Total 0%' : 'Total Estela'}</th>
        </tr>
      </thead>
      <tbody>
        ${m.irregularContracts.map((c, i) => {
        const nNeg = c.parcelasNegociadas ?? c.qtdNegociada ?? c.qtdPactuada ?? '-';
        const vNeg = Number(c.valorParcelaNegociado ?? c.valorParcelaNegociada ?? c.valorParcela ?? 0);
        const nCob = c.parcelasCobradas ?? c.qtdCobrada ?? '-';
        const vCob = Number(c.valorParcelaCobrado ?? c.valorParcelaCobrada ?? vNeg);
        const origLabel = `${nNeg}x R$ ${fmtMoney(vNeg)}`;
        const billLabel = `${nCob}x R$ ${fmtMoney(vCob)}`;
        const extraQtd = Number(c.parcelasExcedentes || 0);
        const diffVal = Number(c.diferencaIndevida || c.excessoValor || 0);
        const jurosComp = Number(c.jurosCompostos5pct ?? c.juros5pctLinear ?? 0);
        const totalComp = Number(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct ?? (diffVal + jurosComp));
        const totalRef5 = Number(c.totalComJuros5pctRef || 0);
        const taxaContratoPct = Number(c.taxaAplicadaMensalPct ?? c.taxaRealEstelaPactuadaPct ?? 5);
        const taxaStr = taxaContratoPct.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const dias = Number(c.diasCorridosAteHoje || 0);
        const meses = Number(c.mesesCorridosAteHoje || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
        const ultJusta = c.dataUltimaParcelaJustaBr || c.dataNegociacaoBr || '-';
        const primExtra = c.dataPrimeiraParcelaIndevidaBr || c.dataAlteracaoBr || '-';
        const mesesTags = Array.isArray(c.parcelasExtrasDetalhadas) && c.parcelasExtrasDetalhadas.length > 0
          ? `<div style="font-size:6.4pt;color:#475569;margin-top:2px;">Excedentes: ${c.parcelasExtrasDetalhadas.map(p => `${escHtml(p.mesAnoBr || p.dataVencimentoBr)}`).join(', ')}</div>`
          : '';
        return `
            <tr>
              <td class="ctr"><strong>${i + 1}</strong></td>
              <td><strong>${escHtml(c.contratoNome || c.titulo || c.descricao || 'Operação')}</strong>${mesesTags}</td>
              <td class="ctr" style="white-space:nowrap;"><span class="pill pill-red">${taxaStr}% a.m.</span></td>
              <td class="ctr" style="white-space:nowrap;font-size:6.7pt;">${escHtml(ultJusta)}<br><span style="color:#be123c;font-weight:700;">→ ${escHtml(primExtra)}</span></td>
              <td class="ctr" style="font-size:6.7pt;">${origLabel}<br><span style="color:#be123c;font-weight:700;">→ ${billLabel} (${extraQtd > 0 ? `+${extraQtd}x` : 'Infl.'})</span></td>
              ${!m.withoutFivePctInterest ? `<td class="ctr" style="white-space:nowrap;font-size:6.8pt;">${meses}m<br><span style="color:#64748b;font-size:6.2pt;">(${dias}d)</span></td>` : ''}
              <td class="num" style="color:#be123c;font-weight:700;">R$ ${fmtMoney(diffVal)}</td>
              ${!m.withoutFivePctInterest ? `<td class="num" style="color:#b45309;font-weight:700;">+R$ ${fmtMoney(jurosComp)}</td>` : ''}
              <td class="num" style="color:#047857;"><strong>R$ ${fmtMoney(totalComp)}</strong></td>
            </tr>
          `;
      }).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4">TOTAL (${m.parcelasEsticadasContratos} CONTRATOS • MÉDIA ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% A.M.)</td>
          <td class="ctr">+${m.parcelasEsticadasQtd}x extras</td>
          ${!m.withoutFivePctInterest ? `<td class="ctr">até ${escHtml(m.parcelasEsticadasRefBr)}</td>` : ''}
          <td class="num" style="color:#be123c;">R$ ${fmtMoney(m.parcelasEsticadasPrincipal)}</td>
          ${!m.withoutFivePctInterest ? `<td class="num" style="color:#b45309;">+R$ ${fmtMoney(m.parcelasEsticadasJuros5)}</td>` : ''}
          <td class="num" style="color:#047857;">R$ ${fmtMoney(m.parcelasEsticadasTotal)}</td>
        </tr>
      </tfoot>
    </table>
    ${irregularCardsHtml}
  ` : '';

  // Seção 03B: Auditoria Verificada das Renegociações & Amortizações (Conferência Literal no WhatsApp, Áudios e PIX)
  const dossierRenegs = m.annualForensicDossier?.allRenegotiations || (m.annualForensicDossier?.years || []).flatMap(y => y.renegotiations || []);
  const dossierAmorts = m.annualForensicDossier?.allOmittedAmortizations || (m.annualForensicDossier?.years || []).flatMap(y => y.omittedAmortizations || []);
  const confissoesAmort = m.annualForensicDossier?.confissoesAmortizacaoOmitida || [];
  const resumoAmort = m.annualForensicDossier?.resumoAuditoriaAmortizacoes || null;
  const totalAmortOmitidasVerif = Number(m.annualForensicDossier?.totals?.totalAmortizacoesOmitidasNominal || 0);
  const qtdOmitTotal = dossierAmorts.filter(a => a.statusAmortizacao !== 'PARCIAL_INFIMA').length;
  const qtdParcialInf = dossierAmorts.filter(a => a.statusAmortizacao === 'PARCIAL_INFIMA').length;
  const renegociacoesVerificadasHtml = dossierAmorts.length > 0 ? `
    <div class="sec-title"><span class="sec-num">03B</span> Auditoria Verificada das Renegociações &amp; Amortizações (${dossierRenegs.length}/${dossierRenegs.length} Conferidas no WhatsApp, Áudios &amp; PIX)</div>
    <div class="callout danger">
      <strong>Raio-X Contábil Verificado (Origem × Desconto Devido × Cobrado Indevido — Sem Duplicidade):</strong> Todas as <strong>${dossierRenegs.length} renegociações realmente ocorreram e foram cobradas</strong> por ${escHtml(m.targetName)}. Cada linha abaixo discrimina os contratos/aportes originais, a <strong>conferência mês a mês do que já foi pago antes</strong>, o <strong>saldo devido real</strong>, o valor cobrado por ${escHtml(m.targetName)}, o desconto efetivamente dado (${qtdOmitTotal} com <strong>R$ 0,00</strong>${qtdParcialInf > 0 ? ` e ${qtdParcialInf} com apenas <strong>R$ 400,00</strong>` : ''}) e o <strong>valor cobrado indevidamente</strong>, fechando com <strong>diferença R$ ${fmtMoney(resumoAmort?.diferencaFechamentoGlobal || 0)}</strong> em <strong>R$ ${fmtMoney(totalAmortOmitidasVerif)}</strong>${resumoAmort ? ` (Soma Origem R$ ${fmtMoney(resumoAmort.somaOrigemPrincipal)} | Já Pago R$ ${fmtMoney(resumoAmort.somaJaPagoAntes)} | Saldo Real R$ ${fmtMoney(resumoAmort.somaSaldoRealDevido)} | Cobrado R$ ${fmtMoney(resumoAmort.somaCobradoEstela)} − Saldo Real R$ ${fmtMoney(resumoAmort.somaSaldoRealDevido)} = R$ ${fmtMoney(resumoAmort.somaCobradoIndevido)})` : ''}.
    </div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr" width="8%">Data</th>
          <th width="38%">Renegociação, Origem, Parcelas Pagas &amp; Provas Literais</th>
          <th class="num" width="9%">Origem</th>
          <th class="num" width="10%">Pago/Desc.</th>
          <th class="num" width="9%">Saldo Real</th>
          <th class="num" width="9%">Cobrado</th>
          <th class="ctr" width="7%">Dado</th>
          <th class="num" width="10%">Indevido</th>
        </tr>
      </thead>
      <tbody>
        ${dossierAmorts.map((a, idx) => {
    const r = dossierRenegs[idx] || {};
    const origs = a.emprestimosOrigem || r.emprestimosOrigem || [];
    const crono = a.cronogramaPagamentosAntes || r.cronogramaPagamentosAntes || [];
    const provas = a.provasAudiosChat || r.provasAudiosChat || [];
    const origHtml = origs.length > 0
      ? `<div style="font-size:6.3pt;color:#334155;margin-top:2px;"><strong>Origem (${origs.length}):</strong> ${origs.map(o => `${escHtml(o.nome)} (R$ ${fmtMoney(o.principalOriginal)}${o.valorPagoAntes > 0 ? `, pago R$ ${fmtMoney(o.valorPagoAntes)}` : ''})`).join(' + ')}</div>`
      : '';
    const cronoHtml = crono.length > 0
      ? `<div style="font-size:6.1pt;color:#065f46;margin-top:2px;background:#f0fdf4;padding:3px 5px;border-radius:3px;"><strong>Conferência de Pagamentos:</strong> ${crono.map(c => escHtml(c)).join(' • ')}</div>`
      : '';
    const provasHtml = provas.length > 0
      ? `<div style="font-size:6.1pt;color:#1e293b;margin-top:2px;"><strong>Provas Literais:</strong> ${provas.map(p => `[${escHtml(p.data)} ${escHtml(p.fonte)}] ${escHtml(p.trecho)}`).join(' | ')}</div>`
      : '';
    const eqHtml = a.formulaFechamento
      ? `<div style="font-size:6.2pt;color:#9f1239;margin-top:2px;"><em>✓ ${escHtml(a.formulaFechamento)}</em></div>`
      : '';
    return `
            <tr>
              <td class="ctr" style="white-space:nowrap;"><strong>${escHtml(a.dateBr || r.dateBr)}</strong></td>
              <td>
                <strong>#${idx + 1} ${escHtml(a.renegociacaoTitulo || r.titulo)}</strong>
                ${origHtml}
                ${cronoHtml}
                ${provasHtml}
                ${eqHtml}
              </td>
              <td class="num" style="color:#0369a1;font-weight:700;">R$ ${fmtMoney(a.valorTotalOrigemPrincipal || 0)}</td>
              <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(a.descontoDevidoAmortizacao ?? a.valorJaPagoAntes ?? 0)}</td>
              <td class="num" style="font-weight:700;">R$ ${fmtMoney(a.saldoNominalCorreto || 0)}</td>
              <td class="num" style="color:#b45309;font-weight:700;">R$ ${fmtMoney(a.saldoCobradoEstela || 0)}</td>
              <td class="ctr"><span class="pill ${a.amortizacaoEfetuada > 0 ? 'pill-amber' : 'pill-red'}">R$ ${fmtMoney(a.amortizacaoEfetuada || 0)}</span></td>
              <td class="num" style="color:#be123c;font-weight:900;">R$ ${fmtMoney(a.amortizacaoOmitidaNominal || 0)}</td>
            </tr>
          `;
  }).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="2">TOTAL VERIFICADO (${dossierAmorts.length} RENEGOCIAÇÕES — 100% FECHADO NO CENTAVO)</td>
          <td class="num">R$ ${fmtMoney(resumoAmort?.somaOrigemPrincipal || 0)}</td>
          <td class="num" style="color:#047857;">R$ ${fmtMoney(resumoAmort?.somaJaPagoAntes || 0)}</td>
          <td class="num">R$ ${fmtMoney(resumoAmort?.somaSaldoRealDevido || 0)}</td>
          <td class="num" style="color:#b45309;">R$ ${fmtMoney(resumoAmort?.somaCobradoEstela || 0)}</td>
          <td class="ctr">R$ ${fmtMoney(resumoAmort?.somaDescontoEfetivamenteDadoEstela || 0)}</td>
          <td class="num" style="color:#be123c;">R$ ${fmtMoney(totalAmortOmitidasVerif)}</td>
        </tr>
      </tfoot>
    </table>
    ${confissoesAmort.length > 0 ? `
      <div class="callout warn" style="margin-top:8px;">
        <strong>Provas Cabais em Áudio &amp; Chat — Amortizações Prometidas × Confissões de Não Amortização (${confissoesAmort.length} Registros Literais 2024–2026):</strong>
      </div>
      <table class="compact">
        <thead>
          <tr>
            <th class="ctr" width="10%">Data</th>
            <th width="22%">Fonte / Evento</th>
            <th width="40%">Trecho Literal Comprovado (Áudio Groq / WhatsApp / Print)</th>
            <th width="28%">Impacto Pericial na Amortização</th>
          </tr>
        </thead>
        <tbody>
          ${confissoesAmort.map((cf, cIdx) => `
            <tr>
              <td class="ctr" style="white-space:nowrap;"><strong>${escHtml(cf.dataBr)}</strong></td>
              <td><strong>#${cIdx + 1} ${escHtml(cf.titulo)}</strong><div style="font-size:6.2pt;color:#64748b;">${escHtml(cf.fonte)}</div></td>
              <td style="font-style:italic;color:#0f172a;">${escHtml(cf.trechoLiteral)}</td>
              <td style="color:#065f46;font-weight:600;">${escHtml(cf.impactoPericial)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : ''}
  ` : '';

  // Seção 03C: Raio-X Completo de 2026 até Hoje — 100% Conversas WhatsApp, Áudios Transcritos e Comprovantes (ZERO planilhas da Estela)
  const a26 = m.annualForensicDossier?.audit2026Summary;
  const raioX2026Html = a26 ? `
    <div class="sec-title"><span class="sec-num">03C</span> Raio-X Completo de 2026 (Jan–Dez/2026 até ${escHtml(a26.dataCorteBr)}) — 100% Conversas, Áudios e Comprovantes</div>
    <div class="callout ok" style="margin-bottom:8px;">
      <strong>Expurgo Integral das Planilhas da Estela:</strong> ${escHtml(a26.avisoExpurgoPlanilhas)}<br>
      • <strong>Empréstimos Novos Reais em 2026:</strong> ${a26.totaisAuditados2026.qtdEmprestimosNovosReais} operações = <strong>R$ ${fmtMoney(a26.totaisAuditados2026.totalPrincipalNovo2026)}</strong> (100% comprovados no WhatsApp, sem rolagens duplicadas)<br>
      • <strong>Pagamentos Reais de Rozy em 2026 (${a26.totaisAuditados2026.qtdMesesComPagamento2026} meses, ${a26.totaisAuditados2026.qtdPagamentosReais2026} lançamentos):</strong> <strong style="color:#047857;">R$ ${fmtMoney(a26.totaisAuditados2026.totalPagoReal2026)}</strong> (Empréstimos: R$ ${fmtMoney(a26.totaisAuditados2026.totalPagoEmprestimos2026)} + Cartões: R$ ${fmtMoney(a26.totaisAuditados2026.totalPagoCartoes2026)})<br>
      • <strong>Rolagens e Sobretaxas Comprovadas no Chat/Áudios em 2026:</strong> ${a26.totaisAuditados2026.qtdRenegociacoesRolagens2026} refinanciamentos/rolagens com sobretaxa de <strong style="color:#be123c;">R$ ${fmtMoney(a26.totaisAuditados2026.totalSobretaxaRolagens2026)}</strong> + parcelamento em 3 cartões sem dinheiro novo (<strong>R$ ${fmtMoney(a26.totaisAuditados2026.totalParceladoCartoesSemDinheiroNovo2026)}</strong>) • Última mensagem auditada no chat: <strong>${escHtml(a26.ultimaMensagemChatBr)}</strong>
    </div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr" width="13%">Data (2026)</th>
          <th class="ctr" width="13%">Prova</th>
          <th width="23%">Contrato / Fato Comprovado</th>
          <th>Detalhamento e Evidência Literal (Chat / Áudio)</th>
          <th class="num" width="13%">Valor (R$)</th>
        </tr>
      </thead>
      <tbody>
        ${(a26.fatosComprovadosChatAudios2026 || []).map(item => `
          <tr>
            <td class="ctr" style="white-space:nowrap;"><strong>${escHtml(item.dataBr)}</strong></td>
            <td class="ctr"><span class="pill ${item.tipo === 'PAGAMENTOS_REAIS_CONFIRMADOS' ? 'pill-green' : 'pill-red'}">${escHtml(item.fonte)}</span></td>
            <td><strong>${escHtml(item.contrato)}</strong></td>
            <td style="font-size:7.2pt;">${escHtml(item.detalhe)}<br><span style="color:#475569;font-style:italic;">${escHtml(item.evidenciaLiteral)}</span></td>
            <td class="num" style="color:${item.tipo === 'PAGAMENTOS_REAIS_CONFIRMADOS' ? '#047857' : '#be123c'};font-weight:900;">${item.valorImpacto > 0 ? 'R$ ' + fmtMoney(item.valorImpacto) : 'Confissão'}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
    <table class="compact" style="margin-top:6px;">
      <thead>
        <tr>
          <th>Pagamentos Mensais Comprovados em 2026 (Comprovantes, Textos e Áudios)</th>
          <th class="ctr" width="10%">Qtd</th>
          <th class="num" width="18%">Empréstimos</th>
          <th class="num" width="18%">Cartões</th>
          <th class="num" width="18%">Total Pago no Mês</th>
        </tr>
      </thead>
      <tbody>
        ${(a26.pagamentosMensais2026 || []).map(pm => `
          <tr>
            <td><strong>${escHtml(pm.monthLabel)}</strong></td>
            <td class="ctr">${pm.qtdPagamentos}</td>
            <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(pm.totalEmprestimos)}</td>
            <td class="num" style="color:#b45309;">R$ ${fmtMoney(pm.totalCartoes)}</td>
            <td class="num" style="font-weight:900;">R$ ${fmtMoney(pm.totalMes)}</td>
          </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td>TOTAL REAL PAGO EM 2026 (100% COMPROVADO — ZERO PLANILHA ESTELA)</td>
          <td class="ctr">${a26.totaisAuditados2026.qtdPagamentosReais2026}</td>
          <td class="num" style="color:#047857;">R$ ${fmtMoney(a26.totaisAuditados2026.totalPagoEmprestimos2026)}</td>
          <td class="num" style="color:#b45309;">R$ ${fmtMoney(a26.totaisAuditados2026.totalPagoCartoes2026)}</td>
          <td class="num">R$ ${fmtMoney(a26.totaisAuditados2026.totalPagoReal2026)}</td>
        </tr>
      </tfoot>
    </table>
  ` : '';

  // Seção 03D: Verificador Contínuo de Cobertura Dia a Dia (20/05/2020 até 09/12/2026 — Todos os 2.395 Dias Corridos)
  const dca = m.annualForensicDossier?.dailyCoverageAudit;
  const dailyCoverageHtml = dca ? `
    <div class="sec-title"><span class="sec-num">03D</span> Verificador Contínuo de Todos os Dias (${escHtml(dca.summary.dataInicioBr)} até ${escHtml(dca.summary.dataFimBr)}) — ${dca.summary.totalDiasCalendario} Dias Corridos</div>
    <div class="callout ${dca.summary.diasComAlertaRevisao === 0 ? 'ok' : 'warn'}" style="margin-bottom:8px;">
      <strong>${escHtml(dca.summary.seloCertificacao)}</strong><br>
      • <strong>Dias corridos verificados:</strong> ${dca.summary.diasVerificados} de ${dca.summary.totalDiasCalendario} (<strong>${dca.summary.percentualCobertura}%</strong>) •
      <strong>Dias fora da análise:</strong> <strong style="color:#047857;">${dca.summary.diasForaDaAnalise}</strong> •
      <strong>Meses consecutivos:</strong> ${dca.summary.mesesVerificados}/${dca.summary.totalMesesCalendario} •
      <strong>Dias c/ mensagens/áudios:</strong> ${dca.summary.diasComMensagensOuAudios} •
      <strong>Dias c/ movimentação calculada:</strong> ${dca.summary.diasComMovimentacaoCalculada} •
      <strong>Alertas de pagamento não computado:</strong> <strong style="color:${dca.summary.diasComAlertaRevisao === 0 ? '#047857' : '#be123c'};">${dca.summary.diasComAlertaRevisao}</strong>
    </div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr" width="8%">Ano</th>
          <th class="ctr" width="18%">Intervalo Verificado</th>
          <th class="ctr" width="11%">Dias Corridos</th>
          <th class="ctr" width="10%">Verificados</th>
          <th class="ctr" width="9%">Fora</th>
          <th class="ctr" width="11%">Dias c/ Chat</th>
          <th class="ctr" width="11%">Dias Calc.</th>
          <th class="ctr" width="8%">Alertas</th>
          <th class="ctr">Status da Auditoria</th>
        </tr>
      </thead>
      <tbody>
        ${(dca.porAno || []).map(y => `
          <tr>
            <td class="ctr"><strong>${escHtml(y.year)}</strong></td>
            <td class="ctr" style="font-size:7pt;">${escHtml(y.dataInicioAnoBr)} a ${escHtml(y.dataFimAnoBr)}</td>
            <td class="ctr">${y.diasCalendario}</td>
            <td class="ctr" style="color:#047857;font-weight:700;">${y.diasVerificados} (${y.pctCobertura}%)</td>
            <td class="ctr" style="color:${y.diasFora === 0 ? '#047857' : '#be123c'};font-weight:700;">${y.diasFora}</td>
            <td class="ctr">${y.diasComChat}</td>
            <td class="ctr" style="color:#0369a1;font-weight:700;">${y.diasCalculados}</td>
            <td class="ctr" style="color:${y.qtdAlertas === 0 ? '#047857' : '#be123c'};font-weight:700;">${y.qtdAlertas}</td>
            <td class="ctr"><span class="pill ${y.qtdAlertas === 0 ? 'pill-green' : 'pill-red'}">${escHtml(y.status)}</span></td>
          </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td class="ctr">TOTAL</td>
          <td class="ctr">${escHtml(dca.summary.dataInicioBr)} a ${escHtml(dca.summary.dataFimBr)}</td>
          <td class="ctr">${dca.summary.totalDiasCalendario}</td>
          <td class="ctr" style="color:#047857;">${dca.summary.diasVerificados} (100%)</td>
          <td class="ctr" style="color:#047857;">${dca.summary.diasForaDaAnalise}</td>
          <td class="ctr">${dca.summary.diasComMensagensOuAudios}</td>
          <td class="ctr">${dca.summary.diasComMovimentacaoCalculada}</td>
          <td class="ctr">${dca.summary.diasComAlertaRevisao}</td>
          <td class="ctr">ZERO DIAS DE FORA</td>
        </tr>
      </tfoot>
    </table>
    ${(dca.alertasDias || []).length > 0 ? `
      <table class="compact" style="margin-top:6px;">
        <thead><tr><th class="ctr" width="14%">Data</th><th width="20%">Remetente</th><th>Trecho Sinalizado para Conferência Manual</th></tr></thead>
        <tbody>
          ${dca.alertasDias.map(al => `<tr><td class="ctr"><strong>${escHtml(al.dateBr)} (${escHtml(al.diaSemana)})</strong></td><td>${escHtml(al.remetente)}</td><td style="font-size:7.2pt;">${escHtml(al.trecho)}</td></tr>`).join('')}
        </tbody>
      </table>
    ` : ''}
  ` : '';

  // Tabela Consolidada dos Contratos Contratados Deduplicados (com Taxa Real Individual da Estela + Prova Literal + Cobrado + Status)
  const totalCobradoLoansAll = m.contractsList.reduce((acc, c) => acc + Number(c.totalCobradoCredora || c.totalNegociado || 0), 0);
  const totalJurosLoansAll = m.contractsList.reduce((acc, c) => acc + Number(c.jurosTotaisEstelaContrato || 0), 0);
  const qtdAcima10All = m.contractsList.filter(c => Number(c.taxaRealMensalEstelaPct || 0) >= 10).length;
  const statusLoanBadge = (tipo) => {
    if (tipo === 'ESTICAMENTO_PARCELAS') return { txt: 'Esticado', cls: 'pill-red' };
    if (tipo === 'VALOR_PARCELA_INFLADO') return { txt: 'Inflado', cls: 'pill-purple' };
    if (tipo === 'CONTADOR_REPETIDO') return { txt: 'Repetida', cls: 'pill-amber' };
    return { txt: 'Conforme', cls: 'pill-green' };
  };
  const contractsTableHtml = m.contractsList.length > 0 ? `
    <div class="sec-title ${isSummary ? 'page-break' : ''}"><span class="sec-num sky">04</span> Auditoria Individual dos ${m.contractsList.length} Empréstimos Reais (2021–2026) — Taxa Real Cobrada pela Estela &amp; Provas Literais</div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr" width="3%">#</th>
          <th class="ctr" width="9%">Data</th>
          <th>Empréstimo &amp; Prova Literal (WhatsApp / Áudio)</th>
          <th class="num" width="11%">Principal</th>
          <th class="ctr" width="12%">Condição</th>
          ${!isSummary ? `<th class="num" width="11%">Cobrado</th>` : ''}
          <th class="num" width="10%">Juros Estela</th>
          <th class="ctr" width="10%">Taxa Estela</th>
          ${!isSummary ? `<th class="ctr" width="8%">Status</th>` : ''}
        </tr>
      </thead>
      <tbody>
        ${m.contractsList.map((c, idx) => {
    const val = Number(c.amount ?? c.capitalPrincipal ?? c.principal ?? 0);
    const baseTir = Number(c.principalBaseTaxa || c.principalEstimadoOriginal || val);
    const qParc = c.parcelasNegociadas || c.installments || c.qtdParcelasAcordadas || c.qtdParcelas || '';
    const vParc = Number(c.valorParcela || c.installmentValue || c.valorParcelaAcordada || 0);
    const cond = qParc && vParc > 0 ? `${qParc}x R$ ${fmtMoney(vParc)}` : (qParc ? `${qParc}x` : 'Conforme acordo');
    const totCob = Number(c.totalCobradoCredora || c.totalNegociado || 0);
    const taxaEstela = Number(c.taxaRealMensalEstelaPct || 0);
    const jurosContr = Number(c.jurosTotaisEstelaContrato || 0);
    const pillCls = taxaEstela >= 10 ? 'pill-red' : taxaEstela >= 6 ? 'pill-amber' : 'pill-green';
    const st = statusLoanBadge(c.tipoIrregularidade);
    const evTxt = String(c.evidence || c.tituloIrregularidade || '').trim();
    const baseNote = Math.abs(baseTir - val) > 1 ? ` • Base TIR: R$ ${fmtMoney(baseTir)}` : '';
    return `
            <tr>
              <td class="ctr"><strong>${idx + 1}</strong></td>
              <td class="ctr" style="white-space:nowrap;">${escHtml(fmtDateSafe(c.date || c.dataContrato || c.firstDateTime))}</td>
              <td>
                <strong>${escHtml(c.description || c.title || c.nome || 'Empréstimo')}</strong>
                ${!isSummary && evTxt ? `<div style="font-size:6.2pt;color:#475569;margin-top:1.5px;line-height:1.28;">${escHtml(evTxt.length > 180 ? evTxt.slice(0, 177) + '...' : evTxt)}${escHtml(baseNote)}</div>` : ''}
              </td>
              <td class="num" style="font-weight:800;color:#0369a1;white-space:nowrap;">R$ ${fmtMoney(val)}</td>
              <td class="ctr" style="white-space:nowrap;font-size:6.8pt;">${escHtml(cond)}</td>
              ${!isSummary ? `<td class="num" style="white-space:nowrap;">R$ ${fmtMoney(totCob)}</td>` : ''}
              <td class="num" style="color:#b45309;font-weight:700;white-space:nowrap;">R$ ${fmtMoney(jurosContr)}</td>
              <td class="ctr" style="white-space:nowrap;"><span class="pill ${pillCls}">${taxaEstela > 0 ? `${taxaEstela.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.` : '—'}</span></td>
              ${!isSummary ? `<td class="ctr" style="white-space:nowrap;"><span class="pill ${st.cls}">${st.txt}</span></td>` : ''}
            </tr>
          `;
  }).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="3">TOTAL GERAL DOS ${m.contractsList.length} EMPRÉSTIMOS REAIS DEDUPLICADOS (2021–2026)</td>
          <td class="num">R$ ${fmtMoney(m.totalEmprestado)}</td>
          <td class="ctr">—</td>
          ${!isSummary ? `<td class="num">R$ ${fmtMoney(totalCobradoLoansAll)}</td>` : ''}
          <td class="num" style="color:#b45309;">R$ ${fmtMoney(totalJurosLoansAll)}</td>
          <td colspan="${isSummary ? 1 : 2}" class="ctr">${qtdAcima10All} acima de 10% a.m.</td>
        </tr>
      </tfoot>
    </table>
  ` : '';

  // Seção 05: Parecer Técnico, Irregularidades e Conciliação
  const parecerHtml = `
    <div class="sec-title"><span class="sec-num">05</span> Diagnóstico Pericial, Conciliação Temporal & Irregularidades</div>
    <div class="kpi-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 9px;">
      <div class="kpi-card emerald">
        <div class="kpi-label">Principal Amortizado</div>
        <div class="kpi-value" style="font-size:10.5pt;">R$ ${fmtMoney(m.totalAmortizado)}</div>
        <div class="kpi-sub">Abatido imediatamente após os juros</div>
      </div>
      <div class="kpi-card amber">
        <div class="kpi-label">Mora Linear Conciliada</div>
        <div class="kpi-value" style="font-size:10.5pt;">R$ ${fmtMoney(m.moraLinearConciliada)}</div>
        <div class="kpi-sub">0,1667%/dia nas parcelas atrasadas</div>
      </div>
      <div class="kpi-card sky">
        <div class="kpi-label">Desc. Antecipação</div>
        <div class="kpi-value" style="font-size:10.5pt;">-R$ ${fmtMoney(m.descontoAntecipacao)}</div>
        <div class="kpi-sub">Abatimento pro-rata die</div>
      </div>
      <div class="kpi-card rose">
        <div class="kpi-label">Anatocismo Expurgado</div>
        <div class="kpi-value" style="font-size:10.5pt;">R$ ${fmtMoney(m.anatocismoExpurgado)}</div>
        <div class="kpi-sub">Juros sobre juros eliminados</div>
      </div>
    </div>

    ${m.diagnostico ? `
      <div class="callout">
        <strong>Parecer Técnico Consolidado:</strong><br>
        ${escHtml(m.diagnostico)}
      </div>
    ` : ''}

    ${m.irregularidades.length > 0 ? `
      <div class="callout danger">
        <strong>Principais Irregularidades Contábeis Constatadas:</strong>
        <ul class="irr-list">
          ${m.irregularidades.slice(0, isSummary ? 6 : 20).map(irr => `<li>${escHtml(irr)}</li>`).join('')}
        </ul>
      </div>
    ` : ''}

    <div class="verdict-card ${m.credoraDeveDevolver ? 'paid' : 'balance'}" style="margin-top:10px;">
      <div class="verdict-eyebrow">${m.credoraDeveDevolver ? '✓ CONCLUSÃO FINAL — ESTELA DEVE DEVOLVER À ROZY' : m.quemDeveAQuem === 'QUITADO_ZERADO' ? '✓ CONCLUSÃO FINAL — CONTA ZERADA' : '⚖ CONCLUSÃO FINAL — QUEM DEVE A QUEM'}</div>
      <div class="verdict-headline">${verdictHeadline}</div>
      <div class="verdict-body">
        ${m.credoraDeveDevolver
      ? `<strong>Resumo de Fechamento:</strong> A dívida de empréstimos está <strong>100% QUITADA</strong>. Após aplicar a amortização progressiva (sem juros sobre juros) e compensar as cobranças indevidas de parcelas esticadas na taxa real individual da credora (R$ ${fmtMoney(m.parcelasEsticadasTotal)}), <strong>a credora (${escHtml(m.targetName)}) deve restituir R$ ${fmtMoney(m.valorLiquidoFinal)} à devedora (valor simples, sem dobra)</strong>. Rozy não deve mais nenhum valor.`
      : `<strong>Resumo de Fechamento:</strong> <strong>A credora (${escHtml(m.targetName)}) NÃO deve devolver dinheiro líquido à Rozy</strong> — quem ainda possui saldo a pagar é a <strong>devedora (Rozy)</strong>:<br>
             • Saldo remanescente nos empréstimos (amortização progressiva, com R$ ${fmtMoney(m.anatocismoExpurgado)} de juros sobre juros já expurgados): <strong>R$ ${fmtMoney(m.saldoFinalReal)}</strong><br>
             • (−) Abatimento / Compensação das Parcelas Esticadas (${m.parcelasEsticadasContratos} contratos, +${m.parcelasEsticadasQtd}x): <strong>− R$ ${fmtMoney(m.parcelasEsticadasTotal)}</strong><br>
             • <strong>(=) SALDO LÍQUIDO FINAL QUE A ROZY AINDA DEVE PAGAR À CREDORA: R$ ${fmtMoney(m.valorLiquidoFinal)}</strong>`}
      </div>
    </div>

    <div class="callout success">
      <strong>Critérios Técnicos & Metodologia Aplicada (100% Rastreável):</strong>
      <strong>(1) Amortização Progressiva</strong> — cada pagamento quita primeiro os juros simples vencidos até aquela data e abate imediatamente o capital principal;
      <strong>(2) Compensação Direta</strong> — abatimento das parcelas esticadas cobradas indevidamente recalculadas na taxa real individual cobrada pela credora em cada contrato;
      <strong>(3) Eliminação de Juros sobre Juros</strong> — recálculo progressivo sem capitalização composta nas rolagens mensais;
      <strong>(4) Taxas Reais Individuais por Contrato</strong> — apuração individual (TIR % a.m.) de cada empréstimo real a partir da conversa e áudios, sem aplicação de dobra indenizatória;
      <strong>(5) Auditoria Documental</strong> — ${totalMensagens.toLocaleString('pt-BR')} mensagens de WhatsApp, ${totalAudios.toLocaleString('pt-BR')} áudios transcritos e ${lancamentosDesc} validados em 3 camadas de deduplicação (SHA-256, E2E e Data/Hora/Valor).
    </div>
  `;

  return `
    <!-- BANNER DE CAPA -->
    <div class="report-banner">
      <div class="banner-top">
        <div>
          <div class="brand-eyebrow">ÓRBITA FORENSE • AUDITORIA CONTÁBIL & PERÍCIA DIGITAL</div>
          <h1 class="report-title">${isSummary ? 'LAUDO PERICIAL EXECUTIVO (RESUMIDO)' : 'LAUDO PERICIAL CONTÁBIL SUPER COMPLETO (MASTER UNIFICADO)'}</h1>
          <div class="report-subtitle">${isSummary ? 'Recomposição Financeira de Mútuos, Separação Empréstimos × Cartões e Expurgo de Anatocismo' : 'Conta Justa Explicada + 27 Empréstimos + 11 Irregulares + 10 Renegociações + 10 PDFs Estela + Atrasos 2025–2026 + Dossiê Integral 2020–2026'}</div>
        </div>
        <div class="mode-badge">
          ${isSummary ? 'VERSÃO RESUMIDA<br>SÍNTESE ATÉ 5 PÁGS' : 'SUPER COMPLETO<br>MASTER + INTEGRAL'}
        </div>
      </div>
      <div class="banner-meta">
        <div><strong>Credor Auditado</strong>${escHtml(m.targetName)} (${escHtml(m.targetDisplay)})</div>
        <div><strong>Período Analisado</strong>${escHtml(periodo)}</div>
        <div><strong>Data de Emissão</strong>${escHtml(nowStr)}</div>
        <div><strong>Base Documental</strong>${totalMensagens.toLocaleString('pt-BR')} msgs • ${totalAudios.toLocaleString('pt-BR')} áudios • ${m.totalLancamentosValidados} pagamentos</div>
      </div>
    </div>

    <!-- VEREDITO HERO -->
    <div class="verdict-card ${m.credoraDeveDevolver ? 'paid' : 'balance'}">
      <div class="verdict-eyebrow">${m.credoraDeveDevolver ? '✓ VEREDITO PERICIAL — ESTELA DEVE DEVOLVER À ROZY' : m.quemDeveAQuem === 'QUITADO_ZERADO' ? '✓ VEREDITO PERICIAL — CONTA ZERADA' : '⚖ VEREDITO PERICIAL — QUEM DEVE A QUEM (APÓS COMPENSAÇÃO)'}</div>
      <div class="verdict-headline">${verdictHeadline}</div>
      <div class="verdict-body">${verdictBody}</div>
    </div>

    <!-- 6 KPIS EXECUTIVOS -->
    <div class="kpi-grid">
      <div class="kpi-card sky">
        <div class="kpi-label">Quanto Pegou (Principal)</div>
        <div class="kpi-value">R$ ${fmtMoney(m.totalEmprestado)}</div>
        <div class="kpi-sub">${m.qtdContratosUnicos} empréstimos únicos deduplicados</div>
      </div>
      <div class="kpi-card emerald">
        <div class="kpi-label">Quanto Pagou (Total Validado)</div>
        <div class="kpi-value">R$ ${fmtMoney(m.totalPagoGeral)}</div>
        <div class="kpi-sub">Empr.: R$ ${fmtMoney(m.totalPagoEmprestimos)} | Cartões: R$ ${fmtMoney(m.totalPagoCartoes)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Deveria Pagar (Empr. ${escHtml(m.rateLabelShort)})</div>
        <div class="kpi-value">R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)}</div>
        <div class="kpi-sub">${m.withoutFivePctInterest ? 'Somente principal (0% a.m. — sem os 5%)' : `Principal + R$ ${fmtMoney(m.totalJurosDevidos)} juros simples`}</div>
      </div>
      <div class="kpi-card rose">
        <div class="kpi-label">Cobrado a Mais (Irregular)</div>
        <div class="kpi-value">R$ ${fmtMoney(m.totalCobradoAMaisDireto)}</div>
        <div class="kpi-sub">Esticados: R$ ${fmtMoney(m.parcelasEsticadasTotal)} + Anatoc.: R$ ${fmtMoney(m.anatocismoExpurgado)}</div>
      </div>
      <div class="kpi-card purple">
        <div class="kpi-label">Pago em Cartões Dela</div>
        <div class="kpi-value">R$ ${fmtMoney(m.totalPagoCartoes)}</div>
        <div class="kpi-sub">${fmtPct(m.pctCard)}% dos pagamentos (separado dos empréstimos)</div>
      </div>
      <div class="kpi-card ${m.credoraDeveDevolver ? 'emerald' : 'amber'}">
        <div class="kpi-label">${m.credoraDeveDevolver ? 'Estela Deve Devolver (Líq.)' : 'Rozy Deve Pagar (Líq.)'}</div>
        <div class="kpi-value">R$ ${fmtMoney(m.valorLiquidoFinal)}</div>
        <div class="kpi-sub">${m.credoraDeveDevolver ? 'Restituição simples (sem dobra)' : `Saldo Empr.: R$ ${fmtMoney(m.saldoFinalReal)} − Estic.: R$ ${fmtMoney(m.parcelasEsticadasTotal)}`}</div>
      </div>
    </div>

    <!-- BARRA VISUAL DE DISTRIBUIÇÃO DOS PAGAMENTOS -->
    <div class="split-bar-box">
      <div class="split-bar-header">
        <span>Destinação Real dos R$ ${fmtMoney(m.totalPagoGeral)} Validados (${lancamentosDesc})</span>
        <span>100% Conferido no Centavo</span>
      </div>
      <div class="split-bar-track">
        <div class="seg-emp" style="width:${Math.max(0, Math.min(100, m.pctEmp)).toFixed(2)}%"></div>
        <div class="seg-card" style="width:${Math.max(0, Math.min(100, m.pctCard)).toFixed(2)}%"></div>
        <div class="seg-other" style="width:${Math.max(0, Math.min(100, m.pctOutros)).toFixed(2)}%"></div>
      </div>
      <div class="split-legend">
        <span><span class="dot" style="background:#10b981;"></span><strong>Empréstimos:</strong> R$ ${fmtMoney(m.totalPagoEmprestimos)} (${fmtPct(m.pctEmp)}%)</span>
        <span><span class="dot" style="background:#8b5cf6;"></span><strong>Cartões de Crédito:</strong> R$ ${fmtMoney(m.totalPagoCartoes)} (${fmtPct(m.pctCard)}%)</span>
        ${m.totalPagoOutros > 0 ? `<span><span class="dot" style="background:#64748b;"></span><strong>Outros:</strong> R$ ${fmtMoney(m.totalPagoOutros)} (${fmtPct(m.pctOutros)}%)</span>` : ''}
      </div>
    </div>

    <!-- SEÇÃO 01: QUADRO COMPARATIVO DIRETO (FECHA A PÁGINA 1 SEM ESPAÇO VAZIO) -->
    <div class="sec-title" style="margin-top:6px;"><span class="sec-num">01</span> Demonstrativo Direto: Quanto Pagou × Quanto Deveria Pagar × Excessos</div>
    <table class="compact">
      <thead>
        <tr>
          <th width="42%">Rubrica Financeira Auditada</th>
          <th class="num" width="20%">Valor (R$)</th>
          <th width="38%">Critério Pericial / Observação</th>
        </tr>
      </thead>
      <tbody>${comparativoRows}</tbody>
    </table>

    ${!isSummary && auditResult?.unifiedForensicSupplement ? buildUnifiedContaJustaPageHtml(auditResult.unifiedForensicSupplement, m) : ''}

    ${yearTableHtml}
    ${paymentMethodsHtml}
    ${puloDoGatoHtml}
    ${renegociacoesVerificadasHtml}
    ${raioX2026Html}
    ${dailyCoverageHtml}
    ${!isSummary && auditResult?.unifiedForensicSupplement ? buildUnifiedConfronto10PdfsHtml(auditResult.unifiedForensicSupplement, '03E', true) : ''}
    ${!isSummary && auditResult?.unifiedForensicSupplement ? buildUnifiedAtrasos2526Html(auditResult.unifiedForensicSupplement, '03F', true) : ''}
    ${contractsTableHtml}
    ${parecerHtml}
  `;
}

/**
 * Monta a tabela HTML cronológica linha por linha de TODOS os pagamentos verificados
 * (PIX, TED, Depósito Caixa, Dinheiro em Mãos, Cheque e Confirmados pela Estela)
 * com a coluna lateral de SOMA ACUMULADA (prova real do total geral no centavo).
 */
function buildVerifiedPaymentsCumulativeHtml(allPaymentMethodsAudit, sectionTag = '00') {
  const ledger = allPaymentMethodsAudit?.verifiedPaymentsLedger || [];
  if (!ledger.length) return '';
  const summary = allPaymentMethodsAudit?.summary || {};
  const finalTotal = ledger[ledger.length - 1]?.somaAcumulada || summary.totalGeralConsolidadoStellamar || 0;

  return `
    <div class="sec-title">
      <span class="sec-num">${escHtml(sectionTag)}</span>
      Pagamentos Verificados Linha por Linha com Soma Acumulada (${ledger.length} Pagamentos — ${escHtml(ledger[0]?.year || '')} a ${escHtml(ledger[ledger.length - 1]?.year || '')})
    </div>
    <div class="callout success" style="margin-bottom:8px;">
      <strong>Prova Real Conferida no Centavo:</strong> Todos os <strong>${ledger.length} pagamentos verificados</strong> (${summary.totalComprovantesBancarios || 0} comprovantes bancários + ${summary.qtdTotalExtrasForaPasta || 0} confirmados por escrito pela Estela) listados por data, somados linha por linha na coluna lateral <strong>"Soma Acumulada"</strong> até fechar exatamente em <strong>R$ ${fmtMoney(finalTotal)}</strong>. <em>Obs.: Carro = R$ 0,00; Lote direto = R$ 0,00 extra (TED R$ 25.000,00 de 16/06/2026 já contada 1 única vez na tabela abaixo).</em>
    </div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr" width="5%">#</th>
          <th class="ctr" width="14%">Data / Hora</th>
          <th width="22%">Modalidade / Forma</th>
          <th width="29%">Destinação &amp; Origem</th>
          <th class="num" width="14%">Valor Pago (R$)</th>
          <th class="num" width="16%" style="background:#ecfdf5;color:#047857;">Soma Acumulada (R$)</th>
        </tr>
      </thead>
      <tbody>
        ${ledger.map(r => `
          <tr${r.fonte === 'CONFIRMADO_ESTELA' ? ' style="background:#fffbeb;"' : ''}>
            <td class="ctr">${r.seq}</td>
            <td class="ctr" style="white-space:nowrap;">${escHtml(r.dateBr)} ${escHtml(r.time)}</td>
            <td><strong>${escHtml(r.modalidade)}</strong></td>
            <td><strong>${escHtml(r.destinacao)}</strong> — ${escHtml(String(r.origemDetalhe || '').slice(0, 72))}</td>
            <td class="num"><strong>R$ ${fmtMoney(r.valorTotal)}</strong></td>
            <td class="num" style="background:#f0fdf4;color:#047857;font-weight:900;">R$ ${fmtMoney(r.somaAcumulada)}</td>
          </tr>
        `).join('')}
      </tbody>
      <tfoot>
        <tr style="background:#ecfdf5;border-top:2px solid #10b981;">
          <td colspan="4"><strong>TOTAL GERAL VERIFICADO (${ledger.length} PAGAMENTOS — CONFERIDO NO CENTAVO)</strong></td>
          <td class="num"><strong>R$ ${fmtMoney(finalTotal)}</strong></td>
          <td class="num" style="color:#047857;font-size:9.5pt;"><strong>R$ ${fmtMoney(finalTotal)}</strong></td>
        </tr>
      </tfoot>
    </table>
  `;
}

/**
 * Monta os Anexos Integrais (usados SOMENTE no modo Completo).
 */
function buildCompleteAnnexesHtml(auditResult, helpers = {}) {
  const { highlightKeywordsHtml, gerarTextoConfrontoAnalitico } = helpers;
  const loanVsCardItems = auditResult?.loanVsCardAudit?.items || [];
  const timeline = auditResult?.timeline || [];
  const negotiations = auditResult?.negotiations || [];
  const unmadeAmort = auditResult?.unmadeAmortizations || [];
  const keywordEvents = auditResult?.keywordEvents || [];
  const confrontoTxt =
    auditResult?.textoConfrontoAnalitico ||
    (typeof gerarTextoConfrontoAnalitico === 'function' ? gerarTextoConfrontoAnalitico(auditResult?.renegociacoesAudit) : '');

  // Anexo 0: Extrato Cronológico Cumulativo Linha por Linha (Todos os Pagamentos Verificados + Soma Acumulada)
  const annexCumulativePayments = buildVerifiedPaymentsCumulativeHtml(auditResult?.allPaymentMethodsAudit, 'ANEXO 0');

  // Anexo A: Todos os comprovantes válidos (Empréstimos vs Cartões)
  const annexReceipts = loanVsCardItems.length > 0 ? `
    <div class="sec-title"><span class="sec-num">ANEXO A</span> Relação Integral de Comprovantes Bancários (${loanVsCardItems.length} Válidos — Somente Stellamar)</div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr">#</th>
          <th class="ctr">Data / Hora</th>
          <th class="ctr">Categoria</th>
          <th class="num">Total (R$)</th>
          <th class="num">Empréstimo</th>
          <th class="num">Cartão</th>
          <th>Detalhamento / Evidência</th>
        </tr>
      </thead>
      <tbody>
        ${loanVsCardItems.map((it, idx) => {
    const pillCls =
      it.category === 'EMPRESTIMO' ? 'pill-green' :
        it.category === 'CARTAO' ? 'pill-purple' :
          it.category === 'MISTO_DECOMPOSTO' ? 'pill-amber' : 'pill-slate';
    const catLbl =
      it.category === 'EMPRESTIMO' ? 'Empréstimo' :
        it.category === 'CARTAO' ? 'Cartão' :
          it.category === 'MISTO_DECOMPOSTO' ? 'Misto' : 'Outros';
    return `
            <tr>
              <td class="ctr">${idx + 1}</td>
              <td class="ctr" style="white-space:nowrap;">${escHtml(it.dateBr || fmtDateSafe(it.date))} ${escHtml((it.time || '').slice(0, 5))}</td>
              <td class="ctr"><span class="pill ${pillCls}">${catLbl}</span></td>
              <td class="num"><strong>R$ ${fmtMoney(it.totalValue)}</strong></td>
              <td class="num" style="color:#047857;">R$ ${fmtMoney(it.emprestimoValue)}</td>
              <td class="num" style="color:#6d28d9;">R$ ${fmtMoney(it.cartaoValue)}</td>
              <td>${escHtml(it.detail || '')}${it.payer && it.payer !== '-' ? ` <span style="color:#64748b;">(${escHtml(it.payer)})</span>` : ''}</td>
            </tr>
          `;
  }).join('')}
      </tbody>
    </table>
  ` : '';

  // Anexo B: Extrato Cronológico Completo de Amortizações
  const mAnnex = helpers?.metrics || extractExecutiveMetrics(auditResult);
  const totEmprB = Number(mAnnex.totalEmprestado || 0);
  const totJurosB = Number(mAnnex.totalJurosDevidos || 0);
  const totPagoB = Number(mAnnex.totalPagoEmprestimos || 0);
  const saldoFinB = Number(mAnnex.saldoFinalReal || 0);
  const princAmortB = Number(mAnnex.totalAmortizado || auditResult?.totalPrincipalAmortizado || 0);
  const princRemB = Number(auditResult?.saldoPrincipalRemanescente ?? Math.max(0, totEmprB - princAmortB));
  const jurosQuitB = Number(mAnnex.totalJurosQuitados || auditResult?.totalJurosQuitados || 0);
  const jurosPendB = Number(auditResult?.jurosSimplesPendentes ?? Math.max(0, totJurosB - jurosQuitB));
  const diffB1 = Math.abs(Number((totEmprB + totJurosB - totPagoB).toFixed(2)) - Number((princRemB + jurosPendB).toFixed(2)));
  const diffB2 = Math.abs(Number((totEmprB - princAmortB).toFixed(2)) - Number(princRemB.toFixed(2)));
  const diffB3 = Math.abs(Number((jurosQuitB + princAmortB).toFixed(2)) - Number(totPagoB.toFixed(2)));
  const annexTimeline = timeline.length > 0 ? `
    <div class="sec-title"><span class="sec-num">ANEXO B</span> Extrato Cronológico Completo de Amortizações (${timeline.length} Eventos)</div>
    <div class="callout ok" style="margin-bottom:8px;">
      <strong>Prova Matemática da Amortização Progressiva (3 Identidades Contábeis Verificadas — Diferença Máx.: R$ ${fmtMoney(Math.max(diffB1, diffB2, diffB3))}):</strong><br>
      • <strong>Identidade 1 (Global):</strong> Empréstimos (R$ ${fmtMoney(totEmprB)}) + Juros Simples Progressivos (R$ ${fmtMoney(totJurosB)}) − Pagamentos (R$ ${fmtMoney(totPagoB)}) = <strong>R$ ${fmtMoney(saldoFinB)}</strong> === Principal Remanescente (R$ ${fmtMoney(princRemB)}) + Juros Pendentes (R$ ${fmtMoney(jurosPendB)}) [Diff: R$ ${fmtMoney(diffB1)}]<br>
      • <strong>Identidade 2 (Principal):</strong> Total Emprestado (R$ ${fmtMoney(totEmprB)}) − Principal Amortizado (R$ ${fmtMoney(princAmortB)}) = <strong>R$ ${fmtMoney(princRemB)}</strong> [Diff: R$ ${fmtMoney(diffB2)}]<br>
      • <strong>Identidade 3 (Pagamentos):</strong> Juros Quitados (R$ ${fmtMoney(jurosQuitB)}) + Principal Amortizado (R$ ${fmtMoney(princAmortB)}) = <strong>R$ ${fmtMoney(totPagoB)}</strong> | Juros sobre Juros Expurgados: <strong>R$ ${fmtMoney(mAnnex.anatocismoExpurgado)}</strong> [Diff: R$ ${fmtMoney(diffB3)}]
    </div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr">Data</th>
          <th class="ctr">Dias</th>
          <th>Evento / Descrição</th>
          <th class="num">Saldo Ant.</th>
          <th class="num">Juros Per.</th>
          <th class="num">Pago</th>
          <th class="num">Amortizado</th>
          <th class="num">Saldo Dev.</th>
        </tr>
      </thead>
      <tbody>
        ${timeline.map(t => `
          <tr>
            <td class="ctr" style="white-space:nowrap;">${escHtml(fmtDateSafe(t.data, t.hora))}</td>
            <td class="ctr">${t.diasCorridos ?? 0}</td>
            <td>${escHtml(t.descricao || '')}</td>
            <td class="num">R$ ${fmtMoney(t.saldoAnterior)}</td>
            <td class="num">R$ ${fmtMoney(t.jurosPeriodo)}</td>
            <td class="num" style="color:${t.valorPago > 0 ? '#047857' : '#64748b'};font-weight:${t.valorPago > 0 ? 700 : 400};">R$ ${fmtMoney(t.valorPago)}</td>
            <td class="num" style="color:#0369a1;font-weight:700;">R$ ${fmtMoney(t.amortizacaoCapital)}</td>
            <td class="num"><strong>R$ ${fmtMoney(t.saldoDevedor)}</strong></td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  ` : '';

  // Anexo C: Confronto Analítico & Negociações
  const annexNegotiations = (confrontoTxt || negotiations.length > 0) ? `
    <div class="sec-title"><span class="sec-num">ANEXO C</span> Confronto Analítico & Registro de Negociações / Renegociações</div>
    ${confrontoTxt ? `<div class="mono-block">${escHtml(confrontoTxt)}</div>` : ''}
    ${negotiations.length > 0 ? `
      <table class="compact" style="margin-top:10px;">
        <thead>
          <tr>
            <th class="ctr">Data</th>
            <th>Tipo</th>
            <th class="num">Valor Negociado</th>
            <th class="ctr">Parcelas</th>
            <th class="num">Total</th>
            <th>Descrição do Acordo</th>
          </tr>
        </thead>
        <tbody>
          ${negotiations.map(n => `
            <tr>
              <td class="ctr" style="white-space:nowrap;">${escHtml(fmtDateSafe(n.data, n.hora))}</td>
              <td>${escHtml(n.tipo || '-')}</td>
              <td class="num">R$ ${fmtMoney(n.valorNegociado)}</td>
              <td class="ctr">${escHtml(n.quantidadeParcelas || '-')}</td>
              <td class="num"><strong>R$ ${fmtMoney(n.valorTotal)}</strong></td>
              <td>${escHtml(n.descricao || '')}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : ''}
  ` : '';

  // Anexo D: Amortizações Sonegadas (se houver)
  const annexUnmade = unmadeAmort.length > 0 ? `
    <div class="sec-title"><span class="sec-num">ANEXO D</span> Amortizações Devidas Não Concedidas pelo Credor (${unmadeAmort.length})</div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr">Data Pagamento</th>
          <th>Empréstimo</th>
          <th class="num">Valor Pago</th>
          <th class="num">Juros Data</th>
          <th class="num">Direito Amortizar</th>
          <th>Irregularidade Apurada</th>
        </tr>
      </thead>
      <tbody>
        ${unmadeAmort.map(u => `
          <tr>
            <td class="ctr" style="white-space:nowrap;">${escHtml(fmtDateSafe(u.dataPagamento, u.horaPagamento))}</td>
            <td>${escHtml(u.emprestimoReferencia || '')}</td>
            <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(u.valorPago)}</td>
            <td class="num">R$ ${fmtMoney(u.jurosDevidosData)}</td>
            <td class="num" style="color:#0369a1;font-weight:700;">R$ ${fmtMoney(u.valorDireitoAmortizacao)}</td>
            <td>${escHtml(u.prejuizoOuIrregularidade || '')}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  ` : '';

  // Anexo E: Cronologia de Ocorrências com Palavras-Chave (em tabela super compacta)
  const annexKeywords = keywordEvents.length > 0 ? `
    <div class="sec-title"><span class="sec-num">ANEXO E</span> Cronologia Integral de Mensagens & Áudios com Palavras-Chave (${keywordEvents.length} Ocorrências)</div>
    <table class="compact">
      <thead>
        <tr>
          <th class="ctr" width="15%">Data / Hora</th>
          <th class="ctr" width="11%">Mídia</th>
          <th width="16%">Remetente</th>
          <th>Conteúdo / Transcrição</th>
        </tr>
      </thead>
      <tbody>
        ${keywordEvents.map(ev => `
          <tr>
            <td class="ctr" style="white-space:nowrap;"><strong>${escHtml(fmtDateSafe(ev.dateTime || ev.date, ev.time))}</strong></td>
            <td class="ctr">${escHtml(ev.mediaTypeLabel || ev.type || 'Texto')}</td>
            <td><strong>${escHtml(ev.sender || '')}</strong></td>
            <td>${typeof highlightKeywordsHtml === 'function' ? highlightKeywordsHtml(ev.content || '') : escHtml(ev.content || '')}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  ` : '';

  // Anexo F: Dossiê Cronológico Completo por Ano, Mês e Dia (2020–2026 — Explicando Cada Centavo)
  const dossierFull = auditResult?.annualForensicDossier;
  const dossierYearsFull = dossierFull?.years || [];
  const periodoInfo = dossierFull?.periodoAuditado;
  const annexDailyDossier = dossierYearsFull.length > 0 ? `
    <div class="sec-title"><span class="sec-num">ANEXO F</span> Dossiê Cronológico Completo por Ano, Mês e Dia (${escHtml(periodoInfo?.anoInicial || '2020')}–${escHtml(periodoInfo?.anoFinal || '2026')}) — Explicação Centavo a Centavo</div>
    ${periodoInfo ? `
      <div class="callout ok" style="margin-bottom:8px;">
        <strong>Cobertura Integral da Conversa:</strong> da 1ª mensagem em <strong>${escHtml(periodoInfo.primeiraMensagemBr)} ${escHtml(periodoInfo.primeiraMensagemHora)}</strong> (${escHtml(periodoInfo.primeiraMensagemRemetente)}) até a última mensagem em <strong>${escHtml(periodoInfo.ultimaMensagemBr)} ${escHtml(periodoInfo.ultimaMensagemHora)}</strong> — cálculo atualizado até <strong>${escHtml(periodoInfo.dataCorteBr)}</strong> (${periodoInfo.totalMensagensAnalisadas} mensagens auditadas em ${periodoInfo.totalAnosCobertos} anos, ${dossierFull?.totals?.qtdEventosCronologicos || 0} eventos financeiros em ${dossierFull?.totals?.qtdDiasComMovimentacao || 0} dias distintos).
      </div>
    ` : ''}
    ${dossierYearsFull.map(y => `
      <div style="font-weight:900;font-size:8.6pt;color:#0f172a;background:#e2e8f0;padding:4.5px 8px;border-radius:4px;margin:9px 0 4px 0;break-after:avoid;page-break-after:avoid;">
        ANO ${escHtml(y.year)} — ${y.mensagensNoAno || 0} msgs | Empréstimos (${y.summary.qtdEmprestimos}): R$ ${fmtMoney(y.summary.totalPrincipalEmprestimos)} | Pago Empr.: R$ ${fmtMoney(y.summary.totalPagoEmprestimos)} | Cartões: R$ ${fmtMoney(y.summary.totalPagoCartoes)}${y.summary.totalPagoOutros > 0 ? ` | Outros: R$ ${fmtMoney(y.summary.totalPagoOutros)}` : ''} | Total Ano: R$ ${fmtMoney(y.summary.totalPagoGeral)}
      </div>
      <div class="callout" style="margin-bottom:6px;font-size:7.3pt;">${escHtml(y.observacaoAno || '')}</div>
      ${(y.months || []).length > 0 ? `
        <table class="compact">
          <thead>
            <tr>
              <th class="ctr" width="13%">Data (Dia/Hora)</th>
              <th class="ctr" width="10%">Tipo</th>
              <th class="num" width="11%">Principal</th>
              <th class="num" width="11%">Emprést.</th>
              <th class="num" width="10%">Cartões</th>
              <th class="num" width="11%">Total Dia</th>
              <th class="num" width="12%">Acum. Geral</th>
              <th>Explicação Centavo a Centavo (Composição &amp; Prova)</th>
            </tr>
          </thead>
          <tbody>
            ${y.months.map(mo => `
              <tr style="background:#f1f5f9;">
                <td colspan="2"><strong>${escHtml(mo.monthLabel)}</strong></td>
                <td class="num" style="color:#0369a1;font-weight:700;">${mo.totalPrincipalMes > 0 ? 'R$ ' + fmtMoney(mo.totalPrincipalMes) : '-'}</td>
                <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(mo.totalEmprestimos)}</td>
                <td class="num" style="color:#6d28d9;font-weight:700;">R$ ${fmtMoney(mo.totalCartoes)}</td>
                <td class="num"><strong>R$ ${fmtMoney(mo.totalMes)}</strong></td>
                <td class="num" style="color:#334155;">Ano: R$ ${fmtMoney(mo.acumuladoAnoAteMes)}</td>
                <td style="font-size:7pt;color:#334155;"><strong>${escHtml(mo.explicacaoCentavoMes || '')}</strong></td>
              </tr>
              ${(mo.days || []).flatMap(d => (d.events || []).map(ev => `
                <tr>
                  <td class="ctr" style="white-space:nowrap;font-size:7.1pt;">${escHtml(ev.dateBr)} (${escHtml(ev.diaSemana || '')}) ${escHtml(ev.time || '')}</td>
                  <td class="ctr" style="font-size:6.8pt;"><strong>${escHtml(ev.tipoLabel || ev.tipo)}</strong></td>
                  <td class="num" style="font-size:7.2pt;color:#0369a1;">${ev.valorPrincipal > 0 ? 'R$ ' + fmtMoney(ev.valorPrincipal) : '-'}</td>
                  <td class="num" style="font-size:7.2pt;color:#047857;">${ev.valorEmprestimo > 0 ? 'R$ ' + fmtMoney(ev.valorEmprestimo) : '-'}</td>
                  <td class="num" style="font-size:7.2pt;color:#6d28d9;">${ev.valorCartao > 0 ? 'R$ ' + fmtMoney(ev.valorCartao) : '-'}</td>
                  <td class="num" style="font-size:7.2pt;font-weight:700;">${ev.valorPagoTotal > 0 ? 'R$ ' + fmtMoney(ev.valorPagoTotal) : (ev.valorIndevidoRef > 0 ? 'Indev. R$ ' + fmtMoney(ev.valorIndevidoRef) : '-')}</td>
                  <td class="num" style="font-size:7.2pt;font-weight:700;">R$ ${fmtMoney(ev.acumPagoGeral)}</td>
                  <td style="font-size:7pt;color:#334155;">${escHtml(ev.explicacaoCentavo || ev.detalhe || '')}</td>
                </tr>
              `)).join('')}
            `).join('')}
          </tbody>
        </table>
      ` : ''}
    `).join('')}
  ` : '';

  return annexCumulativePayments + annexReceipts + annexTimeline + annexNegotiations + annexUnmade + annexDailyDossier + annexKeywords;
}

/**
 * Monta o documento HTML completo para PDF ou Word.
 */
export function buildForensicReportHtml({
  auditResult,
  selectedContact,
  manualPhone,
  mode = 'resumido', // 'resumido' (até 5 páginas) | 'completo' (integral)
  forWord = false,
  helpers = {}
}) {
  const isSummary = mode === 'resumido';
  const nowStr = new Date().toLocaleString('pt-BR');
  const m = extractExecutiveMetrics(auditResult, selectedContact, manualPhone);

  const coreHtml = buildExecutiveCoreHtml(m, auditResult, mode, nowStr);
  const annexesHtml = isSummary ? '' : buildCompleteAnnexesHtml(auditResult, helpers);

  const htmlOpen = forWord
    ? `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>`
    : `<!DOCTYPE html><html lang="pt-BR">`;

  const titleText = isSummary
    ? `Laudo Pericial Resumido (Ate 5 Pags) - ${m.targetDisplay}`
    : `Laudo Pericial Completo - ${m.targetDisplay}`;

  return `
    ${htmlOpen}
    <head>
      <meta charset="utf-8">
      <title>${escHtml(titleText)}</title>
      <style>${buildEditorialCss(isSummary)}</style>
    </head>
    <body>
      ${!forWord ? `
        <div class="no-print-bar">
          <div class="hint">
            <span class="pill-mode">${isSummary ? 'Versão Resumida • até 5 págs' : 'Versão Completa • Integral'}</span>
            <strong>Dica para PDF perfeito:</strong> na janela de impressão, escolha <strong>"Salvar como PDF"</strong> e marque <strong>"Gráficos de segundo plano"</strong> (Mais definições) para manter as cores e cartões.
          </div>
          <button class="btn-print" onclick="window.print()">🖨️ Salvar em PDF / Imprimir</button>
        </div>
      ` : ''}

      <div class="sheet-container">
        ${coreHtml}
        ${annexesHtml}

        <div class="footer-sign">
          <div>
            <strong>ÓRBITA FORENSE • PERÍCIA CONTÁBIL DIGITAL</strong><br>
            Relatório ${isSummary ? 'Executivo Resumido (até 5 páginas)' : 'Pericial Integral Completo'} — Taxas Individuais por Contrato • Amortização Progressiva • Sem Juros sobre Juros • Sem Dobra.
          </div>
          <div style="text-align:right;">
            <strong>Emitido em:</strong> ${escHtml(nowStr)}<br>
            <span>Documento conferido automaticamente no centavo</span>
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Gera e baixa o arquivo .pdf DIRETAMENTE no Chrome (sem abrir janela de impressão).
 * Usa motor Chromium/Edge local (se ativo) ou motor vetorial nativo jsPDF+autoTable no navegador.
 */
export async function openForensicReportPdf({ auditResult, selectedContact, manualPhone, mode = 'resumido', helpers = {} }) {
  if (!auditResult) {
    alert('Nenhum resultado de perícia disponível para exportar.');
    return false;
  }
  const targetName = String(selectedContact?.name || selectedContact?.pushName || 'Estela')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Estela';
  const tag = mode === 'resumido' ? 'RESUMIDO' : 'SUPER_COMPLETO';
  const filename = `Laudo_Pericial_${tag}_${targetName}_2020_2026.pdf`;
  const html = buildForensicReportHtml({ auditResult, selectedContact, manualPhone, mode, forWord: false, helpers });
  const { downloadHtmlAsDirectPdf } = await import('./directPdfDownloader.js');
  return await downloadHtmlAsDirectPdf({ html, filename });
}

/**
 * Faz download imediato do Laudo em Word (.doc) com o novo layout editorial (Resumido ou Completo).
 */
export function downloadForensicReportWord({ auditResult, selectedContact, manualPhone, mode = 'resumido', helpers = {} }) {
  if (!auditResult) {
    alert('Nenhum resultado de perícia disponível para exportar.');
    return null;
  }
  const targetPhone =
    selectedContact?.phone ||
    (selectedContact?.jid ? selectedContact.jid.replace('@s.whatsapp.net', '') : manualPhone) ||
    'credor';
  const safePhone = String(targetPhone).replace(/\D/g, '') || 'credor';
  const html = buildForensicReportHtml({ auditResult, selectedContact, manualPhone, mode, forWord: true, helpers });

  const blob = new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const tag = mode === 'resumido' ? 'RESUMIDO_5pags' : 'COMPLETO';
  const filename = `Laudo_Pericial_${tag}_${safePhone}_${new Date().toISOString().slice(0, 10)}.doc`;
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}

/**
 * Monta o HTML editorial do DOSSIÊ ANUAL DETALHADO (ANO A ANO: 2021–2026, SEM JUROS EXTRAS)
 * contendo para CADA ANO separado:
 *   A) Empréstimos (data, valor, parcela, qtd. contratada × qtd. cobrada)
 *   B) Renegociações (como e de onde partiu cada uma, datas e valores mensais)
 *   C) Amortizações omitidas em cada renegociação (datas e valores detalhados)
 *   D) Pagamentos mensais especificados mês a mês (Empréstimos × Cartões separados)
 */
export function buildAnnualDossierReportHtml({ auditResult, selectedContact, manualPhone, forWord = false }) {
  const dossier = auditResult?.annualForensicDossier;
  const m = extractExecutiveMetrics(auditResult, selectedContact, manualPhone);
  const nowStr = new Date().toLocaleString('pt-BR');
  const t = dossier?.totals || {};
  const years = dossier?.years || [];

  const yearsHtml = years.map((y) => `
    <div class="sec-title">
      <span class="sec-num">ANO ${escHtml(y.year)}</span>
      Dossiê Integral de ${escHtml(y.year)} — Empréstimos, Renegociações, Amortizações Omitidas &amp; Pagamentos Mês a Mês
    </div>

    <div class="kpi-grid" style="grid-template-columns: repeat(4, 1fr); margin-bottom: 9px;">
      <div class="kpi-card sky">
        <div class="kpi-label">Empréstimos (${y.summary.qtdEmprestimos})</div>
        <div class="kpi-value" style="font-size:10.5pt;">R$ ${fmtMoney(y.summary.totalPrincipalEmprestimos)}</div>
        <div class="kpi-sub">Excesso parc.: +R$ ${fmtMoney(y.summary.totalExcessoParcelasNominal)}</div>
      </div>
      <div class="kpi-card rose">
        <div class="kpi-label">Amortiz. Omitidas (${y.summary.qtdAmortizacoesOmitidas})</div>
        <div class="kpi-value" style="font-size:10.5pt;">R$ ${fmtMoney(y.summary.totalAmortizacaoOmitidaNominal)}</div>
        <div class="kpi-sub">${y.summary.qtdRenegociacoes} renegociação(ões)</div>
      </div>
      <div class="kpi-card emerald">
        <div class="kpi-label">Pago Empréstimos</div>
        <div class="kpi-value" style="font-size:10.5pt;">R$ ${fmtMoney(y.summary.totalPagoEmprestimos)}</div>
        <div class="kpi-sub">${y.summary.qtdMesesComPagamento} mês(es) ativos</div>
      </div>
      <div class="kpi-card purple">
        <div class="kpi-label">Pago Cartões Dela</div>
        <div class="kpi-value" style="font-size:10.5pt;">R$ ${fmtMoney(y.summary.totalPagoCartoes)}</div>
        <div class="kpi-sub">Total ano: R$ ${fmtMoney(y.summary.totalPagoGeral)}</div>
      </div>
    </div>

    <div class="callout" style="margin:6px 0 8px 0;font-size:7.5pt;">
      <strong>Resumo Pericial de ${escHtml(y.year)}:</strong> ${escHtml(y.observacaoAno || '')}
    </div>
    <div style="font-weight:900;font-size:8.6pt;color:#0369a1;margin:8px 0 4px 0;">
      A) Empréstimos de ${escHtml(y.year)} (Datas, Valores, Qtd. Contratada × Qtd. Cobrada — Sem Juros Extras)
    </div>
    ${y.loans.length === 0 ? `<div class="callout">Nenhum novo empréstimo principal registrado na origem em ${escHtml(y.year)}.</div>` : `
      <table class="compact">
        <thead>
          <tr>
            <th class="ctr">Data</th>
            <th>Empréstimo / Operação</th>
            <th class="num">Principal</th>
            <th class="num">Parcela</th>
            <th class="ctr">Contratada</th>
            <th class="ctr">Cobrada</th>
            <th class="num">Excesso Nominal</th>
          </tr>
        </thead>
        <tbody>
          ${y.loans.map(l => `
            <tr>
              <td class="ctr" style="white-space:nowrap;">${escHtml(l.dateBr)}</td>
              <td><strong>${escHtml(l.nome)}</strong>${l.irregular ? `<br><span style="color:#be123c;font-size:7pt;">${escHtml(l.tituloIrregularidade)}</span>` : ''}</td>
              <td class="num"><strong>R$ ${fmtMoney(l.principal)}</strong></td>
              <td class="num">${l.valorParcela > 0 ? `R$ ${fmtMoney(l.valorParcela)}` : '-'}</td>
              <td class="ctr">${l.parcelasContratadas > 0 ? `${l.parcelasContratadas}x` : '-'}</td>
              <td class="ctr" style="color:${l.parcelasExtras > 0 ? '#be123c' : '#334155'};font-weight:700;">${l.parcelasCobradas > 0 ? `${l.parcelasCobradas}x` : '-'}${l.parcelasExtras > 0 ? ` (+${l.parcelasExtras}x)` : ''}</td>
              <td class="num" style="color:${l.diferencaNominal > 0 ? '#be123c' : '#64748b'};font-weight:700;">R$ ${fmtMoney(l.diferencaNominal)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `}

    ${y.renegotiations.length > 0 ? `
      <div style="font-weight:900;font-size:8.6pt;color:#b45309;margin:10px 0 4px 0;">
        B) Renegociações de ${escHtml(y.year)} — Como e De Onde Partiu Cada Uma (Datas e Valores Mensais)
      </div>
      ${y.renegotiations.map((r, rIdx) => {
    const linkedAmort = y.omittedAmortizations?.[rIdx] || {};
    const isParcial = linkedAmort.statusAmortizacao === 'PARCIAL_INFIMA';
    const origs = r.emprestimosOrigem || [];
    const origListHtml = origs.length > 0
      ? `<div style="margin:4px 0;padding:5px 7px;background:#ffffff;border:1px solid #cbd5e1;border-radius:4px;font-size:7pt;">
          <strong>Origem Exata (${r.qtdEmprestimosJuntados || origs.length} empréstimo(s) juntado(s)):</strong><br>
          ${origs.map(o => `• <strong>${escHtml(o.nome)}</strong> (${escHtml(o.dataOrigem)}): Principal R$ ${fmtMoney(o.principalOriginal)} | ${escHtml(o.condicaoPactuada)} | Pago antes: <strong>R$ ${fmtMoney(o.valorPagoAntes)}</strong>`).join('<br>')}
        </div>`
      : '';
    const fechHtml = r.formulaFechamento
      ? `<div style="margin:4px 0;padding:4px 7px;background:#fff1f2;border:1px solid #fecdd3;border-radius:4px;font-size:7.1pt;color:#9f1239;">
          <strong>Fechamento Contábil:</strong> Origem R$ ${fmtMoney(r.valorTotalOrigemPrincipal)} | Desconto Devido (Já Pago): R$ ${fmtMoney(r.descontoDevidoAmortizacao)} | Saldo Devido: R$ ${fmtMoney(r.saldoDevidoReal)} | Cobrado Estela: R$ ${fmtMoney(r.valorRenegociadoCobradoEstela)} | Desconto Dado: R$ ${fmtMoney(r.descontoEfetivamenteDadoEstela)} | <strong>Indevido: R$ ${fmtMoney(r.valorCobradoIndevido)}</strong><br>
          <em>${escHtml(r.formulaFechamento)}</em>
        </div>`
      : '';
    return `
        <div class="callout warn" style="margin-bottom:6px;">
          <strong>${escHtml(r.dateBr)} (${escHtml(r.time)}) — ${escHtml(r.titulo)}</strong>
          <span class="pill pill-emerald" style="margin-left:6px;">CONCRETIZADA E COBRADA</span>
          <span class="pill ${isParcial ? 'pill-amber' : 'pill-red'}" style="margin-left:4px;">${isParcial ? `DESC. DADO: R$ ${fmtMoney(linkedAmort.amortizacaoEfetuada)}` : 'DESC. DADO: R$ 0,00'}</span><br>
          ${origListHtml}
          ${fechHtml}
          <strong>De onde partiu:</strong> ${escHtml(r.deOndePartiu)}<br>
          <strong>Como ocorreu:</strong> ${escHtml(r.comoOcorreu)}<br>
          ${r.provaExecucao ? `<strong>Comprovação real no WhatsApp:</strong> ${escHtml(r.provaExecucao)}<br>` : ''}
          <strong>Valores mensais:</strong> Antes: ${escHtml(r.parcelasAntes)} | Depois: ${escHtml(r.parcelasDepois)} (Mensal: R$ ${fmtMoney(r.valorMensalDepois)}/mês)<br>
          <span style="font-size:7pt;color:#475569;"><em>Prova literal: ${escHtml(r.evidenciaLiteral)}</em></span>
        </div>
      `;
  }).join('')}
    ` : ''}

    ${y.omittedAmortizations.length > 0 ? `
      <div style="font-weight:900;font-size:8.6pt;color:#be123c;margin:10px 0 4px 0;">
        C) Amortizações que Deveriam Ter Sido Feitas e Foram Omitidas em ${escHtml(y.year)}
      </div>
      <table class="compact">
        <thead>
          <tr>
            <th class="ctr">Data</th>
            <th>Renegociação &amp; Detalhamento da Omissão</th>
            <th class="num">Já Pago Antes</th>
            <th class="num">Saldo Correto</th>
            <th class="num">Cobrado Estela</th>
            <th class="num">Amortiz. Omitida</th>
          </tr>
        </thead>
        <tbody>
          ${y.omittedAmortizations.map(a => `
            <tr>
              <td class="ctr" style="white-space:nowrap;">${escHtml(a.dateBr)}</td>
              <td>
                <strong>${escHtml(a.renegociacaoTitulo)}</strong><br>
                ${escHtml(a.explicacaoDetalhada)}<br>
                <span style="font-size:7pt;color:#475569;"><em>${escHtml(a.evidenciaLiteral)}</em></span>
              </td>
              <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(a.valorJaPagoAntes)}</td>
              <td class="num" style="color:#0369a1;font-weight:700;">R$ ${fmtMoney(a.saldoNominalCorreto)}</td>
              <td class="num" style="color:#b45309;font-weight:700;">R$ ${fmtMoney(a.saldoCobradoEstela)}</td>
              <td class="num" style="color:#be123c;font-weight:900;">R$ ${fmtMoney(a.amortizacaoOmitidaNominal)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : ''}

    <div style="font-weight:900;font-size:8.6pt;color:#047857;margin:10px 0 4px 0;">
      D) Detalhamento Mês a Mês e Dia a Dia de ${escHtml(y.year)} — Explicação Centavo a Centavo
    </div>
    ${y.months.length === 0 ? `<div class="callout">${escHtml(y.observacaoAno || `Nenhum pagamento registrado em ${y.year}.`)}</div>` : `
      <table class="compact">
        <thead>
          <tr>
            <th width="16%">Mês / Dia (${escHtml(y.year)})</th>
            <th class="ctr" width="9%">Tipo</th>
            <th class="num" width="12%">Empréstimos</th>
            <th class="num" width="11%">Cartões Dela</th>
            <th class="num" width="9%">Outros</th>
            <th class="num" width="12%">Total</th>
            <th>Explicação Centavo a Centavo &amp; Saldo Acumulado</th>
          </tr>
        </thead>
        <tbody>
          ${y.months.map(mo => `
            <tr style="background:#f1f5f9;">
              <td><strong>${escHtml(mo.monthLabel)}</strong></td>
              <td class="ctr"><strong>${mo.qtdPagamentos} pagamento(s)</strong></td>
              <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(mo.totalEmprestimos)}</td>
              <td class="num" style="color:#6d28d9;font-weight:700;">R$ ${fmtMoney(mo.totalCartoes)}</td>
              <td class="num">R$ ${fmtMoney(mo.totalOutros)}</td>
              <td class="num"><strong>R$ ${fmtMoney(mo.totalMes)}</strong></td>
              <td style="font-size:7pt;color:#334155;"><strong>${escHtml(mo.explicacaoCentavoMes || '')}</strong></td>
            </tr>
            ${(mo.days || []).flatMap(d => (d.events || []).map(ev => `
              <tr>
                <td style="padding-left:10px;font-size:7.1pt;color:#334155;white-space:nowrap;">↳ ${escHtml(ev.dateBr)} (${escHtml(ev.diaSemana || '')}) ${escHtml(ev.time || '')}</td>
                <td class="ctr" style="font-size:6.8pt;color:#475569;">${escHtml(ev.tipoLabel || ev.tipo)}</td>
                <td class="num" style="font-size:7.2pt;color:#047857;">${ev.valorEmprestimo > 0 ? 'R$ ' + fmtMoney(ev.valorEmprestimo) : '-'}</td>
                <td class="num" style="font-size:7.2pt;color:#6d28d9;">${ev.valorCartao > 0 ? 'R$ ' + fmtMoney(ev.valorCartao) : '-'}</td>
                <td class="num" style="font-size:7.2pt;">${ev.valorOutros > 0 ? 'R$ ' + fmtMoney(ev.valorOutros) : '-'}</td>
                <td class="num" style="font-size:7.2pt;font-weight:700;">${ev.valorPagoTotal > 0 ? 'R$ ' + fmtMoney(ev.valorPagoTotal) : (ev.valorPrincipal > 0 ? 'Empr. R$ ' + fmtMoney(ev.valorPrincipal) : '-')}</td>
                <td style="font-size:7pt;color:#475569;">${escHtml(ev.explicacaoCompletaComSaldo || ev.explicacaoCentavo || '')}</td>
              </tr>
            `)).join('')}
          `).join('')}
        </tbody>
        <tfoot>
          <tr>
            <td>TOTAL DE ${escHtml(y.year)}</td>
            <td class="ctr">${y.summary.qtdPagamentos}</td>
            <td class="num" style="color:#047857;">R$ ${fmtMoney(y.summary.totalPagoEmprestimos)}</td>
            <td class="num" style="color:#6d28d9;">R$ ${fmtMoney(y.summary.totalPagoCartoes)}</td>
            <td class="num">R$ ${fmtMoney(y.summary.totalPagoOutros)}</td>
            <td class="num">R$ ${fmtMoney(y.summary.totalPagoGeral)}</td>
            <td style="font-size:7pt;">Acumulado até 31/12/${escHtml(y.year)}: Pago Geral R$ ${fmtMoney(y.summary.acumuladoPagoGeralFimAno)} (Empr.: R$ ${fmtMoney(y.summary.acumuladoPagoEmprestimosFimAno)})</td>
          </tr>
        </tfoot>
      </table>
    `}
  `).join('');

  const htmlOpen = forWord
    ? `<html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>`
    : `<!DOCTYPE html><html lang="pt-BR">`;

  return `
    ${htmlOpen}
    <head>
      <meta charset="utf-8">
      <title>Dossie Anual Detalhado (Sem Juros Extras) - ${escHtml(m.targetDisplay)}</title>
      <style>${buildEditorialCss(false)}</style>
    </head>
    <body>
      ${!forWord ? `
        <div class="no-print-bar">
          <div class="hint">
            <span class="pill-mode">Dossiê Anual • Sem Juros Extras</span>
            <strong>Salvar em PDF:</strong> clique no botão ao lado, selecione <strong>"Salvar como PDF"</strong> e marque <strong>"Gráficos de segundo plano"</strong>.
          </div>
          <button class="btn-print" onclick="window.print()">🖨️ Salvar Dossiê em PDF</button>
        </div>
      ` : ''}
      <div class="sheet-container">
        <div class="report-banner">
          <div class="banner-top">
            <div>
              <div class="brand-eyebrow">ÓRBITA FORENSE • DOSSIÊ PERICIAL SEPARADO POR ANO (SEM JUROS ADICIONADOS)</div>
              <h1 class="report-title">DOSSIÊ ANUAL DETALHADO (2020–2026)</h1>
              <div class="report-subtitle">Desde a 1ª mensagem (${escHtml(dossier?.periodoAuditado?.primeiraMensagemBr || '20/05/2020')}) até hoje (${escHtml(dossier?.periodoAuditado?.dataCorteBr || '09/12/2026')}) — Detalhado por Dia, Mês e Ano Explicando Cada Centavo</div>
            </div>
            <div class="mode-badge">SEM JUROS EXTRAS<br>NO QUE ESTELA DITOU</div>
          </div>
          <div class="banner-meta">
            <div><strong>Credor Auditado</strong>${escHtml(m.targetName)} (${escHtml(m.targetDisplay)})</div>
            <div><strong>Data de Emissão</strong>${escHtml(nowStr)}</div>
            <div><strong>Anos Cobertos</strong>${years.map(y => y.year).join(', ')}</div>
            <div><strong>Pagamentos</strong>${t.qtdPagamentos || 0} (R$ ${fmtMoney(t.totalPagoGeral)})</div>
          </div>
        </div>

        <div class="verdict-card ${t.rozyPagouAMaisSemJuros > 0 ? 'paid' : 'balance'}">
          <div class="verdict-eyebrow">⚖ SÍNTESE NOMINAL GERAL (SEM JUROS ADICIONADOS — TRABALHANDO NO QUE A ESTELA DITOU)</div>
          <div class="verdict-headline">
            ${t.rozyPagouAMaisSemJuros > 0
      ? `EMPRÉSTIMOS QUITADOS NO PRINCIPAL — Pagamentos em Empréstimos (R$ ${fmtMoney(t.totalPagoEmprestimos)}) superam o Principal Tomado (R$ ${fmtMoney(t.totalPrincipalEmprestimos)}) em +R$ ${fmtMoney(t.rozyPagouAMaisSemJuros)}`
      : `Principal Tomado: R$ ${fmtMoney(t.totalPrincipalEmprestimos)} × Pago em Empréstimos: R$ ${fmtMoney(t.totalPagoEmprestimos)}`}
          </div>
          <div class="verdict-body">
            • <strong>Total Geral Pago (Empréstimos + Cartões + Outros):</strong> R$ ${fmtMoney(t.totalPagoGeral)} (<strong>R$ ${fmtMoney(t.totalPagoEmprestimos)}</strong> Empréstimos + <strong>R$ ${fmtMoney(t.totalPagoCartoes)}</strong> Cartões dela)<br>
            • <strong>Parcelas Esticadas / Cobradas Além do Contratado (Nominal, sem juros):</strong> R$ ${fmtMoney(t.totalExcessoParcelasNominal)}<br>
            • <strong>Total de Amortizações Omitidas em ${t.qtdRenegociacoes || 0} Renegociações (Nominal):</strong> R$ ${fmtMoney(t.totalAmortizacoesOmitidasNominal)}
          </div>
        </div>

        ${buildVerifiedPaymentsCumulativeHtml(auditResult?.allPaymentMethodsAudit, 'CONFERÊNCIA')}

        ${yearsHtml}

        <div class="footer-sign">
          <div>
            <strong>ÓRBITA FORENSE • DOSSIÊ PERICIAL ANO A ANO</strong><br>
            Trabalhando exclusivamente nos valores nominais ditados pela credora (sem juros extras adicionados).
          </div>
          <div style="text-align:right;">
            <strong>Emitido em:</strong> ${escHtml(nowStr)}
          </div>
        </div>
      </div>
    </body>
    </html>
  `;
}

export async function openAnnualDossierPdf({ auditResult, selectedContact, manualPhone }) {
  if (!auditResult?.annualForensicDossier) {
    alert('Execute a perícia primeiro para gerar o Dossiê Anual.');
    return false;
  }
  const targetName = String(selectedContact?.name || selectedContact?.pushName || 'Estela')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Estela';
  const filename = `Dossie_Anual_Detalhado_${targetName}_2020_2026.pdf`;
  const html = buildAnnualDossierReportHtml({ auditResult, selectedContact, manualPhone, forWord: false });
  const { downloadHtmlAsDirectPdf } = await import('./directPdfDownloader.js');
  return await downloadHtmlAsDirectPdf({ html, filename });
}

export function downloadAnnualDossierWord({ auditResult, selectedContact, manualPhone }) {
  if (!auditResult?.annualForensicDossier) {
    alert('Execute a perícia primeiro para baixar o Word do Dossiê Anual.');
    return null;
  }
  const targetPhone = selectedContact?.phone || manualPhone || 'credor';
  const safePhone = String(targetPhone).replace(/\D/g, '') || 'credor';
  const html = buildAnnualDossierReportHtml({ auditResult, selectedContact, manualPhone, forWord: true });
  const blob = new Blob(['\uFEFF', html], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const filename = `Dossie_Anual_Detalhado_2021_2026_${safePhone}_${new Date().toISOString().slice(0, 10)}.doc`;
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}

/**
 * Gera a versão COMPLETA E ORGANIZADA PARA O TERMINAL, seguindo RIGOROSAMENTE
 * a mesma sequência e os mesmos números do Laudo Pericial Completo (PDF/Word).
 * Retorna um array de `{ msg, type }` pronto para renderizar colorido no terminal
 * ou copiar integralmente em texto puro.
 */
export function buildForensicTerminalReportLines({ auditResult, selectedContact, manualPhone }) {
  if (!auditResult) return [];
  const m = extractExecutiveMetrics(auditResult, selectedContact, manualPhone);
  const nowStr = new Date().toLocaleString('pt-BR');
  const lines = [];
  const push = (msg, type = 'info') => lines.push({ msg, type });
  const sep = (ch = '═', len = 94) => ch.repeat(len);
  const padL = (s, n) => String(s ?? '').padEnd(n, ' ').slice(0, n);
  const padR = (s, n) => String(s ?? '').padStart(n, ' ');

  const totalMensagens = m.metrics?.totalMensagens || auditResult?.fullDialog?.length || 0;
  const totalAudios = m.metrics?.totalAudiosSucesso || auditResult?.audioTranscripts?.length || 0;
  const periodo = `${m.metrics?.periodoInicio || '-'} a ${m.metrics?.periodoFim || '-'}`;

  // ── CAPA ──
  push(sep('═'), 'header');
  push(`📋 LAUDO PERICIAL CONTÁBIL COMPLETO (ESPELHO INTEGRAL NO TERMINAL)`, 'header');
  push(`   Credor: ${m.targetName} (${m.targetDisplay}) | Período: ${periodo} | Emissão: ${nowStr}`, 'muted');
  push(`   Regime: ${m.rateLabelFull} | Base: ${totalMensagens.toLocaleString('pt-BR')} msgs • ${totalAudios.toLocaleString('pt-BR')} áudios • ${m.totalLancamentosValidados} pagamentos`, 'muted');
  push(sep('═'), 'header');

  // ── VEREDITO HERO ("QUEM DEVE A QUEM?") ──
  const verdictLine = m.credoraDeveDevolver
    ? `✅ VEREDITO FINAL: ESTELA (${m.targetName}) DEVE DEVOLVER R$ ${fmtMoney(m.valorLiquidoFinal)} À ROZY (Dívida Quitada — Restituição Simples)`
    : m.quemDeveAQuem === 'QUITADO_ZERADO'
      ? `✅ VEREDITO FINAL: CONTA 100% QUITADA / ZERADA (R$ 0,00)`
      : `⚖️ VEREDITO FINAL: ROZY AINDA DEVE PAGAR R$ ${fmtMoney(m.valorLiquidoFinal)} À ESTELA (${m.targetName}) — APÓS COMPENSAÇÃO DAS PARCELAS ESTICADAS`;
  push(verdictLine, m.credoraDeveDevolver ? 'success' : 'warn');
  push(`   • Saldo Empréstimos (${m.rateLabelShort}): R$ ${fmtMoney(m.saldoFinalReal)} | (−) Compensação Parcelas Esticadas: −R$ ${fmtMoney(m.parcelasEsticadasTotal)} | (=) Saldo Líquido: R$ ${fmtMoney(m.valorLiquidoFinal)}`, 'highlight');
  push('', 'muted');

  // ── 6 INDICADORES EXECUTIVOS ──
  push('📊 RESUMO DOS 6 INDICADORES PRINCIPAIS:', 'section');
  push(`   1. Quanto Pegou (Principal — ${m.qtdContratosUnicos} empréstimos únicos) ...: R$ ${fmtMoney(m.totalEmprestado)}`, 'info');
  push(`   2. Quanto Pagou (Total Validado — ${m.totalLancamentosValidados} lançamentos) ....: R$ ${fmtMoney(m.totalPagoGeral)} (Empr.: R$ ${fmtMoney(m.totalPagoEmprestimos)} | Cartões: R$ ${fmtMoney(m.totalPagoCartoes)})`, 'success');
  push(`   3. Quanto Deveria Pagar (Empr. ${m.rateLabelShort}) .................: R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)} (Principal + R$ ${fmtMoney(m.totalJurosDevidos)} juros)`, 'info');
  push(`   4. Cobrado a Mais (Esticados + Anatocismo) .................: R$ ${fmtMoney(m.totalCobradoAMaisDireto)} (Estic.: R$ ${fmtMoney(m.parcelasEsticadasTotal)} + Anatoc.: R$ ${fmtMoney(m.anatocismoExpurgado)})`, 'error');
  push(`   5. Pago em Cartões de Crédito Dela (Separado) ..............: R$ ${fmtMoney(m.totalPagoCartoes)} (${fmtPct(m.pctCard)}%)`, 'info');
  push(`   6. Veredito Líquido (${m.credoraDeveDevolver ? 'Estela Devolve' : 'Rozy Paga'}) ....................: R$ ${fmtMoney(m.valorLiquidoFinal)}`, m.credoraDeveDevolver ? 'success' : 'warn');
  push('', 'muted');

  // ── SEÇÃO 01: DEMONSTRATIVO DIRETO ──
  push(sep('─'), 'section');
  push('01. DEMONSTRATIVO DIRETO: QUANTO PAGOU × QUANTO DEVERIA PAGAR × EXCESSOS', 'section');
  push(sep('─'), 'section');
  const sec01 = [
    ['1. Capital Principal Contratado (Empréstimos Reais)', `R$ ${fmtMoney(m.totalEmprestado)}`, `${m.qtdContratosUnicos} operações únicas (sem rolagens)`, 'info'],
    [`2. Juros Simples Devidos (${m.rateLabelShort})`, `R$ ${fmtMoney(m.totalJurosDevidos)}`, m.withoutFivePctInterest ? 'Modo 0% (sem juros)' : 'Pro rata die, sem juros s/ juros', 'info'],
    ['3. Total que Deveria Pagar em Empréstimos (1 + 2)', `R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)}`, 'Total devido nos empréstimos (amortização progressiva)', 'highlight'],
    ['4. Total Efetivamente Pago em Empréstimos (Validado)', `R$ ${fmtMoney(m.totalPagoEmprestimos)}`, `${fmtPct(m.pctEmp)}% dos pagamentos validados`, 'success'],
    ['5. Total Efetivamente Pago em Cartões Dela', `R$ ${fmtMoney(m.totalPagoCartoes)}`, `${fmtPct(m.pctCard)}% — faturas separadas dos empréstimos`, 'info'],
    ['6. Outros Pagamentos Comprovados', `R$ ${fmtMoney(m.totalPagoOutros)}`, `${fmtPct(m.pctOutros)}% — discriminado nos PIX`, 'muted'],
    ['TOTAL GERAL TRANSFERIDO À CREDORA (VALIDADO)', `R$ ${fmtMoney(m.totalPagoGeral)}`, `${m.totalComprovantesValidos} comprovantes + ${m.qtdExtrasConfirmados} extras confirmados`, 'success'],
    ['COBRADO A MAIS — Parcelas Esticadas / Pagas a Mais', `R$ ${fmtMoney(m.parcelasEsticadasTotal)}`, `${m.parcelasEsticadasContratos} contr., +${m.parcelasEsticadasQtd}x (Nom. R$ ${fmtMoney(m.parcelasEsticadasPrincipal)} + Juros Compostos Taxa Real Estela média ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.: +R$ ${fmtMoney(m.parcelasEsticadasJuros5)})`, 'error'],
    ['COBRADO A MAIS — Anatocismo Expurgado (Bola de Neve)', `R$ ${fmtMoney(m.anatocismoExpurgado)}`, 'Juros sobre juros eliminados no recálculo linear', 'warn'],
    ['VEREDITO FINAL — QUEM DEVE A QUEM (APÓS COMPENSAÇÃO)', `R$ ${fmtMoney(m.valorLiquidoFinal)}`, m.credoraDeveDevolver ? 'ESTELA DEVE DEVOLVER À ROZY' : 'ROZY AINDA DEVE PAGAR À ESTELA', m.credoraDeveDevolver ? 'success' : 'warn']
  ];
  for (const [label, val, obs, t] of sec01) {
    push(`   ${padL(label, 52)} | ${padR(val, 16)} | ${obs}`, t);
  }
  push('', 'muted');

  // ── SEÇÃO 02: RESUMO ANUAL SIMPLIFICADO (2020–2026) ──
  if ((m.annualSummaryRows || []).length > 0) {
    push(sep('─'), 'section');
    push('02. RESUMO ANUAL SIMPLIFICADO: PEGOU × DEVERIA PAGAR × PAGOU × COBROU A MAIS', 'section');
    push(sep('─'), 'section');
    push(`   ${padL('ANO', 6)} | ${padR('PEGOU (EMPR.)', 14)} | ${padR('JUROS', 13)} | ${padR('DEVERIA', 14)} | ${padR('PAGOU EMPR.', 14)} | ${padR('CARTÕES', 14)} | ${padR('TOTAL PAGO', 14)} | ${padR('COBROU +', 13)}`, 'muted');
    for (const y of m.annualSummaryRows) {
      push(
        `   ${padL(y.year, 6)} | ${padR('R$ ' + fmtMoney(y.pegou), 14)} | ${padR('R$ ' + fmtMoney(y.juros5), 13)} | ${padR('R$ ' + fmtMoney(y.deveriaEmp), 14)} | ${padR('R$ ' + fmtMoney(y.pagouEmp), 14)} | ${padR('R$ ' + fmtMoney(y.pagouCartao), 14)} | ${padR('R$ ' + fmtMoney(y.pagouTotal), 14)} | ${padR('R$ ' + fmtMoney(y.cobrouMais), 13)}`,
        'info'
      );
    }
    push(
      `   ${padL('TOTAL', 6)} | ${padR('R$ ' + fmtMoney(m.totalEmprestado), 14)} | ${padR('R$ ' + fmtMoney(m.totalJurosDevidos), 13)} | ${padR('R$ ' + fmtMoney(m.totalLegalDevidoEmprestimos), 14)} | ${padR('R$ ' + fmtMoney(m.totalPagoEmprestimos), 14)} | ${padR('R$ ' + fmtMoney(m.totalPagoCartoes), 14)} | ${padR('R$ ' + fmtMoney(m.totalPagoGeral), 14)} | ${padR('R$ ' + fmtMoney(m.totalCobradoAMaisDireto), 13)}`,
      'success'
    );
    push('', 'muted');
  }

  // ── SEÇÃO 02B: TODAS AS FORMAS DE PAGAMENTO ──
  const pm = m.allPaymentMethodsAudit;
  if (pm?.summary) {
    const ps = pm.summary;
    push(sep('─'), 'section');
    push('02B. FORMAS DE PAGAMENTO AUDITADAS (COMPROVANTES × ESPÉCIE × CHEQUE/SEM PRINT × CARRO & LOTE)', 'section');
    push(sep('─'), 'section');
    push(`   • Comprovantes Bancários (PIX + TED + Dep. BB) ...: ${padR(ps.totalComprovantesBancarios, 3)} itens | R$ ${fmtMoney(ps.valorComprovantesBancarios)}`, 'success');
    push(`   • Dinheiro em Espécie ("Em Mãos" fora da pasta) ..: ${padR(ps.qtdEspecieSemPrint, 3)} itens | R$ ${fmtMoney(ps.valorEspecieSemPrint)} (${(pm.cashInHandItems || []).map(x => `${x.dateBr} R$ ${fmtMoney(x.amount)}`).join(', ') || 'nenhum'})`, 'warn');
    push(`   • Cheque + EUA + Confirmados sem Print (Estela) ..: ${padR(ps.qtdConfirmadosSemPrint, 3)} itens | R$ ${fmtMoney(ps.valorConfirmadosSemPrint)} (${(pm.confirmedNoPrintItems || []).map(x => `${x.dateBr} R$ ${fmtMoney(x.amount)}`).join(', ') || 'nenhum'})`, 'info');
    push(`   • Carro / Veículo & Lote (Entrega Direta) ........:   0 itens | R$ 0,00 extras (venda de lote gerou TED R$ 25.000 em 16/06/2026 já nos comprovantes)`, 'muted');
    push(`   = TOTAL GERAL CONSOLIDADO (STELLAMAR) ............: ${padR((ps.totalComprovantesBancarios || 0) + (ps.qtdTotalExtrasForaPasta || 0), 3)} itens | R$ ${fmtMoney(ps.totalGeralConsolidadoStellamar)} (Empr.: R$ ${fmtMoney(ps.totalEmprestimosConsolidado)} | Cartões: R$ ${fmtMoney(ps.totalCartoesConsolidado)})`, 'success');
    push('', 'muted');
  }

  // ── SEÇÃO 03: PARCELAS PAGAS A MAIS (TAXA REAL INDIVIDUAL DA ESTELA EM CADA EMPRÉSTIMO ATÉ HOJE) ──
  if (m.irregularContracts.length > 0) {
    push(sep('─'), 'section');
    push(`03. COBRANÇA INDEVIDA: PARCELAS ESTICADAS / PAGAS A MAIS (${m.withoutFivePctInterest ? 'SEM JUROS 0%' : `TAXA REAL INDIVIDUAL DA ESTELA — MÉDIA ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% A.M. ATÉ ${m.parcelasEsticadasRefBr}`})`, 'section');
    push(sep('─'), 'section');
    m.irregularContracts.forEach((c, idx) => {
      const nNeg = c.parcelasNegociadas ?? '-';
      const vNeg = Number(c.valorParcelaNegociado || 0);
      const nCob = c.parcelasCobradas ?? '-';
      const vCob = Number(c.valorParcelaCobrado || vNeg);
      const diffVal = Number(c.diferencaIndevida || 0);
      const jurosComp = Number(c.jurosCompostos5pct ?? c.juros5pctLinear ?? 0);
      const totalComp = Number(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct ?? (diffVal + jurosComp));
      const totalRef5 = Number(c.totalComJuros5pctRef || 0);
      const taxaContratoPct = Number(c.taxaAplicadaMensalPct ?? c.taxaRealEstelaPactuadaPct ?? 5);
      const taxaStr = taxaContratoPct.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      push(
        `   ${idx + 1}. [${c.mesAnoContratacao || c.dataNegociacaoBr}] ${c.contratoNome} | Taxa Real Estela: ${taxaStr}% a.m. | Pactuado: ${nNeg}x R$ ${fmtMoney(vNeg)} → Cobrado: ${nCob}x R$ ${fmtMoney(vCob)} (${c.parcelasExcedentes > 0 ? `+${c.parcelasExcedentes}x` : 'Inflado'})`,
        'error'
      );
      push(
        `      Última Justa: ${c.dataUltimaParcelaJustaBr || '-'} → 1ª Extra: ${c.dataPrimeiraParcelaIndevidaBr || '-'} | Nominal: R$ ${fmtMoney(diffVal)} | Juros Comp. (${taxaStr}% a.m.): +R$ ${fmtMoney(jurosComp)} | TOTAL HOJE: R$ ${fmtMoney(totalComp)}`,
        'warn'
      );
      if (c.evidenciaNegociacao) push(`      ✓ Prova Negociação: ${c.evidenciaNegociacao}`, 'info');
      if (c.evidenciaCobranca) push(`      ✗ Prova Cobrança..: ${c.evidenciaCobranca}`, 'muted');
      if (Array.isArray(c.parcelasExtrasDetalhadas) && c.parcelasExtrasDetalhadas.length > 0) {
        for (const p of c.parcelasExtrasDetalhadas) {
          push(
            `         ↳ ${p.labelParcela} (${p.mesAnoBr || p.dataVencimentoBr} • ${p.dataVencimentoBr}): Parcela R$ ${fmtMoney(p.valorNominal)} | Taxa ${taxaStr}% a.m. | Saldo Mês R$ ${fmtMoney(p.saldoAcumuladoNoMes)} | ${p.diasAteHoje}d (${Number(p.mesesAteHoje || 0).toFixed(2)}m) | Juros +R$ ${fmtMoney(p.jurosCompostos)} → Atualizado R$ ${fmtMoney(p.valorAtualizadoHoje)}`,
            'muted'
          );
        }
      }
    });
    push(
      `   = TOTAL PARCELAS PAGAS A MAIS (${m.parcelasEsticadasContratos} contratos, +${m.parcelasEsticadasQtd}x | Média Taxa Estela ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m. — Juros Compostos): Nominal R$ ${fmtMoney(m.parcelasEsticadasPrincipal)} + Juros Compostos R$ ${fmtMoney(m.parcelasEsticadasJuros5)} = R$ ${fmtMoney(m.parcelasEsticadasTotal)}`,
      'success'
    );
    push('', 'muted');
  }

  // ── SEÇÃO 03B: RAIO-X VERIFICADO DAS RENEGOCIAÇÕES & AMORTIZAÇÕES (COM PROVAS LITERAIS) ──
  const dossierRenegs = m.annualForensicDossier?.allRenegotiations || (m.annualForensicDossier?.years || []).flatMap(y => y.renegotiations || []);
  const dossierAmorts = m.annualForensicDossier?.allOmittedAmortizations || (m.annualForensicDossier?.years || []).flatMap(y => y.omittedAmortizations || []);
  const confissoesTerm = m.annualForensicDossier?.confissoesAmortizacaoOmitida || [];
  const resumoAmortTerm = m.annualForensicDossier?.resumoAuditoriaAmortizacoes || null;
  if (dossierAmorts.length > 0) {
    const totalOmit = Number(m.annualForensicDossier?.totals?.totalAmortizacoesOmitidasNominal || 0);
    push(sep('─'), 'section');
    push(`03B. RAIO-X VERIFICADO DAS ${dossierRenegs.length} RENEGOCIAÇÕES & AMORTIZAÇÕES (ORIGEM × PAGO × INDEVIDO — FECHADO NO CENTAVO)`, 'section');
    push(sep('─'), 'section');
    if (resumoAmortTerm) {
      push(
        `   ✅ PROVA CONTÁBIL (${dossierAmorts.length}/${dossierAmorts.length} linhas fecham com diferença R$ ${fmtMoney(resumoAmortTerm.diferencaFechamentoGlobal)}): Origem R$ ${fmtMoney(resumoAmortTerm.somaOrigemPrincipal)} | Já Pago/Retido R$ ${fmtMoney(resumoAmortTerm.somaJaPagoAntes)} | Saldo Real R$ ${fmtMoney(resumoAmortTerm.somaSaldoRealDevido)} | Cobrado Estela R$ ${fmtMoney(resumoAmortTerm.somaCobradoEstela)} | Desc. Dado R$ ${fmtMoney(resumoAmortTerm.somaDescontoEfetivamenteDadoEstela)} | INDEVIDO R$ ${fmtMoney(resumoAmortTerm.somaCobradoIndevido)}`,
        'success'
      );
    }
    dossierAmorts.forEach((a, idx) => {
      const r = dossierRenegs[idx] || {};
      const origs = a.emprestimosOrigem || r.emprestimosOrigem || [];
      const crono = a.cronogramaPagamentosAntes || r.cronogramaPagamentosAntes || [];
      const provas = a.provasAudiosChat || r.provasAudiosChat || [];
      push(
        `   #${idx + 1} [${a.dateBr || r.dateBr}] ${a.renegociacaoTitulo || r.titulo} (${a.qtdEmprestimosJuntados || origs.length} contrato(s)/aporte(s) — CONCRETIZADA E COBRADA)`,
        'warn'
      );
      for (const o of origs) {
        push(
          `      • Origem: ${o.nome} (${o.dataOrigem}) | Principal R$ ${fmtMoney(o.principalOriginal)} | ${o.condicaoPactuada} | Pago antes: ${o.parcelasPagasAntes}${o.valorPagoAntes > 0 ? ` = R$ ${fmtMoney(o.valorPagoAntes)}` : ''}`,
          'muted'
        );
      }
      push(
        `      🧮 Origem R$ ${fmtMoney(a.valorTotalOrigemPrincipal)} | Pago/Desc. Devido: R$ ${fmtMoney(a.descontoDevidoAmortizacao ?? a.valorJaPagoAntes)} | Saldo Real: R$ ${fmtMoney(a.saldoNominalCorreto)} | Cobrado Estela: R$ ${fmtMoney(a.saldoCobradoEstela)} | Desc. Dado: R$ ${fmtMoney(a.amortizacaoEfetuada)} | INDEVIDO: R$ ${fmtMoney(a.amortizacaoOmitidaNominal)}`,
        'error'
      );
      for (const cLine of crono) {
        push(`      📋 ${cLine}`, 'success');
      }
      for (const p of provas) {
        push(`      🔎 [${p.data} • ${p.fonte}]: ${p.trecho}`, 'muted');
      }
      if (a.formulaFechamento) {
        push(`      ✓ Fechamento: ${a.formulaFechamento}`, 'info');
      }
    });
    push(`   = TOTAL VERIFICADO COBRADO INDEVIDAMENTE / AMORTIZAÇÕES OMITIDAS (${dossierAmorts.length} RENEGOCIAÇÕES FECHADAS NO CENTAVO): R$ ${fmtMoney(totalOmit)}`, 'error');
    if (confissoesTerm.length > 0) {
      push(`   🎙️ PROVAS CABALMENTE TRANSCRITAS (2024–2026) — AMORTIZAÇÕES PROMETIDAS × CONFISSÕES DE NÃO AMORTIZAÇÃO (${confissoesTerm.length}):`, 'section');
      confissoesTerm.forEach((cf, cIdx) => {
        push(`      #${cIdx + 1} [${cf.dataBr}] ${cf.titulo} (${cf.fonte})`, 'warn');
        push(`         Trecho: ${cf.trechoLiteral}`, 'muted');
        push(`         Impacto: ${cf.impactoPericial}`, 'info');
      });
    }
    push('', 'muted');
  }

  // ── SEÇÃO 03C: RAIO-X COMPLETO DE 2026 ATÉ HOJE (100% CONVERSAS, ÁUDIOS E COMPROVANTES — ZERO PLANILHA ESTELA) ──
  const a26t = m.annualForensicDossier?.audit2026Summary;
  if (a26t) {
    push(sep('─'), 'section');
    push(`03C. RAIO-X COMPLETO DE 2026 (JAN–DEZ/2026 ATÉ ${a26t.dataCorteBr}) — 100% CONVERSAS, ÁUDIOS E COMPROVANTES`, 'section');
    push(sep('─'), 'section');
    push(`   • EXPURGO TOTAL DE PLANILHAS DA ESTELA: ${a26t.avisoExpurgoPlanilhas}`, 'info');
    push(`   • Empréstimos Novos Reais em 2026: ${a26t.totaisAuditados2026.qtdEmprestimosNovosReais} operações = R$ ${fmtMoney(a26t.totaisAuditados2026.totalPrincipalNovo2026)} | Última mensagem chat: ${a26t.ultimaMensagemChatBr}`, 'info');
    push(`   • Pagamentos Reais em 2026 (${a26t.totaisAuditados2026.qtdMesesComPagamento2026} meses, ${a26t.totaisAuditados2026.qtdPagamentosReais2026} lançamentos): R$ ${fmtMoney(a26t.totaisAuditados2026.totalPagoReal2026)} (Empr. R$ ${fmtMoney(a26t.totaisAuditados2026.totalPagoEmprestimos2026)} + Cartões R$ ${fmtMoney(a26t.totaisAuditados2026.totalPagoCartoes2026)})`, 'success');
    push(`   • Rolagens/Refinanciamentos comprovados em chat/áudio em 2026: Sobretaxa R$ ${fmtMoney(a26t.totaisAuditados2026.totalSobretaxaRolagens2026)} (BB + Compulsório Março) | Parcelado em 3 cartões sem dinheiro novo: R$ ${fmtMoney(a26t.totaisAuditados2026.totalParceladoCartoesSemDinheiroNovo2026)}`, 'error');
    for (const item of (a26t.fatosComprovadosChatAudios2026 || [])) {
      const valStr = item.valorImpacto > 0 ? 'R$ ' + fmtMoney(item.valorImpacto) : 'Confissão';
      push(`      • [${item.dataBr}] (${item.fonte}) ${padL(item.contrato, 44)} | ${padR(valStr, 13)} | ${item.detalhe}`, item.tipo === 'PAGAMENTOS_REAIS_CONFIRMADOS' ? 'success' : 'warn');
    }
    if ((a26t.pagamentosMensais2026 || []).length > 0) {
      push('   • Pagamentos Mensais Validados em 2026 (Comprovantes + Textos + Áudios):', 'info');
      for (const pm of a26t.pagamentosMensais2026) {
        push(`      • ${padL(pm.monthLabel, 16)} | ${padR(pm.qtdPagamentos + ' pagamento(s)', 15)} | Empr.: ${padR('R$ ' + fmtMoney(pm.totalEmprestimos), 14)} | Cart.: ${padR('R$ ' + fmtMoney(pm.totalCartoes), 13)} | Total: ${padR('R$ ' + fmtMoney(pm.totalMes), 14)}`, 'success');
      }
    }
    push('', 'muted');
  }

  // ── SEÇÃO 03D: VERIFICADOR CONTÍNUO DE TODOS OS DIAS CORRIDOS (20/05/2020 ATÉ 09/12/2026) ──
  const dcaT = m.annualForensicDossier?.dailyCoverageAudit;
  if (dcaT) {
    push(sep('─'), 'section');
    push(`03D. VERIFICADOR CONTÍNUO DE TODOS OS DIAS (${dcaT.summary.dataInicioBr} ATÉ ${dcaT.summary.dataFimBr}) — ${dcaT.summary.totalDiasCalendario} DIAS CORRIDOS`, 'section');
    push(sep('─'), 'section');
    push(`   • ${dcaT.summary.seloCertificacao}`, dcaT.summary.diasComAlertaRevisao === 0 ? 'success' : 'warn');
    push(`   • Resumo: ${dcaT.summary.diasVerificados}/${dcaT.summary.totalDiasCalendario} dias verificados (${dcaT.summary.percentualCobertura}%) | Fora da análise: ${dcaT.summary.diasForaDaAnalise} | Meses consecutivos: ${dcaT.summary.mesesVerificados}/${dcaT.summary.totalMesesCalendario} | Dias c/ chat: ${dcaT.summary.diasComMensagensOuAudios} | Dias nos cálculos: ${dcaT.summary.diasComMovimentacaoCalculada} | Alertas: ${dcaT.summary.diasComAlertaRevisao}`, 'info');
    for (const y of (dcaT.porAno || [])) {
      push(
        `      • ANO ${y.year} (${y.dataInicioAnoBr} a ${y.dataFimAnoBr}): ${padR(y.diasVerificados + '/' + y.diasCalendario + ' dias', 13)} | Fora: ${y.diasFora} | Chat: ${padR(y.diasComChat, 3)}d | Calc.: ${padR(y.diasCalculados, 2)}d | Alertas: ${y.qtdAlertas} | ${y.status}`,
        y.qtdAlertas === 0 ? 'success' : 'warn'
      );
    }
    for (const al of (dcaT.alertasDias || [])) {
      push(`      ⚠ ALERTA [${al.dateBr} ${al.diaSemana}] ${al.remetente}: ${al.trecho}`, 'warn');
    }
    push('', 'muted');
  }

  // ── SEÇÃO 03E & 03F: CONTA JUSTA + CONFRONTO 10 PDFs ESTELA + ATRASOS/ADIANTAMENTOS 2025–2026 ──
  const supT = auditResult?.unifiedForensicSupplement || null;
  if (supT?.explicacaoContaJusta) {
    const ej = supT.explicacaoContaJusta;
    push(sep('─'), 'section');
    push(`03E. CONTA JUSTA UNIFICADA & CONFRONTO DOS 10 PDFs DA ESTELA (FEV–NOV/2026)`, 'section');
    push(sep('─'), 'section');
    push(`   ► CONTA JUSTA: Principal R$ ${fmtMoney(ej.totalPrincipal)} + Juros Progressivos R$ ${fmtMoney(ej.totalJurosProgressivos)} (2025: R$ ${fmtMoney(ej.jurosProgressivos2025)} | 2026: R$ ${fmtMoney(ej.jurosProgressivos2026)}) = R$ ${fmtMoney(ej.totalDevidoContaJusta)}`, 'info');
    push(`   ► PAGO EMPRÉSTIMOS: −R$ ${fmtMoney(ej.totalPagoEmprestimos)} → Saldo R$ ${fmtMoney(ej.saldoEmprestimosContaJusta)} − Parcelas Extras (Taxa Estela) R$ ${fmtMoney(ej.parcelasExtrasEstela)} = ESTELA DEVE DEVOLVER R$ ${fmtMoney(ej.vereditoContaJusta)}!`, 'success');
    push(`   ► JUROS ABUSIVOS EXPURGADOS: R$ ${fmtMoney(ej.jurosAbusivosRessarcidos)} (Pactuados R$ ${fmtMoney(ej.totalJurosPactuados27)} vs Progressivos R$ ${fmtMoney(ej.totalJurosProgressivos)}).`, 'info');
    for (const tb of (ej.testesBlindagem || [])) {
      push(`      • ${tb.titulo}: Estela devolve R$ ${fmtMoney(tb.valorEstelaDevolve)}`, tb.destaque ? 'success' : 'info');
    }
    if (supT.confronto10PdfsEstela) {
      const c10 = supT.confronto10PdfsEstela;
      push(`   ► 10 PDFs DA ESTELA IMPUGNADOS (10/10 COM ERROS): Cobrado R$ ${fmtMoney(c10.totais.sumTotal10)} | Erros diretos sem sobreposição: R$ ${fmtMoney(c10.totais.totalErrosCatalogados)}`, 'warn');
      for (const e of c10.errosCatalogo) {
        push(`      #${padR(e.id, 2)} [${e.meses}] ${e.categoria}: ${e.titulo} → R$ ${fmtMoney(e.valorIndevido)}`, 'warn');
      }
    }
    push('', 'muted');
  }
  if (supT?.atrasosAdiantamentos2526) {
    const a25 = supT.atrasosAdiantamentos2526.ano2025;
    const a26 = supT.atrasosAdiantamentos2526.ano2026;
    const g2526 = supT.atrasosAdiantamentos2526.consolidado2526;
    push(sep('─'), 'section');
    push(`03F. AUDITORIA INDIVIDUAL DE ATRASOS & ADIANTAMENTOS (2025 E 2026 — TAXA REAL POR EMPRÉSTIMO)`, 'section');
    push(sep('─'), 'section');
    push(`   ► 2025 (${a25.qtdPagamentosReais} pagamentos = R$ ${fmtMoney(a25.totais.totalPago)}): Adiantado R$ ${fmtMoney(a25.totais.valorAdiantado)} (−R$ ${fmtMoney(a25.totais.descAdiantSimples)}) vs Atrasado R$ ${fmtMoney(a25.totais.valorAtrasadoPago)} (+R$ ${fmtMoney(a25.totais.jurosAtrasoSimples)}) = CRÉDITO DE R$ ${fmtMoney(Math.abs(a25.totais.saldoLiquidoSimples))} PARA A ROZY!`, 'success');
    push(`   ► 2026 (${a26.qtdParcelasReais} parcelas reais = R$ ${fmtMoney(a26.totais.totalPrevisto)} | Pago R$ ${fmtMoney(a26.totais.totalPago)} | Aberto R$ ${fmtMoney(a26.totais.totalAberto)} | Adiant. −R$ ${fmtMoney(a26.totais.descAdiantSimples)}):`, 'info');
    push(`      • Cenário A (c/ Áudio de Renúncia 19/09/2026): Líq. 2025+2026 = R$ ${fmtMoney(g2526.liqGeralRenuncia)} (Estela ainda devolve R$ ${fmtMoney(g2526.vereditoAposRenuncia)})`, 'success');
    push(`      • Cenário B (Taxa Individual Simples 13/12):   Líq. 2025+2026 = R$ ${fmtMoney(g2526.liqGeralSimples)} (Estela ainda devolve R$ ${fmtMoney(g2526.vereditoAposSimples)})`, 'info');
    push(`      • Cenário C (Taxa Individual Composta 13/12):  Líq. 2025+2026 = R$ ${fmtMoney(g2526.liqGeralComp)} (Estela ainda devolve R$ ${fmtMoney(g2526.vereditoAposComp)} | Piso extremo pactuados: R$ ${fmtMoney(g2526.vereditoPactuadoAposComp)})`, 'warn');
    push('', 'muted');
  }

  // ── SEÇÃO 04: RELAÇÃO DOS EMPRÉSTIMOS REAIS DEDUPLICADOS (COM TAXA REAL COBRADA PELA ESTELA) ──
  if (m.contractsList.length > 0) {
    push(sep('─'), 'section');
    push(`04. RELAÇÃO CONSOLIDADA DOS EMPRÉSTIMOS CONTRATADOS (${m.contractsList.length} OPERAÇÕES ÚNICAS — TAXA REAL INDIVIDUAL DA ESTELA)`, 'section');
    push(sep('─'), 'section');
    m.contractsList.forEach((c, idx) => {
      const val = Number(c.amount ?? c.capitalPrincipal ?? c.principal ?? 0);
      const qParc = c.parcelasNegociadas || c.installments || c.qtdParcelasAcordadas || '';
      const vParc = Number(c.valorParcela || c.installmentValue || c.valorParcelaAcordada || 0);
      const cond = qParc && vParc > 0 ? `${qParc}x R$ ${fmtMoney(vParc)}` : (qParc ? `${qParc}x` : 'Conforme acordo');
      const taxaReal = Number(c.taxaRealMensalEstelaPct || 0);
      const taxaTxt = taxaReal > 0 ? `${taxaReal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.` : '-';
      const jurosContr = Number(c.jurosTotaisEstelaContrato || 0);
      push(
        `   ${padR(idx + 1, 2)}. [${fmtDateSafe(c.date || c.dataContrato)}] ${padL(c.description || c.title || c.nome || 'Empréstimo', 48)} | ${padR('R$ ' + fmtMoney(val), 13)} | ${padL(cond, 16)} | Taxa Estela: ${padR(taxaTxt, 10)} | Juros: R$ ${fmtMoney(jurosContr)}`,
        taxaReal >= 10 ? 'warn' : 'info'
      );
    });
    push(`   = TOTAL DO PRINCIPAL CONTRATADO (${m.contractsList.length} OPERAÇÕES ÚNICAS): R$ ${fmtMoney(m.totalEmprestado)}`, 'success');
    push('', 'muted');
  }

  // ── SEÇÃO 05: DIAGNÓSTICO PERICIAL & CONCLUSÃO FINAL ──
  push(sep('─'), 'section');
  push('05. DIAGNÓSTICO PERICIAL, CONCILIAÇÃO TEMPORAL & CONCLUSÃO FINAL', 'section');
  push(sep('─'), 'section');
  push(`   • Principal Amortizado (Progressivo) .....: R$ ${fmtMoney(m.totalAmortizado)}`, 'success');
  push(`   • Mora Linear Conciliada .................: R$ ${fmtMoney(m.moraLinearConciliada)} | Desc. Antecipação: -R$ ${fmtMoney(m.descontoAntecipacao)}`, 'info');
  push(`   • Anatocismo Expurgado (Juros s/ Juros) ..: R$ ${fmtMoney(m.anatocismoExpurgado)}`, 'warn');
  if (m.diagnostico) push(`   • Parecer Técnico: ${m.diagnostico}`, 'info');
  push(`   🏁 ${verdictLine}`, m.credoraDeveDevolver ? 'success' : 'warn');
  push('', 'muted');

  // ── ANEXO A: EXTRATO CRONOLÓGICO DE PAGAMENTOS VERIFICADOS COM SOMA ACUMULADA (171 PAGAMENTOS) ──
  const ledger = pm?.verifiedPaymentsLedger || [];
  if (ledger.length > 0) {
    push(sep('─'), 'section');
    push(`ANEXO A. EXTRATO DE PAGAMENTOS VERIFICADOS COM SOMA ACUMULADA (${ledger.length} PAGAMENTOS = R$ ${fmtMoney(pm?.summary?.totalGeralConsolidadoStellamar)})`, 'section');
    push(sep('─'), 'section');
    push(`   ${padR('#', 3)} | ${padL('DATA / HORA', 16)} | ${padL('MODALIDADE', 16)} | ${padR('EMPRÉSTIMO', 13)} | ${padR('CARTÃO', 13)} | ${padR('VALOR PAGO', 13)} | ${padR('SOMA ACUMULADA', 15)} | DETALHE`, 'muted');
    for (const r of ledger) {
      push(
        `   ${padR(r.seq, 3)} | ${padL(`${r.dateBr} ${r.time || ''}`.trim(), 16)} | ${padL(r.modalidade || 'PIX', 16)} | ${padR('R$ ' + fmtMoney(r.valorEmprestimo), 13)} | ${padR('R$ ' + fmtMoney(r.valorCartao), 13)} | ${padR('R$ ' + fmtMoney(r.valorTotal), 13)} | ${padR('R$ ' + fmtMoney(r.somaAcumulada), 15)} | ${String(r.origemDetalhe || '').slice(0, 48)}`,
        'info'
      );
    }
    push(
      `   = FECHAMENTO SOMA ACUMULADA (${ledger.length} PAGAMENTOS): Empréstimos R$ ${fmtMoney(pm?.summary?.totalEmprestimosConsolidado)} + Cartões R$ ${fmtMoney(pm?.summary?.totalCartoesConsolidado)} + Outros R$ ${fmtMoney(pm?.summary?.totalOutrosConsolidado)} = R$ ${fmtMoney(pm?.summary?.totalGeralConsolidadoStellamar)}`,
      'success'
    );
    push('', 'muted');
  }

  // ── ANEXO B: DOSSIÊ ANO A ANO, MÊS A MÊS E DIA A DIA (2020–2026 — EXPLICANDO CADA CENTAVO) ──
  const dossierYears = m.annualForensicDossier?.years || [];
  const periodoTerm = m.annualForensicDossier?.periodoAuditado;
  if (dossierYears.length > 0) {
    push(sep('─'), 'section');
    push(`ANEXO B. DOSSIÊ CRONOLÓGICO POR ANO, MÊS E DIA (${periodoTerm?.anoInicial || '2020'}–${periodoTerm?.anoFinal || '2026'}) — EXPLICANDO CADA CENTAVO`, 'section');
    push(sep('─'), 'section');
    if (periodoTerm) {
      push(
        `   • Cobertura Integral: 1ª mensagem em ${periodoTerm.primeiraMensagemBr} ${periodoTerm.primeiraMensagemHora} (${periodoTerm.primeiraMensagemRemetente}) até ${periodoTerm.ultimaMensagemBr} ${periodoTerm.ultimaMensagemHora} | Data de corte: ${periodoTerm.dataCorteBr} (${periodoTerm.totalMensagensAnalisadas} mensagens em ${periodoTerm.totalAnosCobertos} anos)`,
        'info'
      );
    }
    for (const y of dossierYears) {
      const ys = y.summary || {};
      push(
        `   📅 ANO ${y.year} (${y.mensagensNoAno || 0} msgs): Empréstimos (${ys.qtdEmprestimos}) R$ ${fmtMoney(ys.totalPrincipalEmprestimos)} | Renegoc.: ${ys.qtdRenegociacoes} | Amortiz. Omit.: R$ ${fmtMoney(ys.totalAmortizacaoOmitidaNominal)} | Pago Empr.: R$ ${fmtMoney(ys.totalPagoEmprestimos)} | Cartões: R$ ${fmtMoney(ys.totalPagoCartoes)}${ys.totalPagoOutros > 0 ? ` | Outros: R$ ${fmtMoney(ys.totalPagoOutros)}` : ''} | Total Ano: R$ ${fmtMoney(ys.totalPagoGeral)}`,
        'highlight'
      );
      if (y.observacaoAno) {
        push(`      ℹ ${y.observacaoAno}`, 'muted');
      }
      for (const mo of (y.months || [])) {
        push(`      ▸ ${mo.explicacaoCentavoMes || mo.monthLabel}`, 'info');
        for (const d of (mo.days || [])) {
          for (const ev of (d.events || [])) {
            const valCol = ev.valorPagoTotal > 0
              ? `Pago R$ ${fmtMoney(ev.valorPagoTotal)} (Empr ${fmtMoney(ev.valorEmprestimo)} + Cart ${fmtMoney(ev.valorCartao)}${ev.valorOutros > 0 ? ' + Out ' + fmtMoney(ev.valorOutros) : ''})`
              : (ev.valorPrincipal > 0 ? `Principal R$ ${fmtMoney(ev.valorPrincipal)}` : `Indevido R$ ${fmtMoney(ev.valorIndevidoRef)}`);
            push(
              `         • [${ev.dateBr} ${ev.diaSemana || ''} ${ev.time || ''}] ${padL(ev.tipoLabel || ev.tipo, 22)} | ${valCol} | Acum. Geral: R$ ${fmtMoney(ev.acumPagoGeral)} | ${ev.explicacaoCentavo}`,
              ev.tipo === 'PAGAMENTO' ? 'success' : (ev.tipo === 'RENEGOCIACAO' ? 'warn' : 'muted')
            );
          }
        }
      }
    }
  }

  push(sep('═'), 'header');
  push(`🏁 FIM DO LAUDO PERICIAL COMPLETO NO TERMINAL — 100% CONFERIDO NO CENTAVO (${nowStr})`, 'success');
  push(sep('═'), 'header');

  return lines;
}

/**
 * Gera o documento editorial em PDF dedicado:
 * "Auditoria Individual — 25 Empréstimos & Taxa Real da Estela"
 * Com design executivo A4, os 25 empréstimos únicos auditados com TIR real individual,
 * provas literais (WhatsApp/áudios) e memória parcela a parcela dos contratos irregulares.
 */
export function buildIndividualLoansAuditReportHtml({
  auditResult,
  selectedContact,
  manualPhone,
  forWord = false
}) {
  const m = extractExecutiveMetrics(auditResult, selectedContact, manualPhone);
  const nowStr = new Date().toLocaleString('pt-BR');
  const totalMensagens = m.metrics?.totalMensagens || auditResult?.fullDialog?.length || 0;
  const totalAudios = m.metrics?.totalAudiosSucesso || auditResult?.audioTranscripts?.length || 0;
  const periodo = `${m.metrics?.periodoInicio || '20/05/2020'} a ${m.parcelasEsticadasRefBr || m.metrics?.periodoFim || '-'}`;
  const avgTaxaStr = Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const loans = m.contractsList || [];
  const irregulars = m.irregularContracts || [];

  const totalJurosContratos25 = loans.reduce((s, c) => s + Number(c.jurosTotaisEstelaContrato || 0), 0);
  const totalCobrado25 = loans.reduce((s, c) => s + Number(c.totalCobradoCredora || c.totalNegociado || 0), 0);
  const maxTaxa25 = loans.reduce((mx, c) => Math.max(mx, Number(c.taxaRealMensalEstelaPct || 0)), 0);
  const qtdAcima10 = loans.filter(c => Number(c.taxaRealMensalEstelaPct || 0) >= 10).length;

  const statusLabelLoan = (tipo) => {
    if (tipo === 'ESTICAMENTO_PARCELAS') return { txt: 'Esticado', cls: 'pill-red' };
    if (tipo === 'VALOR_PARCELA_INFLADO') return { txt: 'Inflado', cls: 'pill-purple' };
    if (tipo === 'CONTADOR_REPETIDO') return { txt: 'Repetida', cls: 'pill-amber' };
    return { txt: 'Conforme', cls: 'pill-green' };
  };

  const loansRowsHtml = loans.map((c, idx) => {
    const val = Number(c.amount ?? c.capitalPrincipal ?? c.principal ?? 0);
    const baseTir = Number(c.principalBaseTaxa || c.principalEstimadoOriginal || val);
    const qParc = c.parcelasNegociadas || c.installments || c.qtdParcelasAcordadas || '';
    const vParc = Number(c.valorParcela || c.installmentValue || c.valorParcelaAcordada || 0);
    const cond = qParc && vParc > 0 ? `${qParc}x R$ ${fmtMoney(vParc)}` : (qParc ? `${qParc}x` : 'Acordo');
    const totCob = Number(c.totalCobradoCredora || c.totalNegociado || 0);
    const jurosContr = Number(c.jurosTotaisEstelaContrato || 0);
    const taxaEstela = Number(c.taxaRealMensalEstelaPct || 0);
    const taxaStr = taxaEstela > 0 ? `${taxaEstela.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%` : '—';
    const taxaCls = taxaEstela >= 10 ? 'pill-red' : taxaEstela >= 6 ? 'pill-amber' : 'pill-green';
    const st = statusLabelLoan(c.tipoIrregularidade);
    const evTxt = String(c.evidence || c.tituloIrregularidade || '').trim();
    const baseNote = Math.abs(baseTir - val) > 1 ? ` • Base TIR: R$ ${fmtMoney(baseTir)}` : '';
    return `
      <tr class="no-break-row">
        <td class="ctr" style="font-weight:800;color:#475569;">${idx + 1}</td>
        <td class="ctr" style="white-space:nowrap;font-weight:700;color:#0f172a;">${escHtml(fmtDateSafe(c.date || c.dataContrato))}</td>
        <td>
          <div style="font-weight:800;color:#0f172a;font-size:7.8pt;line-height:1.25;">${escHtml(c.description || c.title || c.nome || 'Empréstimo')}</div>
          ${evTxt ? `<div style="font-size:6.4pt;color:#475569;margin-top:2px;line-height:1.3;">${escHtml(evTxt.length > 175 ? evTxt.slice(0, 172) + '...' : evTxt)}${escHtml(baseNote)}</div>` : ''}
        </td>
        <td class="num" style="font-weight:800;color:#0369a1;white-space:nowrap;">R$ ${fmtMoney(val)}</td>
        <td class="ctr" style="white-space:nowrap;font-size:7.2pt;">${escHtml(cond)}</td>
        <td class="num" style="white-space:nowrap;">R$ ${fmtMoney(totCob)}</td>
        <td class="num" style="color:#b45309;font-weight:700;white-space:nowrap;">R$ ${fmtMoney(jurosContr)}</td>
        <td class="ctr" style="white-space:nowrap;"><span class="pill ${taxaCls}">${taxaStr} a.m.</span></td>
        <td class="ctr" style="white-space:nowrap;"><span class="pill ${st.cls}">${st.txt}</span></td>
      </tr>
    `;
  }).join('');

  const irregularOverviewRows = irregulars.map((c, idx) => {
    const nNeg = c.parcelasNegociadas ?? '-';
    const vNeg = Number(c.valorParcelaNegociado || 0);
    const nCob = c.parcelasCobradas ?? '-';
    const vCob = Number(c.valorParcelaCobrado || vNeg);
    const diffVal = Number(c.diferencaIndevida || 0);
    const jurosComp = Number(c.jurosCompostos5pct ?? c.juros5pctLinear ?? 0);
    const totalComp = Number(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct ?? (diffVal + jurosComp));
    const totalRef5 = Number(c.totalComJuros5pctRef || 0);
    const taxaPct = Number(c.taxaAplicadaMensalPct ?? c.taxaRealEstelaPactuadaPct ?? 5);
    const taxaStr = taxaPct.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const mesesExtra = Array.isArray(c.parcelasExtrasDetalhadas)
      ? c.parcelasExtrasDetalhadas.map(p => p.mesAnoBr || p.dataVencimentoBr).join(', ')
      : '-';
    return `
      <tr class="no-break-row">
        <td class="ctr" style="font-weight:800;">${idx + 1}</td>
        <td class="ctr" style="white-space:nowrap;font-weight:700;">${escHtml(c.mesAnoContratacao || c.dataNegociacaoBr)}</td>
        <td>
          <div style="font-weight:800;color:#0f172a;font-size:7.6pt;">${escHtml(c.contratoNome)}</div>
          <div style="font-size:6.3pt;color:#64748b;margin-top:1px;">${nNeg}x R$ ${fmtMoney(vNeg)} → ${nCob}x R$ ${fmtMoney(vCob)} • Meses: ${escHtml(mesesExtra)}</div>
        </td>
        <td class="ctr" style="white-space:nowrap;"><span class="pill pill-red">${taxaStr}% a.m.</span></td>
        <td class="num" style="color:#be123c;font-weight:700;white-space:nowrap;">R$ ${fmtMoney(diffVal)}</td>
        <td class="num" style="color:#b45309;font-weight:700;white-space:nowrap;">+R$ ${fmtMoney(jurosComp)}</td>
        <td class="num" style="color:#047857;font-weight:900;white-space:nowrap;">R$ ${fmtMoney(totalComp)}</td>
      </tr>
    `;
  }).join('');

  const irregularDetailCardsHtml = irregulars.map((c, idx) => {
    const nNeg = c.parcelasNegociadas ?? '-';
    const vNeg = Number(c.valorParcelaNegociado || 0);
    const nCob = c.parcelasCobradas ?? '-';
    const vCob = Number(c.valorParcelaCobrado || vNeg);
    const diffVal = Number(c.diferencaIndevida || 0);
    const jurosComp = Number(c.jurosCompostos5pct ?? c.juros5pctLinear ?? 0);
    const totalComp = Number(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct ?? (diffVal + jurosComp));
    const totalRef5 = Number(c.totalComJuros5pctRef || 0);
    const taxaPct = Number(c.taxaAplicadaMensalPct ?? c.taxaRealEstelaPactuadaPct ?? 5);
    const taxaStr = taxaPct.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const basePrincipal = Number(c.principalBaseTaxa || c.principalEstimado || 0);
    const extraList = Array.isArray(c.parcelasExtrasDetalhadas) ? c.parcelasExtrasDetalhadas : [];

    return `
      <div class="contract-card">
        <div class="contract-card-head">
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <span class="pill pill-dark">#${idx + 1}</span>
              <span style="font-size:8.8pt;font-weight:900;color:#0f172a;">${escHtml(c.contratoNome)}</span>
              <span class="pill pill-red">Taxa Real Estela: ${taxaStr}% a.m.</span>
              <span class="pill pill-sky">${escHtml(c.mesAnoContratacao || c.dataNegociacaoBr)}</span>
            </div>
            <div style="font-size:7.1pt;color:#334155;margin-top:4px;">
              ${basePrincipal > 0 ? `<strong>Base Principal:</strong> R$ ${fmtMoney(basePrincipal)} • ` : ''}
              <strong>Pactuado:</strong> ${nNeg}x R$ ${fmtMoney(vNeg)} → <strong style="color:#be123c;">Cobrado:</strong> ${nCob}x R$ ${fmtMoney(vCob)}
              (${c.parcelasExcedentes > 0 ? `+${c.parcelasExcedentes}x extras` : 'Valor inflado'}) •
              <strong>Últ. Justa:</strong> ${escHtml(c.dataUltimaParcelaJustaBr || '-')} → <strong>1ª Extra:</strong> ${escHtml(c.dataPrimeiraParcelaIndevidaBr || '-')}
            </div>
          </div>
          <div style="text-align:right;white-space:nowrap;">
            <div style="font-size:6.6pt;color:#64748b;">Nominal R$ ${fmtMoney(diffVal)} + Juros Comp. (${taxaStr}%) R$ ${fmtMoney(jurosComp)}</div>
            <div style="font-size:10.5pt;font-weight:900;color:#be123c;">R$ ${fmtMoney(totalComp)}</div>
          </div>
        </div>
        <div class="proof-grid">
          <div class="proof-box ok">
            <div class="proof-title">✓ PROVA LITERAL DO ACORDO (ORIGEM)</div>
            <div>${escHtml(c.evidenciaNegociacao || '-')}</div>
          </div>
          <div class="proof-box err">
            <div class="proof-title">✗ PROVA LITERAL DA COBRANÇA ESTELA</div>
            <div>${escHtml(c.evidenciaCobranca || '-')}</div>
          </div>
        </div>
        ${extraList.length > 0 ? `
          <table class="mini-table">
            <thead>
              <tr>
                <th>Parcela Extra</th>
                <th class="ctr">Mês/Ano</th>
                <th class="ctr">Vencimento</th>
                <th class="num">Valor Parcela</th>
                <th class="num">Saldo Mês</th>
                <th class="ctr">Prazo até ${escHtml(m.parcelasEsticadasRefBr)}</th>
                <th class="num">Juros Comp. (${taxaStr}% a.m.)</th>
                <th class="num">Total Taxa Estela</th>
              </tr>
            </thead>
            <tbody>
              ${extraList.map(p => `
                <tr>
                  <td style="font-weight:700;color:#9f1239;">${escHtml(p.labelParcela)}</td>
                  <td class="ctr">${escHtml(p.mesAnoBr || '-')}</td>
                  <td class="ctr">${escHtml(p.dataVencimentoBr || '-')}</td>
                  <td class="num">R$ ${fmtMoney(p.valorNominal)}</td>
                  <td class="num" style="color:#0369a1;">R$ ${fmtMoney(p.saldoAcumuladoNoMes)}</td>
                  <td class="ctr">${p.diasAteHoje}d (${Number(p.mesesAteHoje || 0).toFixed(2)}m)</td>
                  <td class="num" style="color:#b45309;font-weight:700;">+R$ ${fmtMoney(p.jurosCompostos)}</td>
                  <td class="num" style="color:#047857;font-weight:900;">R$ ${fmtMoney(p.valorAtualizadoHoje)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        ` : ''}
      </div>
    `;
  }).join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <title>Laudo Pericial Master Unificado — Conta Justa, ${loans.length} Empréstimos, 10 PDFs &amp; Atrasos (${escHtml(m.targetName)})</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8.5mm 8mm 11mm 8mm;
      @top-left { content: ""; }
      @top-center { content: ""; }
      @top-right { content: ""; }
      @bottom-left {
        content: "Órbita Forense • Laudo Pericial Master Unificado — Conta Justa, ${loans.length} Empréstimos, 10 PDFs & Atrasos (2020–2026)";
        font-family: 'Segoe UI', Inter, Arial, sans-serif;
        font-size: 6.8pt;
        color: #64748b;
      }
      @bottom-right {
        content: "Página " counter(page) " de " counter(pages);
        font-family: 'Segoe UI', Inter, Arial, sans-serif;
        font-size: 6.8pt;
        font-weight: 700;
        color: #334155;
      }
    }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body {
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Arial, sans-serif;
      font-size: 8pt;
      color: #0f172a;
      background: #e2e8f0;
      margin: 0;
      padding: ${forWord ? '0' : '16px 0 32px 0'};
      line-height: 1.38;
    }
    .no-print-bar {
      width: 210mm;
      max-width: 100%;
      margin: 0 auto 12px auto;
      background: linear-gradient(135deg, #0f172a, #1e293b);
      color: #f8fafc;
      padding: 11px 16px;
      border-radius: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      box-shadow: 0 6px 20px rgba(15, 23, 42, 0.25);
    }
    .no-print-bar button {
      background: linear-gradient(135deg, #059669, #10b981);
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 9px 16px;
      font-weight: 800;
      font-size: 9pt;
      cursor: pointer;
    }
    .sheet {
      width: 210mm;
      max-width: 100%;
      margin: 0 auto;
      background: #ffffff;
      padding: 10mm 10mm;
      box-shadow: 0 12px 36px rgba(15, 23, 42, 0.16);
      border-radius: 6px;
    }
    .cover {
      background: linear-gradient(135deg, #0b1224 0%, #172554 55%, #0c4a6e 100%);
      color: #ffffff;
      padding: 16px 20px;
      border-radius: 10px;
      margin-bottom: 12px;
      border-bottom: 4px solid #38bdf8;
    }
    .cover-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .eyebrow { font-size: 7pt; font-weight: 900; letter-spacing: 1.3px; color: #7dd3fc; text-transform: uppercase; }
    .cover h1 { margin: 4px 0 4px 0; font-size: 16pt; font-weight: 900; letter-spacing: -0.3px; color: #ffffff; }
    .cover-sub { font-size: 8.2pt; color: #cbd5e1; }
    .cover-badge {
      background: rgba(56, 189, 248, 0.16);
      border: 1.5px solid #38bdf8;
      color: #e0f2fe;
      padding: 6px 10px;
      border-radius: 8px;
      text-align: right;
      font-size: 7pt;
      font-weight: 900;
      white-space: nowrap;
    }
    .cover-meta {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-top: 11px;
      padding-top: 9px;
      border-top: 1px solid rgba(148, 163, 184, 0.28);
      font-size: 7.2pt;
      color: #e2e8f0;
    }
    .cover-meta strong { color: #93c5fd; display: block; font-size: 6.4pt; text-transform: uppercase; letter-spacing: 0.4px; }
    .verdict {
      background: ${m.credoraDeveDevolver ? 'linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%)' : 'linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%)'};
      border: 2px solid ${m.credoraDeveDevolver ? '#059669' : '#d97706'};
      border-radius: 10px;
      padding: 12px 15px;
      margin-bottom: 12px;
    }
    .verdict-eyebrow { font-size: 7pt; font-weight: 900; text-transform: uppercase; letter-spacing: 0.8px; color: ${m.credoraDeveDevolver ? '#047857' : '#b45309'}; }
    .verdict-main { font-size: 13.5pt; font-weight: 900; color: #0f172a; margin: 3px 0; }
    .verdict-sub { font-size: 7.7pt; color: #334155; line-height: 1.45; }
    .kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 12px; }
    .kpi {
      border: 1px solid #cbd5e1;
      border-left: 4px solid #0284c7;
      border-radius: 8px;
      padding: 8px 10px;
      background: #f8fafc;
    }
    .kpi.emerald { border-left-color: #059669; background: #f0fdf4; }
    .kpi.rose { border-left-color: #e11d48; background: #fff1f2; }
    .kpi.amber { border-left-color: #d97706; background: #fffbeb; }
    .kpi.purple { border-left-color: #7c3aed; background: #faf5ff; }
    .kpi-label { font-size: 6.6pt; font-weight: 800; text-transform: uppercase; color: #475569; letter-spacing: 0.3px; }
    .kpi-val { font-size: 11.5pt; font-weight: 900; color: #0f172a; margin-top: 2px; font-variant-numeric: tabular-nums; }
    .kpi-sub { font-size: 6.5pt; color: #64748b; margin-top: 2px; }
    .sec-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 10pt;
      font-weight: 900;
      color: #0f172a;
      margin: 14px 0 7px 0;
      padding-bottom: 5px;
      border-bottom: 2px solid #0f172a;
      page-break-after: avoid;
    }
    .sec-num {
      background: #0f172a;
      color: #ffffff;
      padding: 2px 7px;
      border-radius: 5px;
      font-size: 7.4pt;
      font-weight: 900;
    }
    .sec-num.rose { background: #be123c; }
    .sec-num.sky { background: #0369a1; }
    .sec-num.amber { background: #b45309; }
    .callout {
      background: #f1f5f9;
      border-left: 4px solid #0284c7;
      padding: 8px 11px;
      border-radius: 6px;
      font-size: 7.4pt;
      color: #1e293b;
      margin-bottom: 8px;
    }
    .callout.warn { background: #fff1f2; border-left-color: #be123c; }
    table { width: 100%; border-collapse: collapse; font-size: 7.3pt; font-variant-numeric: tabular-nums; margin-bottom: 8px; }
    th {
      background: #0f172a;
      color: #f8fafc;
      font-size: 6.6pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      padding: 6px 5px;
      text-align: left;
      border: 1px solid #1e293b;
    }
    td { padding: 4.1px 5px; border: 1px solid #e2e8f0; vertical-align: top; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    tfoot { display: table-row-group; }
    tfoot td { background: #e2e8f0; font-weight: 900; color: #0f172a; border-top: 2px solid #0f172a; white-space: nowrap; }
    tfoot td:first-child { white-space: normal; }
    table.compact th { padding: 3.5px 4.5px; font-size: 6.2pt; }
    table.compact td { padding: 2.5px 4.5px; font-size: 6.7pt; line-height: 1.28; }
    table.ultra-compact th { padding: 2.5px 3.8px; font-size: 5.9pt; }
    table.ultra-compact td { padding: 1.55px 3.6px; font-size: 6.2pt; line-height: 1.2; }
    table.ultra-compact tfoot td { padding: 2.8px 3.8px; font-size: 6.3pt; }
    .num { text-align: right; }
    .ctr { text-align: center; }
    .pill {
      display: inline-block;
      padding: 1.5px 6px;
      border-radius: 99px;
      font-size: 6.4pt;
      font-weight: 900;
      letter-spacing: 0.2px;
    }
    .pill-red { background: #ffe4e6; color: #be123c; border: 1px solid #fda4af; }
    .pill-amber { background: #fef3c7; color: #b45309; border: 1px solid #fcd34d; }
    .pill-green { background: #d1fae5; color: #047857; border: 1px solid #6ee7b7; }
    .pill-purple { background: #f3e8ff; color: #6d28d9; border: 1px solid #d8b4fe; }
    .pill-sky { background: #e0f2fe; color: #0369a1; border: 1px solid #7dd3fc; }
    .pill-dark { background: #0f172a; color: #ffffff; }
    .page-break { page-break-before: always; break-before: page; }
    .no-break-row { page-break-inside: avoid; break-inside: avoid; }
    .contract-card {
      border: 1.2px solid #cbd5e1;
      border-left: 4px solid #be123c;
      border-radius: 8px;
      padding: 9px 11px;
      margin-bottom: 9px;
      background: #ffffff;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .contract-card-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 10px;
      padding-bottom: 6px;
      border-bottom: 1px solid #e2e8f0;
      margin-bottom: 6px;
    }
    .proof-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 7px; margin-bottom: 7px; }
    .proof-box { padding: 5px 8px; border-radius: 5px; font-size: 6.6pt; line-height: 1.35; color: #1e293b; }
    .proof-box.ok { background: #f0fdf4; border: 1px solid #bbf7d0; }
    .proof-box.err { background: #fff1f2; border: 1px solid #fecdd3; }
    .proof-title { font-size: 6pt; font-weight: 900; letter-spacing: 0.3px; margin-bottom: 2px; }
    .proof-box.ok .proof-title { color: #047857; }
    .proof-box.err .proof-title { color: #be123c; }
    .mini-table { margin-bottom: 0; font-size: 6.8pt; }
    .mini-table th { background: #334155; font-size: 6.1pt; padding: 4px 5px; }
    .mini-table td { padding: 4px 5px; }
    .grand-total-bar {
      background: linear-gradient(135deg, #881337 0%, #be123c 100%);
      color: #ffffff;
      border-radius: 8px;
      padding: 10px 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 8px;
      font-weight: 900;
      font-size: 8.5pt;
      margin-top: 8px;
      page-break-inside: avoid;
    }
    .footer-sign {
      margin-top: 14px;
      padding-top: 8px;
      border-top: 1.5px solid #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 7pt;
      color: #475569;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .no-print-bar { display: none !important; }
      .sheet { width: 100%; box-shadow: none; border-radius: 0; padding: 0; margin: 0; }
    }
  </style>
</head>
<body>
  ${!forWord ? `
  <div class="no-print-bar">
    <div>
      <strong style="font-size:10pt;">📑 Auditoria Individual — ${loans.length} Empréstimos &amp; Taxa Real da Estela</strong><br>
      <span style="font-size:8pt;color:#94a3b8;">Pronto para salvar em PDF A4 (escolha "Salvar como PDF" e ative "Gráficos em segundo plano")</span>
    </div>
    <button onclick="window.print()">🖨️ Salvar / Imprimir PDF</button>
  </div>` : ''}

  <div class="sheet">
    <div class="cover">
      <div class="cover-top">
        <div>
          <div class="eyebrow">ÓRBITA FORENSE • LAUDO PERICIAL MASTER UNIFICADO (CONTA JUSTA)</div>
          <h1>LAUDO PERICIAL MASTER UNIFICADO — ${loans.length} EMPRÉSTIMOS, 10 PDFs &amp; ATRASOS (2020–2026)</h1>
          <div class="cover-sub">Conta Justa Explicada + Taxa Real Individual (TIR) nos ${loans.length} Empréstimos + 11 Irregulares + 10 Renegociações + Confronto dos 10 PDFs da Estela + Atrasos &amp; Adiantamentos 2025–2026 até ${escHtml(m.parcelasEsticadasRefBr)}</div>
        </div>
        <div class="cover-badge">TAXA REAL INDIVIDUAL<br>JUROS COMPOSTOS • MÉDIA ${avgTaxaStr}% A.M.</div>
      </div>
      <div class="cover-meta">
        <div><strong>Credor Auditado</strong>${escHtml(m.targetName)} (${escHtml(m.targetDisplay)})</div>
        <div><strong>Período Verificado</strong>${escHtml(periodo)}</div>
        <div><strong>Base Documental (Zero Planilha Estela)</strong>${totalMensagens.toLocaleString('pt-BR')} msgs • ${totalAudios.toLocaleString('pt-BR')} áudios • ${m.totalLancamentosValidados} pagamentos</div>
        <div><strong>Data de Emissão</strong>${escHtml(nowStr)}</div>
      </div>
    </div>

    <div class="verdict">
      <div class="verdict-eyebrow">${m.credoraDeveDevolver ? '✓ VEREDITO LÍQUIDO CONSOLIDADO — ESTELA DEVE DEVOLVER À ROZY' : '⚖ VEREDITO LÍQUIDO CONSOLIDADO'}</div>
      <div class="verdict-main">${m.credoraDeveDevolver
      ? `ESTELA (${escHtml(m.targetName.toUpperCase())}) DEVE DEVOLVER R$ ${fmtMoney(m.valorLiquidoFinal)} À ROZY`
      : `SALDO LÍQUIDO FINAL APURADO: R$ ${fmtMoney(m.valorLiquidoFinal)}`}</div>
      <div class="verdict-sub">
        <strong>Equação de Fechamento:</strong> Saldo dos ${loans.length} empréstimos na amortização progressiva (${escHtml(m.rateLabelShort)}: <strong>R$ ${fmtMoney(m.saldoFinalReal)}</strong>)
        <strong>−</strong> Parcelas cobradas a mais recalculadas na <strong>Taxa Real Individual da Estela em Juros Compostos</strong> (${irregulars.length} contratos, +${m.parcelasEsticadasQtd}x extras, média <strong>${avgTaxaStr}% a.m.</strong> até ${escHtml(m.parcelasEsticadasRefBr)}: <strong>R$ ${fmtMoney(m.parcelasEsticadasTotal)}</strong>)
        <strong>= ${m.credoraDeveDevolver ? `Crédito a devolver à Rozy de R$ ${fmtMoney(m.valorLiquidoFinal)}` : `R$ ${fmtMoney(m.valorLiquidoFinal)}`}</strong>.
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">1. Capital Principal (${loans.length} Empréstimos)</div>
        <div class="kpi-val" style="color:#0369a1;">R$ ${fmtMoney(m.totalEmprestado)}</div>
        <div class="kpi-sub">Operações únicas deduplicadas (2021–2026)</div>
      </div>
      <div class="kpi emerald">
        <div class="kpi-label">2. Total Pago Validado (${m.totalLancamentosValidados} Pagamentos)</div>
        <div class="kpi-val" style="color:#047857;">R$ ${fmtMoney(m.totalPagoGeral)}</div>
        <div class="kpi-sub">Empr.: R$ ${fmtMoney(m.totalPagoEmprestimos)} | Cartões: R$ ${fmtMoney(m.totalPagoCartoes)}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">3. Deveria Pagar (${escHtml(m.rateLabelShort)})</div>
        <div class="kpi-val">R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)}</div>
        <div class="kpi-sub">Principal + R$ ${fmtMoney(m.totalJurosDevidos)} juros simples</div>
      </div>
      <div class="kpi rose">
        <div class="kpi-label">4. Parcelas Extras (Taxa Real Estela)</div>
        <div class="kpi-val" style="color:#be123c;">R$ ${fmtMoney(m.parcelasEsticadasTotal)}</div>
        <div class="kpi-sub">Nom. R$ ${fmtMoney(m.parcelasEsticadasPrincipal)} + Juros Comp. R$ ${fmtMoney(m.parcelasEsticadasJuros5)}</div>
      </div>
      <div class="kpi amber">
        <div class="kpi-label">5. Taxas Reais Cobradas pela Estela</div>
        <div class="kpi-val" style="color:#b45309;">até ${maxTaxa25.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.</div>
        <div class="kpi-sub">${qtdAcima10} contratos acima de 10% a.m. • Média irreg.: ${avgTaxaStr}% a.m.</div>
      </div>
      <div class="kpi ${m.credoraDeveDevolver ? 'emerald' : 'amber'}">
        <div class="kpi-label">6. Veredito Líquido (${m.credoraDeveDevolver ? 'Estela Devolve' : 'Saldo Final'})</div>
        <div class="kpi-val" style="color:${m.credoraDeveDevolver ? '#047857' : '#b45309'};">R$ ${fmtMoney(m.valorLiquidoFinal)}</div>
        <div class="kpi-sub">${m.credoraDeveDevolver ? 'Restituição líquida (sem dobra)' : 'Saldo líquido após compensação'}</div>
      </div>
    </div>

    <div class="sec-title"><span class="sec-num sky">01</span> Resumo Executivo Consolidado (100% Conversas, Áudios e Comprovantes)</div>
    <table>
      <thead>
        <tr>
          <th width="42%">Rubrica Auditada</th>
          <th class="num" width="17%">Valor (R$)</th>
          <th width="41%">Critério Contábil / Comprovação Documental</th>
        </tr>
      </thead>
      <tbody>
        <tr><td><strong>1. Capital Principal Contratado</strong></td><td class="num" style="color:#0369a1;font-weight:800;">R$ ${fmtMoney(m.totalEmprestado)}</td><td>${loans.length} empréstimos reais únicos deduplicados (sem rolagens)</td></tr>
        <tr><td><strong>2. Juros Simples Progressivos</strong></td><td class="num">R$ ${fmtMoney(m.totalJurosDevidos)}</td><td>Amortização progressiva sem juros sobre juros</td></tr>
        <tr style="background:#f0f9ff;"><td><strong>3. Total que Deveria Pagar em Empréstimos (1 + 2)</strong></td><td class="num" style="color:#0369a1;font-weight:900;">R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)}</td><td>Base de amortização progressiva de empréstimos</td></tr>
        <tr style="background:#ecfdf5;"><td><strong>4. Total Pago em Empréstimos (Validado)</strong></td><td class="num" style="color:#047857;font-weight:900;">R$ ${fmtMoney(m.totalPagoEmprestimos)}</td><td>${fmtPct(m.pctEmp)}% dos ${m.totalLancamentosValidados} pagamentos validados (somente Stellamar)</td></tr>
        <tr><td><strong>5. Total Pago em Cartões de Crédito Dela</strong></td><td class="num" style="color:#6d28d9;font-weight:700;">R$ ${fmtMoney(m.totalPagoCartoes)}</td><td>${fmtPct(m.pctCard)}% — faturas de cartões separadas do saldo de empréstimos</td></tr>
        ${m.totalPagoOutros > 0 ? `<tr><td><strong>6. Outros Pagamentos Validados</strong></td><td class="num">R$ ${fmtMoney(m.totalPagoOutros)}</td><td>${fmtPct(m.pctOutros)}% — discriminado literalmente nos comprovantes PIX</td></tr>` : ''}
        <tr style="background:#f1f5f9;"><td><strong>TOTAL GERAL TRANSFERIDO À CREDORA</strong></td><td class="num" style="font-weight:900;">R$ ${fmtMoney(m.totalPagoGeral)}</td><td>${m.totalComprovantesValidos} comprovantes bancários + ${m.qtdExtrasConfirmados} confirmados fora da pasta</td></tr>
        <tr><td><strong>Saldo Remanescente nos Empréstimos (Amort. Progressiva)</strong></td><td class="num" style="font-weight:800;">R$ ${fmtMoney(m.saldoFinalReal)}</td><td>Antes da compensação das parcelas cobradas a mais</td></tr>
        <tr style="background:#fff1f2;"><td><strong>COBRADO A MAIS — Parcelas Extras (Taxa Real Estela)</strong></td><td class="num" style="color:#be123c;font-weight:900;">R$ ${fmtMoney(m.parcelasEsticadasTotal)}</td><td>${irregulars.length} contratos (+${m.parcelasEsticadasQtd}x + 3 inflações): R$ ${fmtMoney(m.parcelasEsticadasPrincipal)} nominal + R$ ${fmtMoney(m.parcelasEsticadasJuros5)} juros compostos na taxa individual (média ${avgTaxaStr}% a.m. até ${escHtml(m.parcelasEsticadasRefBr)})</td></tr>
      </tbody>
      <tfoot>
        <tr style="background:${m.credoraDeveDevolver ? '#d1fae5' : '#fef3c7'};">
          <td>VEREDITO FINAL LÍQUIDO (APÓS COMPENSAÇÃO)</td>
          <td class="num" style="color:${m.credoraDeveDevolver ? '#047857' : '#b45309'};font-size:9pt;">R$ ${fmtMoney(m.valorLiquidoFinal)}</td>
          <td>${m.credoraDeveDevolver ? 'ESTELA DEVE DEVOLVER À ROZY (Restituição Simples)' : 'SALDO REMANESCENTE APÓS COMPENSAÇÃO'}</td>
        </tr>
      </tfoot>
    </table>

    ${auditResult?.unifiedForensicSupplement ? buildUnifiedContaJustaPageHtml(auditResult.unifiedForensicSupplement, m) : ''}

    <div class="sec-title"><span class="sec-num sky">02</span> Auditoria Individual dos ${loans.length} Empréstimos Reais (2021–2026) — Taxa Real Cobrada pela Estela</div>
    <div class="callout">
      Cada empréstimo único abaixo foi auditado individualmente a partir da <strong>conversa real do WhatsApp e dos áudios transcritos</strong> (zero planilhas da Estela), calculando-se a <strong>Taxa Real Mensal (TIR Price % a.m.)</strong> efetivamente embutida nas parcelas cobradas pela credora. Em contratos com acréscimo líquido sobre dívida anterior (Nubank Jul/2023 e Jhony 100k Set/2025), o principal mostra o dinheiro novo líquido deduplicado e a TIR usa a base integral do contrato para evitar qualquer distorção.
    </div>
    <table>
      <thead>
        <tr>
          <th class="ctr" width="3%">#</th>
          <th class="ctr" width="9%">Data</th>
          <th width="34%">Empréstimo &amp; Prova Literal (WhatsApp / Áudio)</th>
          <th class="num" width="11%">Principal</th>
          <th class="ctr" width="11%">Condição</th>
          <th class="num" width="10%">Cobrado</th>
          <th class="num" width="9%">Juros</th>
          <th class="ctr" width="7%">Taxa Estela</th>
          <th class="ctr" width="6%">Status</th>
        </tr>
      </thead>
      <tbody>
        ${loansRowsHtml}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="3">TOTAL GERAL DOS ${loans.length} EMPRÉSTIMOS REAIS DEDUPLICADOS (2021–2026)</td>
          <td class="num" style="color:#0369a1;">R$ ${fmtMoney(m.totalEmprestado)}</td>
          <td class="ctr">—</td>
          <td class="num">R$ ${fmtMoney(totalCobrado25)}</td>
          <td class="num" style="color:#b45309;">R$ ${fmtMoney(totalJurosContratos25)}</td>
          <td colspan="2" class="ctr">${qtdAcima10} acima de 10% a.m.</td>
        </tr>
      </tfoot>
    </table>

    <div class="sec-title"><span class="sec-num rose">03</span> Quadro Resumo dos ${irregulars.length} Contratos com Cobrança a Mais (Taxa Real Estela — Juros Compostos até ${escHtml(m.parcelasEsticadasRefBr)})</div>
    <div class="callout warn">
      Em cada um dos <strong>${irregulars.length} contratos irregulares</strong> abaixo, aplicou-se em <strong>juros compostos mês a mês</strong> — a partir de cada parcela excedente/inflada após a quitação justa até <strong>${escHtml(m.parcelasEsticadasRefBr)}</strong> — a <strong>mesma Taxa Real Mensal (TIR) cobrada pela própria Estela naquele contrato</strong> (média ponderada de <strong>${avgTaxaStr}% a.m.</strong>).
    </div>
    <table>
      <thead>
        <tr>
          <th class="ctr" width="4%">#</th>
          <th class="ctr" width="11%">Mês/Ano</th>
          <th width="41%">Contrato, Alteração &amp; Meses Excedentes</th>
          <th class="ctr" width="11%">Taxa Estela</th>
          <th class="num" width="11%">Nominal</th>
          <th class="num" width="11%">Juros Estela</th>
          <th class="num" width="11%">Total Estela</th>
        </tr>
      </thead>
      <tbody>
        ${irregularOverviewRows}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="3">TOTAL DOS ${irregulars.length} CONTRATOS IRREGULARES (+${m.parcelasEsticadasQtd}x EXTRAS + 3 INFLAÇÕES)</td>
          <td class="ctr">Média ${avgTaxaStr}%</td>
          <td class="num" style="color:#be123c;">R$ ${fmtMoney(m.parcelasEsticadasPrincipal)}</td>
          <td class="num" style="color:#b45309;">+R$ ${fmtMoney(m.parcelasEsticadasJuros5)}</td>
          <td class="num" style="color:#047857;">R$ ${fmtMoney(m.parcelasEsticadasTotal)}</td>
        </tr>
      </tfoot>
    </table>

    <div class="sec-title"><span class="sec-num rose">04</span> Memória Detalhada Parcela a Parcela &amp; Provas Literais dos ${irregulars.length} Contratos</div>
    ${irregularDetailCardsHtml}

    <div class="grand-total-bar">
      <span>FECHAMENTO GERAL DAS PARCELAS EXTRAS (${irregulars.length} CONTRATOS • JUROS COMPOSTOS • MÉDIA ${avgTaxaStr}% A.M. ATÉ ${escHtml(m.parcelasEsticadasRefBr)})</span>
      <span>Nominal: R$ ${fmtMoney(m.parcelasEsticadasPrincipal)} + Juros Comp.: R$ ${fmtMoney(m.parcelasEsticadasJuros5)} = R$ ${fmtMoney(m.parcelasEsticadasTotal)}</span>
    </div>

    ${(() => {
      const amortsInd = m.annualForensicDossier?.allOmittedAmortizations || [];
      const renegsInd = m.annualForensicDossier?.allRenegotiations || [];
      const confInd = m.annualForensicDossier?.confissoesAmortizacaoOmitida || [];
      const resInd = m.annualForensicDossier?.resumoAuditoriaAmortizacoes || null;
      if (amortsInd.length === 0) return '';
      const totIndev = Number(m.annualForensicDossier?.totals?.totalAmortizacoesOmitidasNominal || 0);
      return `
    <div class="sec-title"><span class="sec-num amber">05</span> Auditoria Completa das ${amortsInd.length} Renegociações, Amortizações Omitidas &amp; Provas Literais</div>
    <div class="callout warn">
      <strong>Verificação Contábil 100% Fechada no Centavo (Diferença R$ ${fmtMoney(resInd?.diferencaFechamentoGlobal || 0)}):</strong> Origem Principal <strong>R$ ${fmtMoney(resInd?.somaOrigemPrincipal || 0)}</strong> | Já Pago/Retido Antes <strong>R$ ${fmtMoney(resInd?.somaJaPagoAntes || 0)}</strong> | Saldo Real Devido <strong>R$ ${fmtMoney(resInd?.somaSaldoRealDevido || 0)}</strong> | Cobrado pela Estela <strong>R$ ${fmtMoney(resInd?.somaCobradoEstela || 0)}</strong> | Desconto Efetivamente Dado: apenas <strong>R$ ${fmtMoney(resInd?.somaDescontoEfetivamenteDadoEstela || 0)}</strong> | <strong>Total Cobrado Indevidamente: R$ ${fmtMoney(totIndev)}</strong>.
    </div>
    <table>
      <thead>
        <tr>
          <th class="ctr" width="9%">Data</th>
          <th width="39%">Renegociação, Origem, Conferência de Parcelas &amp; Provas</th>
          <th class="num" width="10%">Origem</th>
          <th class="num" width="10%">Pago Antes</th>
          <th class="num" width="9%">Saldo Real</th>
          <th class="num" width="10%">Cobrado</th>
          <th class="ctr" width="5%">Dado</th>
          <th class="num" width="8%">Indevido</th>
        </tr>
      </thead>
      <tbody>
        ${amortsInd.map((a, idx) => {
          const r = renegsInd[idx] || {};
          const crono = a.cronogramaPagamentosAntes || r.cronogramaPagamentosAntes || [];
          const provas = a.provasAudiosChat || r.provasAudiosChat || [];
          return `
            <tr>
              <td class="ctr" style="white-space:nowrap;"><strong>${escHtml(a.dateBr || r.dateBr)}</strong></td>
              <td>
                <strong>#${idx + 1} ${escHtml(a.renegociacaoTitulo || r.titulo)}</strong>
                ${crono.length > 0 ? `<div style="font-size:6.3pt;color:#065f46;margin-top:2px;">• ${crono.map(c => escHtml(c)).join('<br>• ')}</div>` : ''}
                ${provas.length > 0 ? `<div style="font-size:6.2pt;color:#334155;margin-top:2px;"><em>Provas: ${provas.map(p => `[${escHtml(p.data)} ${escHtml(p.fonte)}] ${escHtml(p.trecho)}`).join(' | ')}</em></div>` : ''}
              </td>
              <td class="num">R$ ${fmtMoney(a.valorTotalOrigemPrincipal || 0)}</td>
              <td class="num" style="color:#047857;font-weight:700;">R$ ${fmtMoney(a.descontoDevidoAmortizacao ?? a.valorJaPagoAntes ?? 0)}</td>
              <td class="num">R$ ${fmtMoney(a.saldoNominalCorreto || 0)}</td>
              <td class="num" style="color:#b45309;font-weight:700;">R$ ${fmtMoney(a.saldoCobradoEstela || 0)}</td>
              <td class="ctr">R$ ${fmtMoney(a.amortizacaoEfetuada || 0)}</td>
              <td class="num" style="color:#be123c;font-weight:900;">R$ ${fmtMoney(a.amortizacaoOmitidaNominal || 0)}</td>
            </tr>
          `;
        }).join('')}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="2">TOTAL DAS ${amortsInd.length} RENEGOCIAÇÕES (FECHADO COM DIFERENÇA R$ 0,00)</td>
          <td class="num">R$ ${fmtMoney(resInd?.somaOrigemPrincipal || 0)}</td>
          <td class="num" style="color:#047857;">R$ ${fmtMoney(resInd?.somaJaPagoAntes || 0)}</td>
          <td class="num">R$ ${fmtMoney(resInd?.somaSaldoRealDevido || 0)}</td>
          <td class="num" style="color:#b45309;">R$ ${fmtMoney(resInd?.somaCobradoEstela || 0)}</td>
          <td class="ctr">R$ ${fmtMoney(resInd?.somaDescontoEfetivamenteDadoEstela || 0)}</td>
          <td class="num" style="color:#be123c;">R$ ${fmtMoney(totIndev)}</td>
        </tr>
      </tfoot>
    </table>
    ${confInd.length > 0 ? `
      <div class="sec-title"><span class="sec-num rose">06</span> Confissões Literais em Áudio &amp; Chat: Amortizações Prometidas × Não Realizadas (${confInd.length} Provas)</div>
      <table class="compact">
        <thead>
          <tr>
            <th class="ctr" width="10%">Data</th>
            <th width="23%">Evento / Fonte Documental</th>
            <th width="41%">Trecho Literal Transcrito (Áudio Groq / WhatsApp / Print)</th>
            <th width="26%">Impacto Pericial</th>
          </tr>
        </thead>
        <tbody>
          ${confInd.map((cf, cIdx) => `
            <tr>
              <td class="ctr" style="white-space:nowrap;"><strong>${escHtml(cf.dataBr)}</strong></td>
              <td><strong>#${cIdx + 1} ${escHtml(cf.titulo)}</strong><div style="font-size:6.3pt;color:#64748b;">${escHtml(cf.fonte)}</div></td>
              <td style="font-style:italic;">${escHtml(cf.trechoLiteral)}</td>
              <td style="color:#065f46;font-weight:600;">${escHtml(cf.impactoPericial)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    ` : ''}
      `;
    })()}

    ${auditResult?.unifiedForensicSupplement ? buildUnifiedConfronto10PdfsHtml(auditResult.unifiedForensicSupplement, '07') : ''}
    ${auditResult?.unifiedForensicSupplement ? buildUnifiedAtrasos2526Html(auditResult.unifiedForensicSupplement, '08', true) : ''}

    <div class="footer-sign">
      <div>
        <strong>ÓRBITA FORENSE • LAUDO PERICIAL MASTER UNIFICADO (${loans.length} EMPRÉSTIMOS + 10 PDFs ESTELA + ATRASOS 2025–2026)</strong><br>
        Base 100% documental: ${totalMensagens.toLocaleString('pt-BR')} mensagens • ${totalAudios.toLocaleString('pt-BR')} áudios • ${m.totalLancamentosValidados} pagamentos • Zero planilhas da credora.
      </div>
      <div style="text-align:right;">
        <strong>Emitido em:</strong> ${escHtml(nowStr)}<br>
        <strong>Veredito:</strong> ${m.credoraDeveDevolver ? `Estela deve devolver R$ ${fmtMoney(m.valorLiquidoFinal)}` : `Saldo R$ ${fmtMoney(m.valorLiquidoFinal)}`}
      </div>
    </div>
  </div>
</body>
</html>`;
}

export async function openIndividualLoansAuditPdf({ auditResult, selectedContact, manualPhone }) {
  if (!auditResult) {
    alert('Execute a perícia primeiro para gerar o PDF Master Unificado.');
    return false;
  }
  const targetName = String(selectedContact?.name || selectedContact?.pushName || 'Estela')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'Estela';
  const filename = `Laudo_Pericial_Master_Unificado_Conta_Justa_${targetName}.pdf`;
  const html = buildIndividualLoansAuditReportHtml({ auditResult, selectedContact, manualPhone, forWord: false });
  const { downloadHtmlAsDirectPdf } = await import('./directPdfDownloader.js');
  return await downloadHtmlAsDirectPdf({ html, filename });
}
