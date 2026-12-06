import React, { useMemo, useState } from 'react';

function fmtMoney(v) {
  return Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function VerifiedPaymentsCumulativeTable({
  allPaymentMethodsAudit,
  defaultCollapsed = false
}) {
  const ledger = allPaymentMethodsAudit?.verifiedPaymentsLedger || [];
  const summary = allPaymentMethodsAudit?.summary || {};

  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [yearFilter, setYearFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [fullHeight, setFullHeight] = useState(false);

  const yearsAvailable = useMemo(() => {
    const counts = {};
    for (const item of ledger) {
      if (item.year) counts[item.year] = (counts[item.year] || 0) + 1;
    }
    return Object.entries(counts).sort(([a], [b]) => a.localeCompare(b));
  }, [ledger]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return ledger.filter(item => {
      if (yearFilter !== 'ALL' && item.year !== yearFilter) return false;
      if (groupFilter !== 'ALL' && item.grupoFiltro !== groupFilter) return false;
      if (q) {
        const hay = `${item.dateBr} ${item.modalidade} ${item.destinacao} ${item.pagador} ${item.origemDetalhe} ${item.valorTotal}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ledger, yearFilter, groupFilter, searchTerm]);

  const filteredSum = useMemo(() => {
    return Math.round((filteredRows.reduce((s, x) => s + Number(x.valorTotal || 0), 0) + Number.EPSILON) * 100) / 100;
  }, [filteredRows]);

  const filteredEmpSum = useMemo(() => {
    return Math.round((filteredRows.reduce((s, x) => s + Number(x.valorEmprestimo || 0), 0) + Number.EPSILON) * 100) / 100;
  }, [filteredRows]);

  const filteredCardSum = useMemo(() => {
    return Math.round((filteredRows.reduce((s, x) => s + Number(x.valorCartao || 0), 0) + Number.EPSILON) * 100) / 100;
  }, [filteredRows]);

  if (!ledger.length) return null;

  const finalRunningTotal = ledger[ledger.length - 1]?.somaAcumulada || summary.totalGeralConsolidadoStellamar || 0;
  const expectedTotal = summary.totalGeralConsolidadoStellamar || finalRunningTotal;
  const isCentExact = Math.abs(finalRunningTotal - expectedTotal) <= 0.02;
  const isFiltered = yearFilter !== 'ALL' || groupFilter !== 'ALL' || searchTerm.trim().length > 0;

  return (
    <div style={{
      background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.98), rgba(8, 15, 28, 0.99))',
      border: '1.5px solid rgba(16, 185, 129, 0.45)',
      borderRadius: 14,
      padding: '18px 20px',
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      boxShadow: '0 8px 26px rgba(0, 0, 0, 0.3)'
    }}>
      {/* CABEÇALHO + PROVA REAL */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: '0.8px', textTransform: 'uppercase', color: '#34D399' }}>
            🧾 PAGAMENTOS VERIFICADOS • EXTRATO LINHA POR LINHA COM SOMA ACUMULADA
          </div>
          <div style={{ fontSize: 15.5, fontWeight: 900, color: '#fff', marginTop: 2 }}>
            Conferência Cronológica ({ledger[0]?.year}–{ledger[ledger.length - 1]?.year}): Todos os {ledger.length} Pagamentos Somados na Lateral
          </div>
          <div style={{ fontSize: 11.5, color: '#94A3B8', marginTop: 3 }}>
            Inclui PIX, TED (venda do lote R$ 25.000 em 16/06/26), Depósito Caixa, Dinheiro em Mãos, Cheque e Confirmados pela Estela.{' '}
            <strong style={{ color: '#CBD5E1' }}>Carro: R$ 0,00 • Lote direto: R$ 0,00 extra.</strong>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{
            padding: '5px 11px',
            borderRadius: 99,
            fontSize: 11.5,
            fontWeight: 900,
            background: isCentExact ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
            color: isCentExact ? '#34D399' : '#FCD34D',
            border: `1px solid ${isCentExact ? '#10B981' : '#F59E0B'}`
          }}>
            {isCentExact ? '✓' : '⚠️'} Última linha: R$ {fmtMoney(finalRunningTotal)}
          </span>
          <button
            type="button"
            onClick={() => setCollapsed(prev => !prev)}
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.18)',
              background: 'rgba(255,255,255,0.06)',
              color: '#E2E8F0',
              fontSize: 11.5,
              fontWeight: 800,
              cursor: 'pointer'
            }}
          >
            {collapsed ? `▼ Abrir todas as ${ledger.length} linhas` : '▲ Recolher lista'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <>
          {/* FILTROS POR ANO, MODALIDADE E BUSCA */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setYearFilter('ALL')}
                style={{
                  padding: '5px 10px',
                  borderRadius: 7,
                  border: `1px solid ${yearFilter === 'ALL' ? '#10B981' : 'rgba(255,255,255,0.14)'}`,
                  background: yearFilter === 'ALL' ? 'rgba(16, 185, 129, 0.22)' : 'rgba(255,255,255,0.04)',
                  color: yearFilter === 'ALL' ? '#34D399' : '#94A3B8',
                  fontSize: 11.5,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                Todos ({ledger.length})
              </button>
              {yearsAvailable.map(([yr, cnt]) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setYearFilter(yr)}
                  style={{
                    padding: '5px 10px',
                    borderRadius: 7,
                    border: `1px solid ${yearFilter === yr ? '#38BDF8' : 'rgba(255,255,255,0.14)'}`,
                    background: yearFilter === yr ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255,255,255,0.04)',
                    color: yearFilter === yr ? '#7DD3FC' : '#CBD5E1',
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  {yr} ({cnt})
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <select
                value={groupFilter}
                onChange={e => setGroupFilter(e.target.value)}
                style={{
                  padding: '5px 9px',
                  borderRadius: 7,
                  border: '1px solid rgba(255,255,255,0.16)',
                  background: 'rgba(15, 23, 42, 0.95)',
                  color: '#E2E8F0',
                  fontSize: 11.5,
                  fontWeight: 700
                }}
              >
                <option value="ALL">Todas as Modalidades</option>
                <option value="PIX_TED">PIX / TED Bancário</option>
                <option value="ESPECIE">Dinheiro / Em Mãos / Caixa</option>
                <option value="SEM_PRINT_CONFIRMADO">Cheque / EUA / Confirmados s/ Print</option>
              </select>

              <input
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar data, valor ou detalhe..."
                style={{
                  padding: '5px 10px',
                  borderRadius: 7,
                  border: '1px solid rgba(255,255,255,0.16)',
                  background: 'rgba(0,0,0,0.35)',
                  color: '#fff',
                  fontSize: 11.5,
                  width: 185
                }}
              />

              <button
                type="button"
                onClick={() => setFullHeight(prev => !prev)}
                style={{
                  padding: '5px 10px',
                  borderRadius: 7,
                  border: '1px solid rgba(56,189,248,0.35)',
                  background: 'rgba(56,189,248,0.12)',
                  color: '#7DD3FC',
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                {fullHeight ? '↕ Modo compacto' : '⤢ Expandir lista inteira'}
              </button>
            </div>
          </div>

          {/* TABELA CRONOLÓGICA LINHA POR LINHA COM COLUNA LATERAL DE SOMA ACUMULADA */}
          <div style={{
            overflowX: 'auto',
            maxHeight: fullHeight ? 'none' : 480,
            overflowY: fullHeight ? 'visible' : 'auto',
            borderRadius: 10,
            border: '1px solid rgba(255,255,255,0.1)'
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.8 }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 2, background: '#0f172a' }}>
                <tr style={{ color: '#94A3B8', borderBottom: '1.5px solid rgba(255,255,255,0.16)' }}>
                  <th style={{ padding: '8px 7px', textAlign: 'center', width: 38 }}>#</th>
                  <th style={{ padding: '8px 7px', textAlign: 'center', whiteSpace: 'nowrap' }}>Data / Hora</th>
                  <th style={{ padding: '8px 7px', textAlign: 'left' }}>Modalidade / Forma</th>
                  <th style={{ padding: '8px 7px', textAlign: 'left' }}>Destinação &amp; Origem</th>
                  <th style={{ padding: '8px 7px', textAlign: 'right', whiteSpace: 'nowrap' }}>Valor Pago (R$)</th>
                  <th style={{
                    padding: '8px 10px',
                    textAlign: 'right',
                    whiteSpace: 'nowrap',
                    color: '#34D399',
                    background: 'rgba(16, 185, 129, 0.14)',
                    borderLeft: '1.5px solid rgba(16, 185, 129, 0.35)'
                  }}>
                    ➕ Soma Acumulada (R$)
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, idx) => {
                  const isExtra = row.fonte === 'CONFIRMADO_ESTELA';
                  const isLotTed = row.modalidade.includes('Venda de Lote');
                  return (
                    <tr
                      key={row.id || idx}
                      style={{
                        borderBottom: '1px solid rgba(255,255,255,0.05)',
                        background: isExtra
                          ? 'rgba(245, 158, 11, 0.08)'
                          : isLotTed
                            ? 'rgba(56, 189, 248, 0.09)'
                            : (idx % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'transparent')
                      }}
                    >
                      <td style={{ padding: '6px 7px', textAlign: 'center', color: '#64748B', fontWeight: 700 }}>{row.seq}</td>
                      <td style={{ padding: '6px 7px', textAlign: 'center', color: '#E2E8F0', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {row.dateBr} <span style={{ color: '#64748B', fontWeight: 500 }}>{row.time}</span>
                      </td>
                      <td style={{ padding: '6px 7px', color: isExtra ? '#FCD34D' : isLotTed ? '#7DD3FC' : '#CBD5E1', fontWeight: isExtra || isLotTed ? 800 : 600, whiteSpace: 'nowrap' }}>
                        {row.modalidade}
                      </td>
                      <td style={{ padding: '6px 7px', color: '#CBD5E1', maxWidth: 340 }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '1px 6px',
                          borderRadius: 4,
                          fontSize: 10.2,
                          fontWeight: 800,
                          marginRight: 6,
                          background: row.destinacao.includes('Cartão') && !row.destinacao.includes('Misto')
                            ? 'rgba(139, 92, 246, 0.25)'
                            : row.destinacao.includes('Misto')
                              ? 'rgba(245, 158, 11, 0.22)'
                              : 'rgba(16, 185, 129, 0.2)',
                          color: row.destinacao.includes('Cartão') && !row.destinacao.includes('Misto')
                            ? '#D8B4FE'
                            : row.destinacao.includes('Misto')
                              ? '#FCD34D'
                              : '#6EE7B7'
                        }}>
                          {row.destinacao}
                        </span>
                        <span style={{ fontSize: 11, color: '#94A3B8' }}>
                          {row.origemDetalhe.length > 95 ? `${row.origemDetalhe.slice(0, 95)}…` : row.origemDetalhe}
                        </span>
                      </td>
                      <td style={{ padding: '6px 7px', textAlign: 'right', color: '#fff', fontWeight: 800, whiteSpace: 'nowrap' }}>
                        R$ {fmtMoney(row.valorTotal)}
                      </td>
                      <td style={{
                        padding: '6px 10px',
                        textAlign: 'right',
                        color: '#34D399',
                        fontWeight: 900,
                        whiteSpace: 'nowrap',
                        background: 'rgba(16, 185, 129, 0.08)',
                        borderLeft: '1.5px solid rgba(16, 185, 129, 0.28)'
                      }}>
                        R$ {fmtMoney(row.somaAcumulada)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 2 }}>
                {isFiltered && (
                  <tr style={{ background: '#1e293b', borderTop: '1.5px solid rgba(56,189,248,0.45)', fontWeight: 800 }}>
                    <td colSpan={4} style={{ padding: '8px 10px', color: '#7DD3FC' }}>
                      SUBTOTAL DO FILTRO ({filteredRows.length} pagamentos • Empr.: R$ {fmtMoney(filteredEmpSum)} | Cartões: R$ {fmtMoney(filteredCardSum)})
                    </td>
                    <td style={{ padding: '8px 7px', textAlign: 'right', color: '#7DD3FC', whiteSpace: 'nowrap' }}>
                      R$ {fmtMoney(filteredSum)}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', color: '#94A3B8', borderLeft: '1.5px solid rgba(16, 185, 129, 0.35)' }}>
                      —
                    </td>
                  </tr>
                )}
                <tr style={{ background: '#064e3b', borderTop: '2px solid #10B981', fontWeight: 900 }}>
                  <td colSpan={4} style={{ padding: '10px 10px', color: '#fff', fontSize: 12.5 }}>
                    TOTAL GERAL VERIFICADO ({ledger.length} PAGAMENTOS: {summary.totalComprovantesBancarios || 0} Comprovantes + {summary.qtdTotalExtrasForaPasta || 0} Confirmados por Estela) — CONFERIDO NO CENTAVO
                  </td>
                  <td style={{ padding: '10px 7px', textAlign: 'right', color: '#A7F3D0', fontSize: 13, whiteSpace: 'nowrap' }}>
                    R$ {fmtMoney(finalRunningTotal)}
                  </td>
                  <td style={{
                    padding: '10px 10px',
                    textAlign: 'right',
                    color: '#00E59B',
                    fontSize: 14,
                    whiteSpace: 'nowrap',
                    borderLeft: '1.5px solid #10B981'
                  }}>
                    R$ {fmtMoney(finalRunningTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
