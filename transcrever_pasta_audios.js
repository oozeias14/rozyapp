// ==============================================================================
// SCRIPT DE TRANSCRIÇÃO EM SEGUNDO PLANO DOS ÁUDIOS COM GROQ WHISPER
// ==============================================================================
// Roda diretamente no terminal do computador, sem sobrecarregar a memória do navegador.
// Salva cada áudio transcrito em "transcricoes_groq.json" imediatamente.
// Se parar ou fechar, retoma exatamente de onde parou sem perder nada!
// ==============================================================================

const fs = require('fs');
const path = require('path');

// 1. Identificar a pasta da conversa
const possibleDirs = [
  path.resolve('Conversa do WhatsApp com Estela 22'),
  path.resolve('../Conversa do WhatsApp com Estela 22'),
  path.resolve('.')
];

let targetDir = possibleDirs.find(d => fs.existsSync(d) && fs.readdirSync(d).some(f => f.endsWith('.opus') || f.endsWith('.txt')));

if (!targetDir) {
  console.error('❌ Não foi encontrada a pasta "Conversa do WhatsApp com Estela 22".');
  process.exit(1);
}

console.log(`📁 Pasta localizada: "${targetDir}"`);

// 2. Chave Groq API (obtém de variável de ambiente, argumento ou solicita)
let GROQ_KEY = process.env.GROQ_API_KEY || process.argv[2] || '';

if (!GROQ_KEY) {
  // Tenta ler do .env.local se existir
  try {
    const envPath = path.resolve('2-site-versao-web/.env.local');
    if (fs.existsSync(envPath)) {
      const envContent = fs.readFileSync(envPath, 'utf8');
      const m = envContent.match(/GROQ_API_KEY=([^\r\n]+)/);
      if (m) GROQ_KEY = m[1].trim();
    }
  } catch (e) {}
}

if (!GROQ_KEY) {
  console.log('\n🔑 Para transcrever, forneça sua chave da Groq API (gsk_...).');
  console.log('Exemplo de uso: node transcrever_pasta_audios.js gsk_suaChaveAqui');
  console.log('Obtenha sua chave gratuita em: https://console.groq.com/keys\n');
  process.exit(1);
}

// 3. Arquivo de cache JSON
const cacheFile = path.join(targetDir, 'transcricoes_groq.json');
let cacheMap = {};

if (fs.existsSync(cacheFile)) {
  try {
    cacheMap = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
    console.log(`💾 Cache existente carregado: ${Object.keys(cacheMap).length} áudios já foram transcritos anteriormente.`);
  } catch (e) {
    console.warn('Aviso: Criando novo arquivo de cache.');
    cacheMap = {};
  }
}

// 4. Listar arquivos de áudio
const allFiles = fs.readdirSync(targetDir);
const audioFiles = allFiles.filter(f => /\.(opus|ogg|mp3|m4a|wav|aac)$/i.test(f));

console.log(`🎙️ Total de áudios encontrados na pasta: ${audioFiles.length}`);

const pendingFiles = audioFiles.filter(f => !cacheMap[f] && !cacheMap[f.toLowerCase()]);
console.log(`⏳ Áudios pendentes de transcrição: ${pendingFiles.length}`);

if (pendingFiles.length === 0) {
  console.log('\n✅ Todos os áudios já foram transcritos e estão salvos em "transcricoes_groq.json"!');
  console.log('Você pode iniciar a perícia no navegador e tudo será carregado instantaneamente.\n');
  process.exit(0);
}

// 5. Função para enviar áudio à Groq Whisper API
async function transcribeWithGroq(filePath, filename) {
  const buffer = fs.readFileSync(filePath);
  let mime = 'audio/ogg';
  const lower = filename.toLowerCase();
  if (lower.endsWith('.mp3')) mime = 'audio/mp3';
  else if (lower.endsWith('.m4a')) mime = 'audio/m4a';
  else if (lower.endsWith('.wav')) mime = 'audio/wav';

  const blob = new Blob([buffer], { type: mime });
  const formData = new FormData();
  formData.append('file', blob, filename);
  formData.append('model', 'whisper-large-v3-turbo');
  formData.append('response_format', 'json');
  formData.append('language', 'pt');
  formData.append('temperature', '0.0');

  const resp = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${GROQ_KEY}`
    },
    body: formData
  });

  if (!resp.ok) {
    const errJson = await resp.json().catch(() => ({}));
    const retryHeader = resp.headers.get('retry-after');
    const msg = errJson?.error?.message || `HTTP ${resp.status}`;
    const err = new Error(msg);
    err.status = resp.status;
    err.retryAfter = retryHeader ? Number(retryHeader) : null;
    throw err;
  }

  const data = await resp.json();
  return data?.text || '';
}

// Extrator simples de valores e juros para o laudo
function extractInsights(text) {
  const valRegex = /(?:R\$\s*|valor(?:\s*de)?\s*|pagar\s*|deve\s*|pix\s*(?:de)?\s*)(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:[.,]\d{2})?)/gi;
  const valores = [];
  let match;
  while ((match = valRegex.exec(text)) !== null) {
    const num = parseFloat(match[1].replace(/\./g, '').replace(',', '.'));
    if (!isNaN(num) && num > 0 && !valores.includes(num)) valores.push(num);
  }
  const taxaMatch = text.match(/(\d+(?:[.,]\d+)?\s*%\s*(?:ao\s*m[êe]s|a\.m\.|de\s*juros)?)/i);
  const isAmort = /(amortiz|abater|abatimento|descontar|quitar\s*principal)/i.test(text);

  return {
    transcricao: text,
    valores_mencionados: valores,
    taxa_juros_mencionada: taxaMatch ? taxaMatch[1] : '',
    amortizacao_mencionada: isAmort,
    resumo_financeiro: text.length > 100 ? `${text.slice(0, 97)}...` : text,
    engine: 'groq-whisper-cli'
  };
}

// 6. Loop de transcrição seguro e resiliente
async function runBatch() {
  console.log('\n🚀 Iniciando transcrição sequencial com Groq Whisper...\n');
  let doneCount = audioFiles.length - pendingFiles.length;

  for (let i = 0; i < pendingFiles.length; i++) {
    const file = pendingFiles[i];
    const fullPath = path.join(targetDir, file);
    doneCount++;

    let success = false;
    while (!success) {
      try {
        const text = await transcribeWithGroq(fullPath, file);
        const insights = extractInsights(text);

        // Salva imediatamente no mapa
        cacheMap[file] = insights;
        cacheMap[file.toLowerCase()] = insights;

        // Grava no disco
        fs.writeFileSync(cacheFile, JSON.stringify(cacheMap, null, 2), 'utf8');

        const preview = (insights.transcricao || '').trim().slice(0, 75).replace(/[\r\n]+/g, ' ');
        console.log(`[${doneCount}/${audioFiles.length}] ✓ ${file}: "${preview}..."`);

        success = true;
        // Pausa de 700ms solicitada
        await new Promise(r => setTimeout(r, 700));
      } catch (err) {
        if (err.status === 429 || /rate[_\s]limit|audio\s*seconds|try\s*again/i.test(err.message)) {
          let waitSec = err.retryAfter || 60;
          const mMatch = err.message.match(/(\d+)\s*m(?:in)?/i);
          const sMatch = err.message.match(/(\d+(?:\.\d+)?)\s*s/i);
          if (mMatch) waitSec = parseInt(mMatch[1], 10) * 60 + (sMatch ? Math.ceil(parseFloat(sMatch[1])) : 0) + 5;

          console.log(`\n⏳ [Limite de 2h atingido] Aguardando ${Math.ceil(waitSec / 60)} min para virar a hora da Groq...`);
          for (let w = waitSec; w > 0; w--) {
            process.stdout.write(`\r   Renovando cota em ${Math.floor(w / 60)}m ${w % 60}s...   `);
            await new Promise(r => setTimeout(r, 1000));
          }
          console.log('\n🔄 Cota renovada! Retomando transcrição...\n');
        } else {
          console.warn(`\n⚠️ Erro transitório em ${file}: ${err.message}. Retentando em 5s...`);
          await new Promise(r => setTimeout(r, 5000));
        }
      }
    }
  }

  console.log('\n🎉 PARABÉNS! Todos os 4.560 áudios foram transcritos com sucesso!');
  console.log(`📁 Arquivo salvo em: ${cacheFile}`);
  console.log('Agora abra o aplicativo web e inicie a perícia: tudo carregará instantaneamente!\n');
}

runBatch();
