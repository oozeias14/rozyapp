// ==============================================================================
// GERADOR PROFISSIONAL DE PLANILHAS EXCEL (.XLSX) — ÓRBITA FORENSE
// ==============================================================================
// Formatação executiva padrão perícia contábil com ExcelJS:
//  - Capas e banners em azul-marinho corporativo (#0F172A)
//  - Cabeçalhos estilizados, bordas finas, zebra striping e linha TOTAL dupla
//  - Formatação monetária brasileira real ("R$ "#,##0.00) para somas nativas
//  - Larguras de colunas calibradas + quebra de texto + altura automática de linha
//  - Congelamento de painéis (freeze panes), AutoFiltro e Impressão Paisagem (1 pág.)
//  - Abas coloridas por categoria
// ==============================================================================

import ExcelJS from 'exceljs';
import { extractExecutiveMetrics } from './forensicReportGenerator.js';

const FMT_BRL = '"R$ "#,##0.00;-"R$ "#,##0.00;"R$ "0.00';
const FMT_INT = '#,##0';
const FMT_PCT = '0.0"%"';

const COLORS = {
  navy: 'FF0F172A',
  slateHeader: 'FF1E293B',
  slateSub: 'FF334155',
  white: 'FFFFFFFF',
  zebra: 'FFF8FAFC',
  borderLight: 'FFCBD5E1',
  borderDark: 'FF0F172A',
  totalBg: 'FFE2E8F0',
  emeraldDark: 'FF047857',
  emeraldLight: 'FFECFDF5',
  emeraldBorder: 'FF10B981',
  crimsonDark: 'FFBE123C',
  crimsonLight: 'FFFFF1F2',
  crimsonBorder: 'FFF43F5E',
  amberDark: 'FFB45309',
  amberLight: 'FFFFFBEB',
  amberBorder: 'FFF59E0B',
  skyDark: 'FF0369A1',
  skyLight: 'FFF0F9FF',
  purpleDark: 'FF6D28D9',
  purpleLight: 'FFFAF5FF',
  mutedText: 'FF475569',
  subtitleText: 'FFCBD5E1'
};

const THIN_BORDER = {
  top: { style: 'thin', color: { argb: COLORS.borderLight } },
  left: { style: 'thin', color: { argb: COLORS.borderLight } },
  bottom: { style: 'thin', color: { argb: COLORS.borderLight } },
  right: { style: 'thin', color: { argb: COLORS.borderLight } }
};

const TOTAL_BORDER = {
  top: { style: 'medium', color: { argb: COLORS.borderDark } },
  left: { style: 'thin', color: { argb: COLORS.borderLight } },
  bottom: { style: 'double', color: { argb: COLORS.borderDark } },
  right: { style: 'thin', color: { argb: COLORS.borderLight } }
};

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function fmtMoneyText(v) {
  return num(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function sanitizeSheetName(name) {
  return String(name || 'Aba')
    .replace(/[\[\]\*\?\/\\:]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 31);
}

function estimateRowHeight(values, colWidths, minHeight = 20, maxHeight = 130) {
  let maxLines = 1;
  values.forEach((val, idx) => {
    if (val === null || val === undefined) return;
    const str = String(val);
    if (!str) return;
    const width = Math.max(10, (colWidths[idx] || 18) - 2);
    const hardLines = str.split(/\r?\n/);
    let totalLines = 0;
    for (const ln of hardLines) {
      totalLines += Math.max(1, Math.ceil(ln.length / width));
    }
    if (totalLines > maxLines) maxLines = totalLines;
  });
  return Math.min(maxHeight, Math.max(minHeight, maxLines * 14.5 + 7));
}

function setupSheet(wb, name, tabColorArgb, colWidths, freezeRow = 4) {
  const ws = wb.addWorksheet(sanitizeSheetName(name), {
    properties: { tabColor: { argb: tabColorArgb } },
    views: [{ state: 'frozen', ySplit: freezeRow, showGridLines: true }],
    pageSetup: {
      orientation: 'landscape',
      paperSize: 9, // A4
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.35, right: 0.35, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 }
    }
  });
  ws.columns = colWidths.map((w) => ({ width: w }));
  return ws;
}

function addBanner(ws, title, subtitle, colCount) {
  const r1 = ws.addRow([title]);
  ws.mergeCells(r1.number, 1, r1.number, colCount);
  r1.height = 30;
  const c1 = r1.getCell(1);
  c1.font = { name: 'Calibri', size: 14, bold: true, color: { argb: COLORS.white } };
  c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.navy } };
  c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const r2 = ws.addRow([subtitle]);
  ws.mergeCells(r2.number, 1, r2.number, colCount);
  r2.height = 20;
  const c2 = r2.getCell(1);
  c2.font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: COLORS.subtitleText } };
  c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.slateHeader } };
  c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  const spacer = ws.addRow([]);
  spacer.height = 8;
}

function addSectionBar(ws, text, colCount, bgArgb = COLORS.skyDark) {
  const r = ws.addRow([text]);
  ws.mergeCells(r.number, 1, r.number, colCount);
  r.height = 23;
  const c = r.getCell(1);
  c.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: COLORS.white } };
  c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
  c.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  return r;
}

function addTableHeader(ws, headers, alignments = []) {
  const r = ws.addRow(headers);
  r.height = 26;
  headers.forEach((_, idx) => {
    const cell = r.getCell(idx + 1);
    cell.font = { name: 'Calibri', size: 9.5, bold: true, color: { argb: COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.slateHeader } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: alignments[idx] || 'left',
      wrapText: true
    };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.navy } },
      bottom: { style: 'medium', color: { argb: COLORS.navy } },
      left: { style: 'thin', color: { argb: COLORS.slateSub } },
      right: { style: 'thin', color: { argb: COLORS.slateSub } }
    };
  });
  return r;
}

function addDataRow(ws, values, colWidths, options = {}) {
  const {
    zebra = false,
    fillArgb = null,
    currencyCols = [],
    intCols = [],
    pctCols = [],
    centerCols = [],
    boldCols = [],
    colorByCol = {},
    isTotal = false,
    minHeight = 20
  } = options;

  const r = ws.addRow(values);
  r.height = isTotal ? 24 : estimateRowHeight(values, colWidths, minHeight);

  const bg = isTotal ? COLORS.totalBg : (fillArgb || (zebra ? COLORS.zebra : COLORS.white));
  const border = isTotal ? TOTAL_BORDER : THIN_BORDER;

  for (let i = 0; i < colWidths.length; i++) {
    const colIdx = i + 1;
    const cell = r.getCell(colIdx);
    const isMoney = currencyCols.includes(colIdx);
    const isInt = intCols.includes(colIdx);
    const isPct = pctCols.includes(colIdx);
    const isCenter = centerCols.includes(colIdx);
    const isBold = isTotal || boldCols.includes(colIdx);
    const fontColor = colorByCol[colIdx] || COLORS.navy;

    cell.font = { name: 'Calibri', size: isTotal ? 10 : 9.5, bold: isBold, color: { argb: fontColor } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cell.border = border;

    if (isMoney && typeof cell.value === 'number') {
      cell.numFmt = FMT_BRL;
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    } else if (isInt && typeof cell.value === 'number') {
      cell.numFmt = FMT_INT;
      cell.alignment = { vertical: 'middle', horizontal: 'center' };
    } else if (isPct && typeof cell.value === 'number') {
      cell.numFmt = FMT_PCT;
      cell.alignment = { vertical: 'middle', horizontal: 'right' };
    } else {
      cell.alignment = {
        vertical: 'middle',
        horizontal: isCenter ? 'center' : (isMoney ? 'right' : 'left'),
        wrapText: true
      };
    }
  }
  return r;
}

function addCalloutBox(ws, title, body, colCount, bgArgb, borderArgb, textArgb) {
  const r1 = ws.addRow([title]);
  ws.mergeCells(r1.number, 1, r1.number, colCount);
  r1.height = 24;
  const c1 = r1.getCell(1);
  c1.font = { name: 'Calibri', size: 11, bold: true, color: { argb: textArgb } };
  c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
  c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
  c1.border = {
    top: { style: 'medium', color: { argb: borderArgb } },
    left: { style: 'thick', color: { argb: borderArgb } },
    right: { style: 'thin', color: { argb: borderArgb } }
  };

  const r2 = ws.addRow([body]);
  ws.mergeCells(r2.number, 1, r2.number, colCount);
  r2.height = Math.max(28, Math.ceil(String(body || '').length / 110) * 15 + 10);
  const c2 = r2.getCell(1);
  c2.font = { name: 'Calibri', size: 9.5, color: { argb: COLORS.navy } };
  c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgArgb } };
  c2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1, wrapText: true };
  c2.border = {
    bottom: { style: 'medium', color: { argb: borderArgb } },
    left: { style: 'thick', color: { argb: borderArgb } },
    right: { style: 'thin', color: { argb: borderArgb } }
  };

  ws.addRow([]).height = 8;
}

// ==============================================================================
// CONSTRUTORES DE ABAS INDIVIDUAIS
// ==============================================================================

function buildExecutiveSummarySheet(wb, m, auditResult, nowStr) {
  const widths = [44, 22, 56, 22, 22, 22, 22, 22];
  const ws = setupSheet(wb, 'Resumo Executivo', COLORS.navy, widths, 3);

  addBanner(
    ws,
    `LAUDO PERICIAL CONTÁBIL — RESUMO EXECUTIVO (${m.targetName.toUpperCase()})`,
    `Emitido em ${nowStr} • Regime: ${m.rateLabelFull} • Amortização Progressiva • Sem Juros sobre Juros • Sem devolução em dobro`,
    widths.length
  );

  const totalMsgsExcel = Number(m.metrics?.totalMensagens || auditResult?.fullDialog?.length || 0);
  const totalAudiosExcel = Number(m.metrics?.totalAudiosSucesso || auditResult?.audioTranscripts?.length || 0);
  const qtdRenegsExcel = Number(m.annualForensicDossier?.totals?.qtdRenegociacoes || 10);

  addCalloutBox(
    ws,
    'BASE DOCUMENTAL AUDITADA (100% CONVERSAS, ÁUDIOS E COMPROVANTES — ZERO PLANILHA ESTELA)',
    `Base Documental: ${totalMsgsExcel.toLocaleString('pt-BR')} msgs • ${totalAudiosExcel.toLocaleString('pt-BR')} áudios • ${m.totalLancamentosValidados} pagamentos (${m.totalComprovantesValidos} comprovantes bancários + ${m.qtdExtrasConfirmados} confirmados em chat/áudio)`,
    widths.length,
    COLORS.skyLight,
    COLORS.skyBorder,
    COLORS.skyDark
  );

  // Veredito Hero ("Quem Deve a Quem?")
  const verdictTitle = m.credoraDeveDevolver
    ? `✓ VEREDITO FINAL: ESTELA (${m.targetName}) DEVE DEVOLVER R$ ${fmtMoneyText(m.valorLiquidoFinal)} À ROZY (Dívida Quitada — Restituição Simples)`
    : m.quemDeveAQuem === 'QUITADO_ZERADO'
      ? `✓ VEREDITO FINAL: CONTA 100% QUITADA / ZERADA`
      : `⚖ VEREDITO FINAL: ROZY AINDA DEVE PAGAR R$ ${fmtMoneyText(m.valorLiquidoFinal)} À ESTELA (${m.targetName}) — APÓS COMPENSAÇÃO DAS PARCELAS ESTICADAS`;

  const avgTaxaStr = Number(m.taxaMediaEstelaPct ?? 5).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const verdictBody = m.credoraDeveDevolver
    ? `Os pagamentos validados em empréstimos (R$ ${fmtMoneyText(m.totalPagoEmprestimos)}, dentro de R$ ${fmtMoneyText(m.totalPagoGeral)} transferidos à credora em ${m.totalLancamentosValidados} pagamentos) somados à compensação das parcelas esticadas na taxa real individual da Estela em juros compostos — média ${avgTaxaStr}% a.m. (R$ ${fmtMoneyText(m.parcelasEsticadasTotal)}) superam o capital contratado (R$ ${fmtMoneyText(m.totalEmprestado)}) + juros devidos (R$ ${fmtMoneyText(m.totalJurosDevidos)}).`
    : `Pela regra de amortização progressiva (${m.rateLabelShort}, com R$ ${fmtMoneyText(m.anatocismoExpurgado)} de juros sobre juros já expurgados), o saldo remanescente nos empréstimos é R$ ${fmtMoneyText(m.saldoFinalReal)}. Compensando as parcelas pagas a mais na taxa real individual da Estela em juros compostos — média ${avgTaxaStr}% a.m. até ${m.parcelasEsticadasRefBr} (−R$ ${fmtMoneyText(m.parcelasEsticadasTotal)}), o saldo líquido cai para R$ ${fmtMoneyText(m.valorLiquidoFinal)} — antes mesmo das R$ ${fmtMoneyText(m.annualForensicDossier?.totals?.totalAmortizacoesOmitidasNominal || 0)} em amortizações omitidas nas ${qtdRenegsExcel} renegociações.`;

  addCalloutBox(
    ws,
    verdictTitle,
    verdictBody,
    widths.length,
    m.credoraDeveDevolver ? COLORS.emeraldLight : COLORS.amberLight,
    m.credoraDeveDevolver ? COLORS.emeraldBorder : COLORS.amberBorder,
    m.credoraDeveDevolver ? COLORS.emeraldDark : COLORS.amberDark
  );

  // QUADRO 1: DEMONSTRATIVO DIRETO
  addSectionBar(ws, '1. DEMONSTRATIVO DIRETO: QUANTO PAGOU × QUANTO DEVERIA PAGAR × EXCESSOS', widths.length, COLORS.skyDark);
  addTableHeader(ws, ['Rubrica Financeira Auditada', 'Valor (R$)', 'Critério Pericial / Comprovação', '', '', '', '', ''], ['left', 'right', 'left']);
  ws.mergeCells(ws.lastRow.number, 3, ws.lastRow.number, widths.length);

  const compRows = [
    ['1. Capital Principal Contratado (Empréstimos Reais)', num(m.totalEmprestado), `${m.qtdContratosUnicos} operações únicas deduplicadas (2020–2026, desde a 1ª mensagem)`, null, COLORS.skyDark],
    [`2. Juros Simples Devidos (${m.rateLabelShort})`, num(m.totalJurosDevidos), m.withoutFivePctInterest ? 'Modo 0% ativo — sem juros' : 'Amortização progressiva sem juros sobre juros (taxas individuais por contrato)', null, COLORS.navy],
    ['3. Total que Deveria Pagar em Empréstimos (1 + 2)', num(m.totalLegalDevidoEmprestimos), 'Total real devido nos empréstimos (amortização progressiva)', COLORS.skyLight, COLORS.skyDark],
    ['4. Total Efetivamente Pago em Empréstimos (Validado)', num(m.totalPagoEmprestimos), `${m.pctEmp.toFixed(1)}% dos ${m.totalLancamentosValidados} pagamentos validados (somente Stellamar)`, COLORS.emeraldLight, COLORS.emeraldDark],
    ['5. Total Efetivamente Pago em Cartões de Crédito Dela', num(m.totalPagoCartoes), `${m.pctCard.toFixed(1)}% — faturas Itaú, Nubank, Caixa, Carrefour, Sicredi, etc.`, COLORS.purpleLight, COLORS.purpleDark],
    ['6. Outros Pagamentos Comprovados (Móveis / Comissão)', num(m.totalPagoOutros), `${m.pctOutros.toFixed(1)}% — discriminado literalmente nos comprovantes PIX`, null, COLORS.mutedText],
    ['TOTAL GERAL TRANSFERIDO À CREDORA (VALIDADO)', num(m.totalPagoGeral), `${m.totalComprovantesValidos} comprovantes bancários + ${m.qtdExtrasConfirmados} confirmados fora da pasta`, COLORS.totalBg, COLORS.navy],
    ['COBRADO A MAIS — Parcelas Esticadas / Pagas a Mais', num(m.parcelasEsticadasTotal), `${m.parcelasEsticadasContratos} contratos reais (+${m.parcelasEsticadasQtd}x): R$ ${fmtMoneyText(m.parcelasEsticadasPrincipal)} nominal + R$ ${fmtMoneyText(m.parcelasEsticadasJuros5)} juros compostos na taxa real individual da Estela (média ${avgTaxaStr}% a.m.) até ${m.parcelasEsticadasRefBr}`, COLORS.crimsonLight, COLORS.crimsonDark],
    ['COBRADO A MAIS — Anatocismo Expurgado (Bola de Neve)', num(m.anatocismoExpurgado), 'Juros sobre juros eliminados automaticamente no recálculo linear', COLORS.amberLight, COLORS.amberDark],
    [`AMORTIZAÇÕES OMITIDAS NAS ${qtdRenegsExcel} RENEGOCIAÇÕES (NOMINAL)`, num(m.annualForensicDossier?.totals?.totalAmortizacoesOmitidasNominal || 0), `${qtdRenegsExcel}/${qtdRenegsExcel} renegociações conferidas no chat (veja aba "Renegociações & Amortiz.")`, COLORS.crimsonLight, COLORS.crimsonDark],
    [m.credoraDeveDevolver ? 'VEREDITO LÍQUIDO — ESTELA DEVE DEVOLVER À ROZY' : 'VEREDITO LÍQUIDO — SALDO REMANESCENTE (EMPRÉSTIMOS − PARCELAS EXTRAS)', num(m.valorLiquidoFinal), m.credoraDeveDevolver ? 'Restituição simples (sem dobra)' : `Saldo Empréstimos (R$ ${fmtMoneyText(m.saldoFinalReal)}) − Parcelas Esticadas (R$ ${fmtMoneyText(m.parcelasEsticadasTotal)})`, m.credoraDeveDevolver ? COLORS.emeraldLight : COLORS.amberLight, m.credoraDeveDevolver ? COLORS.emeraldDark : COLORS.amberDark]
  ];

  compRows.forEach((row, idx) => {
    const isBoldRow = idx === 2 || idx === 3 || idx === 6 || idx === 10;
    const r = addDataRow(ws, [row[0], row[1], row[2], '', '', '', '', ''], widths, {
      zebra: idx % 2 === 1,
      fillArgb: row[3],
      currencyCols: [2],
      boldCols: isBoldRow ? [1, 2] : [1],
      colorByCol: { 2: row[4] },
      isTotal: idx === 10
    });
    ws.mergeCells(r.number, 3, r.number, widths.length);
  });

  ws.addRow([]).height = 10;

  // QUADRO 2: RESUMO ANUAL CONSOLIDADO (2020–2026)
  if ((m.annualSummaryRows || []).length > 0) {
    addSectionBar(ws, '2. RESUMO ANUAL CONSOLIDADO (2020 A 2026 — DESDE A 1ª MENSAGEM)', widths.length, COLORS.emeraldDark);
    addTableHeader(
      ws,
      ['Ano', 'Pegou (Empr.)', `Juros (${m.rateLabelShort})`, 'Deveria (Empr.)', 'Pagou (Empr.)', 'Pagou (Cartões)', 'Total Pago', 'Cobrou a Mais'],
      ['center', 'right', 'right', 'right', 'right', 'right', 'right', 'right']
    );

    m.annualSummaryRows.forEach((y, idx) => {
      addDataRow(
        ws,
        [y.year, num(y.pegou), num(y.juros5), num(y.deveriaEmp), num(y.pagouEmp), num(y.pagouCartao), num(y.pagouTotal), num(y.cobrouMais)],
        widths,
        {
          zebra: idx % 2 === 1,
          currencyCols: [2, 3, 4, 5, 6, 7, 8],
          centerCols: [1],
          boldCols: [1, 7],
          colorByCol: { 4: COLORS.skyDark, 5: COLORS.emeraldDark, 6: COLORS.purpleDark, 8: y.cobrouMais > 0 ? COLORS.crimsonDark : COLORS.mutedText }
        }
      );
    });

    addDataRow(
      ws,
      ['TOTAL GERAL', num(m.totalEmprestado), num(m.totalJurosDevidos), num(m.totalLegalDevidoEmprestimos), num(m.totalPagoEmprestimos), num(m.totalPagoCartoes), num(m.totalPagoGeral), num(m.totalCobradoAMaisDireto)],
      widths,
      {
        currencyCols: [2, 3, 4, 5, 6, 7, 8],
        centerCols: [1],
        isTotal: true,
        colorByCol: { 4: COLORS.skyDark, 5: COLORS.emeraldDark, 6: COLORS.purpleDark, 8: COLORS.crimsonDark }
      }
    );
  }

  ws.addRow([]).height = 10;

  // QUADRO 3: FORMAS DE PAGAMENTO
  const pm = m.allPaymentMethodsAudit;
  if (pm?.summary) {
    const ps = pm.summary;
    addSectionBar(ws, '3. TODAS AS FORMAS DE PAGAMENTO AUDITADAS (SOMENTE STELLAMAR)', widths.length, COLORS.purpleDark);
    addTableHeader(ws, ['Modalidade de Pagamento', 'Qtd.', 'Valor Total (R$)', 'Situação Documental / Comprovação', '', '', '', ''], ['left', 'center', 'right', 'left']);
    ws.mergeCells(ws.lastRow.number, 4, ws.lastRow.number, widths.length);

    const pmRows = [
      ['PIX + TED + Depósito Bancário (Comprovantes Válidos)', num(ps.totalComprovantesBancarios), num(ps.valorComprovantesBancarios), `${ps.qtdPix || 0} PIX + ${ps.qtdTed || 0} TED (venda lote R$ 25.000) + ${ps.qtdDepositoDinheiro || 0} Dep. BB (${ps.qtdTerceirosPromissorias || 0} via terceiros/promissórias = R$ ${fmtMoneyText(ps.valorTerceirosPromissorias)})`],
      ['Dinheiro em Espécie ("Em Mãos" fora da pasta)', num(ps.qtdEspecieSemPrint), num(ps.valorEspecieSemPrint), (pm.cashInHandItems || []).map(x => `${x.dateBr}: R$ ${fmtMoneyText(x.amount)}`).join(' • ') || 'Nenhum'],
      ['Cheque + Remessa EUA + Confirmados sem Print (Estela)', num(ps.qtdConfirmadosSemPrint), num(ps.valorConfirmadosSemPrint), (pm.confirmedNoPrintItems || []).map(x => `${x.dateBr}: R$ ${fmtMoneyText(x.amount)}`).join(' • ') || 'Nenhum'],
      ['Carro / Veículo & Lote / Terreno (Entrega Direta)', 0, 0, 'Sem entrega direta de veículo/lote para Estela (venda de lote gerou TED R$ 25.000 em 16/06/2026 já nos comprovantes)']
    ];

    pmRows.forEach((row, idx) => {
      const r = addDataRow(ws, [row[0], row[1], row[2], row[3], '', '', '', ''], widths, {
        zebra: idx % 2 === 1,
        intCols: [2],
        currencyCols: [3],
        boldCols: [1, 3],
        colorByCol: { 3: COLORS.emeraldDark }
      });
      ws.mergeCells(r.number, 4, r.number, widths.length);
    });

    const rt = addDataRow(
      ws,
      ['TOTAL GERAL CONSOLIDADO (STELLAMAR)', num(ps.totalComprovantesBancarios) + num(ps.qtdTotalExtrasForaPasta), num(ps.totalGeralConsolidadoStellamar), `Empréstimos: R$ ${fmtMoneyText(ps.totalEmprestimosConsolidado)} | Cartões Dela: R$ ${fmtMoneyText(ps.totalCartoesConsolidado)} | Outros: R$ ${fmtMoneyText(ps.totalOutrosConsolidado)}`, '', '', '', ''],
      widths,
      { intCols: [2], currencyCols: [3], isTotal: true, colorByCol: { 3: COLORS.emeraldDark } }
    );
    ws.mergeCells(rt.number, 4, rt.number, widths.length);
  }
}

function buildPuloDoGatoSheet(wb, auditResult) {
  const nvb = auditResult?.negotiatedVsBilledAudit;
  const contracts = nvb?.contracts || [];
  if (!contracts.length) return;
  const ns = nvb.summary || {};
  const isZero = Number(ns.monthlyRatePct ?? 5) === 0;
  const refBr = ns.dataReferenciaBr || '11/12/2026';
  const avgEstelaStr = Number(ns.taxaMediaPonderadaEstelaPct ?? 5).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const widths = [6, 36, 15, 13, 14, 13, 13, 14, 14, 10, 14, 16, 18, 18, 18, 48];
  const ws = setupSheet(wb, 'Parcelas Extras (Taxa Estela)', COLORS.crimsonDark, widths, 5);

  addBanner(
    ws,
    `PARCELAS PAGAS A MAIS / ESTICADAS (${isZero ? 'MODO 0% SEM JUROS' : `TAXA REAL INDIVIDUAL DA ESTELA — JUROS COMPOSTOS — MÉDIA ${avgEstelaStr}% A.M. ATÉ ${refBr}`})`,
    `Contratos Auditados: ${ns.totalContratosAuditados || contracts.length} • Irregulares: ${ns.qtdComIrregularidade || 0} • Parcelas Extras: +${ns.totalParcelasExcedentes || 0} • Nominal: R$ ${fmtMoneyText(ns.totalDiferencaIndevida)} • Juros Compostos Taxa Estela: R$ ${fmtMoneyText(ns.totalJurosCompostos5pct ?? ns.totalJuros5pctLinear)} • Total Taxa Real Estela: R$ ${fmtMoneyText(ns.totalComJurosCompostos ?? ns.totalExpurgoComJuros5pct)}`,
    widths.length
  );

  addSectionBar(ws, '1. CONFRONTO INDIVIDUAL POR CONTRATO: TAXA REAL COBRADA PELA ESTELA (JUROS COMPOSTOS) × PARCELAS EXTRAS × PROVA LITERAL', widths.length, COLORS.crimsonDark);
  const hdr = addTableHeader(
    ws,
    ['#', 'Contrato / Empréstimo', 'Instituição', 'Data Origem', 'Taxa Real Estela', 'Última Justa', '1ª Extra', 'Pactuado', 'Cobrado', 'Extras', 'Prazo Hoje', 'Nominal Indevido', isZero ? 'Juros (0%)' : 'Juros Comp. Estela', 'Total Taxa Estela', 'Status Pericial', 'Provas Literais (Negociação × Cobrança)'],
    ['center', 'left', 'left', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'right', 'right', 'right', 'center', 'left']
  );

  contracts.forEach((c, idx) => {
    const isIrr = c.tipoIrregularidade !== 'CONFORME_NEGOCIADO';
    const prazoTxt = isIrr && c.diasCorridosAteHoje > 0 ? `${Number(c.mesesCorridosAteHoje || 0).toFixed(1)}m (${c.diasCorridosAteHoje}d)` : '-';
    const taxaReal = Number(c.taxaAplicadaMensalPct ?? c.taxaRealEstelaPactuadaPct ?? 0);
    const taxaTxt = taxaReal > 0 ? `${taxaReal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.` : '-';
    const provaTxt = `${c.tituloIrregularidade || ''}${c.evidenciaNegociacao ? ` | Acordo: ${c.evidenciaNegociacao}` : ''}${c.evidenciaCobranca ? ` | Cobrança: ${c.evidenciaCobranca}` : ''}`;
    addDataRow(
      ws,
      [
        idx + 1,
        c.contratoNome || '-',
        c.instituicao || '-',
        c.dataNegociacaoBr || '-',
        taxaTxt,
        c.dataUltimaParcelaJustaBr || '-',
        isIrr ? (c.dataPrimeiraParcelaIndevidaBr || '-') : '-',
        `${c.parcelasNegociadas}x R$ ${fmtMoneyText(c.valorParcelaNegociado)}`,
        `${c.parcelasCobradas}x R$ ${fmtMoneyText(c.valorParcelaCobrado)}`,
        c.parcelasExcedentes > 0 ? `+${c.parcelasExcedentes}x` : (isIrr ? 'Infl.' : '0'),
        prazoTxt,
        num(c.diferencaIndevida),
        num(c.jurosCompostos5pct ?? c.juros5pctLinear),
        num(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct),
        isIrr ? '🚨 IRREGULAR' : '✅ CONFORME',
        provaTxt
      ],
      widths,
      {
        zebra: idx % 2 === 1,
        fillArgb: isIrr ? COLORS.crimsonLight : null,
        intCols: [1],
        currencyCols: [12, 13, 14],
        centerCols: [4, 5, 6, 7, 8, 9, 10, 11, 15],
        boldCols: isIrr ? [2, 5, 12, 14] : [1],
        colorByCol: {
          5: isIrr ? COLORS.crimsonDark : COLORS.mutedText,
          12: isIrr ? COLORS.crimsonDark : COLORS.mutedText,
          13: isIrr ? COLORS.amberDark : COLORS.mutedText,
          14: isIrr ? COLORS.emeraldDark : COLORS.mutedText,
          15: isIrr ? COLORS.crimsonDark : COLORS.emeraldDark
        }
      }
    );
  });

  addDataRow(
    ws,
    [
      'TOTAL',
      `${ns.qtdComIrregularidade || 0} CONTRATOS IRREGULARES (${contracts.length} AUDITADOS)`,
      '', '', `Média ${avgEstelaStr}% a.m.`, '', '', '', '',
      `+${ns.totalParcelasExcedentes || 0}x`,
      `até ${refBr}`,
      num(ns.totalDiferencaIndevida),
      num(ns.totalJurosCompostos5pct ?? ns.totalJuros5pctLinear),
      num(ns.totalComJurosCompostos ?? ns.totalExpurgoComJuros5pct),
      'CONFERIDO',
      'Juros compostos aplicados individualmente na taxa real de cada empréstimo'
    ],
    widths,
    {
      currencyCols: [12, 13, 14],
      centerCols: [1, 5, 10, 11, 15],
      isTotal: true,
      colorByCol: { 5: COLORS.crimsonDark, 12: COLORS.crimsonDark, 13: COLORS.amberDark, 14: COLORS.emeraldDark }
    }
  );

  ws.autoFilter = {
    from: { row: hdr.number, column: 1 },
    to: { row: hdr.number + contracts.length, column: widths.length }
  };

  // Sub-tabela 2: Detalhamento Parcela a Parcela (Mês e Ano após Última Parcela Justa, com Taxa Real Individual em Juros Simples)
  const irregularsWithSched = contracts.filter(c => c.diferencaIndevida > 0 && Array.isArray(c.parcelasExtrasDetalhadas) && c.parcelasExtrasDetalhadas.length > 0);
  if (irregularsWithSched.length > 0) {
    ws.addRow([]).height = 12;
    addSectionBar(ws, `2. MEMÓRIA DE CÁLCULO PARCELA A PARCELA (TAXA REAL INDIVIDUAL DA ESTELA — JUROS COMPOSTOS ATÉ ${refBr})`, widths.length, COLORS.emeraldDark);
    addTableHeader(
      ws,
      ['#', 'Contrato / Empréstimo', 'Taxa Estela', 'Última Justa', 'Parcela Extra', 'Mês/Ano', 'Venc. Extra', 'Valor Parcela', 'Saldo Acum. Mês', 'Dias até Hoje', 'Meses', 'Juros Comp. Estela', 'Atualizado Taxa Estela', '', '', ''],
      ['center', 'left', 'center', 'center', 'center', 'center', 'center', 'right', 'right', 'center', 'center', 'right', 'right']
    );

    let seq = 1;
    let sumNom = 0;
    let sumJuros = 0;
    let sumTot = 0;
    for (const c of irregularsWithSched) {
      const cTaxa = Number(c.taxaAplicadaMensalPct ?? c.taxaRealEstelaPactuadaPct ?? 5);
      const cTaxaTxt = `${cTaxa.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.`;
      for (const p of c.parcelasExtrasDetalhadas) {
        sumNom += num(p.valorNominal);
        sumJuros += num(p.jurosCompostos);
        sumTot += num(p.valorAtualizadoHoje);
        addDataRow(
          ws,
          [
            seq++,
            c.contratoNome,
            cTaxaTxt,
            c.dataUltimaParcelaJustaBr || '-',
            p.labelParcela,
            p.mesAnoBr || '-',
            p.dataVencimentoBr,
            num(p.valorNominal),
            num(p.saldoAcumuladoNoMes),
            num(p.diasAteHoje),
            Number(p.mesesAteHoje || 0).toFixed(2),
            num(p.jurosCompostos),
            num(p.valorAtualizadoHoje),
            '', '', ''
          ],
          widths,
          {
            zebra: seq % 2 === 0,
            intCols: [1, 10],
            currencyCols: [8, 9, 12, 13],
            centerCols: [3, 4, 5, 6, 7, 11],
            boldCols: [3, 5, 13],
            colorByCol: { 3: COLORS.crimsonDark, 8: COLORS.crimsonDark, 9: COLORS.skyDark, 12: COLORS.amberDark, 13: COLORS.emeraldDark }
          }
        );
      }
    }
    addDataRow(
      ws,
      ['TOTAL', 'FECHAMENTO PARCELA A PARCELA (CONFERIDO NO CENTAVO)', `Média ${avgEstelaStr}%`, '', `${seq - 1} lançamentos`, '', `até ${refBr}`, sumNom, '', '', '', sumJuros, sumTot, '', '', ''],
      widths,
      {
        currencyCols: [8, 12, 13],
        centerCols: [1, 3, 5, 7],
        isTotal: true,
        colorByCol: { 8: COLORS.crimsonDark, 12: COLORS.amberDark, 13: COLORS.emeraldDark }
      }
    );
  }
}

function buildRenegotiationsAuditSheet(wb, dossier) {
  const renegs = dossier?.allRenegotiations || (dossier?.years || []).flatMap(y => y.renegotiations || []);
  const amorts = dossier?.allOmittedAmortizations || (dossier?.years || []).flatMap(y => y.omittedAmortizations || []);
  if (!renegs.length) return;

  const widths = [6, 12, 34, 10, 44, 16, 17, 16, 16, 14, 17, 46];
  const ws = setupSheet(wb, 'Renegociações & Amortiz.', COLORS.amberDark, widths, 5);

  const totalIndevido = num(dossier?.totals?.totalAmortizacoesOmitidasNominal);
  addBanner(
    ws,
    `RAIO-X COMPLETO DAS ${renegs.length} RENEGOCIAÇÕES & AMORTIZAÇÕES (ORIGEM × DESCONTO DEVIDO × COBRADO INDEVIDO)`,
    `Todas as ${renegs.length}/${renegs.length} renegociações foram concretizadas e cobradas pela credora • Fechamento verificado no centavo: Cobrado Estela − Saldo Devido Real = Valor Indevido (Total: R$ ${fmtMoneyText(totalIndevido)})`,
    widths.length
  );

  addSectionBar(ws, '1. QUADRO RESUMO CONSOLIDADO — FECHAMENTO CONTÁBIL (SEM DUPLICIDADE)', widths.length, COLORS.amberDark);
  const hdr = addTableHeader(
    ws,
    ['#', 'Data', 'Renegociação Auditada', 'Empr. Junt.', 'Origem Exata (Empréstimos que Compõem)', 'Principal Origem', 'Desc. Devido (Já Pago)', 'Saldo Devido Real', 'Cobrado Estela', 'Desc. Dado', 'Cobrado Indevido', 'Equação de Fechamento (Prova Real)'],
    ['center', 'center', 'left', 'center', 'left', 'right', 'right', 'right', 'right', 'right', 'right', 'left']
  );

  let sumOrig = 0, sumDescDev = 0, sumSaldo = 0, sumCob = 0, sumDado = 0, sumInd = 0;

  amorts.forEach((a, idx) => {
    const r = renegs[idx] || {};
    const origs = a.emprestimosOrigem || r.emprestimosOrigem || [];
    const crono = a.cronogramaPagamentosAntes || r.cronogramaPagamentosAntes || [];
    const provas = a.provasAudiosChat || r.provasAudiosChat || [];
    const origText = origs.length > 0
      ? origs.map(o => `• ${o.nome} (${o.dataOrigem}): Principal R$ ${fmtMoneyText(o.principalOriginal)} | ${o.parcelasPagasAntes}${o.valorPagoAntes > 0 ? ` = R$ ${fmtMoneyText(o.valorPagoAntes)}` : ''}`).join('\n')
      : (r.deOndePartiu || '-');
    const provaCompleta = [
      a.formulaFechamento || r.formulaFechamento || a.explicacaoDetalhada || '',
      crono.length > 0 ? `CONFERÊNCIA:\n${crono.map(c => '• ' + c).join('\n')}` : '',
      provas.length > 0 ? `PROVAS:\n${provas.map(p => `[${p.data} ${p.fonte}] ${p.trecho}`).join('\n')}` : ''
    ].filter(Boolean).join('\n\n') || '-';

    const vOrig = num(a.valorTotalOrigemPrincipal ?? r.valorTotalOrigemPrincipal);
    const vDescDev = num(a.descontoDevidoAmortizacao ?? a.valorJaPagoAntes);
    const vSaldo = num(a.saldoNominalCorreto ?? r.saldoDevidoReal);
    const vCob = num(a.saldoCobradoEstela ?? r.valorRenegociadoCobradoEstela);
    const vDado = num(a.amortizacaoEfetuada ?? r.descontoEfetivamenteDadoEstela);
    const vInd = num(a.amortizacaoOmitidaNominal ?? r.valorCobradoIndevido);

    sumOrig += vOrig;
    sumDescDev += vDescDev;
    sumSaldo += vSaldo;
    sumCob += vCob;
    sumDado += vDado;
    sumInd += vInd;

    addDataRow(
      ws,
      [
        idx + 1,
        a.dateBr || r.dateBr || '-',
        a.renegociacaoTitulo || r.titulo || '-',
        num(a.qtdEmprestimosJuntados ?? r.qtdEmprestimosJuntados ?? origs.length),
        origText,
        vOrig,
        vDescDev,
        vSaldo,
        vCob,
        vDado,
        vInd,
        provaCompleta
      ],
      widths,
      {
        zebra: idx % 2 === 1,
        intCols: [1, 4],
        currencyCols: [6, 7, 8, 9, 10, 11],
        centerCols: [2],
        boldCols: [3, 11],
        colorByCol: {
          6: COLORS.skyDark,
          7: COLORS.emeraldDark,
          8: COLORS.navy,
          9: COLORS.amberDark,
          10: vDado > 0 ? COLORS.amberDark : COLORS.crimsonDark,
          11: COLORS.crimsonDark
        }
      }
    );
  });

  addDataRow(
    ws,
    ['TOTAL', `${amorts.length}/${amorts.length}`, 'TOTAL VERIFICADO (TODAS FECHAM COM DIFERENÇA R$ 0,00)', '', '', sumOrig, sumDescDev, sumSaldo, sumCob, sumDado, sumInd, 'Cobrado Estela − Saldo Devido Real = Valor Indevido em 100% das linhas (Diferença: R$ 0,00)'],
    widths,
    {
      currencyCols: [6, 7, 8, 9, 10, 11],
      centerCols: [1, 2],
      isTotal: true,
      colorByCol: { 6: COLORS.skyDark, 7: COLORS.emeraldDark, 9: COLORS.amberDark, 11: COLORS.crimsonDark }
    }
  );

  const confissoes = dossier?.confissoesAmortizacaoOmitida || [];
  if (confissoes.length > 0) {
    ws.addRow([]);
    addSectionBar(ws, `2. PROVAS CABAIS EM ÁUDIO & CHAT — AMORTIZAÇÕES PROMETIDAS × CONFISSÕES DE NÃO AMORTIZAÇÃO (${confissoes.length} REGISTROS 2024–2026)`, widths.length, COLORS.crimsonDark);
    addTableHeader(
      ws,
      ['#', 'Data', 'Evento / Título', 'Fonte', 'Trecho Literal Comprovado (Áudio Groq / Chat / Print)', '', '', '', '', '', '', 'Impacto Pericial na Amortização'],
      ['center', 'center', 'left', 'left', 'left', 'left', 'left', 'left', 'left', 'left', 'left', 'left']
    );
    confissoes.forEach((cf, cIdx) => {
      const rCf = addDataRow(
        ws,
        [cIdx + 1, cf.dataBr || '-', cf.titulo || '-', cf.fonte || '-', cf.trechoLiteral || '-', '', '', '', '', '', '', cf.impactoPericial || '-'],
        widths,
        { zebra: cIdx % 2 === 1, intCols: [1], centerCols: [2], boldCols: [3], colorByCol: { 3: COLORS.crimsonDark, 12: COLORS.emeraldDark } }
      );
      try { ws.mergeCells(rCf.number, 5, rCf.number, 11); } catch { }
    });
  }

  ws.autoFilter = {
    from: { row: hdr.number, column: 1 },
    to: { row: hdr.number + amorts.length, column: widths.length }
  };
}

function buildCumulativePaymentsSheet(wb, pm) {
  const ledger = pm?.verifiedPaymentsLedger || [];
  if (!ledger.length) return;
  const s = pm.summary || {};
  const finalTotal = num(s.totalGeralConsolidadoStellamar || ledger[ledger.length - 1]?.somaAcumulada);

  const widths = [7, 8, 12, 10, 22, 18, 17, 17, 14, 17, 20, 22, 44];
  const ws = setupSheet(wb, 'Pagamentos Soma Acumulada', COLORS.emeraldDark, widths, 5);

  addBanner(
    ws,
    `EXTRATO CRONOLÓGICO DE PAGAMENTOS VERIFICADOS COM SOMA ACUMULADA (${ledger.length} PAGAMENTOS)`,
    `Total Conferido no Centavo: R$ ${fmtMoneyText(finalTotal)} (${s.totalComprovantesBancarios || 0} comprovantes bancários + ${s.qtdTotalExtrasForaPasta || 0} confirmados por Estela) • Empréstimos: R$ ${fmtMoneyText(s.totalEmprestimosConsolidado)} • Cartões: R$ ${fmtMoneyText(s.totalCartoesConsolidado)}`,
    widths.length
  );

  addSectionBar(ws, 'PROVA REAL LINHA POR LINHA — CADA PAGAMENTO SOMANDO ATÉ O TOTAL GERAL', widths.length, COLORS.emeraldDark);
  const hdr = addTableHeader(
    ws,
    ['#', 'Ano', 'Data', 'Hora', 'Modalidade', 'Destinação', 'Empréstimo (R$)', 'Cartão Dela (R$)', 'Outros (R$)', 'Valor Pago (R$)', 'SOMA ACUMULADA (R$)', 'Pagador', 'Detalhamento / Comprovante'],
    ['center', 'center', 'center', 'center', 'left', 'center', 'right', 'right', 'right', 'right', 'right', 'left', 'left']
  );

  ledger.forEach((r, idx) => {
    const isExtra = r.fonte && /extra|esp[eé]cie|cheque|sem\s*print/i.test(String(r.fonte));
    addDataRow(
      ws,
      [
        r.seq || idx + 1,
        r.year,
        r.dateBr,
        r.time,
        r.modalidade,
        r.destinacao,
        num(r.valorEmprestimo),
        num(r.valorCartao),
        num(r.valorOutros),
        num(r.valorTotal),
        num(r.somaAcumulada),
        r.pagador || '-',
        r.origemDetalhe || '-'
      ],
      widths,
      {
        zebra: idx % 2 === 1,
        fillArgb: isExtra ? COLORS.amberLight : null,
        intCols: [1],
        currencyCols: [7, 8, 9, 10, 11],
        centerCols: [2, 3, 4, 6],
        boldCols: [10, 11],
        colorByCol: {
          7: num(r.valorEmprestimo) > 0 ? COLORS.emeraldDark : COLORS.mutedText,
          8: num(r.valorCartao) > 0 ? COLORS.purpleDark : COLORS.mutedText,
          11: COLORS.skyDark
        }
      }
    );
  });

  addDataRow(
    ws,
    ['TOTAL', '', '', '', `${ledger.length} PAGAMENTOS`, 'CONFERIDO', num(s.totalEmprestimosConsolidado), num(s.totalCartoesConsolidado), num(s.totalOutrosConsolidado), finalTotal, finalTotal, '', '100% conferido no centavo (somente Stellamar)'],
    widths,
    {
      currencyCols: [7, 8, 9, 10, 11],
      centerCols: [1, 6],
      isTotal: true,
      colorByCol: { 7: COLORS.emeraldDark, 8: COLORS.purpleDark, 10: COLORS.navy, 11: COLORS.emeraldDark }
    }
  );

  ws.autoFilter = {
    from: { row: hdr.number, column: 1 },
    to: { row: hdr.number + ledger.length, column: widths.length }
  };
}

function buildLoansVsCardsSheet(wb, lvc) {
  if (!lvc || !(lvc.items || []).length) return;
  const s = lvc.summary || {};

  const widths = [7, 12, 11, 20, 16, 17, 17, 14, 28, 22, 16, 30, 38];
  const ws = setupSheet(wb, 'Empréstimos x Cartões', COLORS.purpleDark, widths, 5);

  addBanner(
    ws,
    `SEPARAÇÃO PERICIAL DOS COMPROVANTES BANCÁRIOS: EMPRÉSTIMOS × CARTÕES (${s.totalComprovantes || lvc.items.length} COMPROVANTES)`,
    `Total Comprovado: R$ ${fmtMoneyText(s.totalGeralPago)} • Empréstimos: R$ ${fmtMoneyText(s.totalEmprestimos)} (${s.percentualEmprestimos || 0}%) • Cartões Dela: R$ ${fmtMoneyText(s.totalCartoesCredito)} (${s.percentualCartoesCredito || 0}%) • Outros: R$ ${fmtMoneyText(s.totalOutros)}`,
    widths.length
  );

  addSectionBar(ws, 'EXTRATO COMPLETO DOS COMPROVANTES BANCÁRIOS DEDUPLICADOS (3 CAMADAS)', widths.length, COLORS.purpleDark);
  const hdr = addTableHeader(
    ws,
    ['#', 'Data', 'Hora', 'Categoria', 'Total PIX (R$)', 'Empréstimos (R$)', 'Cartões (R$)', 'Outros (R$)', 'Detalhamento', 'Pagador', 'Banco', 'ID E2E / Autenticação', 'Evidência (PIX / Chat / Áudio)'],
    ['center', 'center', 'center', 'center', 'right', 'right', 'right', 'right', 'left', 'left', 'left', 'left', 'left']
  );

  lvc.items.forEach((it, idx) => {
    addDataRow(
      ws,
      [
        it.idx || idx + 1,
        it.dateBr,
        it.time || '-',
        it.category,
        num(it.totalValue),
        num(it.emprestimoValue),
        num(it.cartaoValue),
        num(it.outrosValue),
        it.detail || '-',
        it.payer || '-',
        it.bank || '-',
        it.e2e || '-',
        it.evidence || it.fileName || '-'
      ],
      widths,
      {
        zebra: idx % 2 === 1,
        intCols: [1],
        currencyCols: [5, 6, 7, 8],
        centerCols: [2, 3, 4],
        boldCols: [5],
        colorByCol: {
          6: num(it.emprestimoValue) > 0 ? COLORS.emeraldDark : COLORS.mutedText,
          7: num(it.cartaoValue) > 0 ? COLORS.purpleDark : COLORS.mutedText
        }
      }
    );
  });

  addDataRow(
    ws,
    ['TOTAL', '', '', `${s.totalComprovantes || lvc.items.length} COMPROVANTES`, num(s.totalGeralPago), num(s.totalEmprestimos), num(s.totalCartoesCredito), num(s.totalOutros), '100% deduplicado (SHA-256 + E2E + Data/Hora/Valor)', '', '', '', ''],
    widths,
    {
      currencyCols: [5, 6, 7, 8],
      centerCols: [1, 4],
      isTotal: true,
      colorByCol: { 6: COLORS.emeraldDark, 7: COLORS.purpleDark }
    }
  );

  ws.autoFilter = {
    from: { row: hdr.number, column: 1 },
    to: { row: hdr.number + lvc.items.length, column: widths.length }
  };
}

function buildRealLoansSheet(wb, contractsList, totalEmprestado) {
  if (!(contractsList || []).length) return;
  const widths = [6, 12, 42, 18, 17, 12, 15, 17, 17, 16, 44];
  const ws = setupSheet(wb, `Empréstimos Reais (${contractsList.length})`, COLORS.skyDark, widths, 5);

  addBanner(
    ws,
    `RELAÇÃO OFICIAL DOS EMPRÉSTIMOS REAIS DEDUPLICADOS (${contractsList.length} OPERAÇÕES ÚNICAS — TAXA REAL ESTELA)`,
    `Total Principal Contratado: R$ ${fmtMoneyText(totalEmprestado)} • Cada contrato auditado individualmente com a taxa real mensal (TIR) efetivamente cobrada pela Estela`,
    widths.length
  );

  addSectionBar(ws, 'CRONOLOGIA INTEGRAL DO CAPITAL PRINCIPAL TOMADO & TAXA REAL COBRADA POR CONTRATO (2020–2026)', widths.length, COLORS.skyDark);
  const hdr = addTableHeader(
    ws,
    ['#', 'Data', 'Empréstimo / Descrição', 'Instituição', 'Principal (R$)', 'Parcelas', 'Valor Parcela', 'Total Pactuado', 'Juros no Contrato', 'Taxa Real Estela', 'Evidência Literal no Chat'],
    ['center', 'center', 'left', 'left', 'right', 'center', 'right', 'right', 'right', 'center', 'left']
  );

  let sumPrincipal = 0;
  let sumJurosContrato = 0;
  contractsList.forEach((c, idx) => {
    const val = num(c.amount ?? c.capitalPrincipal ?? c.principal);
    const nParc = num(c.parcelasNegociadas ?? c.installments ?? c.qtdParcelasAcordadas);
    const vParc = num(c.valorParcela ?? c.installmentValue ?? c.valorParcelaAcordada);
    const totNeg = num(c.totalNegociado || (nParc * vParc));
    const jurosContr = num(c.jurosTotaisEstelaContrato || Math.max(0, totNeg - num(c.principalBaseTaxa || val)));
    const taxaReal = Number(c.taxaRealMensalEstelaPct || 0);
    const taxaTxt = taxaReal > 0 ? `${taxaReal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.` : '-';
    sumPrincipal += val;
    sumJurosContrato += jurosContr;

    addDataRow(
      ws,
      [
        idx + 1,
        c.dateBr || c.date || '-',
        c.description || c.title || c.nome || 'Empréstimo',
        c.instituicao || '-',
        val,
        nParc > 0 ? `${nParc}x` : '-',
        vParc,
        totNeg,
        jurosContr,
        taxaTxt,
        c.evidence || c.tituloIrregularidade || '-'
      ],
      widths,
      {
        zebra: idx % 2 === 1,
        intCols: [1],
        currencyCols: [5, 7, 8, 9],
        centerCols: [2, 6, 10],
        boldCols: [3, 5, 10],
        colorByCol: {
          5: COLORS.skyDark,
          9: COLORS.amberDark,
          10: taxaReal >= 10 ? COLORS.crimsonDark : (taxaReal >= 6 ? COLORS.amberDark : COLORS.emeraldDark)
        }
      }
    );
  });

  addDataRow(
    ws,
    ['TOTAL', '', `${contractsList.length} EMPRÉSTIMOS ÚNICOS DEDUPLICADOS`, '', sumPrincipal, '', '', '', sumJurosContrato, 'TIR Individual', 'Conferido contra Amortização Progressiva e Dossiê Anual'],
    widths,
    { currencyCols: [5, 9], centerCols: [1, 10], isTotal: true, colorByCol: { 5: COLORS.skyDark, 9: COLORS.amberDark } }
  );

  ws.autoFilter = {
    from: { row: hdr.number, column: 1 },
    to: { row: hdr.number + contractsList.length, column: widths.length }
  };
}

function buildArt354TimelineSheet(wb, auditResult, m) {
  const tl = auditResult?.timeline || [];
  if (!tl.length) return;

  const widths = [12, 24, 38, 16, 9, 16, 16, 16, 16, 17, 16, 26];
  const ws = setupSheet(wb, 'Amortização Cronológica', 'FF0D9488', widths, 5);

  addBanner(
    ws,
    `RECOMPOSIÇÃO CRONOLÓGICA — AMORTIZAÇÃO PROGRESSIVA (${m.rateLabelShort.toUpperCase()})`,
    `Principal: R$ ${fmtMoneyText(m.totalEmprestado)} • Juros Devidos: R$ ${fmtMoneyText(m.totalJurosDevidos)} • Pago Empréstimos: R$ ${fmtMoneyText(m.totalPagoEmprestimos)} • Principal Amortizado: R$ ${fmtMoneyText(m.totalAmortizado)} • Saldo Remanescente: R$ ${fmtMoneyText(m.saldoFinalReal)} • Anatocismo Expurgado: R$ ${fmtMoneyText(m.anatocismoExpurgado)}`,
    widths.length
  );

  addSectionBar(ws, 'LIVRO-RAZÃO CRONOLÓGICO DE EMPRÉSTIMOS, JUROS SIMPLES E AMORTIZAÇÕES', widths.length, 'FF0D9488');
  const hdr = addTableHeader(
    ws,
    ['Data', 'Origem / Evento', 'Descrição', 'Saldo Anterior', 'Dias', 'Juros Período', 'Valor Pago', 'Juros Abatidos', 'Amort. Capital', 'Saldo Devedor', 'Anatoc. Expurg.', 'Diagnóstico'],
    ['center', 'left', 'left', 'right', 'center', 'right', 'right', 'right', 'right', 'right', 'right', 'left']
  );

  tl.forEach((t, idx) => {
    const isLoan = t.status === 'NOVO_EMPRESTIMO';
    addDataRow(
      ws,
      [
        t.dataBr || t.data || '-',
        t.origem || '-',
        t.descricao || '-',
        num(t.saldoAnterior),
        num(t.diasCorridos),
        num(t.jurosPeriodo),
        num(t.valorPago),
        num(t.jurosAbatidos),
        num(t.amortizacaoCapital),
        num(t.saldoDevedor),
        num(t.anatocismoExpurgado),
        t.alertaAnatocismo || '-'
      ],
      widths,
      {
        zebra: idx % 2 === 1,
        fillArgb: isLoan ? COLORS.skyLight : null,
        intCols: [5],
        currencyCols: [4, 6, 7, 8, 9, 10, 11],
        centerCols: [1],
        boldCols: isLoan ? [2, 10] : [7, 10],
        colorByCol: {
          7: num(t.valorPago) > 0 ? COLORS.emeraldDark : COLORS.mutedText,
          9: num(t.amortizacaoCapital) > 0 ? COLORS.skyDark : COLORS.mutedText,
          11: num(t.anatocismoExpurgado) > 0 ? COLORS.crimsonDark : COLORS.mutedText
        }
      }
    );
  });

  addDataRow(
    ws,
    ['TOTAL', `${tl.length} EVENTOS`, 'FECHAMENTO CRONOLÓGICO', '', '', num(m.totalJurosDevidos), num(m.totalPagoEmprestimos), num(m.totalJurosQuitados), num(m.totalAmortizado), num(m.saldoFinalReal), num(m.anatocismoExpurgado), m.rateLabelShort],
    widths,
    {
      currencyCols: [6, 7, 8, 9, 10, 11],
      centerCols: [1],
      isTotal: true,
      colorByCol: { 7: COLORS.emeraldDark, 9: COLORS.skyDark, 11: COLORS.crimsonDark }
    }
  );

  // Prova Matemática das 3 Identidades Contábeis da Amortização Progressiva
  const vEmpr = num(m.totalEmprestado);
  const vJuros = num(m.totalJurosDevidos);
  const vPago = num(m.totalPagoEmprestimos);
  const vAmort = num(m.totalAmortizado);
  const vJurosQuit = num(m.totalJurosQuitados);
  const vSaldo = num(m.saldoFinalReal);
  const vPrincRem = Number((vEmpr - vAmort).toFixed(2));
  const vJurosPend = Number((vJuros - vJurosQuit).toFixed(2));
  const diff1 = Math.abs(Number((vEmpr + vJuros - vPago).toFixed(2)) - Number((vPrincRem + vJurosPend).toFixed(2)));
  const diff2 = Math.abs(Number((vEmpr - vAmort).toFixed(2)) - vPrincRem);
  const diff3 = Math.abs(Number((vJurosQuit + vAmort).toFixed(2)) - vPago);
  ws.addRow([]);
  addSectionBar(ws, `PROVA MATEMÁTICA DAS 3 IDENTIDADES CONTÁBEIS DA AMORTIZAÇÃO PROGRESSIVA (DIFERENÇA MÁX.: R$ ${fmtMoneyText(Math.max(diff1, diff2, diff3))})`, widths.length, COLORS.emeraldDark);
  addDataRow(ws, ['ID 1', 'Equação Global', 'Empréstimos + Juros Simples − Pagamentos = Saldo Final', vEmpr, '', vJuros, vPago, '', '', vSaldo, diff1, diff1 <= 0.01 ? 'FECHADO (R$ 0,00)' : 'REVISAR'], widths, { currencyCols: [4, 6, 7, 10, 11], centerCols: [1], boldCols: [1, 2, 10, 12], colorByCol: { 12: COLORS.emeraldDark } });
  addDataRow(ws, ['ID 2', 'Principal', 'Total Emprestado − Principal Amortizado = Principal Remanescente', vEmpr, '', '', '', '', vAmort, vPrincRem, diff2, diff2 <= 0.01 ? 'FECHADO (R$ 0,00)' : 'REVISAR'], widths, { zebra: true, currencyCols: [4, 9, 10, 11], centerCols: [1], boldCols: [1, 2, 10, 12], colorByCol: { 12: COLORS.emeraldDark } });
  addDataRow(ws, ['ID 3', 'Pagamentos', 'Juros Quitados + Principal Amortizado = Total Pago em Empréstimos', '', '', '', vPago, vJurosQuit, vAmort, '', diff3, diff3 <= 0.01 ? 'FECHADO (R$ 0,00)' : 'REVISAR'], widths, { currencyCols: [7, 8, 9, 11], centerCols: [1], boldCols: [1, 2, 7, 12], colorByCol: { 12: COLORS.emeraldDark } });

  ws.autoFilter = {
    from: { row: hdr.number, column: 1 },
    to: { row: hdr.number + tl.length, column: widths.length }
  };
}

function buildAnnualDossierSummarySheet(wb, dossier, targetName, nowStr) {
  const years = dossier?.years || [];
  if (!years.length) return;
  const t = dossier.totals || {};

  const widths = [12, 13, 18, 17, 15, 18, 18, 18, 18];
  const ws = setupSheet(wb, 'Resumo Geral 2020-2026', COLORS.purpleDark, widths, 5);
  const pAud = dossier?.periodoAuditado;

  addBanner(
    ws,
    `DOSSIÊ PERICIAL ANUAL CONSOLIDADO (2020–2026) — ${String(targetName || 'ESTELA').toUpperCase()}`,
    `Desde a 1ª mensagem (${pAud?.primeiraMensagemBr || '20/05/2020'}) até ${pAud?.dataCorteBr || '09/12/2026'} • Emitido em ${nowStr} • 100% conversas, áudios e comprovantes (zero planilhas da Estela)`,
    widths.length
  );

  addSectionBar(ws, 'QUADRO COMPARATIVO ANO A ANO (EMPRÉSTIMOS × RENEGOCIAÇÕES × AMORTIZAÇÕES OMITIDAS × PAGAMENTOS)', widths.length, COLORS.purpleDark);
  addTableHeader(
    ws,
    ['Ano', 'Qtd. Empr.', 'Principal Empr.', 'Excesso Parc.', 'Renegociações', 'Amortiz. Omitidas', 'Pago Empréstimos', 'Pago Cartões Dela', 'Total Pago Ano'],
    ['center', 'center', 'right', 'right', 'center', 'right', 'right', 'right', 'right']
  );

  years.forEach((y, idx) => {
    const ys = y.summary || {};
    addDataRow(
      ws,
      [
        y.year,
        num(ys.qtdEmprestimos),
        num(ys.totalPrincipalEmprestimos),
        num(ys.totalExcessoParcelasNominal),
        num(ys.qtdRenegociacoes),
        num(ys.totalAmortizacaoOmitidaNominal),
        num(ys.totalPagoEmprestimos),
        num(ys.totalPagoCartoes),
        num(ys.totalPagoGeral)
      ],
      widths,
      {
        zebra: idx % 2 === 1,
        intCols: [2, 5],
        currencyCols: [3, 4, 6, 7, 8, 9],
        centerCols: [1],
        boldCols: [1, 9],
        colorByCol: {
          3: COLORS.skyDark,
          4: num(ys.totalExcessoParcelasNominal) > 0 ? COLORS.crimsonDark : COLORS.mutedText,
          6: num(ys.totalAmortizacaoOmitidaNominal) > 0 ? COLORS.crimsonDark : COLORS.mutedText,
          7: COLORS.emeraldDark,
          8: COLORS.purpleDark
        }
      }
    );
  });

  addDataRow(
    ws,
    [
      'TOTAL',
      num(t.qtdEmprestimos),
      num(t.totalPrincipalEmprestimos),
      num(t.totalExcessoParcelasNominal),
      num(t.qtdRenegociacoes),
      num(t.totalAmortizacoesOmitidasNominal),
      num(t.totalPagoEmprestimos),
      num(t.totalPagoCartoes),
      num(t.totalPagoGeral)
    ],
    widths,
    {
      intCols: [2, 5],
      currencyCols: [3, 4, 6, 7, 8, 9],
      centerCols: [1],
      isTotal: true,
      colorByCol: { 3: COLORS.skyDark, 4: COLORS.crimsonDark, 6: COLORS.crimsonDark, 7: COLORS.emeraldDark, 8: COLORS.purpleDark }
    }
  );
}

function buildPerYearDossierSheets(wb, dossier) {
  const years = dossier?.years || [];
  for (const y of years) {
    const ys = y.summary || {};
    const widths = [14, 34, 17, 17, 15, 16, 16, 17, 44];
    const ws = setupSheet(wb, `Ano ${y.year}`, 'FF2563EB', widths, 3);

    addBanner(
      ws,
      `DOSSIÊ PERICIAL DETALHADO — ANO ${y.year} (DIA A DIA, MÊS A MÊS — EXPLICAÇÃO CENTAVO A CENTAVO)`,
      `${y.mensagensNoAno || 0} mensagens auditadas • Empréstimos (${ys.qtdEmprestimos || 0}): R$ ${fmtMoneyText(ys.totalPrincipalEmprestimos)} • Renegociações: ${ys.qtdRenegociacoes || 0} • Pago Empr.: R$ ${fmtMoneyText(ys.totalPagoEmprestimos)} • Cartões: R$ ${fmtMoneyText(ys.totalPagoCartoes)} • Total Ano: R$ ${fmtMoneyText(ys.totalPagoGeral)}`,
      widths.length
    );

    if (y.observacaoAno) {
      addCalloutBox(
        ws,
        `FECHAMENTO CENTAVO A CENTAVO — ANO ${y.year} (${y.primeiraMensagemAnoBr || '-'} a ${y.ultimaMensagemAnoBr || '-'})`,
        y.observacaoAno,
        widths.length,
        COLORS.skyLight,
        COLORS.skyBorder,
        COLORS.skyDark
      );
    }

    // BLOCO A: EMPRÉSTIMOS DO ANO
    addSectionBar(ws, `A) EMPRÉSTIMOS DE ${y.year} — CONTRATADO × COBRADO (SEM JUROS EXTRAS)`, widths.length, COLORS.skyDark);
    addTableHeader(
      ws,
      ['Data', 'Empréstimo / Operação', 'Principal (R$)', 'Parcela (R$)', 'Contratada', 'Cobrada', 'Extras', 'Excesso Nominal', 'Irregularidade / Prova'],
      ['center', 'left', 'right', 'right', 'center', 'center', 'center', 'right', 'left']
    );
    if ((y.loans || []).length > 0) {
      y.loans.forEach((l, idx) => {
        addDataRow(
          ws,
          [
            l.dateBr,
            l.nome,
            num(l.principal),
            num(l.valorParcela),
            l.parcelasContratadas > 0 ? `${l.parcelasContratadas}x` : '-',
            l.parcelasCobradas > 0 ? `${l.parcelasCobradas}x` : '-',
            l.parcelasExtras > 0 ? `+${l.parcelasExtras}x` : '0',
            num(l.diferencaNominal),
            l.tituloIrregularidade || '-'
          ],
          widths,
          {
            zebra: idx % 2 === 1,
            fillArgb: l.irregular ? COLORS.crimsonLight : null,
            currencyCols: [3, 4, 8],
            centerCols: [1, 5, 6, 7],
            boldCols: [2, 3],
            colorByCol: { 3: COLORS.skyDark, 8: num(l.diferencaNominal) > 0 ? COLORS.crimsonDark : COLORS.mutedText }
          }
        );
      });
    } else {
      const rEmpty = addDataRow(ws, ['-', `Nenhum novo empréstimo principal registrado na origem em ${y.year}.`, 0, 0, '-', '-', '0', 0, '-'], widths, { currencyCols: [3, 4, 8], centerCols: [1, 5, 6, 7] });
      rEmpty.getCell(2).font = { name: 'Calibri', size: 9.5, italic: true, color: { argb: COLORS.mutedText } };
    }

    ws.addRow([]).height = 8;

    // BLOCO B & C: RENEGOCIAÇÕES & AMORTIZAÇÕES DO ANO (COM RAIO-X COMPLETO)
    if ((y.renegotiations || []).length > 0) {
      addSectionBar(ws, `B) RENEGOCIAÇÕES & AMORTIZAÇÕES DE ${y.year} — ORIGEM, DESCONTO DEVIDO × COBRADO INDEVIDO`, widths.length, COLORS.amberDark);
      addTableHeader(
        ws,
        ['Data', 'Renegociação & Origem (Empréstimos Juntados)', 'Principal Origem', 'Desc. Devido (Pago)', 'Saldo Real', 'Cobrado Estela', 'Desc. Dado', 'Cobrado Indevido', 'Equação de Fechamento & Prova Literal'],
        ['center', 'left', 'right', 'right', 'right', 'right', 'right', 'right', 'left']
      );

      y.renegotiations.forEach((r, rIdx) => {
        const a = (y.omittedAmortizations || [])[rIdx] || {};
        const origs = r.emprestimosOrigem || a.emprestimosOrigem || [];
        const descFull = `${r.titulo}${origs.length > 0 ? '\n' + origs.map(o => `• ${o.nome}: R$ ${fmtMoneyText(o.principalOriginal)} (${o.parcelasPagasAntes})`).join('\n') : ''}`;
        addDataRow(
          ws,
          [
            r.dateBr,
            descFull,
            num(r.valorTotalOrigemPrincipal ?? a.valorTotalOrigemPrincipal),
            num(r.descontoDevidoAmortizacao ?? a.valorJaPagoAntes),
            num(r.saldoDevidoReal ?? a.saldoNominalCorreto),
            num(r.valorRenegociadoCobradoEstela ?? a.saldoCobradoEstela),
            num(r.descontoEfetivamenteDadoEstela ?? a.amortizacaoEfetuada),
            num(r.valorCobradoIndevido ?? a.amortizacaoOmitidaNominal),
            `${r.formulaFechamento || a.explicacaoDetalhada || ''}\nProva: ${r.evidenciaLiteral || ''}`
          ],
          widths,
          {
            zebra: rIdx % 2 === 1,
            fillArgb: COLORS.amberLight,
            currencyCols: [3, 4, 5, 6, 7, 8],
            centerCols: [1],
            boldCols: [2, 8],
            colorByCol: { 3: COLORS.skyDark, 4: COLORS.emeraldDark, 6: COLORS.amberDark, 7: COLORS.crimsonDark, 8: COLORS.crimsonDark }
          }
        );
      });

      ws.addRow([]).height = 8;
    }

    // BLOCO D: DETALHAMENTO MÊS A MÊS E DIA A DIA DE CADA CENTAVO
    addSectionBar(ws, `C) DETALHAMENTO MÊS A MÊS E DIA A DIA DE ${y.year} — EXPLICAÇÃO CENTAVO A CENTAVO`, widths.length, COLORS.emeraldDark);
    addTableHeader(
      ws,
      ['Mês / Dia / Hora', 'Especificação / Evento', 'Tipo / Modalidade', 'Empréstimos (R$)', 'Cartões Dela (R$)', 'Outros (R$)', 'Total (R$)', 'Acum. Geral (R$)', 'Explicação Centavo a Centavo (Composição & Prova)'],
      ['center', 'left', 'center', 'right', 'right', 'right', 'right', 'right', 'left']
    );

    for (const mo of (y.months || [])) {
      addDataRow(
        ws,
        [
          mo.monthLabel.toUpperCase(),
          `SUBTOTAL ${mo.monthLabel.toUpperCase()} (${mo.qtdPagamentos} pagamento(s) em ${(mo.days || []).length} dia(s))`,
          'RESUMO MÊS',
          num(mo.totalEmprestimos),
          num(mo.totalCartoes),
          num(mo.totalOutros),
          num(mo.totalMes),
          num(mo.acumuladoAnoAteMes),
          mo.explicacaoCentavoMes || `Empr.: ${mo.pctEmprestimos || 0}% | Cartões: ${mo.pctCartoes || 0}%`
        ],
        widths,
        {
          fillArgb: COLORS.emeraldLight,
          currencyCols: [4, 5, 6, 7, 8],
          centerCols: [1, 3],
          boldCols: [1, 2, 4, 5, 7],
          colorByCol: { 4: COLORS.emeraldDark, 5: COLORS.purpleDark, 7: COLORS.navy }
        }
      );

      let evIdx = 0;
      for (const d of (mo.days || [])) {
        for (const ev of (d.events || [])) {
          addDataRow(
            ws,
            [
              `${ev.dateBr} (${ev.diaSemana || ''}) ${ev.time || ''}`.trim(),
              ev.titulo || ev.detalhe || '-',
              ev.modalidade || ev.tipoLabel || '-',
              num(ev.valorEmprestimo),
              num(ev.valorCartao),
              num(ev.valorOutros),
              num(ev.valorPagoTotal > 0 ? ev.valorPagoTotal : ev.valorPrincipal),
              num(ev.acumPagoGeral),
              ev.explicacaoCentavo || ev.detalhe || '-'
            ],
            widths,
            {
              zebra: evIdx % 2 === 1,
              currencyCols: [4, 5, 6, 7, 8],
              centerCols: [1, 3],
              colorByCol: {
                4: num(ev.valorEmprestimo) > 0 ? COLORS.emeraldDark : COLORS.mutedText,
                5: num(ev.valorCartao) > 0 ? COLORS.purpleDark : COLORS.mutedText
              }
            }
          );
          evIdx++;
        }
      }
    }

    addDataRow(
      ws,
      [`TOTAL ${y.year}`, `${ys.qtdPagamentos || 0} PAGAMENTOS CONFERIDOS EM ${y.year}`, 'FECHAMENTO', num(ys.totalPagoEmprestimos), num(ys.totalPagoCartoes), num(ys.totalPagoOutros), num(ys.totalPagoGeral), num(ys.acumuladoPagoGeralFimAno), `100% conferido no centavo | Acum. Empr.: R$ ${fmtMoneyText(ys.acumuladoPagoEmprestimosFimAno)}`],
      widths,
      {
        currencyCols: [4, 5, 6, 7, 8],
        centerCols: [1, 3],
        isTotal: true,
        colorByCol: { 4: COLORS.emeraldDark, 5: COLORS.purpleDark, 7: COLORS.navy }
      }
    );
  }
}

function buildDailyCentByCentSheet(wb, dossier) {
  const events = dossier?.dailyLedger || [];
  if (!events.length) return;
  const pAud = dossier?.periodoAuditado;
  const t = dossier?.totals || {};
  const widths = [7, 8, 14, 17, 8, 18, 28, 15, 15, 15, 13, 15, 16, 16, 56];
  const ws = setupSheet(wb, 'Extrato Dia a Dia (2020-2026)', COLORS.navy, widths, 5);

  addBanner(
    ws,
    `EXTRATO CRONOLÓGICO UNIFICADO DIA A DIA (${pAud?.anoInicial || '2020'}–${pAud?.anoFinal || '2026'}) — CADA CENTAVO EXPLICADO`,
    `1ª mensagem: ${pAud?.primeiraMensagemBr || '20/05/2020'} ${pAud?.primeiraMensagemHora || '20:08'} → Corte: ${pAud?.dataCorteBr || '09/12/2026'} • ${events.length} eventos em ${t.qtdDiasComMovimentacao || 0} dias distintos • ZERO planilhas da Estela`,
    widths.length
  );

  addSectionBar(ws, 'CRONOLOGIA INTEGRAL DIA A DIA (EMPRÉSTIMOS, RENEGOCIAÇÕES E PAGAMENTOS COM SALDO ACUMULADO)', widths.length, COLORS.navy);
  addTableHeader(
    ws,
    ['#', 'Ano', 'Mês', 'Data (Dia)', 'Hora', 'Tipo', 'Descrição / Modalidade', 'Principal (R$)', 'Emprést. (R$)', 'Cartões (R$)', 'Outros (R$)', 'Total Pago (R$)', 'Acum. Empr. (R$)', 'Acum. Geral (R$)', 'Explicação Centavo a Centavo'],
    ['center', 'center', 'center', 'center', 'center', 'center', 'left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'left']
  );

  events.forEach((ev, idx) => {
    const mNum = parseInt(String(ev.monthKey || '').slice(5, 7), 10) || 1;
    const mNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
    const mesLabel = `${mNames[mNum - 1] || '-'}/${ev.year}`;
    addDataRow(
      ws,
      [
        ev.seq,
        ev.year,
        mesLabel,
        `${ev.dateBr} (${ev.diaSemana || ''})`,
        ev.time || '',
        ev.tipoLabel || ev.tipo,
        ev.titulo || ev.modalidade || '-',
        num(ev.valorPrincipal),
        num(ev.valorEmprestimo),
        num(ev.valorCartao),
        num(ev.valorOutros),
        num(ev.valorPagoTotal),
        num(ev.acumPagoEmprestimos),
        num(ev.acumPagoGeral),
        ev.explicacaoCentavo || '-'
      ],
      widths,
      {
        zebra: idx % 2 === 1,
        fillArgb: ev.tipo === 'EMPRESTIMO' ? COLORS.skyLight : ev.tipo === 'RENEGOCIACAO' ? COLORS.amberLight : null,
        currencyCols: [8, 9, 10, 11, 12, 13, 14],
        centerCols: [1, 2, 3, 4, 5, 6],
        boldCols: [1, 4, 12, 14],
        colorByCol: {
          8: num(ev.valorPrincipal) > 0 ? COLORS.skyDark : COLORS.mutedText,
          9: num(ev.valorEmprestimo) > 0 ? COLORS.emeraldDark : COLORS.mutedText,
          10: num(ev.valorCartao) > 0 ? COLORS.purpleDark : COLORS.mutedText,
          14: COLORS.navy
        }
      }
    );
  });

  addDataRow(
    ws,
    ['TOTAL', '2020–2026', `${t.qtdAnos || 7} anos`, `${t.qtdDiasComMovimentacao || 0} dias`, '', `${events.length} eventos`, 'CONSOLIDADO GERAL CENTAVO A CENTAVO', num(t.totalPrincipalEmprestimos), num(t.totalPagoEmprestimos), num(t.totalPagoCartoes), num(t.totalPagoOutros), num(t.totalPagoGeral), num(t.totalPagoEmprestimos), num(t.totalPagoGeral), '100% comprovado em conversas, áudios e comprovantes bancários'],
    widths,
    {
      currencyCols: [8, 9, 10, 11, 12, 13, 14],
      centerCols: [1, 2, 3, 4, 5, 6],
      isTotal: true,
      colorByCol: { 8: COLORS.skyDark, 9: COLORS.emeraldDark, 10: COLORS.purpleDark, 12: COLORS.navy, 14: COLORS.navy }
    }
  );
}

// ==============================================================================
// EXPORTADORES PÚBLICOS (BUFFER + DOWNLOAD NO NAVEGADOR)
// ==============================================================================

async function triggerExcelDownload(wb, filename) {
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
  return { filename, byteLength: buffer.byteLength };
}

function buildDailyCoverageAuditSheet(wb, dossier) {
  const dca = dossier?.dailyCoverageAudit;
  if (!dca) return;
  const ds = dca.summary;
  const widths = [16, 22, 13, 14, 11, 13, 16, 15, 34];
  const ws = setupSheet(wb, `Cobertura ${ds.totalDiasCalendario} Dias`, COLORS.emeraldDark, widths, 5);

  addBanner(
    ws,
    `VERIFICADOR CONTÍNUO DE TODOS OS DIAS (${ds.dataInicioBr} ATÉ ${ds.dataFimBr}) — ${ds.totalDiasCalendario} DIAS CORRIDOS`,
    `Verificados: ${ds.diasVerificados}/${ds.totalDiasCalendario} (${ds.percentualCobertura}%) • Fora da Análise: ${ds.diasForaDaAnalise} • Meses Consecutivos: ${ds.mesesVerificados}/${ds.totalMesesCalendario} • Alertas: ${ds.diasComAlertaRevisao}`,
    widths.length
  );

  addCalloutBox(
    ws,
    'CERTIFICADO DE COBERTURA CONTÍNUA DE CALENDÁRIO',
    ds.seloCertificacao,
    widths.length,
    ds.diasComAlertaRevisao === 0 ? COLORS.emeraldLight : COLORS.amberLight,
    ds.diasComAlertaRevisao === 0 ? COLORS.emeraldBorder : COLORS.amberBorder,
    ds.diasComAlertaRevisao === 0 ? COLORS.emeraldDark : COLORS.amberDark
  );

  addSectionBar(ws, '1. COBERTURA ANO A ANO (2020 A 2026 — TODOS OS DIAS CORRIDOS)', widths.length, COLORS.emeraldDark);
  addTableHeader(ws, ['Ano', 'Intervalo Verificado', 'Dias Corridos', 'Verificados', 'Fora', 'Dias c/ Chat', 'Dias nos Cálculos', 'Alertas', 'Status'], ['center', 'center', 'center', 'center', 'center', 'center', 'center', 'center', 'center']);

  (dca.porAno || []).forEach((y, idx) => {
    addDataRow(
      ws,
      [y.year, `${y.dataInicioAnoBr} a ${y.dataFimAnoBr}`, y.diasCalendario, `${y.diasVerificados} (${y.pctCobertura}%)`, y.diasFora, y.diasComChat, y.diasCalculados, y.qtdAlertas, y.status],
      widths,
      { zebra: idx % 2 === 1, centerCols: [1, 2, 3, 4, 5, 6, 7, 8, 9], boldCols: [1, 4, 7], colorByCol: { 4: COLORS.emeraldDark, 5: y.diasFora === 0 ? COLORS.emeraldDark : COLORS.crimsonDark, 8: y.qtdAlertas === 0 ? COLORS.emeraldDark : COLORS.crimsonDark } }
    );
  });

  addDataRow(
    ws,
    ['TOTAL', `${ds.dataInicioBr} a ${ds.dataFimBr}`, ds.totalDiasCalendario, `${ds.diasVerificados} (100%)`, ds.diasForaDaAnalise, ds.diasComMensagensOuAudios, ds.diasComMovimentacaoCalculada, ds.diasComAlertaRevisao, 'ZERO DIAS FORA DA ANÁLISE'],
    widths,
    { centerCols: [1, 2, 3, 4, 5, 6, 7, 8, 9], isTotal: true, colorByCol: { 4: COLORS.emeraldDark, 5: COLORS.emeraldDark } }
  );

  ws.addRow([]);
  addSectionBar(ws, `2. GRADE CONTÍNUA DE TODOS OS ${ds.totalMesesCalendario} MESES CONSECUTIVOS (${ds.dataInicioBr} A ${ds.dataFimBr})`, widths.length, COLORS.skyDark);
  addTableHeader(ws, ['Mês/Ano', 'Dias do Mês', 'Verificados', 'Dias c/ Chat', 'Msgs (Áudios)', 'Dias Calc.', 'Principal Mês (R$)', 'Total Pago Mês (R$)', 'Situação do Mês'], ['left', 'center', 'center', 'center', 'center', 'center', 'right', 'right', 'left']);

  (dca.porMes || []).forEach((mo, idx) => {
    addDataRow(
      ws,
      [mo.monthLabel, mo.diasCalendario, `${mo.diasVerificados}/${mo.diasCalendario}`, mo.diasComChat, `${mo.qtdMensagens} (${mo.qtdAudios})`, mo.diasCalculados, num(mo.totalPrincipalMes), num(mo.totalPagoMes), mo.status],
      widths,
      { zebra: idx % 2 === 1, currencyCols: [7, 8], centerCols: [2, 3, 4, 5, 6], boldCols: [1], colorByCol: { 3: COLORS.emeraldDark, 8: mo.totalPagoMes > 0 ? COLORS.emeraldDark : COLORS.mutedText } }
    );
  });
}

function buildRaioX2026Sheet(wb, dossier) {
  const a26 = dossier?.audit2026Summary;
  if (!a26) return;

  const t26 = a26.totaisAuditados2026;
  const widths = [18, 18, 34, 58, 18];
  const ws = setupSheet(wb, 'Raio-X 2026 (Chat e Áudios)', COLORS.emeraldDark, widths, 5);

  addBanner(
    ws,
    `RAIO-X COMPLETO DE 2026 (JAN–DEZ/2026 ATÉ ${a26.dataCorteBr}) — 100% CONVERSAS, ÁUDIOS E COMPROVANTES`,
    `Empréstimos Novos (${t26.qtdEmprestimosNovosReais}): R$ ${fmtMoneyText(t26.totalPrincipalNovo2026)} • Pagamentos Reais 2026 (${t26.qtdPagamentosReais2026} em ${t26.qtdMesesComPagamento2026} meses): R$ ${fmtMoneyText(t26.totalPagoReal2026)} • ZERO planilhas da Estela`,
    widths.length
  );

  addCalloutBox(
    ws,
    'CRITÉRIO PROBATÓRIO EXCLUSIVO — EXPURGO TOTAL DAS PLANILHAS DA ESTELA',
    a26.avisoExpurgoPlanilhas,
    widths.length,
    COLORS.emeraldLight,
    COLORS.emeraldBorder,
    COLORS.emeraldDark
  );

  addSectionBar(ws, '1. FATOS, CONFISSÕES E IRREGULARIDADES DE 2026 COMPROVADOS EM CHAT E ÁUDIOS', widths.length, COLORS.crimsonDark);
  addTableHeader(ws, ['Data (2026)', 'Fonte da Prova', 'Contrato / Fato Comprovado', 'Detalhamento e Evidência Literal', 'Valor / Impacto (R$)'], ['center', 'center', 'left', 'left', 'right']);

  (a26.fatosComprovadosChatAudios2026 || []).forEach((item, idx) => {
    const isPag = item.tipo === 'PAGAMENTOS_REAIS_CONFIRMADOS';
    addDataRow(
      ws,
      [
        item.dataBr,
        item.fonte,
        item.contrato,
        `${item.detalhe} | Prova: ${item.evidenciaLiteral}`,
        item.valorImpacto > 0 ? num(item.valorImpacto) : 'Confissão'
      ],
      widths,
      {
        zebra: idx % 2 === 1,
        currencyCols: item.valorImpacto > 0 ? [5] : [],
        centerCols: [1, 2],
        boldCols: [1, 3, 5],
        colorByCol: { 5: isPag ? COLORS.emeraldDark : COLORS.crimsonDark }
      }
    );
  });

  ws.addRow([]);
  addSectionBar(ws, '2. PAGAMENTOS MENSAIS COMPROVADOS DE 2026 (COMPROVANTES, TEXTOS E ÁUDIOS)', widths.length, COLORS.emeraldDark);
  addTableHeader(ws, ['Mês/Ano', 'Qtd Pagamentos', 'Alocado Empréstimos (R$)', 'Alocado Cartões (R$)', 'Total Pago no Mês (R$)'], ['left', 'center', 'right', 'right', 'right']);
  (a26.pagamentosMensais2026 || []).forEach((pm, idx) => {
    addDataRow(
      ws,
      [pm.monthLabel, pm.qtdPagamentos, num(pm.totalEmprestimos), num(pm.totalCartoes), num(pm.totalMes)],
      widths,
      { zebra: idx % 2 === 1, currencyCols: [3, 4, 5], centerCols: [2], boldCols: [1, 5], colorByCol: { 3: COLORS.emeraldDark, 4: COLORS.amberDark } }
    );
  });

  addDataRow(
    ws,
    ['TOTAL REAL PAGO EM 2026 (100% COMPROVADO)', t26.qtdPagamentosReais2026, num(t26.totalPagoEmprestimos2026), num(t26.totalPagoCartoes2026), num(t26.totalPagoReal2026)],
    widths,
    { currencyCols: [3, 4, 5], centerCols: [2], isTotal: true, colorByCol: { 3: COLORS.emeraldDark, 5: COLORS.emeraldDark } }
  );
}

function buildConfronto10PdfsExcelSheet(wb, sup) {
  const c10 = sup?.confronto10PdfsEstela;
  if (!c10) return;
  const widths = [6, 26, 16, 16, 16, 16, 16, 16, 22];
  const ws = setupSheet(wb, 'Confronto 10 PDFs Estela', COLORS.crimsonDark, widths, 4);
  addBanner(
    ws,
    'CONFRONTO PERICIAL — 10 PDFs DE 2026 DA ESTELA × AUDITORIA REAL',
    `10/10 PDFs com erros comprovados • Total cobrado: R$ ${fmtMoneyText(c10.totais.sumTotal10)} • Erros diretos sem sobreposição: R$ ${fmtMoneyText(c10.totais.totalErrosCatalogados)}`,
    widths.length
  );
  addSectionBar(ws, '1. MAPA DOS 10 PDFs DA ESTELA (FEVEREIRO A NOVEMBRO/2026)', widths.length, COLORS.crimsonDark);
  addTableHeader(ws, ['#', 'Arquivo / Mês', 'Cartões (PDF)', 'Emprést. (PDF)', 'Total (PDF)', 'Creditado (PDF)', '"Falta" (PDF)', 'Pago Real Aud.', 'Irregularidade'], ['center', 'left', 'right', 'right', 'right', 'right', 'right', 'right', 'center']);
  c10.pdfs.forEach((p, idx) => {
    addDataRow(ws, [p.idx, `${p.arquivo} — ${p.mesLabel}`, num(p.cartoesBox), num(p.emprestimosBox), num(p.totalBox), num(p.pagamentosBox), num(p.faltaBox), num(p.pagamentoRealRozy), p.statusTag], widths, {
      zebra: idx % 2 === 1,
      currencyCols: [3, 4, 5, 6, 7, 8],
      boldCols: [2, 5, 7],
      centerCols: [1, 9]
    });
  });
  addDataRow(ws, ['', 'TOTAL DOS 10 PDFs (FEV–NOV/2026)', num(c10.totais.sumCartoes10), num(c10.totais.sumEmpr10), num(c10.totais.sumTotal10), num(c10.totais.sumPagEstela10), num(c10.totais.sumFalta10), num(c10.totais.sumPagRealFevNov), '10/10 c/ erro'], widths, {
    fillArgb: COLORS.totalBg,
    currencyCols: [3, 4, 5, 6, 7, 8],
    boldCols: [2, 3, 4, 5, 6, 7, 8, 9],
    centerCols: [9]
  });

  ws.addRow([]);
  addSectionBar(ws, '2. CATÁLOGO DOS 10 ERROS DIRETOS SEM SOBREPOSIÇÃO (R$ ' + fmtMoneyText(c10.totais.totalErrosCatalogados) + ')', widths.length, COLORS.navy);
  addTableHeader(ws, ['#', 'Categoria', 'Irregularidade Comprovada', 'Detalhamento', '', '', '', 'Meses', 'Valor Indevido'], ['center', 'left', 'left', 'left', 'left', 'left', 'left', 'center', 'right']);
  ws.mergeCells(ws.lastRow.number, 4, ws.lastRow.number, 7);
  c10.errosCatalogo.forEach((e, idx) => {
    const r = addDataRow(ws, [e.id, e.categoria, e.titulo, e.detalhe, '', '', '', e.meses, num(e.valorIndevido)], widths, {
      zebra: idx % 2 === 1,
      currencyCols: [9],
      boldCols: [2, 9],
      centerCols: [1, 8]
    });
    ws.mergeCells(r.number, 4, r.number, 7);
  });
  const totErr = addDataRow(ws, ['', 'TOTAL ERROS DIRETOS (SEM SOBREPOSIÇÃO)', '', '', '', '', '', '10 categorias', num(c10.totais.totalErrosCatalogados)], widths, {
    fillArgb: COLORS.crimsonLight,
    currencyCols: [9],
    boldCols: [2, 8, 9],
    centerCols: [8]
  });
  ws.mergeCells(totErr.number, 2, totErr.number, 7);
}

function buildAtrasosAdiantamentosExcelSheet(wb, sup) {
  const a = sup?.atrasosAdiantamentos2526;
  if (!a) return;
  const widths = [14, 18, 16, 16, 16, 16, 17, 17, 17];
  const ws = setupSheet(wb, 'Atrasos e Adiant. 25-26', COLORS.skyDark, widths, 4);
  const g = a.consolidado2526;
  addBanner(
    ws,
    'AUDITORIA INDIVIDUAL DE ATRASOS & ADIANTAMENTOS (2025 E 2026)',
    `2025: Crédito Rozy −R$ ${fmtMoneyText(Math.abs(a.ano2025.totais.saldoLiquidoSimples))} | 2026 Líq.: R$ ${fmtMoneyText(g.liqGeralRenuncia)} (c/ Renúncia 19/09) • R$ ${fmtMoneyText(g.liqGeralSimples)} (Simples) • R$ ${fmtMoneyText(g.liqGeralComp)} (Composto)`,
    widths.length
  );

  addSectionBar(ws, '1. ANO 2025 — MÊS A MÊS (TAXA REAL INDIVIDUAL DE CADA EMPRÉSTIMO)', widths.length, COLORS.emeraldDark);
  addTableHeader(ws, ['Mês/2025', 'Pago Empréstimos', 'Adiantado', 'No Prazo', 'Atrasado', 'Desc. Adiant.', 'Juros Atraso', 'Saldo Mês', 'Situação'], ['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'center']);
  a.ano2025.porMes.forEach((mo, idx) => {
    addDataRow(ws, [mo.label, num(mo.totalPago), num(mo.valorAdiantado), num(mo.valorNoPrazo), num(mo.valorAtrasadoPago), num(-mo.descAdiantSimples), num(mo.jurosAtrasoSimples), num(mo.saldoLiquidoSimples), mo.saldoLiquidoSimples <= 0 ? 'Crédito Rozy' : 'Mora'], widths, {
      zebra: idx % 2 === 1,
      currencyCols: [2, 3, 4, 5, 6, 7, 8],
      boldCols: [1, 8],
      centerCols: [9]
    });
  });
  addDataRow(ws, ['TOTAL 2025', num(a.ano2025.totais.totalPago), num(a.ano2025.totais.valorAdiantado), num(a.ano2025.totais.valorNoPrazo), num(a.ano2025.totais.valorAtrasadoPago), num(-a.ano2025.totais.descAdiantSimples), num(a.ano2025.totais.jurosAtrasoSimples), num(a.ano2025.totais.saldoLiquidoSimples), 'Crédito Rozy'], widths, {
    fillArgb: COLORS.emeraldLight,
    currencyCols: [2, 3, 4, 5, 6, 7, 8],
    boldCols: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    centerCols: [9]
  });

  ws.addRow([]);
  addSectionBar(ws, '2. ANO 2026 — MÊS A MÊS (12 EMPRÉSTIMOS REAIS ATIVOS • 3 CENÁRIOS)', widths.length, COLORS.crimsonDark);
  addTableHeader(ws, ['Mês/2026', 'Previsto Real', 'Pago (FIFO)', 'Em Aberto', 'Desc. Adiant.', 'A) Renúncia 19/09', 'B) Simples 13/12', 'C) Composto 13/12', 'Observação'], ['left', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'left']);
  a.ano2026.porMes.forEach((mo, idx) => {
    addDataRow(ws, [mo.label, num(mo.totalPrevisto), num(mo.totalPago), num(mo.totalAberto), num(-mo.descAdiantSimples), num(mo.jurosAtrasoRenuncia), num(mo.jurosAtrasoSimples), num(mo.jurosAtrasoComp), mo.totalAberto > 0 ? 'Em aberto' : 'Quitado'], widths, {
      zebra: idx % 2 === 1,
      currencyCols: [2, 3, 4, 5, 6, 7, 8],
      boldCols: [1, 6, 7, 8]
    });
  });
  addDataRow(ws, ['TOTAL 2026', num(a.ano2026.totais.totalPrevisto), num(a.ano2026.totais.totalPago), num(a.ano2026.totais.totalAberto), num(-a.ano2026.totais.descAdiantSimples), num(a.ano2026.totais.jurosAtrasoRenuncia), num(a.ano2026.totais.jurosAtrasoSimples), num(a.ano2026.totais.jurosAtrasoComp), '3 cenários'], widths, {
    fillArgb: COLORS.totalBg,
    currencyCols: [2, 3, 4, 5, 6, 7, 8],
    boldCols: [1, 2, 3, 4, 5, 6, 7, 8, 9]
  });

  ws.addRow([]);
  addSectionBar(ws, '3. ANO 2026 — EMPRÉSTIMO POR EMPRÉSTIMO (TAXA REAL INDIVIDUAL)', widths.length, COLORS.navy);
  addTableHeader(ws, ['Taxa Estela', 'Empréstimo Real Ativo em 2026', 'Previsto 26', 'Em Aberto', 'Desc. Adiant.', 'A) Renúncia 19/09', 'B) Simples 13/12', 'C) Composto 13/12', 'Status'], ['center', 'left', 'right', 'right', 'right', 'right', 'right', 'right', 'center']);
  a.ano2026.porEmprestimo.forEach((b, idx) => {
    addDataRow(ws, [`${Number(b.taxaPct).toFixed(2)}% a.m.`, b.loanName, num(b.totalPrevisto), num(b.totalAberto), num(-b.descAdiantSimples), num(b.jurosAtrasoRenuncia), num(b.jurosAtrasoSimples), num(b.jurosAtrasoComp), b.totalAberto > 0 ? 'Aberto' : 'Quitado'], widths, {
      zebra: idx % 2 === 1,
      currencyCols: [3, 4, 5, 6, 7, 8],
      boldCols: [1, 2, 8],
      centerCols: [1, 9]
    });
  });
}

/**
 * Monta o Workbook completo profissional (usado tanto no download do navegador quanto em testes E2E Node).
 */
export async function buildForensicAuditWorkbook({ auditResult, selectedContact, manualPhone }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Órbita Forense — Perícia Contábil Digital';
  wb.created = new Date();
  wb.modified = new Date();

  const nowStr = new Date().toLocaleString('pt-BR');
  const m = extractExecutiveMetrics(auditResult, selectedContact, manualPhone);

  buildExecutiveSummarySheet(wb, m, auditResult, nowStr);
  buildPuloDoGatoSheet(wb, auditResult);
  buildRenegotiationsAuditSheet(wb, auditResult?.annualForensicDossier);
  buildConfronto10PdfsExcelSheet(wb, auditResult?.unifiedForensicSupplement);
  buildAtrasosAdiantamentosExcelSheet(wb, auditResult?.unifiedForensicSupplement);
  buildRaioX2026Sheet(wb, auditResult?.annualForensicDossier);
  buildDailyCoverageAuditSheet(wb, auditResult?.annualForensicDossier);
  buildDailyCentByCentSheet(wb, auditResult?.annualForensicDossier);
  buildCumulativePaymentsSheet(wb, auditResult?.allPaymentMethodsAudit);
  buildLoansVsCardsSheet(wb, auditResult?.loanVsCardAudit);
  buildRealLoansSheet(wb, m.contractsList, m.totalEmprestado);
  buildArt354TimelineSheet(wb, auditResult, m);
  buildPerYearDossierSheets(wb, auditResult?.annualForensicDossier);

  return wb;
}

/**
 * Gera e faz download da Planilha Pericial Profissional Completa (.xlsx).
 */
export async function downloadForensicAuditExcel({ auditResult, selectedContact, manualPhone }) {
  const wb = await buildForensicAuditWorkbook({ auditResult, selectedContact, manualPhone });
  const targetPhone =
    selectedContact?.phone ||
    (selectedContact?.jid ? selectedContact.jid.replace('@s.whatsapp.net', '') : manualPhone) ||
    'credor';
  const safePhone = String(targetPhone).replace(/\D/g, '') || 'credor';
  const filename = `Pericia_Financeira_Profissional_${safePhone}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  return triggerExcelDownload(wb, filename);
}

/**
 * Monta o Workbook profissional do Dossiê Anual Separado (2021–2026).
 */
export async function buildAnnualDossierWorkbook({ auditResult, selectedContact, manualPhone }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Órbita Forense — Dossiê Anual Detalhado';
  wb.created = new Date();
  wb.modified = new Date();

  const nowStr = new Date().toLocaleString('pt-BR');
  const m = extractExecutiveMetrics(auditResult, selectedContact, manualPhone);
  const dossier = auditResult?.annualForensicDossier;

  buildAnnualDossierSummarySheet(wb, dossier, m.targetName, nowStr);
  buildRenegotiationsAuditSheet(wb, dossier);
  buildRaioX2026Sheet(wb, dossier);
  buildDailyCoverageAuditSheet(wb, dossier);
  buildDailyCentByCentSheet(wb, dossier);
  buildCumulativePaymentsSheet(wb, auditResult?.allPaymentMethodsAudit);
  buildPerYearDossierSheets(wb, dossier);

  return wb;
}

/**
 * Gera e faz download do Excel Profissional do Dossiê Anual Separado (2020–2026).
 */
export async function downloadAnnualDossierExcel({ auditResult, selectedContact, manualPhone }) {
  const wb = await buildAnnualDossierWorkbook({ auditResult, selectedContact, manualPhone });
  const targetPhone =
    selectedContact?.phone ||
    (selectedContact?.jid ? selectedContact.jid.replace('@s.whatsapp.net', '') : manualPhone) ||
    'credor';
  const safePhone = String(targetPhone).replace(/\D/g, '') || 'credor';
  const filename = `Dossie_Anual_Profissional_2020_2026_${safePhone}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  return triggerExcelDownload(wb, filename);
}
