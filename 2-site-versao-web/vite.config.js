import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WORKSPACE_ROOT = path.resolve(__dirname, '..');

function resolveLocalForensicSources() {
  // 1. Pasta da conversa do WhatsApp (prioriza "Conversa do WhatsApp com Estela 22")
  let chatFolderPath = path.join(WORKSPACE_ROOT, 'Conversa do WhatsApp com Estela 22');
  if (!fs.existsSync(chatFolderPath)) {
    const dirs = fs.readdirSync(WORKSPACE_ROOT, { withFileTypes: true })
      .filter(d => d.isDirectory() && /conversa.*whatsapp|estela/i.test(d.name));
    if (dirs.length > 0) chatFolderPath = path.join(WORKSPACE_ROOT, dirs[0].name);
  }

  let chatTxtPath = null;
  let chatTxtName = null;
  let audioFilesCount = 0;
  let imageFilesCount = 0;
  if (fs.existsSync(chatFolderPath) && fs.statSync(chatFolderPath).isDirectory()) {
    const entries = fs.readdirSync(chatFolderPath);
    const txt = entries.find(f => f.toLowerCase().endsWith('.txt'));
    if (txt) {
      chatTxtPath = path.join(chatFolderPath, txt);
      chatTxtName = txt;
    }
    audioFilesCount = entries.filter(f => /\.(opus|ogg|mp3|m4a|wav)$/i.test(f)).length;
    imageFilesCount = entries.filter(f => /\.(jpg|jpeg|png|webp|pdf)$/i.test(f)).length;
  }

  // 2. transcricoes_groq.json
  const groqPath = path.join(WORKSPACE_ROOT, 'transcricoes_groq.json');
  const groqExists = fs.existsSync(groqPath);

  // 3. comprovantes_analisados.json
  const receiptsPath = path.join(WORKSPACE_ROOT, 'comprovantes_analisados.json');
  const receiptsExists = fs.existsSync(receiptsPath);

  return {
    baseDir: WORKSPACE_ROOT,
    chat: {
      found: Boolean(chatTxtPath),
      folderName: path.basename(chatFolderPath),
      folderPath: chatFolderPath,
      txtFileName: chatTxtName,
      txtPath: chatTxtPath,
      audioFilesCount,
      imageFilesCount
    },
    groq: {
      found: groqExists,
      fileName: 'transcricoes_groq.json',
      filePath: groqPath,
      sizeBytes: groqExists ? fs.statSync(groqPath).size : 0
    },
    receipts: {
      found: receiptsExists,
      fileName: 'comprovantes_analisados.json',
      filePath: receiptsPath,
      sizeBytes: receiptsExists ? fs.statSync(receiptsPath).size : 0
    }
  };
}

function attachLocalForensicMiddleware(middlewares) {
  middlewares.use((req, res, next) => {
    const url = (req.url || '').split('?')[0];
    if (!url.startsWith('/api/local-forensic/')) return next();

    // Permite que inclusive a aba aberta na Vercel/nuvem leia automaticamente a pasta local quando o Vite estiver ativo no PC
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    try {
      const info = resolveLocalForensicSources();

      if (url === '/api/local-forensic/status') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({
          available: true,
          baseDir: info.baseDir,
          chat: {
            found: info.chat.found,
            folderName: info.chat.folderName,
            txtFileName: info.chat.txtFileName,
            audioFilesCount: info.chat.audioFilesCount,
            imageFilesCount: info.chat.imageFilesCount
          },
          groq: {
            found: info.groq.found,
            fileName: info.groq.fileName,
            sizeBytes: info.groq.sizeBytes
          },
          receipts: {
            found: info.receipts.found,
            fileName: info.receipts.fileName,
            sizeBytes: info.receipts.sizeBytes
          }
        }));
        return;
      }

      if (url === '/api/local-forensic/chat') {
        if (!info.chat.found || !info.chat.txtPath) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'Conversa do WhatsApp não encontrada na pasta local.' }));
          return;
        }
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        fs.createReadStream(info.chat.txtPath).pipe(res);
        return;
      }

      if (url === '/api/local-forensic/groq') {
        if (!info.groq.found) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'transcricoes_groq.json não encontrado.' }));
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        fs.createReadStream(info.groq.filePath).pipe(res);
        return;
      }

      if (url === '/api/local-forensic/receipts') {
        if (!info.receipts.found) {
          res.statusCode = 404;
          res.end(JSON.stringify({ error: 'comprovantes_analisados.json não encontrado.' }));
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        fs.createReadStream(info.receipts.filePath).pipe(res);
        return;
      }

      next();
    } catch (err) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: err.message }));
    }
  });
}

function localForensicAutoDiscoveryPlugin() {
  return {
    name: 'local-forensic-auto-discovery',
    configureServer(server) {
      attachLocalForensicMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachLocalForensicMiddleware(server.middlewares);
    }
  };
}

export default defineConfig({
  plugins: [
    react(),
    localForensicAutoDiscoveryPlugin()
  ],
  // Ao publicar na HostGator, se o site ficar em uma subpasta (ex: seudominio.com/app),
  // troque a linha abaixo para base: '/app/'
  base: '/',
  build: {
    outDir: 'dist',
  },
});
