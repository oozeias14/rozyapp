import React, { useMemo, useState } from 'react';
import {
  NON_BANK_PAYMENT_CATEGORIES,
  simulateSingleInstallmentImpact,
  classifyReceiptsLoanVsCard,
  buildLoanVsCardCsv
} from '../utils/paymentReconciliationEngine';

function fmtBRL(v) {
  return `R$ ${Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function ReceiptsAndReconciliationPanel({
  deduplicatedReceipts = [],
  duplicateReceiptsBlocked = [],
  invalidReceipts = [],
  nonBankConfirmedPayments = [],
  reconciliationResult = null,
  loanVsCardAudit = null,
  allPaymentMethodsAudit = null,
  onUploadFolder,
  onImportJson,
  onClearVault,
  vaultProcessing = false,
  vaultProgress = null
}) {
  const [subTab, setSubTab] = useState('loan_vs_card'); // 'loan_vs_card' | 'reconciliation' | 'receipts' | 'duplicates' | 'nonbank' | 'simulator'
  const [searchTerm, setSearchTerm] = useState('');
  const [nonBankCatFilter, setNonBankCatFilter] = useState('ALL');
  const [reconStatusFilter, setReconStatusFilter] = useState('ALL');
  const [lvcCategoryFilter, setLvcCategoryFilter] = useState('ALL'); // 'ALL' | 'EMPRESTIMO' | 'CARTAO' | 'MISTO_DECOMPOSTO' | 'OUTROS'
  const [lvcYearFilter, setLvcYearFilter] = useState('ALL');

  const computedLoanVsCard = useMemo(() => {
    if (loanVsCardAudit && Array.isArray(loanVsCardAudit.items) && loanVsCardAudit.items.length === deduplicatedReceipts.length) {
      return loanVsCardAudit;
    }
    return classifyReceiptsLoanVsCard(deduplicatedReceipts, []);
  }, [loanVsCardAudit, deduplicatedReceipts]);

  const lvcSummary = computedLoanVsCard?.summary || {};
  const lvcByYear = computedLoanVsCard?.byYear || [];
  const lvcItems = computedLoanVsCard?.items || [];

  const handleDownloadLoanVsCardCsv = () => {
    if (!lvcItems.length) return;
    const csv = buildLoanVsCardCsv(computedLoanVsCard);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `separacao_emprestimos_vs_cartoes_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Simulador interativo (já pré-preenchido com o exemplo do usuário: R$ 1.000 em 02/05/2020)
  const [simDueDate, setSimDueDate] = useState('2020-05-02');
  const [simInstallmentVal, setSimInstallmentVal] = useState('1000');
  const [simPayDate, setSimPayDate] = useState('2020-05-09');
  const [simPayTime, setSimPayTime] = useState('14:32:18');
  const [simPaidVal, setSimPaidVal] = useState('1000');

  const simResult = useMemo(() => {
    return simulateSingleInstallmentImpact({
      dueDate: simDueDate,
      installmentAmount: parseFloat(String(simInstallmentVal).replace(',', '.')) || 0,
      paymentDate: simPayDate,
      paymentTime: simPayTime,
      paidAmount: parseFloat(String(simPaidVal).replace(',', '.')) || 0,
      monthlyRate: 0.05
    });
  }, [simDueDate, simInstallmentVal, simPayDate, simPayTime, simPaidVal]);

  const validTotal = useMemo(
    () => deduplicatedReceipts.reduce((s, r) => s + Number(r.valor_pago || 0), 0),
    [deduplicatedReceipts]
  );

  const dupTotal = useMemo(
    () => duplicateReceiptsBlocked.reduce((s, r) => s + Number(r.valor_pago || 0), 0),
    [duplicateReceiptsBlocked]
  );

  const q = searchTerm.trim().toLowerCase();

  const filteredLvcItems = useMemo(() => {
    return lvcItems.filter(it => {
      if (lvcCategoryFilter !== 'ALL' && it.category !== lvcCategoryFilter) return false;
      if (lvcYearFilter !== 'ALL' && String(it.date || '').slice(0, 4) !== lvcYearFilter) return false;
      if (!q) return true;
      return `${it.idx} ${it.dateBr} ${it.time} ${it.category} ${it.totalValue} ${it.emprestimoValue} ${it.cartaoValue} ${it.outrosValue} ${it.detail} ${it.evidence} ${it.payer} ${it.bank} ${it.e2e} ${it.fileName}`
        .toLowerCase()
        .includes(q);
    });
  }, [lvcItems, lvcCategoryFilter, lvcYearFilter, q]);

  const filteredReceipts = useMemo(() => {
    if (!q) return deduplicatedReceipts;
    return deduplicatedReceipts.filter(r =>
      `${r.fileName} ${r.dateTimeFull} ${r.data_pagamento_br} ${r.hora_pagamento} ${r.pagador_nome} ${r.favorecido_nome} ${r.banco_origem} ${r.tipo_comprovante} ${r.id_transacao_ou_autenticacao} ${r.valor_pago} ${r.observacoes}`
        .toLowerCase()
        .includes(q)
    );
  }, [deduplicatedReceipts, q]);

  const filteredNonBank = useMemo(() => {
    return nonBankConfirmedPayments.filter(it => {
      if (nonBankCatFilter !== 'ALL' && it.category !== nonBankCatFilter) return false;
      if (!q) return true;
      return `${it.dateTime} ${it.sender} ${it.categoryLabel} ${it.text} ${it.amount}`
        .toLowerCase()
        .includes(q);
    });
  }, [nonBankConfirmedPayments, nonBankCatFilter, q]);

  const reconRows = reconciliationResult?.rows || [];
  const filteredReconRows = useMemo(() => {
    return reconRows.filter(r => {
      if (reconStatusFilter !== 'ALL' && r.situacao !== reconStatusFilter) return false;
      if (!q) return true;
      return `${r.contrato} ${r.numeroParcela} ${r.dueDateBr} ${r.paymentDateBr} ${r.paymentTime} ${r.situacaoLabel} ${r.pagamentoVinculado?.fileName || ''} ${r.pagamentoVinculado?.e2e || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [reconRows, reconStatusFilter, q]);

  const totais = reconciliationResult?.totais || {};
  const unmatchedPayments = reconciliationResult?.unmatchedPayments || [];

  const nonBankCategoryCounts = useMemo(() => {
    const counts = {};
    for (const it of nonBankConfirmedPayments) {
      counts[it.category] = (counts[it.category] || 0) + 1;
    }
    return counts;
  }, [nonBankConfirmedPayments]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* BARRA DE AÇÕES RÁPIDAS: ANEXAR PASTA PAGAMENTOS OU IMPORTAR JSON */}
      <div style={{
        background: 'rgba(15, 23, 42, 0.78)',
        border: '1px solid rgba(56, 189, 248, 0.35)',
        borderRadius: 14,
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        gap: 12
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 900, color: '#38BDF8' }}>
              🧾 Central Pericial de Comprovantes (Prints, Imagens & PDFs) + Conciliação Temporal 5% a.m.
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink2)', marginTop: 3 }}>
              Salva data, hora, minutos e segundos (HH:mm:ss), código E2E/autenticação, bloqueia comprovantes repetidos em 3 camadas e cruza cada parcela com o pagamento mais próximo.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onUploadFolder && (
              <label style={{
                padding: '9px 14px',
                borderRadius: 9,
                background: 'linear-gradient(135deg, #0284C7, #0369A1)',
                color: '#fff',
                fontSize: 12,
                fontWeight: 800,
                cursor: vaultProcessing ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6
              }}>
                <span>📂</span> {vaultProcessing ? 'Analisando...' : 'Anexar Pasta Pagamentos (200+ Prints/PDFs)'}
                <input
                  type="file"
                  multiple
                  webkitdirectory=""
                  directory=""
                  accept="image/*,.pdf"
                  disabled={vaultProcessing}
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files?.length) onUploadFolder(Array.from(e.target.files));
                    e.target.value = '';
                  }}
                />
              </label>
            )}

            {onUploadFolder && (
              <label style={{
                padding: '9px 14px',
                borderRadius: 9,
                background: 'rgba(56, 189, 248, 0.16)',
                border: '1px solid rgba(56, 189, 248, 0.45)',
                color: '#38BDF8',
                fontSize: 12,
                fontWeight: 800,
                cursor: vaultProcessing ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6
              }}>
                <span>🖼️</span> Selecionar Arquivos (Prints/PDFs)
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf"
                  disabled={vaultProcessing}
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files?.length) onUploadFolder(Array.from(e.target.files));
                    e.target.value = '';
                  }}
                />
              </label>
            )}

            {onImportJson && (
              <label style={{
                padding: '9px 14px',
                borderRadius: 9,
                background: 'rgba(16, 185, 129, 0.18)',
                border: '1px solid rgba(16, 185, 129, 0.45)',
                color: '#34D399',
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6
              }}>
                <span>📥</span> Importar comprovantes_analisados.json
                <input
                  type="file"
                  accept=".json"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files?.[0]) onImportJson(e.target.files[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            )}

            {onClearVault && (deduplicatedReceipts.length > 0 || duplicateReceiptsBlocked.length > 0) && (
              <button
                type="button"
                onClick={onClearVault}
                style={{
                  padding: '9px 12px',
                  borderRadius: 9,
                  background: 'rgba(239, 68, 68, 0.14)',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  color: '#F87171',
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                🗑️ Limpar Cofre
              </button>
            )}
          </div>
        </div>

        {vaultProcessing && vaultProgress && (
          <div style={{
            background: 'rgba(2, 132, 199, 0.15)',
            border: '1px solid rgba(56, 189, 248, 0.35)',
            borderRadius: 10,
            padding: '10px 14px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, color: '#fff', marginBottom: 6 }}>
              <span>{vaultProgress.label}</span>
              <span style={{ color: '#38BDF8' }}>{vaultProgress.current}/{vaultProgress.total}</span>
            </div>
            <div style={{ width: '100%', height: 7, borderRadius: 4, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
              <div style={{
                width: `${vaultProgress.total > 0 ? Math.round((vaultProgress.current / vaultProgress.total) * 100) : 0}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #00E59B, #38BDF8)',
                transition: 'width 0.3s ease'
              }} />
            </div>
          </div>
        )}
      </div>

      {/* KPI CARDS PRINCIPAIS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 12 }}>
        <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#34D399' }}>✅ COMPROVANTES ÚNICOS VÁLIDOS</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#fff', marginTop: 4 }}>{deduplicatedReceipts.length}</div>
          <div style={{ fontSize: 12, color: '#34D399', fontWeight: 800, marginTop: 2 }}>{fmtBRL(validTotal)}</div>
        </div>

        <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#F87171' }}>🚫 DUPLICADOS BLOQUEADOS</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#fff', marginTop: 4 }}>{duplicateReceiptsBlocked.length}</div>
          <div style={{ fontSize: 11.5, color: '#FCA5A5', marginTop: 2 }}>Evitou somar {fmtBRL(dupTotal)} repetidos</div>
        </div>

        <div style={{ background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#FBBF24' }}>💵 ESPÉCIE / LOTE / CARRO / CHAT</div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#fff', marginTop: 4 }}>{nonBankConfirmedPayments.length}</div>
          <div style={{ fontSize: 11.5, color: '#FDE68A', marginTop: 2 }}>Ocorrências em textos e áudios</div>
        </div>

        <div style={{ background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.35)', borderRadius: 12, padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: '#38BDF8' }}>⚖️ PARCELAS CONCILIADAS</div>
          <div style={{ fontSize: 16, fontWeight: 900, color: '#fff', marginTop: 6 }}>
            🟢 {totais.qtdEmDia || 0} Em Dia | 🔵 {totais.qtdAntecipadas || 0} Antec. | 🟠 {totais.qtdAtrasadas || 0} Atraso
          </div>
          <div style={{ fontSize: 11, color: 'var(--ink2)', marginTop: 4 }}>
            Juros 5% Linear: {fmtBRL(totais.totalJurosMoraSimples)} | Desc. Antec.: -{fmtBRL(totais.totalDescontoAntecipacao)}
          </div>
        </div>
      </div>

      {/* SUB-ABAS + BUSCA */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {[
            { id: 'loan_vs_card', label: `🏦 Empréstimos vs 💳 Cartões (${lvcItems.length})` },
            { id: 'reconciliation', label: `⚖️ Conciliação Parcelas × Pagtos (${reconRows.length})` },
            { id: 'receipts', label: `🧾 Comprovantes Válidos (${deduplicatedReceipts.length})` },
            { id: 'duplicates', label: `🚫 Duplicados Bloqueados (${duplicateReceiptsBlocked.length})` },
            { id: 'nonbank', label: `💵 Espécie, Lote, Carro & Confirmações (${nonBankConfirmedPayments.length})` },
            { id: 'simulator', label: '🧮 Simulador de Parcela (5% a.m.)' }
          ].map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              style={{
                padding: '8px 13px',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 800,
                cursor: 'pointer',
                border: subTab === t.id ? '1px solid var(--teal)' : '1px solid rgba(255,255,255,0.1)',
                background: subTab === t.id ? 'var(--teal)' : 'rgba(255,255,255,0.05)',
                color: subTab === t.id ? '#081018' : 'var(--ink1)'
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {subTab !== 'simulator' && (
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="🔍 Buscar por data, hora, valor, Itaú, Carrefour, Pan, E2E..."
            style={{
              minWidth: 270,
              padding: '8px 12px',
              borderRadius: 8,
              border: '1px solid rgba(255,255,255,0.15)',
              background: 'rgba(0,0,0,0.35)',
              color: '#fff',
              fontSize: 12
            }}
          />
        )}
      </div>

      {/* ── SUB-ABA 0: SEPARAÇÃO PERICIAL EMPRÉSTIMOS vs. CARTÕES DE CRÉDITO ── */}
      {subTab === 'loan_vs_card' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* 3 CARDS DE COMPOSIÇÃO COM BARRA DE PORCENTAGEM */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
            <div style={{ background: 'rgba(16, 185, 129, 0.13)', border: '1px solid rgba(16, 185, 129, 0.4)', borderRadius: 12, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11.5, fontWeight: 900, color: '#34D399' }}>🏦 EMPRÉSTIMOS (PARCELAS & JUROS)</span>
                <span style={{ fontSize: 12, fontWeight: 900, color: '#34D399' }}>{(lvcSummary.percentualEmprestimos || 0).toFixed(2)}%</span>
              </div>
              <div style={{ fontSize: 23, fontWeight: 900, color: '#fff', marginTop: 6 }}>{fmtBRL(lvcSummary.totalEmprestimos)}</div>
              <div style={{ width: '100%', height: 6, borderRadius: 4, background: 'rgba(255,255,255,0.08)', marginTop: 8, overflow: 'hidden' }}>
                <div style={{ width: `${Math.min(100, lvcSummary.percentualEmprestimos || 0)}%`, height: '100%', background: '#10B981' }} />
              </div>
              <div style={{ fontSize: 11, color: '#A7F3D0', marginTop: 6 }}>
                {lvcSummary.qtdExclusivoEmprestimo || 0} PIX exclusivos ({fmtBRL(lvcSummary.valorExclusivoEmprestimo)}) + parte de {lvcSummary.qtdMistosDecompostos || 0} PIX mistos
              </div>
            </div>

            <div style={{ background: 'rgba(168, 85, 247, 0.13)', border: '1px solid rgba(168, 85, 247, 0.42)', borderRadius: 12, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11.5, fontWeight: 900, color: '#C084FC' }}>💳 CARTÕES DE CRÉDITO DELA</span>
                <span style={{ fontSize: 12, fontWeight: 900, color: '#C084FC' }}>{(lvcSummary.percentualCartoesCredito || 0).toFixed(2)}%</span>
              </div>
              <div style={{ fontSize: 23, fontWeight: 900, color: '#fff', marginTop: 6 }}>{fmtBRL(lvcSummary.totalCartoesCredito)}</div>
              <div style={{ width: '100%', height: 6, borderRadius: 4, background: 'rgba(255,255,255,0.08)', marginTop: 8, overflow: 'hidden' }}>
                <div style={{ width: `${Math.min(100, lvcSummary.percentualCartoesCredito || 0)}%`, height: '100%', background: '#A855F7' }} />
              </div>
              <div style={{ fontSize: 11, color: '#E9D5FF', marginTop: 6 }}>
                {lvcSummary.qtdExclusivoCartao || 0} PIX exclusivos ({fmtBRL(lvcSummary.valorExclusivoCartao)}) + faturas em {lvcSummary.qtdMistosDecompostos || 0} PIX mistos
              </div>
            </div>

            <div style={{ background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.38)', borderRadius: 12, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 11.5, fontWeight: 900, color: '#FBBF24' }}>📦 OUTROS (MÓVEIS / COMISSÃO / SOBRA)</span>
                <span style={{ fontSize: 12, fontWeight: 900, color: '#FBBF24' }}>{(lvcSummary.percentualOutros || 0).toFixed(2)}%</span>
              </div>
              <div style={{ fontSize: 23, fontWeight: 900, color: '#fff', marginTop: 6 }}>{fmtBRL(lvcSummary.totalOutros)}</div>
              <div style={{ width: '100%', height: 6, borderRadius: 4, background: 'rgba(255,255,255,0.08)', marginTop: 8, overflow: 'hidden' }}>
                <div style={{ width: `${Math.min(100, lvcSummary.percentualOutros || 0)}%`, height: '100%', background: '#F59E0B' }} />
              </div>
              <div style={{ fontSize: 11, color: '#FDE68A', marginTop: 6 }}>
                Total fechado no centavo: <strong style={{ color: '#fff' }}>{fmtBRL(lvcSummary.totalGeralPago)}</strong> ({lvcSummary.totalComprovantes || 0} PIX válidos)
              </div>
            </div>
          </div>

          {/* TABELA RESUMO ANO A ANO (2021–2026) */}
          {lvcByYear.length > 0 && (
            <div style={{ border: '1px solid rgba(56, 189, 248, 0.28)', borderRadius: 12, overflow: 'hidden', background: 'rgba(15, 23, 42, 0.65)' }}>
              <div style={{
                padding: '10px 14px',
                background: 'rgba(56, 189, 248, 0.12)',
                borderBottom: '1px solid rgba(56, 189, 248, 0.22)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 8
              }}>
                <span style={{ fontSize: 12.5, fontWeight: 900, color: '#38BDF8' }}>
                  📅 Evolução Ano a Ano — Empréstimos vs. Cartões de Crédito (Favorecida: Stellamar Horrana)
                </span>
                <button
                  type="button"
                  onClick={handleDownloadLoanVsCardCsv}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 7,
                    background: 'linear-gradient(135deg, #059669, #10B981)',
                    border: 'none',
                    color: '#fff',
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  📊 Baixar Planilha Separação (.csv Excel)
                </button>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: 'rgba(15, 23, 42, 0.9)', color: '#94A3B8', textAlign: 'left' }}>
                      <th style={{ padding: '9px 12px' }}>Ano</th>
                      <th style={{ padding: '9px 12px', textAlign: 'center' }}>Qtd. PIX</th>
                      <th style={{ padding: '9px 12px', textAlign: 'right' }}>Total Pago</th>
                      <th style={{ padding: '9px 12px', textAlign: 'right', color: '#34D399' }}>🏦 Empréstimos</th>
                      <th style={{ padding: '9px 12px', textAlign: 'right', color: '#C084FC' }}>💳 Cartões de Crédito</th>
                      <th style={{ padding: '9px 12px', textAlign: 'right', color: '#FBBF24' }}>📦 Outros</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lvcByYear.map(y => (
                      <tr
                        key={y.year}
                        onClick={() => setLvcYearFilter(lvcYearFilter === y.year ? 'ALL' : y.year)}
                        style={{
                          borderTop: '1px solid rgba(255,255,255,0.06)',
                          cursor: 'pointer',
                          background: lvcYearFilter === y.year ? 'rgba(56, 189, 248, 0.14)' : 'transparent'
                        }}
                        title="Clique para filtrar os comprovantes deste ano"
                      >
                        <td style={{ padding: '8px 12px', fontWeight: 900, color: '#fff' }}>
                          {y.year} {lvcYearFilter === y.year && <span style={{ fontSize: 10, color: '#38BDF8' }}>(filtrado)</span>}
                        </td>
                        <td style={{ padding: '8px 12px', textAlign: 'center', color: 'var(--ink2)' }}>{y.count}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 800, color: '#fff' }}>{fmtBRL(y.total)}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 800, color: '#34D399' }}>{fmtBRL(y.emp)}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 800, color: '#C084FC' }}>{fmtBRL(y.card)}</td>
                        <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700, color: '#FBBF24' }}>{fmtBRL(y.other)}</td>
                      </tr>
                    ))}
                    <tr style={{ borderTop: '2px solid rgba(56, 189, 248, 0.45)', background: 'rgba(56, 189, 248, 0.1)' }}>
                      <td style={{ padding: '10px 12px', fontWeight: 900, color: '#38BDF8' }}>TOTAL GERAL</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 900, color: '#fff' }}>{lvcSummary.totalComprovantes || 0}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 900, color: '#fff' }}>{fmtBRL(lvcSummary.totalGeralPago)}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 900, color: '#34D399' }}>
                        {fmtBRL(lvcSummary.totalEmprestimos)} ({(lvcSummary.percentualEmprestimos || 0).toFixed(2)}%)
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 900, color: '#C084FC' }}>
                        {fmtBRL(lvcSummary.totalCartoesCredito)} ({(lvcSummary.percentualCartoesCredito || 0).toFixed(2)}%)
                      </td>
                      <td style={{ padding: '10px 12px', textAlign: 'right', fontWeight: 900, color: '#FBBF24' }}>
                        {fmtBRL(lvcSummary.totalOutros)} ({(lvcSummary.percentualOutros || 0).toFixed(2)}%)
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* FILTROS POR CATEGORIA E ANO */}
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              {[
                { id: 'ALL', label: `Todos (${lvcItems.length})`, color: '#38BDF8' },
                { id: 'EMPRESTIMO', label: `🏦 Exclusivo Empréstimo (${lvcSummary.qtdExclusivoEmprestimo || 0})`, color: '#10B981' },
                { id: 'CARTAO', label: `💳 Exclusivo Cartão (${lvcSummary.qtdExclusivoCartao || 0})`, color: '#A855F7' },
                { id: 'MISTO_DECOMPOSTO', label: `🔀 Mistos Decompostos (${lvcSummary.qtdMistosDecompostos || 0})`, color: '#F59E0B' },
                { id: 'OUTROS', label: `📦 Outros (${lvcSummary.qtdOutros || 0})`, color: '#94A3B8' }
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setLvcCategoryFilter(f.id)}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 7,
                    fontSize: 11.5,
                    fontWeight: 800,
                    cursor: 'pointer',
                    border: `1px solid ${lvcCategoryFilter === f.id ? f.color : 'rgba(255,255,255,0.12)'}`,
                    background: lvcCategoryFilter === f.id ? `${f.color}28` : 'transparent',
                    color: lvcCategoryFilter === f.id ? f.color : 'var(--ink2)'
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {lvcYearFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setLvcYearFilter('ALL')}
                style={{
                  padding: '5px 10px',
                  borderRadius: 7,
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: 'pointer',
                  border: '1px solid rgba(56, 189, 248, 0.45)',
                  background: 'rgba(56, 189, 248, 0.16)',
                  color: '#38BDF8'
                }}
              >
                ✕ Limpar filtro do ano {lvcYearFilter}
              </button>
            )}
          </div>

          {/* TABELA DETALHADA 1 A 1 DE TODOS OS COMPROVANTES CLASSIFICADOS */}
          <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'rgba(15, 23, 42, 0.92)', color: '#38BDF8', textAlign: 'left' }}>
                  <th style={{ padding: 9 }}>#</th>
                  <th style={{ padding: 9 }}>Data & Hora (HH:mm:ss)</th>
                  <th style={{ padding: 9 }}>Classificação</th>
                  <th style={{ padding: 9, textAlign: 'right' }}>Total PIX</th>
                  <th style={{ padding: 9, textAlign: 'right', color: '#34D399' }}>🏦 Empréstimo</th>
                  <th style={{ padding: 9, textAlign: 'right', color: '#C084FC' }}>💳 Cartão</th>
                  <th style={{ padding: 9, textAlign: 'right', color: '#FBBF24' }}>📦 Outros</th>
                  <th style={{ padding: 9 }}>Pagador</th>
                  <th style={{ padding: 9 }}>Detalhamento & Prova Literal (PIX / Chat / Áudio)</th>
                </tr>
              </thead>
              <tbody>
                {filteredLvcItems.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: 24, textAlign: 'center', color: 'var(--ink2)' }}>
                      Nenhum comprovante da Stellamar carregado com este filtro. Anexe a pasta de comprovantes ou importe o arquivo <code>comprovantes_analisados.json</code> acima!
                    </td>
                  </tr>
                ) : filteredLvcItems.map(it => {
                  const badgeStyle =
                    it.category === 'EMPRESTIMO'
                      ? { bg: 'rgba(16, 185, 129, 0.2)', color: '#34D399', label: '🏦 EMPRÉSTIMO' }
                      : it.category === 'CARTAO'
                        ? { bg: 'rgba(168, 85, 247, 0.2)', color: '#C084FC', label: '💳 CARTÃO' }
                        : it.category === 'MISTO_DECOMPOSTO'
                          ? { bg: 'rgba(245, 158, 11, 0.2)', color: '#FBBF24', label: '🔀 MISTO DECOMPOSTO' }
                          : { bg: 'rgba(148, 163, 184, 0.2)', color: '#CBD5E1', label: '📦 OUTROS' };

                  return (
                    <tr key={it.id} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ padding: 9, color: 'var(--ink2)', fontWeight: 700 }}>{it.idx}</td>
                      <td style={{ padding: 9, whiteSpace: 'nowrap' }}>
                        <strong style={{ color: '#fff' }}>{it.dateBr}</strong>
                        <div style={{ fontSize: 11, color: '#38BDF8', fontFamily: 'monospace' }}>⏰ {it.time}</div>
                      </td>
                      <td style={{ padding: 9, whiteSpace: 'nowrap' }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontSize: 10.5,
                          fontWeight: 900,
                          background: badgeStyle.bg,
                          color: badgeStyle.color
                        }}>
                          {badgeStyle.label}
                        </span>
                      </td>
                      <td style={{ padding: 9, textAlign: 'right', fontWeight: 900, color: '#fff', whiteSpace: 'nowrap' }}>
                        {fmtBRL(it.totalValue)}
                      </td>
                      <td style={{ padding: 9, textAlign: 'right', fontWeight: 800, color: it.emprestimoValue > 0 ? '#34D399' : 'var(--ink3)', whiteSpace: 'nowrap' }}>
                        {it.emprestimoValue > 0 ? fmtBRL(it.emprestimoValue) : '—'}
                      </td>
                      <td style={{ padding: 9, textAlign: 'right', fontWeight: 800, color: it.cartaoValue > 0 ? '#C084FC' : 'var(--ink3)', whiteSpace: 'nowrap' }}>
                        {it.cartaoValue > 0 ? fmtBRL(it.cartaoValue) : '—'}
                      </td>
                      <td style={{ padding: 9, textAlign: 'right', fontWeight: 700, color: it.outrosValue > 0 ? '#FBBF24' : 'var(--ink3)', whiteSpace: 'nowrap' }}>
                        {it.outrosValue > 0 ? fmtBRL(it.outrosValue) : '—'}
                      </td>
                      <td style={{ padding: 9, fontSize: 11.5, color: 'var(--ink1)', maxWidth: 165 }}>
                        <div>{it.payer}</div>
                        <div style={{ fontSize: 10, color: 'var(--ink2)' }}>{it.bank}</div>
                      </td>
                      <td style={{ padding: 9, fontSize: 11.5, maxWidth: 360 }}>
                        <div style={{ color: '#fff', fontWeight: 700 }}>{it.detail}</div>
                        {it.evidence && (
                          <div style={{ color: 'var(--ink2)', fontSize: 10.5, marginTop: 2, lineHeight: 1.35 }}>
                            {it.evidence}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── SUB-ABA 1: CONCILIAÇÃO TEMPORAL PARCELAS × PAGAMENTOS ── */}
      {subTab === 'reconciliation' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 11.5, color: 'var(--ink2)', fontWeight: 700 }}>Filtrar situação:</span>
            {[
              { id: 'ALL', label: 'Todas' },
              { id: 'EM_DIA', label: '🟢 Em Dia' },
              { id: 'ANTECIPADO', label: '🔵 Antecipadas' },
              { id: 'ATRASADO', label: '🟠 Em Atraso (5% Linear)' },
              { id: 'SEM_COMPROVANTE_VINCULADO', label: '⚪ Sem Comprovante' }
            ].map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => setReconStatusFilter(f.id)}
                style={{
                  padding: '5px 10px',
                  borderRadius: 6,
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: '1px solid rgba(255,255,255,0.12)',
                  background: reconStatusFilter === f.id ? 'rgba(56, 189, 248, 0.25)' : 'transparent',
                  color: reconStatusFilter === f.id ? '#38BDF8' : 'var(--ink2)'
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'rgba(15, 23, 42, 0.9)', color: '#38BDF8', textAlign: 'left' }}>
                  <th style={{ padding: 10 }}>Contrato / Parcela</th>
                  <th style={{ padding: 10 }}>Vencimento</th>
                  <th style={{ padding: 10 }}>Pagto Mais Próximo (Data + HH:mm:ss)</th>
                  <th style={{ padding: 10 }}>Situação Temporal</th>
                  <th style={{ padding: 10 }}>Parcela</th>
                  <th style={{ padding: 10 }}>Valor Pago</th>
                  <th style={{ padding: 10 }}>Juros 5% Linear / Desc. Antec.</th>
                  <th style={{ padding: 10 }}>Amortizado Principal (Art. 354)</th>
                  <th style={{ padding: 10 }}>Origem / Comprovante</th>
                </tr>
              </thead>
              <tbody>
                {filteredReconRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: 20, textAlign: 'center', color: 'var(--ink2)' }}>
                      Nenhuma parcela conciliada encontrada com este filtro. Anexe a pasta de comprovantes ou importe o JSON e rode a perícia!
                    </td>
                  </tr>
                ) : filteredReconRows.map(r => {
                  const statusColor =
                    r.situacao === 'EM_DIA' ? '#10B981' :
                    r.situacao === 'ANTECIPADO' ? '#38BDF8' :
                    r.situacao === 'ATRASADO' ? '#F59E0B' : '#94A3B8';
                  return (
                    <tr key={r.id} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                      <td style={{ padding: 10 }}>
                        <div style={{ fontWeight: 800, color: '#fff' }}>{r.contrato}</div>
                        <div style={{ fontSize: 11, color: 'var(--ink2)' }}>Parcela {r.numeroParcela}</div>
                      </td>
                      <td style={{ padding: 10, fontWeight: 700 }}>{r.dueDateBr}</td>
                      <td style={{ padding: 10 }}>
                        <strong style={{ color: '#fff' }}>{r.paymentDateBr}</strong>
                        {r.paymentTime && <div style={{ fontSize: 11, color: '#38BDF8', fontFamily: 'monospace' }}>⏰ {r.paymentTime}</div>}
                      </td>
                      <td style={{ padding: 10 }}>
                        <span style={{
                          display: 'inline-block',
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 800,
                          background: `${statusColor}22`,
                          color: statusColor,
                          border: `1px solid ${statusColor}55`
                        }}>
                          {r.situacaoLabel}
                        </span>
                      </td>
                      <td style={{ padding: 10 }}>{fmtBRL(r.valorParcela)}</td>
                      <td style={{ padding: 10, fontWeight: 800, color: '#34D399' }}>{fmtBRL(r.valorPago)}</td>
                      <td style={{ padding: 10 }}>
                        {r.jurosMoraSimples > 0 && (
                          <div style={{ color: '#F59E0B', fontWeight: 800 }}>+ {fmtBRL(r.jurosMoraSimples)} (mora 5% linear)</div>
                        )}
                        {r.descontoAntecipacao > 0 && (
                          <div style={{ color: '#38BDF8', fontWeight: 800 }}>- {fmtBRL(r.descontoAntecipacao)} (crédito antec.)</div>
                        )}
                        {r.jurosMoraSimples === 0 && r.descontoAntecipacao === 0 && (
                          <span style={{ color: 'var(--ink2)' }}>R$ 0,00</span>
                        )}
                      </td>
                      <td style={{ padding: 10, fontWeight: 900, color: '#00E59B' }}>
                        {fmtBRL(r.amortizacaoEfetivaPrincipal)}
                        {r.excedenteAmortizacaoPrincipal > 0 && (
                          <div style={{ fontSize: 10.5, color: '#34D399' }}>+{fmtBRL(r.excedenteAmortizacaoPrincipal)} extra principal</div>
                        )}
                      </td>
                      <td style={{ padding: 10, fontSize: 11, color: 'var(--ink2)', maxWidth: 210 }}>
                        {r.pagamentoVinculado ? (
                          <>
                            <div style={{ color: '#fff', fontWeight: 700 }}>{r.pagamentoVinculado.originLabel}</div>
                            {r.pagamentoVinculado.fileName && <div>📎 {r.pagamentoVinculado.fileName}</div>}
                            {r.pagamentoVinculado.e2e && <div style={{ fontFamily: 'monospace', fontSize: 10 }}>E2E: {r.pagamentoVinculado.e2e.slice(0, 18)}</div>}
                          </>
                        ) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {unmatchedPayments.length > 0 && (
            <div style={{ background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)', borderRadius: 12, padding: 14 }}>
              <div style={{ fontSize: 13, fontWeight: 900, color: '#34D399', marginBottom: 8 }}>
                💎 Pagamentos Extras / Aportes Diretos sem Parcela Vinculada ({unmatchedPayments.length} registros — Total: {fmtBRL(totais.totalAportesExtras)})
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--ink2)', marginBottom: 10 }}>
                Pelo Art. 354 do Código Civil, todos os pagamentos extras abaixo abatem diretamente o capital principal da dívida:
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 8 }}>
                {unmatchedPayments.slice(0, 40).map(u => (
                  <div key={u.poolId} style={{ background: 'rgba(0,0,0,0.35)', borderRadius: 8, padding: 10, fontSize: 11.5 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, color: '#fff' }}>
                      <span>📅 {u.dateTimeFull}</span>
                      <span style={{ color: '#34D399' }}>{fmtBRL(u.amount)}</span>
                    </div>
                    <div style={{ color: 'var(--ink2)', marginTop: 3 }}>{u.originLabel} {u.fileName ? `• ${u.fileName}` : ''}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── SUB-ABA 2: COMPROVANTES VÁLIDOS DEDUPLICADOS ── */}
      {subTab === 'receipts' && (
        <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: 'rgba(15, 23, 42, 0.9)', color: '#34D399', textAlign: 'left' }}>
                <th style={{ padding: 10 }}>#</th>
                <th style={{ padding: 10 }}>Data, Hora, Min e Seg</th>
                <th style={{ padding: 10 }}>Valor (R$)</th>
                <th style={{ padding: 10 }}>Tipo / Banco</th>
                <th style={{ padding: 10 }}>Pagador</th>
                <th style={{ padding: 10 }}>Favorecido</th>
                <th style={{ padding: 10 }}>ID E2E / Autenticação</th>
                <th style={{ padding: 10 }}>Arquivo & Confirmação Chat</th>
              </tr>
            </thead>
            <tbody>
              {filteredReceipts.length === 0 ? (
                <tr>
                  <td colSpan={8} style={{ padding: 24, textAlign: 'center', color: 'var(--ink2)' }}>
                    Nenhum comprovante carregado ainda. Clique acima em <strong>"📂 Anexar Pasta Pagamentos"</strong> ou importe o arquivo <code>comprovantes_analisados.json</code>!
                  </td>
                </tr>
              ) : filteredReceipts.map((r, idx) => (
                <tr key={r.id || idx} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                  <td style={{ padding: 10, color: 'var(--ink2)' }}>{idx + 1}</td>
                  <td style={{ padding: 10 }}>
                    <strong style={{ color: '#fff' }}>{r.data_pagamento_br || '-'}</strong>
                    <div style={{ fontSize: 11, color: '#38BDF8', fontFamily: 'monospace' }}>⏰ {r.hora_pagamento || '00:00:00'}</div>
                  </td>
                  <td style={{ padding: 10, fontWeight: 900, color: '#34D399' }}>{fmtBRL(r.valor_pago)}</td>
                  <td style={{ padding: 10 }}>
                    <span style={{ fontWeight: 700, color: '#fff' }}>{r.tipo_comprovante}</span>
                    {r.banco_origem && <div style={{ fontSize: 11, color: 'var(--ink2)' }}>{r.banco_origem}</div>}
                  </td>
                  <td style={{ padding: 10 }}>
                    {r.pagador_nome || '-'}
                    {r.pago_por_terceiro && (
                      <div style={{ fontSize: 10, color: '#A78BFA', fontWeight: 800 }}>🤝 Pago por Terceiro</div>
                    )}
                  </td>
                  <td style={{ padding: 10 }}>{r.favorecido_nome || '-'}</td>
                  <td style={{ padding: 10, fontFamily: 'monospace', fontSize: 10.5, color: 'var(--ink2)' }}>
                    {r.id_transacao_ou_autenticacao || '—'}
                  </td>
                  <td style={{ padding: 10, fontSize: 11 }}>
                    <div style={{ color: '#fff' }}>📎 {r.fileName}</div>
                    {r.chatConfirmation && (
                      <div style={{ color: '#34D399', marginTop: 3 }}>
                        💬 [{r.chatConfirmation.source} {r.chatConfirmation.dateTime}] {r.chatConfirmation.sender}: "{r.chatConfirmation.snippet.slice(0, 100)}"
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── SUB-ABA 3: DUPLICADOS BLOQUEADOS ── */}
      {subTab === 'duplicates' && (
        <div style={{ overflowX: 'auto', border: '1px solid rgba(239, 68, 68, 0.35)', borderRadius: 12 }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: 'rgba(127, 29, 29, 0.5)', color: '#FCA5A5', textAlign: 'left' }}>
                <th style={{ padding: 10 }}>Arquivo Bloqueado</th>
                <th style={{ padding: 10 }}>Cópia do Arquivo Original</th>
                <th style={{ padding: 10 }}>Data e Hora (HH:mm:ss)</th>
                <th style={{ padding: 10 }}>Valor Evitado</th>
                <th style={{ padding: 10 }}>Motivo da Deduplicação (3 Camadas)</th>
              </tr>
            </thead>
            <tbody>
              {duplicateReceiptsBlocked.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: 24, textAlign: 'center', color: 'var(--ink2)' }}>
                    Nenhum comprovante duplicado detectado até o momento. Todas as 3 camadas de proteção (SHA-256, Código E2E e Data/Hora/Valor) estão ativas!
                  </td>
                </tr>
              ) : duplicateReceiptsBlocked.map((d, idx) => (
                <tr key={d.id || idx} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                  <td style={{ padding: 10, fontWeight: 800, color: '#F87171' }}>🚫 {d.fileName}</td>
                  <td style={{ padding: 10, color: '#34D399' }}>✅ {d.duplicateOf}</td>
                  <td style={{ padding: 10, fontFamily: 'monospace' }}>{d.dateTimeFull}</td>
                  <td style={{ padding: 10, fontWeight: 800, color: '#FCA5A5' }}>{fmtBRL(d.valor_pago)}</td>
                  <td style={{ padding: 10, fontSize: 11.5, color: 'var(--ink2)' }}>{d.duplicateReason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ── SUB-ABA 4: TODAS AS FORMAS DE PAGAMENTO (ESPÉCIE, CHEQUE, PROMISSÓRIAS, SEM PRINT, CARRO & LOTE) ── */}
      {subTab === 'nonbank' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {allPaymentMethodsAudit && (
            <div style={{
              background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.96), rgba(10, 22, 36, 0.96))',
              border: '1.5px solid rgba(16, 185, 129, 0.45)',
              borderRadius: 14,
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 14
            }}>
              <div>
                <div style={{ fontSize: 14, fontWeight: 900, color: '#34D399' }}>
                  💳 Auditoria Consolidada de Todas as Formas de Pagamento (Comprovantes + Espécie + Cheque + Promissórias + Carro & Lote)
                </div>
                <div style={{ fontSize: 11.5, color: '#CBD5E1', marginTop: 2 }}>
                  Soma sem duplicidade: comprovantes bancários da pasta + dinheiro em espécie ("em mãos") + pagamentos sem print confirmados por escrito pela própria Estela.
                </div>
              </div>

              {/* 4 Cards Consolidados */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 10 }}>
                <div style={{ background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.35)', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#34D399' }}>🏦 COMPROVANTES BANCÁRIOS</div>
                  <div style={{ fontSize: 19, fontWeight: 900, color: '#fff', marginTop: 4 }}>{fmtBRL(allPaymentMethodsAudit.summary.valorComprovantesBancarios)}</div>
                  <div style={{ fontSize: 10.5, color: '#A7F3D0', marginTop: 4 }}>
                    {allPaymentMethodsAudit.summary.qtdPix} PIX + {allPaymentMethodsAudit.summary.qtdTed} TED + {allPaymentMethodsAudit.summary.qtdDepositoDinheiro} Dep. Dinheiro
                  </div>
                </div>

                <div style={{ background: 'rgba(245, 158, 11, 0.12)', border: '1px solid rgba(245, 158, 11, 0.38)', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#FBBF24' }}>🖐️ ESPÉCIE ("EM MÃOS" FORA DA PASTA)</div>
                  <div style={{ fontSize: 19, fontWeight: 900, color: '#fff', marginTop: 4 }}>{fmtBRL(allPaymentMethodsAudit.summary.valorEspecieSemPrint)}</div>
                  <div style={{ fontSize: 10.5, color: '#FDE68A', marginTop: 4 }}>
                    {allPaymentMethodsAudit.summary.qtdEspecieSemPrint} entrega(s) em mãos (total dinheiro vivo: {fmtBRL(allPaymentMethodsAudit.summary.valorTotalDinheiroVivo)})
                  </div>
                </div>

                <div style={{ background: 'rgba(56, 189, 248, 0.12)', border: '1px solid rgba(56, 189, 248, 0.38)', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: '#38BDF8' }}>🧾 CHEQUE / EUA / SEM PRINT (CONFIRM.)</div>
                  <div style={{ fontSize: 19, fontWeight: 900, color: '#fff', marginTop: 4 }}>{fmtBRL(allPaymentMethodsAudit.summary.valorConfirmadosSemPrint)}</div>
                  <div style={{ fontSize: 10.5, color: '#BAE6FD', marginTop: 4 }}>
                    {allPaymentMethodsAudit.summary.qtdConfirmadosSemPrint} pagamento(s) confirmados por escrito pela Estela
                  </div>
                </div>

                <div style={{ background: 'linear-gradient(135deg, rgba(0, 229, 155, 0.2), rgba(56, 189, 248, 0.15))', border: '1.5px solid #00E59B', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 10.5, fontWeight: 900, color: '#00E59B' }}>💰 TOTAL GERAL CONSOLIDADO</div>
                  <div style={{ fontSize: 19, fontWeight: 900, color: '#fff', marginTop: 4 }}>{fmtBRL(allPaymentMethodsAudit.summary.totalGeralConsolidadoStellamar)}</div>
                  <div style={{ fontSize: 10.5, color: '#E2E8F0', marginTop: 4 }}>
                    Empr.: {fmtBRL(allPaymentMethodsAudit.summary.totalEmprestimosConsolidado)} | Cartões: {fmtBRL(allPaymentMethodsAudit.summary.totalCartoesConsolidado)}
                  </div>
                </div>
              </div>

              {/* Tabela dos Pagamentos Extras (Espécie + Cheque + Confirmados sem Print) */}
              {(allPaymentMethodsAudit.allExtraItems || []).length > 0 && (
                <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11.5 }}>
                    <thead>
                      <tr style={{ background: 'rgba(15, 23, 42, 0.95)', color: '#94A3B8', textAlign: 'left' }}>
                        <th style={{ padding: '8px 10px' }}>Data</th>
                        <th style={{ padding: '8px 10px' }}>Modalidade</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right' }}>Valor Total</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right', color: '#34D399' }}>Empréstimos</th>
                        <th style={{ padding: '8px 10px', textAlign: 'right', color: '#C084FC' }}>Cartões</th>
                        <th style={{ padding: '8px 10px' }}>Prova Literal no WhatsApp / Planilha</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allPaymentMethodsAudit.allExtraItems.map((ex, i) => (
                        <tr key={ex.id || i} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                          <td style={{ padding: '8px 10px', fontWeight: 800, color: '#fff', whiteSpace: 'nowrap' }}>{ex.dateBr}</td>
                          <td style={{ padding: '8px 10px', color: '#FCD34D', fontWeight: 700 }}>{ex.categoryLabel}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 900, color: '#fff' }}>{fmtBRL(ex.amount)}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 800, color: '#34D399' }}>{fmtBRL(ex.emprestimoValue)}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', color: '#C084FC' }}>{fmtBRL(ex.cartaoValue)}</td>
                          <td style={{ padding: '8px 10px', color: '#CBD5E1', lineHeight: 1.4 }}>{ex.evidence}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 3 Cards Documentais: Carro, Lote e Promissórias */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10 }}>
                <div style={{ background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 900, color: '#F87171' }}>🚗 CARRO / VEÍCULO</div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#FCA5A5', marginTop: 3 }}>{allPaymentMethodsAudit.carAudit?.statusLabel}</div>
                  <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 5, lineHeight: 1.45 }}>{allPaymentMethodsAudit.carAudit?.resumo}</div>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 900, color: '#38BDF8' }}>🏡 LOTE / TERRENO / IMÓVEL</div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#7DD3FC', marginTop: 3 }}>{allPaymentMethodsAudit.lotAudit?.statusLabel}</div>
                  <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 5, lineHeight: 1.45 }}>{allPaymentMethodsAudit.lotAudit?.resumo}</div>
                </div>
                <div style={{ background: 'rgba(0,0,0,0.35)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, padding: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 900, color: '#A78BFA' }}>📜 NOTAS PROMISSÓRIAS & TERCEIROS</div>
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#DDD6FE', marginTop: 3 }}>{allPaymentMethodsAudit.promissoriasAudit?.statusLabel}</div>
                  <div style={{ fontSize: 11, color: '#CBD5E1', marginTop: 5, lineHeight: 1.45 }}>{allPaymentMethodsAudit.promissoriasAudit?.resumo}</div>
                </div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setNonBankCatFilter('ALL')}
              style={{
                padding: '5px 10px',
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 800,
                cursor: 'pointer',
                border: '1px solid rgba(255,255,255,0.14)',
                background: nonBankCatFilter === 'ALL' ? 'var(--teal)' : 'rgba(255,255,255,0.05)',
                color: nonBankCatFilter === 'ALL' ? '#081018' : 'var(--ink1)'
              }}
            >
              Todas ({nonBankConfirmedPayments.length})
            </button>
            {Object.entries(NON_BANK_PAYMENT_CATEGORIES).map(([key, meta]) => (
              <button
                key={key}
                type="button"
                onClick={() => setNonBankCatFilter(key)}
                style={{
                  padding: '5px 10px',
                  borderRadius: 6,
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: `1px solid ${nonBankCatFilter === key ? meta.color : 'rgba(255,255,255,0.12)'}`,
                  background: nonBankCatFilter === key ? `${meta.color}33` : 'transparent',
                  color: nonBankCatFilter === key ? meta.color : 'var(--ink2)'
                }}
              >
                {meta.badge} ({nonBankCategoryCounts[key] || 0})
              </button>
            ))}
          </div>

          <div style={{ overflowX: 'auto', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
              <thead>
                <tr style={{ background: 'rgba(15, 23, 42, 0.9)', color: '#FBBF24', textAlign: 'left' }}>
                  <th style={{ padding: 10 }}>Data e Hora</th>
                  <th style={{ padding: 10 }}>Fonte</th>
                  <th style={{ padding: 10 }}>Categoria</th>
                  <th style={{ padding: 10 }}>Remetente</th>
                  <th style={{ padding: 10 }}>Valor Citado</th>
                  <th style={{ padding: 10 }}>Evidência Integral (Texto / Áudio Transcrito)</th>
                </tr>
              </thead>
              <tbody>
                {filteredNonBank.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: 24, textAlign: 'center', color: 'var(--ink2)' }}>
                      Nenhuma ocorrência encontrada para este filtro.
                    </td>
                  </tr>
                ) : filteredNonBank.slice(0, 250).map(item => (
                  <tr key={item.id} style={{ borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                    <td style={{ padding: 10, whiteSpace: 'nowrap', fontWeight: 700 }}>{item.dateTime}</td>
                    <td style={{ padding: 10 }}>
                      <span style={{ fontSize: 11, fontWeight: 800, color: item.sourceType === 'AUDIO' ? '#A78BFA' : '#38BDF8' }}>
                        {item.sourceType === 'AUDIO' ? '🎙️ ÁUDIO' : '💬 TEXTO'}
                      </span>
                    </td>
                    <td style={{ padding: 10 }}>
                      <span style={{
                        display: 'inline-block',
                        padding: '3px 8px',
                        borderRadius: 6,
                        fontSize: 11,
                        fontWeight: 800,
                        background: `${item.color}22`,
                        color: item.color,
                        border: `1px solid ${item.color}55`
                      }}>
                        {item.badge}
                      </span>
                    </td>
                    <td style={{ padding: 10 }}>
                      <strong style={{ color: item.confirmadoPelaCredora ? '#34D399' : '#fff' }}>{item.sender}</strong>
                      {item.confirmadoPelaCredora && <div style={{ fontSize: 10, color: '#34D399' }}>✓ Confirmação da Credora</div>}
                    </td>
                    <td style={{ padding: 10, fontWeight: 900, color: item.amount > 0 ? '#34D399' : 'var(--ink2)' }}>
                      {item.amount > 0 ? fmtBRL(item.amount) : 'Sem valor explícito'}
                    </td>
                    <td style={{ padding: 10, fontSize: 11.5, color: 'var(--ink1)', maxWidth: 460 }}>
                      "{item.text}"
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── SUB-ABA 5: SIMULADOR INTERATIVO DE IMPACTO TEMPORAL (5% A.M. SIMPLES) ── */}
      {subTab === 'simulator' && (
        <div style={{
          background: 'rgba(15, 23, 42, 0.8)',
          border: '1px solid rgba(0, 229, 155, 0.35)',
          borderRadius: 14,
          padding: 18,
          display: 'flex',
          flexDirection: 'column',
          gap: 14
        }}>
          <div style={{ fontSize: 14.5, fontWeight: 900, color: 'var(--teal)' }}>
            🧮 Conferência Interativa da Regra de Cálculo Temporal (5% a.m. Juros Simples = 0,1667% ao dia — Zero Anatocismo)
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, color: 'var(--ink2)' }}>
              Vencimento da Parcela:
              <input type="date" value={simDueDate} onChange={e => setSimDueDate(e.target.value)} style={{ padding: 8, borderRadius: 8, background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff' }} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, color: 'var(--ink2)' }}>
              Valor da Parcela (R$):
              <input type="number" step="0.01" value={simInstallmentVal} onChange={e => setSimInstallmentVal(e.target.value)} style={{ padding: 8, borderRadius: 8, background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff' }} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, color: 'var(--ink2)' }}>
              Data do Comprovante:
              <input type="date" value={simPayDate} onChange={e => setSimPayDate(e.target.value)} style={{ padding: 8, borderRadius: 8, background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff' }} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, color: 'var(--ink2)' }}>
              Hora:Min:Seg (HH:mm:ss):
              <input type="text" value={simPayTime} onChange={e => setSimPayTime(e.target.value)} style={{ padding: 8, borderRadius: 8, background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff', fontFamily: 'monospace' }} />
            </label>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11.5, color: 'var(--ink2)' }}>
              Valor Efetivamente Pago (R$):
              <input type="number" step="0.01" value={simPaidVal} onChange={e => setSimPaidVal(e.target.value)} style={{ padding: 8, borderRadius: 8, background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.15)', color: '#fff' }} />
            </label>
          </div>

          <div style={{
            background: 'rgba(0,0,0,0.45)',
            border: '1px solid rgba(56, 189, 248, 0.35)',
            borderRadius: 10,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 8
          }}>
            <div style={{ fontSize: 14, fontWeight: 900, color: '#fff' }}>
              Resultado: <span style={{ color: simResult.situacao === 'ATRASADO' ? '#F59E0B' : simResult.situacao === 'ANTECIPADO' ? '#38BDF8' : '#10B981' }}>{simResult.situacaoLabel}</span>
            </div>
            <div style={{ fontSize: 12.5, color: '#E2E8F0' }}>{simResult.formulaExplicada}</div>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12, marginTop: 4 }}>
              <span>💰 Valor Justo na Data: <strong style={{ color: '#fff' }}>{fmtBRL(simResult.valorDevidoNaData)}</strong></span>
              <span>📉 Amortizado no Principal (Art. 354 CC): <strong style={{ color: '#00E59B' }}>{fmtBRL(simResult.amortizacaoEfetivaPrincipal)}</strong></span>
              {simResult.excedenteAmortizacaoPrincipal > 0 && (
                <span>💎 Crédito / Amortização Extra: <strong style={{ color: '#38BDF8' }}>{fmtBRL(simResult.excedenteAmortizacaoPrincipal)}</strong></span>
              )}
              {simResult.saldoFaltanteParcela > 0 && (
                <span>⚠️ Diferença a Completar: <strong style={{ color: '#F59E0B' }}>{fmtBRL(simResult.saldoFaltanteParcela)}</strong></span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
