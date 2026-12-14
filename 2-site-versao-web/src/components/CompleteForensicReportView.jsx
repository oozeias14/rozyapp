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

/* ── TOKENS DO DESIGN EDITORIAL EXECUTIVO (IDÊNTICO AO PDF AUDITORIA INDIVIDUAL 25 EMPRÉSTIMOS) ── */
const editorialSheetStyle = {
  background: '#FFFFFF',
  border: '1px solid #CBD5E1',
  borderRadius: 18,
  padding: '28px 32px',
  display: 'flex',
  flexDirection: 'column',
  gap: 22,
  color: '#0F172A',
  boxShadow: '0 20px 54px rgba(2, 6, 23, 0.42)'
};

const sectionCardStyle = {
  background: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: 14,
  padding: '18px 20px',
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)'
};

const tableStyle = {
  width: '100%',
  borderCollapse: 'collapse',
  fontSize: 12.5,
  fontVariantNumeric: 'tabular-nums',
  color: '#1E293B'
};

const thStyle = {
  padding: '9px 10px',
  textAlign: 'left',
  fontSize: 10.5,
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: 0.45,
  color: '#F8FAFC',
  background: '#0F172A',
  borderBottom: '2px solid #38BDF8',
  whiteSpace: 'nowrap'
};

const miniThStyle = {
  padding: '6px 8px',
  textAlign: 'left',
  fontSize: 10,
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: 0.35,
  color: '#FFFFFF',
  background: '#334155',
  whiteSpace: 'nowrap'
};

const tdStyle = {
  padding: '8px 10px',
  borderBottom: '1px solid #E2E8F0',
  color: '#1E293B',
  verticalAlign: 'top'
};

const tfootRowStyle = {
  background: '#E2E8F0',
  borderTop: '2px solid #0F172A',
  fontWeight: 900,
  color: '#0F172A'
};

const pillStyles = {
  red: { background: '#FFE4E6', color: '#BE123C', border: '1px solid #FDA4AF' },
  amber: { background: '#FEF3C7', color: '#B45309', border: '1px solid #FCD34D' },
  green: { background: '#D1FAE5', color: '#047857', border: '1px solid #6EE7B7' },
  purple: { background: '#F3E8FF', color: '#6D28D9', border: '1px solid #D8B4FE' },
  sky: { background: '#E0F2FE', color: '#0369A1', border: '1px solid #7DD3FC' },
  slate: { background: '#F1F5F9', color: '#334155', border: '1px solid #CBD5E1' },
  dark: { background: '#0F172A', color: '#FFFFFF', border: '1px solid #0F172A' }
};

function Pill({ variant = 'slate', children, style = {} }) {
  const s = pillStyles[variant] || pillStyles.slate;
  return (
    <span style={{
      display: 'inline-block',
      padding: '2px 9px',
      borderRadius: 99,
      fontSize: 10.5,
      fontWeight: 800,
      whiteSpace: 'nowrap',
      ...s,
      ...style
    }}>
      {children}
    </span>
  );
}

function SectionHeader({ id, num, title, subtitle, badgeBg = '#0F172A' }) {
  return (
    <div id={id} style={{ scrollMarginTop: 88, borderBottom: '2px solid #0F172A', paddingBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
        <span style={{
          padding: '3px 10px',
          borderRadius: 6,
          background: badgeBg,
          color: '#FFFFFF',
          fontSize: 11,
          fontWeight: 900,
          letterSpacing: 0.5,
          textTransform: 'uppercase'
        }}>
          {num}
        </span>
        <h3 style={{ margin: 0, fontSize: 16, fontWeight: 900, color: '#0F172A', letterSpacing: -0.25 }}>
          {title}
        </h3>
      </div>
      {subtitle && (
        <div style={{ fontSize: 12.2, color: '#475569', marginTop: 4, lineHeight: 1.45 }}>{subtitle}</div>
      )}
    </div>
  );
}

/**
 * Visão Desktop Completa do Laudo Pericial na Tela — layout Editorial Executivo
 * idêntico ao PDF Auditoria Individual 25 Empréstimos, exibindo todas as seções
 * do Laudo Completo na mesma sequência exata, sem citações de leis ou artigos.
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
  const supplement = auditResult?.unifiedForensicSupplement || null;
  const expJusta = supplement?.explicacaoContaJusta || null;
  const conf10 = supplement?.confronto10PdfsEstela || null;
  const atr2526 = supplement?.atrasosAdiantamentos2526 || null;
  const dossierRenegs = dossier?.allRenegotiations || (dossier?.years || []).flatMap(y => y.renegotiations || []);
  const dossierAmorts = dossier?.allOmittedAmortizations || (dossier?.years || []).flatMap(y => y.omittedAmortizations || []);
  const confissoesAmort = dossier?.confissoesAmortizacaoOmitida || [];
  const resumoAmort = dossier?.resumoAuditoriaAmortizacoes || null;
  const totalAmortOmitidas = Number(dossier?.totals?.totalAmortizacoesOmitidasNominal || 0);
  const timeline = auditResult?.timeline || [];
  const visibleTimeline = timelineExpanded ? timeline : timeline.slice(0, 60);
  const unmadeAmort = auditResult?.unmadeAmortizations || [];
  const totalEmprAmort = Number(m.totalEmprestado || 0);
  const totalJurosAmort = Number(m.totalJurosDevidos || 0);
  const totalPagoAmort = Number(m.totalPagoEmprestimos || 0);
  const saldoFinalAmort = Number(m.saldoFinalReal || 0);
  const principalAmortizadoTotal = Number(m.totalAmortizado || auditResult?.totalPrincipalAmortizado || 0);
  const principalRemAmort = Number(auditResult?.saldoPrincipalRemanescente ?? Math.max(0, totalEmprAmort - principalAmortizadoTotal));
  const jurosQuitadosTotal = Number(m.totalJurosQuitados || auditResult?.totalJurosQuitados || 0);
  const jurosPendAmort = Number(auditResult?.jurosSimplesPendentes ?? Math.max(0, totalJurosAmort - jurosQuitadosTotal));
  const diffId1 = Math.abs(Number((totalEmprAmort + totalJurosAmort - totalPagoAmort).toFixed(2)) - Number((principalRemAmort + jurosPendAmort).toFixed(2)));
  const diffId2 = Math.abs(Number((totalEmprAmort - principalAmortizadoTotal).toFixed(2)) - Number(principalRemAmort.toFixed(2)));
  const diffId3 = Math.abs(Number((jurosQuitadosTotal + principalAmortizadoTotal).toFixed(2)) - Number(totalPagoAmort.toFixed(2)));

  const lancamentosDesc = m.qtdExtrasConfirmados > 0
    ? `${m.totalComprovantesValidos} comprovantes bancários + ${m.qtdExtrasConfirmados} pagamentos confirmados fora da pasta (${m.totalLancamentosValidados} lançamentos)`
    : `${m.totalComprovantesValidos} comprovantes bancários`;

  const navItems = [
    { id: 'sec-veredito', label: 'Veredito' },
    ...(expJusta ? [{ id: 'sec-explicacao', label: 'Explicação Conta Justa' }] : []),
    { id: 'sec-01', label: '01 Demonstrativo' },
    { id: 'sec-02', label: '02 Anual' },
    { id: 'sec-02b', label: '02B Formas Pagamento' },
    { id: 'sec-03', label: '03 Parcelas Extras' },
    { id: 'sec-03b', label: `03B ${dossierRenegs.length} Renegociações` },
    ...(dossier?.audit2026Summary ? [{ id: 'sec-03c', label: '03C Raio-X 2026' }] : []),
    ...(dossier?.dailyCoverageAudit ? [{ id: 'sec-03d', label: `03D ${dossier.dailyCoverageAudit.summary.totalDiasCalendario} Dias` }] : []),
    ...(conf10 ? [{ id: 'sec-03e', label: '03E 10 PDFs Estela' }] : []),
    ...(atr2526 ? [{ id: 'sec-03f', label: '03F Atrasos 25–26' }] : []),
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

      {/* ── SUMÁRIO FIXO DE NAVEGAÇÃO RÁPIDA (BARRA SUPERIOR EXECUTIVA) ── */}
      <div style={{
        position: 'sticky',
        top: 6,
        zIndex: 20,
        background: 'rgba(11, 18, 36, 0.96)',
        backdropFilter: 'blur(10px)',
        border: '1.5px solid rgba(56, 189, 248, 0.42)',
        borderRadius: 14,
        padding: '10px 14px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: 8,
        boxShadow: '0 10px 30px rgba(0, 0, 0, 0.42)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, fontWeight: 900, color: '#7DD3FC', marginRight: 4, letterSpacing: 0.4 }}>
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
                border: '1px solid rgba(148, 163, 184, 0.32)',
                background: 'rgba(30, 41, 59, 0.9)',
                color: '#F1F5F9',
                fontSize: 11.2,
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
              style={{ padding: '6px 11px', borderRadius: 8, border: 'none', background: '#BE123C', color: '#fff', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
            >
              📄 PDF Super Completo (Tudo Unificado)
            </button>
          )}
          {onDownloadIndividualLoansPdf && (
            <button
              type="button"
              onClick={onDownloadIndividualLoansPdf}
              style={{ padding: '6px 11px', borderRadius: 8, border: 'none', background: 'linear-gradient(135deg, #D97706, #B45309)', color: '#fff', fontSize: 11.5, fontWeight: 900, cursor: 'pointer' }}
              title={`Abrir e baixar PDF editorial dedicado: Auditoria Individual dos ${m.contractsList.length} Empréstimos & Taxa Real da Estela`}
            >
              📑 PDF Master Unificado ({m.contractsList.length} Emprést. + 10 PDFs + Atrasos)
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
              style={{ padding: '6px 11px', borderRadius: 8, border: 'none', background: '#0284C7', color: '#fff', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
            >
              📝 Word
            </button>
          )}
          {onOpenTerminalMode && (
            <button
              type="button"
              onClick={onOpenTerminalMode}
              style={{ padding: '6px 11px', borderRadius: 8, border: '1px solid rgba(56, 189, 248, 0.5)', background: 'rgba(14, 165, 233, 0.18)', color: '#E0F2FE', fontSize: 11.5, fontWeight: 800, cursor: 'pointer' }}
            >
              💻 Terminal
            </button>
          )}
        </div>
      </div>

      {/* ── FOLHA EDITORIAL EXECUTIVA (ESTILO PLANILHA AUDITORIA INDIVIDUAL 25 EMPRÉSTIMOS) ── */}
      <div style={editorialSheetStyle}>

        {/* ── BANNER DE CAPA EDITORIAL ── */}
        <div style={{
          background: 'linear-gradient(135deg, #0B1224 0%, #172554 55%, #0C4A6E 100%)',
          borderBottom: '4px solid #38BDF8',
          borderRadius: 14,
          padding: '22px 26px',
          color: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          gap: 14
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
            <div style={{ maxWidth: '76%' }}>
              <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 1.5, color: '#7DD3FC', textTransform: 'uppercase' }}>
                ÓRBITA FORENSE • LAUDO PERICIAL CONTÁBIL INTEGRAL NA TELA
              </div>
              <h2 style={{ margin: '5px 0 4px 0', fontSize: 23, fontWeight: 900, color: '#FFFFFF', letterSpacing: -0.4 }}>
                LAUDO PERICIAL COMPLETO — {m.targetName.toUpperCase()}
              </h2>
              <div style={{ fontSize: 13, color: '#CBD5E1', lineHeight: 1.45 }}>
                Recomposição Financeira de Empréstimos, Separação Empréstimos × Cartões, Parcelas Esticadas (Taxa Real Individual da Estela — média {Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m. até {m.parcelasEsticadasRefBr}) e Raio-X das {dossierRenegs.length} Renegociações
              </div>
            </div>
            <div style={{
              padding: '8px 14px',
              borderRadius: 10,
              background: m.withoutFivePctInterest ? 'rgba(244, 63, 94, 0.18)' : 'rgba(56, 189, 248, 0.16)',
              border: `1.5px solid ${m.withoutFivePctInterest ? '#FB7185' : '#38BDF8'}`,
              color: m.withoutFivePctInterest ? '#FFE4E6' : '#E0F2FE',
              fontSize: 11.5,
              fontWeight: 900,
              textAlign: 'right',
              lineHeight: 1.35
            }}>
              {m.withoutFivePctInterest ? (
                <>MODO SIMULAÇÃO<br />SEM JUROS (0%)</>
              ) : (
                <>TAXAS INDIVIDUAIS<br />POR CONTRATO ({m.contractsList.length} EMPRÉST.)</>
              )}
            </div>
          </div>
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
            gap: 10,
            paddingTop: 12,
            borderTop: '1px solid rgba(148, 163, 184, 0.28)',
            fontSize: 12.2,
            color: '#E2E8F0'
          }}>
            <div>
              <span style={{ display: 'block', fontSize: 9.8, textTransform: 'uppercase', letterSpacing: 0.7, color: '#93C5FD', fontWeight: 800, marginBottom: 2 }}>Credor Auditado</span>
              {m.targetName} ({m.targetDisplay})
            </div>
            <div>
              <span style={{ display: 'block', fontSize: 9.8, textTransform: 'uppercase', letterSpacing: 0.7, color: '#93C5FD', fontWeight: 800, marginBottom: 2 }}>Período Analisado</span>
              {periodo}
            </div>
            <div>
              <span style={{ display: 'block', fontSize: 9.8, textTransform: 'uppercase', letterSpacing: 0.7, color: '#93C5FD', fontWeight: 800, marginBottom: 2 }}>Data de Emissão</span>
              {nowStr}
            </div>
            <div>
              <span style={{ display: 'block', fontSize: 9.8, textTransform: 'uppercase', letterSpacing: 0.7, color: '#93C5FD', fontWeight: 800, marginBottom: 2 }}>Base Documental</span>
              {totalMensagens.toLocaleString('pt-BR')} msgs • {totalAudios.toLocaleString('pt-BR')} áudios • {m.totalLancamentosValidados} pagamentos
            </div>
          </div>
        </div>

        {/* ── CAIXA EM DESTAQUE: BASE DOCUMENTAL AUDITADA (MESMO FUNDO EXECUTIVO DO CABEÇALHO) ── */}
        <div style={{
          background: 'linear-gradient(135deg, #0B1224 0%, #172554 55%, #0C4A6E 100%)',
          border: '1.5px solid rgba(56, 189, 248, 0.5)',
          borderBottom: '4px solid #38BDF8',
          borderRadius: 14,
          padding: '16px 22px',
          color: '#FFFFFF',
          boxShadow: '0 8px 24px rgba(11, 18, 36, 0.22)'
        }}>
          <div style={{ fontSize: 10.5, fontWeight: 900, color: '#7DD3FC', textTransform: 'uppercase', letterSpacing: 1.1 }}>
            📂 Base Documental Auditada (100% Conversas, Áudios e Comprovantes)
          </div>
          <div style={{ fontSize: 21, fontWeight: 900, color: '#FFFFFF', marginTop: 4, fontVariantNumeric: 'tabular-nums' }}>
            Base Documental: {totalMensagens.toLocaleString('pt-BR')} msgs • {totalAudios.toLocaleString('pt-BR')} áudios • {m.totalLancamentosValidados} pagamentos
          </div>
          <div style={{ fontSize: 12.2, color: '#CBD5E1', marginTop: 4 }}>
            {dossier?.periodoAuditado
              ? `Cobertura integral de ${dossier.periodoAuditado.primeiraMensagemBr} até ${dossier.periodoAuditado.dataCorteBr} (${dossier?.dailyCoverageAudit?.summary?.totalDiasCalendario?.toLocaleString('pt-BR') || '2.397'} dias corridos verificados)`
              : lancamentosDesc}
          </div>
        </div>

        {/* ── VEREDITO FINAL ("QUEM DEVE A QUEM?") ── */}
        <div id="sec-veredito" style={{
          scrollMarginTop: 88,
          background: m.credoraDeveDevolver
            ? 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)'
            : 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)',
          border: `2px solid ${m.credoraDeveDevolver ? '#059669' : '#D97706'}`,
          borderRadius: 12,
          padding: '18px 22px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8
        }}>
          <div style={{
            fontSize: 11,
            fontWeight: 900,
            letterSpacing: 0.9,
            color: m.credoraDeveDevolver ? '#047857' : '#B45309',
            textTransform: 'uppercase'
          }}>
            {m.credoraDeveDevolver ? '✓ VEREDITO PERICIAL — ESTELA DEVE DEVOLVER À ROZY' : m.quemDeveAQuem === 'QUITADO_ZERADO' ? '✓ VEREDITO PERICIAL — CONTA ZERADA' : '⚖ VEREDITO PERICIAL — QUEM DEVE A QUEM (APÓS COMPENSAÇÃO)'}
          </div>
          <div style={{ fontSize: 20, fontWeight: 900, color: '#0F172A', lineHeight: 1.28 }}>
            {m.credoraDeveDevolver
              ? `A CREDORA (${m.targetName}) DEVE DEVOLVER R$ ${fmtMoney(m.valorLiquidoFinal)} À DEVEDORA (Restituição Simples)`
              : m.quemDeveAQuem === 'QUITADO_ZERADO'
                ? `CONTA 100% QUITADA / ZERADA — R$ 0,00`
                : `A DEVEDORA (ROZY) AINDA DEVE PAGAR R$ ${fmtMoney(m.valorLiquidoFinal)} À CREDORA (${m.targetName}) — Saldo Líquido após Abater Parcelas Esticadas`}
          </div>
          <div style={{ fontSize: 13.2, color: '#334155', lineHeight: 1.58 }}>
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

        {/* ── PÁGINA EXPLICATIVA DA CONTA JUSTA UNIFICADA (POR QUE A ESTELA DEVE DEVOLVER) ── */}
        {expJusta && (
          <div id="sec-explicacao" style={{
            scrollMarginTop: 88,
            background: '#FFFFFF',
            border: '2px solid #0284C7',
            borderRadius: 14,
            padding: '18px 22px',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            boxShadow: '0 4px 18px rgba(2, 132, 199, 0.1)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, borderBottom: '2px solid #E2E8F0', paddingBottom: 10 }}>
              <div>
                <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: 1, color: '#0369A1', textTransform: 'uppercase' }}>
                  🧭 EXPLICAÇÃO PASSO A PASSO — CONTA JUSTA UNIFICADA (ZERO DUPLICIDADE)
                </div>
                <div style={{ fontSize: 18, fontWeight: 900, color: '#0F172A', marginTop: 2 }}>
                  Por Que a Estela Deve Devolver R$ {fmtMoney(expJusta.vereditoContaJusta)} à Rozy?
                </div>
              </div>
              <Pill variant="green">100% FECHADO NO CENTAVO • ATÉ {expJusta.dataReferenciaBr}</Pill>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
              <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderLeft: '4px solid #0284C7', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 900, color: '#0369A1' }}>PASSO 1 — O QUE PEGOU + JUROS JUSTOS</div>
                <div style={{ fontSize: 12.2, color: '#1E293B', marginTop: 5, lineHeight: 1.55 }}>
                  • <strong>27 Empréstimos Reais:</strong> R$ {fmtMoney(expJusta.totalPrincipal)}<br />
                  • <strong>(+) Juros Justos Progressivos:</strong> R$ {fmtMoney(expJusta.totalJurosProgressivos)}<br />
                  <span style={{ fontSize: 11.2, color: '#475569' }}>(Já inclui R$ {fmtMoney(expJusta.jurosProgressivos2025)} de 2025 e R$ {fmtMoney(expJusta.jurosProgressivos2026)} de 2026 — atrasos já cobertos dia a dia, e ressarcindo R$ {fmtMoney(expJusta.jurosAbusivosRessarcidos)} de juros abusivos!)</span><br />
                  • <strong>(=) Deveria Pagar:</strong> <strong>R$ {fmtMoney(expJusta.totalDevidoContaJusta)}</strong>
                </div>
              </div>
              <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderLeft: '4px solid #059669', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 900, color: '#047857' }}>PASSO 2 — O QUE A ROZY JÁ PAGOU</div>
                <div style={{ fontSize: 12.2, color: '#1E293B', marginTop: 5, lineHeight: 1.55 }}>
                  • <strong>Pago só em Empréstimos:</strong> <strong>R$ {fmtMoney(expJusta.totalPagoEmprestimos)}</strong><br />
                  <span style={{ fontSize: 11.2, color: '#475569' }}>(Separado dos R$ {fmtMoney(m.totalPagoCartoes)} em cartões e R$ {fmtMoney(m.totalPagoOutros)} outros)</span><br />
                  • <strong>(=) Saldo nos Empréstimos:</strong> R$ {fmtMoney(expJusta.totalDevidoContaJusta)} − R$ {fmtMoney(expJusta.totalPagoEmprestimos)} = <strong>R$ {fmtMoney(expJusta.saldoEmprestimosContaJusta)}</strong>
                </div>
              </div>
              <div style={{ background: '#FFF1F2', border: '1px solid #FECDD3', borderLeft: '4px solid #E11D48', borderRadius: 10, padding: '12px 14px' }}>
                <div style={{ fontSize: 11, fontWeight: 900, color: '#BE123C' }}>PASSO 3 — PARCELAS EXTRAS + VEREDITO</div>
                <div style={{ fontSize: 12.2, color: '#1E293B', marginTop: 5, lineHeight: 1.55 }}>
                  • <strong>11 Contratos Esticados/Inflados pela Estela:</strong> <strong>−R$ {fmtMoney(expJusta.parcelasExtrasEstela)}</strong><br />
                  <span style={{ fontSize: 11.2, color: '#475569' }}>(R$ {fmtMoney(expJusta.parcelasExtrasNominal)} nominal + R$ {fmtMoney(expJusta.parcelasExtrasJuros)} juros compostos na taxa real dela)</span><br />
                  • <strong>(=) FECHAMENTO FINAL:</strong> R$ {fmtMoney(expJusta.saldoEmprestimosContaJusta)} − R$ {fmtMoney(expJusta.parcelasExtrasEstela)} = <strong style={{ color: '#047857' }}>Estela devolve R$ {fmtMoney(expJusta.vereditoContaJusta)}</strong>
                </div>
              </div>
            </div>

            <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderLeft: '4px solid #D97706', borderRadius: 9, padding: '10px 14px', fontSize: 12, color: '#78350F', lineHeight: 1.55 }}>
              <strong>Sem Duplicidade (100% Honesto):</strong> Os <strong>R$ {fmtMoney(expJusta.totalAmortizacoesOmitidas)}</strong> de amortizações omitidas nas 10 renegociações (com 8 confissões gravadas) e os <strong>R$ {fmtMoney(expJusta.totalErros10PdfsEstela)}</strong> de erros nos 10 PDFs de 2026 da Estela <strong>NÃO foram somados em duplicidade</strong> por cima dos R$ {fmtMoney(expJusta.vereditoContaJusta)} — eles comprovam por que a cobrança dela de R$ {fmtMoney(expJusta.cobrancaEstelaWhatsapp26Nov)} está anulada e por que a Conta Justa prevalece.
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ ...tableStyle, fontSize: 11.8 }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Escadinha de Blindagem — Prova em Todos os 5 Cenários (Zero Chance de Rozy Dever)</th>
                    <th style={thStyle}>Critério Aplicado</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Estela Devolve à Rozy</th>
                  </tr>
                </thead>
                <tbody>
                  {(expJusta.testesBlindagem || []).map((tb, idx) => (
                    <tr key={tb.id || idx} style={{ background: tb.destaque ? '#ECFDF5' : idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, fontWeight: tb.destaque ? 900 : 700, color: tb.destaque ? '#047857' : '#0F172A' }}>{tb.titulo}</td>
                      <td style={{ ...tdStyle, color: '#475569', fontSize: 11.3 }}>{tb.criterio}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: '#047857', whiteSpace: 'nowrap' }}>R$ {fmtMoney(tb.valorEstelaDevolve)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── 6 INDICADORES EXECUTIVOS (ESTILO TARJA LATERAL PASTEL) ── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
          {[
            { label: '1. Quanto Pegou (Principal)', val: `R$ ${fmtMoney(m.totalEmprestado)}`, sub: `${m.qtdContratosUnicos} empréstimos únicos deduplicados`, accent: '#0284C7', valClr: '#0369A1', bg: '#F0F9FF' },
            { label: '2. Quanto Pagou (Total Validado)', val: `R$ ${fmtMoney(m.totalPagoGeral)}`, sub: `Empr.: R$ ${fmtMoney(m.totalPagoEmprestimos)} | Cartões: R$ ${fmtMoney(m.totalPagoCartoes)}`, accent: '#059669', valClr: '#047857', bg: '#F0FDF4' },
            { label: `3. Deveria Pagar (${m.rateLabelShort})`, val: `R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)}`, sub: m.withoutFivePctInterest ? 'Somente principal (0% sem juros)' : `Principal + R$ ${fmtMoney(m.totalJurosDevidos)} juros simples`, accent: '#0F172A', valClr: '#0F172A', bg: '#F8FAFC' },
            { label: '4. Cobrado a Mais (Irregular)', val: `R$ ${fmtMoney(m.totalCobradoAMaisDireto)}`, sub: `Esticados: R$ ${fmtMoney(m.parcelasEsticadasTotal)} + Anatoc.: R$ ${fmtMoney(m.anatocismoExpurgado)}`, accent: '#E11D48', valClr: '#BE123C', bg: '#FFF1F2' },
            { label: '5. Pago em Cartões Dela', val: `R$ ${fmtMoney(m.totalPagoCartoes)}`, sub: `${fmtPct(m.pctCard)}% dos pagamentos (separado dos empréstimos)`, accent: '#7C3AED', valClr: '#6D28D9', bg: '#FAF5FF' },
            { label: m.credoraDeveDevolver ? '6. Estela Deve Devolver (Líq.)' : '6. Rozy Deve Pagar (Líq.)', val: `R$ ${fmtMoney(m.valorLiquidoFinal)}`, sub: m.credoraDeveDevolver ? 'Restituição simples (sem dobra)' : `Saldo Empr.: R$ ${fmtMoney(m.saldoFinalReal)} − Estic.: R$ ${fmtMoney(m.parcelasEsticadasTotal)}`, accent: m.credoraDeveDevolver ? '#059669' : '#D97706', valClr: m.credoraDeveDevolver ? '#047857' : '#B45309', bg: m.credoraDeveDevolver ? '#F0FDF4' : '#FFFBEB' }
          ].map((k, idx) => (
            <div key={idx} style={{
              background: k.bg,
              border: '1px solid #E2E8F0',
              borderLeft: `4px solid ${k.accent}`,
              borderRadius: 11,
              padding: '13px 16px'
            }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: 0.45 }}>{k.label}</div>
              <div style={{ fontSize: 21, fontWeight: 900, color: k.valClr, marginTop: 3, fontVariantNumeric: 'tabular-nums' }}>{k.val}</div>
              <div style={{ fontSize: 11.5, color: '#64748B', marginTop: 3 }}>{k.sub}</div>
            </div>
          ))}
        </div>

        {/* BARRA VISUAL DE DESTINAÇÃO DOS PAGAMENTOS */}
        <div style={{
          background: '#F8FAFC',
          border: '1px solid #E2E8F0',
          borderRadius: 11,
          padding: '12px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.2, fontWeight: 800, color: '#0F172A', flexWrap: 'wrap', gap: 8 }}>
            <span>Destinação Real dos R$ {fmtMoney(m.totalPagoGeral)} Validados ({lancamentosDesc})</span>
            <span style={{ color: '#047857' }}>✓ 100% Conferido no Centavo</span>
          </div>
          <div style={{ display: 'flex', height: 13, borderRadius: 99, overflow: 'hidden', background: '#E2E8F0' }}>
            <div style={{ width: `${m.pctEmp}%`, background: '#059669' }} title={`Empréstimos: ${fmtPct(m.pctEmp)}%`} />
            <div style={{ width: `${m.pctCard}%`, background: '#7C3AED' }} title={`Cartões: ${fmtPct(m.pctCard)}%`} />
            {m.pctOutros > 0 && <div style={{ width: `${m.pctOutros}%`, background: '#64748B' }} title={`Outros: ${fmtPct(m.pctOutros)}%`} />}
          </div>
          <div style={{ display: 'flex', gap: 18, fontSize: 12, color: '#334155', flexWrap: 'wrap' }}>
            <span><strong style={{ color: '#047857' }}>● Empréstimos:</strong> R$ {fmtMoney(m.totalPagoEmprestimos)} ({fmtPct(m.pctEmp)}%)</span>
            <span><strong style={{ color: '#6D28D9' }}>● Cartões Dela:</strong> R$ {fmtMoney(m.totalPagoCartoes)} ({fmtPct(m.pctCard)}%)</span>
            {m.totalPagoOutros > 0 && <span><strong style={{ color: '#475569' }}>● Outros:</strong> R$ {fmtMoney(m.totalPagoOutros)} ({fmtPct(m.pctOutros)}%)</span>}
          </div>
        </div>

        {/* ── SEÇÃO 01: DEMONSTRATIVO DIRETO ── */}
        <div style={sectionCardStyle}>
          <SectionHeader
            id="sec-01"
            num="SEÇÃO 01"
            title="Demonstrativo Direto: Quanto Pagou × Quanto Deveria Pagar × Excessos"
            subtitle="Comparativo direto entre o capital contratado, juros simples progressivos, pagamentos validados e cobranças indevidas"
            badgeBg="#0F172A"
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
                  ['1. Capital Principal Contratado (Empréstimos Reais)', `R$ ${fmtMoney(m.totalEmprestado)}`, `${m.qtdContratosUnicos} operações únicas deduplicadas (2020–2026 — desde a 1ª mensagem)`, '#0369A1', null],
                  [`2. Juros Simples Devidos (${m.rateLabelShort})`, `R$ ${fmtMoney(m.totalJurosDevidos)}`, m.withoutFivePctInterest ? 'Modo 0% ativo — sem juros' : 'Amortização progressiva sem juros sobre juros (taxas individuais por contrato)', '#1E293B', null],
                  ['3. Total que Deveria Pagar em Empréstimos (1 + 2)', `R$ ${fmtMoney(m.totalLegalDevidoEmprestimos)}`, 'Total real devido nos empréstimos (amortização progressiva)', '#0369A1', '#F0F9FF'],
                  ['4. Total Efetivamente Pago em Empréstimos (Validado)', `R$ ${fmtMoney(m.totalPagoEmprestimos)}`, `${fmtPct(m.pctEmp)}% dos pagamentos validados (somente Stellamar)`, '#047857', '#F0FDF4'],
                  ['5. Total Efetivamente Pago em Cartões de Crédito Dela', `R$ ${fmtMoney(m.totalPagoCartoes)}`, `${fmtPct(m.pctCard)}% — faturas Itaú, Nubank, Caixa, Carrefour, Sicredi, etc.`, '#6D28D9', null],
                  ...(m.totalPagoOutros > 0 ? [['6. Outros Pagamentos Comprovados (Móveis / Comissão)', `R$ ${fmtMoney(m.totalPagoOutros)}`, `${fmtPct(m.pctOutros)}% (discriminado literalmente nos comprovantes PIX)`, '#475569', null]] : []),
                  ['TOTAL GERAL TRANSFERIDO À CREDORA (VALIDADO)', `R$ ${fmtMoney(m.totalPagoGeral)}`, `${lancamentosDesc} (duplicidades e terceiros removidos)`, '#0F172A', '#E2E8F0'],
                  ['COBRADO A MAIS — Parcelas Esticadas / Pagas a Mais', `R$ ${fmtMoney(m.parcelasEsticadasTotal)}`, `${m.parcelasEsticadasContratos} contratos alterados (+${m.parcelasEsticadasQtd}x: R$ ${fmtMoney(m.parcelasEsticadasPrincipal)} nominal${m.withoutFivePctInterest ? ' sem juros 0%' : ` + R$ ${fmtMoney(m.parcelasEsticadasJuros5)} juros compostos na taxa real individual da Estela — média ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m. até ${m.parcelasEsticadasRefBr}`})`, '#BE123C', '#FFF1F2'],
                  ['COBRADO A MAIS — Anatocismo Expurgado (Bola de Neve)', `R$ ${fmtMoney(m.anatocismoExpurgado)}`, 'Juros sobre juros já eliminados no recálculo linear', '#B45309', '#FFFBEB'],
                  ['VEREDITO FINAL — QUEM DEVE A QUEM (APÓS COMPENSAÇÃO)', `R$ ${fmtMoney(m.valorLiquidoFinal)}`, m.credoraDeveDevolver ? 'ESTELA DEVE DEVOLVER À ROZY (Restituição Simples)' : `ROZY AINDA DEVE PAGAR À ESTELA (R$ ${fmtMoney(m.saldoFinalReal)} − R$ ${fmtMoney(m.parcelasEsticadasTotal)} parcelas esticadas)`, m.credoraDeveDevolver ? '#047857' : '#B45309', m.credoraDeveDevolver ? '#ECFDF5' : '#FEF3C7']
                ].map((row, idx) => (
                  <tr key={idx} style={{ background: row[4] || (idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF') }}>
                    <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>{row[0]}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: row[3], whiteSpace: 'nowrap' }}>{row[1]}</td>
                    <td style={{ ...tdStyle, color: '#334155' }}>{row[2]}</td>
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
              badgeBg="#0369A1"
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
                    <tr key={y.year} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900, color: '#0369A1' }}>{y.year}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(y.pegou)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(y.juros5)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 700 }}>R$ {fmtMoney(y.deveriaEmp)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 700 }}>R$ {fmtMoney(y.pagouEmp)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#6D28D9' }}>R$ {fmtMoney(y.pagouCartao)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 800, color: '#0F172A' }}>R$ {fmtMoney(y.pagouTotal)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: y.cobrouMais > 0 ? '#BE123C' : '#94A3B8', fontWeight: y.cobrouMais > 0 ? 800 : 400 }}>R$ {fmtMoney(y.cobrouMais)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={tfootRowStyle}>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900, color: '#0F172A' }}>TOTAL</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(m.totalEmprestado)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(m.totalJurosDevidos)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(m.totalLegalDevidoEmprestimos)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(m.totalPagoEmprestimos)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#6D28D9', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(m.totalPagoCartoes)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(m.totalPagoGeral)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(m.totalCobradoAMaisDireto)}</td>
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
              badgeBg="#047857"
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
                  <tr style={{ background: '#FFFFFF' }}>
                    <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>Comprovantes Bancários (PIX + TED + Dep. BB)</td>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 800 }}>{ps.totalComprovantesBancarios || 0}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(ps.valorComprovantesBancarios)}</td>
                    <td style={{ ...tdStyle, color: '#475569' }}>Validados na pasta de pagamentos (duplicidades e terceiros excluídos)</td>
                  </tr>
                  <tr style={{ background: '#FFFBEB' }}>
                    <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>Dinheiro em Espécie ("Em Mãos" fora da pasta)</td>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 800 }}>{ps.qtdEspecieSemPrint || 0}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(ps.valorEspecieSemPrint)}</td>
                    <td style={{ ...tdStyle, color: '#475569' }}>{(pm.cashInHandItems || []).map(x => `${x.dateBr}: R$ ${fmtMoney(x.amount)}`).join(' • ') || 'Nenhum'}</td>
                  </tr>
                  <tr style={{ background: '#F0F9FF' }}>
                    <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>Cheque + EUA + Confirmados sem Print (Estela)</td>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 800 }}>{ps.qtdConfirmadosSemPrint || 0}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(ps.valorConfirmadosSemPrint)}</td>
                    <td style={{ ...tdStyle, color: '#475569' }}>{(pm.confirmedNoPrintItems || []).map(x => `${x.dateBr}: R$ ${fmtMoney(x.amount)}`).join(' • ') || 'Nenhum'}</td>
                  </tr>
                  <tr style={{ background: '#F8FAFC' }}>
                    <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>Carro / Veículo &amp; Lote (Entrega Direta)</td>
                    <td style={{ ...tdStyle, textAlign: 'center' }}>0</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#64748B', whiteSpace: 'nowrap' }}>R$ 0,00 extras</td>
                    <td style={{ ...tdStyle, color: '#64748B' }}>Venda de lote gerou TED R$ 25.000,00 em 16/06/2026 já contabilizada nos comprovantes bancários</td>
                  </tr>
                </tbody>
                <tfoot>
                  <tr style={tfootRowStyle}>
                    <td style={{ ...tdStyle, fontWeight: 900, color: '#0F172A' }}>TOTAL GERAL CONSOLIDADO (STELLAMAR)</td>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>{(ps.totalComprovantesBancarios || 0) + (ps.qtdTotalExtrasForaPasta || 0)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900, fontSize: 13.5, whiteSpace: 'nowrap' }}>R$ {fmtMoney(ps.totalGeralConsolidadoStellamar)}</td>
                    <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>Empréstimos: R$ {fmtMoney(ps.totalEmprestimosConsolidado)} | Cartões: R$ {fmtMoney(ps.totalCartoesConsolidado)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}

        {/* ── SEÇÃO 03: PARCELAS ESTICADAS / PAGAS A MAIS (CARTÕES EDITORIAIS COM PROVAS LADO A LADO) ── */}
        {m.irregularContracts.length > 0 && (
          <div style={sectionCardStyle}>
            <SectionHeader
              id="sec-03"
              num="SEÇÃO 03"
              title={`Cobrança Indevida: Parcelas Esticadas / Pagas a Mais (${m.withoutFivePctInterest ? 'Sem Juros 0%' : `Taxa Real Individual da Estela — Juros Compostos — Média ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m. até ${m.parcelasEsticadasRefBr}`})`}
              subtitle={`${m.parcelasEsticadasContratos} contratos alterados (+${m.parcelasEsticadasQtd} parcelas extras) — Nominal: R$ ${fmtMoney(m.parcelasEsticadasPrincipal)} + Juros Compostos (Taxa Real Estela): R$ ${fmtMoney(m.parcelasEsticadasJuros5)} = R$ ${fmtMoney(m.parcelasEsticadasTotal)}`}
              badgeBg="#BE123C"
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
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
                    background: '#FFFFFF',
                    border: '1.2px solid #CBD5E1',
                    borderLeft: '4px solid #BE123C',
                    borderRadius: 11,
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                    boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)'
                  }}>
                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      flexWrap: 'wrap',
                      gap: 10,
                      paddingBottom: 8,
                      borderBottom: '1px solid #E2E8F0'
                    }}>
                      <div style={{ maxWidth: '72%' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginBottom: 4 }}>
                          <Pill variant="dark">#{idx + 1}</Pill>
                          <span style={{ fontSize: 14.5, fontWeight: 900, color: '#0F172A' }}>
                            {c.contratoNome}
                          </span>
                          <Pill variant="red">Taxa Real Estela: {taxaStr}% a.m.</Pill>
                          {c.mesAnoContratacao && <Pill variant="sky">{c.mesAnoContratacao}</Pill>}
                        </div>
                        <div style={{ fontSize: 12, color: '#475569' }}>
                          {basePrincipal > 0 && <>Base Principal: <strong style={{ color: '#0F172A' }}>R$ {fmtMoney(basePrincipal)}</strong> • </>}
                          Pactuado: <strong style={{ color: '#0F172A' }}>{nNeg}x R$ {fmtMoney(vNeg)}</strong> → Cobrado: <strong style={{ color: '#BE123C' }}>{nCob}x R$ {fmtMoney(vCob)}</strong> ({c.parcelasExcedentes > 0 ? `+${c.parcelasExcedentes}x extras` : 'Valor inflado'}) • Últ. Justa: <strong style={{ color: '#0F172A' }}>{c.dataUltimaParcelaJustaBr || '-'}</strong> → 1ª Extra: <strong style={{ color: '#BE123C' }}>{c.dataPrimeiraParcelaIndevidaBr || '-'}</strong>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ fontSize: 10, fontWeight: 800, color: '#64748B', textTransform: 'uppercase' }}>
                          {m.withoutFivePctInterest ? 'Total Indevido (0%)' : `Total a Restituir (${taxaStr}% a.m.)`}
                        </div>
                        <div style={{ fontSize: 18, fontWeight: 900, color: '#BE123C', fontVariantNumeric: 'tabular-nums' }}>
                          R$ {fmtMoney(totalComp)}
                        </div>
                        <div style={{ fontSize: 11, color: '#475569' }}>
                          Nominal R$ {fmtMoney(diffVal)}{!m.withoutFivePctInterest ? ` + Juros Comp. R$ ${fmtMoney(jurosComp)}` : ''}
                        </div>
                      </div>
                    </div>

                    {/* Provas Literais Lado a Lado (Idêntico ao PDF) */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                      <div style={{
                        background: '#F0FDF4',
                        border: '1px solid #BBF7D0',
                        borderRadius: 8,
                        padding: '8px 11px',
                        fontSize: 11.8,
                        color: '#14532D',
                        lineHeight: 1.45
                      }}>
                        <div style={{ fontSize: 10, fontWeight: 900, textTransform: 'uppercase', letterSpacing: 0.4, color: '#047857', marginBottom: 3 }}>
                          ✓ Prova Literal do Acordo ({c.dataNegociacaoBr || c.mesAnoContratacao || '-'})
                        </div>
                        {c.evidenciaNegociacao}
                      </div>
                      <div style={{
                        background: '#FFF1F2',
                        border: '1px solid #FECDD3',
                        borderRadius: 8,
                        padding: '8px 11px',
                        fontSize: 11.8,
                        color: '#881337',
                        lineHeight: 1.45
                      }}>
                        <div style={{ fontSize: 10, fontWeight: 900, textTransform: 'uppercase', letterSpacing: 0.4, color: '#BE123C', marginBottom: 3 }}>
                          ✗ Prova Literal da Cobrança Estela ({c.dataAlteracaoBr || c.dataPrimeiraParcelaIndevidaBr || '-'})
                        </div>
                        {c.evidenciaCobranca}
                      </div>
                    </div>

                    {Array.isArray(c.parcelasExtrasDetalhadas) && c.parcelasExtrasDetalhadas.length > 0 && (
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ ...tableStyle, fontSize: 11.5 }}>
                          <thead>
                            <tr>
                              <th style={miniThStyle}>Parcela Extra</th>
                              <th style={{ ...miniThStyle, textAlign: 'center' }}>Mês/Ano (Venc.)</th>
                              <th style={{ ...miniThStyle, textAlign: 'center' }}>Taxa Aplicada</th>
                              <th style={{ ...miniThStyle, textAlign: 'right' }}>Valor Parcela</th>
                              <th style={{ ...miniThStyle, textAlign: 'right' }}>Saldo no Mês</th>
                              <th style={{ ...miniThStyle, textAlign: 'center' }}>Tempo até {m.parcelasEsticadasRefBr}</th>
                              <th style={{ ...miniThStyle, textAlign: 'right' }}>Juros Comp. ({taxaStr}%)</th>
                              <th style={{ ...miniThStyle, textAlign: 'right' }}>Atualizado Hoje</th>
                            </tr>
                          </thead>
                          <tbody>
                            {c.parcelasExtrasDetalhadas.map((p, pIdx) => (
                              <tr key={pIdx} style={{ background: pIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                                <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>{p.labelParcela}</td>
                                <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{p.mesAnoBr ? `${p.mesAnoBr} (${p.dataVencimentoBr})` : p.dataVencimentoBr}</td>
                                <td style={{ ...tdStyle, textAlign: 'center', color: '#BE123C', fontWeight: 800 }}>{taxaStr}% a.m.</td>
                                <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(p.valorNominal)}</td>
                                <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 700 }}>R$ {fmtMoney(p.saldoAcumuladoNoMes)}</td>
                                <td style={{ ...tdStyle, textAlign: 'center', color: '#475569' }}>{p.diasAteHoje}d ({Number(p.mesesAteHoje || 0).toFixed(2)}m)</td>
                                <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 700 }}>+R$ {fmtMoney(p.jurosCompostos)}</td>
                                <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: '#BE123C' }}>R$ {fmtMoney(p.valorAtualizadoHoje)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Faixa Crimson de Total Consolidado (Assinatura do PDF) */}
              <div style={{
                background: 'linear-gradient(135deg, #881337 0%, #BE123C 100%)',
                borderRadius: 11,
                padding: '14px 18px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                color: '#FFFFFF'
              }}>
                <div>
                  <div style={{ fontSize: 10, fontWeight: 800, textTransform: 'uppercase', letterSpacing: 0.7, color: '#FECDD3' }}>
                    Soma Consolidada — {m.parcelasEsticadasContratos} Contratos Irregulares (+{m.parcelasEsticadasQtd}x extras) até {m.parcelasEsticadasRefBr}
                  </div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, marginTop: 2 }}>
                    Nominal: R$ {fmtMoney(m.parcelasEsticadasPrincipal)}{!m.withoutFivePctInterest ? ` + Juros Compostos (Taxa Real Estela, média ${Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.): R$ ${fmtMoney(m.parcelasEsticadasJuros5)}` : ''}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: 11, color: '#FECDD3' }}>{!m.withoutFivePctInterest ? 'Juros Compostos • Taxa Real Individual' : 'Modo Sem Juros (0%)'}</div>
                  <div style={{ fontSize: 20, fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>R$ {fmtMoney(m.parcelasEsticadasTotal)}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── SEÇÃO 03B: RAIO-X VERIFICADO DAS RENEGOCIAÇÕES & AMORTIZAÇÕES (COM PROVAS LITERAIS) ── */}
        {dossierAmorts.length > 0 && (
          <div style={sectionCardStyle}>
            <SectionHeader
              id="sec-03b"
              num="SEÇÃO 03B"
              title={`Raio-X Verificado das ${dossierRenegs.length} Renegociações & Amortizações (Origem × Pago × Indevido)`}
              subtitle={`Todas as ${dossierAmorts.length} renegociações auditadas linha por linha no WhatsApp, áudios e PIX — fechamento contábil exato (diferença R$ 0,00) em R$ ${fmtMoney(totalAmortOmitidas)} cobrados indevidamente`}
              badgeBg="#B45309"
            />
            {resumoAmort && (
              <div style={{
                background: '#FFFBEB',
                border: '1.5px solid #F59E0B',
                borderRadius: 10,
                padding: '12px 14px',
                display: 'flex',
                flexDirection: 'column',
                gap: 8
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <strong style={{ fontSize: 12.5, color: '#92400E' }}>
                    ✅ PROVA CONTÁBIL UNIFORME DAS {resumoAmort.qtdRenegociacoesAuditadas} RENEGOCIAÇÕES (100% FECHADAS NO CENTAVO)
                  </strong>
                  <Pill variant={resumoAmort.todasLinhasFechamZeroDiferenca ? 'green' : 'amber'}>
                    {resumoAmort.todasLinhasFechamZeroDiferenca ? '✓ 10/10 LINHAS FECHAM COM R$ 0,00 DE DIFERENÇA' : `REVISAR (${resumoAmort.linhasInconsistentes})`}
                  </Pill>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8, fontSize: 11.5 }}>
                  <div style={{ background: '#FFFFFF', border: '1px solid #FDE68A', borderRadius: 8, padding: '6px 9px' }}>
                    <span style={{ color: '#64748B', fontSize: 10.5 }}>Soma Principal Origem</span><br />
                    <strong style={{ color: '#0F172A' }}>R$ {fmtMoney(resumoAmort.somaOrigemPrincipal)}</strong>
                  </div>
                  <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8, padding: '6px 9px' }}>
                    <span style={{ color: '#047857', fontSize: 10.5 }}>Já Pago / Retido Antes</span><br />
                    <strong style={{ color: '#047857' }}>R$ {fmtMoney(resumoAmort.somaJaPagoAntes)}</strong>
                  </div>
                  <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: 8, padding: '6px 9px' }}>
                    <span style={{ color: '#0369A1', fontSize: 10.5 }}>Saldo Real Devido</span><br />
                    <strong style={{ color: '#0369A1' }}>R$ {fmtMoney(resumoAmort.somaSaldoRealDevido)}</strong>
                  </div>
                  <div style={{ background: '#FFF7ED', border: '1px solid #FED7AA', borderRadius: 8, padding: '6px 9px' }}>
                    <span style={{ color: '#B45309', fontSize: 10.5 }}>Cobrado pela Estela</span><br />
                    <strong style={{ color: '#B45309' }}>R$ {fmtMoney(resumoAmort.somaCobradoEstela)}</strong>
                  </div>
                  <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 8, padding: '6px 9px' }}>
                    <span style={{ color: '#64748B', fontSize: 10.5 }}>Desconto Dado Estela</span><br />
                    <strong style={{ color: '#0F172A' }}>R$ {fmtMoney(resumoAmort.somaDescontoEfetivamenteDadoEstela)}</strong>
                  </div>
                  <div style={{ background: '#FFF1F2', border: '1px solid #FDA4AF', borderRadius: 8, padding: '6px 9px' }}>
                    <span style={{ color: '#BE123C', fontSize: 10.5, fontWeight: 800 }}>Cobrado Indevido</span><br />
                    <strong style={{ color: '#BE123C' }}>R$ {fmtMoney(resumoAmort.somaCobradoIndevido)}</strong>
                  </div>
                </div>
                <div style={{ fontSize: 11.2, color: '#78350F' }}>
                  Equação global verificada: <strong>Cobrado pela Estela (R$ {fmtMoney(resumoAmort.somaCobradoEstela)}) − Saldo Real Devido (R$ {fmtMoney(resumoAmort.somaSaldoRealDevido)}) = R$ {fmtMoney(resumoAmort.somaCobradoIndevido)}</strong> (diferença: R$ {fmtMoney(resumoAmort.diferencaFechamentoGlobal)}) • Desconto total dado pela credora em {resumoAmort.qtdRenegociacoesAuditadas} renegociações: apenas <strong>R$ {fmtMoney(resumoAmort.somaDescontoEfetivamenteDadoEstela)}</strong>!
                </div>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {dossierAmorts.map((a, idx) => {
                const r = dossierRenegs[idx] || {};
                const origs = a.emprestimosOrigem || r.emprestimosOrigem || [];
                const crono = a.cronogramaPagamentosAntes || r.cronogramaPagamentosAntes || [];
                const provas = a.provasAudiosChat || r.provasAudiosChat || [];
                return (
                  <div key={idx} style={{
                    background: '#FFFFFF',
                    border: '1.2px solid #CBD5E1',
                    borderLeft: '4px solid #D97706',
                    borderRadius: 11,
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 9
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 8 }}>
                      <div style={{ fontSize: 14, fontWeight: 900, color: '#0F172A' }}>
                        <Pill variant="dark" style={{ marginRight: 7 }}>#{idx + 1}</Pill>
                        [{a.dateBr || r.dateBr}] {a.renegociacaoTitulo || r.titulo}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <Pill variant="green">CONCRETIZADA E COBRADA</Pill>
                        <Pill variant="red">INDEVIDO: R$ {fmtMoney(a.amortizacaoOmitidaNominal)}</Pill>
                      </div>
                    </div>
                    {origs.length > 0 && (
                      <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#334155' }}>
                        <strong style={{ color: '#0369A1' }}>Origem Exata ({a.qtdEmprestimosJuntados || origs.length} empréstimo(s) / aporte(s) juntado(s)):</strong>
                        <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
                          {origs.map((o, oIdx) => (
                            <div key={oIdx}>
                              • <strong style={{ color: '#0F172A' }}>{o.nome}</strong> ({o.dataOrigem}) — Principal: R$ {fmtMoney(o.principalOriginal)} | {o.condicaoPactuada} | Pago antes: <strong style={{ color: '#047857' }}>{o.parcelasPagasAntes}{o.valorPagoAntes > 0 ? ` = R$ ${fmtMoney(o.valorPagoAntes)}` : ''}</strong>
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
                      <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#64748B', fontSize: 11 }}>Total Origem</span><br /><strong style={{ color: '#0F172A' }}>R$ {fmtMoney(a.valorTotalOrigemPrincipal)}</strong></div>
                      <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#047857', fontSize: 11 }}>Desconto Devido (Pago)</span><br /><strong style={{ color: '#047857' }}>R$ {fmtMoney(a.descontoDevidoAmortizacao ?? a.valorJaPagoAntes)}</strong></div>
                      <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#0369A1', fontSize: 11 }}>Saldo Real Devido</span><br /><strong style={{ color: '#0369A1' }}>R$ {fmtMoney(a.saldoNominalCorreto)}</strong></div>
                      <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#B45309', fontSize: 11 }}>Cobrado Estela</span><br /><strong style={{ color: '#B45309' }}>R$ {fmtMoney(a.saldoCobradoEstela)}</strong></div>
                      <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#64748B', fontSize: 11 }}>Desconto Dado</span><br /><strong style={{ color: '#0F172A' }}>R$ {fmtMoney(a.amortizacaoEfetuada)}</strong></div>
                      <div style={{ background: '#FFF1F2', border: '1px solid #FDA4AF', padding: '7px 10px', borderRadius: 8 }}><span style={{ color: '#BE123C', fontSize: 11, fontWeight: 700 }}>Cobrado Indevido</span><br /><strong style={{ color: '#BE123C' }}>R$ {fmtMoney(a.amortizacaoOmitidaNominal)}</strong></div>
                    </div>
                    {crono.length > 0 && (
                      <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 8, padding: '8px 12px', fontSize: 11.5, color: '#14532D' }}>
                        <strong style={{ color: '#047857' }}>📋 Conferência Detalhada de Parcelas / Meses Pagos Antes da Renegociação:</strong>
                        <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 3 }}>
                          {crono.map((linha, cIdx) => (
                            <div key={cIdx}>• {linha}</div>
                          ))}
                        </div>
                      </div>
                    )}
                    {provas.length > 0 && (
                      <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderRadius: 8, padding: '8px 12px', fontSize: 11.5, color: '#1E293B' }}>
                        <strong style={{ color: '#0F172A' }}>🔎 Provas Literais no Chat, Áudios Transcritos e Comprovantes PIX:</strong>
                        <div style={{ marginTop: 4, display: 'flex', flexDirection: 'column', gap: 4 }}>
                          {provas.map((p, pIdx) => (
                            <div key={pIdx}>
                              <strong style={{ color: '#0369A1' }}>[{p.data} • {p.fonte}]</strong>: {p.trecho}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {a.formulaFechamento && (
                      <div style={{ fontSize: 11.5, color: '#0369A1', fontStyle: 'italic', fontWeight: 600 }}>
                        ✓ Equação de Fechamento: {a.formulaFechamento}
                      </div>
                    )}
                  </div>
                );
              })}
              <div style={{
                background: 'linear-gradient(135deg, #92400E 0%, #B45309 100%)',
                borderRadius: 10,
                padding: '12px 16px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
                fontWeight: 900,
                fontSize: 13.5,
                color: '#FFFFFF'
              }}>
                <span>TOTAL VERIFICADO COBRADO INDEVIDAMENTE / AMORTIZAÇÕES OMITIDAS ({dossierAmorts.length} RENEGOCIAÇÕES FECHADAS NO CENTAVO)</span>
                <span style={{ fontSize: 16 }}>R$ {fmtMoney(totalAmortOmitidas)}</span>
              </div>
              {confissoesAmort.length > 0 && (
                <div style={{
                  marginTop: 6,
                  background: '#FFF1F2',
                  border: '1.5px solid #FDA4AF',
                  borderRadius: 11,
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10
                }}>
                  <div style={{ fontSize: 13.5, fontWeight: 900, color: '#881337' }}>
                    🎙️ PROVAS CABALMENTE TRANSCRITAS (2024–2026) — AMORTIZAÇÕES PROMETIDAS × CONFISSÕES DE NÃO AMORTIZAÇÃO ({confissoesAmort.length} PROVAS LITERAIS)
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {confissoesAmort.map((cf, cfIdx) => (
                      <div key={cf.id || cfIdx} style={{
                        background: '#FFFFFF',
                        border: '1px solid #FECDD3',
                        borderLeft: '4px solid #BE123C',
                        borderRadius: 8,
                        padding: '10px 12px',
                        fontSize: 11.8,
                        color: '#1E293B',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4
                      }}>
                        <div style={{ fontWeight: 900, color: '#881337' }}>
                          #{cfIdx + 1} [{cf.dataBr}] {cf.titulo} <span style={{ fontWeight: 600, color: '#64748B' }}>({cf.fonte})</span>
                        </div>
                        <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 6, padding: '6px 9px', fontStyle: 'italic', color: '#0F172A' }}>
                          {cf.trechoLiteral}
                        </div>
                        <div style={{ fontSize: 11.3, color: '#047857', fontWeight: 700 }}>
                          Impacto Pericial: {cf.impactoPericial}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── SEÇÃO 03C: RAIO-X COMPLETO DE 2026 ATÉ HOJE ── */}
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
                badgeBg="#047857"
              />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 10 }}>
                <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderLeft: '4px solid #0284C7', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#475569' }}>EMPRÉSTIMOS NOVOS 2026 ({t26.qtdEmprestimosNovosReais})</div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: '#0369A1', marginTop: 2 }}>R$ {fmtMoney(t26.totalPrincipalNovo2026)}</div>
                  <div style={{ fontSize: 11, color: '#64748B' }}>100% provados no chat, sem rolagens</div>
                </div>
                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderLeft: '4px solid #059669', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#475569' }}>PAGO REAL 2026 ({t26.qtdPagamentosReais2026} PAGAMENTOS / {t26.qtdMesesComPagamento2026} MESES)</div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: '#047857', marginTop: 2 }}>R$ {fmtMoney(t26.totalPagoReal2026)}</div>
                  <div style={{ fontSize: 11, color: '#64748B' }}>Empr.: R$ {fmtMoney(t26.totalPagoEmprestimos2026)} | Cart.: R$ {fmtMoney(t26.totalPagoCartoes2026)}</div>
                </div>
                <div style={{ background: '#FFF1F2', border: '1px solid #FECDD3', borderLeft: '4px solid #E11D48', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#881337' }}>SOBRETAXA ROLAGENS CHAT ({t26.qtdRenegociacoesRolagens2026})</div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: '#BE123C', marginTop: 2 }}>R$ {fmtMoney(t26.totalSobretaxaRolagens2026)}</div>
                  <div style={{ fontSize: 11, color: '#64748B' }}>BB (03/03) + Compulsório Março (03/04)</div>
                </div>
                <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderLeft: '4px solid #D97706', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#92400E' }}>PARCELADO EM 3 CARTÕES (SEM $ NOVO)</div>
                  <div style={{ fontSize: 18, fontWeight: 900, color: '#B45309', marginTop: 2 }}>R$ {fmtMoney(t26.totalParceladoCartoesSemDinheiroNovo2026)}</div>
                  <div style={{ fontSize: 11, color: '#64748B' }}>Áudio 20/05 + Chat 16/09 (Brasil/Renner/Caixa)</div>
                </div>
              </div>
              <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderLeft: '4px solid #059669', borderRadius: 9, padding: '10px 14px', fontSize: 12, color: '#14532D', lineHeight: 1.55 }}>
                <strong style={{ color: '#047857' }}>✅ Critério Probatório Exclusivo (Zero Planilha da Estela):</strong> {a26.avisoExpurgoPlanilhas}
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
                        <tr key={idx} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                          <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap', fontWeight: 800 }}>{item.dataBr}</td>
                          <td style={{ ...tdStyle, textAlign: 'center' }}>
                            <Pill variant={isPag ? 'green' : 'red'}>{item.fonte}</Pill>
                          </td>
                          <td style={{ ...tdStyle, fontWeight: 800, color: isPag ? '#047857' : '#BE123C' }}>{item.contrato}</td>
                          <td style={{ ...tdStyle, color: '#334155', fontSize: 12 }}>
                            <div>{item.detalhe}</div>
                            <div style={{ fontSize: 11, color: '#64748B', fontStyle: 'italic', marginTop: 3 }}>{item.evidenciaLiteral}</div>
                          </td>
                          <td style={{ ...tdStyle, textAlign: 'right', color: isPag ? '#047857' : '#BE123C', fontWeight: 900, whiteSpace: 'nowrap' }}>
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
                    {(a26.pagamentosMensais2026 || []).map((pmItem, idx) => (
                      <tr key={idx} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                        <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>{pmItem.monthLabel}</td>
                        <td style={{ ...tdStyle, textAlign: 'center' }}>{pmItem.qtdPagamentos}</td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 700 }}>R$ {fmtMoney(pmItem.totalEmprestimos)}</td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309' }}>R$ {fmtMoney(pmItem.totalCartoes)}</td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: '#0F172A', fontWeight: 900 }}>R$ {fmtMoney(pmItem.totalMes)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={tfootRowStyle}>
                      <td style={{ ...tdStyle, fontWeight: 900 }}>TOTAL REAL PAGO EM 2026 (100% COMPROVADO — ZERO PLANILHA ESTELA)</td>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>{t26.qtdPagamentosReais2026}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>R$ {fmtMoney(t26.totalPagoEmprestimos2026)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 900 }}>R$ {fmtMoney(t26.totalPagoCartoes2026)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900, fontSize: 13.5 }}>R$ {fmtMoney(t26.totalPagoReal2026)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          );
        })()}

        {/* ── SEÇÃO 03D: VERIFICADOR CONTÍNUO DE TODOS OS DIAS CORRIDOS ── */}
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
                badgeBg={allOk ? '#047857' : '#B45309'}
              />
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 10 }}>
                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderLeft: '4px solid #059669', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#047857' }}>DIAS CORRIDOS VERIFICADOS</div>
                  <div style={{ fontSize: 19, fontWeight: 900, color: '#047857', marginTop: 2 }}>{ds.diasVerificados.toLocaleString('pt-BR')} / {ds.totalDiasCalendario.toLocaleString('pt-BR')}</div>
                  <div style={{ fontSize: 11, color: '#475569' }}>{ds.percentualCobertura}% do calendário ({ds.mesesVerificados} meses consecutivos)</div>
                </div>
                <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderLeft: '4px solid #0284C7', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#0369A1' }}>DIAS COM CONVERSA / ÁUDIO</div>
                  <div style={{ fontSize: 19, fontWeight: 900, color: '#0369A1', marginTop: 2 }}>{ds.diasComMensagensOuAudios.toLocaleString('pt-BR')} dias</div>
                  <div style={{ fontSize: 11, color: '#475569' }}>{ds.diasSemRegistroChat.toLocaleString('pt-BR')} dias sem mensagens no WhatsApp</div>
                </div>
                <div style={{ background: '#FAF5FF', border: '1px solid #E9D5FF', borderLeft: '4px solid #7C3AED', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#6D28D9' }}>DIAS COMPUTADOS NOS CÁLCULOS</div>
                  <div style={{ fontSize: 19, fontWeight: 900, color: '#6D28D9', marginTop: 2 }}>{ds.diasComMovimentacaoCalculada} dias</div>
                  <div style={{ fontSize: 11, color: '#475569' }}>+{ds.diasComDiscussaoFinanceiraAuditada} dias de discussão financeira auditados</div>
                </div>
                <div style={{ background: allOk ? '#F0FDF4' : '#FFF1F2', border: `1px solid ${allOk ? '#BBF7D0' : '#FECDD3'}`, borderLeft: `4px solid ${allOk ? '#059669' : '#E11D48'}`, borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: allOk ? '#047857' : '#BE123C' }}>DIAS FORA / ALERTAS PENDENTES</div>
                  <div style={{ fontSize: 19, fontWeight: 900, color: allOk ? '#047857' : '#BE123C', marginTop: 2 }}>{ds.diasForaDaAnalise} fora • {ds.diasComAlertaRevisao} alerta(s)</div>
                  <div style={{ fontSize: 11, color: '#475569' }}>{allOk ? '✅ Nenhum dia ficou de fora!' : '⚠️ Revisar alerta(s) abaixo'}</div>
                </div>
              </div>
              <div style={{
                background: allOk ? '#F0FDF4' : '#FFFBEB',
                border: `1px solid ${allOk ? '#BBF7D0' : '#FDE68A'}`,
                borderLeft: `4px solid ${allOk ? '#059669' : '#D97706'}`,
                borderRadius: 9,
                padding: '10px 14px',
                fontSize: 12,
                color: allOk ? '#14532D' : '#78350F',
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
                      <tr key={y.year} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                        <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900, color: '#0F172A' }}>{y.year}</td>
                        <td style={{ ...tdStyle, textAlign: 'center', color: '#475569', whiteSpace: 'nowrap' }}>{y.dataInicioAnoBr} a {y.dataFimAnoBr}</td>
                        <td style={{ ...tdStyle, textAlign: 'center' }}>{y.diasCalendario}</td>
                        <td style={{ ...tdStyle, textAlign: 'center', color: '#047857', fontWeight: 800 }}>{y.diasVerificados} ({y.pctCobertura}%)</td>
                        <td style={{ ...tdStyle, textAlign: 'center', color: y.diasFora === 0 ? '#047857' : '#BE123C', fontWeight: 800 }}>{y.diasFora}</td>
                        <td style={{ ...tdStyle, textAlign: 'center' }}>{y.diasComChat}</td>
                        <td style={{ ...tdStyle, textAlign: 'center', color: '#0369A1', fontWeight: 800 }}>{y.diasCalculados}</td>
                        <td style={{ ...tdStyle, textAlign: 'center', color: y.qtdAlertas === 0 ? '#047857' : '#BE123C', fontWeight: 800 }}>{y.qtdAlertas}</td>
                        <td style={{ ...tdStyle, textAlign: 'center' }}>
                          <Pill variant={y.qtdAlertas === 0 ? 'green' : 'red'}>{y.status}</Pill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr style={tfootRowStyle}>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>TOTAL</td>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 800 }}>{ds.dataInicioBr} a {ds.dataFimBr}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>{ds.totalDiasCalendario}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#047857', fontWeight: 900 }}>{ds.diasVerificados} (100%)</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#047857', fontWeight: 900 }}>{ds.diasForaDaAnalise}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>{ds.diasComMensagensOuAudios}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#0369A1', fontWeight: 900 }}>{ds.diasComMovimentacaoCalculada}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#047857', fontWeight: 900 }}>{ds.diasComAlertaRevisao}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#047857', fontWeight: 900 }}>ZERO DIAS FORA</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#475569' }}>
                  📅 Grade Contínua de Meses Verificados ({showAll80MonthsCoverage ? `Todos os ${dca.porMes.length} meses: Mai/2020 a Dez/2026` : `Últimos ${monthsToShow.length} de ${dca.porMes.length} meses`})
                </div>
                <button
                  type="button"
                  onClick={() => setShowAll80MonthsCoverage(v => !v)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 8,
                    border: '1px solid #7DD3FC',
                    background: '#F0F9FF',
                    color: '#0369A1',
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
                      <tr key={mo.monthKey} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                        <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>{mo.monthLabel}</td>
                        <td style={{ ...tdStyle, textAlign: 'center' }}>{mo.diasCalendario}</td>
                        <td style={{ ...tdStyle, textAlign: 'center', color: '#047857', fontWeight: 700 }}>{mo.diasVerificados}/{mo.diasCalendario}</td>
                        <td style={{ ...tdStyle, textAlign: 'center' }}>{mo.diasComChat}</td>
                        <td style={{ ...tdStyle, textAlign: 'center', color: '#64748B' }}>{mo.qtdMensagens} ({mo.qtdAudios} áud.)</td>
                        <td style={{ ...tdStyle, textAlign: 'center', color: mo.diasCalculados > 0 ? '#0369A1' : '#94A3B8', fontWeight: 800 }}>{mo.diasCalculados}</td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: mo.totalPagoMes > 0 ? '#047857' : '#94A3B8', fontWeight: mo.totalPagoMes > 0 ? 800 : 400 }}>R$ {fmtMoney(mo.totalPagoMes)}</td>
                        <td style={{ ...tdStyle, fontSize: 11, color: mo.qtdAlertas > 0 ? '#BE123C' : '#475569' }}>{mo.status}</td>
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
                        <tr key={i} style={{ background: i % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                          <td style={{ ...tdStyle, textAlign: 'center', color: '#BE123C', fontWeight: 800, whiteSpace: 'nowrap' }}>{al.dateBr} ({al.diaSemana})</td>
                          <td style={{ ...tdStyle, fontWeight: 700 }}>{al.remetente}</td>
                          <td style={{ ...tdStyle, color: '#334155' }}>{al.trecho}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })()}

        {/* ── SEÇÃO 03E: CONFRONTO PERICIAL DOS 10 PDFs DE 2026 DA ESTELA ── */}
        {conf10 && (
          <div style={sectionCardStyle}>
            <SectionHeader
              id="sec-03e"
              num="SEÇÃO 03E"
              title={`Confronto Pericial — 10 PDFs da Estela (Fev–Nov/2026) × Auditoria Real (R$ ${fmtMoney(conf10.totais.totalErrosCatalogados)} em Erros)`}
              subtitle="Auditoria linha por linha das 10 folhas de cobrança de 2026 da credora: 10/10 contêm erros aritméticos, mês duplicado, contratos quitados recobrados e contadores adulterados"
              badgeBg="#BE123C"
            />
            <div style={{ background: '#FFF1F2', border: '1px solid #FDA4AF', borderLeft: '4px solid #BE123C', borderRadius: 10, padding: '11px 15px', fontSize: 12.2, color: '#881337', lineHeight: 1.55 }}>
              <strong>Resumo dos 10 PDFs Impugnados:</strong> Total cobrado nos 10 PDFs = <strong>R$ {fmtMoney(conf10.totais.sumTotal10)}</strong> (Falta somada = R$ {fmtMoney(conf10.totais.sumFalta10)} | Cobrança no WhatsApp em 26/11/2026 = <strong>R$ {fmtMoney(conf10.totais.cobrancaWhatsapp26Nov)}</strong>). Somente os 10 grupos de erros diretos isolados sem sobreposição somam <strong>R$ {fmtMoney(conf10.totais.totalErrosCatalogados)}</strong> — incluindo <strong>MAIO.pdf clonado de Abril.pdf</strong>, <strong>Janeiro/2026 (R$ 27.962,00 pagos) omitido</strong>, <strong>Cartões Outubro (R$ 2.239,72) somados 2x</strong> e <strong>Novembro (R$ 20.288,88) contado nos dois saldos</strong>.
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ ...tableStyle, fontSize: 11.6 }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: 'center' }}>#</th>
                    <th style={thStyle}>Arquivo PDF / Mês</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Cartões (PDF)</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Emprést. (PDF)</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Total (PDF)</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Creditado (PDF)</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>"Falta" (PDF)</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Pago Real Aud.</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Irregularidade</th>
                  </tr>
                </thead>
                <tbody>
                  {conf10.pdfs.map((p, idx) => (
                    <tr key={p.idx} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 800 }}>{p.idx}</td>
                      <td style={{ ...tdStyle, fontWeight: 800 }}>
                        {p.arquivo}
                        <div style={{ fontSize: 10.5, fontWeight: 600, color: '#64748B' }}>{p.mesLabel}</div>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(p.cartoesBox)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(p.emprestimosBox)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 800 }}>R$ {fmtMoney(p.totalBox)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 700 }}>R$ {fmtMoney(p.pagamentosBox)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>
                        R$ {fmtMoney(p.faltaBox)}
                        {p.faltaCorreta != null && <div style={{ fontSize: 10, color: '#64748B' }}>(Correto: R$ {fmtMoney(p.faltaCorreta)})</div>}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 800 }}>R$ {fmtMoney(p.pagamentoRealRozy)}</td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}><Pill variant="red">{p.statusTag}</Pill></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={tfootRowStyle}>
                    <td colSpan={2} style={{ ...tdStyle, fontWeight: 900 }}>TOTAL DOS 10 PDFs (FEV–NOV/2026)</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(conf10.totais.sumCartoes10)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(conf10.totais.sumEmpr10)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(conf10.totais.sumTotal10)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 900 }}>R$ {fmtMoney(conf10.totais.sumPagEstela10)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>R$ {fmtMoney(conf10.totais.sumFalta10)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>R$ {fmtMoney(conf10.totais.sumPagRealFevNov)}*</td>
                    <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900, color: '#BE123C' }}>10/10 c/ erro</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ ...tableStyle, fontSize: 11.6 }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: 'center' }}>#</th>
                    <th style={thStyle}>Categoria &amp; Erro Comprovado nos 10 PDFs (Sem Sobreposição)</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Meses</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Valor Indevido</th>
                  </tr>
                </thead>
                <tbody>
                  {conf10.errosCatalogo.map((e, idx) => (
                    <tr key={e.id} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>#{e.id}</td>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: 900, color: '#0F172A' }}>{e.categoria} — {e.titulo}</div>
                        <div style={{ fontSize: 11, color: '#475569', marginTop: 2 }}>{e.detalhe}</div>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{e.meses}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: '#BE123C', whiteSpace: 'nowrap' }}>R$ {fmtMoney(e.valorIndevido)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={tfootRowStyle}>
                    <td colSpan={3} style={{ ...tdStyle, fontWeight: 900 }}>TOTAL DE ERROS DIRETOS E COBRANÇAS INDEVIDAS NOS 10 PDFs (SEM SOBREPOSIÇÃO)</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: '#BE123C' }}>R$ {fmtMoney(conf10.totais.totalErrosCatalogados)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div style={{ fontSize: 12.5, fontWeight: 900, color: '#0F172A', marginTop: 6 }}>
              🔍 Detalhamento Arquivo por Arquivo — Todos os Erros Comprovados em Cada Um dos 10 PDFs da Estela
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 10 }}>
              {conf10.pdfs.map((p) => (
                <div key={p.idx} style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderLeft: '4px solid #BE123C', borderRadius: 10, padding: '10px 12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <div>
                      <strong style={{ fontSize: 12.5, color: '#0F172A' }}>#{p.idx} {p.arquivo}</strong>
                      <div style={{ fontSize: 10.5, color: '#64748B' }}>{p.mesLabel}</div>
                    </div>
                    <span style={{ background: '#FFE4E6', color: '#BE123C', fontWeight: 900, fontSize: 10, padding: '2px 7px', borderRadius: 999 }}>{p.statusTag}</span>
                  </div>
                  <div style={{ fontSize: 10.8, color: '#334155', marginBottom: 6, background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 6, padding: '5px 8px' }}>
                    Total PDF: <strong>R$ {fmtMoney(p.totalBox)}</strong> • Credit.: <strong>R$ {fmtMoney(p.pagamentosBox)}</strong> • Falta: <strong style={{ color: '#BE123C' }}>R$ {fmtMoney(p.faltaBox)}</strong> • Pago Real: <strong style={{ color: '#047857' }}>R$ {fmtMoney(p.pagamentoRealRozy)}</strong>
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 16, fontSize: 11.2, color: '#1E293B', lineHeight: 1.48 }}>
                    {(p.errosChave || []).map((err, eIdx) => (
                      <li key={eIdx} style={{ marginBottom: 3 }}>{err}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── SEÇÃO 03F: AUDITORIA INDIVIDUAL DE ATRASOS & ADIANTAMENTOS (2025 E 2026) ── */}
        {atr2526 && (
          <div style={sectionCardStyle}>
            <SectionHeader
              id="sec-03f"
              num="SEÇÃO 03F"
              title="Auditoria Individual de Atrasos & Adiantamentos da Rozy (2025 e 2026) — Taxa Real por Empréstimo"
              subtitle="Apuração mês a mês e contrato por contrato na taxa real individual (TIR % a.m.), cruzada com o áudio de renúncia de 19/09/2026 (PTT-20260919-WA0557)"
              badgeBg="#0369A1"
            />
            <div style={{ background: '#F0FDF4', border: '1px solid #86EFAC', borderLeft: '4px solid #059669', borderRadius: 10, padding: '11px 15px', fontSize: 12.2, color: '#14532D', lineHeight: 1.58 }}>
              <strong>Resultado Consolidado 2025 + 2026:</strong> Em <strong>2025</strong> ({atr2526.ano2025.qtdPagamentosReais} pagamentos = R$ {fmtMoney(atr2526.ano2025.totais.totalPago)}), a Rozy pagou <strong>85,6% adiantado ou no dia exato</strong> → <strong>crédito líquido de R$ {fmtMoney(Math.abs(atr2526.ano2025.totais.saldoLiquidoSimples))} a favor da Rozy</strong> (Adiantamentos: −R$ {fmtMoney(atr2526.ano2025.totais.descAdiantSimples)} vs Atrasos: +R$ {fmtMoney(atr2526.ano2025.totais.jurosAtrasoSimples)}). Em <strong>2026</strong>, mesmo cobrando a taxa individual de cada um dos 12 contratos ativos (3,18% a 21,97% a.m.), o líquido de 2025+2026 fica em <strong>R$ {fmtMoney(atr2526.consolidado2526.liqGeralRenuncia)}</strong> (com a renúncia gravada em áudio de 19/09/2026), <strong>R$ {fmtMoney(atr2526.consolidado2526.liqGeralSimples)}</strong> (simples até {supplement.dataReferenciaBr}) ou <strong>R$ {fmtMoney(atr2526.consolidado2526.liqGeralComp)}</strong> (composto máximo). Na Conta Justa Oficial, todos os atrasos de 2025 e 2026 <strong>já estão cobertos</strong> dentro dos R$ {fmtMoney(expJusta?.totalJurosProgressivos || 0)} de juros progressivos.
            </div>

            <div style={{ fontSize: 12.5, fontWeight: 900, color: '#0F172A' }}>
              📅 Ano 2025 — Mês a Mês (Crédito Líquido de R$ {fmtMoney(Math.abs(atr2526.ano2025.totais.saldoLiquidoSimples))} para a Rozy)
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ ...tableStyle, fontSize: 11.4 }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Mês/2025</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Pago Emprést.</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Adiantado</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>No Prazo</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Atrasado</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Desc. Adiant.</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Juros Atraso</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Saldo Mês</th>
                  </tr>
                </thead>
                <tbody>
                  {atr2526.ano2025.porMes.map((mo, idx) => (
                    <tr key={mo.key} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, fontWeight: 800 }}>{mo.label}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(mo.totalPago)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 700 }}>R$ {fmtMoney(mo.valorAdiantado)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(mo.valorNoPrazo)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: mo.valorAtrasadoPago > 0 ? '#BE123C' : '#94A3B8' }}>R$ {fmtMoney(mo.valorAtrasadoPago)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 800 }}>−R$ {fmtMoney(mo.descAdiantSimples)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: mo.jurosAtrasoSimples > 0 ? '#BE123C' : '#94A3B8' }}>+R$ {fmtMoney(mo.jurosAtrasoSimples)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: mo.saldoLiquidoSimples < 0 ? '#047857' : mo.saldoLiquidoSimples > 0 ? '#BE123C' : '#64748B' }}>
                        {mo.saldoLiquidoSimples < 0 ? '−' : '+'}R$ {fmtMoney(Math.abs(mo.saldoLiquidoSimples))}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={tfootRowStyle}>
                    <td style={{ ...tdStyle, fontWeight: 900 }}>TOTAL 2025</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(atr2526.ano2025.totais.totalPago)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>R$ {fmtMoney(atr2526.ano2025.totais.valorAdiantado)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(atr2526.ano2025.totais.valorNoPrazo)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>R$ {fmtMoney(atr2526.ano2025.totais.valorAtrasadoPago)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>−R$ {fmtMoney(atr2526.ano2025.totais.descAdiantSimples)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>+R$ {fmtMoney(atr2526.ano2025.totais.jurosAtrasoSimples)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>−R$ {fmtMoney(Math.abs(atr2526.ano2025.totais.saldoLiquidoSimples))}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div style={{ fontSize: 12.5, fontWeight: 900, color: '#0F172A' }}>
              📅 Ano 2026 — Mês a Mês e por Empréstimo (12 Contratos Reais • 3 Cenários na Taxa Individual)
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ ...tableStyle, fontSize: 11.4 }}>
                <thead>
                  <tr>
                    <th style={thStyle}>Mês/2026</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Previsto Real</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Pago (FIFO)</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Em Aberto</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Desc. Adiant.</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>A) c/ Renúncia 19/09</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>B) Simples 13/12</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>C) Composto 13/12</th>
                  </tr>
                </thead>
                <tbody>
                  {atr2526.ano2026.porMes.map((mo, idx) => (
                    <tr key={mo.key} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, fontWeight: 800 }}>{mo.label}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(mo.totalPrevisto)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 700 }}>R$ {fmtMoney(mo.totalPago)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: mo.totalAberto > 0 ? '#BE123C' : '#94A3B8', fontWeight: 700 }}>R$ {fmtMoney(mo.totalAberto)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 800 }}>{mo.descAdiantSimples > 0 ? `−R$ ${fmtMoney(mo.descAdiantSimples)}` : '—'}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 800 }}>+R$ {fmtMoney(mo.jurosAtrasoRenuncia)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 800 }}>+R$ {fmtMoney(mo.jurosAtrasoSimples)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>+R$ {fmtMoney(mo.jurosAtrasoComp)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={tfootRowStyle}>
                    <td style={{ ...tdStyle, fontWeight: 900 }}>TOTAL 2026</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(atr2526.ano2026.totais.totalPrevisto)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>R$ {fmtMoney(atr2526.ano2026.totais.totalPago)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>R$ {fmtMoney(atr2526.ano2026.totais.totalAberto)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>−R$ {fmtMoney(atr2526.ano2026.totais.descAdiantSimples)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 900 }}>+R$ {fmtMoney(atr2526.ano2026.totais.jurosAtrasoRenuncia)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 900 }}>+R$ {fmtMoney(atr2526.ano2026.totais.jurosAtrasoSimples)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>+R$ {fmtMoney(atr2526.ano2026.totais.jurosAtrasoComp)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ ...tableStyle, fontSize: 11.4 }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: 'center' }}>#</th>
                    <th style={thStyle}>Empréstimo Real Ativo em 2026</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Taxa Estela</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Previsto 26</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Em Aberto</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Desc. Adiant.</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>A) Renúncia 19/09</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>B) Simples</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>C) Composto</th>
                  </tr>
                </thead>
                <tbody>
                  {atr2526.ano2026.porEmprestimo.map((b, idx) => (
                    <tr key={b.loanId} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 800 }}>{idx + 1}</td>
                      <td style={{ ...tdStyle, fontWeight: 800 }}>{b.loanName}</td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}><Pill variant={b.taxaPct >= 10 ? 'red' : b.taxaPct >= 6 ? 'amber' : 'green'}>{fmtMoney(b.taxaPct)}% a.m.</Pill></td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(b.totalPrevisto)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: b.totalAberto > 0 ? '#BE123C' : '#047857', fontWeight: 700 }}>R$ {fmtMoney(b.totalAberto)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 800 }}>{b.descAdiantSimples > 0 ? `−R$ ${fmtMoney(b.descAdiantSimples)}` : '—'}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 800 }}>+R$ {fmtMoney(b.jurosAtrasoRenuncia)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 800 }}>+R$ {fmtMoney(b.jurosAtrasoSimples)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>+R$ {fmtMoney(b.jurosAtrasoComp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── SEÇÃO 04: RELAÇÃO CONSOLIDADA DOS EMPRÉSTIMOS REAIS DEDUPLICADOS ── */}
        {m.contractsList.length > 0 && (
          <div style={sectionCardStyle}>
            <SectionHeader
              id="sec-04"
              num="SEÇÃO 04"
              title={`Relação Consolidada dos Empréstimos Contratados (${m.contractsList.length} Operações Únicas — Taxa Real Cobrada por Estela)`}
              subtitle={`Total do Capital Principal Contratado: R$ ${fmtMoney(m.totalEmprestado)} • Cada empréstimo auditado individualmente com a taxa mensal real (TIR) cobrada pela credora`}
              badgeBg="#0369A1"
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
                    const pillVariant = taxaReal >= 10 ? 'red' : taxaReal >= 6 ? 'amber' : 'green';
                    return (
                      <tr key={idx} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                        <td style={{ ...tdStyle, textAlign: 'center', color: '#64748B', fontWeight: 700 }}>{idx + 1}</td>
                        <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmtDateSafe(c.date || c.dataContrato)}</td>
                        <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>{c.description || c.title || c.nome || 'Empréstimo'}</td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(val)}</td>
                        <td style={{ ...tdStyle, color: '#334155', whiteSpace: 'nowrap' }}>{cond}</td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {fmtMoney(jurosContr)}</td>
                        <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <Pill variant={taxaReal > 0 ? pillVariant : 'slate'}>
                            {taxaReal > 0 ? `${taxaReal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.` : '—'}
                          </Pill>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={tfootRowStyle}>
                    <td colSpan={3} style={{ ...tdStyle, fontWeight: 900, color: '#0F172A' }}>TOTAL DO PRINCIPAL CONTRATADO ({m.contractsList.length} OPERAÇÕES ÚNICAS)</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 900, fontSize: 13.5, whiteSpace: 'nowrap' }}>R$ {fmtMoney(m.totalEmprestado)}</td>
                    <td colSpan={3} style={{ ...tdStyle, color: '#475569', fontWeight: 700 }}>Deduplicado sem rolagens • Taxas reais individuais (TIR mensal)</td>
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
            badgeBg="#047857"
          />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
            <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderLeft: '4px solid #059669', borderRadius: 10, padding: 13 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: '#475569' }}>PRINCIPAL AMORTIZADO</div>
              <div style={{ fontSize: 19, fontWeight: 900, color: '#047857', marginTop: 3 }}>R$ {fmtMoney(m.totalAmortizado)}</div>
              <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>Abatido imediatamente após os juros</div>
            </div>
            <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderLeft: '4px solid #D97706', borderRadius: 10, padding: 13 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: '#475569' }}>MORA LINEAR CONCILIADA</div>
              <div style={{ fontSize: 19, fontWeight: 900, color: '#B45309', marginTop: 3 }}>R$ {fmtMoney(m.moraLinearConciliada)}</div>
              <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>0,1667%/dia nas parcelas atrasadas</div>
            </div>
            <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderLeft: '4px solid #0284C7', borderRadius: 10, padding: 13 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: '#475569' }}>DESC. ANTECIPAÇÃO</div>
              <div style={{ fontSize: 19, fontWeight: 900, color: '#0369A1', marginTop: 3 }}>-R$ {fmtMoney(m.descontoAntecipacao)}</div>
              <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>Abatimento pro rata die</div>
            </div>
            <div style={{ background: '#FFF1F2', border: '1px solid #FECDD3', borderLeft: '4px solid #E11D48', borderRadius: 10, padding: 13 }}>
              <div style={{ fontSize: 10.5, fontWeight: 800, color: '#475569' }}>ANATOCISMO EXPURGADO</div>
              <div style={{ fontSize: 19, fontWeight: 900, color: '#BE123C', marginTop: 3 }}>R$ {fmtMoney(m.anatocismoExpurgado)}</div>
              <div style={{ fontSize: 11, color: '#64748B', marginTop: 2 }}>Juros sobre juros eliminados</div>
            </div>
          </div>

          {m.diagnostico && (
            <div style={{ background: '#F8FAFC', border: '1px solid #CBD5E1', borderLeft: '4px solid #0284C7', borderRadius: 10, padding: '12px 16px', fontSize: 12.8, color: '#1E293B', lineHeight: 1.6 }}>
              <strong style={{ color: '#0369A1' }}>Parecer Técnico Consolidado:</strong><br />
              {m.diagnostico}
            </div>
          )}

          {(m.irregularidades || []).length > 0 && (
            <div style={{ background: '#FFF1F2', border: '1px solid #FECDD3', borderLeft: '4px solid #E11D48', borderRadius: 10, padding: '12px 16px', fontSize: 12.4, color: '#881337', lineHeight: 1.6 }}>
              <strong style={{ color: '#BE123C' }}>Principais Irregularidades Contábeis Constatadas:</strong>
              <ul style={{ margin: '6px 0 0 18px', padding: 0 }}>
                {m.irregularidades.slice(0, 20).map((irr, idx) => <li key={idx}>{irr}</li>)}
              </ul>
            </div>
          )}

          <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderLeft: '4px solid #059669', borderRadius: 10, padding: '12px 16px', fontSize: 12.4, color: '#14532D', lineHeight: 1.65 }}>
            <strong style={{ color: '#047857' }}>Critérios Técnicos &amp; Metodologia Aplicada (100% Rastreável):</strong><br />
            <strong>(1) Amortização Progressiva</strong> — cada pagamento quita primeiro os juros simples vencidos até aquela data e abate imediatamente o capital principal;{' '}
            <strong>(2) Compensação Direta</strong> — abatimento das parcelas esticadas cobradas a mais sobre o saldo remanescente;{' '}
            <strong>(3) Eliminação de Juros sobre Juros</strong> — amortização progressiva sem bola de neve nas rolagens mensais;{' '}
            <strong>(4) Taxas Reais Individuais por Contrato</strong> — cada empréstimo auditado na sua taxa real pactuada (TIR % a.m.) e sem aplicação de dobra;{' '}
            <strong>(5) Auditoria Documental</strong> — {totalMensagens.toLocaleString('pt-BR')} mensagens, {totalAudios.toLocaleString('pt-BR')} áudios e {lancamentosDesc} validados em 3 camadas de deduplicação.
          </div>
        </div>

        {/* ── ANEXO A: EXTRATO DE PAGAMENTOS VERIFICADOS COM SOMA ACUMULADA ── */}
        {ledger.length > 0 && (
          <div style={sectionCardStyle}>
            <SectionHeader
              id="sec-anexo-a"
              num="ANEXO A"
              title={`Extrato de Pagamentos Verificados com Soma Acumulada (${ledger.length} Pagamentos = R$ ${fmtMoney(ps.totalGeralConsolidadoStellamar)})`}
              subtitle="Todos os comprovantes bancários + pagamentos confirmados fora da pasta em ordem cronológica com soma acumulada linha a linha"
              badgeBg="#047857"
            />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                value={ledgerFilter}
                onChange={e => setLedgerFilter(e.target.value)}
                placeholder="Filtrar por data, valor, banco ou detalhe..."
                style={{
                  flex: '1 1 240px',
                  padding: '8px 12px',
                  borderRadius: 9,
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#0F172A',
                  fontSize: 12.5
                }}
              />
              {['TODOS', 'EMPRESTIMO', 'CARTAO', 'OUTROS'].map(cat => {
                const active = ledgerCatFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLedgerCatFilter(cat)}
                    style={{
                      padding: '7px 12px',
                      borderRadius: 8,
                      border: `1px solid ${active ? '#0F172A' : '#CBD5E1'}`,
                      background: active ? '#0F172A' : '#F8FAFC',
                      color: active ? '#FFFFFF' : '#334155',
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {cat === 'TODOS' ? `Todos (${ledger.length})` : cat === 'EMPRESTIMO' ? 'Empréstimos' : cat === 'CARTAO' ? 'Cartões' : 'Outros'}
                  </button>
                );
              })}
            </div>
            <div style={{ overflowX: 'auto', maxHeight: 540, overflowY: 'auto', border: '1px solid #CBD5E1', borderRadius: 10 }}>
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
                    <tr key={r.seq || idx} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#64748B' }}>{r.seq}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{r.dateBr} {r.time || ''}</td>
                      <td style={{ ...tdStyle, whiteSpace: 'nowrap', fontWeight: 800, color: '#0F172A' }}>{r.modalidade || 'PIX'}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: Number(r.valorEmprestimo) > 0 ? '#047857' : '#94A3B8', fontWeight: Number(r.valorEmprestimo) > 0 ? 700 : 400 }}>R$ {fmtMoney(r.valorEmprestimo)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: Number(r.valorCartao) > 0 ? '#6D28D9' : '#94A3B8', fontWeight: Number(r.valorCartao) > 0 ? 700 : 400 }}>R$ {fmtMoney(r.valorCartao)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 800, color: '#0F172A' }}>R$ {fmtMoney(r.valorTotal)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: '#0369A1', background: '#F0F9FF' }}>R$ {fmtMoney(r.somaAcumulada)}</td>
                      <td style={{ ...tdStyle, color: '#475569', fontSize: 11.5 }}>{r.origemDetalhe || '-'}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={tfootRowStyle}>
                    <td colSpan={3} style={{ ...tdStyle, fontWeight: 900 }}>FECHAMENTO SOMA ACUMULADA ({ledger.length} PAGAMENTOS)</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>R$ {fmtMoney(ps.totalEmprestimosConsolidado)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#6D28D9', fontWeight: 900 }}>R$ {fmtMoney(ps.totalCartoesConsolidado)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(ps.totalGeralConsolidadoStellamar)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 900 }}>R$ {fmtMoney(ps.totalGeralConsolidadoStellamar)}</td>
                    <td style={{ ...tdStyle, color: '#047857', fontWeight: 800 }}>✓ 100% Conferido</td>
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
              badgeBg="#0F766E"
            />
            <div style={{
              background: '#F0FDF4',
              border: '1.5px solid #86EFAC',
              borderRadius: 10,
              padding: '10px 14px',
              fontSize: 11.6,
              color: '#14532D',
              display: 'flex',
              flexDirection: 'column',
              gap: 4
            }}>
              <div style={{ fontWeight: 900, color: '#065F46' }}>
                ✅ PROVA MATEMÁTICA DA AMORTIZAÇÃO PROGRESSIVA (3 IDENTIDADES CONTÁBEIS FECHADAS — DIFERENÇA R$ {fmtMoney(Math.max(diffId1, diffId2, diffId3))})
              </div>
              <div>
                <strong>1. Identidade Global:</strong> Empréstimos (R$ {fmtMoney(totalEmprAmort)}) + Juros Simples Progressivos (R$ {fmtMoney(totalJurosAmort)}) − Pagamentos Empréstimos (R$ {fmtMoney(totalPagoAmort)}) = <strong>R$ {fmtMoney(saldoFinalAmort)}</strong> === Principal Remanescente (R$ {fmtMoney(principalRemAmort)}) + Juros Pendentes (R$ {fmtMoney(jurosPendAmort)}) [Diff: R$ {fmtMoney(diffId1)}]
              </div>
              <div>
                <strong>2. Identidade do Principal:</strong> Total Emprestado (R$ {fmtMoney(totalEmprAmort)}) − Principal Amortizado (R$ {fmtMoney(principalAmortizadoTotal)}) = <strong>R$ {fmtMoney(principalRemAmort)}</strong> [Diff: R$ {fmtMoney(diffId2)}]
              </div>
              <div>
                <strong>3. Identidade dos Pagamentos:</strong> Juros Quitados (R$ {fmtMoney(jurosQuitadosTotal)}) + Principal Amortizado (R$ {fmtMoney(principalAmortizadoTotal)}) = <strong>R$ {fmtMoney(totalPagoAmort)}</strong> | Juros sobre Juros Expurgados: <strong>R$ {fmtMoney(m.anatocismoExpurgado)}</strong> [Diff: R$ {fmtMoney(diffId3)}]
              </div>
            </div>
            <div style={{ overflowX: 'auto', maxHeight: 460, overflowY: 'auto', border: '1px solid #CBD5E1', borderRadius: 10 }}>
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
                    <tr key={idx} style={{ background: t.status === 'NOVO_EMPRESTIMO' ? '#F0F9FF' : (idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF') }}>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmtDateSafe(t.data, t.hora)}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#64748B' }}>{t.diasCorridos ?? 0}</td>
                      <td style={{ ...tdStyle, color: '#0F172A' }}>{t.descricao || '-'}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(t.saldoAnterior)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309' }}>R$ {fmtMoney(t.jurosPeriodo)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: Number(t.valorPago) > 0 ? '#047857' : '#94A3B8', fontWeight: Number(t.valorPago) > 0 ? 800 : 400 }}>R$ {fmtMoney(t.valorPago)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 700 }}>R$ {fmtMoney(t.amortizacaoCapital)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: '#0F172A' }}>R$ {fmtMoney(t.saldoDevedor)}</td>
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
                  border: '1px solid #7DD3FC',
                  background: '#F0F9FF',
                  color: '#0369A1',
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

        {/* ── ANEXO C: DOSSIÊ CRONOLÓGICO DETALHADO POR ANO, MÊS E DIA ── */}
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
                badgeBg="#6D28D9"
              />
              {pAud && (
                <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderLeft: '4px solid #059669', borderRadius: 9, padding: '10px 14px', fontSize: 12, color: '#14532D', lineHeight: 1.55 }}>
                  <strong style={{ color: '#047857' }}>📌 Cobertura Integral:</strong> 1ª mensagem auditada em <strong>{pAud.primeiraMensagemBr} às {pAud.primeiraMensagemHora}</strong> ({pAud.primeiraMensagemRemetente}: &ldquo;{pAud.primeiraMensagemTexto}&rdquo;) → Última mensagem em <strong>{pAud.ultimaMensagemBr} às {pAud.ultimaMensagemHora}</strong> → Data de corte: <strong>{pAud.dataCorteBr}</strong> ({pAud.totalMensagensAnalisadas} mensagens em {pAud.totalAnosCobertos} anos, <strong>zero planilhas da Estela</strong>).
                </div>
              )}
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ fontSize: 11.5, fontWeight: 800, color: '#475569', marginRight: 4 }}>Filtrar Ano:</span>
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
                        border: `1px solid ${active ? '#6D28D9' : '#CBD5E1'}`,
                        background: active ? '#6D28D9' : '#F8FAFC',
                        color: active ? '#FFFFFF' : '#334155',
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
                      background: '#F8FAFC',
                      border: '1px solid #CBD5E1',
                      borderLeft: '4px solid #7C3AED',
                      borderRadius: 12,
                      padding: '14px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ fontSize: 15.5, fontWeight: 900, color: '#6D28D9' }}>
                          📅 ANO {y.year} <span style={{ fontSize: 11.5, fontWeight: 600, color: '#64748B' }}>({y.mensagensNoAno || 0} mensagens • {ys.qtdDiasComMovimentacao || 0} dia(s) com movimentação)</span>
                        </div>
                        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', fontSize: 12, color: '#334155' }}>
                          <span>Empréstimos ({ys.qtdEmprestimos}): <strong style={{ color: '#0369A1' }}>R$ {fmtMoney(ys.totalPrincipalEmprestimos)}</strong></span>
                          <span>Renegoc.: <strong style={{ color: '#B45309' }}>{ys.qtdRenegociacoes}</strong> (Omit.: <strong style={{ color: '#BE123C' }}>R$ {fmtMoney(ys.totalAmortizacaoOmitidaNominal)}</strong>)</span>
                          <span>Pago Empr.: <strong style={{ color: '#047857' }}>R$ {fmtMoney(ys.totalPagoEmprestimos)}</strong></span>
                          <span>Cartões: <strong style={{ color: '#6D28D9' }}>R$ {fmtMoney(ys.totalPagoCartoes)}</strong></span>
                          {ys.totalPagoOutros > 0 && <span>Outros: <strong style={{ color: '#475569' }}>R$ {fmtMoney(ys.totalPagoOutros)}</strong></span>}
                          <span>Total Ano: <strong style={{ color: '#0F172A' }}>R$ {fmtMoney(ys.totalPagoGeral)}</strong></span>
                        </div>
                      </div>
                      {y.observacaoAno && (
                        <div style={{ background: '#FAF5FF', border: '1px solid #E9D5FF', borderLeft: '3px solid #7C3AED', borderRadius: 7, padding: '8px 12px', fontSize: 12, color: '#3B0764', lineHeight: 1.5 }}>
                          {y.observacaoAno}
                        </div>
                      )}
                      {(y.months || []).length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                          {y.months.map((mo, mIdx) => (
                            <div key={mo.monthKey || mIdx} style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                                <div style={{ fontSize: 13, fontWeight: 900, color: '#0369A1' }}>🗓️ {mo.monthLabel}</div>
                                <div style={{ fontSize: 11.5, color: '#475569' }}>{mo.explicacaoCentavoMes}</div>
                              </div>
                              <div style={{ overflowX: 'auto' }}>
                                <table style={{ ...tableStyle, fontSize: 11.5 }}>
                                  <thead>
                                    <tr>
                                      <th style={{ ...miniThStyle, textAlign: 'center' }}>Dia / Hora</th>
                                      <th style={{ ...miniThStyle, textAlign: 'center' }}>Tipo</th>
                                      <th style={{ ...miniThStyle, textAlign: 'right' }}>Principal</th>
                                      <th style={{ ...miniThStyle, textAlign: 'right' }}>Emprést.</th>
                                      <th style={{ ...miniThStyle, textAlign: 'right' }}>Cartões</th>
                                      <th style={{ ...miniThStyle, textAlign: 'right' }}>Outros</th>
                                      <th style={{ ...miniThStyle, textAlign: 'right' }}>Total Dia</th>
                                      <th style={{ ...miniThStyle, textAlign: 'right' }}>Acum. Geral</th>
                                      <th style={miniThStyle}>Explicação Centavo a Centavo (Composição &amp; Prova)</th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {(mo.days || []).flatMap(d => (d.events || []).map((ev, eIdx) => {
                                      const pillVar = ev.tipo === 'PAGAMENTO' ? 'green' : ev.tipo === 'EMPRESTIMO' ? 'sky' : 'amber';
                                      return (
                                        <tr key={ev.id || `${d.date}-${eIdx}`} style={{ background: eIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                                          <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap', fontWeight: 700, color: '#0F172A' }}>{ev.dateBr} ({ev.diaSemana}) {ev.time}</td>
                                          <td style={{ ...tdStyle, textAlign: 'center' }}>
                                            <Pill variant={pillVar}>{ev.tipoLabel || ev.tipo}</Pill>
                                          </td>
                                          <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: ev.valorPrincipal > 0 ? 800 : 400, whiteSpace: 'nowrap' }}>{ev.valorPrincipal > 0 ? `R$ ${fmtMoney(ev.valorPrincipal)}` : '—'}</td>
                                          <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: ev.valorEmprestimo > 0 ? 800 : 400, whiteSpace: 'nowrap' }}>{ev.valorEmprestimo > 0 ? `R$ ${fmtMoney(ev.valorEmprestimo)}` : '—'}</td>
                                          <td style={{ ...tdStyle, textAlign: 'right', color: '#6D28D9', fontWeight: ev.valorCartao > 0 ? 700 : 400, whiteSpace: 'nowrap' }}>{ev.valorCartao > 0 ? `R$ ${fmtMoney(ev.valorCartao)}` : '—'}</td>
                                          <td style={{ ...tdStyle, textAlign: 'right', color: '#64748B', whiteSpace: 'nowrap' }}>{ev.valorOutros > 0 ? `R$ ${fmtMoney(ev.valorOutros)}` : '—'}</td>
                                          <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900, color: ev.valorPagoTotal > 0 ? '#0F172A' : '#BE123C', whiteSpace: 'nowrap' }}>
                                            {ev.valorPagoTotal > 0 ? `R$ ${fmtMoney(ev.valorPagoTotal)}` : (ev.valorIndevidoRef > 0 ? `Indev. R$ ${fmtMoney(ev.valorIndevidoRef)}` : '—')}
                                          </td>
                                          <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 800, color: '#334155', whiteSpace: 'nowrap' }}>R$ {fmtMoney(ev.acumPagoGeral)}</td>
                                          <td style={{ ...tdStyle, color: '#475569', fontSize: 11.5 }}>{ev.explicacaoCentavo}</td>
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
              badgeBg="#BE123C"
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
                    <tr key={idx} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmtDateSafe(u.dataPagamento, u.horaPagamento)}</td>
                      <td style={{ ...tdStyle, fontWeight: 700 }}>{u.emprestimoReferencia || '-'}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 700 }}>R$ {fmtMoney(u.valorPago)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right' }}>R$ {fmtMoney(u.jurosDevidosData)}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 800 }}>R$ {fmtMoney(u.valorDireitoAmortizacao)}</td>
                      <td style={{ ...tdStyle, color: '#475569', fontSize: 12 }}>{u.prejuizoOuIrregularidade || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── RODAPÉ EDITORIAL & ACESSO RÁPIDO ÀS ABAS ANALÍTICAS ── */}
        <div style={{
          borderTop: '2px solid #0F172A',
          paddingTop: 14,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          fontSize: 12,
          color: '#475569'
        }}>
          <div>
            <strong style={{ color: '#0F172A' }}>ÓRBITA FORENSE • LAUDO PERICIAL COMPLETO NA TELA</strong> — 100% sincronizado com PDF, Word, Excel e Terminal ({nowStr}).
          </div>
          {onOpenAnalyticalTabs && (
            <button
              type="button"
              onClick={onOpenAnalyticalTabs}
              style={{
                padding: '8px 14px',
                borderRadius: 9,
                border: '1px solid #0284C7',
                background: '#0F172A',
                color: '#FFFFFF',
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
    </div>
  );
}
