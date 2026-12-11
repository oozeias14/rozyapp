import React, { useMemo, useState } from 'react';
import { buildNegotiatedVsBilledCsv } from '../utils/installmentInflationEngine';

function fmtBRL(v) {
  return `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function NegotiatedVsBilledPanel({ negotiatedVsBilledAudit = null }) {
  const [filterType, setFilterType] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  const summary = negotiatedVsBilledAudit?.summary || {};
  const contracts = negotiatedVsBilledAudit?.contracts || [];
  const isZeroRate = Number(summary.monthlyRatePct ?? 5) === 0;
  const refDateBr = summary.dataReferenciaBr || new Date().toLocaleDateString('pt-BR');
  const avgEstelaRateStr = Number(summary.taxaMediaPonderadaEstelaPct ?? 5).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const q = searchTerm.trim().toLowerCase();

  const filteredContracts = useMemo(() => {
    return contracts.filter(c => {
      if (filterType === 'IRREGULAR' && c.tipoIrregularidade === 'CONFORME_NEGOCIADO') return false;
      if (filterType !== 'ALL' && filterType !== 'IRREGULAR' && c.tipoIrregularidade !== filterType) return false;
      if (!q) return true;
      return `${c.contratoNome} ${c.instituicao} ${c.dataNegociacaoBr} ${c.tituloIrregularidade} ${c.evidenciaNegociacao} ${c.evidenciaCobranca} ${c.valorParcelaNegociado} ${c.parcelasNegociadas} ${c.parcelasCobradas}`
        .toLowerCase()
        .includes(q);
    });
  }, [contracts, filterType, q]);

  const handleDownloadCsv = () => {
    if (!contracts.length) return;
    const csv = buildNegotiatedVsBilledCsv(negotiatedVsBilledAudit);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parcelas_extras_taxa_real_estela_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const getBadge = (tipo) => {
    if (tipo === 'ESTICAMENTO_PARCELAS') {
      return { bg: '#FFE4E6', border: '#FDA4AF', color: '#BE123C', label: '🚨 PARCELAS ESTICADAS' };
    }
    if (tipo === 'CONTADOR_REPETIDO') {
      return { bg: '#FEF3C7', border: '#FCD34D', color: '#B45309', label: '🔁 PARCELA REPETIDA' };
    }
    if (tipo === 'VALOR_PARCELA_INFLADO') {
      return { bg: '#F3E8FF', border: '#D8B4FE', color: '#6D28D9', label: '📈 VALOR INFLADO' };
    }
    return { bg: '#D1FAE5', border: '#6EE7B7', color: '#047857', label: '✅ CONFORME NEGOCIADO' };
  };

  const thStyle = {
    padding: '9px 10px',
    fontSize: 10.5,
    fontWeight: 800,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    color: '#F8FAFC',
    background: '#0F172A',
    borderBottom: '2px solid #38BDF8',
    whiteSpace: 'nowrap'
  };

  return (
    <div style={{
      background: '#FFFFFF',
      border: '1px solid #CBD5E1',
      borderRadius: 16,
      padding: '22px 24px',
      display: 'flex',
      flexDirection: 'column',
      gap: 16,
      color: '#0F172A',
      boxShadow: '0 14px 40px rgba(2, 6, 23, 0.3)'
    }}>
      {/* BANNER EDITORIAL DE CAPA */}
      <div style={{
        background: 'linear-gradient(135deg, #0B1224 0%, #172554 55%, #0C4A6E 100%)',
        borderBottom: '4px solid #38BDF8',
        borderRadius: 12,
        padding: '18px 22px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
        color: '#FFFFFF'
      }}>
        <div style={{ maxWidth: 820 }}>
          <div style={{ fontSize: 10, fontWeight: 900, letterSpacing: 1.4, color: '#7DD3FC', textTransform: 'uppercase' }}>
            ÓRBITA FORENSE • AUDITORIA INDIVIDUAL CONTRATO A CONTRATO
          </div>
          <div style={{ fontSize: 17, fontWeight: 900, color: '#FFFFFF', marginTop: 3 }}>
            Confronto de Empréstimos Negociados na Origem × Lançados nas Cobranças
          </div>
          <div style={{ fontSize: 12.2, color: '#CBD5E1', marginTop: 5, lineHeight: 1.5 }}>
            Varredura cronológica de todas as mensagens de texto e áudios transcritos comparando a <strong>palavra negociada na contratação</strong> contra o <strong>número de parcelas e valores efetivamente lançados pela credora nas cobranças mensais</strong>.{' '}
            {isZeroRate
              ? <>Modo <strong>SEM JUROS (0% a.m.)</strong> ativo: exibe apenas o valor nominal cobrado a mais.</>
              : <>Cálculo individual por contrato usando a <strong>TAXA REAL MENSAL (TIR) cobrada pela própria Estela em cada empréstimo</strong> (média ponderada <strong>{avgEstelaRateStr}% a.m.</strong>): cada parcela extra cobrada após a quitação justa rende juros compostos na mesma taxa daquele contrato mês a mês até <strong>{refDateBr}</strong> (Ref. 5% a.m.: <strong>{fmtBRL(summary.totalCom5pctRef)}</strong>).</>}
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={!contracts.length}
          style={{
            padding: '10px 15px',
            borderRadius: 9,
            background: contracts.length ? '#059669' : '#475569',
            border: 'none',
            color: '#fff',
            fontSize: 12,
            fontWeight: 800,
            cursor: contracts.length ? 'pointer' : 'not-allowed'
          }}
        >
          📊 Baixar Planilha Negociado × Cobrado (.csv)
        </button>
      </div>

      {/* 4 KPI CARDS EDITORIAIS COM TARJA LATERAL */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 12 }}>
        <div style={{ background: '#FFF1F2', border: '1px solid #FECDD3', borderLeft: '4px solid #E11D48', borderRadius: 11, padding: '13px 15px' }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: '#881337', textTransform: 'uppercase' }}>Contratos com Alteração Unilateral</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#BE123C', marginTop: 3 }}>
            {summary.qtdComIrregularidade || 0} <span style={{ fontSize: 13, color: '#64748B', fontWeight: 700 }}>/ {summary.totalContratosAuditados || 0} auditados</span>
          </div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 3 }}>
            {summary.qtdEsticamentoParcelas || 0} esticados • {summary.qtdContadorRepetido || 0} repetidos • {summary.qtdValorInflado || 0} inflados
          </div>
        </div>

        <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderLeft: '4px solid #D97706', borderRadius: 11, padding: '13px 15px' }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: '#92400E', textTransform: 'uppercase' }}>Parcelas Lançadas a Mais</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#B45309', marginTop: 3 }}>+{summary.totalParcelasExcedentes || 0}</div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 3 }}>Parcelas extras fora do que foi negociado</div>
        </div>

        <div style={{ background: '#FAF5FF', border: '1px solid #E9D5FF', borderLeft: '4px solid #7C3AED', borderRadius: 11, padding: '13px 15px' }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: '#581C87', textTransform: 'uppercase' }}>Diferença Cobrada a Mais (Nominal)</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#6D28D9', marginTop: 3 }}>{fmtBRL(summary.totalDiferencaIndevida)}</div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 3 }}>
            Negociado {fmtBRL(summary.totalNegociadoGeral)} → Cobrado {fmtBRL(summary.totalCobradoGeral)}
          </div>
        </div>

        <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderLeft: '4px solid #059669', borderRadius: 11, padding: '13px 15px' }}>
          <div style={{ fontSize: 10.5, fontWeight: 800, color: '#14532D', textTransform: 'uppercase' }}>
            {isZeroRate ? 'Total Indevido (0% Sem Juros)' : `Total Taxa Real Estela (${avgEstelaRateStr}% até ${refDateBr})`}
          </div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#047857', marginTop: 3 }}>{fmtBRL(summary.totalComJurosCompostos ?? summary.totalExpurgoComJuros5pct)}</div>
          <div style={{ fontSize: 11, color: '#64748B', marginTop: 3 }}>
            {isZeroRate
              ? 'Modo 0% a.m. — somente nominal cobrado a mais'
              : `Inclui +${fmtBRL(summary.totalJurosCompostos5pct ?? summary.totalJuros5pctLinear)} juros • Ref 5%: ${fmtBRL(summary.totalCom5pctRef)}`}
          </div>
        </div>
      </div>

      {/* FILTROS + BUSCA */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            { id: 'ALL', label: `Todos (${contracts.length})`, activeBg: '#0F172A' },
            { id: 'IRREGULAR', label: `🚨 Só Irregulares (${summary.qtdComIrregularidade || 0})`, activeBg: '#BE123C' },
            { id: 'ESTICAMENTO_PARCELAS', label: `Esticadas (+1/+2/+3) (${summary.qtdEsticamentoParcelas || 0})`, activeBg: '#E11D48' },
            { id: 'CONTADOR_REPETIDO', label: `🔁 Repetidas (${summary.qtdContadorRepetido || 0})`, activeBg: '#B45309' },
            { id: 'VALOR_PARCELA_INFLADO', label: `📈 Valor Inflado (${summary.qtdValorInflado || 0})`, activeBg: '#6D28D9' },
            { id: 'CONFORME_NEGOCIADO', label: `✅ Conformes (${summary.qtdConformes || 0})`, activeBg: '#047857' }
          ].map(f => {
            const active = filterType === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterType(f.id)}
                style={{
                  padding: '6px 11px',
                  borderRadius: 99,
                  fontSize: 11.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                  border: `1px solid ${active ? f.activeBg : '#CBD5E1'}`,
                  background: active ? f.activeBg : '#F8FAFC',
                  color: active ? '#FFFFFF' : '#334155'
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="🔍 Buscar contrato, valor (1700, 2790, 2596), banco ou data..."
          style={{
            minWidth: 280,
            padding: '8px 12px',
            borderRadius: 9,
            border: '1px solid #CBD5E1',
            background: '#FFFFFF',
            color: '#0F172A',
            fontSize: 12
          }}
        />
      </div>

      {/* TABELA COMPARATIVA INTERATIVA EDITORIAL */}
      <div style={{ overflowX: 'auto', border: '1px solid #CBD5E1', borderRadius: 11 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, textAlign: 'center' }}>#</th>
              <th style={thStyle}>Contrato / Empréstimo</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>Data Origem</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>Taxa Real Estela</th>
              <th style={thStyle}>Negociado na Origem</th>
              <th style={thStyle}>Lançado nas Cobranças</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>Nominal Indevido</th>
              <th style={{ ...thStyle, textAlign: 'right' }}>
                {isZeroRate ? 'Total (0%)' : `Composto Taxa Estela (até ${refDateBr})`}
              </th>
              <th style={thStyle}>Status Pericial</th>
              <th style={{ ...thStyle, textAlign: 'center' }}>Provas</th>
            </tr>
          </thead>
          <tbody>
            {filteredContracts.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ padding: 24, textAlign: 'center', color: '#64748B' }}>
                  Nenhum contrato encontrado com este filtro. Rode a perícia completa com o histórico do WhatsApp e transcrições carregados.
                </td>
              </tr>
            ) : filteredContracts.map((c, idx) => {
              const badge = getBadge(c.tipoIrregularidade);
              const isOpen = expandedId === c.id;
              const isIrreg = c.tipoIrregularidade !== 'CONFORME_NEGOCIADO';
              return (
                <React.Fragment key={c.id}>
                  <tr
                    onClick={() => setExpandedId(isOpen ? null : c.id)}
                    style={{
                      borderTop: '1px solid #E2E8F0',
                      cursor: 'pointer',
                      background: isOpen
                        ? '#F0F9FF'
                        : isIrreg
                          ? (idx % 2 === 1 ? '#FFF5F6' : '#FFFFFF')
                          : (idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF')
                    }}
                  >
                    <td style={{ padding: 10, textAlign: 'center', color: '#64748B', fontWeight: 700 }}>{idx + 1}</td>
                    <td style={{ padding: 10 }}>
                      <div style={{ fontWeight: 900, color: '#0F172A' }}>{c.contratoNome}</div>
                      <div style={{ fontSize: 11, color: isIrreg ? '#BE123C' : '#64748B', marginTop: 2 }}>
                        {c.tituloIrregularidade}
                      </div>
                    </td>
                    <td style={{ padding: 10, textAlign: 'center', whiteSpace: 'nowrap', color: '#1E293B' }}>
                      <strong>{c.dataNegociacaoBr}</strong>
                      <div style={{ fontSize: 10.5, color: '#64748B' }}>{c.horaNegociacao}</div>
                    </td>
                    <td style={{ padding: 10, textAlign: 'center', whiteSpace: 'nowrap' }}>
                      {Number(c.taxaAplicadaMensalPct || c.taxaRealEstelaPactuadaPct || 0) > 0 ? (
                        <span style={{ padding: '2px 8px', borderRadius: 99, background: '#FFE4E6', border: '1px solid #FDA4AF', color: '#BE123C', fontSize: 11, fontWeight: 900 }}>
                          {Number(c.taxaAplicadaMensalPct || c.taxaRealEstelaPactuadaPct).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.
                        </span>
                      ) : (
                        <span style={{ color: '#94A3B8', fontSize: 11 }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: 10, whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 900, color: '#047857' }}>
                        {c.parcelasNegociadas}x de {fmtBRL(c.valorParcelaNegociado)}
                      </div>
                      <div style={{ fontSize: 11, color: '#475569' }}>Total: {fmtBRL(c.totalNegociado)}</div>
                    </td>
                    <td style={{ padding: 10, whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 900, color: isIrreg ? '#BE123C' : '#0F172A' }}>
                        {c.parcelasCobradas}x de {fmtBRL(c.valorParcelaCobrado)}
                      </div>
                      <div style={{ fontSize: 11, color: isIrreg ? '#9F1239' : '#64748B' }}>
                        Total: {fmtBRL(c.totalCobrado)}
                      </div>
                    </td>
                    <td style={{ padding: 10, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {c.diferencaIndevida > 0 ? (
                        <>
                          <div style={{ fontWeight: 900, color: '#BE123C' }}>+{fmtBRL(c.diferencaIndevida)}</div>
                          <div style={{ fontSize: 10.5, color: '#B45309', fontWeight: 700 }}>
                            {c.parcelasExcedentes > 0 ? `+${c.parcelasExcedentes} parcela${c.parcelasExcedentes > 1 ? 's' : ''}` : 'Valor inflado'}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: '#047857', fontWeight: 800 }}>R$ 0,00</span>
                      )}
                    </td>
                    <td style={{ padding: 10, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {c.diferencaIndevida > 0 ? (
                        isZeroRate ? (
                          <span style={{ color: '#047857', fontWeight: 900 }}>{fmtBRL(c.diferencaIndevida)}</span>
                        ) : (
                          <>
                            <div style={{ fontWeight: 900, color: '#BE123C', fontSize: 13 }}>
                              {fmtBRL(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct)}
                            </div>
                            <div style={{ fontSize: 10.5, color: '#B45309' }}>
                              +{fmtBRL(c.jurosCompostos5pct ?? c.juros5pctLinear)} ({Number(c.taxaAplicadaMensalPct || 5).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.) • {Number(c.mesesCorridosAteHoje || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}m
                            </div>
                            {Number(c.totalComJuros5pctRef || 0) > 0 && (
                              <div style={{ fontSize: 10, color: '#64748B' }}>Ref 5%: {fmtBRL(c.totalComJuros5pctRef)}</div>
                            )}
                          </>
                        )
                      ) : (
                        <span style={{ color: '#94A3B8', fontSize: 11 }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: 10, whiteSpace: 'nowrap' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '3px 9px',
                        borderRadius: 99,
                        fontSize: 10.5,
                        fontWeight: 900,
                        background: badge.bg,
                        border: `1px solid ${badge.border}`,
                        color: badge.color
                      }}>
                        {badge.label}
                      </span>
                    </td>
                    <td style={{ padding: 10, textAlign: 'center' }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setExpandedId(isOpen ? null : c.id);
                        }}
                        style={{
                          padding: '5px 10px',
                          borderRadius: 7,
                          border: '1px solid #0284C7',
                          background: isOpen ? '#0F172A' : '#F0F9FF',
                          color: isOpen ? '#FFFFFF' : '#0369A1',
                          fontSize: 11,
                          fontWeight: 800,
                          cursor: 'pointer'
                        }}
                      >
                        {isOpen ? '▲ Ocultar' : '🔎 Provas'}
                      </button>
                    </td>
                  </tr>

                  {isOpen && (
                    <tr style={{ background: '#F8FAFC' }}>
                      <td colSpan={10} style={{ padding: 16, borderTop: '1px solid #CBD5E1' }}>
                        {c.diferencaIndevida > 0 && !isZeroRate && (
                          <div style={{ background: '#FFFFFF', border: '1px solid #CBD5E1', borderLeft: '4px solid #BE123C', borderRadius: 10, padding: '12px 14px', marginBottom: 12, fontSize: 12, color: '#1E293B', lineHeight: 1.5 }}>
                            <div style={{ marginBottom: 8 }}>
                              <strong style={{ color: '#0F172A' }}>📈 Memória de Cálculo — Taxa Real Individual da Estela ({Number(c.taxaAplicadaMensalPct || c.taxaRealEstelaPactuadaPct || 5).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.) em Juros Compostos Parcela a Parcela Após a Última Justa (até {refDateBr}):</strong><br />
                              {Number(c.principalBaseTaxa || c.principalEstimado || 0) > 0 && <>Principal Base: <strong>{fmtBRL(c.principalBaseTaxa || c.principalEstimado)}</strong> • </>}
                              1ª Parcela Justa: <strong>{c.dataPrimeiraParcelaBr || c.dataNegociacaoBr}</strong> • Última Parcela Justa ({c.parcelasNegociadas}/{c.parcelasNegociadas}): <strong style={{ color: '#047857' }}>{c.dataUltimaParcelaJustaBr || '-'}</strong> • 1ª Parcela Indevida: <strong style={{ color: '#BE123C' }}>{c.dataPrimeiraParcelaIndevidaBr || c.dataAlteracaoBr}</strong> → Total Atualizado: <strong style={{ color: '#BE123C' }}>{fmtBRL(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct)}</strong> (+{fmtBRL(c.jurosCompostos5pct ?? c.juros5pctLinear)} juros compostos • Ref 5% a.m.: {fmtBRL(c.totalComJuros5pctRef)}).
                            </div>
                            {Array.isArray(c.parcelasExtrasDetalhadas) && c.parcelasExtrasDetalhadas.length > 0 && (
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.2, border: '1px solid #E2E8F0', borderRadius: 6, overflow: 'hidden' }}>
                                <thead>
                                  <tr style={{ background: '#334155', color: '#FFFFFF', textAlign: 'left' }}>
                                    <th style={{ padding: '6px 8px' }}>Parcela Extra</th>
                                    <th style={{ padding: '6px 8px' }}>Mês/Ano (Venc.)</th>
                                    <th style={{ padding: '6px 8px', textAlign: 'right' }}>Valor Parcela</th>
                                    <th style={{ padding: '6px 8px', textAlign: 'right' }}>Saldo Acum. no Mês</th>
                                    <th style={{ padding: '6px 8px', textAlign: 'center' }}>Prazo até {refDateBr}</th>
                                    <th style={{ padding: '6px 8px', textAlign: 'right' }}>Juros ({Number(c.taxaAplicadaMensalPct || 5).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.)</th>
                                    <th style={{ padding: '6px 8px', textAlign: 'right' }}>Atualizado Hoje</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {c.parcelasExtrasDetalhadas.map((p, pIdx) => (
                                    <tr key={pIdx} style={{ borderTop: '1px solid #E2E8F0', background: pIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF' }}>
                                      <td style={{ padding: '6px 8px', fontWeight: 800, color: '#0F172A' }}>{p.labelParcela}</td>
                                      <td style={{ padding: '6px 8px', color: '#334155' }}>{p.mesAnoBr ? `${p.mesAnoBr} (${p.dataVencimentoBr})` : p.dataVencimentoBr}</td>
                                      <td style={{ padding: '6px 8px', textAlign: 'right', color: '#0F172A', fontWeight: 700 }}>{fmtBRL(p.valorNominal)}</td>
                                      <td style={{ padding: '6px 8px', textAlign: 'right', color: '#0369A1', fontWeight: 700 }}>{fmtBRL(p.saldoAcumuladoNoMes)}</td>
                                      <td style={{ padding: '6px 8px', textAlign: 'center', color: '#475569' }}>{Number(p.mesesAteHoje || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}m ({p.diasAteHoje}d)</td>
                                      <td style={{ padding: '6px 8px', textAlign: 'right', color: '#B45309', fontWeight: 700 }}>+{fmtBRL(p.jurosCompostos)}</td>
                                      <td style={{ padding: '6px 8px', textAlign: 'right', color: '#BE123C', fontWeight: 900 }}>{fmtBRL(p.valorAtualizadoHoje)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </div>
                        )}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, marginBottom: 12 }}>
                          <div style={{ background: '#F0FDF4', border: '1px solid #BBF7D0', borderRadius: 10, padding: 12 }}>
                            <div style={{ fontSize: 10.5, fontWeight: 900, color: '#047857', textTransform: 'uppercase', marginBottom: 4 }}>
                              ✓ Prova Literal do Acordo ({c.dataNegociacaoBr} {c.horaNegociacao})
                            </div>
                            <div style={{ fontSize: 12, color: '#14532D', lineHeight: 1.45 }}>{c.evidenciaNegociacao}</div>
                          </div>

                          <div style={{ background: '#FFF1F2', border: '1px solid #FECDD3', borderRadius: 10, padding: 12 }}>
                            <div style={{ fontSize: 10.5, fontWeight: 900, color: '#BE123C', textTransform: 'uppercase', marginBottom: 4 }}>
                              ✗ Prova Literal da Cobrança Estela ({c.dataAlteracaoBr})
                            </div>
                            <div style={{ fontSize: 12, color: '#881337', lineHeight: 1.45 }}>{c.evidenciaCobranca}</div>
                          </div>
                        </div>

                        {(c.historicoCronologico || []).length > 0 && (
                          <div style={{ border: '1px solid #CBD5E1', borderRadius: 8, padding: 11, background: '#FFFFFF' }}>
                            <div style={{ fontSize: 11, fontWeight: 800, color: '#0369A1', marginBottom: 6 }}>
                              📜 Trilha Cronológica Literal deste Contrato no WhatsApp ({c.historicoCronologico.length} ocorrências):
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 220, overflowY: 'auto' }}>
                              {c.historicoCronologico.map((h, hIdx) => (
                                <div key={hIdx} style={{ fontSize: 11.5, color: '#334155', borderBottom: '1px solid #E2E8F0', paddingBottom: 4 }}>
                                  <strong style={{ color: '#0369A1' }}>{h.isAudio ? '🎙️' : '💬'} [{h.dateBr} {h.time}]</strong>{' '}
                                  <strong style={{ color: '#0F172A' }}>{h.sender}</strong>{' '}
                                  <span style={{ color: '#B45309', fontWeight: 800 }}>
                                    ({h.kCurrent ? `${h.kCurrent}/${h.nTotal}` : `${h.nTotal}x`} de {fmtBRL(h.installmentVal)})
                                  </span>
                                  : {h.quote}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
