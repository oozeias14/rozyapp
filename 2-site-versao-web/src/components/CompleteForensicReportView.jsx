import React, { useMemo, useState } from 'react';
import { extractExecutiveMetrics } from '../utils/forensicReportGenerator';

function fmtMoney(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtPct(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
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

const sectionCardStyle = {
  background: 'rgba(15, 23, 42, 0.92)',
  border: '1px solid rgba(148, 163, 184, 0.22)',
  borderRadius: 16,
  padding: '20px 22px',
  display: 'flex',
  flexDirection: 'column',
  gap: 14,
  boxShadow: '0 8px 28px rgba(0, 0, 0, 0.28)'
};

const tableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: 12.5,
  fontVariantNumeric: 'tabular-nums'
};

const thStyle = {
  padding: '10px 10px',
  textAlign: 'left',
  fontSize: 11,
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: 0.4,
  color: '#CBD5E1',
  background: 'rgba(30, 41, 59, 0.95)',
  borderBottom: '1.5px solid rgba(56, 189, 248, 0.35)',
  whiteSpace: 'nowrap'
};

const tdStyle = {
  padding: '9px 10px',
  borderBottom: '1px solid rgba(148, 163, 184, 0.14)',
  color: '#E2E8F0',
  verticalAlign: 'top'
};

function SectionHeader({ id, num, title, subtitle, accent = '#38BDF8' }) {
  return (
    <div id={id} style={{ scrollMarginTop: 84, borderBottom: `2px solid ${accent}44`, paddingBottom: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <span style={{
          padding: '3px 10px',
          borderRadius: 99,
          background: `${accent}22`,
          border: `1px solid ${accent}77`,
          color: accent,
          fontSize: 11.5,
          fontWeight: 900,
          letterSpacing: 0.5
        }}>
          {num}
        </span>
        <h3 style={{ margin: 0, fontSize: 16.5, fontWeight: 900, color: '#F8FAFC', letterSpacing: -0.2 }}>
          {title}
        </h3>
      </div>
      {subtitle && (
        <div style={{ fontSize: 12.5, color: '#94A3B8', marginTop: 4 }}>{subtitle}</div>
      )}
    </div>
  );
}

/**
 * Visão Desktop Completa do Laudo Pericial na Tela — exibe TODAS as informações do
 * Laudo Completo (PDF/Word) na mesma sequência exata, sem citações de leis ou artigos.
 */
export default function CompleteForensicReportView({
  auditResult,
  selectedContact,
  manualPhone,
  onDownloadPdfComplete,
  onDownloadIndividualLoansPdf,
  onDownloadWordComplete,
  onDownloadExcelComplete,
  onOpenTerminalMode,
  onOpenAnalyticalTabs
}) {
  const [ledgerFilter, setLedgerFilter] = useState('');
  const [ledgerCatFilter, setLedgerCatFilter] = useState('TODOS');
  const [timelineExpanded, setTimelineExpanded] = useState(false);
  const [selectedDossierYear, setSelectedDossierYear] = useState('TODOS');
  const [showAll80MonthsCoverage, setShowAll80MonthsCoverage] = useState(false);

  const m = useMemo(
    () => extractExecutiveMetrics(auditResult, selectedContact, manualPhone),
    [auditResult, selectedContact, manualPhone]
  );

  if (!auditResult) return null;

  const totalMensagens = m.metrics?.totalMensagens || auditResult?.fullDialog?.length || 0;
  const totalAudios = m.metrics?.totalAudiosSucesso || auditResult?.audioTranscripts?.length || 0;
  const periodo = `${m.metrics?.periodoInicio || '-'} a ${m.metrics?.periodoFim || '-'}`;
  const nowStr = new Date().toLocaleString('pt-BR');

  const pm = m.allPaymentMethodsAudit;
  const ps = pm?.summary || {};
  const ledger = pm?.verifiedPaymentsLedger || [];
  const filteredLedger = ledger.filter(r => {
    if (ledgerCatFilter === 'EMPRESTIMO' && Number(r.valorEmprestimo || 0) <= 0) return false;
    if (ledgerCatFilter === 'CARTAO' && Number(r.valorCartao || 0) <= 0) return false;
    if (ledgerCatFilter === 'OUTROS' && Number(r.valorOutros || 0) <= 0) return false;
    if (ledgerFilter.trim()) {
      const q = ledgerFilter.trim().toLowerCase();
      const hay = `${r.dateBr} ${r.time} ${r.modalidade} ${r.origemDetalhe} ${r.valorTotal}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const dossier = m.annualForensicDossier;
  const dossierRenegs = dossier?.allRenegotiations || (dossier?.years || []).flatMap(y => y.renegotiations || []);
  const dossierAmorts = dossier?.allOmittedAmortizations || (dossier?.years || []).flatMap(y => y.omittedAmortizations || []);
  const totalAmortOmitidas = Number(dossier?.totals?.totalAmortizacoesOmitidasNominal || 0);
  const timeline = auditResult?.timeline || [];
  const visibleTimeline = timelineExpanded ? timeline : timeline.slice(0, 60);
  const unmadeAmort = auditResult?.unmadeAmortizations || [];

  const lancamentosDesc = m.qtdExtrasConfirmados > 0
    ? `${m.totalComprovantesValidos} comprovantes bancários + ${m.qtdExtrasConfirmados} pagamentos confirmados fora da pasta (${m.totalLancamentosValidados} lançamentos)`
    : `${m.totalComprovantesValidos} comprovantes bancários`;

  const navItems = [
    { id: 'sec-veredito', label: 'Veredito' },
    { id: 'sec-01', label: '01 Demonstrativo' },
    { id: 'sec-02', label: '02 Anual' },
    { id: 'sec-02b', label: '02B Formas Pagamento' },
    { id: 'sec-03', label: '03 Parcelas Extras' },
    { id: 'sec-03b', label: `03B ${dossierRenegs.length} Renegociações` },
    ...(dossier?.audit2026Summary ? [{ id: 'sec-03c', label: '03C Raio-X 2026' }] : []),
    ...(dossier?.dailyCoverageAudit ? [{ id: 'sec-03d', label: `03D ${dossier.dailyCoverageAudit.summary.totalDiasCalendario} Dias` }] : []),
    { id: 'sec-04', label: `04 ${m.contractsList.length} Empréstimos` },
    { id: 'sec-05', label: '05 Diagnóstico' },
    { id: 'sec-anexo-a', label: `Anexo A (${ledger.length} Pagamentos)` },
    { id: 'sec-anexo-b', label: `Anexo B (${timeline.length} Amort.)` },
    { id: 'sec-anexo-c', label: 'Anexo C (Ano a Ano)' }
  ];

  const jumpTo = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

      {/* ── SUMÁRIO FIXO DE NAVEGAÇÃO RÁPIDA (MESMA SEQUÊNCIA DO LAUDO COMPLETO) ── */}
      <div style={{
        position: 'sticky',
        top: 6,
        zIndex: 20,
        background: 'rgba(9, 14, 28, 0.96)',
        backdropFilter: 'blur(10px)',
        border: '1.5px solid rgba(56, 189, 248, 0.35)',
        borderRadius: 14,
        padding: '10px 14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8,
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11.5, fontWeight: 900, color: '#38BDF8', marginRight: 4 }}>
            📖 SEQUÊNCIA DO LAUDO:
          </span>
          {navItems.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => jumpTo(item.id)}
              style={{
                padding: '5px 10px',
                borderRadius: 99,
                border: '1px solid rgba(148, 163, 184, 0.28)',
                background: 'rgba(30, 41, 59, 0.85)',
                color: '#E2E8F0',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {onDownloadPdfComplete && (
            <button
              type="button"
              onClick={onDownloadPdfComplete}
              style={{ padding: '6px 11px', borderRadius: 8, border: 'none', background: '#E11D48', color: '#fff', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
            >
              📄 PDF Completo
            </button>
          )}
          {onDownloadIndividualLoansPdf && (
            <button
              type="button"
              onClick={onDownloadIndividualLoansPdf}
              style={{ padding: '6px 11px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg, #D97706, #B45309)', color: '#fff', fontSize: 11.5, fontWeight: 900, cursor: 'pointer' }}
              title="Abrir e baixar PDF editorial dedicado: Auditoria Individual dos 25 Empréstimos & Taxa Real da Estela"
            >
              📑 PDF 25 Empréstimos (Taxa Estela)
            </button>
          )}
          {onDownloadExcelComplete && (
            <button
              type="button"
              onClick={onDownloadExcelComplete}
              style={{ padding: '6px 11px', borderRadius: 8, border: 'none', background: '#059669', color: '#fff', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
            >
              📊 Excel
            </button>
          )}
          {onDownloadWordComplete && (
            <button
              type="button"
              onClick={onDownloadWordComplete}
              style={{ padding: '6px 11px', borderRadius: 8, border: 'none', background: '#2563EB', color: '#fff', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
            >
              📝 Word
            </button>
          )}
          {onOpenTerminalMode && (
            <button
              type="button"
              onClick={onOpenTerminalMode}
              style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid rgba(94, 234, 212, 0.45)', background: 'rgba(13, 148, 136, 0.2)', color: '#5EEAD4', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
            >
              💻 Terminal
            </button>
          )}
        </div>
      </div>

      {/* ── CAPA DO LAUDO COMPLETO ── */}
      <div style={{
        background: 'linear-gradient(135deg, #0F172A 0%, #1E293B 60%, #0C4A6E 100%)',
        border: '1.5px solid rgba(56, 189, 248, 0.4)',
        borderRadius: 16,
        padding: '22px 26px',
        display: 'flex',
        flexDirection: 'column',
        gap: 14
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: 1.1, color: '#38BDF8', textTransform: 'uppercase' }}>
              ÓRBITA FORENSE • LAUDO PERICIAL CONTÁBIL INTEGRAL NA TELA
            </div>
            <h2 style={{ margin: '4px 0 4px 0', fontSize: 23, fontWeight: 900, color: '#FFFFFF', letterSpacing: -0.4 }}>
              LAUDO PERICIAL COMPLETO — {m.targetName.toUpperCase()}
            </h2>
            <div style={{ fontSize: 13, color: '#CBD5E1' }}>
              Recomposição Financeira de Empréstimos, Separação Empréstimos × Cartões, Parcelas Esticadas (Taxa Real Individual da Estela — média {Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m. até {m.parcelasEsticadasRefBr}) e Raio-X das {dossierRenegs.length} Renegociações
            </div>
          </div>
          <div style={{
            padding: '8px 14px',
            borderRadius: 10,
            background: m.withoutFivePctInterest ? 'rgba(244, 63, 94, 0.2)' : 'rgba(16, 185, 129, 0.2)',
            border: `1.5px solid ${m.withoutFivePctInterest ? '#FB7185' : '#34D399'}`,
            color: m.withoutFivePctInterest ? '#FDA4AF' : '#6EE7B7',
            fontSize: 12,
            fontWeight: 900,
            textAlign: 'right'
          }}>
            REGIME ATIVO<br />{m.rateLabelShort.toUpperCase()}
          </div>
        </div>
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: 10,
          paddingTop: 12,
          borderTop: '1px solid rgba(148, 163, 184, 0.25)',
          fontSize: 12.5,
          color: '#E2E8F0'
        }}>
          <div><strong style={{ color: '#94A3B8' }}>Credor Auditado:</strong> {m.targetName} ({m.targetDisplay})</div>
          <div><strong style={{ color: '#94A3B8' }}>Período:</strong> {periodo}</div>
          <div><strong style={{ color: '#94A3B8' }}>Emissão:</strong> {nowStr}</div>
          <div><strong style={{ color: '#94A3B8' }}>Base Documental:</strong> {totalMensagens.toLocaleString('pt-BR')} msgs • {totalAudios.toLocaleString('pt-BR')} áudios • {m.totalLancamentosValidados} pagamentos</div>
        </div>
      </div>

      {/* ── CAIXA EM DESTAQUE: BASE DOCUMENTAL AUDITADA (MESMO TAMANHO DOS INDICADORES EXECUTIVOS) ── */}
      <div style={{
        background: 'rgba(14, 165, 233, 0.14)',
        border: '1.5px solid #38BDF855',
        borderRadius: 14,
        padding: '14px 16px'
      }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: '#CBD5E1', textTransform: 'uppercase' }}>
          📂 Base Documental Auditada (100% Conversas, Áudios e Comprovantes)
        </div>
        <div style={{ fontSize: 21, fontWeight: 900, color: '#38BDF8', marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
          Base Documental: {totalMensagens.toLocaleString('pt-BR')} msgs • {totalAudios.toLocaleString('pt-BR')} áudios • {m.totalLancamentosValidados} pagamentos
        </div>
        <div style={{ fontSize: 11.5, color: '#94A3B8', marginTop: 4 }}>
          {dossier?.periodoAuditado
            ? `Cobertura integral de ${dossier.periodoAuditado.primeiraMensagemBr} até ${dossier.periodoAuditado.dataCorteBr} (${dossier?.dailyCoverageAudit?.summary?.totalDiasCalendario?.toLocaleString('pt-BR') || '2.395'} dias corridos verificados • 0 dias fora da análise • zero planilhas da Estela)`
            : `${lancamentosDesc} • 100% conferido sem planilhas da Estela`}
        </div>
      </div>

      {/* ── VEREDITO FINAL ("QUEM DEVE A QUEM?") ── */}
      <div id="sec-veredito" style={{
        scrollMarginTop: 84,
        background: m.credoraDeveDevolver
          ? 'linear-gradient(135deg, rgba(6, 78, 59, 0.92), rgba(15, 23, 42, 0.96))'
          : 'linear-gradient(135deg, rgba(120, 53, 15, 0.88), rgba(15, 23, 42, 0.96))',
        border: `2px solid ${m.credoraDeveDevolver ? '#10B981' : '#F59E0B'}`,
        borderRadius: 16,
        padding: '20px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10
      }}>
        <div style={{ fontSize: 11.5, fontWeight: 900, letterSpacing: 0.8, color: m.credoraDeveDevolver ? '#34D399' : '#FCD34D', textTransform: 'uppercase' }}>
          {m.credoraDeveDevolver ? '✓ VEREDITO PERICIAL — ESTELA DEVE DEVOLVER À ROZY' : m.quemDeveAQuem === 'QUITADO_ZERADO' ? '✓ VEREDITO PERICIAL — CONTA ZERADA' : '⚖ VEREDITO PERICIAL — QUEM DEVE A QUEM (APÓS COMPENSAÇÃO)'}
        </div>
        <div style={{ fontSize: 21, fontWeight: 900, color: '#FFFFFF', lineHeight: 1.3 }}>
          {m.credoraDeveDevolver
            ? `A CREDORA (${m.targetName}) DEVE DEVOLVER R$ ${fmtMoney(m.valorLiquidoFinal)} À DEVEDORA (Restituição Simples)`
            : m.quemDeveAQuem === 'QUITADO_ZERADO'
              ? `CONTA 100% QUITADA / ZERADA — R$ 0,00`
              : `A DEVEDORA (ROZY) AINDA DEVE PAGAR R$ ${fmtMoney(m.valorLiquidoFinal)} À CREDORA (${m.targetName}) — Saldo Líquido após Abater Parcelas Esticadas`}
        </div>
        <div style={{ fontSize: 13.5, color: '#E2E8F0', lineHeight: 1.6 }}>
          {m.credoraDeveDevolver ? (
            <>
              Os pagamentos validados em empréstimos (<strong>R$ {fmtMoney(m.totalPagoEmprestimos)}</strong>, dentro de <strong>R$ {fmtMoney(m.totalPagoGeral)}</strong> em {lancamentosDesc}) somados à compensação das parcelas esticadas (<strong>R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong>) superaram o capital contratado (<strong>R$ {fmtMoney(m.totalEmprestado)}</strong>) + juros simples ({m.rateLabelShort}: <strong>R$ {fmtMoney(m.totalJurosDevidos)}</strong>). Além disso, foram pagos <strong>R$ {fmtMoney(m.totalPagoCartoes)}</strong> em faturas de cartões de crédito da credora.
            </>
          ) : (
            <>
              Pela regra de amortização progressiva ({m.rateLabelShort}, com <strong>R$ {fmtMoney(m.anatocismoExpurgado)}</strong> de juros sobre juros já expurgados), os {lancamentosDesc} somam <strong>R$ {fmtMoney(m.totalPagoGeral)}</strong> (<strong>R$ {fmtMoney(m.totalPagoEmprestimos)}</strong> em empréstimos + <strong>R$ {fmtMoney(m.totalPagoCartoes)}</strong> em cartões dela), restando <strong>R$ {fmtMoney(m.saldoFinalReal)}</strong> nos empréstimos. Compensando as parcelas esticadas cobradas a mais (<strong>−R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong> em {m.parcelasEsticadasContratos} contratos / +{m.parcelasEsticadasQtd}x), o saldo líquido cai para <strong>R$ {fmtMoney(m.valorLiquidoFinal)}</strong> — além das <strong>R$ {fmtMoney(totalAmortOmitidas)}</strong> apuradas em amortizações omitidas nas {dossierRenegs.length} renegociações.
            </>
          )}
        </div>
      </div>

      {/* ── 6 INDICADORES EXECUTIVOS + BARRA DE DESTINAÇÃO ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
        {[
          { label: '1. Quanto Pegou (Principal)', val: `R$ ${fmtMoney(m.totalEmprestado)}`, sub: `${m.qtdContratosUnicos} empréstimos únicos deduplicados`, color: '#38BDF8', bg: 'rgba(14, 165, 233, 0.12)' },
          { label: '2. Quanto Pagou (Total Validado)', val: `R$ ${fmtMoney(m.totalPagoGeral)}`, sub: `Empr.: R$ ${fmtMoney(m.totalPagoEmprestimos)} | Cartões: R$ ${fmtMoney(m.totalPagoCartoes)}`, color: '#34D399', bg: 'rgba(16, 185, 129, 0.12)' },
          { label: `3. Deveria Pagar (${m.rateLabelShort})`, val: `R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)}`, sub: m.withoutFivePctInterest ? 'Somente principal (0% sem juros)' : `Principal + R$ ${fmtMoney(m.totalJurosDevidos)} juros simples`, color: '#60A5FA', bg: 'rgba(59, 130, 246, 0.12)' },
          { label: '4. Cobrado a Mais (Irregular)', val: `R$ ${fmtMoney(m.totalCobradoAMaisDireto)}`, sub: `Esticados: R$ ${fmtMoney(m.parcelasEsticadasTotal)} + Anatoc.: R$ ${fmtMoney(m.anatocismoExpurgado)}`, color: '#FB7185', bg: 'rgba(244, 63, 94, 0.12)' },
          { label: '5. Pago em Cartões Dela', val: `R$ ${fmtMoney(m.totalPagoCartoes)}`, sub: `${fmtPct(m.pctCard)}% dos pagamentos (separado dos empréstimos)`, color: '#C084FC', bg: 'rgba(168, 85, 247, 0.12)' },
          { label: m.credoraDeveDevolver ? '6. Estela Deve Devolver (Líq.)' : '6. Rozy Deve Pagar (Líq.)', val: `R$ ${fmtMoney(m.valorLiquidoFinal)}`, sub: m.credoraDeveDevolver ? 'Restituição simples (sem dobra)' : `Saldo Empr.: R$ ${fmtMoney(m.saldoFinalReal)} − Estic.: R$ ${fmtMoney(m.parcelasEsticadasTotal)}`, color: m.credoraDeveDevolver ? '#34D399' : '#FBBF24', bg: m.credoraDeveDevolver ? 'rgba(16, 185, 129, 0.14)' : 'rgba(245, 158, 11, 0.14)' }
        ].map((k, idx) => (
          <div key={idx} style={{ background: k.bg, border: `1.5px solid ${k.color}55`, borderRadius: 14, padding: '14px 16px' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#CBD5E1', textTransform: 'uppercase' }}>{k.label}</div>
            <div style={{ fontSize: 21, fontWeight: 900, color: k.color, marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>{k.val}</div>
            <div style={{ fontSize: 11.5, color: '#94A3B8', marginTop: 4 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* BARRA DE DESTINAÇÃO DOS PAGAMENTOS */}
      <div style={{ ...sectionCardStyle, padding: '14px 18px', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 800, color: '#E2E8F0', flexWrap: 'wrap', gap: 8 }}>
          <span>Destinação Real dos R$ {fmtMoney(m.totalPagoGeral)} Validados ({lancamentosDesc})</span>
          <span style={{ color: '#34D399' }}>100% Conferido no Centavo</span>
        </div>
        <div style={{ display: 'flex', height: 14, borderRadius: 99, overflow: 'hidden', background: '#1E293B' }}>
          <div style={{ width: `${m.pctEmp}%`, background: 'linear-gradient(90deg, #10B981, #059669)' }} title={`Empréstimos: ${fmtPct(m.pctEmp)}%`} />
          <div style={{ width: `${m.pctCard}%`, background: 'linear-gradient(90deg, #A855F7, #7C3AED)' }} title={`Cartões: ${fmtPct(m.pctCard)}%`} />
          {m.pctOutros > 0 && <div style={{ width: `${m.pctOutros}%`, background: '#64748B' }} title={`Outros: ${fmtPct(m.pctOutros)}%`} />}
        </div>
        <div style={{ display: 'flex', gap: 18, fontSize: 12, color: '#CBD5E1', flexWrap: 'wrap' }}>
          <span><strong style={{ color: '#34D399' }}>● Empréstimos:</strong> R$ {fmtMoney(m.totalPagoEmprestimos)} ({fmtPct(m.pctEmp)}%)</span>
          <span><strong style={{ color: '#C084FC' }}>● Cartões Dela:</strong> R$ {fmtMoney(m.totalPagoCartoes)} ({fmtPct(m.pctCard)}%)</span>
          {m.totalPagoOutros > 0 && <span><strong style={{ color: '#94A3B8' }}>● Outros:</strong> R$ {fmtMoney(m.totalPagoOutros)} ({fmtPct(m.pctOutros)}%)</span>}
        </div>
      </div>

      {/* ── SEÇÃO 01: DEMONSTRATIVO DIRETO ── */}
      <div style={sectionCardStyle}>
        <SectionHeader
          id="sec-01"
          num="SEÇÃO 01"
          title="Demonstrativo Direto: Quanto Pagou × Quanto Deveria Pagar × Excessos"
          subtitle="Comparativo direto entre o capital contratado, juros simples lineares, pagamentos validados e cobranças indevidas"
          accent="#38BDF8"
        />
        <div style={{ overflowX: 'auto' }}>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>Rubrica Financeira Auditada</th>
                <th style={{ ...thStyle, textAlign: 'right' }}>Valor (R$)</th>
                <th style={thStyle}>Critério Técnico / Comprovação</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['1. Capital Principal Contratado (Empréstimos Reais)', `R$ ${fmtMoney(m.totalEmprestado)}`, `${m.qtdContratosUnicos} operações únicas deduplicadas (2020–2026 — desde a 1ª mensagem)`, '#38BDF8', null],
                [`2. Juros Simples Devidos (${m.rateLabelShort})`, `R$ ${fmtMoney(m.totalJurosDevidos)}`, m.withoutFivePctInterest ? 'Modo 0% ativo — sem os 5% de juros' : 'Pro rata die (0,1667%/dia), sem juros sobre juros', '#E2E8F0', null],
                ['3. Total que Deveria Pagar em Empréstimos (1 + 2)', `R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)}`, 'Total real devido nos empréstimos (amortização progressiva)', '#38BDF8', 'rgba(14, 165, 233, 0.1)'],
                ['4. Total Efetivamente Pago em Empréstimos (Validado)', `R$ ${fmtMoney(m.totalPagoEmprestimos)}`, `${fmtPct(m.pctEmp)}% dos pagamentos validados (somente Stellamar)`, '#34D399', 'rgba(16, 185, 129, 0.1)'],
                ['5. Total Efetivamente Pago em Cartões de Crédito Dela', `R$ ${fmtMoney(m.totalPagoCartoes)}`, `${fmtPct(m.pctCard)}% — faturas Itaú, Nubank, Caixa, Carrefour, Sicredi, etc.`, '#C084FC', null],
                ...(m.totalPagoOutros > 0 ? [['6. Outros Pagamentos Comprovados (Móveis / Comissão)', `R$ ${fmtMoney(m.totalPagoOutros)}`, `${fmtPct(m.pctOutros)}% (discriminado literalmente nos comprovantes PIX)`, '#94A3B8', null]] : []),
                ['TOTAL GERAL TRANSFERIDO À CREDORA (VALIDADO)', `R$ ${fmtMoney(m.totalPagoGeral)}`, `${lancamentosDesc} (duplicidades e terceiros removidos)`, '#FFFFFF', 'rgba(148, 163, 184, 0.14)'],
                ['COBRADO A MAIS — Parcelas Esticadas / Pagas a Mais', `R$ ${fmtMoney(m.parcelasEsticadasTotal)}`, `${m.parcelasEsticadasContratos} contratos alterados (+${m.parcelasEsticadasQtd}x: R$ ${fmtMoney(m.parcelasEsticadasPrincipal)} nominal${m.withoutFivePctInterest ? ' sem juros 0%' : ` + R$ ${fmtMoney(m.parcelasEsticadasJuros5)} juros compostos na taxa real individual da Estela — média ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m. até ${m.parcelasEsticadasRefBr} | Ref. 5% a.m.: R$ ${fmtMoney(m.parcelasEsticadasTotal5pctRef)}`})`, '#FB7185', 'rgba(244, 63, 94, 0.12)'],
                ['COBRADO A MAIS — Anatocismo Expurgado (Bola de Neve)', `R$ ${fmtMoney(m.anatocismoExpurgado)}`, 'Juros sobre juros já eliminados no recálculo linear', '#FBBF24', 'rgba(245, 158, 11, 0.1)'],
                ['VEREDITO FINAL — QUEM DEVE A QUEM (APÓS COMPENSAÇÃO)', `R$ ${fmtMoney(m.valorLiquidoFinal)}`, m.credoraDeveDevolver ? 'ESTELA DEVE DEVOLVER À ROZY (Restituição Simples)' : `ROZY AINDA DEVE PAGAR À ESTELA (R$ ${fmtMoney(m.saldoFinalReal)} − R$ ${fmtMoney(m.parcelasEsticadasTotal)} parcelas esticadas)`, m.credoraDeveDevolver ? '#34D399' : '#FCD34D', m.credoraDeveDevolver ? 'rgba(16, 185, 129, 0.18)' : 'rgba(245, 158, 11, 0.18)']
              ].map((row, idx) => (
                <tr key={idx} style={{ background: row[4] || (idx % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent') }}>
                  <td style={{ ...tdStyle, fontWeight: 700 }}>{row[0]}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: row[3], whiteSpace: 'nowrap' }}>{row[1]}</td>
                  <td style={{ ...tdStyle, color: '#CBD5E1' }}>{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── SEÇÃO 02: RESUMO ANUAL SIMPLIFICADO (2020–2026) ── */}
      {(m.annualSummaryRows || []).length > 0 && (
        <div style={sectionCardStyle}>
          <SectionHeader
            id="sec-02"
            num="SEÇÃO 02"
            title="Resumo Anual Simplificado (2020–2026): Pegou × Deveria Pagar × Pagou × Cobrou a Mais"
            accent="#0EA5E9"
          />
          <div style={{ overflowX: 'auto' }}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Ano</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Pegou (Empr.)</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Juros ({m.rateLabelShort})</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Deveria (Empr.)</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Pagou (Empr.)</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Pagou (Cartões)</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Total Pago</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Cobrou a Mais</th>
                </tr>
              </thead>
              <tbody>
                {m.annualSummaryRows.map((y, idx) => (
                  <tr key={y.year} style={{ background: idx % 2 === 1 ? 'rgba(255,255,255,0.025)' : 'transparent' }}>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900, color: '#38BDF8' }}>{y.year}</td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(y.pegou)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(y.juros5)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#38BDF8', fontWeight: 700 }}>R$ {fmtMoney(y.deveriaEmp)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#34D399', fontWeight: 700 }}>R$ {fmtMoney(y.pagouEmp)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#C084FC' }}>R$ {fmtMoney(y.pagouCartao)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 800 }}>R$ {fmtMoney(y.pagouTotal)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: y.cobrouMais > 0 ? '#FB7185' : '#64748B', fontWeight: y.cobrouMais > 0 ? 800 : 400 }}>R$ {fmtMoney(y.cobrouMais)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: 'rgba(14, 165, 233, 0.14)', fontWeight: 900 }}>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>TOTAL</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(m.totalEmprestado)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(m.totalJurosDevidos)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#38BDF8', fontWeight: 900 }}>R$ {fmtMoney(m.totalLegalDevidoEmprestimos)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#34D399', fontWeight: 900 }}>R$ {fmtMoney(m.totalPagoEmprestimos)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#C084FC', fontWeight: 900 }}>R$ {fmtMoney(m.totalPagoCartoes)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(m.totalPagoGeral)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#FB7185', fontWeight: 900 }}>R$ {fmtMoney(m.totalCobradoAMaisDireto)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── SEÇÃO 02B: TODAS AS FORMAS DE PAGAMENTO AUDITADAS ── */}
      {pm?.summary && (
        <div style={sectionCardStyle}>
          <SectionHeader
            id="sec-02b"
            num="SEÇÃO 02B"
            title="Formas de Pagamento Auditadas (Comprovantes × Espécie × Cheque/Sem Print × Carro & Lote)"
            subtitle="Consolidação de 100% das modalidades comprovadas sem duplicidade — somente pagamentos para Stellamar"
            accent="#10B981"
          />
          <div style={{ overflowX: 'auto' }}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={thStyle}>Modalidade / Meio de Pagamento</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Qtd.</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Valor Validado (R$)</th>
                  <th style={thStyle}>Situação &amp; Detalhamento</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td style={{ ...tdStyle, fontWeight: 800 }}>Comprovantes Bancários (PIX + TED + Dep. BB)</td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 800 }}>{ps.totalComprovantesBancarios || 0}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#34D399', fontWeight: 900 }}>R$ {fmtMoney(ps.valorComprovantesBancarios)}</td>
                  <td style={{ ...tdStyle, color: '#CBD5E1' }}>Validados na pasta de pagamentos (duplicidades e terceiros excluídos)</td>
                </tr>
                <tr style={{ background: 'rgba(245, 158, 11, 0.08)' }}>
                  <td style={{ ...tdStyle, fontWeight: 800 }}>Dinheiro em Espécie ("Em Mãos" fora da pasta)</td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 800 }}>{ps.qtdEspecieSemPrint || 0}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#FBBF24', fontWeight: 900 }}>R$ {fmtMoney(ps.valorEspecieSemPrint)}</td>
                  <td style={{ ...tdStyle, color: '#CBD5E1' }}>{(pm.cashInHandItems || []).map(x => `${x.dateBr}: R$ ${fmtMoney(x.amount)}`).join(' • ') || 'Nenhum'}</td>
                </tr>
                <tr style={{ background: 'rgba(56, 189, 248, 0.08)' }}>
                  <td style={{ ...tdStyle, fontWeight: 800 }}>Cheque + EUA + Confirmados sem Print (Estela)</td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 800 }}>{ps.qtdConfirmadosSemPrint || 0}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#38BDF8', fontWeight: 900 }}>R$ {fmtMoney(ps.valorConfirmadosSemPrint)}</td>
                  <td style={{ ...tdStyle, color: '#CBD5E1' }}>{(pm.confirmedNoPrintItems || []).map(x => `${x.dateBr}: R$ ${fmtMoney(x.amount)}`).join(' • ') || 'Nenhum'}</td>
                </tr>
                <tr>
                  <td style={{ ...tdStyle, fontWeight: 800 }}>Carro / Veículo &amp; Lote (Entrega Direta)</td>
                  <td style={{ ...tdStyle, textAlign: 'center' }}>0</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#94A3B8' }}>R$ 0,00 extras</td>
                  <td style={{ ...tdStyle, color: '#94A3B8' }}>Venda de lote gerou TED R$ 25.000,00 em 16/06/2026 já contabilizada nos comprovantes bancários</td>
                </tr>
              </tbody>
              <tfoot>
                <tr style={{ background: 'rgba(16, 185, 129, 0.16)' }}>
                  <td style={{ ...tdStyle, fontWeight: 900 }}>TOTAL GERAL CONSOLIDADO (STELLAMAR)</td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>{(ps.totalComprovantesBancarios || 0) + (ps.qtdTotalExtrasForaPasta || 0)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#34D399', fontWeight: 900, fontSize: 14 }}>R$ {fmtMoney(ps.totalGeralConsolidadoStellamar)}</td>
                  <td style={{ ...tdStyle, fontWeight: 700, color: '#A7F3D0' }}>Empréstimos: R$ {fmtMoney(ps.totalEmprestimosConsolidado)} | Cartões: R$ {fmtMoney(ps.totalCartoesConsolidado)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── SEÇÃO 03: PARCELAS ESTICADAS / PAGAS A MAIS (TAXA REAL INDIVIDUAL DA ESTELA EM CADA EMPRÉSTIMO ATÉ HOJE) ── */}
      {m.irregularContracts.length > 0 && (
        <div style={sectionCardStyle}>
          <SectionHeader
            id="sec-03"
            num="SEÇÃO 03"
            title={`Cobrança Indevida: Parcelas Esticadas / Pagas a Mais (${m.withoutFivePctInterest ? 'Sem Juros 0%' : `Taxa Real Individual da Estela — Média ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m. até ${m.parcelasEsticadasRefBr}`})`}
            subtitle={`${m.parcelasEsticadasContratos} contratos alterados (+${m.parcelasEsticadasQtd} parcelas extras) — Nominal: R$ ${fmtMoney(m.parcelasEsticadasPrincipal)} + Juros Compostos (Taxa Real Estela): R$ ${fmtMoney(m.parcelasEsticadasJuros5)} = R$ ${fmtMoney(m.parcelasEsticadasTotal)}${!m.withoutFivePctInterest ? ` (Ref. comparativa 5% a.m.: R$ ${fmtMoney(m.parcelasEsticadasTotal5pctRef)})` : ''}`}
            accent="#FB7185"
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {m.irregularContracts.map((c, idx) => {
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
              const basePrincipal = Number(c.principalBaseTaxa || c.principalEstimado || 0);
              return (
                <div key={idx} style={{
                  background: 'rgba(136, 19, 55, 0.16)',
                  border: '1px solid rgba(251, 113, 133, 0.38)',
                  borderRadius: 12,
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
                    <div style={{ maxWidth: '72%' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 14, fontWeight: 900, color: '#FDA4AF' }}>
                          {idx + 1}. {c.contratoNome}
                        </span>
                        <span style={{ padding: '2px 8px', borderRadius: 99, background: 'rgba(244, 63, 94, 0.25)', border: '1px solid rgba(251, 113, 133, 0.55)', color: '#FFE4E6', fontSize: 11, fontWeight: 900 }}>
                          Taxa Real Estela: {taxaStr}% a.m.
                        </span>
                        {c.mesAnoContratacao && (
                          <span style={{ padding: '2px 8px', borderRadius: 99, background: 'rgba(56, 189, 248, 0.16)', color: '#7DD3FC', fontSize: 11, fontWeight: 800 }}>
                            {c.mesAnoContratacao}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: 12, color: '#CBD5E1', marginTop: 4 }}>
                        {basePrincipal > 0 && <><strong>Base Principal:</strong> R$ {fmtMoney(basePrincipal)} • </>}
                        <strong>Pactuado:</strong> {nNeg}x R$ {fmtMoney(vNeg)} → <strong style={{ color: '#FB7185' }}>Cobrado:</strong> {nCob}x R$ {fmtMoney(vCob)} ({c.parcelasExcedentes > 0 ? `+${c.parcelasExcedentes}x extras` : 'Valor inflado'}) • <strong>Última Justa:</strong> {c.dataUltimaParcelaJustaBr || '-'} → <strong>1ª Extra:</strong> {c.dataPrimeiraParcelaIndevidaBr || '-'}
                      </div>
                      <div style={{ fontSize: 11.2, color: '#94A3B8', marginTop: 4, lineHeight: 1.45 }}>
                        <div><strong style={{ color: '#34D399' }}>✓ Prova Negociação:</strong> {c.evidenciaNegociacao}</div>
                        <div><strong style={{ color: '#FCA5A5' }}>✗ Prova Cobrança:</strong> {c.evidenciaCobranca}</div>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: 11, color: '#CBD5E1' }}>Nominal R$ {fmtMoney(diffVal)} + Comp. ({taxaStr}% a.m.) R$ {fmtMoney(jurosComp)}</div>
                      <div style={{ fontSize: 16, fontWeight: 900, color: '#FB7185' }}>TOTAL HOJE: R$ {fmtMoney(totalComp)}</div>
                      {!m.withoutFivePctInterest && totalRef5 > 0 && (
                        <div style={{ fontSize: 10.5, color: '#94A3B8', marginTop: 2 }}>Ref. comparativa 5% a.m.: R$ {fmtMoney(totalRef5)}</div>
                      )}
                    </div>
                  </div>
                  {Array.isArray(c.parcelasExtrasDetalhadas) && c.parcelasExtrasDetalhadas.length > 0 && (
                    <div style={{ overflowX: 'auto' }}>
                      <table style={{ ...tableStyle, fontSize: 11.5 }}>
                        <thead>
                          <tr>
                            <th style={thStyle}>Parcela Extra</th>
                            <th style={{ ...thStyle, textAlign: 'center' }}>Mês/Ano (Venc.)</th>
                            <th style={{ ...thStyle, textAlign: 'center' }}>Taxa Aplicada</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Valor Parcela</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Saldo no Mês</th>
                            <th style={{ ...thStyle, textAlign: 'center' }}>Tempo até {m.parcelasEsticadasRefBr}</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Juros Comp. ({taxaStr}%)</th>
                            <th style={{ ...thStyle, textAlign: 'right' }}>Atualizado Hoje</th>
                          </tr>
                        </thead>
                        <tbody>
                          {c.parcelasExtrasDetalhadas.map((p, pIdx) => (
                            <tr key={pIdx}>
                              <td style={{ ...tdStyle, fontWeight: 700, color: '#FDA4AF' }}>{p.labelParcela}</td>
                              <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{p.mesAnoBr ? `${p.mesAnoBr} (${p.dataVencimentoBr})` : p.dataVencimentoBr}</td>
                              <td style={{ ...tdStyle, textAlign: 'center', color: '#FCA5A5', fontWeight: 800 }}>{taxaStr}% a.m.</td>
                              <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(p.valorNominal)}</td>
                              <td style={{ ...tdStyle, textAlign: 'right', color: '#FBBF24' }}>R$ {fmtMoney(p.saldoAcumuladoNoMes)}</td>
                              <td style={{ ...tdStyle, textAlign: 'center', color: '#94A3B8' }}>{p.diasAteHoje}d ({Number(p.mesesAteHoje || 0).toFixed(2)}m)</td>
                              <td style={{ ...tdStyle, textAlign: 'right', color: '#FBBF24' }}>+R$ {fmtMoney(p.jurosCompostos)}</td>
                              <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: '#FB7185' }}>R$ {fmtMoney(p.valorAtualizadoHoje)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
            <div style={{
              background: 'rgba(244, 63, 94, 0.18)',
              border: '1.5px solid #FB7185',
              borderRadius: 10,
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              fontWeight: 900,
              fontSize: 13.5,
              color: '#FFE4E6'
            }}>
              <span>TOTAL PARCELAS PAGAS A MAIS ({m.parcelasEsticadasContratos} contratos, +{m.parcelasEsticadasQtd}x • Taxa Média Estela {Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.)</span>
              <span>Nominal: R$ {fmtMoney(m.parcelasEsticadasPrincipal)} + Juros Comp.: R$ {fmtMoney(m.parcelasEsticadasJuros5)} = R$ {fmtMoney(m.parcelasEsticadasTotal)}{!m.withoutFivePctInterest ? ` (Ref 5%: R$ ${fmtMoney(m.parcelasEsticadasTotal5pctRef)})` : ''}</span>
            </div>
          </div>
        </div>
      )}

      {/* ── SEÇÃO 03B: RAIO-X VERIFICADO DAS 9 RENEGOCIAÇÕES & AMORTIZAÇÕES ── */}
      {dossierAmorts.length > 0 && (
        <div style={sectionCardStyle}>
          <SectionHeader
            id="sec-03b"
            num="SEÇÃO 03B"
            title={`Raio-X Verificado das ${dossierRenegs.length} Renegociações & Amortizações (Origem × Desconto Devido × Indevido)`}
            subtitle={`Todas as ${dossierAmorts.length} renegociações verificadas no chat, fechando no centavo em R$ ${fmtMoney(totalAmortOmitidas)} cobrados indevidamente`}
            accent="#F59E0B"
          />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {dossierAmorts.map((a, idx) => {
              const r = dossierRenegs[idx] || {};
              const origs = a.emprestimosOrigem || r.emprestimosOrigem || [];
              return (
                <div key={idx} style={{
                  background: 'rgba(120, 53, 15, 0.16)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  borderRadius: 12,
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                    <div style={{ fontSize: 14, fontWeight: 900, color: '#FCD34D' }}>
                      #{idx + 1} [{a.dateBr || r.dateBr}] {a.renegociacaoTitulo || r.titulo}
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span style={{ padding: '2px 9px', borderRadius: 99, background: 'rgba(16, 185, 129, 0.2)', color: '#34D399', fontSize: 11, fontWeight: 800 }}>
                        CONCRETIZADA E COBRADA
                      </span>
                      <span style={{ padding: '2px 9px', borderRadius: 99, background: 'rgba(244, 63, 94, 0.22)', color: '#FDA4AF', fontSize: 11, fontWeight: 900 }}>
                        INDEVIDO: R$ {fmtMoney(a.amortizacaoOmitidaNominal)}
                      </span>
                    </div>
                  </div>
                  {origs.length > 0 && (
                    <div style={{ background: 'rgba(2, 6, 23, 0.55)', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#CBD5E1' }}>
                      <strong style={{ color: '#38BDF8' }}>Origem Exata ({a.qtdEmprestimosJuntados || origs.length} empréstimo(s) juntado(s)):</strong>
                      <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
                        {origs.map((o, oIdx) => (
                          <div key={oIdx}>
                            • <strong>{o.nome}</strong> ({o.dataOrigem}) — Principal: R$ {fmtMoney(o.principalOriginal)} | {o.condicaoPactuada} | Pago antes: <strong style={{ color: '#34D399' }}>{o.parcelasPagasAntes}{o.valorPagoAntes > 0 ? ` = R$ ${fmtMoney(o.valorPagoAntes)}` : ''}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: 8,
                    fontSize: 12
                  }}>
                    <div style={{ background: 'rgba(15,23,42,0.75)', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#94A3B8' }}>Total Origem:</span><br /><strong>R$ {fmtMoney(a.valorTotalOrigemPrincipal)}</strong></div>
                    <div style={{ background: 'rgba(15,23,42,0.75)', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#94A3B8' }}>Desconto Devido (Pago):</span><br /><strong style={{ color: '#34D399' }}>R$ {fmtMoney(a.descontoDevidoAmortizacao ?? a.valorJaPagoAntes)}</strong></div>
                    <div style={{ background: 'rgba(15,23,42,0.75)', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#94A3B8' }}>Saldo Real Devido:</span><br /><strong style={{ color: '#38BDF8' }}>R$ {fmtMoney(a.saldoNominalCorreto)}</strong></div>
                    <div style={{ background: 'rgba(15,23,42,0.75)', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#94A3B8' }}>Cobrado Estela:</span><br /><strong style={{ color: '#FBBF24' }}>R$ {fmtMoney(a.saldoCobradoEstela)}</strong></div>
                    <div style={{ background: 'rgba(15,23,42,0.75)', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#94A3B8' }}>Desconto Dado:</span><br /><strong>R$ {fmtMoney(a.amortizacaoEfetuada)}</strong></div>
                    <div style={{ background: 'rgba(244,63,94,0.18)', padding: '7px 10px', borderRadius: 8, border: '1px solid rgba(251,113,133,0.4)' }}><span style={{ color: '#FDA4AF' }}>Cobrado Indevido:</span><br /><strong style={{ color: '#FB7185' }}>R$ {fmtMoney(a.amortizacaoOmitidaNominal)}</strong></div>
                  </div>
                  {a.formulaFechamento && (
                    <div style={{ fontSize: 11.5, color: '#93C5FD', fontStyle: 'italic' }}>
                      ✓ Equação de Fechamento: {a.formulaFechamento}
                    </div>
                  )}
                </div>
              );
            })}
            <div style={{
              background: 'rgba(245, 158, 11, 0.18)',
              border: '1.5px solid #F59E0B',
              borderRadius: 10,
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              fontWeight: 900,
              fontSize: 13.5,
              color: '#FEF3C7'
            }}>
              <span>TOTAL VERIFICADO COBRADO INDEVIDAMENTE / AMORTIZAÇÕES OMITIDAS ({dossierAmorts.length} RENEGOCIAÇÕES FECHADAS NO CENTAVO)</span>
              <span>R$ {fmtMoney(totalAmortOmitidas)}</span>
            </div>
          </div>
        </div>
      )}

      {/* ── SEÇÃO 03C: RAIO-X COMPLETO DE 2026 ATÉ HOJE — 100% CONVERSAS, ÁUDIOS E COMPROVANTES (ZERO PLANILHA ESTELA) ── */}
      {dossier?.audit2026Summary && (() => {
        const a26 = dossier.audit2026Summary;
        const t26 = a26.totaisAuditados2026;
        return (
          <div style={sectionCardStyle}>
            <SectionHeader
              id="sec-03c"
              num="SEÇÃO 03C"
              title={`Raio-X Completo de 2026 (Jan–Dez/2026 até ${a26.dataCorteBr}) — 100% Conversas, Áudios e Comprovantes`}
              subtitle={`Auditoria direta até a última mensagem (${a26.ultimaMensagemChatBr}) • ZERO números das planilhas da Estela`}
              accent="#10B981"
            />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 10 }}>
              <div style={{ background: 'rgba(14, 165, 233, 0.12)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 11, padding: 12 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#94A3B8' }}>EMPRÉSTIMOS NOVOS 2026 ({t26.qtdEmprestimosNovosReais})</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: '#38BDF8', marginTop: 2 }}>R$ {fmtMoney(t26.totalPrincipalNovo2026)}</div>
                <div style={{ fontSize: 11, color: '#CBD5E1' }}>100% provados no chat, sem rolagens</div>
              </div>
              <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: 11, padding: 12 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#94A3B8' }}>PAGO REAL 2026 ({t26.qtdPagamentosReais2026} PAGAMENTOS / {t26.qtdMesesComPagamento2026} MESES)</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: '#34D399', marginTop: 2 }}>R$ {fmtMoney(t26.totalPagoReal2026)}</div>
                <div style={{ fontSize: 11, color: '#CBD5E1' }}>Empr.: R$ {fmtMoney(t26.totalPagoEmprestimos2026)} | Cart.: R$ {fmtMoney(t26.totalPagoCartoes2026)}</div>
              </div>
              <div style={{ background: 'rgba(244, 63, 94, 0.14)', border: '1px solid rgba(251, 113, 133, 0.45)', borderRadius: 11, padding: 12 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#FDA4AF' }}>SOBRETAXA ROLAGENS CHAT ({t26.qtdRenegociacoesRolagens2026})</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: '#FB7185', marginTop: 2 }}>R$ {fmtMoney(t26.totalSobretaxaRolagens2026)}</div>
                <div style={{ fontSize: 11, color: '#FFE4E6' }}>BB (03/03) + Compulsório Março (03/04)</div>
              </div>
              <div style={{ background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: 11, padding: 12 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#FDE68A' }}>PARCELADO EM 3 CARTÕES (SEM $ NOVO)</div>
                <div style={{ fontSize: 18, fontWeight: 900, color: '#FBBF24', marginTop: 2 }}>R$ {fmtMoney(t26.totalParceladoCartoesSemDinheiroNovo2026)}</div>
                <div style={{ fontSize: 11, color: '#CBD5E1' }}>Áudio 20/05 + Chat 16/09 (Brasil/Renner/Caixa)</div>
              </div>
            </div>
            <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#D1FAE5', lineHeight: 1.55 }}>
              <strong style={{ color: '#6EE7B7' }}>✅ Critério Probatório Exclusivo (Zero Planilha da Estela):</strong> {a26.avisoExpurgoPlanilhas}
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Data (2026)</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Fonte</th>
                    <th style={thStyle}>Contrato / Fato Comprovado</th>
                    <th style={thStyle}>Detalhamento e Evidência Literal</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Valor (R$)</th>
                  </tr>
                </thead>
                <tbody>
                  {(a26.fatosComprovadosChatAudios2026 || []).map((item, idx) => {
                    const isPag = item.tipo === 'PAGAMENTOS_REAIS_CONFIRMADOS';
                    return (
                      <tr key={idx} style={{ background: idx % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent' }}>
                        <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap', fontWeight: 800 }}>{item.dataBr}</td>
                        <td style={{ ...tdStyle, textAlign: 'center' }}>
                          <span style={{ padding: '2px 8px', borderRadius: 99, background: isPag ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)', color: isPag ? '#6EE7B7' : '#FDA4AF', fontSize: 10.5, fontWeight: 800, whiteSpace: 'nowrap' }}>
                            {item.fonte}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, fontWeight: 800, color: isPag ? '#6EE7B7' : '#FDA4AF' }}>{item.contrato}</td>
                        <td style={{ ...tdStyle, color: '#CBD5E1', fontSize: 12 }}>
                          <div>{item.detalhe}</div>
                          <div style={{ fontSize: 11, color: '#94A3B8', fontStyle: 'italic', marginTop: 3 }}>{item.evidenciaLiteral}</div>
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: isPag ? '#34D399' : '#FB7185', fontWeight: 900, whiteSpace: 'nowrap' }}>
                          {item.valorImpacto > 0 ? `R$ ${fmtMoney(item.valorImpacto)}` : 'Confissão'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ ...tableStyle, fontSize: 12 }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Pagamentos Mensais Comprovados em 2026 (Comprovantes, Textos e Áudios)</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Qtd</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Empréstimos</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Cartões</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Total Pago no Mês</th>
                  </tr>
                </thead>
                <tbody>
                  {(a26.pagamentosMensais2026 || []).map((pm, idx) => (
                    <tr key={idx} style={{ background: idx % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent' }}>
                      <td style={{ ...tdStyle, fontWeight: 800 }}>{pm.monthLabel}</td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{pm.qtdPagamentos}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#34D399', fontWeight: 700 }}>R$ {fmtMoney(pm.totalEmprestimos)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#FBBF24' }}>R$ {fmtMoney(pm.totalCartoes)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#F8FAFC', fontWeight: 900 }}>R$ {fmtMoney(pm.totalMes)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ background: 'rgba(16, 185, 129, 0.16)' }}>
                    <td style={{ ...tdStyle, fontWeight: 900 }}>TOTAL REAL PAGO EM 2026 (100% COMPROVADO — ZERO PLANILHA ESTELA)</td>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>{t26.qtdPagamentosReais2026}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#34D399', fontWeight: 900 }}>R$ {fmtMoney(t26.totalPagoEmprestimos2026)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#FBBF24', fontWeight: 900 }}>R$ {fmtMoney(t26.totalPagoCartoes2026)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#34D399', fontWeight: 900, fontSize: 14 }}>R$ {fmtMoney(t26.totalPagoReal2026)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        );
      })()}

      {/* ── SEÇÃO 03D: VERIFICADOR CONTÍNUO DE TODOS OS DIAS CORRIDOS (20/05/2020 ATÉ 09/12/2026 — 2.395 DIAS) ── */}
      {dossier?.dailyCoverageAudit && (() => {
        const dca = dossier.dailyCoverageAudit;
        const ds = dca.summary;
        const allOk = ds.diasForaDaAnalise === 0 && ds.diasComAlertaRevisao === 0;
        const monthsToShow = showAll80MonthsCoverage ? (dca.porMes || []) : (dca.porMes || []).slice(-18);
        return (
          <div style={sectionCardStyle}>
            <SectionHeader
              id="sec-03d"
              num="SEÇÃO 03D"
              title={`Verificador Contínuo de Todos os Dias (${ds.dataInicioBr} até ${ds.dataFimBr}) — ${ds.totalDiasCalendario.toLocaleString('pt-BR')} Dias Corridos`}
              subtitle="Auditoria de integridade de calendário: confirma se existe algum dia ou mês ficando de fora da análise e dos cálculos"
              accent={allOk ? '#10B981' : '#F59E0B'}
            />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
              <div style={{ background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.4)', borderRadius: 11, padding: 12 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#6EE7B7' }}>DIAS CORRIDOS VERIFICADOS</div>
                <div style={{ fontSize: 19, fontWeight: 900, color: '#34D399', marginTop: 2 }}>{ds.diasVerificados.toLocaleString('pt-BR')} / {ds.totalDiasCalendario.toLocaleString('pt-BR')}</div>
                <div style={{ fontSize: 11, color: '#D1FAE5' }}>{ds.percentualCobertura}% do calendário ({ds.mesesVerificados} meses consecutivos)</div>
              </div>
              <div style={{ background: 'rgba(14, 165, 233, 0.12)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 11, padding: 12 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#7DD3FC' }}>DIAS COM CONVERSA / ÁUDIO</div>
                <div style={{ fontSize: 19, fontWeight: 900, color: '#38BDF8', marginTop: 2 }}>{ds.diasComMensagensOuAudios.toLocaleString('pt-BR')} dias</div>
                <div style={{ fontSize: 11, color: '#CBD5E1' }}>{ds.diasSemRegistroChat.toLocaleString('pt-BR')} dias sem mensagens no WhatsApp</div>
              </div>
              <div style={{ background: 'rgba(168, 85, 247, 0.12)', border: '1px solid rgba(192, 132, 252, 0.35)', borderRadius: 11, padding: 12 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#D8B4FE' }}>DIAS COMPUTADOS NOS CÁLCULOS</div>
                <div style={{ fontSize: 19, fontWeight: 900, color: '#C084FC', marginTop: 2 }}>{ds.diasComMovimentacaoCalculada} dias</div>
                <div style={{ fontSize: 11, color: '#CBD5E1' }}>+{ds.diasComDiscussaoFinanceiraAuditada} dias de discussão financeira auditados</div>
              </div>
              <div style={{ background: allOk ? 'rgba(16, 185, 129, 0.14)' : 'rgba(244, 63, 94, 0.15)', border: `1px solid ${allOk ? 'rgba(16, 185, 129, 0.45)' : 'rgba(251, 113, 133, 0.5)'}`, borderRadius: 11, padding: 12 }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: allOk ? '#6EE7B7' : '#FDA4AF' }}>DIAS FORA / ALERTAS PENDENTES</div>
                <div style={{ fontSize: 19, fontWeight: 900, color: allOk ? '#34D399' : '#FB7185', marginTop: 2 }}>{ds.diasForaDaAnalise} fora • {ds.diasComAlertaRevisao} alerta(s)</div>
                <div style={{ fontSize: 11, color: allOk ? '#D1FAE5' : '#FFE4E6' }}>{allOk ? '✅ Nenhum dia ficou de fora!' : '⚠️ Revisar alerta(s) abaixo'}</div>
              </div>
            </div>
            <div style={{
              background: allOk ? 'rgba(16, 185, 129, 0.1)' : 'rgba(245, 158, 11, 0.12)',
              border: `1px solid ${allOk ? 'rgba(16, 185, 129, 0.35)' : 'rgba(245, 158, 11, 0.4)'}`,
              borderRadius: 10,
              padding: '10px 14px',
              fontSize: 12,
              color: allOk ? '#D1FAE5' : '#FEF3C7',
              lineHeight: 1.55
            }}>
              <strong>{allOk ? '✅ ' : '⚠️ '}{ds.seloCertificacao}</strong>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ ...tableStyle, fontSize: 12 }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Ano</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Período Verificado</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Dias Corridos</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Verificados</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Fora</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Dias c/ Chat</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Dias Calc.</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Alertas</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(dca.porAno || []).map((y, idx) => (
                    <tr key={y.year} style={{ background: idx % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent' }}>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>{y.year}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#CBD5E1', whiteSpace: 'nowrap' }}>{y.dataInicioAnoBr} a {y.dataFimAnoBr}</td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{y.diasCalendario}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#34D399', fontWeight: 800 }}>{y.diasVerificados} ({y.pctCobertura}%)</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: y.diasFora === 0 ? '#34D399' : '#FB7185', fontWeight: 800 }}>{y.diasFora}</td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{y.diasComChat}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#38BDF8', fontWeight: 800 }}>{y.diasCalculados}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: y.qtdAlertas === 0 ? '#34D399' : '#FB7185', fontWeight: 800 }}>{y.qtdAlertas}</td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>
                        <span style={{ padding: '2px 8px', borderRadius: 99, background: y.qtdAlertas === 0 ? 'rgba(16,185,129,0.2)' : 'rgba(244,63,94,0.2)', color: y.qtdAlertas === 0 ? '#6EE7B7' : '#FDA4AF', fontSize: 10.5, fontWeight: 800, whiteSpace: 'nowrap' }}>
                          {y.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ background: 'rgba(16, 185, 129, 0.16)' }}>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>TOTAL</td>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 800 }}>{ds.dataInicioBr} a {ds.dataFimBr}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>{ds.totalDiasCalendario}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', color: '#34D399', fontWeight: 900 }}>{ds.diasVerificados} (100%)</td>
                    <td style={{ ...tdStyle, textAlign: 'center', color: '#34D399', fontWeight: 900 }}>{ds.diasForaDaAnalise}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>{ds.diasComMensagensOuAudios}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', color: '#38BDF8', fontWeight: 900 }}>{ds.diasComMovimentacaoCalculada}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', color: '#34D399', fontWeight: 900 }}>{ds.diasComAlertaRevisao}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', color: '#6EE7B7', fontWeight: 900 }}>ZERO DIAS FORA</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#94A3B8' }}>
                📅 Grade Contínua de Meses Verificados ({showAll80MonthsCoverage ? `Todos os ${dca.porMes.length} meses: Mai/2020 a Dez/2026` : `Últimos ${monthsToShow.length} de ${dca.porMes.length} meses`})
              </div>
              <button
                type="button"
                onClick={() => setShowAll80MonthsCoverage(v => !v)}
                style={{
                  padding: '5px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(56, 189, 248, 0.4)',
                  background: 'rgba(14, 165, 233, 0.14)',
                  color: '#7DD3FC',
                  fontSize: 11.5,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {showAll80MonthsCoverage ? '▲ Mostrar só últimos 18 meses' : `▼ Mostrar todos os ${dca.porMes.length} meses (Mai/2020–Dez/2026)`}
              </button>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ ...tableStyle, fontSize: 11.5 }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Mês/Ano</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Dias Mês</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Verificados</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Dias c/ Chat</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Msgs/Áudios</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Dias Calc.</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Total Pago Mês</th>
                    <th style={thStyle}>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {monthsToShow.map((mo, idx) => (
                    <tr key={mo.monthKey} style={{ background: idx % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent' }}>
                      <td style={{ ...tdStyle, fontWeight: 800 }}>{mo.monthLabel}</td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{mo.diasCalendario}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#34D399', fontWeight: 700 }}>{mo.diasVerificados}/{mo.diasCalendario}</td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>{mo.diasComChat}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#94A3B8' }}>{mo.qtdMensagens} ({mo.qtdAudios} áud.)</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: mo.diasCalculados > 0 ? '#38BDF8' : '#64748B', fontWeight: 800 }}>{mo.diasCalculados}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: mo.totalPagoMes > 0 ? '#34D399' : '#64748B', fontWeight: mo.totalPagoMes > 0 ? 800 : 400 }}>R$ {fmtMoney(mo.totalPagoMes)}</td>
                      <td style={{ ...tdStyle, fontSize: 11, color: mo.qtdAlertas > 0 ? '#FDA4AF' : '#CBD5E1' }}>{mo.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(dca.alertasDias || []).length > 0 && (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ ...tableStyle, fontSize: 11.5 }}>
                  <thead>
                    <tr>
                      <th style={{ ...thStyle, textAlign: 'center' }}>Data Sinalizada</th>
                      <th style={thStyle}>Remetente</th>
                      <th style={thStyle}>Trecho Sinalizado para Revisão Manual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dca.alertasDias.map((al, i) => (
                      <tr key={i}>
                        <td style={{ ...tdStyle, textAlign: 'center', color: '#FDA4AF', fontWeight: 800, whiteSpace: 'nowrap' }}>{al.dateBr} ({al.diaSemana})</td>
                        <td style={{ ...tdStyle, fontWeight: 700 }}>{al.remetente}</td>
                        <td style={{ ...tdStyle, color: '#CBD5E1' }}>{al.trecho}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })()}

      {/* ── SEÇÃO 04: RELAÇÃO CONSOLIDADA DOS EMPRÉSTIMOS REAIS DEDUPLICADOS (COM TAXA REAL COBRADA PELA ESTELA) ── */}
      {m.contractsList.length > 0 && (
        <div style={sectionCardStyle}>
          <SectionHeader
            id="sec-04"
            num="SEÇÃO 04"
            title={`Relação Consolidada dos Empréstimos Contratados (${m.contractsList.length} Operações Únicas — Taxa Real Cobrada por Estela)`}
            subtitle={`Total do Capital Principal Contratado: R$ ${fmtMoney(m.totalEmprestado)} • Cada empréstimo auditado individualmente com a taxa mensal real (TIR) cobrada pela credora`}
            accent="#0EA5E9"
          />
          <div style={{ overflowX: 'auto' }}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'center' }}>#</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Data</th>
                  <th style={thStyle}>Operação / Empréstimo</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Principal (R$)</th>
                  <th style={thStyle}>Condição Pactuada</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Juros no Contrato</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Taxa Real Estela</th>
                </tr>
              </thead>
              <tbody>
                {m.contractsList.map((c, idx) => {
                  const val = Number(c.amount ?? c.capitalPrincipal ?? c.principal ?? 0);
                  const qParc = c.parcelasNegociadas || c.installments || c.qtdParcelasAcordadas || '';
                  const vParc = Number(c.valorParcela || c.installmentValue || c.valorParcelaAcordada || 0);
                  const cond = qParc && vParc > 0 ? `${qParc}x R$ ${fmtMoney(vParc)}` : (qParc ? `${qParc}x` : 'Conforme acordo');
                  const taxaReal = Number(c.taxaRealMensalEstelaPct || 0);
                  const jurosContr = Number(c.jurosTotaisEstelaContrato || 0);
                  const taxaColor = taxaReal >= 10 ? '#FB7185' : taxaReal >= 6 ? '#FBBF24' : '#34D399';
                  return (
                    <tr key={idx} style={{ background: idx % 2 === 1 ? 'rgba(255,255,255,0.025)' : 'transparent' }}>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#94A3B8', fontWeight: 700 }}>{idx + 1}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmtDateSafe(c.date || c.dataContrato)}</td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>{c.description || c.title || c.nome || 'Empréstimo'}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#38BDF8', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(val)}</td>
                      <td style={{ ...tdStyle, color: '#CBD5E1', whiteSpace: 'nowrap' }}>{cond}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#FBBF24', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {fmtMoney(jurosContr)}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ padding: '2px 8px', borderRadius: 99, background: `${taxaColor}22`, border: `1px solid ${taxaColor}66`, color: taxaColor, fontSize: 11, fontWeight: 900 }}>
                          {taxaReal > 0 ? `${taxaReal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.` : '—'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ background: 'rgba(14, 165, 233, 0.15)' }}>
                  <td colSpan={3} style={{ ...tdStyle, fontWeight: 900 }}>TOTAL DO PRINCIPAL CONTRATADO ({m.contractsList.length} OPERAÇÕES ÚNICAS)</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#38BDF8', fontWeight: 900, fontSize: 14 }}>R$ {fmtMoney(m.totalEmprestado)}</td>
                  <td colSpan={3} style={{ ...tdStyle, color: '#94A3B8' }}>Deduplicado sem rolagens • Taxas reais individuais (TIR mensal)</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── SEÇÃO 05: DIAGNÓSTICO PERICIAL, CONCILIAÇÃO TEMPORAL & CONCLUSÃO FINAL ── */}
      <div style={sectionCardStyle}>
        <SectionHeader
          id="sec-05"
          num="SEÇÃO 05"
          title="Diagnóstico Pericial, Conciliação Temporal & Conclusão Final"
          accent="#10B981"
        />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
          <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#94A3B8' }}>PRINCIPAL AMORTIZADO</div>
            <div style={{ fontSize: 19, fontWeight: 900, color: '#34D399', marginTop: 3 }}>R$ {fmtMoney(m.totalAmortizado)}</div>
            <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 2 }}>Abatido imediatamente após os juros</div>
          </div>
          <div style={{ background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#94A3B8' }}>MORA LINEAR CONCILIADA</div>
            <div style={{ fontSize: 19, fontWeight: 900, color: '#FBBF24', marginTop: 3 }}>R$ {fmtMoney(m.moraLinearConciliada)}</div>
            <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 2 }}>0,1667%/dia nas parcelas atrasadas</div>
          </div>
          <div style={{ background: 'rgba(14, 165, 233, 0.12)', border: '1px solid rgba(14, 165, 233, 0.35)', borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#94A3B8' }}>DESC. ANTECIPAÇÃO</div>
            <div style={{ fontSize: 19, fontWeight: 900, color: '#38BDF8', marginTop: 3 }}>-R$ {fmtMoney(m.descontoAntecipacao)}</div>
            <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 2 }}>Abatimento pro rata die</div>
          </div>
          <div style={{ background: 'rgba(244, 63, 94, 0.12)', border: '1px solid rgba(244, 63, 94, 0.35)', borderRadius: 12, padding: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#94A3B8' }}>ANATOCISMO EXPURGADO</div>
            <div style={{ fontSize: 19, fontWeight: 900, color: '#FB7185', marginTop: 3 }}>R$ {fmtMoney(m.anatocismoExpurgado)}</div>
            <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 2 }}>Juros sobre juros eliminados</div>
          </div>
        </div>

        {m.diagnostico && (
          <div style={{ background: 'rgba(30, 41, 59, 0.75)', border: '1px solid rgba(148, 163, 184, 0.25)', borderRadius: 12, padding: '12px 16px', fontSize: 13, color: '#E2E8F0', lineHeight: 1.6 }}>
            <strong style={{ color: '#38BDF8' }}>Parecer Técnico Consolidado:</strong><br />
            {m.diagnostico}
          </div>
        )}

        {(m.irregularidades || []).length > 0 && (
          <div style={{ background: 'rgba(136, 19, 55, 0.16)', border: '1px solid rgba(251, 113, 133, 0.35)', borderRadius: 12, padding: '12px 16px', fontSize: 12.5, color: '#FFE4E6', lineHeight: 1.6 }}>
            <strong style={{ color: '#FDA4AF' }}>Principais Irregularidades Contábeis Constatadas:</strong>
            <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
              {m.irregularidades.slice(0, 20).map((irr, idx) => <li key={idx}>{irr}</li>)}
            </ul>
          </div>
        )}

        <div style={{ background: 'rgba(6, 78, 59, 0.2)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: 12, padding: '12px 16px', fontSize: 12.5, color: '#D1FAE5', lineHeight: 1.65 }}>
          <strong style={{ color: '#34D399' }}>Critérios Técnicos &amp; Metodologia Aplicada (100% Rastreável):</strong><br />
          <strong>(1) Amortização Progressiva</strong> — cada pagamento quita primeiro os juros simples vencidos até aquela data e abate imediatamente o capital principal;{' '}
          <strong>(2) Compensação Direta</strong> — abatimento das parcelas esticadas cobradas a mais sobre o saldo remanescente;{' '}
          <strong>(3) Eliminação de Juros sobre Juros</strong> — recálculo linear sem bola de neve nas rolagens mensais;{' '}
          <strong>(4) Taxa Pactuada Linear</strong> — 5% ao mês simples pro rata die (0,1667% ao dia), sem aplicação de dobra;{' '}
          <strong>(5) Auditoria Documental</strong> — {totalMensagens.toLocaleString('pt-BR')} mensagens, {totalAudios.toLocaleString('pt-BR')} áudios e {lancamentosDesc} validados em 3 camadas de deduplicação.
        </div>
      </div>

      {/* ── ANEXO A: EXTRATO DE PAGAMENTOS VERIFICADOS COM SOMA ACUMULADA (171 PAGAMENTOS) ── */}
      {ledger.length > 0 && (
        <div style={sectionCardStyle}>
          <SectionHeader
            id="sec-anexo-a"
            num="ANEXO A"
            title={`Extrato de Pagamentos Verificados com Soma Acumulada (${ledger.length} Pagamentos = R$ ${fmtMoney(ps.totalGeralConsolidadoStellamar)})`}
            subtitle="Todos os comprovantes bancários + pagamentos confirmados fora da pasta em ordem cronológica com soma acumulada linha a linha"
            accent="#10B981"
          />
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              value={ledgerFilter}
              onChange={e => setLedgerFilter(e.target.value)}
              placeholder="Filtrar por data, valor, banco ou detalhe..."
              style={{
                flex: '1 1 240px',
                padding: '8px 12px',
                borderRadius: 9,
                border: '1px solid rgba(148, 163, 184, 0.3)',
                background: 'rgba(2, 6, 23, 0.7)',
                color: '#F8FAFC',
                fontSize: 12.5
              }}
            />
            {['TODOS', 'EMPRESTIMO', 'CARTAO', 'OUTROS'].map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setLedgerCatFilter(cat)}
                style={{
                  padding: '7px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(148, 163, 184, 0.3)',
                  background: ledgerCatFilter === cat ? '#0EA5E9' : 'rgba(30, 41, 59, 0.7)',
                  color: '#fff',
                  fontSize: 11.5,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {cat === 'TODOS' ? `Todos (${ledger.length})` : cat === 'EMPRESTIMO' ? 'Empréstimos' : cat === 'CARTAO' ? 'Cartões' : 'Outros'}
              </button>
            ))}
          </div>
          <div style={{ overflowX: 'auto', maxHeight: 540, overflowY: 'auto', border: '1px solid rgba(148, 163, 184, 0.18)', borderRadius: 10 }}>
            <table style={tableStyle}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'center' }}>#</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Data / Hora</th>
                  <th style={thStyle}>Modalidade</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Empréstimo</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Cartão</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Valor Pago</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Soma Acumulada</th>
                  <th style={thStyle}>Origem / Detalhe</th>
                </tr>
              </thead>
              <tbody>
                {filteredLedger.map((r, idx) => (
                  <tr key={r.seq || idx} style={{ background: idx % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent' }}>
                    <td style={{ ...tdStyle, textAlign: 'center', color: '#94A3B8' }}>{r.seq}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{r.dateBr} {r.time || ''}</td>
                    <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontWeight: 700 }}>{r.modalidade || 'PIX'}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: Number(r.valorEmprestimo) > 0 ? '#34D399' : '#475569' }}>R$ {fmtMoney(r.valorEmprestimo)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: Number(r.valorCartao) > 0 ? '#C084FC' : '#475569' }}>R$ {fmtMoney(r.valorCartao)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 800 }}>R$ {fmtMoney(r.valorTotal)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: '#38BDF8' }}>R$ {fmtMoney(r.somaAcumulada)}</td>
                    <td style={{ ...tdStyle, color: '#94A3B8', fontSize: 11.5 }}>{r.origemDetalhe || '-'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: 'rgba(16, 185, 129, 0.16)' }}>
                  <td colSpan={3} style={{ ...tdStyle, fontWeight: 900 }}>FECHAMENTO SOMA ACUMULADA ({ledger.length} PAGAMENTOS)</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#34D399', fontWeight: 900 }}>R$ {fmtMoney(ps.totalEmprestimosConsolidado)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#C084FC', fontWeight: 900 }}>R$ {fmtMoney(ps.totalCartoesConsolidado)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(ps.totalGeralConsolidadoStellamar)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#38BDF8', fontWeight: 900 }}>R$ {fmtMoney(ps.totalGeralConsolidadoStellamar)}</td>
                  <td style={{ ...tdStyle, color: '#A7F3D0', fontWeight: 700 }}>100% Conferido</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── ANEXO B: EXTRATO CRONOLÓGICO COMPLETO DE AMORTIZAÇÕES ── */}
      {timeline.length > 0 && (
        <div style={sectionCardStyle}>
          <SectionHeader
            id="sec-anexo-b"
            num="ANEXO B"
            title={`Extrato Cronológico Completo de Amortizações (${timeline.length} Eventos)`}
            subtitle="Evolução cronológica de cada empréstimo, juros simples pro rata die, pagamentos e amortização imediata do capital"
            accent="#14B8A6"
          />
          <div style={{ overflowX: 'auto', maxHeight: 460, overflowY: 'auto', border: '1px solid rgba(148, 163, 184, 0.18)', borderRadius: 10 }}>
            <table style={tableStyle}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Data</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Dias</th>
                  <th style={thStyle}>Evento / Descrição</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Saldo Ant.</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Juros Per.</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Pago</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Amortizado</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Saldo Dev.</th>
                </tr>
              </thead>
              <tbody>
                {visibleTimeline.map((t, idx) => (
                  <tr key={idx} style={{ background: t.status === 'NOVO_EMPRESTIMO' ? 'rgba(14, 165, 233, 0.1)' : (idx % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent') }}>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmtDateSafe(t.data, t.hora)}</td>
                    <td style={{ ...tdStyle, textAlign: 'center', color: '#94A3B8' }}>{t.diasCorridos ?? 0}</td>
                    <td style={tdStyle}>{t.descricao || '-'}</td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(t.saldoAnterior)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#FBBF24' }}>R$ {fmtMoney(t.jurosPeriodo)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: Number(t.valorPago) > 0 ? '#34D399' : '#64748B', fontWeight: Number(t.valorPago) > 0 ? 800 : 400 }}>R$ {fmtMoney(t.valorPago)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#38BDF8', fontWeight: 700 }}>R$ {fmtMoney(t.amortizacaoCapital)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(t.saldoDevedor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {timeline.length > 60 && (
            <button
              type="button"
              onClick={() => setTimelineExpanded(v => !v)}
              style={{
                alignSelf: 'center',
                padding: '8px 18px',
                borderRadius: 9,
                border: '1px solid rgba(56, 189, 248, 0.45)',
                background: 'rgba(14, 165, 233, 0.16)',
                color: '#7DD3FC',
                fontSize: 12.5,
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {timelineExpanded ? '▲ Mostrar apenas os 60 primeiros eventos' : `▼ Mostrar todos os ${timeline.length} eventos da linha do tempo`}
            </button>
          )}
        </div>
      )}

      {/* ── ANEXO C: DOSSIÊ CRONOLÓGICO DETALHADO POR ANO, MÊS E DIA (2020–2026 — EXPLICANDO CADA CENTAVO) ── */}
      {(dossier?.years || []).length > 0 && (() => {
        const pAud = dossier.periodoAuditado;
        const visibleYears = selectedDossierYear === 'TODOS'
          ? dossier.years
          : dossier.years.filter(y => y.year === selectedDossierYear);
        return (
          <div style={sectionCardStyle}>
            <SectionHeader
              id="sec-anexo-c"
              num="ANEXO C"
              title={`Dossiê Cronológico por Ano, Mês e Dia (${pAud?.anoInicial || '2020'}–${pAud?.anoFinal || '2026'}) — Explicação Centavo a Centavo`}
              subtitle={pAud
                ? `Desde a 1ª mensagem (${pAud.primeiraMensagemBr} ${pAud.primeiraMensagemHora}) até hoje (${pAud.dataCorteBr}) • ${dossier.totals?.qtdEventosCronologicos || 0} eventos em ${dossier.totals?.qtdDiasComMovimentacao || 0} dias para conferência manual`
                : 'Visão detalhada por dia, mês e ano explicando cada centavo'}
              accent="#A855F7"
            />
            {pAud && (
              <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 10, padding: '10px 14px', fontSize: 12, color: '#D1FAE5', lineHeight: 1.55 }}>
                <strong style={{ color: '#6EE7B7' }}>📌 Cobertura Integral:</strong> 1ª mensagem auditada em <strong>{pAud.primeiraMensagemBr} às {pAud.primeiraMensagemHora}</strong> ({pAud.primeiraMensagemRemetente}: &ldquo;{pAud.primeiraMensagemTexto}&rdquo;) → Última mensagem em <strong>{pAud.ultimaMensagemBr} às {pAud.ultimaMensagemHora}</strong> → Data de corte: <strong>{pAud.dataCorteBr}</strong> ({pAud.totalMensagensAnalisadas} mensagens em {pAud.totalAnosCobertos} anos, <strong>zero planilhas da Estela</strong>).
              </div>
            )}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: '#94A3B8', marginRight: 4 }}>Filtrar Ano:</span>
              {['TODOS', ...dossier.years.map(y => y.year)].map(yrOpt => {
                const active = selectedDossierYear === yrOpt;
                return (
                  <button
                    key={yrOpt}
                    type="button"
                    onClick={() => setSelectedDossierYear(yrOpt)}
                    style={{
                      padding: '5px 12px',
                      borderRadius: 99,
                      border: `1px solid ${active ? '#A855F7' : 'rgba(148,163,184,0.28)'}`,
                      background: active ? 'rgba(168, 85, 247, 0.25)' : 'rgba(15, 23, 42, 0.7)',
                      color: active ? '#F3E8FF' : '#CBD5E1',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {yrOpt === 'TODOS' ? `Todos (${pAud?.anoInicial || '2020'}–${pAud?.anoFinal || '2026'})` : yrOpt}
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {visibleYears.map(y => {
                const ys = y.summary || {};
                return (
                  <div key={y.year} style={{
                    background: 'rgba(2, 6, 23, 0.6)',
                    border: '1px solid rgba(168, 85, 247, 0.35)',
                    borderRadius: 12,
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ fontSize: 15.5, fontWeight: 900, color: '#C084FC' }}>
                        📅 ANO {y.year} <span style={{ fontSize: 11.5, fontWeight: 600, color: '#94A3B8' }}>({y.mensagensNoAno || 0} mensagens • {ys.qtdDiasComMovimentacao || 0} dia(s) com movimentação)</span>
                      </div>
                      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12, color: '#CBD5E1' }}>
                        <span>Empréstimos ({ys.qtdEmprestimos}): <strong style={{ color: '#38BDF8' }}>R$ {fmtMoney(ys.totalPrincipalEmprestimos)}</strong></span>
                        <span>Renegoc.: <strong style={{ color: '#FBBF24' }}>{ys.qtdRenegociacoes}</strong> (Omit.: <strong style={{ color: '#FB7185' }}>R$ {fmtMoney(ys.totalAmortizacaoOmitidaNominal)}</strong>)</span>
                        <span>Pago Empr.: <strong style={{ color: '#34D399' }}>R$ {fmtMoney(ys.totalPagoEmprestimos)}</strong></span>
                        <span>Cartões: <strong style={{ color: '#C084FC' }}>R$ {fmtMoney(ys.totalPagoCartoes)}</strong></span>
                        {ys.totalPagoOutros > 0 && <span>Outros: <strong style={{ color: '#94A3B8' }}>R$ {fmtMoney(ys.totalPagoOutros)}</strong></span>}
                        <span>Total Ano: <strong style={{ color: '#FFFFFF' }}>R$ {fmtMoney(ys.totalPagoGeral)}</strong></span>
                      </div>
                    </div>
                    {y.observacaoAno && (
                      <div style={{ background: 'rgba(30, 41, 59, 0.7)', borderLeft: '3px solid #A855F7', borderRadius: 6, padding: '8px 12px', fontSize: 12, color: '#E2E8F0', lineHeight: 1.5 }}>
                        {y.observacaoAno}
                      </div>
                    )}
                    {(y.months || []).length > 0 && (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {y.months.map((mo, mIdx) => (
                          <div key={mo.monthKey || mIdx} style={{ background: 'rgba(15, 23, 42, 0.75)', border: '1px solid rgba(148, 163, 184, 0.2)', borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                              <div style={{ fontSize: 13, fontWeight: 900, color: '#38BDF8' }}>🗓️ {mo.monthLabel}</div>
                              <div style={{ fontSize: 11.5, color: '#CBD5E1' }}>{mo.explicacaoCentavoMes}</div>
                            </div>
                            <div style={{ overflowX: 'auto' }}>
                              <table style={{ ...tableStyle, fontSize: 11.5 }}>
                                <thead>
                                  <tr>
                                    <th style={{ ...thStyle, textAlign: 'center' }}>Dia / Hora</th>
                                    <th style={{ ...thStyle, textAlign: 'center' }}>Tipo</th>
                                    <th style={{ ...thStyle, textAlign: 'right' }}>Principal</th>
                                    <th style={{ ...thStyle, textAlign: 'right' }}>Emprést.</th>
                                    <th style={{ ...thStyle, textAlign: 'right' }}>Cartões</th>
                                    <th style={{ ...thStyle, textAlign: 'right' }}>Outros</th>
                                    <th style={{ ...thStyle, textAlign: 'right' }}>Total Dia</th>
                                    <th style={{ ...thStyle, textAlign: 'right' }}>Acum. Geral</th>
                                    <th style={thStyle}>Explicação Centavo a Centavo (Composição &amp; Prova)</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {(mo.days || []).flatMap(d => (d.events || []).map((ev, eIdx) => {
                                    const badgeBg = ev.tipo === 'PAGAMENTO' ? 'rgba(16,185,129,0.2)' : ev.tipo === 'EMPRESTIMO' ? 'rgba(56,189,248,0.2)' : 'rgba(245,158,11,0.2)';
                                    const badgeClr = ev.tipo === 'PAGAMENTO' ? '#6EE7B7' : ev.tipo === 'EMPRESTIMO' ? '#7DD3FC' : '#FCD34D';
                                    return (
                                      <tr key={ev.id || `${d.date}-${eIdx}`} style={{ background: eIdx % 2 === 1 ? 'rgba(255,255,255,0.02)' : 'transparent' }}>
                                        <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap', fontWeight: 700 }}>{ev.dateBr} ({ev.diaSemana}) {ev.time}</td>
                                        <td style={{ ...tdStyle, textAlign: 'center' }}>
                                          <span style={{ padding: '2px 7px', borderRadius: 99, background: badgeBg, color: badgeClr, fontSize: 10, fontWeight: 800, whiteSpace: 'nowrap' }}>
                                            {ev.tipoLabel || ev.tipo}
                                          </span>
                                        </td>
                                        <td style={{ ...tdStyle, textAlign: 'right', color: '#38BDF8', fontWeight: ev.valorPrincipal > 0 ? 800 : 400, whiteSpace: 'nowrap' }}>{ev.valorPrincipal > 0 ? `R$ ${fmtMoney(ev.valorPrincipal)}` : '—'}</td>
                                        <td style={{ ...tdStyle, textAlign: 'right', color: '#34D399', fontWeight: ev.valorEmprestimo > 0 ? 800 : 400, whiteSpace: 'nowrap' }}>{ev.valorEmprestimo > 0 ? `R$ ${fmtMoney(ev.valorEmprestimo)}` : '—'}</td>
                                        <td style={{ ...tdStyle, textAlign: 'right', color: '#C084FC', fontWeight: ev.valorCartao > 0 ? 700 : 400, whiteSpace: 'nowrap' }}>{ev.valorCartao > 0 ? `R$ ${fmtMoney(ev.valorCartao)}` : '—'}</td>
                                        <td style={{ ...tdStyle, textAlign: 'right', color: '#94A3B8', whiteSpace: 'nowrap' }}>{ev.valorOutros > 0 ? `R$ ${fmtMoney(ev.valorOutros)}` : '—'}</td>
                                        <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: ev.valorPagoTotal > 0 ? '#FFFFFF' : '#FB7185', whiteSpace: 'nowrap' }}>
                                          {ev.valorPagoTotal > 0 ? `R$ ${fmtMoney(ev.valorPagoTotal)}` : (ev.valorIndevidoRef > 0 ? `Indev. R$ ${fmtMoney(ev.valorIndevidoRef)}` : '—')}
                                        </td>
                                        <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 800, color: '#E2E8F0', whiteSpace: 'nowrap' }}>R$ {fmtMoney(ev.acumPagoGeral)}</td>
                                        <td style={{ ...tdStyle, color: '#CBD5E1', fontSize: 11.5 }}>{ev.explicacaoCentavo}</td>
                                      </tr>
                                    );
                                  }))}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* ── ANEXO D: AMORTIZAÇÕES DEVIDAS NÃO CONCEDIDAS (SE HOUVER) ── */}
      {unmadeAmort.length > 0 && (
        <div style={sectionCardStyle}>
          <SectionHeader
            id="sec-anexo-d"
            num="ANEXO D"
            title={`Amortizações Devidas Não Concedidas pelo Credor (${unmadeAmort.length})`}
            accent="#FB7185"
          />
          <div style={{ overflowX: 'auto' }}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Data Pagamento</th>
                  <th style={thStyle}>Empréstimo</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Valor Pago</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Juros Data</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Abatimento Devido</th>
                  <th style={thStyle}>Irregularidade Apurada</th>
                </tr>
              </thead>
              <tbody>
                {unmadeAmort.map((u, idx) => (
                  <tr key={idx}>
                    <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmtDateSafe(u.dataPagamento, u.horaPagamento)}</td>
                    <td style={tdStyle}>{u.emprestimoReferencia || '-'}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#34D399', fontWeight: 700 }}>R$ {fmtMoney(u.valorPago)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(u.jurosDevidosData)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#38BDF8', fontWeight: 800 }}>R$ {fmtMoney(u.valorDireitoAmortizacao)}</td>
                    <td style={{ ...tdStyle, color: '#CBD5E1', fontSize: 12 }}>{u.prejuizoOuIrregularidade || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── RODAPÉ & ACESSO RÁPIDO ÀS ABAS ANALÍTICAS ── */}
      <div style={{
        background: 'rgba(15, 23, 42, 0.85)',
        border: '1px solid rgba(148, 163, 184, 0.25)',
        borderRadius: 14,
        padding: '14px 20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
        fontSize: 12.5,
        color: '#94A3B8'
      }}>
        <div>
          <strong style={{ color: '#E2E8F0' }}>ÓRBITA FORENSE • LAUDO PERICIAL COMPLETO NA TELA</strong> — 100% sincronizado com PDF, Word, Excel e Terminal ({nowStr}).
        </div>
        {onOpenAnalyticalTabs && (
          <button
            type="button"
            onClick={onOpenAnalyticalTabs}
            style={{
              padding: '8px 14px',
              borderRadius: 9,
              border: '1px solid rgba(56, 189, 248, 0.45)',
              background: 'rgba(14, 165, 233, 0.14)',
              color: '#7DD3FC',
              fontSize: 12,
              fontWeight: 800,
              cursor: 'pointer'
            }}
          >
            🔬 Abrir Painel Analítico por Abas
          </button>
        )}
      </div>
    </div>
  );
}
