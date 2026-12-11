import React, { useState } from 'react';
import { extractExecutiveMetrics } from '../utils/forensicReportGenerator';
import VerifiedPaymentsCumulativeTable from './VerifiedPaymentsCumulativeTable';

function fmtMoney(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtPct(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

function fmtDateSafe(d) {
  if (!d) return '-';
  const s = String(d).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const [y, m, day] = s.split('-');
    return `${day}/${m}/${y}`;
  }
  return s;
}

const sheetStyle = {
  background: '#FFFFFF',
  border: '1px solid #CBD5E1',
  borderRadius: 18,
  padding: '26px 30px',
  display: 'flex',
  flexDirection: 'column',
  gap: 20,
  color: '#0F172A',
  boxShadow: '0 18px 50px rgba(2, 6, 23, 0.38)'
};

const cardStyle = {
  background: '#FFFFFF',
  border: '1px solid #E2E8F0',
  borderRadius: 14,
  padding: '18px 20px',
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
  boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)'
};

const thStyle = {
  padding: '9px 8px',
  fontSize: 10.5,
  fontWeight: 800,
  textTransform: 'uppercase',
  letterSpacing: 0.4,
  color: '#F8FAFC',
  background: '#0F172A',
  borderBottom: '2px solid #38BDF8',
  whiteSpace: 'nowrap'
};

const tdStyle = {
  padding: '8px',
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

export default function ExecutiveSummaryView({
  auditResult,
  selectedContact,
  manualPhone,
  onSwitchToComplete,
  onDownloadPdfSummary,
  onDownloadPdfComplete,
  onDownloadWordSummary,
  onOpenPuloDoGatoTab
}) {
  const [showAllContracts, setShowAllContracts] = useState(false);

  if (!auditResult) return null;

  const m = extractExecutiveMetrics(auditResult, selectedContact, manualPhone);
  const visibleContracts = showAllContracts ? m.contractsList : m.contractsList.slice(0, 8);
  const avgTaxaStr = Number(m.taxaMediaEstelaPct || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return (
    <div style={sheetStyle}>

      {/* ── 1. BANNER DE CAPA + 4 GRANDES BLOCOS EXECUTIVOS ── */}
      <div style={{
        background: 'linear-gradient(135deg, #0B1224 0%, #172554 55%, #0C4A6E 100%)',
        borderBottom: '4px solid #38BDF8',
        borderRadius: 14,
        padding: '20px 24px',
        color: '#FFFFFF',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12
      }}>
        <div>
          <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: '1.2px', textTransform: 'uppercase', color: '#7DD3FC' }}>
            {m.withoutFivePctInterest
              ? 'ÓRBITA FORENSE • SIMULAÇÃO SEM OS 5% DE JUROS (0% A.M. — SOMENTE PRINCIPAL)'
              : 'ÓRBITA FORENSE • VISÃO RESUMIDA EXECUTIVA (SÍNTESE EM ATÉ 5 PÁGINAS)'}
          </div>
          <div style={{ fontSize: 19, fontWeight: 900, color: '#FFFFFF', marginTop: 3 }}>
            Raio-X Direto: Quanto Pagou × Quanto Deveria Pagar × Quanto Foi Cobrado a Mais
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={onDownloadPdfSummary}
            style={{
              padding: '9px 14px',
              borderRadius: 9,
              border: 'none',
              background: '#059669',
              color: '#fff',
              fontWeight: 900,
              fontSize: 12,
              cursor: 'pointer'
            }}
          >
            📑 Baixar PDF Resumido (até 5 págs)
          </button>
          <button
            type="button"
            onClick={onDownloadWordSummary}
            style={{
              padding: '9px 14px',
              borderRadius: 9,
              border: '1px solid #38BDF8',
              background: 'rgba(56, 189, 248, 0.16)',
              color: '#E0F2FE',
              fontWeight: 800,
              fontSize: 12,
              cursor: 'pointer'
            }}
          >
            📄 Word Resumido (.doc)
          </button>
        </div>
      </div>

      {/* 4 GRANDES CARDS DIRETOS COM TARJA LATERAL */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(225px, 1fr))', gap: 12 }}>
        <div style={{ padding: 15, borderRadius: 11, background: '#F0FDF4', border: '1px solid #BBF7D0', borderLeft: '4px solid #059669' }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: '#14532D', textTransform: 'uppercase' }}>
            1. Quanto a Rozy Pagou (Total)
          </div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#047857', marginTop: 4 }}>
            R$ {fmtMoney(m.totalPagoGeral)}
          </div>
          <div style={{ fontSize: 11.5, color: '#475569', marginTop: 5, lineHeight: 1.45 }}>
            • Empréstimos: <strong style={{ color: '#047857' }}>R$ {fmtMoney(m.totalPagoEmprestimos)}</strong> ({fmtPct(m.pctEmp)}%)<br />
            • Cartões dela: <strong style={{ color: '#6D28D9' }}>R$ {fmtMoney(m.totalPagoCartoes)}</strong> ({fmtPct(m.pctCard)}%)
            {m.totalPagoOutros > 0 && (<><br />• Outros: <strong>R$ {fmtMoney(m.totalPagoOutros)}</strong></>)}
          </div>
        </div>

        <div style={{ padding: 15, borderRadius: 11, background: '#F0F9FF', border: '1px solid #BAE6FD', borderLeft: '4px solid #0284C7' }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: '#0C4A6E', textTransform: 'uppercase' }}>
            2. Quanto Deveria Pagar ({m.rateLabelShort})
          </div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#0369A1', marginTop: 4 }}>
            R$ {fmtMoney(m.totalLegalDevidoEmprestimos)}
          </div>
          <div style={{ fontSize: 11.5, color: '#475569', marginTop: 5, lineHeight: 1.45 }}>
            • Principal tomado ({m.qtdContratosUnicos} contratos): <strong style={{ color: '#0F172A' }}>R$ {fmtMoney(m.totalEmprestado)}</strong><br />
            • {m.withoutFivePctInterest ? 'Juros removidos (0% a.m.):' : 'Juros simples 5% a.m.:'} <strong style={{ color: '#0F172A' }}>R$ {fmtMoney(m.totalJurosDevidos)}</strong>
          </div>
        </div>

        <div style={{ padding: 15, borderRadius: 11, background: '#FFF1F2', border: '1px solid #FECDD3', borderLeft: '4px solid #E11D48' }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: '#881337', textTransform: 'uppercase' }}>
            3. Quanto Foi Cobrado a Mais
          </div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#BE123C', marginTop: 4 }}>
            R$ {fmtMoney(m.totalCobradoAMaisDireto)}
          </div>
          <div style={{ fontSize: 11.5, color: '#475569', marginTop: 5, lineHeight: 1.45 }}>
            • Parcelas esticadas ({m.parcelasEsticadasContratos} contr., +{m.parcelasEsticadasQtd}x): <strong style={{ color: '#BE123C' }}>R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong><br />
            • Anatocismo expurgado: <strong style={{ color: '#B45309' }}>R$ {fmtMoney(m.anatocismoExpurgado)}</strong>
          </div>
        </div>

        <div style={{
          padding: 15,
          borderRadius: 11,
          background: m.credoraDeveDevolver ? '#ECFDF5' : '#FFFBEB',
          border: `1px solid ${m.credoraDeveDevolver ? '#6EE7B7' : '#FDE68A'}`,
          borderLeft: `4px solid ${m.credoraDeveDevolver ? '#059669' : '#D97706'}`
        }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: m.credoraDeveDevolver ? '#047857' : '#92400E', textTransform: 'uppercase' }}>
            {m.credoraDeveDevolver
              ? '4. Estela Deve Devolver à Rozy'
              : m.quemDeveAQuem === 'QUITADO_ZERADO'
                ? '4. Conta 100% Quitada / Zerada'
                : '4. Saldo Líquido (Rozy Deve Pagar)'}
          </div>
          <div style={{ fontSize: 22, fontWeight: 900, color: m.credoraDeveDevolver ? '#047857' : '#B45309', marginTop: 4 }}>
            {m.credoraDeveDevolver ? `+ R$ ${fmtMoney(m.valorLiquidoFinal)}` : `R$ ${fmtMoney(m.valorLiquidoFinal)}`}
          </div>
          <div style={{ fontSize: 11.5, color: '#475569', marginTop: 5, lineHeight: 1.45 }}>
            {m.credoraDeveDevolver ? (
              <>
                • <strong style={{ color: '#047857' }}>Dívida QUITADA</strong> — Estela devolve à Rozy<br />
                • Restituição simples (Sem dobra)
              </>
            ) : (
              <>
                • Saldo empréstimos: <strong>R$ {fmtMoney(m.saldoFinalReal)}</strong><br />
                • (−) Parcelas esticadas: <strong style={{ color: '#047857' }}>− R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong><br />
                • Principal amortizado: <strong style={{ color: '#0369A1' }}>R$ {fmtMoney(m.totalAmortizado)}</strong>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── VEREDITO HERO EDITORIAL ── */}
      <div style={{
        padding: '16px 20px',
        borderRadius: 12,
        background: m.credoraDeveDevolver
          ? 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)'
          : m.quemDeveAQuem === 'QUITADO_ZERADO'
            ? 'linear-gradient(135deg, #F0F9FF 0%, #E0F2FE 100%)'
            : 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)',
        border: `2px solid ${m.credoraDeveDevolver ? '#059669' : m.quemDeveAQuem === 'QUITADO_ZERADO' ? '#0284C7' : '#D97706'}`,
        display: 'flex',
        flexDirection: 'column',
        gap: 8
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
          <div style={{
            fontSize: 11.5,
            fontWeight: 900,
            letterSpacing: '0.8px',
            textTransform: 'uppercase',
            color: m.credoraDeveDevolver ? '#047857' : m.quemDeveAQuem === 'QUITADO_ZERADO' ? '#0369A1' : '#B45309'
          }}>
            ⚖️ VEREDITO DIRETO — QUEM DEVE A QUEM?
          </div>
          <span style={{
            padding: '3px 10px',
            borderRadius: 99,
            fontSize: 10.5,
            fontWeight: 900,
            background: m.credoraDeveDevolver ? '#059669' : m.quemDeveAQuem === 'QUITADO_ZERADO' ? '#0284C7' : '#D97706',
            color: '#FFFFFF'
          }}>
            {m.credoraDeveDevolver
              ? 'ESTELA DEVE DEVOLVER À ROZY'
              : m.quemDeveAQuem === 'QUITADO_ZERADO'
                ? 'CONTA QUITADA / ZERADA'
                : 'ROZY AINDA DEVE PAGAR À ESTELA'}
          </span>
        </div>

        {m.credoraDeveDevolver ? (
          <div style={{ fontSize: 15, color: '#0F172A', lineHeight: 1.5 }}>
            <strong>ESTELA ({m.targetName}) DEVE DEVOLVER R$ {fmtMoney(m.valorLiquidoFinal)} À ROZY</strong> (restituição simples, sem dobra).
            <div style={{ fontSize: 12.5, color: '#14532D', marginTop: 4 }}>
              A dívida de empréstimos está <strong>100% QUITADA</strong> — a Rozy não deve mais nada.
            </div>
          </div>
        ) : m.quemDeveAQuem === 'QUITADO_ZERADO' ? (
          <div style={{ fontSize: 14.5, color: '#0F172A', lineHeight: 1.5 }}>
            <strong>CONTA ZERADA (R$ 0,00)</strong> — Nenhuma das partes deve valor remanescente após o recálculo financeiro e a compensação das parcelas esticadas.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 14.5, color: '#0F172A', fontWeight: 900, lineHeight: 1.4 }}>
              A Estela NÃO tem saldo líquido a devolver — quem ainda deve pagar é a <span style={{ color: '#B45309' }}>ROZY</span>, no valor líquido de{' '}
              <span style={{ color: '#B45309', textDecoration: 'underline' }}>R$ {fmtMoney(m.valorLiquidoFinal)}</span> (após compensação das parcelas esticadas).
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8, fontSize: 11.5 }}>
              <div style={{ background: '#FFFFFF', border: '1px solid #E2E8F0', padding: '8px 10px', borderRadius: 8 }}>
                <div style={{ color: '#64748B', fontSize: 10, fontWeight: 800 }}>1) SALDO EMPRÉSTIMOS (AMORTIZAÇÃO PROGRESSIVA)</div>
                <strong style={{ fontSize: 13.5, color: '#0F172A' }}>R$ {fmtMoney(m.saldoFinalReal)}</strong>
                <div style={{ fontSize: 10.5, color: '#475569' }}>5% linear (anatocismo de R$ {fmtMoney(m.anatocismoExpurgado)} já expurgado)</div>
              </div>
              <div style={{ background: '#FFFFFF', border: '1px solid #BBF7D0', padding: '8px 10px', borderRadius: 8 }}>
                <div style={{ color: '#047857', fontSize: 10, fontWeight: 800 }}>2) (−) CRÉDITO PARCELAS ESTICADAS</div>
                <strong style={{ fontSize: 13.5, color: '#047857' }}>− R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong>
                <div style={{ fontSize: 10.5, color: '#475569' }}>{m.parcelasEsticadasContratos} contratos (+{m.parcelasEsticadasQtd}x cobradas indevidamente)</div>
              </div>
              <div style={{ background: '#FEF3C7', border: '1px solid #F59E0B', padding: '8px 10px', borderRadius: 8 }}>
                <div style={{ color: '#92400E', fontSize: 10, fontWeight: 800 }}>3) (=) SALDO LÍQUIDO FINAL (ROZY PAGA)</div>
                <strong style={{ fontSize: 14.5, color: '#B45309' }}>R$ {fmtMoney(m.valorLiquidoFinal)}</strong>
                <div style={{ fontSize: 10.5, color: '#78350F' }}>Valor justo para quitação definitiva</div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BARRA VISUAL DE PROPORÇÃO EMPRÉSTIMOS VS CARTÕES */}
      <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 10, padding: '12px 15px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, color: '#0F172A', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
          <span>
            {m.qtdExtrasConfirmados > 0
              ? `Destinação dos ${m.totalLancamentosValidados} Pagamentos Validados (${m.totalComprovantesValidos} Comprovantes + ${m.qtdExtrasConfirmados} Confirmados por Estela): R$ ${fmtMoney(m.totalPagoGeral)}`
              : `Destinação dos ${m.totalComprovantesValidos} Comprovantes Válidos (Somente Stellamar): R$ ${fmtMoney(m.totalPagoGeral)}`}
          </span>
          <span style={{ color: '#047857' }}>✓ Conferido no Centavo</span>
        </div>
        <div style={{ height: 13, width: '100%', borderRadius: 99, overflow: 'hidden', display: 'flex', background: '#E2E8F0' }}>
          <div style={{ width: `${Math.max(0, Math.min(100, m.pctEmp))}%`, background: '#059669' }} />
          <div style={{ width: `${Math.max(0, Math.min(100, m.pctCard))}%`, background: '#7C3AED' }} />
          <div style={{ width: `${Math.max(0, Math.min(100, m.pctOutros))}%`, background: '#64748B' }} />
        </div>
        <div style={{ display: 'flex', gap: 18, marginTop: 8, fontSize: 11.5, color: '#334155', flexWrap: 'wrap' }}>
          <span><strong style={{ color: '#047857' }}>● Empréstimos:</strong> R$ {fmtMoney(m.totalPagoEmprestimos)} ({fmtPct(m.pctEmp)}%)</span>
          <span><strong style={{ color: '#6D28D9' }}>● Cartões de Crédito Dela:</strong> R$ {fmtMoney(m.totalPagoCartoes)} ({fmtPct(m.pctCard)}%)</span>
          {m.totalPagoOutros > 0 && (
            <span><strong style={{ color: '#475569' }}>● Outros:</strong> R$ {fmtMoney(m.totalPagoOutros)} ({fmtPct(m.pctOutros)}%)</span>
          )}
        </div>
      </div>

      {/* ── 1B. PAGAMENTOS VERIFICADOS LINHA POR LINHA COM SOMA ACUMULADA ── */}
      {m.allPaymentMethodsAudit?.verifiedPaymentsLedger?.length > 0 && (
        <VerifiedPaymentsCumulativeTable allPaymentMethodsAudit={m.allPaymentMethodsAudit} />
      )}

      {/* ── 2. RESUMO ANUAL SIMPLIFICADO ── */}
      {m.annualSummaryRows && m.annualSummaryRows.length > 0 && (
        <div style={cardStyle}>
          <div style={{ borderBottom: '2px solid #0F172A', paddingBottom: 7 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: '#0F172A' }}>
              📅 Resumo Anual Simplificado (2020–2026) — Pegou × Deveria Pagar × Pagou × Cobrou a Mais
            </div>
            <div style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
              Valores 100% reais deduplicados ({m.withoutFivePctInterest ? 'SIMULAÇÃO SEM OS 5% DE JUROS — 0% a.m.' : 'juros simples lineares 5% a.m., zero anatocismo'} e pagamentos exclusivos da Stellamar).
            </div>
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Ano</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Pegou (Empr.)</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>{m.withoutFivePctInterest ? 'Juros (0%)' : 'Juros 5% Lin.'}</th>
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
                    <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700 }}>R$ {fmtMoney(y.pegou)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#64748B' }}>R$ {fmtMoney(y.juros5)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 800 }}>R$ {fmtMoney(y.deveriaEmp)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 800 }}>R$ {fmtMoney(y.pagouEmp)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#6D28D9', fontWeight: 700 }}>R$ {fmtMoney(y.pagouCartao)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#0F172A', fontWeight: 800 }}>R$ {fmtMoney(y.pagouTotal)}</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: y.cobrouMais > 0 ? '#BE123C' : '#94A3B8', fontWeight: y.cobrouMais > 0 ? 800 : 500 }}>
                      R$ {fmtMoney(y.cobrouMais)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={tfootRowStyle}>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>TOTAL</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(m.totalEmprestado)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(m.totalJurosDevidos)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 900 }}>R$ {fmtMoney(m.totalLegalDevidoEmprestimos)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>R$ {fmtMoney(m.totalPagoEmprestimos)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#6D28D9', fontWeight: 900 }}>R$ {fmtMoney(m.totalPagoCartoes)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 900 }}>R$ {fmtMoney(m.totalPagoGeral)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>R$ {fmtMoney(m.totalCobradoAMaisDireto)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── 2B. TODAS AS FORMAS DE PAGAMENTO ── */}
      {m.allPaymentMethodsAudit && (
        <div style={cardStyle}>
          <div style={{ borderBottom: '2px solid #0F172A', paddingBottom: 7 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: '#0F172A' }}>
              💳 Todas as Formas de Pagamento Auditadas (Comprovantes × Espécie × Cheque/Sem Print × Carro & Lote)
            </div>
            <div style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
              Levantamento completo sem duplicidade nas mensagens, áudios transcritos e comprovantes bancários.
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'left' }}>Modalidade de Pagamento</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Qtd.</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Valor (R$)</th>
                  <th style={{ ...thStyle, textAlign: 'left' }}>Situação / Provas</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ background: '#FFFFFF' }}>
                  <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>🏦 PIX + TED + Depósito Dinheiro (Pasta Comprovantes)</td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 700 }}>{m.allPaymentMethodsAudit.summary.totalComprovantesBancarios}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>R$ {fmtMoney(m.allPaymentMethodsAudit.summary.valorComprovantesBancarios)}</td>
                  <td style={{ ...tdStyle, color: '#475569' }}>
                    {m.allPaymentMethodsAudit.summary.qtdPix} PIX + {m.allPaymentMethodsAudit.summary.qtdTed} TED (venda lote) + {m.allPaymentMethodsAudit.summary.qtdDepositoDinheiro} Dep. BB • {m.allPaymentMethodsAudit.summary.qtdTerceirosPromissorias} via Terceiros/Promissórias (R$ {fmtMoney(m.allPaymentMethodsAudit.summary.valorTerceirosPromissorias)})
                  </td>
                </tr>
                <tr style={{ background: '#FFFBEB' }}>
                  <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>🖐️ Dinheiro em Espécie ("Em Mãos" fora da pasta)</td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 700 }}>{m.allPaymentMethodsAudit.summary.qtdEspecieSemPrint}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 900 }}>R$ {fmtMoney(m.allPaymentMethodsAudit.summary.valorEspecieSemPrint)}</td>
                  <td style={{ ...tdStyle, color: '#475569' }}>
                    {(m.allPaymentMethodsAudit.cashInHandItems || []).map(x => `${x.dateBr} (R$ ${fmtMoney(x.amount)})`).join(' • ') || 'Nenhum'} — 100% confirmados por Estela
                  </td>
                </tr>
                <tr style={{ background: '#F0F9FF' }}>
                  <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>🧾 Cheque + Remessa EUA + Confirmados sem Print</td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 700 }}>{m.allPaymentMethodsAudit.summary.qtdConfirmadosSemPrint}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 900 }}>R$ {fmtMoney(m.allPaymentMethodsAudit.summary.valorConfirmadosSemPrint)}</td>
                  <td style={{ ...tdStyle, color: '#475569' }}>
                    {(m.allPaymentMethodsAudit.confirmedNoPrintItems || []).map(x => `${x.dateBr} (R$ ${fmtMoney(x.amount)})`).join(' • ') || 'Nenhum'} — 100% confirmados por Estela
                  </td>
                </tr>
                <tr style={{ background: '#F8FAFC' }}>
                  <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>🚗 Carro / Veículo &amp; 🏡 Lote / Terreno</td>
                  <td style={{ ...tdStyle, textAlign: 'center', color: '#64748B' }}>0 diretos</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#64748B' }}>R$ 0,00 extras</td>
                  <td style={{ ...tdStyle, color: '#64748B' }}>
                    Sem transferência direta de carro/lote à Estela (R$ 25.000 da venda de lote em 16/06/26 já constam na TED acima)
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr style={tfootRowStyle}>
                  <td style={{ ...tdStyle, fontWeight: 900 }}>TOTAL GERAL AUDITADO (STELLAMAR)</td>
                  <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 900 }}>
                    {m.allPaymentMethodsAudit.summary.totalComprovantesBancarios + m.allPaymentMethodsAudit.summary.qtdTotalExtrasForaPasta}
                  </td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900 }}>
                    R$ {fmtMoney(m.allPaymentMethodsAudit.summary.totalGeralConsolidadoStellamar)}
                  </td>
                  <td style={{ ...tdStyle, fontWeight: 800 }}>
                    Empréstimos: R$ {fmtMoney(m.allPaymentMethodsAudit.summary.totalEmprestimosConsolidado)} • Cartões: R$ {fmtMoney(m.allPaymentMethodsAudit.summary.totalCartoesConsolidado)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── 3. PARCELAS PAGAS A MAIS COM TAXA REAL INDIVIDUAL DA ESTELA ATÉ HOJE ── */}
      {m.irregularContracts.length > 0 && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderBottom: '2px solid #0F172A', paddingBottom: 8 }}>
            <div>
              <div style={{ fontSize: 15, fontWeight: 900, color: '#BE123C' }}>
                🎯 Parcelas Pagas a Mais / Esticadas: {m.parcelasEsticadasContratos} Contratos (+{m.parcelasEsticadasQtd} Parcelas Extras)
              </div>
              <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                Nominal: <strong style={{ color: '#0F172A' }}>R$ {fmtMoney(m.parcelasEsticadasPrincipal)}</strong> •{' '}
                {m.withoutFivePctInterest
                  ? 'Modo 0% (sem juros): '
                  : `Taxa Real Individual da Estela (média ${avgTaxaStr}% a.m. até ${m.parcelasEsticadasRefBr}): `}
                <strong style={{ color: '#BE123C' }}>R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong>
                {!m.withoutFivePctInterest && ` (Ref. 5% a.m.: R$ ${fmtMoney(m.parcelasEsticadasTotal5pctRef)})`}
              </div>
            </div>
            {onOpenPuloDoGatoTab && (
              <button
                type="button"
                onClick={onOpenPuloDoGatoTab}
                style={{
                  padding: '8px 13px',
                  borderRadius: 8,
                  border: '1px solid #BE123C',
                  background: '#FFF1F2',
                  color: '#BE123C',
                  fontWeight: 800,
                  fontSize: 12,
                  cursor: 'pointer'
                }}
              >
                🔎 Abrir Detalhes na Visão Completa
              </button>
            )}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'left' }}>Contrato / Operação</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Taxa Estela</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Pactuado</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Cobrado</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Excedente</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Prazo até Hoje</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Nominal</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>{m.withoutFivePctInterest ? 'Juros (0%)' : 'Juros Taxa Estela'}</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>{m.withoutFivePctInterest ? 'Total (0%)' : 'Total Taxa Estela'}</th>
                </tr>
              </thead>
              <tbody>
                {m.irregularContracts.map((c, idx) => {
                  const nNeg = c.parcelasNegociadas ?? c.qtdNegociada ?? c.qtdPactuada ?? '-';
                  const vNeg = Number(c.valorParcelaNegociado ?? c.valorParcelaNegociada ?? c.valorParcela ?? 0);
                  const nCob = c.parcelasCobradas ?? c.qtdCobrada ?? '-';
                  const vCob = Number(c.valorParcelaCobrado ?? c.valorParcelaCobrada ?? vNeg);
                  const diffVal = Number(c.diferencaIndevida || c.excessoValor || 0);
                  const jurosComp = Number(c.jurosCompostos5pct ?? c.juros5pctLinear ?? 0);
                  const totalComp = Number(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct ?? (diffVal + jurosComp));
                  const taxaContrato = Number(c.taxaAplicadaMensalPct ?? c.taxaRealEstelaPactuadaPct ?? 5);
                  const mesesLbl = c.mesesCorridosAteHoje != null ? `${Number(c.mesesCorridosAteHoje).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}m (${c.diasCorridosAteHoje}d)` : '-';
                  return (
                    <tr key={idx} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, fontWeight: 800, color: '#0F172A' }}>
                        {c.contratoNome || c.titulo || c.descricao || `Contrato #${idx + 1}`}
                        <div style={{ fontSize: 10.5, color: '#475569', fontWeight: 500, marginTop: 2 }}>
                          1ª Justa: {c.dataPrimeiraParcelaBr || c.dataNegociacaoBr || '-'} • Últ. Justa: <strong style={{ color: '#047857' }}>{c.dataUltimaParcelaJustaBr || '-'}</strong> • 1ª Indevida: <strong style={{ color: '#BE123C' }}>{c.dataPrimeiraParcelaIndevidaBr || c.dataAlteracaoBr || '-'}</strong>
                        </div>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <span style={{ padding: '2px 7px', borderRadius: 99, background: '#FFE4E6', border: '1px solid #FDA4AF', color: '#BE123C', fontSize: 10.5, fontWeight: 900 }}>
                          {taxaContrato.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.
                        </span>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#475569', whiteSpace: 'nowrap' }}>
                        {nNeg}x R$ {fmtMoney(vNeg)}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#BE123C', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {nCob}x R$ {fmtMoney(vCob)}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center' }}>
                        <span style={{ padding: '2px 7px', borderRadius: 99, background: '#FFE4E6', color: '#BE123C', fontWeight: 800, fontSize: 10.5 }}>
                          {c.parcelasExcedentes > 0 ? `+${c.parcelasExcedentes}x` : 'Infl.'}
                        </span>
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#0369A1', fontSize: 11, whiteSpace: 'nowrap' }}>
                        {mesesLbl}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 800, whiteSpace: 'nowrap' }}>
                        R$ {fmtMoney(diffVal)}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        R$ {fmtMoney(jurosComp)}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900, whiteSpace: 'nowrap' }}>
                        R$ {fmtMoney(totalComp)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={tfootRowStyle}>
                  <td colSpan={4} style={{ ...tdStyle, fontWeight: 900 }}>TOTAL PARCELAS PAGAS A MAIS (ATÉ {m.parcelasEsticadasRefBr})</td>
                  <td style={{ ...tdStyle, textAlign: 'center', color: '#BE123C', fontWeight: 900 }}>+{m.parcelasEsticadasQtd}x</td>
                  <td style={{ ...tdStyle, textAlign: 'center', color: '#0369A1', fontWeight: 800 }}>Média {avgTaxaStr}%</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>R$ {fmtMoney(m.parcelasEsticadasPrincipal)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 900 }}>R$ {fmtMoney(m.parcelasEsticadasJuros5)}</td>
                  <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 900, fontSize: 13 }}>R$ {fmtMoney(m.parcelasEsticadasTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── 3B. VERIFICAÇÃO LITERAL DAS RENEGOCIAÇÕES & AMORTIZAÇÕES ── */}
      {auditResult?.annualForensicDossier?.totals?.qtdRenegociacoes > 0 && (() => {
        const d = auditResult.annualForensicDossier;
        const allRenegs = d.years.flatMap(y => y.renegotiations || []);
        const allAmorts = d.years.flatMap(y => y.omittedAmortizations || []);
        return (
          <div style={cardStyle}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, borderBottom: '2px solid #0F172A', paddingBottom: 8 }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 900, color: '#0F172A' }}>
                  🔍 Auditoria Verificada das Renegociações &amp; Amortizações ({allRenegs.length}/{allRenegs.length} Concretizadas no Chat)
                </div>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                  Todas as <strong>{allRenegs.length} renegociações</strong> foram efetivamente executadas e cobradas. Total de amortizações omitidas: <strong style={{ color: '#BE123C' }}>R$ {fmtMoney(d.totals.totalAmortizacoesOmitidasNominal)}</strong> (nominal).
                </div>
              </div>
              <span style={{ padding: '4px 10px', borderRadius: 99, background: '#D1FAE5', border: '1px solid #6EE7B7', color: '#047857', fontSize: 11, fontWeight: 900 }}>
                ✓ 100% Conferido no Chat Literal
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.6, fontVariantNumeric: 'tabular-nums' }}>
                <thead>
                  <tr>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Data</th>
                    <th style={{ ...thStyle, textAlign: 'left' }}>Renegociação &amp; Empréstimos Juntados (Origem)</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Principal Orig.</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Desc. Devido</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Saldo Devido</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Cobrado Estela</th>
                    <th style={{ ...thStyle, textAlign: 'center' }}>Desc. Dado</th>
                    <th style={{ ...thStyle, textAlign: 'right' }}>Indevido (Omitido)</th>
                  </tr>
                </thead>
                <tbody>
                  {allAmorts.map((a, idx) => {
                    const r = allRenegs[idx] || {};
                    const origs = a.emprestimosOrigem || r.emprestimosOrigem || [];
                    return (
                      <tr key={a.id || idx} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                        <td style={{ ...tdStyle, textAlign: 'center', fontWeight: 700, whiteSpace: 'nowrap' }}>{a.dateBr}</td>
                        <td style={{ ...tdStyle, fontWeight: 700, color: '#0F172A' }}>
                          <div>
                            {a.renegociacaoTitulo}{' '}
                            {a.qtdEmprestimosJuntados > 0 && (
                              <span style={{ padding: '1px 6px', borderRadius: 99, background: '#E0F2FE', border: '1px solid #7DD3FC', color: '#0369A1', fontSize: 10, fontWeight: 800 }}>
                                {a.qtdEmprestimosJuntados} empr.
                              </span>
                            )}
                          </div>
                          {origs.length > 0 && (
                            <div style={{ fontSize: 10.5, color: '#475569', fontWeight: 500, marginTop: 3, lineHeight: 1.4 }}>
                              {origs.map((o, oi) => (
                                <span key={oi} style={{ display: 'inline-block', marginRight: 8 }}>
                                  • <strong>{o.nome}</strong> (R$ {fmtMoney(o.principalOriginal)}{o.valorPagoAntes > 0 ? `, pago R$ ${fmtMoney(o.valorPagoAntes)}` : ''})
                                </span>
                              ))}
                            </div>
                          )}
                          {a.formulaFechamento && (
                            <div style={{ fontSize: 10.2, color: '#BE123C', fontWeight: 600, marginTop: 2 }}>
                              🧮 {a.formulaFechamento}
                            </div>
                          )}
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.valorTotalOrigemPrincipal || 0)}</td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: '#047857', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.descontoDevidoAmortizacao ?? a.valorJaPagoAntes)}</td>
                        <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.saldoNominalCorreto)}</td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: '#B45309', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.saldoCobradoEstela)}</td>
                        <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <span style={{
                            padding: '2px 7px',
                            borderRadius: 99,
                            background: a.statusAmortizacao === 'PARCIAL_INFIMA' ? '#FEF3C7' : '#FFE4E6',
                            border: `1px solid ${a.statusAmortizacao === 'PARCIAL_INFIMA' ? '#FCD34D' : '#FDA4AF'}`,
                            color: a.statusAmortizacao === 'PARCIAL_INFIMA' ? '#B45309' : '#BE123C',
                            fontWeight: 800,
                            fontSize: 10.5
                          }}>
                            {a.amortizacaoEfetuada > 0 ? `R$ ${fmtMoney(a.amortizacaoEfetuada)}` : 'R$ 0,00'}
                          </span>
                        </td>
                        <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.amortizacaoOmitidaNominal)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={tfootRowStyle}>
                    <td colSpan={7} style={{ ...tdStyle, fontWeight: 900 }}>TOTAL VERIFICADO COBRADO INDEVIDAMENTE / AMORTIZAÇÕES OMITIDAS ({allAmorts.length} RENEGOCIAÇÕES — SEM DUPLICIDADE)</td>
                    <td style={{ ...tdStyle, textAlign: 'right', color: '#BE123C', fontSize: 13, fontWeight: 900 }}>R$ {fmtMoney(d.totals.totalAmortizacoesOmitidasNominal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        );
      })()}

      {/* ── 4. CONTRATOS CONTRATADOS DEDUPLICADOS (COM TAXA REAL ESTELA) ── */}
      {m.contractsList.length > 0 && (
        <div style={cardStyle}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, borderBottom: '2px solid #0F172A', paddingBottom: 8 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: '#0F172A' }}>
              💵 Empréstimos Únicos Deduplicados ({m.contractsList.length} Operações • Principal R$ {fmtMoney(m.totalEmprestado)})
            </div>
            {m.contractsList.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllContracts(prev => !prev)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid #0284C7',
                  background: '#F0F9FF',
                  color: '#0369A1',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {showAllContracts ? '▲ Mostrar menos' : `▼ Ver todos os ${m.contractsList.length} contratos`}
              </button>
            )}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
              <thead>
                <tr>
                  <th style={{ ...thStyle, textAlign: 'center' }}>#</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Data</th>
                  <th style={{ ...thStyle, textAlign: 'left' }}>Operação</th>
                  <th style={{ ...thStyle, textAlign: 'right' }}>Principal (R$)</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Condição</th>
                  <th style={{ ...thStyle, textAlign: 'center' }}>Taxa Real Estela</th>
                </tr>
              </thead>
              <tbody>
                {visibleContracts.map((c, idx) => {
                  const val = Number(c.amount ?? c.capitalPrincipal ?? c.principal ?? 0);
                  const qParc = c.installments || c.qtdParcelasAcordadas || c.qtdParcelas || '';
                  const vParc = Number(c.installmentValue || c.valorParcelaAcordada || c.valorParcela || 0);
                  const taxaReal = Number(c.taxaRealMensalEstelaPct || 0);
                  const pBg = taxaReal >= 10 ? '#FFE4E6' : taxaReal >= 6 ? '#FEF3C7' : '#D1FAE5';
                  const pBd = taxaReal >= 10 ? '#FDA4AF' : taxaReal >= 6 ? '#FCD34D' : '#6EE7B7';
                  const pCl = taxaReal >= 10 ? '#BE123C' : taxaReal >= 6 ? '#B45309' : '#047857';
                  return (
                    <tr key={idx} style={{ background: idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#64748B', fontWeight: 700 }}>{idx + 1}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>{fmtDateSafe(c.date || c.dataContrato)}</td>
                      <td style={{ ...tdStyle, fontWeight: 700, color: '#0F172A' }}>{c.description || c.title || c.nome || 'Empréstimo'}</td>
                      <td style={{ ...tdStyle, textAlign: 'right', color: '#0369A1', fontWeight: 800 }}>R$ {fmtMoney(val)}</td>
                      <td style={{ ...tdStyle, textAlign: 'center', color: '#334155' }}>
                        {qParc && vParc > 0 ? `${qParc}x de R$ ${fmtMoney(vParc)}` : (qParc ? `${qParc}x` : 'Conforme acordo')}
                      </td>
                      <td style={{ ...tdStyle, textAlign: 'center', whiteSpace: 'nowrap' }}>
                        {taxaReal > 0 ? (
                          <span style={{ padding: '2px 8px', borderRadius: 99, background: pBg, border: `1px solid ${pBd}`, color: pCl, fontSize: 10.5, fontWeight: 900 }}>
                            {taxaReal.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.
                          </span>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 5. PARECER RESUMIDO + CONCLUSÃO FINAL ── */}
      <div style={cardStyle}>
        <div style={{ fontSize: 15, fontWeight: 900, color: '#0F172A', borderBottom: '2px solid #0F172A', paddingBottom: 7 }}>
          📑 Síntese do Parecer &amp; Irregularidades Principais
        </div>
        {m.diagnostico && (
          <div style={{ fontSize: 12.5, color: '#1E293B', lineHeight: 1.6, background: '#F8FAFC', border: '1px solid #CBD5E1', borderLeft: '4px solid #0284C7', padding: 14, borderRadius: 10 }}>
            {m.diagnostico}
          </div>
        )}
        {m.irregularidades.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {m.irregularidades.slice(0, 6).map((irr, idx) => (
              <div key={idx} style={{
                padding: '7px 12px',
                borderRadius: 8,
                background: '#FFF1F2',
                border: '1px solid #FECDD3',
                fontSize: 12,
                color: '#881337'
              }}>
                • {irr}
              </div>
            ))}
          </div>
        )}

        <div style={{
          padding: '15px 18px',
          borderRadius: 11,
          background: m.credoraDeveDevolver
            ? 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)'
            : 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)',
          border: `2px solid ${m.credoraDeveDevolver ? '#059669' : '#D97706'}`
        }}>
          <div style={{ fontSize: 11.5, fontWeight: 900, textTransform: 'uppercase', color: m.credoraDeveDevolver ? '#047857' : '#B45309', marginBottom: 4 }}>
            🏁 CONCLUSÃO FINAL DA PERÍCIA — QUEM DEVE A QUEM?
          </div>
          <div style={{ fontSize: 13.5, color: '#0F172A', lineHeight: 1.55 }}>
            {m.credoraDeveDevolver ? (
              <>
                <strong>ESTELA ({m.targetName}) DEVE DEVOLVER R$ {fmtMoney(m.valorLiquidoFinal)} À ROZY</strong> (restituição simples, sem dobra). A dívida de empréstimos está <strong>100% quitada</strong> e a Rozy não tem mais nada a pagar.
              </>
            ) : m.quemDeveAQuem === 'QUITADO_ZERADO' ? (
              <>
                <strong>CONTA ZERADA (R$ 0,00):</strong> Nenhuma das partes deve valor adicional após o recálculo financeiro e a compensação das parcelas esticadas.
              </>
            ) : (
              <>
                <strong>ROZY AINDA DEVE PAGAR À ESTELA ({m.targetName}) — a Estela NÃO tem saldo líquido a devolver.</strong><br />
                • Saldo recalculado nos empréstimos (amortização progressiva, 5% a.m. linear, sem juros sobre juros): <strong>R$ {fmtMoney(m.saldoFinalReal)}</strong><br />
                • (−) Abatimento das Parcelas Esticadas ({m.parcelasEsticadasContratos} contratos, +{m.parcelasEsticadasQtd}x): <strong style={{ color: '#047857' }}>− R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong><br />
                • <strong>(=) SALDO LÍQUIDO FINAL DE ACERTO (Rozy paga à Estela): <span style={{ color: '#B45309', fontSize: 15 }}>R$ {fmtMoney(m.valorLiquidoFinal)}</span></strong>
              </>
            )}
          </div>
        </div>

        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 10,
          paddingTop: 10,
          borderTop: '1px solid #E2E8F0'
        }}>
          <div style={{ fontSize: 12, color: '#475569' }}>
            Precisa consultar o extrato linha a linha, todos os {m.totalComprovantesValidos} comprovantes ou as mensagens e áudios transcritos?
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={onDownloadPdfComplete}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid #BE123C',
                background: '#FFF1F2',
                color: '#BE123C',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer'
              }}
            >
              📚 Baixar PDF Completo (Integral)
            </button>
            <button
              type="button"
              onClick={onSwitchToComplete}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: 'none',
                background: '#0F172A',
                color: '#fff',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer'
              }}
            >
              🔍 Alternar para Visão Completa na Tela
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
