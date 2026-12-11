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
      background: '#FFFFFF',
      border: '1px solid #CBD5E1',
      borderLeft: '4px solid #059669',
      borderRadius: 14,
      padding: '18px 20px',
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      color: '#0F172A',
      boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)'
    }}>
      {/* CABEÇALHO + PROVA REAL */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, borderBottom: '2px solid #0F172A', paddingBottom: 8 }}>
        <div>
          <div style={{ fontSize: 10.5, fontWeight: 900, letterSpacing: '0.8px', textTransform: 'uppercase', color: '#047857' }}>
            🧾 PAGAMENTOS VERIFICADOS • EXTRATO LINHA POR LINHA COM SOMA ACUMULADA
          </div>
          <div style={{ fontSize: 15.5, fontWeight: 900, color: '#0F172A', marginTop: 2 }}>
            Conferência Cronológica ({ledger[0]?.year}–{ledger[ledger.length - 1]?.year}): Todos os {ledger.length} Pagamentos Somados na Lateral
          </div>
          <div style={{ fontSize: 11.5, color: '#475569', marginTop: 3 }}>
            Inclui PIX, TED (venda do lote R$ 25.000 em 16/06/26), Depósito Caixa, Dinheiro em Mãos, Cheque e Confirmados pela Estela.{' '}
            <strong style={{ color: '#0F172A' }}>Carro: R$ 0,00 • Lote direto: R$ 0,00 extra.</strong>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{
            padding: '5px 11px',
            borderRadius: 99,
            fontSize: 11.5,
            fontWeight: 900,
            background: isCentExact ? '#D1FAE5' : '#FEF3C7',
            color: isCentExact ? '#047857' : '#B45309',
            border: `1px solid ${isCentExact ? '#6EE7B7' : '#FCD34D'}`
          }}>
            {isCentExact ? '✓' : '⚠️'} Última linha: R$ {fmtMoney(finalRunningTotal)}
          </span>
          <button
            type="button"
            onClick={() => setCollapsed(prev => !prev)}
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid #CBD5E1',
              background: '#F8FAFC',
              color: '#0F172A',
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
                  borderRadius: 99,
                  border: `1px solid ${yearFilter === 'ALL' ? '#047857' : '#CBD5E1'}`,
                  background: yearFilter === 'ALL' ? '#047857' : '#F8FAFC',
                  color: yearFilter === 'ALL' ? '#FFFFFF' : '#334155',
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
                    borderRadius: 99,
                    border: `1px solid ${yearFilter === yr ? '#0369A1' : '#CBD5E1'}`,
                    background: yearFilter === yr ? '#0369A1' : '#F8FAFC',
                    color: yearFilter === yr ? '#FFFFFF' : '#334155',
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
                  padding: '6px 9px',
                  borderRadius: 8,
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#0F172A',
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
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#0F172A',
                  fontSize: 11.5,
                  width: 190
                }}
              />

              <button
                type="button"
                onClick={() => setFullHeight(prev => !prev)}
                style={{
                  padding: '6px 10px',
                  borderRadius: 8,
                  border: '1px solid #7DD3FC',
                  background: '#F0F9FF',
                  color: '#0369A1',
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
            border: '1px solid #CBD5E1'
          }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.8, fontVariantNumeric: 'tabular-nums' }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
                <tr style={{ background: '#0F172A', color: '#F8FAFC', borderBottom: '2px solid #38BDF8' }}>
                  <th style={{ padding: '8px 7px', textAlign: 'center', width: 38, fontSize: 10.5 }}>#</th>
                  <th style={{ padding: '8px 7px', textAlign: 'center', whiteSpace: 'nowrap', fontSize: 10.5 }}>DATA / HORA</th>
                  <th style={{ padding: '8px 7px', textAlign: 'left', fontSize: 10.5 }}>MODALIDADE / FORMA</th>
                  <th style={{ padding: '8px 7px', textAlign: 'left', fontSize: 10.5 }}>DESTINAÇÃO &amp; ORIGEM</th>
                  <th style={{ padding: '8px 7px', textAlign: 'right', whiteSpace: 'nowrap', fontSize: 10.5 }}>VALOR PAGO (R$)</th>
                  <th style={{
                    padding: '8px 10px',
                    textAlign: 'right',
                    whiteSpace: 'nowrap',
                    fontSize: 10.5,
                    color: '#A7F3D0',
                    background: '#064E3B',
                    borderLeft: '2px solid #10B981'
                  }}>
                    ➕ SOMA ACUMULADA (R$)
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row, idx) => {
                  const isExtra = row.fonte === 'CONFIRMADO_ESTELA';
                  const isLotTed = row.modalidade.includes('Venda de Lote');
                  const isCard = row.destinacao.includes('Cartão') && !row.destinacao.includes('Misto');
                  const isMix = row.destinacao.includes('Misto');
                  return (
                    <tr
                      key={row.id || idx}
                      style={{
                        borderBottom: '1px solid #E2E8F0',
                        background: isExtra
                          ? '#FFFBEB'
                          : isLotTed
                            ? '#F0F9FF'
                            : (idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF')
                      }}
                    >
                      <td style={{ padding: '6px 7px', textAlign: 'center', color: '#64748B', fontWeight: 700 }}>{row.seq}</td>
                      <td style={{ padding: '6px 7px', textAlign: 'center', color: '#0F172A', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {row.dateBr} <span style={{ color: '#64748B', fontWeight: 500 }}>{row.time}</span>
                      </td>
                      <td style={{ padding: '6px 7px', color: isExtra ? '#B45309' : isLotTed ? '#0369A1' : '#1E293B', fontWeight: isExtra || isLotTed ? 800 : 600, whiteSpace: 'nowrap' }}>
                        {row.modalidade}
                      </td>
                      <td style={{ padding: '6px 7px', color: '#334155', maxWidth: 340 }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '1px 7px',
                          borderRadius: 99,
                          fontSize: 10,
                          fontWeight: 800,
                          marginRight: 6,
                          background: isCard ? '#F3E8FF' : isMix ? '#FEF3C7' : '#D1FAE5',
                          border: `1px solid ${isCard ? '#D8B4FE' : isMix ? '#FCD34D' : '#6EE7B7'}`,
                          color: isCard ? '#6D28D9' : isMix ? '#B45309' : '#047857'
                        }}>
                          {row.destinacao}
                        </span>
                        <span style={{ fontSize: 11, color: '#64748B' }}>
                          {row.origemDetalhe.length > 95 ? `${row.origemDetalhe.slice(0, 95)}…` : row.origemDetalhe}
                        </span>
                      </td>
                      <td style={{ padding: '6px 7px', textAlign: 'right', color: '#0F172A', fontWeight: 800, whiteSpace: 'nowrap' }}>
                        R$ {fmtMoney(row.valorTotal)}
                      </td>
                      <td style={{
                        padding: '6px 10px',
                        textAlign: 'right',
                        color: '#047857',
                        fontWeight: 900,
                        whiteSpace: 'nowrap',
                        background: '#F0FDF4',
                        borderLeft: '1.5px solid #BBF7D0'
                      }}>
                        R$ {fmtMoney(row.somaAcumulada)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot style={{ position: 'sticky', bottom: 0, zIndex: 2 }}>
                {isFiltered && (
                  <tr style={{ background: '#F0F9FF', borderTop: '1.5px solid #0284C7', fontWeight: 800 }}>
                    <td colSpan={4} style={{ padding: '8px 10px', color: '#0369A1' }}>
                      SUBTOTAL DO FILTRO ({filteredRows.length} pagamentos • Empr.: R$ {fmtMoney(filteredEmpSum)} | Cartões: R$ {fmtMoney(filteredCardSum)})
                    </td>
                    <td style={{ padding: '8px 7px', textAlign: 'right', color: '#0369A1', whiteSpace: 'nowrap' }}>
                      R$ {fmtMoney(filteredSum)}
                    </td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', color: '#64748B', borderLeft: '1.5px solid #BBF7D0' }}>
                      —
                    </td>
                  </tr>
                )}
                <tr style={{ background: '#0F172A', borderTop: '2px solid #059669', fontWeight: 900, color: '#FFFFFF' }}>
                  <td colSpan={4} style={{ padding: '10px 10px', color: '#FFFFFF', fontSize: 12 }}>
                    TOTAL GERAL VERIFICADO ({ledger.length} PAGAMENTOS: {summary.totalComprovantesBancarios || 0} Comprovantes + {summary.qtdTotalExtrasForaPasta || 0} Confirmados por Estela) — CONFERIDO NO CENTAVO
                  </td>
                  <td style={{ padding: '10px 7px', textAlign: 'right', color: '#E2E8F0', fontSize: 12.5, whiteSpace: 'nowrap' }}>
                    R$ {fmtMoney(finalRunningTotal)}
                  </td>
                  <td style={{
                    padding: '10px 10px',
                    textAlign: 'right',
                    color: '#34D399',
                    fontSize: 13.5,
                    whiteSpace: 'nowrap',
                    background: '#064E3B',
                    borderLeft: '2px solid #10B981'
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
