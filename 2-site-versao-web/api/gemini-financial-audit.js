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
            const retryHeader = resp.headers.get('retry-after');
            if (resp.status === 429) {
              lastErr = `RATE_LIMIT_429: ${lastErr} ${retryHeader ? `(Retry-After: ${retryHeader}s)` : ''}`;
            }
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

    // 3. Menção a amortização, abatimento, renegociação ou parcelas acordadas
    const isAmort = /(amortiz|abater|abatimento|descontar|quitar\s*principal|abateu|amortizou|amortizaç|amortizac)/i.test(text);
    const isReneg = /(renegocia|renegociar|renegociad|renegociac|negociaç|negociac|acordo\s*de\s*parcela|parcelas?\s*acordadas?|parcelas?\s*pagas?|lan[çc]amento\s*de\s*parcela)/i.test(text);

    // 4. Resumo financeiro
    let resumo = '';
    if (valores.length > 0) {
      resumo = `Diálogo com valores: ${valores.map(v => `R$ ${v.toFixed(2)}`).join(', ')}`;
      if (taxa) resumo += ` | Taxa citada: ${taxa}`;
      if (isAmort) resumo += ` | Cita amortização/abatimento`;
      if (isReneg) resumo += ` | Cita renegociação/parcelas acordadas`;
    } else {
      resumo = text.length > 120 ? `${text.slice(0, 117)}...` : text;
    }

    return {
      transcricao: text,
      valores_mencionados: valores,
      taxa_juros_mencionada: taxa,
      amortizacao_mencionada: isAmort,
      renegociacao_mencionada: isReneg,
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
    // ── 1. TRANSCREVER ÁUDIO DO WHATSAPP (EXCLUSIVAMENTE GROQ WHISPER - GITHUB OPEN SOURCE) ──
    if (action === 'transcribe_audio') {
      if (!base64Data) {
        return res.status(400).json({ error: 'Nenhum áudio fornecido em base64.' });
      }

      if (groqKeys.length === 0) {
        return res.status(400).json({ 
          error: 'Chave da Groq API não configurada. Clique no botão "⚡ Groq Whisper" no topo e insira sua chave gratuita (console.groq.com/keys) para transcrever os áudios.' 
        });
      }

      const cleanAudio = cleanBase64Data(base64Data);
      try {
        const groqResult = await callGroqWhisper(cleanAudio, mimeType, groqKeys);

        if (!groqResult || !groqResult.text) {
          throw new Error('Groq Whisper não identificou palavras faladas no áudio (ruído ou áudio inaudível).');
        }

        const insights = parseFinancialInsights(groqResult.text);
        return res.status(200).json({
          ...insights,
          engine: `groq-${groqResult.model}`
        });
      } catch (err) {
        if (/RATE_LIMIT_429|rate[_s]limit|audios*seconds|trys*again/i.test(err.message)) {
          return res.status(429).json({
            error: err.message,
            isRateLimit: true
          });
        }
        throw err;
      }
    }

    // ── 2. OCR DE COMPROVANTE / PRINT DE PAGAMENTO OU COBRANÇA (IMAGEM OU PDF) ────────
    if (action === 'ocr_receipt') {
      if (!base64Data) {
        return res.status(400).json({ error: 'Nenhuma imagem ou documento fornecido em base64.' });
      }

      const prompt = `DIRETRIZ DE SEGURANÇA E PRIVACIDADE: O sistema opera estritamente em MODO LEITURA (READ-ONLY). Você NUNCA deve apagar, sugerir apagar, solicitar a exclusão ou alterar qualquer imagem, documento PDF, print, mensagem ou arquivo. O arquivo é apenas para leitura e perícia.
Você é um perito contábil forense especialista em OCR e conferência de comprovantes de pagamento no Brasil (PIX, TED, DOC, Depósito em Dinheiro/Envelope, Boleto, Cartão/Maquininha, Cheque, Recibo, Extrato Bancário, ATPV-e/Transferência de Veículo, Contrato de Lote/Imóvel, em imagem, print de celular ou documento PDF).
Analise minuciosamente a imagem ou documento PDF enviado e extraia com EXATIDÃO TODOS os dados abaixo (prestando atenção especial na HORA, MINUTOS E SEGUNDOS e no CÓDIGO E2E / AUTENTICAÇÃO para detectar comprovantes duplicados):
1. data_pagamento: no formato AAAA-MM-DD (ex: 2024-05-14). Se não houver ano explícito, tente deduzir pelo cabeçalho/contexto; se impossível, deixe "".
2. data_pagamento_br: no formato DD/MM/AAAA (ex: 14/05/2024).
3. hora_pagamento: hora EXATA com MINUTOS E SEGUNDOS no formato HH:mm:ss (ex: "14:32:18"). Se o comprovante mostrar apenas hora e minuto (ex: "14:32"), retorne "14:32:00". Se não constar horário algum no documento, retorne "".
4. valor_pago: número float positivo exato (ex: 1250.50). Se houver múltiplos valores, pegue o valor total efetivamente pago/transferido.
5. tipo_comprovante: escolha exatamente um dentre: "PIX", "TED", "DOC", "BOLETO", "DEPOSITO_DINHEIRO", "DEPOSITO_ENVELOPE", "CARTAO_MAQUININHA", "CHEQUE", "RECIBO_ESPECIE", "ATPV_VEICULO", "CONTRATO_LOTE", "EXTRATO", "PDF_BANCARIO", "PRINT_COBRANCA", "OUTRO".
6. favorecido_nome: nome completo da pessoa/empresa que recebeu o valor (ex: Estela / Stellamar / Banco / Terceiro).
7. favorecido_chave_pix_ou_banco: chave PIX, CPF/CNPJ parcial, agência/conta ou banco recebedor.
8. pagador_nome: nome completo de quem efetuou o pagamento (muito importante: às vezes clientes de promissórias ou familiares como Adriel, Rodrigo Batista, Daniel Rangel pagam direto na conta da credora!).
9. banco_origem: nome do banco ou instituição de origem do pagamento (ex: Nubank, Banco do Brasil, Caixa, Bradesco, Itaú, Inter, Sofisa, Pan, Sicredi, Mercado Pago, PicPay).
10. id_transacao_ou_autenticacao: código E2E do PIX (ex: E182361202024...), número de autenticação bancária, NSU, controle ou protocolo único (ESSENCIAL para detectar comprovantes repetidos!). Se não houver, deixe "".
11. pago_por_terceiro: boolean (true se o pagador for claramente um terceiro diferente de Rozy/Rozi/Rosane, false caso contrário).
12. e_comprovante_valido: boolean (true se for comprovante legítimo de pagamento/transferência/quitação concluído; false se for apenas agendamento futuro, print de erro/recusado, orçamento, fatura em aberto não paga ou imagem sem relação com pagamento).
13. observacoes: resumo objetivo do documento, incluindo descrição/mensagem do PIX, parcela citada, nome de carro/lote ou motivo se for inválido/agendamento.

Retorne EXCLUSIVAMENTE um JSON válido com esta estrutura:
{
  "data_pagamento": "AAAA-MM-DD",
  "data_pagamento_br": "DD/MM/AAAA",
  "hora_pagamento": "HH:mm:ss",
  "valor_pago": 0.00,
  "tipo_comprovante": "PIX",
  "favorecido_nome": "",
  "favorecido_chave_pix_ou_banco": "",
  "pagador_nome": "",
  "banco_origem": "",
  "id_transacao_ou_autenticacao": "",
  "pago_por_terceiro": false,
  "e_comprovante_valido": true,
  "observacoes": ""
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

      const parsed = JSON.parse(raw);
      // Normaliza hora_pagamento para sempre manter HH:mm:ss quando houver hora
      if (parsed && typeof parsed.hora_pagamento === 'string') {
        const hm = parsed.hora_pagamento.trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?/);
        if (hm) {
          parsed.hora_pagamento = `${hm[1].padStart(2, '0')}:${hm[2]}:${(hm[3] || '00').padStart(2, '0')}`;
        }
      }
      if (parsed && parsed.data_pagamento && !parsed.data_pagamento_br && /^\d{4}-\d{2}-\d{2}$/.test(parsed.data_pagamento)) {
        const [y, m, d] = parsed.data_pagamento.split('-');
        parsed.data_pagamento_br = `${d}/${m}/${y}`;
      }
      return res.status(200).json(parsed);
    }

    // ── 3. AUDITORIA FINANCEIRA & PARECER PERICIAL DE DÍVIDAS ─────────
    if (action === 'audit_financial_history') {
      const {
        mensagensTexto = [],
        audiosTranscritos = [],
        comprovantesPagamento = [],
        comprovantesDuplicadosIgnorados = [],
        pagamentosNaoBancariosConversa = [],
        conciliacaoParcelasVsPagamentos = null,
        separacaoEmprestimosVsCartoes = null,
        confrontoNegociadoVsCobrado = null,
        emprestimosDetectadosNosTextos = [],
        pagamentosDetectadosNosTextos = [],
        renegociacoesDetectadasNosTextos = [],
        valorEmprestimoInformado = 0,
        taxaJurosMensal = 0,
        nomeCredor = '',
        nomeDevedor = '',
        planilhaFinanceira = null
      } = payload || {};

      const prompt = `DIRETRIZ DE SEGURANÇA E PRIVACIDADE ABSOLUTA:
O sistema e a IA operam estritamente em MODO LEITURA (READ-ONLY). Você jamais deve apagar, sugerir apagar ou requerer exclusão de qualquer mensagem, áudio, print ou mídia do WhatsApp. Tudo deve ser mantido 100% intacto. Sua função é puramente pericial contábil e de cálculo: ler textos, ouvir áudios transcritos, ver prints/comprovantes e calcular com exatidão matemática.

VOCÊ É O PERITO CONTÁBIL E FINANCEIRO DESIGNADO PARA AUDITAR COBRANÇAS EXCESSIVAS, PARCELAS ESTICADAS E ERROS DE CÁLCULO ("GATOS FINANCEIROS").
IMPORTANTE: NÃO CITE LEIS, ARTIGOS, CÓDIGOS, SÚMULAS, DECRETOS OU TRIBUNAIS EM NENHUM CAMPO DA SUA RESPOSTA — USE APENAS LINGUAGEM CONTÁBIL E INFORMATIVA DIRETA.
O DEVEDOR (${nomeDevedor || 'Rozi / Devedora'}) AFIRMA QUE A CREDORA (${nomeCredor || 'Estela 22'}) ESTÁ COBRANDO VALORES COMPLETAMENTE ERRADOS, COM DIVERSOS "GATOS FINANCEIROS", INCLUINDO:
1. ALTERAÇÃO UNILATERAL E ARBITRÁRIA DA QUANTIDADE DE PARCELAS: A devedora combinou nos áudios/mensagens uma quantidade X de parcelas (ex: 9x de R$ 2.596,00 ou 10x de R$ 1.700,00), mas na hora de cobrar Estela 22 exigiu 12x, inserindo parcelas fictícias e cobrando milhares de reais a mais indevidamente!
2. SUPRESSÃO DE AMORTIZAÇÕES: A devedora quitou ou fez pagamentos substanciais (inclusive em 2026), mas Estela 22 tratou como se fosse apenas "juros / rolagem", continuando a cobrar juros cheios sobre saldos principais que já deveriam estar total ou parcialmente amortizados.
3. COBRANÇA DE DÍVIDAS JÁ DECLARADAS QUITADAS: Em 25/03/2025 Estela 22 declarou expressamente no WhatsApp "12998+17002=30.000 Tudo pago", mas prosseguiu cobrando juros mensais perpétuos de R$ 2.000,00 nas mensagens de 2025 e 2026.
4. COBRANÇA EM DUPLICIDADE, ROLAGENS DE 2026 E JUROS SOBRE JUROS (ANATOCISMO DA "BOLA DE NEVE"):
O ACORDO PACTUADO ENTRE AS PARTES ERA DE JUROS SIMPLES LINEARES DE 5% AO MÊS (pro rata die de 0,1667% ao dia sobre o saldo remanescente, sem juros sobre juros).
PROIBIÇÃO ABSOLUTA: NUNCA utilize números de planilhas unilaterais enviadas por Estela 22 — baseie 100% da análise EXCLUSIVAMENTE em mensagens de texto do WhatsApp, áudios transcritos e comprovantes bancários validados desde a 1ª mensagem em 20/05/2020 até 11/12/2026 (incluindo todos os eventos, pagamentos e confissões de 2026).

DADOS HISTÓRICOS EXTRAÍDOS DO WHATSAPP (MENSAGENS, ÁUDIOS E COMPROVANTES):
MENSAGENS E ÁUDIOS:
${JSON.stringify([...mensagensTexto, ...audiosTranscritos], null, 2)}

COMPROVANTES DE PAGAMENTO IDENTIFICADOS (DEDUPLICADOS — COM DATA, HORA, MINUTOS E SEGUNDOS):
${JSON.stringify(comprovantesPagamento, null, 2)}

${comprovantesDuplicadosIgnorados && comprovantesDuplicadosIgnorados.length > 0 ? `
COMPROVANTES DUPLICADOS DETECTADOS E BLOQUEADOS DA BASE DE CÁLCULO (${comprovantesDuplicadosIgnorados.length} duplicata(s) expurgada(s) para evitar contagem dupla):
${JSON.stringify(comprovantesDuplicadosIgnorados.slice(0, 30), null, 2)}
` : ''}

${pagamentosNaoBancariosConversa && pagamentosNaoBancariosConversa.length > 0 ? `
PAGAMENTOS SEM COMPROVANTE BANCÁRIO CONFIRMADOS NAS CONVERSAS DE TEXTO E ÁUDIOS (DINHEIRO/ESPÉCIE, LOTE/IMÓVEL, CARRO/VEÍCULO, CHEQUES, TERCEIROS/PROMISSÓRIAS, SOBRAS RETIDAS E PERMUTAS):
${JSON.stringify(pagamentosNaoBancariosConversa.slice(0, 80), null, 2)}
` : ''}

${conciliacaoParcelasVsPagamentos ? `
CONCILIAÇÃO TEMPORAL PARCELAS PREVISTAS × PAGAMENTOS MAIS PRÓXIMOS (IMPACTO NO CÁLCULO DA DÍVIDA COM JUROS SIMPLES 5% A.M. = 0,1667%/DIA):
${JSON.stringify(conciliacaoParcelasVsPagamentos, null, 2)}
` : ''}

${separacaoEmprestimosVsCartoes ? `
SEPARAÇÃO PERICIAL AUDITADA DOS PAGAMENTOS À CREDORA (EMPRÉSTIMOS vs. CARTÕES DE CRÉDITO DELA vs. OUTROS — FECHADA NO CENTAVO):
${JSON.stringify(separacaoEmprestimosVsCartoes, null, 2)}
REGRA OBRIGATÓRIA: Apresente expressamente esta separação entre o que foi pago de EMPRÉSTIMOS e o que foi pago das faturas dos CARTÕES DE CRÉDITO da credora no seu diagnóstico pericial, sem misturar faturas de cartão de crédito com saldo principal de empréstimos!
` : ''}

${confrontoNegociadoVsCobrado ? `
CONFRONTO AUDITADO DE EMPRÉSTIMOS NEGOCIADOS NA ORIGEM vs. LANÇADOS NAS TABELAS MENSAIS DE COBRANÇA:
${JSON.stringify(confrontoNegociadoVsCobrado, null, 2)}
REGRA OBRIGATÓRIA: Destaque individualmente CADA empréstimo em que a credora negociou X parcelas na origem (em palavras/texto/áudio) mas lançou X+1, X+2 ou X+3 parcelas nas tabelas de cobrança (ou repetiu o mesmo contador k/N em meses seguidos ou inflou o valor da parcela), informando a TAXA REAL MENSAL INDIVIDUAL (TIR % a.m.) efetivamente cobrada pela Estela naquele contrato específico, os meses/anos excedentes e o valor atualizado na mesma taxa real da Estela (com referência comparativa a 5% a.m., sem restituição em dobro)!
` : ''}

${emprestimosDetectadosNosTextos && emprestimosDetectadosNosTextos.length > 0 ? `
CONTRATOS E MÚTUOS EXTRAÍDOS DIRETAMENTE DOS DIÁLOGOS DE TEXTO E ÁUDIOS DO WHATSAPP (2020 A 09/12/2026):
${JSON.stringify(emprestimosDetectadosNosTextos, null, 2)}
` : ''}

${pagamentosDetectadosNosTextos && pagamentosDetectadosNosTextos.length > 0 ? `
PAGAMENTOS E QUITAÇÕES DECLARADOS EM TEXTO:
${JSON.stringify(pagamentosDetectadosNosTextos, null, 2)}
` : ''}

${renegociacoesDetectadasNosTextos && renegociacoesDetectadasNosTextos.length > 0 ? `
RENEGOCIAÇÕES E ROLAGENS DETECTADAS EM TEXTO:
${JSON.stringify(renegociacoesDetectadasNosTextos, null, 2)}
` : ''}

INSTRUÇÕES RIGOROSAS DE CÁLCULO E AUDITORIA FORENSE:
1. Reconstitua cronologicamente a evolução da dívida:
   - Empréstimos pactuados originalmente (data, valor e quantidade REAL de parcelas acordadas no WhatsApp).
   - Pagamentos efetuados e comprovados.
   - Aplicação estrita da amortização progressiva: cada pagamento abate primeiro os juros e o excedente AMORTIZA IMEDIATAMENTE O CAPITAL PRINCIPAL.
2. Identifique e detalhe TODOS OS "GATOS FINANCEIROS" cometidos por Estela 22:
   - Casos onde ela alterou o número de parcelas (ex: de 9x para 12x de 1.700 no Sofisa/consignado, ou qualquer outro empréstimo).
   - Casos onde empréstimos foram quitados ou amortizados e ela continuou cobrando ou esticou parcelas na planilha.
   - Lançamentos duplicados ou valores fictícios incluídos no "Capital de terceiros" ou cartões.
3. Confronto Probatório (100% Conversas, Áudios e Comprovantes — ZERO Planilha da Credora):
   - Confronte o valor originalmente pactuado nas conversas/áudios vs. o que foi cobrado mês a mês no WhatsApp até 09/12/2026, detalhando todas as diferenças indevidas.
4. Auditoria Detalhada de Renegociações, Amortizações e Lançamentos de Parcelas (2020–2026):
   - Identifique com riqueza de detalhes todas as negociações e renegociações de parcelas (inclusive 2026: refinanciamento BB 03/03/2026 e Empréstimo Compulsório Março 03/04/2026).
   - QUANTIDADE DE PARCELAS ACORDADAS originalmente para cada empréstimo e valor de cada parcela.
   - QUANTIDADE DE PARCELAS REALMENTE PAGAS do mesmo empréstimo com as DATAS ESPECÍFICAS de cada lançamento.
   - Casos onde a credora forçou rolagens unilaterais somando atrasados e juros ao capital (bola de neve).
5. Veredito final, Taxa Real Individual Cobrada por Estela e Comparativo 5% ao Mês:
   - Na amortização progressiva geral usa-se a taxa linear simples de 5% a.m. (0,1667%/dia, sem juros sobre juros).
   - Nas parcelas cobradas a mais / esticadas / infladas, o sistema aplica INDIVIDUALMENTE a taxa real mensal (TIR % a.m.) cobrada pela própria Estela em cada contrato específico (ex.: 9,92% a.m., 11,03% a.m., 12,41% a.m., 9,44% a.m., 9,61% a.m., 9,96% a.m.), com referência comparativa a 5% a.m.
   - ATENÇÃO: NÃO calcular e NÃO incluir restituição em dobro nos cálculos nem no veredito pericial.
   - Total real emprestado vs. Total comprovadamente pago (2020 até 11/12/2026).
   - Saldo final recalculado sem os gatos financeiros.
   - Demonstração se a devedora já quitou e tem direito à restituição de valores pagos a mais.
6. Avaliação Exaustiva dos Contratos e Mútuos Extraídos dos Textos e Áudios (2020 até 09/12/2026):
   - Avalie detalhadamente toda a linha do tempo desde a 1ª mensagem em 20/05/2020 até 09/12/2026, incluindo TODOS os contratos, pagamentos e confissões de 2026 (ex.: Vagner 20k, NuPJ 3.2k, Banco Pan 4k, pagamentos de abril/2026 R$ 23.000, confissão em áudio de 25/04/2026 e 19/09/2026, recobrança NuPJ em out–nov/2026).
   - Incorpore ao diagnóstico pericial todos os lançamentos e declarações que constam nas mensagens e áudios, fundamentando cada ponto com datas e valores.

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
  "total_anatocismo_expurgado": 0.00,
  "anatocismo_liquido_expurgado": 0.00,
  "taxa_juros_efetiva_mensal": 5.00,
  "diagnostico_pericial": "Parecer forense minucioso (2020 até 09/12/2026) baseado exclusivamente nas conversas, áudios e comprovantes...",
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
      "saldo_devedor_recalculado": 0.00,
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
   - taxa_juros_mes: número float (padrão 5.0 ou a taxa pactuada citada nas mensagens/áudios)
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
      "taxa_juros_mes": 5.0,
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
