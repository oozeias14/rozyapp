import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { fileURLToPath } from 'url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function findLocalChromiumExecutable() {
  const candidates = [
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    process.env.CHROME_PATH,
    process.env.EDGE_PATH
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function readRequestBody(req, maxBytes = 40 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Payload HTML muito grande para renderização PDF.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf-8')));
    req.on('error', reject);
  });
}

function renderHtmlToPdfBufferLocal(html) {
  return new Promise((resolve, reject) => {
    const exe = findLocalChromiumExecutable();
    if (!exe) {
      reject(new Error('Navegador Edge/Chrome local não encontrado.'));
      return;
    }
    const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const tmpHtml = path.join(os.tmpdir(), `orbita_pdf_${stamp}.html`);
    const tmpPdf = path.join(os.tmpdir(), `orbita_pdf_${stamp}.pdf`);
    try {
      fs.writeFileSync(tmpHtml, html, 'utf-8');
    } catch (e) {
      reject(e);
      return;
    }
    const fileUrl = 'file:///' + tmpHtml.replace(/\\/g, '/');
    const args = [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      '--disable-extensions',
      '--run-all-compositor-stages-before-draw',
      '--virtual-time-budget=8000',
      '--no-pdf-header-footer',
      `--print-to-pdf=${tmpPdf}`,
      fileUrl
    ];
    execFile(exe, args, { timeout: 60000, windowsHide: true }, (err) => {
      try {
        if (fs.existsSync(tmpPdf) && fs.statSync(tmpPdf).size > 1024) {
          const buf = fs.readFileSync(tmpPdf);
          try { fs.unlinkSync(tmpHtml); } catch {}
          try { fs.unlinkSync(tmpPdf); } catch {}
          resolve(buf);
          return;
        }
      } catch (readErr) {
        try { fs.unlinkSync(tmpHtml); } catch {}
        try { fs.unlinkSync(tmpPdf); } catch {}
        reject(readErr);
        return;
      }
      try { fs.unlinkSync(tmpHtml); } catch {}
      try { fs.unlinkSync(tmpPdf); } catch {}
      reject(err || new Error('Falha ao gerar arquivo PDF pelo navegador local.'));
    });
  });
}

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
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') {
      res.statusCode = 204;
      res.end();
      return;
    }

    if (url === '/api/local-forensic/render-pdf' && req.method === 'POST') {
      readRequestBody(req)
        .then((raw) => {
          const parsed = JSON.parse(raw || '{}');
          if (!parsed.html || typeof parsed.html !== 'string') {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: 'HTML ausente para gerar PDF.' }));
            return null;
          }
          const safeName = String(parsed.filename || 'Laudo_Pericial_Orbita.pdf')
            .replace(/[^a-zA-Z0-9._-]/g, '_');
          return renderHtmlToPdfBufferLocal(parsed.html).then((pdfBuf) => ({ pdfBuf, safeName }));
        })
        .then((result) => {
          if (!result) return;
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', `attachment; filename="${result.safeName}"`);
          res.setHeader('Content-Length', String(result.pdfBuf.length));
          res.end(result.pdfBuf);
        })
        .catch((err) => {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: err?.message || 'Erro ao gerar PDF local.' }));
        });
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
