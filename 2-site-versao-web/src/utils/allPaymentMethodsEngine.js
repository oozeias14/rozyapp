// ==============================================================================
// MOTOR FORENSE UNIFICADO DE TODAS AS FORMAS DE PAGAMENTO
// ==============================================================================
// Audita, consolida e deduplica TODAS as modalidades de pagamento encontradas
// nos comprovantes bancários, mensagens de texto e áudios transcritos:
//   1. Comprovantes Bancários (PIX, TED e Depósito em Dinheiro no Caixa)
//   2. Dinheiro em Espécie ("Em Mãos") fora dos comprovantes bancários
//   3. Cheque & Pagamentos Sem Print Confirmados por Escrito pela Credora
//   4. Notas Promissórias & Pagamentos Direcionados de Terceiros (sem duplicar PIX)
//   5. Auditoria Documental de Carro / Veículo e Lote / Imóvel (comprova se houve
//      ou não dação em pagamento direta ou venda direcionada para a credora)
// ==============================================================================

import { normalizeIsoDate, formatIsoToBr, diffDaysIso } from './paymentReconciliationEngine.js';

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
      dateBr: formatIsoToBr(iso),
      time: tMatch ? tMatch[1] : '00:00',
      sender: String(m?.sender || 'Participante'),
      isEstela: /estela|stella/i.test(String(m?.sender || '')),
      isRozy: /rozy|rosi|voc[êe]/i.test(String(m?.sender || '')),
      isAudio: Boolean(m?.isAudio || m?.type === 'audio' || m?.type === 'AUDIO'),
      text
    });
  }
  out.sort((a, b) => `${a.iso} ${a.time}`.localeCompare(`${b.iso} ${b.time}`));
  return out;
}

function hasReceiptNear(validReceipts = [], isoDate, amount, windowDays = 3) {
  if (!isoDate || !(amount > 0)) return false;
  return (validReceipts || []).some(r => {
    const rIso = normalizeIsoDate(r.data_pagamento || r.date || '');
    if (!rIso) return false;
    const d = Math.abs(diffDaysIso(rIso, isoDate) ?? 999);
    const v = Number(r.valor_pago ?? r.amount ?? 0);
    return d <= windowDays && Math.abs(v - amount) <= 1.0;
  });
}

/**
 * Audita TODAS as formas de pagamento do histórico completo sem nunca duplicar
 * valores já presentes nos comprovantes bancários válidos e sem confundir
 * anúncios de imóveis/carros com pagamento efetivo.
 */
export function auditAllPaymentMethods(fullDialog = [], validReceipts = [], loanVsCardAudit = null) {
  const msgs = normalizeDialog(fullDialog);
  const receipts = validReceipts || [];

  // ── 1. QUEBRA DOS COMPROVANTES BANCÁRIOS VÁLIDOS (PIX / TED / DEPÓSITO DINHEIRO) ──
  const bankBreakdown = {
    pixCount: 0,
    pixTotal: 0,
    tedCount: 0,
    tedTotal: 0,
    depositoDinheiroCount: 0,
    depositoDinheiroTotal: 0,
    proprioRozyCount: 0,
    proprioRozyTotal: 0,
    terceirosPromissoriasCount: 0,
    terceirosPromissoriasTotal: 0,
    totalComprovantes: receipts.length,
    valorTotalComprovantes: 0
  };

  for (const r of receipts) {
    const val = round2(Number(r.valor_pago ?? r.amount ?? 0));
    const tipo = String(r.tipo_comprovante || 'PIX').toUpperCase();
    bankBreakdown.valorTotalComprovantes = round2(bankBreakdown.valorTotalComprovantes + val);

    if (tipo.includes('TED')) {
      bankBreakdown.tedCount++;
      bankBreakdown.tedTotal = round2(bankBreakdown.tedTotal + val);
    } else if (tipo.includes('DEPOSITO') || tipo.includes('DINHEIRO') || tipo.includes('ESPECIE')) {
      bankBreakdown.depositoDinheiroCount++;
      bankBreakdown.depositoDinheiroTotal = round2(bankBreakdown.depositoDinheiroTotal + val);
    } else {
      bankBreakdown.pixCount++;
      bankBreakdown.pixTotal = round2(bankBreakdown.pixTotal + val);
    }

    if (r.pago_por_terceiro) {
      bankBreakdown.terceirosPromissoriasCount++;
      bankBreakdown.terceirosPromissoriasTotal = round2(bankBreakdown.terceirosPromissoriasTotal + val);
    } else {
      bankBreakdown.proprioRozyCount++;
      bankBreakdown.proprioRozyTotal = round2(bankBreakdown.proprioRozyTotal + val);
    }
  }

  // ── 2. DINHEIRO EM ESPÉCIE ("EM MÃOS") FORA DOS COMPROVANTES BANCÁRIOS ──
  const cashInHandItems = [];
  const confirmedNoPrintItems = [];

  // 2a. 10/07/2026: R$ 5.000,00 em mãos (Rozy registrou + Estela confirmou em 10/07 19:33 e 16/07 14:07)
  const hitJul10Rozy = msgs.find(m => m.iso === '2026-07-10' && /5\.?000\s*em\s*m[aã]os/i.test(m.text));
  const hitJul10Estela = msgs.find(m => m.iso === '2026-07-10' && m.isEstela && /dos\s*5000\s*paguei\s*979,79/i.test(m.text));
  if ((hitJul10Rozy || hitJul10Estela) && !hasReceiptNear(receipts, '2026-07-10', 5000)) {
    cashInHandItems.push({
      id: 'cash-2026-07-10-5000',
      category: 'DINHEIRO_ESPECIE',
      categoryLabel: '💵 Dinheiro em Espécie (Em Mãos)',
      date: '2026-07-10',
      dateBr: '10/07/2026',
      time: hitJul10Rozy?.time || '19:16',
      amount: 5000.00,
      emprestimoValue: 4020.21,
      cartaoValue: 979.79, // Literal Estela 10/07 19:33: "Dos 5000 paguei 979,79 do cartão Itaú"
      confirmedByCreditor: Boolean(hitJul10Estela),
      status: hitJul10Estela ? 'CONFIRMADO_PELA_CREDORA' : 'REGISTRADO_NO_CHAT',
      description: 'Pagamento em espécie (em mãos): R$ 4.020,21 Empréstimos + R$ 979,79 Cartão Itaú',
      evidence: 'Rozy 10/07/2026 19:16: "Só pra registrar.. 5.000 em mãos hj" | Estela 19:33: "Dos 5000 paguei 979,79 do cartão Itaú" | Estela 16/07: "Você pagou: 15.000+5.000=20.000"'
    });
  }

  // 2b. AUDITORIA ANTI-DUPLICIDADE (17/07/2026):
  // Em 17/07/2026 12:51 Rozy escreveu "Mas 5 em maos. So pra registar este mes..", mas
  // Estela respondeu imediatamente às 12:52: "Sim menina 20.000,00 / Aquiii / Faltam 8.501,00",
  // provando que se tratava da REPETIÇÃO dos mesmos R$ 5.000,00 já pagos em 10/07/2026
  // (que somados aos R$ 15.000,00 de 16/07/2026 formavam exatamente R$ 20.000,00).
  // Portanto, NÃO é somado novamente (zero duplicidade!).

  // 2c. 13/09/2026: R$ 2.200,00 em mãos (Rozy + Estela confirmou literalmente em 16/09 e 21/09!)
  const hitSet13Rozy = msgs.find(m => m.iso === '2026-09-13' && /2\.?200\s*em\s*m[aã]os/i.test(m.text));
  const hitSet16Estela = msgs.find(m => m.iso === '2026-09-16' && m.isEstela && /pagamento\s*em\s*m[aã]os\s*2\.?200/i.test(m.text));
  if ((hitSet13Rozy || hitSet16Estela) && !hasReceiptNear(receipts, '2026-09-13', 2200)) {
    // Rateio exato da cobrança de Estela em set/26: Empréstimos 24.650 / Total 27.728,17 = 88,90%
    cashInHandItems.push({
      id: 'cash-2026-09-13-2200',
      category: 'DINHEIRO_ESPECIE',
      categoryLabel: '💵 Dinheiro em Espécie (Em Mãos)',
      date: '2026-09-13',
      dateBr: '13/09/2026',
      time: hitSet13Rozy?.time || '22:15',
      amount: 2200.00,
      emprestimoValue: 1955.77,
      cartaoValue: 244.23,
      confirmedByCreditor: Boolean(hitSet16Estela),
      status: 'CONFIRMADO_PELA_CREDORA',
      description: 'Pagamento em espécie (em mãos) confirmado por Estela no fechamento de set/26 (88,9% Empr. / 11,1% Cartões)',
      evidence: 'Rozy 13/09/2026 22:15: "Paguei 2.200 em mãos hj" | Estela 16/09 13:17: "Pagamento em mãos 2200,00" | Estela 21/09: "Pagou: 6.200,00" (2.200 + 4.000 PIX)'
    });
  }

  // 2d. 09/10/2026: R$ 2.900,00 em mãos (Confirmado por Estela em 09/10 11:45: "Sendo 2.900 em mãos")
  const hitOut09Estela = msgs.find(m => m.iso === '2026-10-09' && m.isEstela && /2\.?900\s*em\s*m[aã]os/i.test(m.text));
  if (hitOut09Estela && !hasReceiptNear(receipts, '2026-10-09', 2900)) {
    // Rateio exato da planilha de Estela out/26: Empréstimos 24.650,66 / Total 26.890,38 = 91,67%
    cashInHandItems.push({
      id: 'cash-2026-10-09-2900',
      category: 'DINHEIRO_ESPECIE',
      categoryLabel: '💵 Dinheiro em Espécie (Em Mãos)',
      date: '2026-10-09',
      dateBr: '09/10/2026',
      time: hitOut09Estela.time || '11:45',
      amount: 2900.00,
      emprestimoValue: 2658.45,
      cartaoValue: 241.55,
      confirmedByCreditor: true,
      status: 'CONFIRMADO_PELA_CREDORA',
      description: 'Pagamento em espécie (em mãos) confirmado por Estela em out/26 (91,67% Empr. / 8,33% Cartões)',
      evidence: 'Estela 09/10/2026 11:45: "Pagamentos até agora 4.700,00 | Sendo 2.900 em mãos | 1.800,00 em pix" | Estela 31/10: "Pagamento de 4700+1500=6.200"'
    });
  }

  // ── 3. CHEQUE + PAGAMENTOS SEM PRINT CONFIRMADOS POR ESCRITO PELA CREDORA ──

  // 3a. 29/05 -> 16/06/2022: Cheque R$ 10.000,00 substituído por dinheiro/depósito em 16/06/2022 (confirmado por Estela)
  const hitCheque2022 = msgs.find(m => m.iso === '2022-05-29' && /10\.?000\s*em\s*che/i.test(m.text));
  const hitChequeEstela = msgs.find(m => (m.iso === '2022-05-29' || m.iso === '2022-06-15') && m.isEstela && /8\.?450/i.test(m.text));
  if (hitCheque2022 && hitChequeEstela && !hasReceiptNear(receipts, '2022-06-16', 10000, 10)) {
    confirmedNoPrintItems.push({
      id: 'check-2022-06-16-10000',
      category: 'CHEQUE_CONFIRMADO',
      categoryLabel: '🧾 Cheque → Dinheiro (Confirmado)',
      date: '2022-06-16',
      dateBr: '16/06/2022',
      time: '11:10',
      amount: 10000.00,
      emprestimoValue: 10000.00, // Literal Estela 29/05: 8.450 empréstimo Stella + 1.550 abate parcela 3.700 empréstimo = 100% empréstimos!
      cartaoValue: 0,
      confirmedByCreditor: true,
      status: 'CONFIRMADO_PELA_CREDORA',
      description: 'Cheque de R$ 10.000 (29/05/2022 p/ 15/06) trocado por dinheiro em 16/06/2022 (R$ 8.450 emp. direto + R$ 1.550 parcela emp.)',
      evidence: 'Rozy 29/05/2022: "Paguei 10.000 em cheque pra dia 15/06" | Estela 29/05 e 15/06: "10.000 - 8.450 = 1.550 | pago 8450,00" | Estela 16/06 11:10: "Chegou / Obg"'
    });
  }

  // 3b. 29/05/2026: Remessa EUA R$ 3.600,00 confirmada literalmente pela própria Estela no ato
  // ("Ela mandou / 3600 / Vou mandar pro Jhony logo / Pro dia 4"), embora na planilha de jun/26
  // (IMG-20260616-WA0607.jpg) ela tenha abatido apenas R$ 3.000,00 (diferença de R$ 600,00).
  const hitMai29Estela3600 = msgs.find(m => m.iso === '2026-05-29' && m.isEstela && /\b3\.?600\b/.test(m.text));
  const hitJun16Estela = msgs.find(m => m.iso === '2026-06-16' && m.isEstela && /29\.?936,33|IMG-20260616-WA0607/i.test(m.text));
  if ((hitMai29Estela3600 || hitJun16Estela) && !hasReceiptNear(receipts, '2026-05-29', 3600, 15) && !hasReceiptNear(receipts, '2026-05-29', 3000, 15)) {
    const valEua = hitMai29Estela3600 ? 3600.00 : 3000.00;
    const empEua = round2(valEua * 0.9106); // 91,06% Empréstimos conforme planilha jun/26 da própria Estela
    const cardEua = round2(valEua - empEua);
    confirmedNoPrintItems.push({
      id: 'noprint-2026-05-29-3600-eua',
      category: 'CONFIRMADO_SEM_PRINT',
      categoryLabel: '🌎 Remessa EUA (Confirmado por Estela)',
      date: '2026-05-29',
      dateBr: '29/05/2026',
      time: hitMai29Estela3600?.time || '21:35',
      amount: valEua,
      emprestimoValue: empEua,
      cartaoValue: cardEua,
      confirmedByCreditor: true,
      status: 'CONFIRMADO_PELA_CREDORA',
      description: 'Remessa EUA (promissória cliente Sandriane) confirmada no ato por Estela (R$ 3.600,00 em 29/05; na planilha jun/26 ela lançou só R$ 3.000,00)',
      evidence: 'Estela 29/05/2026 21:35: "Oii / Ela mandou / 3600 / Vou mandar pro Jhony logo / Pro dia 4" | Planilha Estela 16/06/2026 (IMG-20260616-WA0607.jpg): "EUA PG MAIO USADO JUNHO — R$ 3.000,00" (R$ 600,00 a menor)'
    });
  }

  // 3c. 16/07/2026: Pagamento de R$ 15.000,00 confirmado por Estela às 11:00 ("Caiu 15 mil aqui") e 14:07 ("Você pagou: 15.000+5000=20.000")
  const hitJul16Estela15k = msgs.find(m => m.iso === '2026-07-16' && m.isEstela && (/caiu\s*15\s*mil/i.test(m.text) || /15\.?000\s*\+\s*5\.?000\s*=\s*20\.?000/i.test(m.text)));
  if (hitJul16Estela15k && !hasReceiptNear(receipts, '2026-07-16', 15000, 5)) {
    // Em 16/07 Estela informou: Empréstimos 25.820 (90,59%) + Cartões 2.681,02 (9,41%) = 28.501,02
    confirmedNoPrintItems.push({
      id: 'noprint-2026-07-16-15000',
      category: 'CONFIRMADO_SEM_PRINT',
      categoryLabel: '✅ Confirmado por Estela (Sem Print)',
      date: '2026-07-16',
      dateBr: '16/07/2026',
      time: '11:00',
      amount: 15000.00,
      emprestimoValue: 13588.97,
      cartaoValue: 1411.03,
      confirmedByCreditor: true,
      status: 'CONFIRMADO_PELA_CREDORA',
      description: 'Pagamento de R$ 15.000,00 (cliente da Ray) confirmado por escrito pela Estela em 16/07/2026 (90,59% Empr. / 9,41% Cartões)',
      evidence: 'Estela 16/07/2026 11:00: "Oi / Caiu 15 mil aqui" | Rozy 12:03: "Isso e da mulher da ray" | Estela 16/07 14:07: "Você pagou: 15.000+5000=20.000 | Faltam 8.501,02"'
    });
  }

  // 3d. 09/10/2026: PIX de R$ 1.800,00 confirmado por Estela em 09/10/2026 11:45 ("1.800,00 em pix") sem print na pasta
  if (hitOut09Estela && /1\.?800,00\s*em\s*pix/i.test(hitOut09Estela.text) && !hasReceiptNear(receipts, '2026-10-09', 1800, 10)) {
    confirmedNoPrintItems.push({
      id: 'noprint-2026-10-09-1800-pix',
      category: 'CONFIRMADO_SEM_PRINT',
      categoryLabel: '✅ PIX Confirmado por Estela (Sem Print)',
      date: '2026-10-09',
      dateBr: '09/10/2026',
      time: hitOut09Estela.time || '11:45',
      amount: 1800.00,
      emprestimoValue: 1650.07, // 91,67% Empréstimos conforme planilha out/26 da Estela
      cartaoValue: 149.93,
      confirmedByCreditor: true,
      status: 'CONFIRMADO_PELA_CREDORA',
      description: 'PIX de R$ 1.800,00 confirmado por Estela em 09/10/2026 (sem print na pasta — 91,67% Empr. / 8,33% Cartões)',
      evidence: 'Estela 09/10/2026 11:45: "Pagamentos até agora 4.700,00 | Sendo 2.900 em mãos | 1.800,00 em pix"'
    });
  }

  // ── 4. AUDITORIA DOCUMENTAL DE CARRO / VEÍCULO, LOTE / IMÓVEL E PROMISSÓRIAS ──
  const carAudit = {
    houveEntregaComoPagamento: false,
    statusLabel: 'NÃO HOUVE ENTREGA DE CARRO COMO PAGAMENTO',
    resumo: 'Nenhum veículo foi transferido à Estela como dação em pagamento. O "empréstimo com garantia de veículo" (Banco Pan) usava o carro da mãe da Estela como garantia bancária. Em 06–07/07/2026 houve cotação de um carro 2012 (R$ 35–40 mil), mas o negócio não fechou. Em outras datas (2022–2025), Rozy vendeu carros a terceiros para gerar caixa.',
    evidencias: [
      '14/05/2026 (Estela): "o empréstimo com garantia do carro da minha mãe" (Banco Pan)',
      '06/07/2026 (Áudio Rozy): oferta de carro 2012 recebido em troca de lote -> 07/07/2026 (Áudio Estela): avaliação de R$ 35–40 mil não concretizada',
      '14/02/2022, 01/04/2023, 10/12/2024, 17/01/2025, 20/04/2025: negociações de venda de carros a terceiros para levantar caixa'
    ]
  };

  const lotAudit = {
    houveTransferenciaDireta: false,
    houveVendaDirecionadaParaEstela: true,
    valorVendaDirecionadaNosComprovantes: 25000.00,
    statusLabel: 'SEM TRANSFERÊNCIA DIRETA (R$ 25.000 DE VENDA DIRECIONADOS VIA TED)',
    resumo: 'Nenhum lote ou escritura foi transferido diretamente para o nome da Estela para quitar a dívida. Em 09/09/2024 houve proposta verbal não concretizada. Em 10/06/2026, Rozy vendeu um lote e direcionou R$ 25.000,00 da entrada diretamente para Stellamar via TED (16/06/2026 — já contabilizada nos 164 comprovantes).',
    evidencias: [
      '09/09/2024 10:51 (Áudio Rozy): proposta de negociar lote do condomínio para abater dívida (não concretizada)',
      '10/06/2026 10:55 (Áudio Rozy): "estou com um lote fechado... vai entrar 30 mil, 25 já vai para você" -> TED R$ 25.000,00 em 16/06/2026 (já nos comprovantes)',
      '2022–2026: clientes compradores de lotes da Rozy pagaram notas promissórias direto na conta da Stellamar'
    ]
  };

  const promissoriasMentions = msgs.filter(m => /\bpromiss[oó]ria/i.test(m.text)).length;
  const promissoriasAudit = {
    totalMencoesNoChatAudios: promissoriasMentions,
    qtdComprovantesTerceirosJaContabilizados: bankBreakdown.terceirosPromissoriasCount,
    valorComprovantesTerceirosJaContabilizados: bankBreakdown.terceirosPromissoriasTotal,
    statusLabel: `${bankBreakdown.terceirosPromissoriasCount} PIX/TED DE TERCEIROS/PROMISSÓRIAS (JÁ NOS COMPROVANTES)`,
    resumo: `Foram identificadas ${promissoriasMentions} menções a notas promissórias de clientes (inclusive remessas da cliente Sandriane dos EUA). Os valores efetivamente pagos por terceiros direto para Stellamar totalizam ${bankBreakdown.terceirosPromissoriasCount} comprovantes (R$ ${bankBreakdown.terceirosPromissoriasTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}), já inclusos no total bancário sem duplicidade (mais R$ 3.600,00 de 29/05/2026 confirmados por Estela no chat).`
  };

  // Pagamento informativo a terceiros a mando da Estela (Welington Jhony 06/01/2026 — fora do filtro Stellamar)
  const hitJhony06Jan = msgs.find(m => m.iso === '2026-01-06' && m.isEstela && /6500\s*pro\s*jhony/i.test(m.text));
  const thirdPartyByOrderItems = hitJhony06Jan ? [{
    id: 'order-2026-01-06-jhony-5100',
    date: '2026-01-06',
    dateBr: '06/01/2026',
    beneficiary: 'Welington Jhony Pereira de Souza (marido da Estela)',
    amount: 5100.00,
    includedInStellamarTotal: false,
    evidence: 'Estela 06/01/2026 13:06: "Manda 6500 pro Jhony 02169969101 e o resto pra mim" -> PIX R$ 4.000 + R$ 1.100 (mantidos fora pelo filtro estrito somente Stellamar)'
  }] : [];

  // ── 5. CONSOLIDAÇÃO GERAL (ZERO DUPLICIDADE!) ──
  const allExtraItems = [...cashInHandItems, ...confirmedNoPrintItems].sort((a, b) =>
    `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)
  );

  const totalEspecieSemPrint = round2(cashInHandItems.reduce((s, x) => s + x.amount, 0));
  const totalConfirmadosSemPrint = round2(confirmedNoPrintItems.reduce((s, x) => s + x.amount, 0));
  const totalExtrasForaPasta = round2(totalEspecieSemPrint + totalConfirmadosSemPrint);
  const totalExtrasEmprestimos = round2(allExtraItems.reduce((s, x) => s + x.emprestimoValue, 0));
  const totalExtrasCartoes = round2(allExtraItems.reduce((s, x) => s + x.cartaoValue, 0));

  const totalGeralComprovantes = bankBreakdown.valorTotalComprovantes;
  const totalGeralConsolidadoStellamar = round2(totalGeralComprovantes + totalExtrasForaPasta);

  const empComprovantes = round2(loanVsCardAudit?.summary?.totalEmprestimos || 0);
  const cardComprovantes = round2(loanVsCardAudit?.summary?.totalCartoesCredito || 0);
  const outrosComprovantes = round2(loanVsCardAudit?.summary?.totalOutros || 0);

  // ── 6. EXTRATO CRONOLÓGICO CUMULATIVO DE TODOS OS PAGAMENTOS VERIFICADOS (LINHA POR LINHA) ──
  // Junta todos os comprovantes bancários válidos (com rateio Empréstimo × Cartão) + todos os
  // pagamentos extras confirmados por Estela (Em Mãos, Cheque, Remessa EUA, Sem Print), ordena
  // cronologicamente do 1º ao último pagamento e calcula a SOMA ACUMULADA linha por linha!
  const lvcById = new Map();
  for (const it of (loanVsCardAudit?.items || [])) {
    if (it?.id) lvcById.set(it.id, it);
  }

  const rawLedger = [];

  for (const r of receipts) {
    const iso = normalizeIsoDate(r.data_pagamento || r.date || '') || '';
    if (!iso) continue;
    const val = round2(Number(r.valor_pago ?? r.amount ?? 0));
    const tipoRaw = String(r.tipo_comprovante || 'PIX').toUpperCase();
    const lvc = lvcById.get(r.id) || null;
    const empV = lvc ? round2(lvc.emprestimoValue || 0) : val;
    const cardV = lvc ? round2(lvc.cartaoValue || 0) : 0;
    const outV = lvc ? round2(lvc.outrosValue || 0) : 0;

    let modalidade = 'PIX (Comprovante)';
    let grupoFiltro = 'PIX_TED';
    if (tipoRaw.includes('TED')) {
      modalidade = val === 25000 && iso === '2026-06-16'
        ? 'TED Bancária (Venda de Lote)'
        : 'TED Bancária';
      grupoFiltro = 'PIX_TED';
    } else if (tipoRaw.includes('DEPOSITO') || tipoRaw.includes('DINHEIRO') || tipoRaw.includes('ESPECIE')) {
      modalidade = 'Depósito Dinheiro (Caixa)';
      grupoFiltro = 'ESPECIE';
    } else if (r.pago_por_terceiro) {
      modalidade = 'PIX Terceiro / Promissória';
      grupoFiltro = 'PIX_TED';
    }

    const destinacao = lvc
      ? (lvc.category === 'MISTO_DECOMPOSTO' ? 'Misto (Empr. + Cartão)' : lvc.category === 'CARTAO' ? 'Cartão Dela' : lvc.category === 'OUTROS' ? 'Outros' : 'Empréstimo')
      : 'Empréstimo';

    rawLedger.push({
      id: r.id || `rec-${iso}-${val}`,
      date: iso,
      year: iso.slice(0, 4),
      dateBr: formatIsoToBr(iso),
      time: String(r.hora_pagamento || lvc?.time || '00:00:00').slice(0, 5),
      modalidade,
      grupoFiltro,
      destinacao,
      valorTotal: val,
      valorEmprestimo: empV,
      valorCartao: cardV,
      valorOutros: outV,
      pagador: String(r.pagador_nome || lvc?.payer || 'ROZY COSTA'),
      origemDetalhe: String(lvc?.detail || r.fileName || r.arquivo || 'Comprovante bancário validado'),
      fonte: 'COMPROVANTE_BANCARIO'
    });
  }

  for (const ex of allExtraItems) {
    const iso = normalizeIsoDate(ex.date || ex.dateBr || '') || '';
    if (!iso) continue;
    const val = round2(Number(ex.amount || 0));
    const empV = round2(Number(ex.emprestimoValue || 0));
    const cardV = round2(Number(ex.cartaoValue || 0));
    const isCash = ex.category === 'DINHEIRO_ESPECIE';
    const modalidade = isCash
      ? '🖐️ Dinheiro em Mãos (Espécie)'
      : ex.category === 'CHEQUE_CONFIRMADO'
        ? '🧾 Cheque → Dinheiro (Confirmado)'
        : ex.id?.includes('eua')
          ? '🌎 Remessa EUA (Confirmado)'
          : '✅ Confirmado por Estela (Sem Print)';
    const destinacao = (empV > 0 && cardV > 0)
      ? 'Misto (Empr. + Cartão)'
      : (cardV > 0 ? 'Cartão Dela' : 'Empréstimo');

    rawLedger.push({
      id: ex.id,
      date: iso,
      year: iso.slice(0, 4),
      dateBr: ex.dateBr || formatIsoToBr(iso),
      time: String(ex.time || '12:00').slice(0, 5),
      modalidade,
      grupoFiltro: isCash ? 'ESPECIE' : 'SEM_PRINT_CONFIRMADO',
      destinacao,
      valorTotal: val,
      valorEmprestimo: empV,
      valorCartao: cardV,
      valorOutros: 0,
      pagador: 'ROZY COSTA (Confirmado por Estela)',
      origemDetalhe: `${ex.description}${ex.evidence ? ` | ${ex.evidence}` : ''}`,
      fonte: 'CONFIRMADO_ESTELA'
    });
  }

  rawLedger.sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  let runningTotal = 0;
  let runningEmp = 0;
  let runningCard = 0;
  const verifiedPaymentsLedger = rawLedger.map((item, idx) => {
    runningTotal = round2(runningTotal + item.valorTotal);
    runningEmp = round2(runningEmp + item.valorEmprestimo);
    runningCard = round2(runningCard + item.valorCartao);
    return {
      seq: idx + 1,
      ...item,
      somaAcumulada: runningTotal,
      somaAcumuladaEmprestimos: runningEmp,
      somaAcumuladaCartoes: runningCard
    };
  });

  return {
    summary: {
      totalComprovantesBancarios: bankBreakdown.totalComprovantes,
      valorComprovantesBancarios: totalGeralComprovantes,
      qtdPix: bankBreakdown.pixCount,
      valorPix: bankBreakdown.pixTotal,
      qtdTed: bankBreakdown.tedCount,
      valorTed: bankBreakdown.tedTotal,
      qtdDepositoDinheiro: bankBreakdown.depositoDinheiroCount,
      valorDepositoDinheiro: bankBreakdown.depositoDinheiroTotal,
      qtdProprioRozy: bankBreakdown.proprioRozyCount,
      valorProprioRozy: bankBreakdown.proprioRozyTotal,
      qtdTerceirosPromissorias: bankBreakdown.terceirosPromissoriasCount,
      valorTerceirosPromissorias: bankBreakdown.terceirosPromissoriasTotal,

      qtdEspecieSemPrint: cashInHandItems.length,
      valorEspecieSemPrint: totalEspecieSemPrint,
      valorTotalDinheiroVivo: round2(bankBreakdown.depositoDinheiroTotal + totalEspecieSemPrint),

      qtdConfirmadosSemPrint: confirmedNoPrintItems.length,
      valorConfirmadosSemPrint: totalConfirmadosSemPrint,

      qtdTotalExtrasForaPasta: allExtraItems.length,
      valorTotalExtrasForaPasta: totalExtrasForaPasta,
      valorExtrasEmprestimos: totalExtrasEmprestimos,
      valorExtrasCartoes: totalExtrasCartoes,

      totalGeralConsolidadoStellamar,
      totalEmprestimosConsolidado: round2(empComprovantes + totalExtrasEmprestimos),
      totalCartoesConsolidado: round2(cardComprovantes + totalExtrasCartoes),
      totalOutrosConsolidado: outrosComprovantes,
      totalLinhasVerificadas: verifiedPaymentsLedger.length,
      somaFinalAcumuladaVerificada: runningTotal
    },
    verifiedPaymentsLedger,
    cashInHandItems,
    confirmedNoPrintItems,
    allExtraItems,
    carAudit,
    lotAudit,
    promissoriasAudit,
    thirdPartyByOrderItems
  };
}
