import React, { useState } from 'react';
import VerifiedPaymentsCumulativeTable from './VerifiedPaymentsCumulativeTable';

function fmtMoney(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function AnnualDossierPanel({
  dossier,
  allPaymentMethodsAudit,
  onDownloadPdfDossier,
  onDownloadWordDossier,
  onDownloadExcelDossier
}) {
  const [selectedYear, setSelectedYear] = useState('ALL');
  const [expandedMonths, setExpandedMonths] = useState({});
  const [expandAllPayments, setExpandAllPayments] = useState(false);

  if (!dossier || !Array.isArray(dossier.years) || dossier.years.length === 0) {
    return null;
  }

  const t = dossier.totals || {};
  const visibleYears = selectedYear === 'ALL'
    ? dossier.years
    : dossier.years.filter(y => y.year === selectedYear);

  function toggleMonth(monthKey) {
    setExpandedMonths(prev => ({ ...prev, [monthKey]: !prev[monthKey] }));
  }

  return (
    <div style={{
      background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.98), rgba(10, 16, 30, 0.99))',
      border: '1.5px solid rgba(56, 189, 248, 0.45)',
      borderRadius: 16,
      padding: '20px 22px',
      display: 'flex',
      flexDirection: 'column',
      gap: 18,
      boxShadow: '0 10px 32px rgba(0, 0, 0, 0.35)'
    }}>
      {/* CABEÇALHO DO DOSSIÊ ANUAL DA ROZY */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: '1px', textTransform: 'uppercase', color: '#38BDF8' }}>
            📂 DOSSIÊ PERICIAL SEPARADO POR ANO ({dossier.years[0]?.year}–{dossier.years[dossier.years.length - 1]?.year}) • SEM JUROS ADICIONADOS
          </div>
          <div style={{ fontSize: 18, fontWeight: 900, color: '#fff', marginTop: 3 }}>
            Auditoria Completa Ano a Ano: Empréstimos × Renegociações × Amortizações Omitidas × Pagamentos Mês a Mês
          </div>
          <div style={{ fontSize: 12, color: '#94A3B8', marginTop: 3 }}>
            Regra aplicada: <strong style={{ color: '#FCD34D' }}>Valores nominais ditados pela Estela (0% juros extras adicionados)</strong>, com Cartões e Empréstimos separados mês a mês em cada ano.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {onDownloadPdfDossier && (
            <button
              type="button"
              onClick={onDownloadPdfDossier}
              style={{
                padding: '9px 14px',
                borderRadius: 9,
                border: 'none',
                background: 'linear-gradient(135deg, #0284C7, #0369A1)',
                color: '#fff',
                fontWeight: 900,
                fontSize: 12,
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.35)'
              }}
            >
              📑 PDF Dossiê Ano a Ano
            </button>
          )}
          {onDownloadWordDossier && (
            <button
              type="button"
              onClick={onDownloadWordDossier}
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
              📄 Word Ano a Ano (.doc)
            </button>
          )}
          {onDownloadExcelDossier && (
            <button
              type="button"
              onClick={onDownloadExcelDossier}
              style={{
                padding: '9px 14px',
                borderRadius: 9,
                border: '1px solid rgba(16, 185, 129, 0.45)',
                background: 'rgba(16, 185, 129, 0.16)',
                color: '#34D399',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer'
              }}
            >
              📊 Excel (1 Aba por Ano)
            </button>
          )}
        </div>
      </div>

      {/* RESUMO CONSOLIDADO SEM JUROS ADICIONADOS */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))',
        gap: 10
      }}>
        <div style={{ padding: '12px 14px', borderRadius: 11, background: 'rgba(56,189,248,0.12)', border: '1px solid rgba(56,189,248,0.35)' }}>
          <div style={{ fontSize: 10.5, fontWeight: 900, color: '#7DD3FC', textTransform: 'uppercase' }}>💵 Empréstimos ({t.qtdEmprestimos} contr.)</div>
          <div style={{ fontSize: 18, fontWeight: 900, color: '#fff', marginTop: 3 }}>R$ {fmtMoney(t.totalPrincipalEmprestimos)}</div>
          <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 2 }}>Excesso parcelas (nominal): <strong style={{ color: '#FB7185' }}>+R$ {fmtMoney(t.totalExcessoParcelasNominal)}</strong></div>
        </div>
        <div style={{ padding: '12px 14px', borderRadius: 11, background: 'rgba(245,158,11,0.13)', border: '1px solid rgba(245,158,11,0.4)' }}>
          <div style={{ fontSize: 10.5, fontWeight: 900, color: '#FCD34D', textTransform: 'uppercase' }}>🔄 Renegociações ({t.qtdRenegociacoes})</div>
          <div style={{ fontSize: 18, fontWeight: 900, color: '#FCD34D', marginTop: 3 }}>R$ {fmtMoney(t.totalAmortizacoesOmitidasNominal)}</div>
          <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 2 }}>Amortizações omitidas ({t.qtdAmortizacoesOmitidas} eventos)</div>
        </div>
        <div style={{ padding: '12px 14px', borderRadius: 11, background: 'rgba(16,185,129,0.13)', border: '1px solid rgba(16,185,129,0.4)' }}>
          <div style={{ fontSize: 10.5, fontWeight: 900, color: '#34D399', textTransform: 'uppercase' }}>🟢 Pago em Empréstimos</div>
          <div style={{ fontSize: 18, fontWeight: 900, color: '#34D399', marginTop: 3 }}>R$ {fmtMoney(t.totalPagoEmprestimos)}</div>
          <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 2 }}>
            {t.rozyPagouAMaisSemJuros > 0
              ? `Excede o principal em +R$ ${fmtMoney(t.rozyPagouAMaisSemJuros)}`
              : `Faltam R$ ${fmtMoney(t.saldoNominalRestanteSemJuros)} do principal`}
          </div>
        </div>
        <div style={{ padding: '12px 14px', borderRadius: 11, background: 'rgba(139,92,246,0.13)', border: '1px solid rgba(139,92,246,0.4)' }}>
          <div style={{ fontSize: 10.5, fontWeight: 900, color: '#C084FC', textTransform: 'uppercase' }}>🟣 Pago em Cartões Dela</div>
          <div style={{ fontSize: 18, fontWeight: 900, color: '#C084FC', marginTop: 3 }}>R$ {fmtMoney(t.totalPagoCartoes)}</div>
          <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 2 }}>Total geral ({t.qtdPagamentos} pagamentos): <strong>R$ {fmtMoney(t.totalPagoGeral)}</strong></div>
        </div>
      </div>

      {/* TABELA DE PAGAMENTOS VERIFICADOS LINHA POR LINHA COM SOMA ACUMULADA (LOGO APÓS O RESUMO) */}
      {allPaymentMethodsAudit?.verifiedPaymentsLedger?.length > 0 && (
        <VerifiedPaymentsCumulativeTable allPaymentMethodsAudit={allPaymentMethodsAudit} />
      )}

      {/* SELETOR DE ANOS SEPARADOS (2021, 2022, 2023, 2024, 2025, 2026) */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setSelectedYear('ALL')}
            style={{
              padding: '8px 14px',
              borderRadius: 9,
              border: `1.5px solid ${selectedYear === 'ALL' ? '#38BDF8' : 'rgba(255,255,255,0.14)'}`,
              background: selectedYear === 'ALL' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255,255,255,0.04)',
              color: selectedYear === 'ALL' ? '#fff' : '#94A3B8',
              fontWeight: 900,
              fontSize: 12,
              cursor: 'pointer'
            }}
          >
            📅 Todos os Anos ({dossier.years.length})
          </button>
          {dossier.years.map(y => (
            <button
              key={y.year}
              type="button"
              onClick={() => setSelectedYear(y.year)}
              style={{
                padding: '8px 14px',
                borderRadius: 9,
                border: `1.5px solid ${selectedYear === y.year ? '#00E59B' : 'rgba(255,255,255,0.14)'}`,
                background: selectedYear === y.year ? 'rgba(0, 229, 155, 0.2)' : 'rgba(255,255,255,0.04)',
                color: selectedYear === y.year ? '#00E59B' : '#CBD5E1',
                fontWeight: 900,
                fontSize: 12.5,
                cursor: 'pointer'
              }}
            >
              {y.year}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setExpandAllPayments(prev => !prev)}
          style={{
            padding: '7px 12px',
            borderRadius: 8,
            border: '1px solid rgba(255,255,255,0.18)',
            background: 'rgba(255,255,255,0.06)',
            color: '#E2E8F0',
            fontSize: 11.5,
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          {expandAllPayments ? '▲ Recolher lançamentos de cada mês' : '▼ Abrir lançamentos de todos os meses'}
        </button>
      </div>

      {/* BLOCOS SEPARADOS ANO A ANO */}
      {visibleYears.map(y => (
        <div
          key={y.year}
          style={{
            background: 'rgba(8, 13, 25, 0.92)',
            border: '1.5px solid rgba(255, 255, 255, 0.12)',
            borderRadius: 14,
            padding: '18px 20px',
            display: 'flex',
            flexDirection: 'column',
            gap: 16
          }}
        >
          {/* HEADER DO ANO */}
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
            paddingBottom: 12,
            borderBottom: '1px solid rgba(255, 255, 255, 0.1)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{
                padding: '5px 13px',
                borderRadius: 8,
                background: 'linear-gradient(135deg, #0284C7, #10B981)',
                color: '#fff',
                fontWeight: 900,
                fontSize: 16
              }}>
                ANO {y.year}
              </span>
              <div style={{ fontSize: 12, color: '#CBD5E1' }}>
                <strong>{y.summary.qtdEmprestimos}</strong> empréstimo(s) •{' '}
                <strong>{y.summary.qtdRenegociacoes}</strong> renegociação(ões) •{' '}
                <strong>{y.summary.qtdMesesComPagamento}</strong> mês(es) com pagamento ({y.summary.qtdPagamentos} lançamentos)
              </div>
            </div>

            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: 12 }}>
              <span style={{ color: '#38BDF8', fontWeight: 800 }}>Pegou: R$ {fmtMoney(y.summary.totalPrincipalEmprestimos)}</span>
              <span style={{ color: '#34D399', fontWeight: 800 }}>Pagou Empr.: R$ {fmtMoney(y.summary.totalPagoEmprestimos)}</span>
              <span style={{ color: '#C084FC', fontWeight: 800 }}>Pagou Cartões: R$ {fmtMoney(y.summary.totalPagoCartoes)}</span>
              <span style={{ color: '#fff', fontWeight: 900 }}>Total Ano: R$ {fmtMoney(y.summary.totalPagoGeral)}</span>
            </div>
          </div>

          {y.observacaoAno && (
            <div style={{ padding: '9px 12px', borderRadius: 8, background: 'rgba(14, 165, 233, 0.1)', border: '1px solid rgba(56, 189, 248, 0.28)', fontSize: 12, color: '#E2E8F0', lineHeight: 1.5 }}>
              📌 {y.observacaoAno}
            </div>
          )}

          {/* ── BLOCO A: EMPRÉSTIMOS DO ANO (DATA, VALOR, QTD CONTRATADA × COBRADA) ── */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 900, color: '#38BDF8', marginBottom: 8 }}>
              A) 💵 Empréstimos de {y.year} — Datas, Valores, Qtd. Contratada × Qtd. Cobrada (Sem Juros Extras)
            </div>
            {y.loans.length === 0 ? (
              <div style={{ fontSize: 12, color: '#64748B', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
                Nenhum novo empréstimo principal registrado na origem em {y.year}.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: 'rgba(255,255,255,0.05)', color: '#94A3B8', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <th style={{ padding: '7px 8px', textAlign: 'center' }}>Data</th>
                      <th style={{ padding: '7px 8px', textAlign: 'left' }}>Empréstimo / Operação</th>
                      <th style={{ padding: '7px 8px', textAlign: 'right' }}>Valor Principal</th>
                      <th style={{ padding: '7px 8px', textAlign: 'right' }}>Parcela Mensal</th>
                      <th style={{ padding: '7px 8px', textAlign: 'center' }}>Qtd. Contratada</th>
                      <th style={{ padding: '7px 8px', textAlign: 'center' }}>Qtd. Cobrada</th>
                      <th style={{ padding: '7px 8px', textAlign: 'right' }}>Cobrado a Mais (Nominal)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {y.loans.map((l, idx) => (
                      <tr key={l.id || idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                        <td style={{ padding: '7px 8px', textAlign: 'center', color: '#CBD5E1', whiteSpace: 'nowrap' }}>{l.dateBr}</td>
                        <td style={{ padding: '7px 8px', color: '#fff', fontWeight: 700 }}>
                          {l.nome}
                          {l.irregular && (
                            <div style={{ fontSize: 10.5, color: '#FDA4AF', fontWeight: 600, marginTop: 2 }}>
                              🚨 {l.tituloIrregularidade}
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '7px 8px', textAlign: 'right', color: '#38BDF8', fontWeight: 800 }}>R$ {fmtMoney(l.principal)}</td>
                        <td style={{ padding: '7px 8px', textAlign: 'right', color: '#E2E8F0' }}>
                          {l.valorParcela > 0 ? `R$ ${fmtMoney(l.valorParcela)}` : '-'}
                        </td>
                        <td style={{ padding: '7px 8px', textAlign: 'center', color: '#A7F3D0', fontWeight: 700 }}>
                          {l.parcelasContratadas > 0 ? `${l.parcelasContratadas}x` : '-'}
                        </td>
                        <td style={{ padding: '7px 8px', textAlign: 'center', color: l.parcelasExtras > 0 ? '#FB7185' : '#CBD5E1', fontWeight: 800 }}>
                          {l.parcelasCobradas > 0 ? `${l.parcelasCobradas}x` : '-'}
                          {l.parcelasExtras > 0 && <span style={{ marginLeft: 5, fontSize: 10.5, background: 'rgba(244,63,94,0.22)', color: '#FDA4AF', padding: '1px 5px', borderRadius: 4 }}>+{l.parcelasExtras}x</span>}
                        </td>
                        <td style={{ padding: '7px 8px', textAlign: 'right', color: l.diferencaNominal > 0 ? '#FB7185' : '#64748B', fontWeight: l.diferencaNominal > 0 ? 900 : 500 }}>
                          {l.diferencaNominal > 0 ? `+ R$ ${fmtMoney(l.diferencaNominal)}` : 'R$ 0,00'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── BLOCO B: RENEGOCIAÇÕES DO ANO (ORIGEM, COMO PARTIU, VALORES MENSAIS) ── */}
          {y.renegotiations.length > 0 && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 900, color: '#FBBF24', marginBottom: 8 }}>
                B) 🔄 Renegociações de {y.year} — Como e De Onde Partiu Cada Uma (Datas e Valores Mensais)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {y.renegotiations.map(r => (
                  <div
                    key={r.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      background: 'rgba(245, 158, 11, 0.08)',
                      border: '1px solid rgba(245, 158, 11, 0.32)',
                      fontSize: 12,
                      color: '#E2E8F0',
                      lineHeight: 1.5
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <strong style={{ color: '#FCD34D', fontSize: 13 }}>📅 {r.dateBr} ({r.time}) — {r.titulo}</strong>
                        <span style={{ padding: '2px 7px', borderRadius: 5, background: 'rgba(16,185,129,0.2)', color: '#34D399', fontSize: 10.5, fontWeight: 800 }}>
                          ✅ CONCRETIZADA E COBRADA
                        </span>
                        {r.qtdEmprestimosJuntados > 0 && (
                          <span style={{ padding: '2px 7px', borderRadius: 5, background: 'rgba(56,189,248,0.2)', color: '#7DD3FC', fontSize: 10.5, fontWeight: 800 }}>
                            🔗 {r.qtdEmprestimosJuntados} empréstimo(s) juntado(s)
                          </span>
                        )}
                      </div>
                      <span style={{ fontWeight: 800, color: '#FDA4AF' }}>
                        Mensal: {r.valorMensalAntes > 0 ? `R$ ${fmtMoney(r.valorMensalAntes)} → ` : ''}R$ {fmtMoney(r.valorMensalDepois)}/mês
                      </span>
                    </div>

                    {/* RAIO-X DOS EMPRÉSTIMOS DE ORIGEM QUE FORAM JUNTADOS NESTA RENEGOCIAÇÃO */}
                    {Array.isArray(r.emprestimosOrigem) && r.emprestimosOrigem.length > 0 && (
                      <div style={{ margin: '8px 0', background: 'rgba(0,0,0,0.32)', border: '1px solid rgba(56,189,248,0.25)', borderRadius: 8, padding: '8px 10px' }}>
                        <div style={{ fontSize: 11, fontWeight: 900, color: '#7DD3FC', marginBottom: 5 }}>
                          📋 Origem Exata — {r.emprestimosOrigem.length} item(ns) que compõem esta renegociação:
                        </div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.2 }}>
                          <thead>
                            <tr style={{ color: '#94A3B8', borderBottom: '1px solid rgba(255,255,255,0.1)', textAlign: 'left' }}>
                              <th style={{ padding: '4px 6px' }}>Empréstimo de Origem</th>
                              <th style={{ padding: '4px 6px', textAlign: 'center' }}>Data Origem</th>
                              <th style={{ padding: '4px 6px', textAlign: 'right' }}>Principal Orig.</th>
                              <th style={{ padding: '4px 6px' }}>Condição / Pagas Antes</th>
                              <th style={{ padding: '4px 6px', textAlign: 'right' }}>Já Pago Antes</th>
                            </tr>
                          </thead>
                          <tbody>
                            {r.emprestimosOrigem.map((orig, oIdx) => (
                              <tr key={oIdx} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                                <td style={{ padding: '4px 6px', color: '#fff', fontWeight: 700 }}>{orig.nome}</td>
                                <td style={{ padding: '4px 6px', textAlign: 'center', color: '#CBD5E1' }}>{orig.dataOrigem}</td>
                                <td style={{ padding: '4px 6px', textAlign: 'right', color: '#38BDF8', fontWeight: 800 }}>R$ {fmtMoney(orig.principalOriginal)}</td>
                                <td style={{ padding: '4px 6px', color: '#CBD5E1' }}>{orig.condicaoPactuada} • <strong style={{ color: '#A7F3D0' }}>{orig.parcelasPagasAntes}</strong></td>
                                <td style={{ padding: '4px 6px', textAlign: 'right', color: '#34D399', fontWeight: 800 }}>R$ {fmtMoney(orig.valorPagoAntes)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* QUADRO DE FECHAMENTO: DESCONTO DEVIDO × DESCONTO DADO × INDEVIDO */}
                    {r.formulaFechamento && (
                      <div style={{
                        margin: '8px 0',
                        padding: '8px 11px',
                        borderRadius: 8,
                        background: 'rgba(244, 63, 94, 0.12)',
                        border: '1px solid rgba(244, 63, 94, 0.35)',
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: 8
                      }}>
                        <div>
                          <div style={{ fontSize: 10, color: '#94A3B8', fontWeight: 800 }}>ORIGEM (PRINCIPAL)</div>
                          <div style={{ fontSize: 13, color: '#38BDF8', fontWeight: 900 }}>R$ {fmtMoney(r.valorTotalOrigemPrincipal)}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 10, color: '#A7F3D0', fontWeight: 800 }}>DESCONTO DEVIDO (JÁ PAGO)</div>
                          <div style={{ fontSize: 13, color: '#34D399', fontWeight: 900 }}>R$ {fmtMoney(r.descontoDevidoAmortizacao)}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 10, color: '#BAE6FD', fontWeight: 800 }}>SALDO DEVIDO REAL</div>
                          <div style={{ fontSize: 13, color: '#fff', fontWeight: 900 }}>R$ {fmtMoney(r.saldoDevidoReal)}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 10, color: '#FDE68A', fontWeight: 800 }}>COBRADO PELA ESTELA</div>
                          <div style={{ fontSize: 13, color: '#FBBF24', fontWeight: 900 }}>R$ {fmtMoney(r.valorRenegociadoCobradoEstela)}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 10, color: '#CBD5E1', fontWeight: 800 }}>DESCONTO DADO ESTELA</div>
                          <div style={{ fontSize: 13, color: r.descontoEfetivamenteDadoEstela > 0 ? '#FCD34D' : '#FB7185', fontWeight: 900 }}>R$ {fmtMoney(r.descontoEfetivamenteDadoEstela)}</div>
                        </div>
                        <div>
                          <div style={{ fontSize: 10, color: '#FDA4AF', fontWeight: 800 }}>COBRADO INDEVIDO</div>
                          <div style={{ fontSize: 13.5, color: '#FB7185', fontWeight: 900 }}>R$ {fmtMoney(r.valorCobradoIndevido)}</div>
                        </div>
                        <div style={{ gridColumn: '1 / -1', fontSize: 11, color: '#FECDD3', borderTop: '1px solid rgba(244,63,94,0.25)', paddingTop: 5 }}>
                          <strong>🧮 Fechamento da conta:</strong> {r.formulaFechamento}
                        </div>
                      </div>
                    )}

                    <div><strong style={{ color: '#7DD3FC' }}>De onde partiu:</strong> {r.deOndePartiu}</div>
                    <div style={{ marginTop: 3 }}><strong style={{ color: '#A7F3D0' }}>Como ocorreu:</strong> {r.comoOcorreu}</div>
                    {r.provaExecucao && (
                      <div style={{ marginTop: 3 }}><strong style={{ color: '#34D399' }}>Comprovação de execução:</strong> {r.provaExecucao}</div>
                    )}
                    <div style={{ marginTop: 5, display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 11.5, color: '#CBD5E1' }}>
                      <span>• <strong>Antes:</strong> {r.parcelasAntes}</span>
                      <span>• <strong>Depois:</strong> {r.parcelasDepois}</span>
                    </div>
                    <div style={{ marginTop: 5, fontSize: 11, color: '#94A3B8', fontStyle: 'italic' }}>
                      Prova literal: {r.evidenciaLiteral}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── BLOCO C: AMORTIZAÇÕES QUE DEVERIAM SER FEITAS E FORAM OMITIDAS EM CADA RENEGOCIAÇÃO ── */}
          {y.omittedAmortizations.length > 0 && (
            <div>
              <div style={{ fontSize: 13, fontWeight: 900, color: '#FB7185', marginBottom: 8 }}>
                C) 🚨 Amortizações Omitidas em Cada Renegociação de {y.year} (Deveria Ter Amortizado × Deixou de Fazer)
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: 'rgba(244,63,94,0.12)', color: '#FECDD3', borderBottom: '1px solid rgba(244,63,94,0.3)' }}>
                      <th style={{ padding: '7px 8px', textAlign: 'center' }}>Data</th>
                      <th style={{ padding: '7px 8px', textAlign: 'left' }}>Renegociação / Operação</th>
                      <th style={{ padding: '7px 8px', textAlign: 'right' }}>Já Pago Antes</th>
                      <th style={{ padding: '7px 8px', textAlign: 'right' }}>Saldo Correto</th>
                      <th style={{ padding: '7px 8px', textAlign: 'right' }}>Cobrado Estela</th>
                      <th style={{ padding: '7px 8px', textAlign: 'right' }}>Amortização Omitida</th>
                    </tr>
                  </thead>
                  <tbody>
                    {y.omittedAmortizations.map(a => (
                      <tr key={a.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                        <td style={{ padding: '8px', textAlign: 'center', color: '#CBD5E1', whiteSpace: 'nowrap', verticalAlign: 'top' }}>{a.dateBr}</td>
                        <td style={{ padding: '8px', color: '#fff', verticalAlign: 'top' }}>
                          <strong>{a.renegociacaoTitulo}</strong>
                          <div style={{ fontSize: 11.5, color: '#CBD5E1', marginTop: 3, lineHeight: 1.45 }}>{a.explicacaoDetalhada}</div>
                          <div style={{ fontSize: 10.5, color: '#94A3B8', marginTop: 3, fontStyle: 'italic' }}>{a.evidenciaLiteral}</div>
                        </td>
                        <td style={{ padding: '8px', textAlign: 'right', color: '#34D399', fontWeight: 700, verticalAlign: 'top', whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.valorJaPagoAntes)}</td>
                        <td style={{ padding: '8px', textAlign: 'right', color: '#38BDF8', fontWeight: 700, verticalAlign: 'top', whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.saldoNominalCorreto)}</td>
                        <td style={{ padding: '8px', textAlign: 'right', color: '#FBBF24', fontWeight: 700, verticalAlign: 'top', whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.saldoCobradoEstela)}</td>
                        <td style={{ padding: '8px', textAlign: 'right', color: '#FB7185', fontWeight: 900, verticalAlign: 'top', whiteSpace: 'nowrap' }}>R$ {fmtMoney(a.amortizacaoOmitidaNominal)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── BLOCO D: PAGAMENTOS MENSAIS ESPECIFICADOS MÊS A MÊS (EMPRÉSTIMOS × CARTÕES SEPARADOS) ── */}
          <div>
            <div style={{ fontSize: 13, fontWeight: 900, color: '#34D399', marginBottom: 8 }}>
              D) 📆 Pagamentos Mensais Especificados de {y.year} — Empréstimos × Cartões Separados Mês a Mês
            </div>
            {y.months.length === 0 ? (
              <div style={{ fontSize: 12, color: '#64748B', padding: '8px 12px', background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
                Nenhum pagamento registrado em {y.year}.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {/* Tabela Resumo Mês a Mês do Ano */}
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                    <thead>
                      <tr style={{ background: 'rgba(16,185,129,0.1)', color: '#A7F3D0', borderBottom: '1px solid rgba(16,185,129,0.3)' }}>
                        <th style={{ padding: '7px 8px', textAlign: 'left' }}>Mês ({y.year})</th>
                        <th style={{ padding: '7px 8px', textAlign: 'center' }}>Qtd. Pagamentos</th>
                        <th style={{ padding: '7px 8px', textAlign: 'right' }}>Empréstimos (R$)</th>
                        <th style={{ padding: '7px 8px', textAlign: 'right' }}>Cartões Dela (R$)</th>
                        <th style={{ padding: '7px 8px', textAlign: 'right' }}>Outros (R$)</th>
                        <th style={{ padding: '7px 8px', textAlign: 'right' }}>Total do Mês (R$)</th>
                        <th style={{ padding: '7px 8px', textAlign: 'center' }}>Detalhes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {y.months.map(mo => {
                        const isOpen = expandAllPayments || Boolean(expandedMonths[mo.monthKey]);
                        return (
                          <React.Fragment key={mo.monthKey}>
                            <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)', background: isOpen ? 'rgba(56,189,248,0.06)' : 'transparent' }}>
                              <td style={{ padding: '7px 8px', fontWeight: 800, color: '#fff' }}>{mo.monthLabel}</td>
                              <td style={{ padding: '7px 8px', textAlign: 'center', color: '#CBD5E1' }}>{mo.qtdPagamentos}</td>
                              <td style={{ padding: '7px 8px', textAlign: 'right', color: '#34D399', fontWeight: 800 }}>R$ {fmtMoney(mo.totalEmprestimos)}</td>
                              <td style={{ padding: '7px 8px', textAlign: 'right', color: '#C084FC', fontWeight: 800 }}>R$ {fmtMoney(mo.totalCartoes)}</td>
                              <td style={{ padding: '7px 8px', textAlign: 'right', color: '#94A3B8' }}>R$ {fmtMoney(mo.totalOutros)}</td>
                              <td style={{ padding: '7px 8px', textAlign: 'right', color: '#fff', fontWeight: 900 }}>R$ {fmtMoney(mo.totalMes)}</td>
                              <td style={{ padding: '7px 8px', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  onClick={() => toggleMonth(mo.monthKey)}
                                  style={{
                                    padding: '3px 9px',
                                    borderRadius: 6,
                                    border: '1px solid rgba(56,189,248,0.4)',
                                    background: isOpen ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.05)',
                                    color: '#7DD3FC',
                                    fontSize: 11,
                                    fontWeight: 700,
                                    cursor: 'pointer'
                                  }}
                                >
                                  {isOpen ? '▲ Ocultar' : `▼ Ver ${mo.qtdPagamentos}`}
                                </button>
                              </td>
                            </tr>
                            {isOpen && (
                              <tr>
                                <td colSpan={7} style={{ padding: '8px 12px', background: 'rgba(0,0,0,0.35)' }}>
                                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.2 }}>
                                      <thead>
                                        <tr style={{ color: '#94A3B8', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
                                          <th style={{ padding: '4px 6px', textAlign: 'center' }}>Dia / Hora</th>
                                          <th style={{ padding: '4px 6px', textAlign: 'left' }}>Modalidade</th>
                                          <th style={{ padding: '4px 6px', textAlign: 'right' }}>Empréstimo</th>
                                          <th style={{ padding: '4px 6px', textAlign: 'right' }}>Cartão</th>
                                          <th style={{ padding: '4px 6px', textAlign: 'right' }}>Total</th>
                                          <th style={{ padding: '4px 6px', textAlign: 'left' }}>Explicação Centavo a Centavo (Composição &amp; Prova)</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {mo.payments.map((p, pIdx) => (
                                          <tr key={p.id || pIdx} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                                            <td style={{ padding: '4px 6px', textAlign: 'center', color: '#CBD5E1', whiteSpace: 'nowrap' }}>{p.dateBr} {p.diaSemana ? `(${p.diaSemana})` : ''} {p.time}</td>
                                            <td style={{ padding: '4px 6px', color: '#FCD34D', whiteSpace: 'nowrap' }}>{p.modalidade}</td>
                                            <td style={{ padding: '4px 6px', textAlign: 'right', color: '#34D399', fontWeight: 700 }}>R$ {fmtMoney(p.valorEmprestimo)}</td>
                                            <td style={{ padding: '4px 6px', textAlign: 'right', color: '#C084FC', fontWeight: 700 }}>R$ {fmtMoney(p.valorCartao)}</td>
                                            <td style={{ padding: '4px 6px', textAlign: 'right', color: '#fff', fontWeight: 800 }}>R$ {fmtMoney(p.valorTotal)}</td>
                                            <td style={{ padding: '4px 6px', color: '#CBD5E1' }}>{p.explicacaoCentavo || p.detalhe}</td>
                                          </tr>
                                        ))}
                                      </tbody>
                                  </table>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: 'rgba(0,229,155,0.1)', borderTop: '2px solid rgba(0,229,155,0.4)', fontWeight: 900 }}>
                        <td style={{ padding: '8px', color: '#fff' }}>TOTAL {y.year}</td>
                        <td style={{ padding: '8px', textAlign: 'center', color: '#fff' }}>{y.summary.qtdPagamentos}</td>
                        <td style={{ padding: '8px', textAlign: 'right', color: '#00E59B' }}>R$ {fmtMoney(y.summary.totalPagoEmprestimos)}</td>
                        <td style={{ padding: '8px', textAlign: 'right', color: '#C084FC' }}>R$ {fmtMoney(y.summary.totalPagoCartoes)}</td>
                        <td style={{ padding: '8px', textAlign: 'right', color: '#CBD5E1' }}>R$ {fmtMoney(y.summary.totalPagoOutros)}</td>
                        <td style={{ padding: '8px', textAlign: 'right', color: '#fff' }}>R$ {fmtMoney(y.summary.totalPagoGeral)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
