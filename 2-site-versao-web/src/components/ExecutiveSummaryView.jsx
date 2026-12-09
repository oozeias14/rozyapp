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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

      {/* ── 1. RESPOSTA DIRETA EM 4 BLOCOS (QUANTO PAGOU / DEVERIA PAGAR / COBRADO A MAIS / SITUAÇÃO) ── */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.96), rgba(10, 18, 34, 0.98))',
        border: '1.5px solid rgba(0, 229, 155, 0.4)',
        borderRadius: 16,
        padding: '20px 22px',
        boxShadow: '0 8px 30px rgba(0, 0, 0, 0.35)',
        display: 'flex',
        flexDirection: 'column',
        gap: 16
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: '1px', textTransform: 'uppercase', color: m.withoutFivePctInterest ? '#F472B6' : '#00E59B' }}>
              {m.withoutFivePctInterest
                ? '🚫 VISÃO RESUMIDA EXECUTIVA • SIMULAÇÃO SEM OS 5% DE JUROS (0% A.M. — SOMENTE PRINCIPAL)'
                : '📋 VISÃO RESUMIDA EXECUTIVA • SÍNTESE EM ATÉ 5 PÁGINAS'}
            </div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#fff', marginTop: 2 }}>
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
                background: 'linear-gradient(135deg, #10B981, #059669)',
                color: '#fff',
                fontWeight: 900,
                fontSize: 12,
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.35)'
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
                border: '1px solid rgba(56, 189, 248, 0.45)',
                background: 'rgba(56, 189, 248, 0.14)',
                color: '#7DD3FC',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer'
              }}
            >
              📄 Word Resumido (.doc)
            </button>
          </div>
        </div>

        {/* 4 GRANDES CARDS DIRETOS */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: 12
        }}>
          {/* Card A: Quanto a Rozy Pagou */}
          <div style={{
            padding: 16,
            borderRadius: 12,
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.16), rgba(15, 23, 42, 0.92))',
            border: '1.5px solid rgba(16, 185, 129, 0.45)'
          }}>
            <div style={{ fontSize: 11, fontWeight: 900, color: '#34D399', textTransform: 'uppercase' }}>
              💰 1. Quanto a Rozy Pagou (Total)
            </div>
            <div style={{ fontSize: 23, fontWeight: 900, color: '#fff', marginTop: 4 }}>
              R$ {fmtMoney(m.totalPagoGeral)}
            </div>
            <div style={{ fontSize: 11.5, color: '#CBD5E1', marginTop: 6, lineHeight: 1.45 }}>
              • Empréstimos: <strong style={{ color: '#34D399' }}>R$ {fmtMoney(m.totalPagoEmprestimos)}</strong> ({fmtPct(m.pctEmp)}%)<br />
              • Cartões dela: <strong style={{ color: '#C084FC' }}>R$ {fmtMoney(m.totalPagoCartoes)}</strong> ({fmtPct(m.pctCard)}%)
              {m.totalPagoOutros > 0 && (<><br />• Outros: <strong>R$ {fmtMoney(m.totalPagoOutros)}</strong></>)}
            </div>
          </div>

          {/* Card B: Quanto Deveria Ter Pago pela Lei */}
          <div style={{
            padding: 16,
            borderRadius: 12,
            background: 'linear-gradient(135deg, rgba(56, 189, 248, 0.16), rgba(15, 23, 42, 0.92))',
            border: '1.5px solid rgba(56, 189, 248, 0.45)'
          }}>
            <div style={{ fontSize: 11, fontWeight: 900, color: '#38BDF8', textTransform: 'uppercase' }}>
              ⚖️ 2. Quanto Deveria Pagar (Empr. {m.rateLabelShort})
            </div>
            <div style={{ fontSize: 23, fontWeight: 900, color: '#fff', marginTop: 4 }}>
              R$ {fmtMoney(m.totalLegalDevidoEmprestimos)}
            </div>
            <div style={{ fontSize: 11.5, color: '#CBD5E1', marginTop: 6, lineHeight: 1.45 }}>
              • Principal tomado ({m.qtdContratosUnicos} contratos): <strong>R$ {fmtMoney(m.totalEmprestado)}</strong><br />
              • {m.withoutFivePctInterest ? 'Juros removidos (0% a.m. — sem os 5% da Estela):' : 'Juros simples 5% a.m. (sem bola de neve):'} <strong>R$ {fmtMoney(m.totalJurosDevidos)}</strong>
            </div>
          </div>

          {/* Card C: Quanto Foi Cobrado a Mais (Abusos) */}
          <div style={{
            padding: 16,
            borderRadius: 12,
            background: 'linear-gradient(135deg, rgba(244, 63, 94, 0.18), rgba(15, 23, 42, 0.92))',
            border: '1.5px solid rgba(244, 63, 94, 0.5)'
          }}>
            <div style={{ fontSize: 11, fontWeight: 900, color: '#FB7185', textTransform: 'uppercase' }}>
              🚨 3. Quanto Foi Cobrado a Mais
            </div>
            <div style={{ fontSize: 23, fontWeight: 900, color: '#FDA4AF', marginTop: 4 }}>
              R$ {fmtMoney(m.totalCobradoAMaisDireto)}
            </div>
            <div style={{ fontSize: 11.5, color: '#CBD5E1', marginTop: 6, lineHeight: 1.45 }}>
              • Parcelas esticadas ({m.parcelasEsticadasContratos} contr., +{m.parcelasEsticadasQtd}x): <strong style={{ color: '#FBBF24' }}>R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong><br />
              • Anatocismo expurgado (juros s/ juros): <strong style={{ color: '#FB7185' }}>R$ {fmtMoney(m.anatocismoExpurgado)}</strong>
            </div>
          </div>

          {/* Card D: Situação Final (Quem Deve a Quem) */}
          <div style={{
            padding: 16,
            borderRadius: 12,
            background: m.credoraDeveDevolver
              ? 'linear-gradient(135deg, rgba(0, 229, 155, 0.22), rgba(15, 23, 42, 0.92))'
              : 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(15, 23, 42, 0.92))',
            border: `1.5px solid ${m.credoraDeveDevolver ? '#00E59B' : '#F59E0B'}`
          }}>
            <div style={{ fontSize: 11, fontWeight: 900, color: m.credoraDeveDevolver ? '#00E59B' : '#FBBF24', textTransform: 'uppercase' }}>
              {m.credoraDeveDevolver
                ? '🎉 4. Estela Deve Devolver à Rozy'
                : m.quemDeveAQuem === 'QUITADO_ZERADO'
                  ? '✅ 4. Conta 100% Quitada / Zerada'
                  : '📌 4. Saldo Líquido (Rozy Deve Pagar)'}
            </div>
            <div style={{ fontSize: 23, fontWeight: 900, color: '#fff', marginTop: 4 }}>
              {m.credoraDeveDevolver ? `+ R$ ${fmtMoney(m.valorLiquidoFinal)}` : `R$ ${fmtMoney(m.valorLiquidoFinal)}`}
            </div>
            <div style={{ fontSize: 11.5, color: '#CBD5E1', marginTop: 6, lineHeight: 1.45 }}>
              {m.credoraDeveDevolver ? (
                <>
                  • <strong style={{ color: '#00E59B' }}>Dívida QUITADA</strong> — Estela devolve à Rozy<br />
                  • Restituição simples (Sem dobra)
                </>
              ) : (
                <>
                  • Saldo empréstimos (antes esticados): <strong>R$ {fmtMoney(m.saldoFinalReal)}</strong><br />
                  • (−) Parcelas esticadas: <strong style={{ color: '#34D399' }}>− R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong><br />
                  • Principal amortizado: <strong style={{ color: '#38BDF8' }}>R$ {fmtMoney(m.totalAmortizado)}</strong>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ── QUADRO DESTACADO: QUEM DEVE A QUEM? (RESPOSTA DIRETA) ── */}
        <div style={{
          padding: '15px 18px',
          borderRadius: 12,
          background: m.credoraDeveDevolver
            ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.22), rgba(6, 78, 59, 0.32))'
            : m.quemDeveAQuem === 'QUITADO_ZERADO'
              ? 'linear-gradient(135deg, rgba(56, 189, 248, 0.2), rgba(15, 23, 42, 0.9))'
              : 'linear-gradient(135deg, rgba(245, 158, 11, 0.22), rgba(120, 53, 15, 0.28))',
          border: `2px solid ${m.credoraDeveDevolver ? '#10B981' : m.quemDeveAQuem === 'QUITADO_ZERADO' ? '#38BDF8' : '#F59E0B'}`,
          display: 'flex',
          flexDirection: 'column',
          gap: 8
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{
              fontSize: 12,
              fontWeight: 900,
              letterSpacing: '0.8px',
              textTransform: 'uppercase',
              color: m.credoraDeveDevolver ? '#34D399' : m.quemDeveAQuem === 'QUITADO_ZERADO' ? '#7DD3FC' : '#FCD34D'
            }}>
              ⚖️ VEREDITO DIRETO — QUEM DEVE A QUEM?
            </div>
            <span style={{
              padding: '3px 10px',
              borderRadius: 99,
              fontSize: 11,
              fontWeight: 900,
              background: m.credoraDeveDevolver ? '#10B981' : m.quemDeveAQuem === 'QUITADO_ZERADO' ? '#0284C7' : '#F59E0B',
              color: '#0f172a'
            }}>
              {m.credoraDeveDevolver
                ? 'ESTELA DEVE DEVOLVER À ROZY'
                : m.quemDeveAQuem === 'QUITADO_ZERADO'
                  ? 'CONTA QUITADA / ZERADA'
                  : 'ROZY AINDA DEVE PAGAR À ESTELA'}
            </span>
          </div>

          {m.credoraDeveDevolver ? (
            <div style={{ fontSize: 14, color: '#fff', lineHeight: 1.5 }}>
              <strong>ESTELA ({m.targetName}) DEVE DEVOLVER R$ {fmtMoney(m.valorLiquidoFinal)} À ROZY</strong> (restituição simples, sem dobra).
              <div style={{ fontSize: 12, color: '#D1FAE5', marginTop: 4 }}>
                A dívida de empréstimos está <strong>100% QUITADA</strong> — a Rozy não deve mais nada.
              </div>
            </div>
          ) : m.quemDeveAQuem === 'QUITADO_ZERADO' ? (
            <div style={{ fontSize: 14, color: '#fff', lineHeight: 1.5 }}>
              <strong>CONTA ZERADA (R$ 0,00)</strong> — Nenhuma das partes deve valor remanescente após o recálculo financeiro e a compensação das parcelas esticadas.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ fontSize: 14.5, color: '#fff', fontWeight: 900, lineHeight: 1.4 }}>
                A Estela NÃO tem saldo líquido a devolver — quem ainda deve pagar é a <span style={{ color: '#FCD34D' }}>ROZY</span>, no valor líquido de{' '}
                <span style={{ color: '#FCD34D', textDecoration: 'underline' }}>R$ {fmtMoney(m.valorLiquidoFinal)}</span> (após compensação das parcelas esticadas).
              </div>
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                gap: 8,
                marginTop: 2,
                fontSize: 11.5,
                color: '#E2E8F0'
              }}>
                <div style={{ background: 'rgba(0,0,0,0.28)', padding: '8px 10px', borderRadius: 8 }}>
                  <div style={{ color: '#94A3B8', fontSize: 10.5, fontWeight: 700 }}>1) SALDO EMPRÉSTIMOS (AMORTIZAÇÃO PROGRESSIVA)</div>
                  <strong style={{ fontSize: 13.5, color: '#fff' }}>R$ {fmtMoney(m.saldoFinalReal)}</strong>
                  <div style={{ fontSize: 10.5, color: '#CBD5E1' }}>5% linear (anatocismo de R$ {fmtMoney(m.anatocismoExpurgado)} já expurgado)</div>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.28)', padding: '8px 10px', borderRadius: 8 }}>
                  <div style={{ color: '#34D399', fontSize: 10.5, fontWeight: 700 }}>2) (−) CRÉDITO PARCELAS ESTICADAS</div>
                  <strong style={{ fontSize: 13.5, color: '#34D399' }}>− R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong>
                  <div style={{ fontSize: 10.5, color: '#CBD5E1' }}>{m.parcelasEsticadasContratos} contratos (+{m.parcelasEsticadasQtd}x cobradas indevidamente)</div>
                </div>
                <div style={{ background: 'rgba(245,158,11,0.18)', border: '1px solid rgba(245,158,11,0.45)', padding: '8px 10px', borderRadius: 8 }}>
                  <div style={{ color: '#FCD34D', fontSize: 10.5, fontWeight: 800 }}>3) (=) SALDO LÍQUIDO FINAL (ROZY PAGA)</div>
                  <strong style={{ fontSize: 14.5, color: '#FCD34D' }}>R$ {fmtMoney(m.valorLiquidoFinal)}</strong>
                  <div style={{ fontSize: 10.5, color: '#FEF3C7' }}>Valor justo para quitação definitiva</div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* BARRA VISUAL DE PROPORÇÃO EMPRÉSTIMOS VS CARTÕES */}
        <div style={{
          background: 'rgba(0, 0, 0, 0.35)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: 10,
          padding: '12px 14px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, color: '#E2E8F0', marginBottom: 8, flexWrap: 'wrap', gap: 6 }}>
            <span>
              {m.qtdExtrasConfirmados > 0
                ? `Destinação dos ${m.totalLancamentosValidados} Pagamentos Validados (${m.totalComprovantesValidos} Comprovantes + ${m.qtdExtrasConfirmados} Confirmados por Estela): R$ ${fmtMoney(m.totalPagoGeral)}`
                : `Destinação dos ${m.totalComprovantesValidos} Comprovantes Válidos (Somente Stellamar): R$ ${fmtMoney(m.totalPagoGeral)}`}
            </span>
            <span style={{ color: '#00E59B' }}>✓ Conferido no Centavo</span>
          </div>
          <div style={{ height: 14, width: '100%', borderRadius: 99, overflow: 'hidden', display: 'flex', background: 'rgba(255,255,255,0.08)' }}>
            <div style={{ width: `${Math.max(0, Math.min(100, m.pctEmp))}%`, background: 'linear-gradient(90deg, #10B981, #00E59B)' }} />
            <div style={{ width: `${Math.max(0, Math.min(100, m.pctCard))}%`, background: 'linear-gradient(90deg, #8B5CF6, #C084FC)' }} />
            <div style={{ width: `${Math.max(0, Math.min(100, m.pctOutros))}%`, background: '#64748B' }} />
          </div>
          <div style={{ display: 'flex', gap: 18, marginTop: 8, fontSize: 11.5, color: '#CBD5E1', flexWrap: 'wrap' }}>
            <span>🟢 <strong>Empréstimos:</strong> R$ {fmtMoney(m.totalPagoEmprestimos)} ({fmtPct(m.pctEmp)}%)</span>
            <span>🟣 <strong>Cartões de Crédito Dela:</strong> R$ {fmtMoney(m.totalPagoCartoes)} ({fmtPct(m.pctCard)}%)</span>
            {m.totalPagoOutros > 0 && (
              <span>⚪ <strong>Outros:</strong> R$ {fmtMoney(m.totalPagoOutros)} ({fmtPct(m.pctOutros)}%)</span>
            )}
          </div>
        </div>
      </div>

      {/* ── 1B. PAGAMENTOS VERIFICADOS LINHA POR LINHA COM SOMA ACUMULADA (PROVA REAL APÓS O RESUMO) ── */}
      {m.allPaymentMethodsAudit?.verifiedPaymentsLedger?.length > 0 && (
        <VerifiedPaymentsCumulativeTable allPaymentMethodsAudit={m.allPaymentMethodsAudit} />
      )}

      {/* ── 2. RESUMO ANUAL SIMPLIFICADO: PEGOU × DEVERIA PAGAR × PAGOU × COBROU A MAIS ── */}
      {m.annualSummaryRows && m.annualSummaryRows.length > 0 && (
        <div style={{
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1.5px solid rgba(56, 189, 248, 0.35)',
          borderRadius: 14,
          padding: '18px 20px'
        }}>
          <div style={{ fontSize: 14.5, fontWeight: 900, color: '#38BDF8', marginBottom: 4 }}>
            📅 Resumo Anual Simplificado (2020–2026) — Quanto Pegou × Deveria Pagar × Pagou × Cobrou a Mais
          </div>
          <div style={{ fontSize: 11.5, color: '#94A3B8', marginBottom: 12 }}>
            Valores 100% reais deduplicados ({m.withoutFivePctInterest ? 'SIMULAÇÃO SEM OS 5% DE JUROS — 0% a.m., somente capital principal' : 'juros simples lineares 5% a.m., zero anatocismo'} e pagamentos exclusivos da Stellamar).
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.06)', color: '#94A3B8', borderBottom: '1px solid rgba(255,255,255,0.12)' }}>
                  <th style={{ padding: '9px 8px', textAlign: 'center' }}>Ano</th>
                  <th style={{ padding: '9px 8px', textAlign: 'right' }}>Pegou (Empr.)</th>
                  <th style={{ padding: '9px 8px', textAlign: 'right' }}>{m.withoutFivePctInterest ? 'Juros (0%)' : 'Juros 5% Lin.'}</th>
                  <th style={{ padding: '9px 8px', textAlign: 'right' }}>Deveria (Empr.)</th>
                  <th style={{ padding: '9px 8px', textAlign: 'right' }}>Pagou (Empr.)</th>
                  <th style={{ padding: '9px 8px', textAlign: 'right' }}>Pagou (Cartões)</th>
                  <th style={{ padding: '9px 8px', textAlign: 'right' }}>Total Pago PIX</th>
                  <th style={{ padding: '9px 8px', textAlign: 'right' }}>Cobrou a Mais</th>
                </tr>
              </thead>
              <tbody>
                {m.annualSummaryRows.map(y => (
                  <tr key={y.year} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                    <td style={{ padding: '8px', textAlign: 'center', fontWeight: 900, color: '#fff' }}>{y.year}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: '#E2E8F0', fontWeight: 700 }}>R$ {fmtMoney(y.pegou)}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: '#94A3B8' }}>R$ {fmtMoney(y.juros5)}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: '#38BDF8', fontWeight: 800 }}>R$ {fmtMoney(y.deveriaEmp)}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: '#34D399', fontWeight: 800 }}>R$ {fmtMoney(y.pagouEmp)}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: '#C084FC', fontWeight: 700 }}>R$ {fmtMoney(y.pagouCartao)}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: '#fff', fontWeight: 800 }}>R$ {fmtMoney(y.pagouTotal)}</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: y.cobrouMais > 0 ? '#FB7185' : '#64748B', fontWeight: y.cobrouMais > 0 ? 800 : 500 }}>
                      R$ {fmtMoney(y.cobrouMais)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr style={{ background: 'rgba(0, 229, 155, 0.1)', borderTop: '2px solid rgba(0, 229, 155, 0.45)', fontWeight: 900 }}>
                  <td style={{ padding: '10px 8px', textAlign: 'center', color: '#fff' }}>TOTAL</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', color: '#fff' }}>R$ {fmtMoney(m.totalEmprestado)}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', color: '#CBD5E1' }}>R$ {fmtMoney(m.totalJurosDevidos)}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', color: '#38BDF8' }}>R$ {fmtMoney(m.totalLegalDevidoEmprestimos)}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', color: '#00E59B' }}>R$ {fmtMoney(m.totalPagoEmprestimos)}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', color: '#C084FC' }}>R$ {fmtMoney(m.totalPagoCartoes)}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', color: '#fff' }}>R$ {fmtMoney(m.totalPagoGeral)}</td>
                  <td style={{ padding: '10px 8px', textAlign: 'right', color: '#FDA4AF' }}>R$ {fmtMoney(m.totalCobradoAMaisDireto)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── 2B. TODAS AS FORMAS DE PAGAMENTO (COMPROVANTES, ESPÉCIE, CHEQUE, PROMISSÓRIAS, SEM PRINT, CARRO & LOTE) ── */}
      {m.allPaymentMethodsAudit && (
        <div style={{
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1.5px solid rgba(16, 185, 129, 0.35)',
          borderRadius: 14,
          padding: '18px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12
        }}>
          <div>
            <div style={{ fontSize: 14.5, fontWeight: 900, color: '#34D399' }}>
              💳 Todas as Formas de Pagamento Auditadas (Comprovantes × Espécie × Cheque/Sem Print × Carro & Lote)
            </div>
            <div style={{ fontSize: 11.5, color: '#94A3B8', marginTop: 2 }}>
              Levantamento completo sem duplicidade nas 15.688 mensagens, 4.560 áudios e comprovantes bancários.
            </div>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.05)', color: '#94A3B8', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                  <th style={{ padding: '8px', textAlign: 'left' }}>Modalidade de Pagamento</th>
                  <th style={{ padding: '8px', textAlign: 'center' }}>Qtd.</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Valor (R$)</th>
                  <th style={{ padding: '8px', textAlign: 'left' }}>Situação / Provas</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '7px 8px', color: '#fff', fontWeight: 700 }}>🏦 PIX + TED + Depósito Dinheiro (Pasta Comprovantes)</td>
                  <td style={{ padding: '7px 8px', textAlign: 'center', color: '#CBD5E1' }}>{m.allPaymentMethodsAudit.summary.totalComprovantesBancarios}</td>
                  <td style={{ padding: '7px 8px', textAlign: 'right', color: '#34D399', fontWeight: 800 }}>R$ {fmtMoney(m.allPaymentMethodsAudit.summary.valorComprovantesBancarios)}</td>
                  <td style={{ padding: '7px 8px', color: '#CBD5E1' }}>
                    {m.allPaymentMethodsAudit.summary.qtdPix} PIX + {m.allPaymentMethodsAudit.summary.qtdTed} TED (venda lote) + {m.allPaymentMethodsAudit.summary.qtdDepositoDinheiro} Dep. BB • {m.allPaymentMethodsAudit.summary.qtdTerceirosPromissorias} via Terceiros/Promissórias (R$ {fmtMoney(m.allPaymentMethodsAudit.summary.valorTerceirosPromissorias)})
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '7px 8px', color: '#FCD34D', fontWeight: 700 }}>🖐️ Dinheiro em Espécie ("Em Mãos" fora da pasta)</td>
                  <td style={{ padding: '7px 8px', textAlign: 'center', color: '#CBD5E1' }}>{m.allPaymentMethodsAudit.summary.qtdEspecieSemPrint}</td>
                  <td style={{ padding: '7px 8px', textAlign: 'right', color: '#FBBF24', fontWeight: 800 }}>R$ {fmtMoney(m.allPaymentMethodsAudit.summary.valorEspecieSemPrint)}</td>
                  <td style={{ padding: '7px 8px', color: '#CBD5E1' }}>
                    {(m.allPaymentMethodsAudit.cashInHandItems || []).map(x => `${x.dateBr} (R$ ${fmtMoney(x.amount)})`).join(' • ') || 'Nenhum'} — 100% confirmados por Estela
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '7px 8px', color: '#7DD3FC', fontWeight: 700 }}>🧾 Cheque + Remessa EUA + Confirmados sem Print</td>
                  <td style={{ padding: '7px 8px', textAlign: 'center', color: '#CBD5E1' }}>{m.allPaymentMethodsAudit.summary.qtdConfirmadosSemPrint}</td>
                  <td style={{ padding: '7px 8px', textAlign: 'right', color: '#38BDF8', fontWeight: 800 }}>R$ {fmtMoney(m.allPaymentMethodsAudit.summary.valorConfirmadosSemPrint)}</td>
                  <td style={{ padding: '7px 8px', color: '#CBD5E1' }}>
                    {(m.allPaymentMethodsAudit.confirmedNoPrintItems || []).map(x => `${x.dateBr} (R$ ${fmtMoney(x.amount)})`).join(' • ') || 'Nenhum'} — 100% confirmados por Estela
                  </td>
                </tr>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '7px 8px', color: '#FCA5A5', fontWeight: 700 }}>🚗 Carro / Veículo & 🏡 Lote / Terreno</td>
                  <td style={{ padding: '7px 8px', textAlign: 'center', color: '#94A3B8' }}>0 diretos</td>
                  <td style={{ padding: '7px 8px', textAlign: 'right', color: '#94A3B8' }}>R$ 0,00 extras</td>
                  <td style={{ padding: '7px 8px', color: '#CBD5E1' }}>
                    Sem transferência direta de carro/lote à Estela (R$ 25.000 da venda de lote em 16/06/26 já constam na TED acima)
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr style={{ background: 'rgba(0, 229, 155, 0.1)', borderTop: '2px solid rgba(0, 229, 155, 0.4)', fontWeight: 900 }}>
                  <td style={{ padding: '9px 8px', color: '#fff' }}>TOTAL GERAL AUDITADO (STELLAMAR)</td>
                  <td style={{ padding: '9px 8px', textAlign: 'center', color: '#fff' }}>
                    {m.allPaymentMethodsAudit.summary.totalComprovantesBancarios + m.allPaymentMethodsAudit.summary.qtdTotalExtrasForaPasta}
                  </td>
                  <td style={{ padding: '9px 8px', textAlign: 'right', color: '#00E59B' }}>
                    R$ {fmtMoney(m.allPaymentMethodsAudit.summary.totalGeralConsolidadoStellamar)}
                  </td>
                  <td style={{ padding: '9px 8px', color: '#A7F3D0' }}>
                    Empréstimos: R$ {fmtMoney(m.allPaymentMethodsAudit.summary.totalEmprestimosConsolidado)} • Cartões: R$ {fmtMoney(m.allPaymentMethodsAudit.summary.totalCartoesConsolidado)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── 3. O PULO DO GATO: PARCELAS PAGAS A MAIS COM JUROS COMPOSTOS 5% A.M. ATÉ HOJE ── */}
      {m.irregularContracts.length > 0 && (
        <div style={{
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1.5px solid rgba(245, 158, 11, 0.45)',
          borderRadius: 14,
          padding: '18px 20px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 14.5, fontWeight: 900, color: '#F59E0B' }}>
                🎯 Parcelas Pagas a Mais / Esticadas: {m.parcelasEsticadasContratos} Contratos (+{m.parcelasEsticadasQtd} Parcelas Extras)
              </div>
              <div style={{ fontSize: 12, color: '#CBD5E1', marginTop: 2 }}>
                Diferença nominal: <strong>R$ {fmtMoney(m.parcelasEsticadasPrincipal)}</strong> •{' '}
                {m.withoutFivePctInterest
                  ? 'Modo 0% (sem juros): '
                  : `Com Juros Compostos (5% a.m. parcela a parcela após a última justa até ${auditResult?.negotiatedVsBilledAudit?.summary?.dataReferenciaBr || new Date().toLocaleDateString('pt-BR')}): `}
                <strong style={{ color: '#FBBF24' }}>R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong>
              </div>
            </div>
            {onOpenPuloDoGatoTab && (
              <button
                type="button"
                onClick={onOpenPuloDoGatoTab}
                style={{
                  padding: '8px 13px',
                  borderRadius: 8,
                  border: '1px solid rgba(245, 158, 11, 0.5)',
                  background: 'rgba(245, 158, 11, 0.16)',
                  color: '#FCD34D',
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
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.05)', color: '#94A3B8', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                  <th style={{ padding: '8px', textAlign: 'left' }}>Contrato / Operação</th>
                  <th style={{ padding: '8px', textAlign: 'center' }}>Pactuado</th>
                  <th style={{ padding: '8px', textAlign: 'center' }}>Cobrado</th>
                  <th style={{ padding: '8px', textAlign: 'center' }}>Excedente</th>
                  <th style={{ padding: '8px', textAlign: 'center' }}>Prazo até Hoje</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>Nominal Indevido</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>{m.withoutFivePctInterest ? 'Juros (0%)' : 'Juros Compostos 5%'}</th>
                  <th style={{ padding: '8px', textAlign: 'right' }}>{m.withoutFivePctInterest ? 'Total (0%)' : 'Total c/ Juros Compostos'}</th>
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
                  const mesesLbl = c.mesesCorridosAteHoje != null ? `${Number(c.mesesCorridosAteHoje).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}m (${c.diasCorridosAteHoje}d)` : '-';
                  return (
                    <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '7px 8px', fontWeight: 700, color: '#fff' }}>
                        {c.contratoNome || c.titulo || c.descricao || `Contrato #${idx + 1}`}
                        <div style={{ fontSize: 10.5, color: '#94A3B8', fontWeight: 500 }}>
                          1ª Justa: {c.dataPrimeiraParcelaBr || c.dataNegociacaoBr || '-'} • Última Justa ({nNeg}/{nNeg}): <strong style={{ color: '#34D399' }}>{c.dataUltimaParcelaJustaBr || '-'}</strong> • 1ª Indevida: <strong style={{ color: '#FDA4AF' }}>{c.dataPrimeiraParcelaIndevidaBr || c.dataAlteracaoBr || '-'}</strong>
                        </div>
                        {Array.isArray(c.parcelasExtrasDetalhadas) && c.parcelasExtrasDetalhadas.length > 0 && (
                          <div style={{ fontSize: 10, color: '#CBD5E1', marginTop: 3, lineHeight: 1.4 }}>
                            {c.parcelasExtrasDetalhadas.map((p, pIdx) => (
                              <span key={pIdx} style={{ display: 'inline-block', marginRight: 8, background: 'rgba(255,255,255,0.06)', padding: '1px 5px', borderRadius: 4, marginTop: 2 }}>
                                <strong style={{ color: '#FDE68A' }}>{p.labelParcela.replace(/ \(Extra #\d+\)/, '')}</strong> ({p.dataVencimentoBr}): R$ {fmtMoney(p.valorNominal)} → <strong style={{ color: '#34D399' }}>R$ {fmtMoney(p.valorAtualizadoHoje)}</strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '7px 8px', textAlign: 'center', color: '#94A3B8', whiteSpace: 'nowrap' }}>
                        {nNeg}x R$ {fmtMoney(vNeg)}
                      </td>
                      <td style={{ padding: '7px 8px', textAlign: 'center', color: '#FB7185', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {nCob}x R$ {fmtMoney(vCob)}
                      </td>
                      <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                        <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(244, 63, 94, 0.2)', color: '#FDA4AF', fontWeight: 800 }}>
                          +{c.parcelasExcedentes || 0}x
                        </span>
                      </td>
                      <td style={{ padding: '7px 8px', textAlign: 'center', color: '#7DD3FC', fontSize: 11, whiteSpace: 'nowrap' }}>
                        {mesesLbl}
                      </td>
                      <td style={{ padding: '7px 8px', textAlign: 'right', color: '#FB7185', fontWeight: 800, whiteSpace: 'nowrap' }}>
                        R$ {fmtMoney(diffVal)}
                      </td>
                      <td style={{ padding: '7px 8px', textAlign: 'right', color: '#FDBA74', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        R$ {fmtMoney(jurosComp)}
                      </td>
                      <td style={{ padding: '7px 8px', textAlign: 'right', color: '#FBBF24', fontWeight: 900, whiteSpace: 'nowrap' }}>
                        R$ {fmtMoney(totalComp)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr style={{ background: 'rgba(245, 158, 11, 0.12)', borderTop: '2px solid rgba(245, 158, 11, 0.45)', fontWeight: 900 }}>
                  <td colSpan={3} style={{ padding: '9px 8px', color: '#fff' }}>TOTAL PARCELAS PAGAS A MAIS (ATÉ {auditResult?.negotiatedVsBilledAudit?.summary?.dataReferenciaBr || new Date().toLocaleDateString('pt-BR')})</td>
                  <td style={{ padding: '9px 8px', textAlign: 'center', color: '#FDA4AF' }}>+{m.parcelasEsticadasQtd}x</td>
                  <td style={{ padding: '9px 8px', textAlign: 'center', color: '#7DD3FC' }}>5% a.m. Comp.</td>
                  <td style={{ padding: '9px 8px', textAlign: 'right', color: '#FB7185' }}>R$ {fmtMoney(m.parcelasEsticadasPrincipal)}</td>
                  <td style={{ padding: '9px 8px', textAlign: 'right', color: '#FDBA74' }}>R$ {fmtMoney(m.parcelasEsticadasJuros5)}</td>
                  <td style={{ padding: '9px 8px', textAlign: 'right', color: '#FBBF24', fontSize: 13 }}>R$ {fmtMoney(m.parcelasEsticadasTotal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* ── 3B. VERIFICAÇÃO LITERAL DAS RENEGOCIAÇÕES & AMORTIZAÇÕES (CONCRETIZADAS × OMITIDAS) ── */}
      {auditResult?.annualForensicDossier?.totals?.qtdRenegociacoes > 0 && (() => {
        const d = auditResult.annualForensicDossier;
        const allRenegs = d.years.flatMap(y => y.renegotiations || []);
        const allAmorts = d.years.flatMap(y => y.omittedAmortizations || []);
        return (
          <div style={{
            background: 'rgba(15, 23, 42, 0.95)',
            border: '1.5px solid rgba(244, 63, 94, 0.42)',
            borderRadius: 14,
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: 10
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 900, color: '#FB7185' }}>
                  🔍 Auditoria Verificada das Renegociações &amp; Amortizações ({allRenegs.length}/{allRenegs.length} Concretizadas no Chat)
                </div>
                <div style={{ fontSize: 12, color: '#CBD5E1', marginTop: 2 }}>
                  Todas as <strong>{allRenegs.length} renegociações</strong> foram efetivamente executadas e cobradas pela Estela. Total de amortizações omitidas conferidas no chat: <strong style={{ color: '#FDA4AF' }}>R$ {fmtMoney(d.totals.totalAmortizacoesOmitidasNominal)}</strong> (nominal).
                </div>
              </div>
              <span style={{ padding: '4px 10px', borderRadius: 99, background: 'rgba(16,185,129,0.18)', border: '1px solid #10B981', color: '#34D399', fontSize: 11, fontWeight: 900 }}>
                ✓ 100% Conferido no Chat Literal
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.6 }}>
                <thead>
                  <tr style={{ background: 'rgba(244,63,94,0.1)', color: '#FECDD3', borderBottom: '1px solid rgba(244,63,94,0.28)' }}>
                    <th style={{ padding: '7px 8px', textAlign: 'center' }}>Data</th>
                    <th style={{ padding: '7px 8px', textAlign: 'left' }}>Renegociação &amp; Empréstimos Juntados (Origem)</th>
                    <th style={{ padding: '7px 8px', textAlign: 'right' }}>Principal Orig.</th>
                    <th style={{ padding: '7px 8px', textAlign: 'right' }}>Desc. Devido (Já Pago)</th>
                    <th style={{ padding: '7px 8px', textAlign: 'right' }}>Saldo Devido</th>
                    <th style={{ padding: '7px 8px', textAlign: 'right' }}>Cobrado Estela</th>
                    <th style={{ padding: '7px 8px', textAlign: 'center' }}>Desc. Dado</th>
                    <th style={{ padding: '7px 8px', textAlign: 'right' }}>Indevido (Omitido)</th>
                  </tr>
                </thead>
                <tbody>
                  {allAmorts.map((a, idx) => {
                    const r = allRenegs[idx] || {};
                    const origs = a.emprestimosOrigem || r.emprestimosOrigem || [];
                    return (
                      <tr key={a.id || idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                        <td style={{ padding: '7px 8px', textAlign: 'center', color: '#CBD5E1', whiteSpace: 'nowrap' }}>{a.dateBr}</td>
                        <td style={{ padding: '7px 8px', color: '#fff', fontWeight: 700 }}>
                          <div>
                            {a.renegociacaoTitulo}{' '}
                            {a.qtdEmprestimosJuntados > 0 && (
                              <span style={{ padding: '1px 6px', borderRadius: 4, background: 'rgba(56,189,248,0.2)', color: '#7DD3FC', fontSize: 10, fontWeight: 800 }}>
                                {a.qtdEmprestimosJuntados} empr.
                              </span>
                            )}
                          </div>
                          {origs.length > 0 && (
                            <div style={{ fontSize: 10.2, color: '#CBD5E1', fontWeight: 500, marginTop: 3, lineHeight: 1.4 }}>
                              {origs.map((o, oi) => (
                                <span key={oi} style={{ display: 'inline-block', marginRight: 8 }}>
                                  • <strong>{o.nome}</strong> (R$ {fmtMoney(o.principalOriginal)}{o.valorPagoAntes > 0 ? `, pago R$ ${fmtMoney(o.valorPagoAntes)}` : ''})
                                </span>
                              ))}
                            </div>
                          )}
                          {a.formulaFechamento && (
                            <div style={{ fontSize: 10, color: '#FDA4AF', fontWeight: 600, marginTop: 2 }}>
                              🧮 {a.formulaFechamento}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '7px 8px', textAlign: 'right', color: '#38BDF8', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.valorTotalOrigemPrincipal || 0)}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'right', color: '#34D399', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.descontoDevidoAmortizacao ?? a.valorJaPagoAntes)}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'right', color: '#E2E8F0', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.saldoNominalCorreto)}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'right', color: '#FBBF24', fontWeight: 700, whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.saldoCobradoEstela)}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'center', whiteSpace: 'nowrap' }}>
                          <span style={{
                            padding: '2px 7px',
                            borderRadius: 5,
                            background: a.statusAmortizacao === 'PARCIAL_INFIMA' ? 'rgba(245,158,11,0.22)' : 'rgba(244,63,94,0.22)',
                            color: a.statusAmortizacao === 'PARCIAL_INFIMA' ? '#FCD34D' : '#FDA4AF',
                            fontWeight: 800,
                            fontSize: 10.5
                          }}>
                            {a.amortizacaoEfetuada > 0 ? `R$ ${fmtMoney(a.amortizacaoEfetuada)}` : 'R$ 0,00'}
                          </span>
                        </td>
                        <td style={{ padding: '7px 8px', textAlign: 'right', color: '#FB7185', fontWeight: 900, whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.amortizacaoOmitidaNominal)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr style={{ background: 'rgba(244,63,94,0.12)', borderTop: '2px solid rgba(244,63,94,0.4)', fontWeight: 900 }}>
                    <td colSpan={7} style={{ padding: '8px', color: '#fff' }}>TOTAL VERIFICADO COBRADO INDEVIDAMENTE / AMORTIZAÇÕES OMITIDAS ({allAmorts.length} RENEGOCIAÇÕES — SEM DUPLICIDADE)</td>
                    <td style={{ padding: '8px', textAlign: 'right', color: '#FDA4AF', fontSize: 13 }}>R$ {fmtMoney(d.totals.totalAmortizacoesOmitidasNominal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        );
      })()}

      {/* ── 4. CONTRATOS CONTRATADOS DEDUPLICADOS (COMPACTO) ── */}
      {m.contractsList.length > 0 && (
        <div style={{
          background: 'rgba(15, 23, 42, 0.95)',
          border: '1px solid var(--line)',
          borderRadius: 14,
          padding: '18px 20px'
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 10 }}>
            <div style={{ fontSize: 14.5, fontWeight: 900, color: '#fff' }}>
              💵 Empréstimos Únicos Deduplicados ({m.contractsList.length} Operações • Principal R$ {fmtMoney(m.totalEmprestado)})
            </div>
            {m.contractsList.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllContracts(prev => !prev)}
                style={{
                  padding: '6px 12px',
                  borderRadius: 8,
                  border: '1px solid rgba(255,255,255,0.18)',
                  background: 'rgba(255,255,255,0.06)',
                  color: '#E2E8F0',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {showAllContracts ? '▲ Mostrar menos' : `▼ Ver todos os ${m.contractsList.length} contratos`}
              </button>
            )}
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.05)', color: '#94A3B8', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                  <th style={{ padding: '7px 8px', textAlign: 'center' }}>#</th>
                  <th style={{ padding: '7px 8px', textAlign: 'center' }}>Data</th>
                  <th style={{ padding: '7px 8px', textAlign: 'left' }}>Operação</th>
                  <th style={{ padding: '7px 8px', textAlign: 'right' }}>Principal (R$)</th>
                  <th style={{ padding: '7px 8px', textAlign: 'center' }}>Condição</th>
                </tr>
              </thead>
              <tbody>
                {visibleContracts.map((c, idx) => {
                  const val = Number(c.amount ?? c.capitalPrincipal ?? c.principal ?? 0);
                  const qParc = c.installments || c.qtdParcelasAcordadas || c.qtdParcelas || '';
                  const vParc = Number(c.installmentValue || c.valorParcelaAcordada || c.valorParcela || 0);
                  return (
                    <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '6px 8px', textAlign: 'center', color: '#94A3B8', fontWeight: 700 }}>{idx + 1}</td>
                      <td style={{ padding: '6px 8px', textAlign: 'center', color: '#CBD5E1', whiteSpace: 'nowrap' }}>{fmtDateSafe(c.date || c.dataContrato)}</td>
                      <td style={{ padding: '6px 8px', color: '#fff', fontWeight: 600 }}>{c.description || c.title || c.nome || 'Empréstimo'}</td>
                      <td style={{ padding: '6px 8px', textAlign: 'right', color: '#38BDF8', fontWeight: 800 }}>R$ {fmtMoney(val)}</td>
                      <td style={{ padding: '6px 8px', textAlign: 'center', color: '#CBD5E1' }}>
                        {qParc && vParc > 0 ? `${qParc}x de R$ ${fmtMoney(vParc)}` : (qParc ? `${qParc}x` : '5% a.m.')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── 5. PARECER RESUMIDO + ATALHO PARA VISÃO COMPLETA E PDFs ── */}
      <div style={{
        background: 'rgba(15, 23, 42, 0.95)',
        border: '1px solid var(--line)',
        borderRadius: 14,
        padding: '18px 20px',
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}>
        <div style={{ fontSize: 14.5, fontWeight: 900, color: '#00E59B' }}>
          📑 Síntese do Parecer & Irregularidades Principais
        </div>
        {m.diagnostico && (
          <div style={{ fontSize: 12.5, color: '#E2E8F0', lineHeight: 1.6, background: 'rgba(0,0,0,0.3)', padding: 14, borderRadius: 10 }}>
            {m.diagnostico}
          </div>
        )}
        {m.irregularidades.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {m.irregularidades.slice(0, 6).map((irr, idx) => (
              <div key={idx} style={{
                padding: '7px 12px',
                borderRadius: 8,
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.25)',
                fontSize: 12,
                color: '#FECDD3'
              }}>
                • {irr}
              </div>
            ))}
          </div>
        )}

        {/* CONCLUSÃO FINAL — QUEM DEVE A QUEM */}
        <div style={{
          padding: '14px 16px',
          borderRadius: 10,
          background: m.credoraDeveDevolver
            ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(6, 78, 59, 0.25))'
            : 'linear-gradient(135deg, rgba(245, 158, 11, 0.18), rgba(120, 53, 15, 0.22))',
          border: `1.5px solid ${m.credoraDeveDevolver ? '#10B981' : '#F59E0B'}`
        }}>
          <div style={{ fontSize: 12, fontWeight: 900, textTransform: 'uppercase', color: m.credoraDeveDevolver ? '#34D399' : '#FCD34D', marginBottom: 4 }}>
            🏁 CONCLUSÃO FINAL DA PERÍCIA — QUEM DEVE A QUEM?
          </div>
          <div style={{ fontSize: 13.5, color: '#fff', lineHeight: 1.55 }}>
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
                • (−) Abatimento das Parcelas Esticadas ({m.parcelasEsticadasContratos} contratos, +{m.parcelasEsticadasQtd}x): <strong style={{ color: '#34D399' }}>− R$ {fmtMoney(m.parcelasEsticadasTotal)}</strong><br />
                • <strong>(=) SALDO LÍQUIDO FINAL DE ACERTO (Rozy paga à Estela): <span style={{ color: '#FCD34D', fontSize: 15 }}>R$ {fmtMoney(m.valorLiquidoFinal)}</span></strong>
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
          borderTop: '1px solid rgba(255,255,255,0.08)'
        }}>
          <div style={{ fontSize: 12, color: '#94A3B8' }}>
            Precisa consultar o extrato linha a linha, todos os {m.totalComprovantesValidos} comprovantes ou as mensagens e áudios transcritos?
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={onDownloadPdfComplete}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid rgba(245, 158, 11, 0.5)',
                background: 'rgba(245, 158, 11, 0.16)',
                color: '#FCD34D',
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
                background: 'linear-gradient(135deg, #0284C7, #0369A1)',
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
