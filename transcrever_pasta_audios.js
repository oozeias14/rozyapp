// ==============================================================================
// SISTEMA DE TRANSCRIÇÃO DE ÁUDIOS EM SEGUNDO PLANO (GROQ WHISPER NATIVO)
// COM MAPEAMENTO CRONOLÓGICO DE DATAS, HORÁRIOS E REMETENTES DO WHATSAPP
// ==============================================================================
// Executa fora do navegador, no terminal do Windows, sem travar nem consumir RAM do navegador.
// Vincula cada áudio ao seu momento exato na conversa (2020 a 2026) para perícia financeira.
// Salva progressivamente em "transcricoes_groq.json" a cada áudio transcrito.
// Se a cota de 2 horas por hora da Groq acabar, aguarda a virada da hora e continua sozinho.
// ==============================================================================

const fs = require('fs');
const path = require('path');
const readline = require('readline');

// ── 1. LOCALIZAÇÃO DA PASTA DA CONVERSA ──
const defaultDirs = [
  'C:\\Users\\oozeias\\Downloads\\Conversa do WhatsApp com Estela 22',
  path.resolve('Conversa do WhatsApp com Estela 22'),
  path.resolve('../Conversa do WhatsApp com Estela 22'),
  path.resolve('.')
];

let targetDir = process.argv[3] || defaultDirs.find(d => fs.existsSync(d) && fs.readdirSync(d).some(f => f.endsWith('.opus') || f.endsWith('.txt')));

if (!targetDir || !fs.existsSync(targetDir)) {
  console.error('\n❌ Pasta de áudios não encontrada.');
  console.error('Use: node transcrever_pasta_audios.js [SUA_CHAVE_GROQ] "C:\\caminho\\para\\pasta"\n');
  process.exit(1);
}

console.log('==============================================================================');
console.log('🎙️  ÓRBITA FORENSE — TRANSCRIÇÃO NATIVA EM SEGUNDO PLANO (GROQ WHISPER)');
console.log('==============================================================================');
console.log(`📁 Pasta Alvo: "${targetDir}"`);

// ── 2. OBTENÇÃO DA CHAVE GROQ API (COM SUPORTE A MÚLTIPLAS CHAVES / ROTAÇÃO) ──
function extractKeysFromString(str) {
  if (!str) return [];
  return str
    .split(/[,;\s]+/)
    .map(k => k.trim())
    .filter(k => k.startsWith('gsk_'));
}

async function getGroqKeys() {
  if (process.argv[2]) {
    const keys = extractKeysFromString(process.argv[2]);
    if (keys.length > 0) return keys;
  }
  if (process.env.GROQ_API_KEY) {
    const keys = extractKeysFromString(process.env.GROQ_API_KEY);
    if (keys.length > 0) return keys;
  }

  // Tenta ler de arquivos .env
  const envFiles = [
    path.resolve('.env'),
    path.resolve('.env.local'),
    path.resolve('2-site-versao-web/.env'),
    path.resolve('2-site-versao-web/.env.local')
  ];

  for (const envPath of envFiles) {
    if (fs.existsSync(envPath)) {
      try {
        const content = fs.readFileSync(envPath, 'utf8');
        const match = content.match(/GROQ_API_KEY=([^\r\n]+)/);
        if (match) {
          const keys = extractKeysFromString(match[1]);
          if (keys.length > 0) return keys;
        }
      } catch (e) {}
    }
  }

  // Se não encontrou, solicita interativamente no terminal
  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });

    console.log('\n🔑 Nenhuma chave Groq API detectada automaticamente.');
    console.log('   Obtenha gratuitamente sua chave em: https://console.groq.com/keys');
    console.log('   💡 Dica: Você pode colar várias chaves separadas por vírgula para rotação sem esperas!');
    rl.question('\n👉 Cole sua chave Groq API (gsk_...): ', (answer) => {
      rl.close();
      const keys = extractKeysFromString(answer);
      if (keys.length === 0) {
        console.error('❌ Chave não informada ou inválida. Encerrando.');
        process.exit(1);
      }
      resolve(keys);
    });
  });
}

// ── 3. MAPEAMENTO CRONOLÓGICO DO HISTÓRICO (.TXT) ──
function parseChatMetadata(dir) {
  const allFiles = fs.readdirSync(dir);
  const txtFile = allFiles.find(f => f.toLowerCase().endsWith('.txt') && (f.toLowerCase().includes('conversa') || f.toLowerCase().includes('chat') || f.toLowerCase().includes('estela'))) || allFiles.find(f => f.toLowerCase().endsWith('.txt'));

  const metaMap = new Map();

  if (!txtFile) {
    console.log('⚠️ Arquivo .txt da conversa não encontrado na pasta. Metadados serão inferidos dos nomes dos arquivos.');
    return metaMap;
  }

  const fullTxtPath = path.join(dir, txtFile);
  console.log(`📄 Lendo histórico cronológico de "${txtFile}"...`);
  const content = fs.readFileSync(fullTxtPath, 'utf8').replace(/^\uFEFF/, '');
  const lines = content.split(/\r?\n/);

  const regexAndroid = /^(\d{1,2}[\/\.\-]\d{1,2}[\/\.\-]\d{2,4})(?:[,\s]+)?(?:às\s+)?(\d{1,2}:\d{2}(?::\d{2})?)\s*(?:[APap][Mm])?\s*-\s*([^:]+):\s*(.*)$/;
  const regexIOS = /^\[(\d{1,2}[\/\.\-]\d{1,2}[\/\.\-]\d{2,4})[,\s]+(\d{1,2}:\d{2}(?::\d{2})?)(?:\s*([APap][Mm]))?\]\s*([^:]+):\s*(.*)$/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/[\u200e\u200f\u202a-\u202e\u00a0\u202f]/g, ' ').trim();
    const mA = line.match(regexAndroid);
    const mI = line.match(regexIOS);
    if (mA || mI) {
      const rawDate = mA ? mA[1] : mI[1];
      const rawTime = mA ? mA[2] : mI[2];
      const sender = (mA ? mA[3] : mI[4]).trim();
      const text = (mA ? mA[4] : mI[5]).trim();

      const mPtt = text.match(/(PTT-\d+[^.\s]*\.(?:opus|ogg|mp3)|AUD-\d+[^.\s]*\.(?:opus|ogg|mp3|m4a)|\d+-(?:AUDIO)[^.\s]*\.(?:opus))/i);
      if (mPtt) {
        const audioName = mPtt[1].trim();
        const parts = rawDate.split(/[\/\.\-]/);
        const d = parts[0].padStart(2, '0');
        const m = parts[1].padStart(2, '0');
        let y = parts[2] || '';
        if (y.length === 2) y = '20' + y;
        const isoDate = `${y}-${m}-${d}`;
        const timePart = rawTime.slice(0, 5);

        const isMe = /^(você|you|rozy)/i.test(sender) || !/estela/i.test(sender);

        const ts = new Date(`${isoDate}T${timePart}:00`).getTime() || 0;

        const info = {
          filename: audioName,
          date: isoDate,
          dateBr: `${d}/${m}/${y}`,
          time: timePart,
          timestamp: ts > 0 ? Math.floor(ts / 1000) : 0,
          sender: sender,
          isFromMe: isMe,
          lineIndex: i + 1
        };

        metaMap.set(audioName, info);
        metaMap.set(audioName.toLowerCase(), info);
      }
    }
  }

  console.log(`✅ ${metaMap.size / 2} áudios mapeados com data, hora e remetente diretamente do arquivo de texto!`);
  return metaMap;
}

// ── 4. DETECÇÃO E ORDENAÇÃO CRONOLÓGICA DE ÁUDIOS ──
function buildChronologicalAudioList(dir, metaMap) {
  const allFiles = fs.readdirSync(dir);
  const audioFiles = allFiles.filter(f => /\.(opus|ogg|mp3|m4a|wav|aac)$/i.test(f));

  const list = [];

  for (const filename of audioFiles) {
    const fullPath = path.join(dir, filename);
    let meta = metaMap.get(filename) || metaMap.get(filename.toLowerCase());

    if (!meta) {
      // Infere data pelo nome do arquivo (ex: PTT-20220315-WA0012.opus)
      const dateMatch = filename.match(/(?:PTT|AUD)-(\d{4})(\d{2})(\d{2})-/i);
      let isoDate = '2020-01-01';
      let dateBr = '01/01/2020';
      if (dateMatch) {
        isoDate = `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
        dateBr = `${dateMatch[3]}/${dateMatch[2]}/${dateMatch[1]}`;
      } else {
        try {
          const stat = fs.statSync(fullPath);
          isoDate = stat.mtime.toISOString().slice(0, 10);
          dateBr = isoDate.split('-').reverse().join('/');
        } catch (e) {}
      }

      meta = {
        filename,
        date: isoDate,
        dateBr,
        time: '12:00',
        timestamp: new Date(`${isoDate}T12:00:00`).getTime() / 1000,
        sender: 'Áudio WhatsApp',
        isFromMe: false,
        lineIndex: 999999
      };
    }

    list.push({
      ...meta,
      filename,
      fullPath
    });
  }

  // Ordenação cronológica estrita: do áudio mais antigo (2020) para o mais recente (2026)
  list.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.time !== b.time) return a.time.localeCompare(b.time);
    return (a.lineIndex || 0) - (b.lineIndex || 0);
  });

  return list;
}

// ── 5. TRANSCRIÇÃO VIA GROQ WHISPER ──
async function transcribeAudio(groqKey, filePath, filename) {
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
      'Authorization': `Bearer ${groqKey}`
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

// Extrator de dados financeiros da fala transcrita
function extractFinancialInsights(text) {
  const valRegex = /(?:R\$\s*|valor(?:\s*de)?\s*|pagar\s*|deve\s*|pix\s*(?:de)?\s*)(\d{1,3}(?:\.\d{3})*(?:,\d{2})?|\d+(?:[.,]\d{2})?)/gi;
  const valores = [];
  let match;
  while ((match = valRegex.exec(text)) !== null) {
    const num = parseFloat(match[1].replace(/\./g, '').replace(',', '.'));
    if (!isNaN(num) && num > 0 && !valores.includes(num)) valores.push(num);
  }

  const taxaMatch = text.match(/(\d+(?:[.,]\d+)?\s*%\s*(?:ao\s*m[êe]s|a\.m\.|de\s*juros)?)/i);
  const isAmort = /(amortiz|abater|abatimento|descontar|quitar\s*principal|abate\s*da\s*d[íi]vida)/i.test(text);

  return {
    transcricao: text,
    valores_mencionados: valores,
    taxa_juros_mencionada: taxaMatch ? taxaMatch[1] : '',
    amortizacao_mencionada: isAmort,
    resumo_financeiro: text.length > 120 ? `${text.slice(0, 117)}...` : text,
    engine: 'groq-whisper'
  };
}

// ── 6. EXECUÇÃO PRINCIPAL ──
async function main() {
  const groqKeys = await getGroqKeys();
  let keyIndex = 0;

  console.log(`🔑 Chaves Groq ativas: ${groqKeys.length} chave(s) configurada(s).`);
  if (groqKeys.length > 1) {
    console.log(`⚡ Modo 15 Áudios por Chave: Cada chave processa 15 áudios consecutivos e depois passa para a outra chave descansar!`);
  }

  // Intervalo inteligente entre requisições:
  // Com 3.1s de intervalo (+ ~0.8s da rede = ~3.9s por áudio), um lote de 15 áudios leva ~58 segundos (~15.4 req/min).
  // Isso NUNCA ultrapassa o limite de 20 RPM da Groq.
  // Ao término dos 15 áudios, a outra chave assume por mais ~58s, permitindo que a primeira descanse completamente!
  const baseDelayMs = 3100;
  console.log(`⏱️ Intervalo entre áudios: ${(baseDelayMs / 1000).toFixed(1)}s (15 áudios por chave com descanso alternado contínuo)`);

  const metaMap = parseChatMetadata(targetDir);
  const audioList = buildChronologicalAudioList(targetDir, metaMap);

  console.log(`🎙️ Total de áudios localizados: ${audioList.length}`);
  if (audioList.length > 0) {
    console.log(`📅 Período identificado: de ${audioList[0].dateBr} até ${audioList[audioList.length - 1].dateBr}`);
  }

  // Arquivos de saída
  const outputFiles = [
    path.join(targetDir, 'transcricoes_groq.json'),
    path.resolve('transcricoes_groq.json')
  ];

  let cacheMap = {};
  if (fs.existsSync(outputFiles[0])) {
    try {
      cacheMap = JSON.parse(fs.readFileSync(outputFiles[0], 'utf8'));
      console.log(`💾 Cache existente carregado: ${Object.keys(cacheMap).length} áudios já haviam sido transcritos.`);
    } catch (e) {
      cacheMap = {};
    }
  }

  const pendingList = audioList.filter(item => !cacheMap[item.filename] && !cacheMap[item.filename.toLowerCase()]);
  console.log(`⏳ Áudios pendentes de transcrição: ${pendingList.length}`);

  if (pendingList.length === 0) {
    console.log('\n🎉 Todos os áudios já estão 100% transcritos em "transcricoes_groq.json"!');
    console.log('Agora abra o aplicativo web, clique em "Importar Transcrições Prontas" e inicie a perícia.\n');
    return;
  }

  console.log('\n🚀 INICIANDO TRANSCRIÇÃO EM SEGUNDO PLANO...');
  console.log('   Pressione Ctrl+C a qualquer momento para pausar. O progresso é salvo instantaneamente!\n');

  let processedCount = audioList.length - pendingList.length;
  const keyCooldownUntil = new Array(groqKeys.length).fill(0);
  const BATCH_SIZE = 15;
  let currentKeyIdx = 0;
  let audiosOnCurrentKey = 0;

  for (let i = 0; i < pendingList.length; i++) {
    const item = pendingList[i];
    processedCount++;

    const progressPct = ((processedCount / audioList.length) * 100).toFixed(1);
    let success = false;

    // Se completou o lote de 15 áudios na chave atual, passa a vez para a próxima chave
    if (groqKeys.length > 1 && audiosOnCurrentKey >= BATCH_SIZE) {
      const prevKeyIdx = currentKeyIdx;
      currentKeyIdx = (currentKeyIdx + 1) % groqKeys.length;
      audiosOnCurrentKey = 0;
      console.log(`\n🔄 [Lote de ${BATCH_SIZE} Áudios Concluído] Alternando da Chave #${prevKeyIdx + 1} para a Chave #${currentKeyIdx + 1}...\n`);
    }

    while (!success) {
      const now = Date.now();

      // Se a chave atual estiver em cooldown, busca a outra chave disponível
      if (now < keyCooldownUntil[currentKeyIdx]) {
        let altIdx = -1;
        for (let k = 0; k < groqKeys.length; k++) {
          if (now >= keyCooldownUntil[k]) {
            altIdx = k;
            break;
          }
        }

        if (altIdx !== -1) {
          console.log(`\n🔀 [Chave #${currentKeyIdx + 1} em pausa] Alternando para a Chave #${altIdx + 1}...\n`);
          currentKeyIdx = altIdx;
          audiosOnCurrentKey = 0;
        } else {
          // Todas as chaves em cooldown, aguarda a mais próxima liberar
          const earliestTime = Math.min(...keyCooldownUntil);
          const waitMs = Math.max(1000, earliestTime - Date.now());
          const waitSec = Math.ceil(waitMs / 1000);

          console.log(`\n⏳ [Todas as Chaves em Limite] Aguardando ${waitSec}s para liberar requisições...`);
          for (let w = waitSec; w > 0; w--) {
            const min = Math.floor(w / 60);
            const sec = w % 60;
            process.stdout.write(`\r   Liberando em ${min}m ${sec < 10 ? '0' : ''}${sec}s... O sistema continuará automaticamente!   `);
            await new Promise(r => setTimeout(r, 1000));
          }
          console.log('\n🔄 Janela liberada! Retomando transcrição...\n');
          continue;
        }
      }

      const currentKey = groqKeys[currentKeyIdx];

      try {
        const text = await transcribeAudio(currentKey, item.fullPath, item.filename);
        audiosOnCurrentKey++;
        const insights = extractFinancialInsights(text);

        const record = {
          filename: item.filename,
          date: item.date,
          dateBr: item.dateBr,
          time: item.time,
          timestamp: item.timestamp,
          sender: item.sender,
          isFromMe: item.isFromMe,
          lineIndex: item.lineIndex,
          ...insights,
          updatedAt: new Date().toISOString()
        };

        // Salva por nome exato e minúsculo para busca infalível
        cacheMap[item.filename] = record;
        cacheMap[item.filename.toLowerCase()] = record;

        // Grava no disco
        const jsonStr = JSON.stringify(cacheMap, null, 2);
        for (const outPath of outputFiles) {
          try {
            fs.writeFileSync(outPath, jsonStr, 'utf8');
          } catch (e) {}
        }

        const preview = (insights.transcricao || '').trim().replace(/[\r\n]+/g, ' ');
        const previewCut = preview.length > 70 ? `${preview.slice(0, 67)}...` : preview;

        console.log(`[Chave #${currentKeyIdx + 1} - ${audiosOnCurrentKey}/${BATCH_SIZE}] [${processedCount}/${audioList.length}] (${progressPct}%) 📅 ${item.dateBr} ${item.time} [${item.sender}]`);
        console.log(`   ↳ "${previewCut || '[Áudio sem fala identificável]'}"`);

        success = true;
        // Intervalo cadenciado entre áudios
        await new Promise(r => setTimeout(r, baseDelayMs));

      } catch (err) {
        const isRateLimit = err.status === 429 || /rate[_\s]limit|audio\s*seconds|try\s*again/i.test(err.message);

        if (isRateLimit) {
          let waitSec = err.retryAfter || 45;
          const mMatch = err.message.match(/(\d+)\s*m(?:in)?/i);
          const sMatch = err.message.match(/(\d+(?:\.\d+)?)\s*s/i);
          const hMatch = err.message.match(/(\d+)\s*h(?:our)?/i);

          if (hMatch) {
            waitSec = parseInt(hMatch[1], 10) * 3600 + (mMatch ? parseInt(mMatch[1], 10) * 60 : 0);
          } else if (mMatch) {
            waitSec = parseInt(mMatch[1], 10) * 60 + (sMatch ? Math.ceil(parseFloat(sMatch[1])) : 0) + 2;
          } else if (sMatch) {
            waitSec = Math.ceil(parseFloat(sMatch[1])) + 2;
          }

          const isDailyLimit = /requests\s*per\s*day|RPD/i.test(err.message);
          const isHourlyLimit = /seconds\s*of\s*audio\s*per\s*hour|ASPH/i.test(err.message);

          // Marca esta chave específica em cooldown temporário
          keyCooldownUntil[currentKeyIdx] = Date.now() + (waitSec * 1000);

          const reasonMsg = isDailyLimit
            ? 'esgotou a cota diária de 2.000 requisições da conta'
            : isHourlyLimit
              ? `esgotou o limite de 2h de áudio/hora (reseta em ${Math.ceil(waitSec / 60)} min)`
              : `atingiu limite momentâneo de velocidade (pausa de ${waitSec}s)`;

          // Se temos mais de 1 chave, passa a vez imediatamente para a outra chave
          if (groqKeys.length > 1) {
            const failedIdx = currentKeyIdx;
            currentKeyIdx = (currentKeyIdx + 1) % groqKeys.length;
            audiosOnCurrentKey = 0;
            console.log(`\n⚠️ [Chave #${failedIdx + 1} ${reasonMsg}] Alternando imediatamente para a Chave #${currentKeyIdx + 1}...\n`);
            await new Promise(r => setTimeout(r, 600));
            continue;
          }

          // Se só há 1 chave, aguarda
          console.log(`\n⏳ [Chave #1 ${reasonMsg}] Aguardando ${waitSec}s para liberar...`);
          for (let w = waitSec; w > 0; w--) {
            const min = Math.floor(w / 60);
            const sec = w % 60;
            process.stdout.write(`\r   Liberando em ${min}m ${sec < 10 ? '0' : ''}${sec}s... O sistema continuará automaticamente!   `);
            await new Promise(r => setTimeout(r, 1000));
          }
          console.log('\n🔄 Janela liberada! Retomando transcrição do áudio...\n');

        } else {
          console.warn(`\n⚠️ Erro transitório em ${item.filename}: ${err.message}. Retentando em 5 segundos...`);
          await new Promise(r => setTimeout(r, 5000));
        }
      }
    }
  }

  console.log('\n==============================================================================');
  console.log('🎉 PARABÉNS! TODOS OS ÁUDIOS FORAM 100% TRANSCRITOS COM SUCESSO!');
  console.log('==============================================================================');
  console.log(`📁 Arquivo gerado: "${outputFiles[0]}"`);
  console.log('Todas as datas, horários e remetentes estão preservados.');
  console.log('Agora abra o aplicativo web e clique em "Importar Transcrições Prontas" para rodar a perícia!\n');
}

main().catch(err => {
  console.error('\n❌ Erro fatal:', err);
  process.exit(1);
});
