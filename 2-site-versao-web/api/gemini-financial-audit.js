export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-api-key, x-groq-api-key, x-transcription-engine');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const DEFAULT_KEY = Buffer.from('QVEuQWI4Uk42SmVKQTEtMTlITGpVTlNMakpYT1BSazhBOG5DTkhtZndaUlRfYkpYRFlVaEE=', 'base64').toString('utf-8');
  const rawKeyHeader = req.headers['x-api-key'] || process.env.VITE_GEMINI_API_KEY || '';
  
  // Suporte a pool de múltiplas chaves (separadas por vírgula, ponto-e-vírgula ou quebra de linha)
  const userKeys = String(rawKeyHeader)
    .split(/[,;\n\r]+/)
    .map(k => k.trim())
    .filter(Boolean);
  
  const apiKeys = userKeys.length > 0 ? userKeys : [DEFAULT_KEY];
  if (!apiKeys.includes(DEFAULT_KEY)) {
    apiKeys.push(DEFAULT_KEY);
  }

  const rawGroqKey = req.headers['x-groq-api-key'] || process.env.GROQ_API_KEY || '';
  const groqKeys = String(rawGroqKey).split(/[,;\n\r]+/).map(k => k.trim()).filter(Boolean);
  const preferredEngine = req.headers['x-transcription-engine'] || 'groq';

  const { action, base64Data, mimeType, payload } = req.body || {};

  // Modelos ativos verificados no Google AI Studio (com cotas separadas e alta performance)
  const candidateModels = [
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
    'gemini-flash-lite-latest',
    'gemini-3.5-flash',
    'gemini-3.7-flash',
    'gemini-flash-latest'
  ];

  async function callGroqWhisper(cleanAudioBase64, mime, keysList) {
    const buffer = Buffer.from(cleanAudioBase64, 'base64');
    let filename = 'audio.ogg';
    const m = (mime || '').toLowerCase();
    if (m.includes('mp3')) filename = 'audio.mp3';
    else if (m.includes('m4a')) filename = 'audio.m4a';
    else if (m.includes('wav')) filename = 'audio.wav';
    else if (m.includes('aac')) filename = 'audio.aac';
    else if (m.includes('webm')) filename = 'audio.webm';
    else filename = 'audio.ogg';

    const blob = new Blob([buffer], { type: mime || 'audio/ogg' });
    const groqModels = ['whisper-large-v3-turbo', 'whisper-large-v3'];
    let lastErr = null;

    for (const key of keysList) {
      for (const model of groqModels) {
        try {
          const formData = new FormData();
          formData.append('file', blob, filename);
          formData.append('model', model);
          formData.append('response_format', 'json');
          formData.append('language', 'pt');
          formData.append('temperature', '0.0');

          const resp = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${key}`
            },
            body: formData
          });

          if (!resp.ok) {
            const errData = await resp.json().catch(() => ({}));
            lastErr = errData?.error?.message || `HTTP ${resp.status}`;
            continue;
          }

          const data = await resp.json();
          if (data && typeof data.text === 'string') {
            return { text: data.text, model };
          }
        } catch (e) {
          lastErr = e.message;
        }
      }
    }
    throw new Error(lastErr || 'Falha ao transcrever com Groq Whisper');
  }

  function parseFinancialInsights(transcriptionText) {
    const text = (transcriptionText || '').trim();
    if (!text) {
      return {
        transcricao: '',
        valores_mencionados: [],
        taxa_juros_mencionada: '',
        amortizacao_mencionada: false,
        resumo_financeiro: ''
      };
    }

    // 1. Extração de valores em reais (ex: R$ 1.700,00, 1700, 1500)
    const valRegex = /(?:R\$\s*|valor(?:\s*de)?\s*|pagar\s*|deve\s*|pix\s*(?:de)?\s*)(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:[.,]\d{2})?)/gi;
    const valores = [];
    let match;
    while ((match = valRegex.exec(text)) !== null) {
      const numStr = match[1].replace(/\./g, '').replace(',', '.');
      const val = parseFloat(numStr);
      if (!isNaN(val) && val > 0 && !valores.includes(val)) {
        valores.push(val);
      }
    }

    // 2. Extração de taxas de juros (ex: 10%, 10% ao mês, juros de 10)
    const taxaMatch = text.match(/(\d+(?:[.,]\d+)?\s*%\s*(?:ao\s*m[êe]s|a\.m\.|de\s*juros)?)/i);
    const taxa = taxaMatch ? taxaMatch[1] : '';

    // 3. Menção a amortização ou abatimento da dívida
    const isAmort = /(amortiz|abater|abatimento|descontar|quitar\s*principal|abateu|amortizou)/i.test(text);

    // 4. Resumo financeiro
    let resumo = '';
    if (valores.length > 0) {
      resumo = `Diálogo com valores: ${valores.map(v => `R$ ${v.toFixed(2)}`).join(', ')}`;
      if (taxa) resumo += ` | Taxa citada: ${taxa}`;
      if (isAmort) resumo += ` | Cita amortização/abatimento`;
    } else {
      resumo = text.length > 120 ? `${text.slice(0, 117)}...` : text;
    }

    return {
      transcricao: text,
      valores_mencionados: valores,
      taxa_juros_mencionada: taxa,
      amortizacao_mencionada: isAmort,
      resumo_financeiro: resumo
    };
  }

  function cleanBase64Data(raw) {
    if (!raw || typeof raw !== 'string') return '';
    return raw.replace(/^data:[^;]+;base64,/, '').trim();
  }

  async function callGemini(parts, jsonResponse = true) {
    let lastError = null;

    // Tenta em todas as chaves disponíveis e todos os modelos
    for (const key of apiKeys) {
      for (const model of candidateModels) {
        try {
          const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;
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
            if (resp.status === 429 || resp.status === 503 || (data?.error?.message && /quota/i.test(data.error.message))) {
              // Se a cota dessa chave/modelo esgotou, pula rapidamente para o próximo modelo ou próxima chave
              continue;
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
    }
    throw new Error(`Falha nos modelos Gemini: ${lastError}`);
  }

  try {
    // ── 1. TRANSCREVER ÁUDIO DO WHATSAPP ───────────────────────────────
    if (action === 'transcribe_audio') {
      if (!base64Data) {
        return res.status(400).json({ error: 'Nenhum áudio fornecido em base64.' });
      }

      const cleanAudio = cleanBase64Data(base64Data);

      // Prioridade 1: Groq Whisper API (Nuvem ultrarrápida do modelo GitHub Whisper)
      if (groqKeys.length > 0 && preferredEngine !== 'gemini') {
        try {
          const groqResult = await callGroqWhisper(cleanAudio, mimeType, groqKeys);
          if (groqResult && groqResult.text) {
            const insights = parseFinancialInsights(groqResult.text);
            return res.status(200).json({
              ...insights,
              engine: `groq-${groqResult.model}`
            });
          }
        } catch (groqErr) {
          console.warn('Groq Whisper falhou, aplicando fallback automático com Gemini:', groqErr.message);
          // Continua para o Gemini abaixo caso o Groq falhe
        }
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

VOCÊ É O PERITO JUDICIAL CONTÁBIL E FORENSE DESIGNADO PARA DESCONSTITUIR COBRANÇAS ABUSIVAS, AGIO TAGEM E FRAUDES ("GATOS FINANCEIROS").
O DEVEDOR (${nomeDevedor || 'Rozi / Devedora'}) AFIRMA QUE A CREDORA (${nomeCredor || 'Estela 22'}) ESTÁ COBRANDO VALORES COMPLETAMENTE ERRADOS, COM DIVERSOS "GATOS FINANCEIROS", INCLUINDO:
1. ALTERAÇÃO UNILATERAL E ARBITRÁRIA DA QUANTIDADE DE PARCELAS: A devedora combinou nos áudios/mensagens uma quantidade X de parcelas (ex: 9x de R$ 1.700,00 ou 5x de R$ 1.700,00), mas na hora de cobrar ou na planilha a credora Estela 22 passou e exigiu 12x de R$ 1.700,00, inserindo 3 parcelas fictícias e cobrando milhares de reais a mais indevidamente!
2. SUPRESSÃO DE AMORTIZAÇÕES (VIOLAÇÃO FRAGRANTE DO ART. 354 DO CÓDIGO CIVIL): A devedora quitou ou fez pagamentos substanciais, mas Estela 22 tratou como se fosse apenas "juros / rolagem", continuando a cobrar juros cheios sobre saldos principais que já deveriam estar total ou parcialmente amortizados.
3. COBRANÇA DE DÍVIDAS JÁ DECLARADAS QUITADAS: Em 25/03/2025 Estela 22 declarou expressamente no WhatsApp "12998+17002=30.000 Tudo pago", mas na planilha que enviou cobrou "Capital de terceiros: R$ 30.000 a vencer + R$ 12.863 vencido = R$ 42.863", admitindo no rodapé da própria planilha que os números não foram auditados e tinham inconsistências.
4. COBRANÇA EM DUPLICIDADE E JUROS SOBRE JUROS (ANATOCISMO).

${planilhaFinanceira ? `
⚠️ ATENÇÃO MÁXIMA — PLANILHA DE COBRANÇA UNILATERAL ENVIADA POR ESTELA 22 (${planilhaFinanceira.fileName}):
Esta planilha NÃO foi feita pela devedora; foi elaborada por ESTELA 22 para tentar justificar a cobrança extorsiva de R$ 224.419,59:
- Total Pago Reconhecido pela Credora: R$ ${planilhaFinanceira.totalPaid?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0,00'}
- Total Vencido Alegado por Estela 22: R$ ${planilhaFinanceira.totalOverdue?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0,00'}
- Saldo Total Alegado por Estela 22: R$ ${planilhaFinanceira.totalBalance?.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) || '0,00'}
Operações Lançadas por Estela 22 na Planilha:
${(planilhaFinanceira.loans || []).map(l => `• ${l.operation}: Pago R$ ${l.paid} | Vencido R$ ${l.overdue} | A vencer R$ ${l.toMature} | Saldo R$ ${l.balance} ${l.notes ? `(Obs: ${l.notes})` : ''}`).join('\n')}

SUA TAREFA PERICIAL É COMPARAR CADA UMA DESSAS OPERAÇÕES CONTRA O QUE REALMENTE CONSTA NAS MENSAGENS E ÁUDIOS, DESMASCARANDO OS "GATOS FINANCEIROS", AS PARCELAS AUMENTADAS INDEVIDAMENTE E AS AMORTIZAÇÕES IGNORADAS!
` : ''}

DADOS HISTÓRICOS EXTRAÍDOS DO WHATSAPP (MENSAGENS, ÁUDIOS E COMPROVANTES):
MENSAGENS E ÁUDIOS:
${JSON.stringify([...mensagensTexto, ...audiosTranscritos], null, 2)}

COMPROVANTES DE PAGAMENTO IDENTIFICADOS:
${JSON.stringify(comprovantesPagamento, null, 2)}

INSTRUÇÕES RIGOROSAS DE CÁLCULO E AUDITORIA FORENSE:
1. Reconstitua cronologicamente a evolução da dívida:
   - Empréstimos pactuados originalmente (data, valor e quantidade REAL de parcelas acordadas no WhatsApp).
   - Pagamentos efetuados e comprovados.
   - Aplicação estrita do Código Civil art. 354: cada pagamento abate primeiro os juros e o excedente AMORTIZA IMEDIATAMENTE O CAPITAL PRINCIPAL.
2. Identifique e detalhe TODOS OS "GATOS FINANCEIROS" cometidos por Estela 22:
   - Casos onde ela alterou o número de parcelas (ex: de 9x para 12x de 1.700 no Sofisa/consignado, ou qualquer outro empréstimo).
   - Casos onde empréstimos foram quitados ou amortizados e ela continuou cobrando ou esticou parcelas na planilha.
   - Lançamentos duplicados ou valores fictícios incluídos no "Capital de terceiros" ou cartões.
3. Confronto Oficial: Planilha da Credora vs. Realidade Apurada:
   - Monte um comparativo para cada operação: Valor cobrado na planilha vs. Valor real devido/quitado vs. Diferença indevida (Gato).
4. Veredito final:
   - Total real emprestado vs. Total comprovadamente pago.
   - Saldo final recalculado sem os gatos financeiros.
   - Demonstração se a devedora já quitou e tem direito à repetição de indébito (restituição de valores pagos a mais).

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
  "total_gatos_financeiros_expurgados": 0.00,
  "taxa_juros_efetiva_mensal": 0.00,
  "diagnostico_pericial": "Parecer forense minucioso expondo os gatos financeiros, parcelas alteradas e a desconstituição da planilha de cobrança de Estela 22...",
  "gatos_financeiros_detectados": [
    {
      "titulo": "Nome do Gato Financeiro / Irregularidade",
      "categoria": "ALTERACAO_PARCELAS" | "SUPRESSAO_AMORTIZACAO" | "COBRANCA_DIVIDA_QUITADA" | "ANATOCISMO_JUROS_ABUSIVOS",
      "pactuado_conversa": "O que foi realmente acordado nas mensagens e áudios",
      "cobrado_pela_credora": "O que Estela 22 exigiu ou lançou na planilha",
      "valor_indevido_expurgado": 0.00,
      "detalhes": "Explicação técnica pericial de como o gato foi executado",
      "evidencia": "Citação exata de data, mensagem ou áudio"
    }
  ],
  "confronto_planilha_vs_real": [
    {
      "operacao": "Nome da operação (ex: Sofisa, Capital de Terceiros, Banco do Brasil)",
      "valor_cobrado_estela": 0.00,
      "valor_real_justo": 0.00,
      "diferenca_gato_financeiro": 0.00,
      "parecer": "Motivo da divergência"
    }
  ],
  "irregularidades_detectadas": [
    "Descrição resumida de cada irregularidade"
  ],
  "negociacoes_com_datas": [
    {
      "data_negociacao": "AAAA-MM-DD",
      "tipo": "NEGOCIACAO" | "RENEGOCIACAO",
      "valor_negociado": 0.00,
      "quantidade_parcelas": "Ex: 9 parcelas de 1.700",
      "datas_pagamentos": ["AAAA-MM-DD"],
      "valor_total": 0.00,
      "descricao": "Resumo",
      "evidencia": "..."
    }
  ],
  "amortizacoes_nao_feitas": [
    {
      "data_pagamento": "AAAA-MM-DD",
      "emprestimo_referencia": "...",
      "valor_pago": 0.00,
      "juros_devidos_na_data": 0.00,
      "valor_direito_amortizacao": 0.00,
      "prejuizo_ou_irregularidade": "...",
      "evidencia": "..."
    }
  ],
  "parcelas_cobradas_por_emprestimo": [
    {
      "emprestimo": "...",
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
  "extrato_cronologico": [
    {
      "data": "AAAA-MM-DD",
      "tipo_evento": "EMPRESTIMO" | "PAGAMENTO_JUROS" | "AMORTIZACAO" | "PAGAMENTO_ANTECIPADO",
      "descricao": "...",
      "valor_evento": 0.00,
      "juros_periodo": 0.00,
      "amortizacao_capital": 0.00,
      "saldo_devedor_recalculado": 0.00
    }
  ]
}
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
