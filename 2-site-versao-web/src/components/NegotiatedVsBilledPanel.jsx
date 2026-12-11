import React, { useMemo, useState } from 'react';
import { buildNegotiatedVsBilledCsv } from '../utils/installmentInflationEngine';

function fmtBRL(v) {
  return `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function NegotiatedVsBilledPanel({ negotiatedVsBilledAudit = null }) {
  const [filterType, setFilterType] = useState('ALL'); // 'ALL' | 'IRREGULAR' | 'ESTICAMENTO_PARCELAS' | 'CONTADOR_REPETIDO' | 'VALOR_PARCELA_INFLADO' | 'CONFORME_NEGOCIADO'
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
      return { bg: 'rgba(239, 68, 68, 0.2)', border: 'rgba(239, 68, 68, 0.5)', color: '#F87171', label: '🚨 PARCELAS ESTICADAS' };
    }
    if (tipo === 'CONTADOR_REPETIDO') {
      return { bg: 'rgba(245, 158, 11, 0.2)', border: 'rgba(245, 158, 11, 0.5)', color: '#FBBF24', label: '🔁 PARCELA REPETIDA' };
    }
    if (tipo === 'VALOR_PARCELA_INFLADO') {
      return { bg: 'rgba(168, 85, 247, 0.2)', border: 'rgba(168, 85, 247, 0.5)', color: '#C084FC', label: '📈 VALOR INFLADO' };
    }
    return { bg: 'rgba(16, 185, 129, 0.18)', border: 'rgba(16, 185, 129, 0.45)', color: '#34D399', label: '✅ CONFORME NEGOCIADO' };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* BANNER EXPLICATIVO "O PULO DO GATO" */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(239, 68, 68, 0.16), rgba(15, 23, 42, 0.92))',
        border: '1.5px solid rgba(248, 113, 113, 0.45)',
        borderRadius: 14,
        padding: '16px 20px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12
      }}>
        <div style={{ maxWidth: 820 }}>
          <div style={{ fontSize: 16, fontWeight: 900, color: '#FCA5A5', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>🎯</span> Confronto de Empréstimos Negociados na Origem × Lançados nas Cobranças
          </div>
          <div style={{ fontSize: 12.5, color: '#E2E8F0', marginTop: 6, lineHeight: 1.5 }}>
            Varredura cronológica de todas as mensagens de texto e áudios transcritos comparando a <strong>palavra negociada na contratação</strong> (ex.: 9x, 10x) contra o <strong>número de parcelas e valores efetivamente lançados pela credora nas tabelas mensais de cobrança</strong> (ex.: esticados para 12x/13x, contador k/N travado em meses seguidos ou valor da parcela inflado sem acordo).{' '}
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
            background: contracts.length ? 'linear-gradient(135deg, #059669, #10B981)' : 'rgba(255,255,255,0.08)',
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

      {/* 4 KPI CARDS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12 }}>
        <div style={{ background: 'rgba(239, 68, 68, 0.13)', border: '1px solid rgba(239, 68, 68, 0.42)', borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#F87171' }}>🚨 CONTRATOS COM ALTERAÇÃO UNILATERAL</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#fff', marginTop: 4 }}>
            {summary.qtdComIrregularidade || 0} <span style={{ fontSize: 13, color: '#FCA5A5', fontWeight: 700 }}>/ {summary.totalContratosAuditados || 0} auditados</span>
          </div>
          <div style={{ fontSize: 11, color: '#FECACA', marginTop: 3 }}>
            {summary.qtdEsticamentoParcelas || 0} esticados • {summary.qtdContadorRepetido || 0} repetidos • {summary.qtdValorInflado || 0} inflados
          </div>
        </div>

        <div style={{ background: 'rgba(245, 158, 11, 0.13)', border: '1px solid rgba(245, 158, 11, 0.42)', borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#FBBF24' }}>➕ PARCELAS LANÇADAS A MAIS</div>
          <div style={{ fontSize: 24, fontWeight: 900, color: '#fff', marginTop: 4 }}>+{summary.totalParcelasExcedentes || 0}</div>
          <div style={{ fontSize: 11, color: '#FDE68A', marginTop: 3 }}>
            Parcelas extras fora do que foi negociado
          </div>
        </div>

        <div style={{ background: 'rgba(168, 85, 247, 0.13)', border: '1px solid rgba(168, 85, 247, 0.42)', borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#C084FC' }}>💸 DIFERENÇA COBRADA A MAIS (PRINCIPAL)</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#fff', marginTop: 4 }}>{fmtBRL(summary.totalDiferencaIndevida)}</div>
          <div style={{ fontSize: 11, color: '#E9D5FF', marginTop: 3 }}>
            Negociado {fmtBRL(summary.totalNegociadoGeral)} → Cobrado {fmtBRL(summary.totalCobradoGeral)}
          </div>
        </div>

        <div style={{ background: 'rgba(16, 185, 129, 0.13)', border: '1px solid rgba(16, 185, 129, 0.42)', borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#34D399' }}>
            {isZeroRate ? '⚖️ TOTAL INDEVIDO (SEM JUROS — 0%)' : `📈 TOTAL TAXA REAL ESTELA (MÉDIA ${avgEstelaRateStr}% A.M. ATÉ ${refDateBr})`}
          </div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#fff', marginTop: 4 }}>{fmtBRL(summary.totalComJurosCompostos ?? summary.totalExpurgoComJuros5pct)}</div>
          <div style={{ fontSize: 11, color: '#A7F3D0', marginTop: 3 }}>
            {isZeroRate
              ? 'Modo 0% a.m. — somente nominal cobrado a mais'
              : `Inclui +${fmtBRL(summary.totalJurosCompostos5pct ?? summary.totalJuros5pctLinear)} juros compostos • Ref 5%: ${fmtBRL(summary.totalCom5pctRef)}`}
          </div>
        </div>
      </div>

      {/* FILTROS + BUSCA */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            { id: 'ALL', label: `Todos (${contracts.length})`, color: '#38BDF8' },
            { id: 'IRREGULAR', label: `🚨 Só Irregulares (${summary.qtdComIrregularidade || 0})`, color: '#EF4444' },
            { id: 'ESTICAMENTO_PARCELAS', label: `Esticadas (+1/+2/+3) (${summary.qtdEsticamentoParcelas || 0})`, color: '#F87171' },
            { id: 'CONTADOR_REPETIDO', label: `🔁 Repetidas (${summary.qtdContadorRepetido || 0})`, color: '#FBBF24' },
            { id: 'VALOR_PARCELA_INFLADO', label: `📈 Valor Inflado (${summary.qtdValorInflado || 0})`, color: '#C084FC' },
            { id: 'CONFORME_NEGOCIADO', label: `✅ Conformes (${summary.qtdConformes || 0})`, color: '#10B981' }
          ].map(f => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterType(f.id)}
              style={{
                padding: '6px 11px',
                borderRadius: 7,
                fontSize: 11.5,
                fontWeight: 800,
                cursor: 'pointer',
                border: `1px solid ${filterType === f.id ? f.color : 'rgba(255,255,255,0.12)'}`,
                background: filterType === f.id ? `${f.color}28` : 'transparent',
                color: filterType === f.id ? f.color : 'var(--ink2)'
              }}
            >
              {f.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="🔍 Buscar contrato, valor (1700, 2790, 2596), banco ou data..."
          style={{
            minWidth: 280,
            padding: '8px 12px',
            borderRadius: 8,
            border: '1px solid rgba(255,255,255,0.15)',
            background: 'rgba(0,0,0,0.35)',
            color: '#fff',
            fontSize: 12
          }}
        />
      </div>

      {/* TABELA COMPARATIVA INTERATIVA */}
      <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ background: 'rgba(15, 23, 42, 0.94)', color: '#38BDF8', textAlign: 'left' }}>
              <th style={{ padding: 10 }}>#</th>
              <th style={{ padding: 10 }}>Contrato / Empréstimo</th>
              <th style={{ padding: 10 }}>Data Origem</th>
              <th style={{ padding: 10, textAlign: 'center', color: '#FCA5A5' }}>Taxa Real Estela</th>
              <th style={{ padding: 10, color: '#34D399' }}>Negociado na Origem</th>
              <th style={{ padding: 10, color: '#F87171' }}>Lançado nas Cobranças</th>
              <th style={{ padding: 10, textAlign: 'right', color: '#FBBF24' }}>Nominal Indevido</th>
              <th style={{ padding: 10, textAlign: 'right', color: '#34D399' }}>
                {isZeroRate ? 'Total (0%)' : `Composto Taxa Estela (até ${refDateBr})`}
              </th>
              <th style={{ padding: 10 }}>Status Pericial</th>
              <th style={{ padding: 10, textAlign: 'center' }}>Provas</th>
            </tr>
          </thead>
          <tbody>
            {filteredContracts.length === 0 ? (
              <tr>
                <td colSpan={10} style={{ padding: 24, textAlign: 'center', color: 'var(--ink2)' }}>
                  Nenhum contrato encontrado com este filtro. Rode a perícia completa com o histórico do WhatsApp e transcrições carregados.
                </td>
              </tr>
            ) : filteredContracts.map((c, idx) => {
              const badge = getBadge(c.tipoIrregularidade);
              const isOpen = expandedId === c.id;
              return (
                <React.Fragment key={c.id}>
                  <tr
                    onClick={() => setExpandedId(isOpen ? null : c.id)}
                    style={{
                      borderTop: '1px solid rgba(255,255,255,0.07)',
                      cursor: 'pointer',
                      background: isOpen
                        ? 'rgba(56, 189, 248, 0.1)'
                        : c.tipoIrregularidade !== 'CONFORME_NEGOCIADO'
                          ? 'rgba(239, 68, 68, 0.04)'
                          : 'transparent'
                    }}
                  >
                    <td style={{ padding: 10, color: 'var(--ink2)', fontWeight: 700 }}>{idx + 1}</td>
                    <td style={{ padding: 10 }}>
                      <div style={{ fontWeight: 900, color: '#fff' }}>{c.contratoNome}</div>
                      <div style={{ fontSize: 11, color: c.tipoIrregularidade !== 'CONFORME_NEGOCIADO' ? '#FCA5A5' : 'var(--ink2)', marginTop: 2 }}>
                        {c.tituloIrregularidade}
                      </div>
                    </td>
                    <td style={{ padding: 10, whiteSpace: 'nowrap', color: '#E2E8F0' }}>
                      <strong>{c.dataNegociacaoBr}</strong>
                      <div style={{ fontSize: 10.5, color: 'var(--ink2)' }}>{c.horaNegociacao}</div>
                    </td>
                    <td style={{ padding: 10, textAlign: 'center', whiteSpace: 'nowrap' }}>
                      {Number(c.taxaAplicadaMensalPct || c.taxaRealEstelaPactuadaPct || 0) > 0 ? (
                        <span style={{ padding: '2px 7px', borderRadius: 99, background: 'rgba(244, 63, 94, 0.2)', border: '1px solid rgba(251, 113, 133, 0.5)', color: '#FDA4AF', fontSize: 11, fontWeight: 900 }}>
                          {Number(c.taxaAplicadaMensalPct || c.taxaRealEstelaPactuadaPct).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}% a.m.
                        </span>
                      ) : (
                        <span style={{ color: 'var(--ink2)', fontSize: 11 }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: 10, whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 900, color: '#34D399' }}>
                        {c.parcelasNegociadas}x de {fmtBRL(c.valorParcelaNegociado)}
                      </div>
                      <div style={{ fontSize: 11, color: '#A7F3D0' }}>Total: {fmtBRL(c.totalNegociado)}</div>
                    </td>
                    <td style={{ padding: 10, whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 900, color: c.tipoIrregularidade !== 'CONFORME_NEGOCIADO' ? '#F87171' : '#fff' }}>
                        {c.parcelasCobradas}x de {fmtBRL(c.valorParcelaCobrado)}
                      </div>
                      <div style={{ fontSize: 11, color: c.tipoIrregularidade !== 'CONFORME_NEGOCIADO' ? '#FCA5A5' : 'var(--ink2)' }}>
                        Total: {fmtBRL(c.totalCobrado)}
                      </div>
                    </td>
                    <td style={{ padding: 10, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {c.diferencaIndevida > 0 ? (
                        <>
                          <div style={{ fontWeight: 900, color: '#FBBF24' }}>+{fmtBRL(c.diferencaIndevida)}</div>
                          <div style={{ fontSize: 10.5, color: '#FDE68A' }}>
                            {c.parcelasExcedentes > 0 ? `+${c.parcelasExcedentes} parcela${c.parcelasExcedentes > 1 ? 's' : ''}` : 'Valor inflado'}
                          </div>
                        </>
                      ) : (
                        <span style={{ color: '#34D399', fontWeight: 800 }}>R$ 0,00</span>
                      )}
                    </td>
                    <td style={{ padding: 10, textAlign: 'right', whiteSpace: 'nowrap' }}>
                      {c.diferencaIndevida > 0 ? (
                        isZeroRate ? (
                          <span style={{ color: '#34D399', fontWeight: 900 }}>{fmtBRL(c.diferencaIndevida)}</span>
                        ) : (
                          <>
                            <div style={{ fontWeight: 900, color: '#34D399', fontSize: 13 }}>
                              {fmtBRL(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct)}
                            </div>
                            <div style={{ fontSize: 10.5, color: '#A7F3D0' }}>
                              +{fmtBRL(c.jurosCompostos5pct ?? c.juros5pctLinear)} ({Number(c.taxaAplicadaMensalPct || 5).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.) • {Number(c.mesesCorridosAteHoje || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}m
                            </div>
                            {Number(c.totalComJuros5pctRef || 0) > 0 && (
                              <div style={{ fontSize: 10, color: '#94A3B8' }}>Ref 5%: {fmtBRL(c.totalComJuros5pctRef)}</div>
                            )}
                          </>
                        )
                      ) : (
                        <span style={{ color: 'var(--ink2)', fontSize: 11 }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: 10, whiteSpace: 'nowrap' }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '3px 8px',
                        borderRadius: 6,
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
                          padding: '4px 9px',
                          borderRadius: 6,
                          border: '1px solid rgba(56, 189, 248, 0.45)',
                          background: isOpen ? '#38BDF8' : 'rgba(56, 189, 248, 0.14)',
                          color: isOpen ? '#081018' : '#38BDF8',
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
                    <tr style={{ background: 'rgba(15, 23, 42, 0.85)' }}>
                      <td colSpan={10} style={{ padding: 16 }}>
                        {c.diferencaIndevida > 0 && !isZeroRate && (
                          <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.4)', borderRadius: 10, padding: '12px 14px', marginBottom: 12, fontSize: 12, color: '#D1FAE5', lineHeight: 1.5 }}>
                            <div style={{ marginBottom: 8 }}>
                              <strong>📈 Memória de Cálculo — Taxa Real Individual da Estela ({Number(c.taxaAplicadaMensalPct || c.taxaRealEstelaPactuadaPct || 5).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.) em Juros Compostos Parcela a Parcela Após a Última Justa (até {refDateBr}):</strong><br />
                              {Number(c.principalBaseTaxa || c.principalEstimado || 0) > 0 && <>Principal Base: <strong>{fmtBRL(c.principalBaseTaxa || c.principalEstimado)}</strong> • </>}
                              1ª Parcela Justa: <strong>{c.dataPrimeiraParcelaBr || c.dataNegociacaoBr}</strong> • Última Parcela Justa ({c.parcelasNegociadas}/{c.parcelasNegociadas}): <strong style={{ color: '#34D399' }}>{c.dataUltimaParcelaJustaBr || '-'}</strong> • 1ª Parcela Indevida: <strong style={{ color: '#FDA4AF' }}>{c.dataPrimeiraParcelaIndevidaBr || c.dataAlteracaoBr}</strong> → Total Atualizado: <strong style={{ color: '#34D399' }}>{fmtBRL(c.totalComJurosCompostos ?? c.totalExpurgoComJuros5pct)}</strong> (+{fmtBRL(c.jurosCompostos5pct ?? c.juros5pctLinear)} juros compostos • Ref 5% a.m.: {fmtBRL(c.totalComJuros5pctRef)}).
                            </div>
                            {Array.isArray(c.parcelasExtrasDetalhadas) && c.parcelasExtrasDetalhadas.length > 0 && (
                              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.2, background: 'rgba(0,0,0,0.28)', borderRadius: 6, overflow: 'hidden' }}>
                                <thead>
                                  <tr style={{ background: 'rgba(16, 185, 129, 0.16)', color: '#A7F3D0', textAlign: 'left' }}>
                                    <th style={{ padding: '5px 8px' }}>Parcela Extra</th>
                                    <th style={{ padding: '5px 8px' }}>Mês/Ano (Venc.)</th>
                                    <th style={{ padding: '5px 8px', textAlign: 'right' }}>Valor Parcela</th>
                                    <th style={{ padding: '5px 8px', textAlign: 'right' }}>Saldo Acum. no Mês</th>
                                    <th style={{ padding: '5px 8px', textAlign: 'center' }}>Prazo até {refDateBr}</th>
                                    <th style={{ padding: '5px 8px', textAlign: 'right' }}>Juros ({Number(c.taxaAplicadaMensalPct || 5).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}% a.m.)</th>
                                    <th style={{ padding: '5px 8px', textAlign: 'right' }}>Atualizado Hoje</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {c.parcelasExtrasDetalhadas.map((p, pIdx) => (
                                    <tr key={pIdx} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                                      <td style={{ padding: '5px 8px', fontWeight: 800, color: '#FDE68A' }}>{p.labelParcela}</td>
                                      <td style={{ padding: '5px 8px', color: '#E2E8F0' }}>{p.mesAnoBr ? `${p.mesAnoBr} (${p.dataVencimentoBr})` : p.dataVencimentoBr}</td>
                                      <td style={{ padding: '5px 8px', textAlign: 'right', color: '#FCA5A5', fontWeight: 700 }}>{fmtBRL(p.valorNominal)}</td>
                                      <td style={{ padding: '5px 8px', textAlign: 'right', color: '#7DD3FC', fontWeight: 700 }}>{fmtBRL(p.saldoAcumuladoNoMes)}</td>
                                      <td style={{ padding: '5px 8px', textAlign: 'center', color: '#CBD5E1' }}>{Number(p.mesesAteHoje || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}m ({p.diasAteHoje}d)</td>
                                      <td style={{ padding: '5px 8px', textAlign: 'right', color: '#FDBA74', fontWeight: 700 }}>+{fmtBRL(p.jurosCompostos)}</td>
                                      <td style={{ padding: '5px 8px', textAlign: 'right', color: '#34D399', fontWeight: 900 }}>{fmtBRL(p.valorAtualizadoHoje)}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </div>
                        )}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 12, marginBottom: 12 }}>
                          <div style={{ background: 'rgba(16, 185, 129, 0.1)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: 10, padding: 12 }}>
                            <div style={{ fontSize: 11, fontWeight: 900, color: '#34D399', marginBottom: 4 }}>
                              🤝 PALAVRA NEGOCIADA NA ORIGEM ({c.dataNegociacaoBr} {c.horaNegociacao})
                            </div>
                            <div style={{ fontSize: 12, color: '#E2E8F0', lineHeight: 1.45 }}>{c.evidenciaNegociacao}</div>
                          </div>

                          <div style={{ background: 'rgba(239, 68, 68, 0.1)', border: '1px solid rgba(239, 68, 68, 0.38)', borderRadius: 10, padding: 12 }}>
                            <div style={{ fontSize: 11, fontWeight: 900, color: '#F87171', marginBottom: 4 }}>
                              📋 LANÇADO NAS TABELAS DE COBRANÇA ({c.dataAlteracaoBr})
                            </div>
                            <div style={{ fontSize: 12, color: '#E2E8F0', lineHeight: 1.45 }}>{c.evidenciaCobranca}</div>
                          </div>
                        </div>

                        {(c.historicoCronologico || []).length > 0 && (
                          <div style={{ border: '1px solid rgba(255,255,255,0.08)', borderRadius: 8, padding: 10, background: 'rgba(0,0,0,0.28)' }}>
                            <div style={{ fontSize: 11, fontWeight: 800, color: '#38BDF8', marginBottom: 6 }}>
                              📜 Trilha Cronológica Literal deste Contrato no WhatsApp ({c.historicoCronologico.length} ocorrências):
                            </div>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 220, overflowY: 'auto' }}>
                              {c.historicoCronologico.map((h, hIdx) => (
                                <div key={hIdx} style={{ fontSize: 11.5, color: '#CBD5E1', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: 4 }}>
                                  <strong style={{ color: '#38BDF8' }}>{h.isAudio ? '🎙️' : '💬'} [{h.dateBr} {h.time}]</strong>{' '}
                                  <strong style={{ color: '#fff' }}>{h.sender}</strong>{' '}
                                  <span style={{ color: '#FBBF24', fontWeight: 800 }}>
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
