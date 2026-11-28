export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-api-key');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const DEFAULT_KEY = Buffer.from('QVEuQWI4Uk42SmVKQTEtMTlITGpVTlNMakpYT1BSazhBOG5DTkhtZndaUlRfYkpYRFlVaEE=', 'base64').toString('utf-8');
  const apiKey = req.headers['x-api-key'] || process.env.VITE_GEMINI_API_KEY || DEFAULT_KEY;
  const { action, base64Data, mimeType, payload } = req.body || {};

  const candidateModels = [
    'gemini-2.0-flash',
    'gemini-1.5-flash',
    'gemini-2.5-flash',
    'gemini-1.5-pro',
    'gemini-2.5-pro',
    'gemini-flash-latest'
  ];

  function cleanBase64Data(raw) {
    if (!raw || typeof raw !== 'string') return '';
    return raw.replace(/^data:[^;]+;base64,/, '').trim();
  }

  async function callGemini(parts, jsonResponse = true) {
    let lastError = null;
    for (const model of candidateModels) {
      try {
        const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: {
              ...(jsonResponse ? { responseMimeType: 'application/json' } : {}),
              temperature: 0.1
            }
          })
        });

        const data = await resp.json();
        if (!resp.ok) {
          lastError = data?.error?.message || `HTTP ${resp.status}`;
          if (resp.status === 429 || resp.status === 503) {
            // Pausa estratégica dobrada de 3000ms para liberação de cota antes do próximo modelo
            await new Promise(r => setTimeout(r, 3000));
          }
          continue;
        }

        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text) {
          lastError = 'Resposta vazia da IA';
          continue;
        }

        return text;
      } catch (err) {
        lastError = err.message;
      }
    }
    throw new Error(`Falha nos modelos Gemini: ${lastError}`);
  }

  try {
    // ── 1. TRANSCREVER ÁUDIO DO WHATSAPP ───────────────────────────────
    if (action === 'transcribe_audio') {
      if (!base64Data) {
        return res.status(400).json({ error: 'Nenhum áudio fornecido em base64.' });
      }

      const prompt = `DIRETRIZ DE SEGURANÇA E PRIVACIDADE: O sistema opera estritamente em MODO LEITURA (READ-ONLY). Você NUNCA deve apagar, sugerir apagar, solicitar a exclusão ou alterar nenhuma mensagem, áudio ou mídia do WhatsApp. Todas as mídias e conversas permanecem 100% intactas.
Você é um auditor financeiro e perito judicial forense.
Ouça com extrema atenção este áudio gravado no WhatsApp em uma negociação de cobrança/empréstimo de dinheiro a juros.
Transcreva o áudio fielmente para o português e identifique minuciosamente:
1. transcricao: transcrição completa e fidedigna das palavras faladas.
2. valores_mencionados: lista de valores em Reais (ex: 500, 1500.50) citados como cobrança, pagamento, dívida ou saldo.
3. taxa_juros_mencionada: qualquer porcentagem ou valor de juro citado (ex: "10% ao mês", "R$ 300 de juro").
4. amortizacao_mencionada: boolean (true se fala sobre abater do valor principal, adiantar parcelas, pagar parte da dívida original).
5. data_mencionada: alguma data citada para pagamento ou vencimento.
6. resumo_financeiro: explicação curta de 1 a 2 frases do que foi negociado ou exigido no áudio.

Retorne EXCLUSIVAMENTE um JSON com esta estrutura:
{
  "transcricao": "...",
  "valores_mencionados": [1000.00],
  "taxa_juros_mencionada": "...",
  "amortizacao_mencionada": false,
  "data_mencionada": "...",
  "resumo_financeiro": "..."
}`;

      const cleanAudio = cleanBase64Data(base64Data);
      const raw = await callGemini([
        { text: prompt },
        {
          inlineData: {
            mimeType: mimeType || 'audio/ogg',
            data: cleanAudio
          }
        }
      ], true);

      return res.status(200).json(JSON.parse(raw));
    }

    // ── 2. OCR DE COMPROVANTE / PRINT DE PAGAMENTO OU COBRANÇA (IMAGEM OU PDF) ────────
    if (action === 'ocr_receipt') {
      if (!base64Data) {
        return res.status(400).json({ error: 'Nenhuma imagem ou documento fornecido em base64.' });
      }

      const prompt = `DIRETRIZ DE SEGURANÇA E PRIVACIDADE: O sistema opera estritamente em MODO LEITURA (READ-ONLY). Você NUNCA deve apagar, sugerir apagar, solicitar a exclusão ou alterar qualquer imagem, documento PDF, print, mensagem ou arquivo do WhatsApp. O arquivo é apenas para leitura e perícia.
Você é um perito contábil forense especialista em OCR e conferência de comprovantes de pagamento (PIX, TED, DOC, Recibos, extratos bancários e faturas em imagem ou documento PDF) e prints de telas de cobrança ou conversas financeiras no Brasil.
Analise a imagem ou documento PDF bancário enviado e extraia todos os dados fiscais e contábeis:
1. data_pagamento: no formato AAAA-MM-DD (ex: 2026-05-14). Se não houver ano, deduza com base no contexto.
2. valor_pago: número float (ex: 1250.00).
3. tipo_comprovante: "PIX", "TED", "DOC", "RECIBO", "EXTRATO", "PDF_BANCARIO" ou "PRINT_COBRANCA".
4. favorecido_nome: nome completo da pessoa/empresa que recebeu o valor.
5. favorecido_chave_pix_ou_banco: chave PIX, agência/conta ou banco recebedor.
6. pagador_nome: nome da pessoa que efetuou o pagamento.
7. id_transacao_ou_autenticacao: código E2E do PIX, autenticação bancária ou protocolo.
8. e_comprovante_valido: boolean (true se for comprovante legítimo de pagamento concluído, false se for agendamento ou erro).
9. observacoes: detalhes extras ou anotações manuscritas/descrições do pagamento.

Retorne EXCLUSIVAMENTE um JSON com esta estrutura:
{
  "data_pagamento": "AAAA-MM-DD",
  "valor_pago": 0.00,
  "tipo_comprovante": "PIX",
  "favorecido_nome": "...",
  "favorecido_chave_pix_ou_banco": "...",
  "pagador_nome": "...",
  "id_transacao_ou_autenticacao": "...",
  "e_comprovante_valido": true,
  "observacoes": "..."
}`;

      const cleanImg = cleanBase64Data(base64Data);
      const raw = await callGemini([
        { text: prompt },
        {
          inlineData: {
            mimeType: mimeType || 'image/jpeg',
            data: cleanImg
          }
        }
      ], true);

      return res.status(200).json(JSON.parse(raw));
    }

    // ── 3. AUDITORIA FINANCEIRA & PARECER PERICIAL DE DÍVIDAS ─────────
    if (action === 'audit_financial_history') {
      const {
        mensagensTexto = [],
        audiosTranscritos = [],
        comprovantesPagamento = [],
        valorEmprestimoInformado = 0,
        taxaJurosMensal = 0,
        nomeCredor = '',
        nomeDevedor = '',
        planilhaFinanceira = null
      } = payload || {};

      const prompt = `DIRETRIZ DE SEGURANÇA E PRIVACIDADE ABSOLUTA:
O sistema e a IA operam estritamente em MODO LEITURA (READ-ONLY). Você jamais deve apagar, sugerir apagar ou requerer exclusão de qualquer mensagem, áudio, print ou mídia do WhatsApp. Tudo deve ser mantido 100% intacto. Sua função é puramente pericial contábil e de cálculo: ler textos, ouvir áudios transcritos, ver prints/comprovantes e calcular com exatidão matemática.

Você é um Perito Contábil e Financeiro Judicial especializado em auditoria de contratos verbais, empréstimos, cobrança de juros e amortizações (Código Civil Brasileiro art. 354: a imputação do pagamento faz-se primeiro nos juros vencidos e, se sobrar saldo, no capital principal amortizado imediatamente).

Você recebeu o histórico completo cronológico de uma negociação no WhatsApp contendo:
- Mensagens de texto trocadas entre credor (${nomeCredor || 'Credor'}) e devedor (${nomeDevedor || 'Devedor'})
- Transcrições fiéis de áudios
- Comprovantes de transferências bancárias / PIX / prints de pagamento
- Taxa informada de juros: ${taxaJurosMensal ? `${taxaJurosMensal}% ao mês` : 'Não informada (analisar pelo histórico)'}
- Valor inicial aproximado do empréstimo: ${valorEmprestimoInformado ? `R$ ${valorEmprestimoInformado}` : 'Deduzir das primeiras mensagens'}
${planilhaFinanceira ? `
PLANILHA FINANCEIRA / LEDGER OFICIAL ENCONTRADO NO BACKUP DO WHATSAPP (${planilhaFinanceira.fileName}):
- Pago Acumulado Informado: R$ ${planilhaFinanceira.totalPaid?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0,00'}
- Vencido / Em Atraso Informado: R$ ${planilhaFinanceira.totalOverdue?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0,00'}
- Saldo Total Informado na Planilha: R$ ${planilhaFinanceira.totalBalance?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0,00'}
Operações e Empréstimos Detalhados na Planilha:
${(planilhaFinanceira.loans || []).map(l => `• ${l.operation}: Pago R$ ${l.paid} | Vencido R$ ${l.overdue} | A vencer R$ ${l.toMature} | Saldo R$ ${l.balance} ${l.notes ? `(Obs: ${l.notes})` : ''}`).join('\n')}
` : ''}

DADOS DA NEGOCIAÇÃO:
IMPORTANTE: Analise minuciosamente TODAS as mensagens trocadas, tanto as enviadas pelo DEVEDOR (${nomeDevedor || 'Devedor'}) quanto as enviadas pelo CREDOR (${nomeCredor || 'Credor'}).
MENSAGENS E ÁUDIOS RELEVANTES:
${JSON.stringify([...mensagensTexto, ...audiosTranscritos], null, 2)}

COMPROVANTES DE PAGAMENTO IDENTIFICADOS:
${JSON.stringify(comprovantesPagamento, null, 2)}

INSTRUÇÕES RIGOROSAS DE CÁLCULO E ANÁLISE PERICIAL:
1. Reconstitua linha do tempo da dívida: Empréstimo original (data e valor), todos os pagamentos e comprovantes.
2. Calcule para cada pagamento:
   - Juros proporcionais acumulados desde o último evento.
   - Parcela do pagamento que quitou os juros.
   - Parcela excedente que efetivamente AMORTIZOU o principal.
   - Novo saldo devedor recalculado após a amortização (com abatimento imediato).
3. Identifique irregularidades cometidas pelo credor:
   - O credor cobrou juros como se o capital nunca tivesse sido amortizado?
   - Houve cobrança de juros sobre juros (anatocismo / agiotagem abusiva)?
   - O devedor fez pagamentos antecipados que não foram abatidos?
   - Cobranças sem comprovante ou duplicadas?
4. Identifique TODAS AS NEGOCIAÇÕES E RENEGOCIAÇÕES COM DATAS:
   - Mapeie a data de cada negociação inicial e de cada renegociação/repactuação ocorrida na conversa.
   - Extraia valores negociados, quantidade de parcelas negociadas, datas pactuadas para os pagamentos e o valor total acordado.
5. Identifique TODAS AS AMORTIZAÇÕES NÃO FEITAS PELO CREDOR:
   - Pelo Código Civil art. 354, todo pagamento que supera os juros vencidos da data abate obrigatoriamente o capital principal.
   - Aponte quais empréstimos tinham direito a amortização que o credor NÃO concedeu (tratando o pagamento como "apenas juros/rolagem" e continuando a cobrar a taxa sobre o saldo cheio anterior).
   - Indique os valores exatos de cada amortização sonegada pelo credor e o prejuízo gerado ao devedor.
6. Mapeie a QUANTIDADE DE PARCELAS COBRADAS POR CADA EMPRÉSTIMO COM DATAS:
   - Quantas vezes e em quais datas o credor cobrou parcelas ou juros para cada empréstimo, com datas e valores cobrados.
7. Emita o veredito final:
   - Total original emprestado
   - Total comprovadamente pago pelo devedor
   - Total devido segundo a matemática financeira correta
   - Saldo final: O devedor ainda deve alguma quantia ou JÁ QUITOU E TEM SALDO CREDOR (pagou a mais)?
   - Se pagou a mais, qual o valor exato a ser restituído?

Retorne EXCLUSIVAMENTE um JSON com esta estrutura:
{
  "total_emprestado": 0.00,
  "total_pago_comprovado": 0.00,
  "total_juros_cobrados_pelo_credor": 0.00,
  "total_juros_devidos_calculo_correto": 0.00,
  "total_amortizado_principal": 0.00,
  "saldo_final_real": 0.00,
  "status_quitacao": "QUITADO_PAGO_A_MAIS" | "QUITADO_EXATO" | "SALDO_DEVEDOR_RESTANTE",
  "valor_pago_a_mais_a_restituir": 0.00,
  "valor_restante_a_pagar": 0.00,
  "taxa_juros_efetiva_mensal": 0.00,
  "diagnostico_pericial": "Parecer detalhado explicando as cobranças indevidas, onde o credor errou nos cálculos e o direito do devedor...",
  "irregularidades_detectadas": [
    "Descrição de cada erro ou cobrança abusiva encontrada"
  ],
  "negociacoes_com_datas": [
    {
      "data_negociacao": "AAAA-MM-DD",
      "tipo": "NEGOCIACAO" | "RENEGOCIACAO",
      "valor_negociado": 0.00,
      "quantidade_parcelas": "Ex: 4 parcelas",
      "datas_pagamentos": ["AAAA-MM-DD"],
      "valor_total": 0.00,
      "descricao": "Resumo do que foi acordado",
      "evidencia": "Trecho da mensagem ou áudio"
    }
  ],
  "amortizacoes_nao_feitas": [
    {
      "data_pagamento": "AAAA-MM-DD",
      "emprestimo_referencia": "Nome ou data do empréstimo afetado",
      "valor_pago": 0.00,
      "juros_devidos_na_data": 0.00,
      "valor_direito_amortizacao": 0.00,
      "prejuizo_ou_irregularidade": "Explicar como o credor ignorou a amortização do principal",
      "evidencia": "Trecho da cobrança indevida"
    }
  ],
  "parcelas_cobradas_por_emprestimo": [
    {
      "emprestimo": "Identificação do Empréstimo",
      "data_emprestimo": "AAAA-MM-DD",
      "quantidade_parcelas_cobradas": 0,
      "historico_cobrancas": [
        {
          "data": "AAAA-MM-DD",
          "valor_cobrado": 0.00,
          "descricao": "...",
          "evidencia": "..."
        }
      ]
    }
  ],
  "saldo_final_real": 0.00,
  "status_quitacao": "QUITADO_PAGO_A_MAIS" | "QUITADO_EXATO" | "SALDO_DEVEDOR_RESTANTE",
  "valor_pago_a_mais_a_restituir": 0.00,
  "valor_restante_a_pagar": 0.00,
  "taxa_juros_efetiva_mensal": 0.00,
  "diagnostico_pericial": "Parecer detalhado explicando as cobranças indevidas, onde o credor errou nos cálculos e o direito do devedor...",
  "irregularidades_detectadas": [
    "Descrição de cada erro ou cobrança abusiva encontrada"
  ],
  "extrato_cronologico": [
    {
      "data": "AAAA-MM-DD",
      "tipo_evento": "EMPRESTIMO" | "PAGAMENTO_JUROS" | "AMORTIZACAO" | "PAGAMENTO_ANTECIPADO",
      "descricao": "...",
      "valor_evento": 0.00,
      "juros_periodo": 0.00,
      "amortizacao_capital": 0.00,
      "saldo_devedor_atualizado": 0.00,
      "cobrado_pelo_credor": 0.00,
      "diferenca_ou_cobranca_indevida": 0.00,
      "observacao_pericial": "..."
    }
  ]
}`;

      const raw = await callGemini([{ text: prompt }], true);
      return res.status(200).json(JSON.parse(raw));
    }

    // ── 4. DETECTAR EMPRÉSTIMOS E COBRANÇAS AUTOMATICAMENTE ───
    if (action === 'detect_debts_auto') {
      const {
        mensagensTexto = [],
        audiosTranscritos = [],
        nomeCredor = '',
        nomeDevedor = ''
      } = payload || {};

      const prompt = `DIRETRIZ DE SEGURANÇA: MODO ESTREITAMENTE SOMENTE LEITURA (READ-ONLY). O sistema não apaga nem modifica nada no WhatsApp. Apenas lê as conversas e ouve áudios para identificar as operações.
Você é um perito contábil e auditor forense.
Analise detalhadamente o histórico de mensagens de texto e transcrições de áudios entre o credor (${nomeCredor || 'Credor'}) e o devedor (${nomeDevedor || 'Devedor'}).
Identifique AUTOMATICAMENTE cada evento em que:
1. Houve um EMPRÉSTIMO EM DINHEIRO concedido (valores transferidos via PIX, TED, entregues em espécie, quantias emprestadas a juros ou cobranças de empréstimos).
2. Para cada débito de empréstimo identificado, extraia:
   - tipo: "EMPRESTIMO"
   - data: AAAA-MM-DD (deduza pelo contexto da mensagem se não explícita)
   - valor: número float positivo
   - taxa_juros_mes: número float (ex: 10.0 ou a taxa pactuada citada nas mensagens/áudios)
   - descricao: resumo curto (ex: "Empréstimo inicial via PIX", "Empréstimo adicional", etc.)
   - evidencia: trecho da mensagem ou áudio que comprova este débito.

DADOS DA CONVERSA E ÁUDIOS:
IMPORTANTE: Analise minuciosamente TODAS as mensagens de ambos os lados (enviadas pelo Devedor e pelo Credor).
${JSON.stringify([...mensagensTexto, ...audiosTranscritos], null, 2)}

Retorne EXCLUSIVAMENTE um JSON com esta estrutura:
{
  "debitos_detectados": [
    {
      "tipo": "EMPRESTIMO",
      "data": "AAAA-MM-DD",
      "valor": 0.00,
      "taxa_juros_mes": 10.0,
      "descricao": "...",
      "evidencia": "..."
    }
  ],
  "resumo": "Explicação detalhada dos empréstimos identificados pela IA..."
}`;

      const raw = await callGemini([{ text: prompt }], true);
      return res.status(200).json(JSON.parse(raw));
    }

    return res.status(400).json({ error: `Ação "${action}" inválida.` });
  } catch (err) {
    console.error('Erro na API de Perícia Financeira:', err);
    return res.status(500).json({ error: err.message || 'Erro interno no processamento da perícia.' });
  }
}
