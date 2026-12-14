// ============================================================================
// MOTOR DE DOWNLOAD DIRETO DE PDF (.pdf) NO CHROME — SEM JANELA DE IMPRESSÃO
// ============================================================================
// Tier 1: Renderizador Chromium/Edge local via /api/local-forensic/render-pdf
//         (gera o PDF A4 exato com 100% fidelidade CSS/editorial em ~2s).
// Tier 2: Motor Vetorial Nativo 100% no Navegador (jsPDF + jspdf-autotable)
//         Funciona direto no Chrome (inclusive na Vercel/nuvem sem servidor local),
//         preservando 100% de todas as seções, cards, provas literais e tabelas,
//         com fluxo contínuo sem páginas em branco e download direto no Chrome.
// ============================================================================

import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const LOCAL_PDF_BASES = [
  '',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173'
];

function triggerBlobDownload(blob, filename) {
  const safeName = filename.toLowerCase().endsWith('.pdf') ? filename : `${filename}.pdf`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try { document.body.removeChild(a); } catch {}
    try { URL.revokeObjectURL(url); } catch {}
  }, 5000);
  return safeName;
}

async function tryLocalChromiumPdfDownload(html, filename) {
  if (typeof fetch !== 'function') return null;

  let matchedBase = null;
  for (const base of LOCAL_PDF_BASES) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), base ? 450 : 700);
      const st = await fetch(`${base}/api/local-forensic/status`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (st.ok) {
        const ct = st.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await st.json();
          if (data && data.available) {
            matchedBase = base;
            break;
          }
        }
      }
    } catch {
      // ignora base indisponível
    }
  }

  if (matchedBase === null) return null;

  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 55000);
    const resp = await fetch(`${matchedBase}/api/local-forensic/render-pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ html, filename }),
      signal: ctrl.signal
    });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const ct = resp.headers.get('content-type') || '';
    if (!ct.includes('application/pdf')) return null;
    const blob = await resp.blob();
    if (!blob || blob.size < 1024) return null;
    const downloadedName = triggerBlobDownload(blob, filename);
    return { ok: true, engine: 'chromium-local', filename: downloadedName, sizeBytes: blob.size };
  } catch {
    return null;
  }
}

// ── Sanitização de texto para fonte Helvetica/WinAnsi do jsPDF ──
// Preserva 100% dos acentos portugueses (Latin-1), substitui apenas símbolos Unicode
// fora do Latin-1 (setas, travessões, sinais matemáticos e emojis) por equivalentes limpos.
function cleanPdfText(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/\u00a0/g, ' ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2212/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u00d7/g, 'x')
    .replace(/\u2022/g, '\u00b7')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/[\u2713\u2714\u2705]/g, '[OK]')
    .replace(/[\u2717\u2718\u274c]/g, '[X]')
    .replace(/[\u2696\ufe0f]/g, '')
    .replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractNodeTextWithBreaks(node) {
  if (!node) return '';
  if (node.nodeType === 3) return node.nodeValue || '';
  if (node.nodeType !== 1) return '';
  const tag = node.tagName.toUpperCase();
  if (tag === 'BR') return '\n';
  if (tag === 'STYLE' || tag === 'SCRIPT') return '';
  let out = '';
  for (const child of node.childNodes) {
    out += extractNodeTextWithBreaks(child);
  }
  if (tag === 'DIV' || tag === 'P' || tag === 'LI') {
    const trimmed = out.trim();
    if (!trimmed) return '';
    const prefix = tag === 'LI' ? '\u00b7 ' : '';
    return `\n${prefix}${trimmed}\n`;
  }
  return out;
}

function getTextColorFromStyle(el, defaultColor = [15, 23, 42]) {
  if (!el) return defaultColor;
  const style = (el.getAttribute?.('style') || '').toLowerCase();
  const cls = (el.className || '').toString().toLowerCase();
  const joined = `${style} ${cls}`;
  if (joined.includes('#be123c') || joined.includes('#9f1239') || joined.includes('#dc2626') || joined.includes('pill-red')) return [190, 18, 60];
  if (joined.includes('#047857') || joined.includes('#065f46') || joined.includes('#16a34a') || joined.includes('pill-green')) return [4, 120, 87];
  if (joined.includes('#b45309') || joined.includes('#92400e') || joined.includes('pill-amber')) return [180, 83, 9];
  if (joined.includes('#0369a1') || joined.includes('#1d4ed8') || joined.includes('pill-sky')) return [3, 105, 161];
  if (joined.includes('#6d28d9') || joined.includes('#7c3aed') || joined.includes('pill-purple')) return [109, 40, 217];
  if (joined.includes('#64748b') || joined.includes('#475569')) return [71, 85, 105];
  // Checar primeiro filho direto (ex: <span class="pill ..."> ou <strong style="color:...">)
  const firstStyled = el.querySelector?.('[style*="color"], .pill-red, .pill-green, .pill-amber, .pill-sky, .pill-purple');
  if (firstStyled && el.textContent && firstStyled.textContent && firstStyled.textContent.trim().length >= el.textContent.trim().length * 0.65) {
    return getTextColorFromStyle(firstStyled, defaultColor);
  }
  return defaultColor;
}

function getRowBgFromStyle(tr) {
  const st = (tr?.getAttribute?.('style') || '').toLowerCase();
  if (st.includes('#fff1f2') || st.includes('#ffe4e6')) return [255, 241, 242];
  if (st.includes('#ecfdf5') || st.includes('#d1fae5') || st.includes('#f0fdf4')) return [236, 253, 245];
  if (st.includes('#f0f9ff') || st.includes('#e0f2fe')) return [240, 249, 255];
  if (st.includes('#fffbeb') || st.includes('#fef3c7')) return [255, 251, 235];
  if (st.includes('#f1f5f9') || st.includes('#e2e8f0')) return [241, 245, 249];
  return null;
}

/**
 * Converte qualquer HTML editorial gerado pelo Órbita Forense em um PDF A4 vetorial
 * nítido, pesquisável e sem páginas em branco via jsPDF + jspdf-autotable.
 * @param {string} html
 * @param {object} [options] - { parser?: DOMParser }
 * @returns {jsPDF}
 */
export function buildVectorPdfFromReportHtml(html, options = {}) {
  const ParserCtor = options.DOMParser || (typeof DOMParser !== 'undefined' ? DOMParser : null);
  if (!ParserCtor) {
    throw new Error('DOMParser indisponível neste ambiente.');
  }

  const dom = new ParserCtor().parseFromString(html, 'text/html');
  const root = dom.querySelector('.sheet-container') || dom.querySelector('.sheet') || dom.querySelector('.page') || dom.body;
  const docTitle = cleanPdfText(dom.querySelector('title')?.textContent || 'Órbita Forense • Laudo Pericial Contábil');

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const PAGE_W = 210;
  const PAGE_H = 297;
  const M_LEFT = 8;
  const M_RIGHT = 8;
  const M_TOP = 9;
  const M_BOTTOM = 11.5;
  const CONTENT_W = PAGE_W - M_LEFT - M_RIGHT; // 194mm
  const MAX_Y = PAGE_H - M_BOTTOM;

  let y = M_TOP;

  function ensureSpace(neededMm) {
    if (y + neededMm > MAX_Y) {
      doc.addPage();
      y = M_TOP;
      return true;
    }
    return false;
  }

  function renderCover(el) {
    const eyebrow = cleanPdfText(el.querySelector('.eyebrow, .brand-eyebrow, .header-eyebrow')?.textContent || '');
    const h1 = cleanPdfText(el.querySelector('h1, .report-title')?.textContent || docTitle);
    const sub = cleanPdfText(el.querySelector('.cover-sub, .report-subtitle, .header-sub')?.textContent || '');
    const badgeEl = el.querySelector('.cover-badge, .mode-badge, .header-badge');
    const badge = cleanPdfText(extractNodeTextWithBreaks(badgeEl));
    const metaDivs = Array.from(el.querySelectorAll('.cover-meta > div, .banner-meta > div, .meta-bar > div'));

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    const titleMaxW = badge ? CONTENT_W - 44 : CONTENT_W - 8;
    const h1Lines = doc.splitTextToSize(h1, titleMaxW);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    const subLines = sub ? doc.splitTextToSize(sub, titleMaxW) : [];

    const topH = 5.5 + (eyebrow ? 5.2 : 0) + h1Lines.length * 5.2 + subLines.length * 3.2 + 3.2;
    const metaH = metaDivs.length > 0 ? 11.5 : 0;
    const totalH = Math.max(25, topH + metaH + 3);

    ensureSpace(totalH + 2);

    // Fundo escuro navy
    doc.setFillColor(15, 23, 42);
    doc.roundedRect(M_LEFT, y, CONTENT_W, totalH, 2.5, 2.5, 'F');
    // Borda inferior azul sky
    doc.setFillColor(56, 189, 248);
    doc.rect(M_LEFT, y + totalH - 1.2, CONTENT_W, 1.2, 'F');

    let cy = y + 4.8;
    if (eyebrow) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.4);
      doc.setTextColor(56, 189, 248);
      doc.text(eyebrow, M_LEFT + 4.5, cy);
      cy += 5.2;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(255, 255, 255);
    doc.text(h1Lines, M_LEFT + 4.5, cy);
    cy += h1Lines.length * 5.2;

    if (subLines.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(203, 213, 225);
      doc.text(subLines, M_LEFT + 4.5, cy + 0.5);
      cy += subLines.length * 3.2 + 1;
    }

    if (badge) {
      const bx = M_LEFT + CONTENT_W - 41;
      const by = y + 4.5;
      doc.setFillColor(30, 58, 138);
      doc.setDrawColor(56, 189, 248);
      doc.setLineWidth(0.3);
      doc.roundedRect(bx, by, 37, 11.5, 1.8, 1.8, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.2);
      doc.setTextColor(224, 242, 254);
      const bLines = doc.splitTextToSize(badge, 34);
      doc.text(bLines, bx + 18.5, by + 4.4, { align: 'center' });
    }

    if (metaDivs.length > 0) {
      const my = y + totalH - metaH - 1.6;
      doc.setDrawColor(51, 65, 85);
      doc.setLineWidth(0.25);
      doc.line(M_LEFT + 4.5, my, M_LEFT + CONTENT_W - 4.5, my);
      const colW = (CONTENT_W - 9) / metaDivs.length;
      metaDivs.forEach((md, idx) => {
        const mx = M_LEFT + 4.5 + idx * colW;
        const lbl = cleanPdfText(md.querySelector('strong')?.textContent || '');
        const fullTxt = cleanPdfText(md.textContent || '');
        const val = lbl && fullTxt.startsWith(lbl) ? fullTxt.slice(lbl.length).trim() : fullTxt;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.4);
        doc.setTextColor(148, 163, 184);
        const lblFit = doc.splitTextToSize(lbl.toUpperCase(), colW - 2.5)[0] || '';
        doc.text(lblFit, mx, my + 3.6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.6);
        doc.setTextColor(241, 245, 249);
        const vLines = doc.splitTextToSize(val, colW - 2.5);
        doc.text(vLines.slice(0, 2), mx, my + 6.8);
      });
    }

    y += totalH + 3.2;
  }

  function renderVerdict(el) {
    const eyebrow = cleanPdfText(el.querySelector('.verdict-eyebrow, .verdict-label')?.textContent || '');
    const main = cleanPdfText(el.querySelector('.verdict-main, .verdict-headline, .verdict-value')?.textContent || '');
    const sub = cleanPdfText(el.querySelector('.verdict-sub, .verdict-body, .verdict-formula')?.textContent || '');
    const isWarn = (el.className || '').toLowerCase().includes('warn') || (el.className || '').toLowerCase().includes('balance') || (el.getAttribute('style') || '').includes('#fef3c7');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    const mainLines = doc.splitTextToSize(main, CONTENT_W - 9);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    const subLines = sub ? doc.splitTextToSize(sub, CONTENT_W - 9) : [];

    const boxH = 4.5 + (eyebrow ? 3.8 : 0) + mainLines.length * 4.8 + subLines.length * 3.1 + 3;
    ensureSpace(boxH + 2);

    doc.setFillColor(isWarn ? 255 : 236, isWarn ? 251 : 253, isWarn ? 235 : 245);
    doc.setDrawColor(isWarn ? 217 : 16, isWarn ? 119 : 185, isWarn ? 6 : 129);
    doc.setLineWidth(0.5);
    doc.roundedRect(M_LEFT, y, CONTENT_W, boxH, 2.2, 2.2, 'FD');

    let cy = y + 4.3;
    if (eyebrow) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(isWarn ? 146 : 4, isWarn ? 64 : 120, isWarn ? 14 : 87);
      doc.text(eyebrow, M_LEFT + 4.5, cy);
      cy += 4;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(isWarn ? 120 : 6, isWarn ? 53 : 78, isWarn ? 15 : 59);
    doc.text(mainLines, M_LEFT + 4.5, cy);
    cy += mainLines.length * 4.8;

    if (subLines.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(30, 41, 59);
      doc.text(subLines, M_LEFT + 4.5, cy + 0.5);
    }

    y += boxH + 2.8;
  }

  function renderKpiGrid(el) {
    const cards = Array.from(el.querySelectorAll('.kpi, .kpi-card'));
    if (cards.length === 0) return;
    const cols = cards.length === 4 ? 4 : cards.length === 2 ? 2 : 3;
    const gap = 2.4;
    const cardW = (CONTENT_W - gap * (cols - 1)) / cols;
    const cardH = 15.8;
    const rows = Math.ceil(cards.length / cols);

    for (let r = 0; r < rows; r++) {
      ensureSpace(cardH + 2);
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        if (idx >= cards.length) break;
        const card = cards[idx];
        const cx = M_LEFT + c * (cardW + gap);
        const cls = (card.className || '').toLowerCase();
        const accent = cls.includes('emerald') || cls.includes('green')
          ? [16, 185, 129]
          : cls.includes('rose') || cls.includes('red')
            ? [225, 29, 72]
            : cls.includes('amber') || cls.includes('warn')
              ? [217, 119, 6]
              : cls.includes('purple')
                ? [124, 58, 237]
                : [2, 132, 199];

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.25);
        doc.roundedRect(cx, y, cardW, cardH, 1.5, 1.5, 'FD');
        doc.setFillColor(accent[0], accent[1], accent[2]);
        doc.rect(cx, y + 0.4, 1.3, cardH - 0.8, 'F');

        const lbl = cleanPdfText(card.querySelector('.kpi-label')?.textContent || '');
        const valEl = card.querySelector('.kpi-val, .kpi-value');
        const val = cleanPdfText(valEl?.textContent || '');
        const sub = cleanPdfText(card.querySelector('.kpi-sub')?.textContent || '');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.7);
        doc.setTextColor(100, 116, 139);
        doc.text(doc.splitTextToSize(lbl.toUpperCase(), cardW - 4.5)[0] || '', cx + 3, y + 4);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.2);
        const vc = getTextColorFromStyle(valEl, accent);
        doc.setTextColor(vc[0], vc[1], vc[2]);
        doc.text(doc.splitTextToSize(val, cardW - 4.5)[0] || '', cx + 3, y + 9.2);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.9);
        doc.setTextColor(71, 85, 105);
        const sLines = doc.splitTextToSize(sub, cardW - 4.5);
        doc.text(sLines.slice(0, 2), cx + 3, y + 12.6);
      }
      y += cardH + 2.2;
    }
    y += 0.8;
  }

  function renderSplitBar(el) {
    const headerSpans = Array.from(el.querySelectorAll('.split-bar-header > span, .split-bar-head > span'));
    const leftTitle = cleanPdfText(headerSpans[0]?.textContent || el.querySelector('.split-bar-header, .split-bar-head, strong')?.textContent || '');
    const rightBadge = cleanPdfText(headerSpans[1]?.textContent || '');
    const legendSpans = Array.from(el.querySelectorAll('.split-legend > span')).map((sp) => cleanPdfText(sp.textContent || '')).filter(Boolean);
    const legendText = legendSpans.length > 0 ? legendSpans.join('   \u00b7   ') : cleanPdfText(el.querySelector('.split-legend')?.textContent || '');

    const parsePct = (sel) => {
      const seg = el.querySelector(sel);
      const st = seg?.getAttribute?.('style') || '';
      const m = st.match(/width\s*:\s*(\d+(?:\.\d+)?)%/i);
      return m ? Math.max(0, Math.min(100, parseFloat(m[1]))) : 0;
    };
    const pctEmp = parsePct('.seg-emp');
    const pctCard = parsePct('.seg-card');
    const pctOther = parsePct('.seg-other');
    const hasBar = pctEmp + pctCard + pctOther > 0;

    const h = hasBar ? 15.6 : 11.5;
    ensureSpace(h + 2);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.25);
    doc.roundedRect(M_LEFT, y, CONTENT_W, h, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.2);
    const rightW = rightBadge ? doc.getTextWidth(rightBadge) + 4 : 0;
    const maxLeftW = CONTENT_W - 6 - rightW;
    let fittedLeft = leftTitle;
    if (doc.getTextWidth(fittedLeft) > maxLeftW) {
      doc.setFontSize(5.6);
      if (doc.getTextWidth(fittedLeft) > maxLeftW) {
        fittedLeft = doc.splitTextToSize(fittedLeft, maxLeftW)[0] || fittedLeft;
      }
    }
    doc.setTextColor(15, 23, 42);
    doc.text(fittedLeft, M_LEFT + 3, y + 4.1);
    if (rightBadge) {
      doc.setFontSize(6.2);
      doc.setTextColor(4, 120, 87);
      doc.text(rightBadge, M_LEFT + CONTENT_W - 3, y + 4.1, { align: 'right' });
    }

    if (hasBar) {
      const bx = M_LEFT + 3;
      const bw = CONTENT_W - 6;
      const by = y + 5.7;
      const bh = 3.0;
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(bx, by, bw, bh, 1.0, 1.0, 'F');
      let curX = bx;
      const wEmp = (bw * pctEmp) / 100;
      const wCard = (bw * pctCard) / 100;
      const wOther = (bw * pctOther) / 100;
      if (wEmp > 0.3) {
        doc.setFillColor(16, 185, 129);
        doc.rect(curX, by, wEmp, bh, 'F');
        curX += wEmp;
      }
      if (wCard > 0.3) {
        doc.setFillColor(139, 92, 246);
        doc.rect(curX, by, wCard, bh, 'F');
        curX += wCard;
      }
      if (wOther > 0.3) {
        doc.setFillColor(100, 116, 139);
        doc.rect(curX, by, Math.min(wOther, bx + bw - curX), bh, 'F');
      }
    }

    if (legendText) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.4);
      doc.setTextColor(51, 65, 85);
      doc.text(doc.splitTextToSize(legendText, CONTENT_W - 6)[0] || '', M_LEFT + 3, y + (hasBar ? 12.8 : 8.5));
    }

    y += h + 2.5;
  }

  function renderSecTitle(el) {
    const numEl = el.querySelector('.sec-num');
    const numTxt = cleanPdfText(numEl?.textContent || '');
    const fullTxt = cleanPdfText(el.textContent || '');
    const titleTxt = numTxt && fullTxt.startsWith(numTxt) ? fullTxt.slice(numTxt.length).trim() : fullTxt;

    // Quebra intencional APENAS para a página dedicada "CONTA JUSTA" (se já avançou da metade da Página 1)
    const isContaJusta = numTxt.toUpperCase().includes('CONTA JUSTA');
    if (isContaJusta && y > 90) {
      doc.addPage();
      y = M_TOP;
    } else {
      // Keep-with-next: nunca deixar título órfão no fim da página
      ensureSpace(22);
    }

    y += 1.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    const badgeW = numTxt ? Math.max(9.5, doc.getTextWidth(numTxt) + 4.5) : 0;
    const numCls = (numEl?.className || '').toLowerCase();
    const badgeColor = numCls.includes('rose')
      ? [190, 18, 60]
      : numCls.includes('amber')
        ? [180, 83, 9]
        : numCls.includes('sky')
          ? [3, 105, 161]
          : [15, 23, 42];

    if (numTxt) {
      doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
      doc.roundedRect(M_LEFT, y - 3.6, badgeW, 5.2, 1.2, 1.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.6);
      doc.setTextColor(255, 255, 255);
      doc.text(numTxt, M_LEFT + badgeW / 2, y - 0.2, { align: 'center' });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    const tx = M_LEFT + (badgeW ? badgeW + 2.2 : 0);
    const tLines = doc.splitTextToSize(titleTxt, CONTENT_W - (tx - M_LEFT));
    doc.text(tLines, tx, y - 0.1);
    const lineY = y + (tLines.length - 1) * 3.8 + 2.3;
    doc.setDrawColor(15, 23, 42);
    doc.setLineWidth(0.45);
    doc.line(M_LEFT, lineY, M_LEFT + CONTENT_W, lineY);
    y = lineY + 2.6;
  }

  function renderCallout(el) {
    const raw = extractNodeTextWithBreaks(el);
    const text = cleanPdfText(raw);
    if (!text) return;
    const cls = (el.className || '').toLowerCase();
    const st = (el.getAttribute('style') || '').toLowerCase();
    const isOk = cls.includes('ok') || cls.includes('success') || st.includes('#f0fdf4') || st.includes('#ecfdf5');
    const isWarn = cls.includes('warn') || cls.includes('danger') || st.includes('#fff1f2') || st.includes('#fffbeb');
    const bg = isOk ? [240, 253, 244] : isWarn ? [255, 241, 242] : [240, 249, 255];
    const border = isOk ? [5, 150, 105] : isWarn ? [190, 18, 60] : [2, 132, 199];
    const txtColor = isOk ? [20, 83, 45] : isWarn ? [136, 19, 55] : [12, 74, 110];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    const lines = doc.splitTextToSize(text, CONTENT_W - 7.5);
    const lineH = 3.15;
    const boxH = lines.length * lineH + 4.4;

    // Se o callout for maior que o espaço restante mas couber numa folha, quebra limpo
    if (boxH <= MAX_Y - M_TOP) {
      ensureSpace(boxH + 1.5);
      doc.setFillColor(bg[0], bg[1], bg[2]);
      doc.setDrawColor(border[0], border[1], border[2]);
      doc.setLineWidth(0.2);
      doc.roundedRect(M_LEFT, y, CONTENT_W, boxH, 1.4, 1.4, 'FD');
      doc.setFillColor(border[0], border[1], border[2]);
      doc.rect(M_LEFT, y, 1.4, boxH, 'F');
      doc.setTextColor(txtColor[0], txtColor[1], txtColor[2]);
      doc.text(lines, M_LEFT + 3.8, y + 3.7);
      y += boxH + 2.2;
    } else {
      // Callout gigante: renderiza em blocos por página
      let idx = 0;
      while (idx < lines.length) {
        const availLines = Math.max(4, Math.floor((MAX_Y - y - 5) / lineH));
        const chunk = lines.slice(idx, idx + availLines);
        const ch = chunk.length * lineH + 4;
        doc.setFillColor(bg[0], bg[1], bg[2]);
        doc.rect(M_LEFT, y, CONTENT_W, ch, 'F');
        doc.setFillColor(border[0], border[1], border[2]);
        doc.rect(M_LEFT, y, 1.4, ch, 'F');
        doc.setTextColor(txtColor[0], txtColor[1], txtColor[2]);
        doc.text(chunk, M_LEFT + 3.8, y + 3.5);
        idx += availLines;
        if (idx < lines.length) {
          doc.addPage();
          y = M_TOP;
        } else {
          y += ch + 2;
        }
      }
    }
  }

  function renderTable(tableEl, compactOverride = false) {
    const cls = (tableEl.className || '').toLowerCase();
    const isUltra = cls.includes('ultra-compact');
    const isCompact = compactOverride || isUltra || cls.includes('compact') || cls.includes('mini-table');

    const parseSectionRows = (sectionEl, isFoot = false) => {
      if (!sectionEl) return [];
      return Array.from(sectionEl.querySelectorAll(':scope > tr')).map((tr) => {
        const rowBg = getRowBgFromStyle(tr);
        return Array.from(tr.querySelectorAll(':scope > th, :scope > td')).map((cell) => {
          const text = cleanPdfText(extractNodeTextWithBreaks(cell));
          const cCls = (cell.className || '').toLowerCase();
          const halign = cCls.includes('num') ? 'right' : cCls.includes('ctr') ? 'center' : 'left';
          const colSpan = Number(cell.getAttribute('colspan') || 1);
          const styles = { halign };
          if (rowBg) styles.fillColor = rowBg;
          if (isFoot) {
            styles.fillColor = rowBg || [226, 232, 240];
            styles.fontStyle = 'bold';
            styles.textColor = getTextColorFromStyle(cell, [15, 23, 42]);
          } else {
            const tc = getTextColorFromStyle(cell, null);
            if (tc) styles.textColor = tc;
            if ((cell.getAttribute('style') || '').includes('font-weight:900') || (cell.getAttribute('style') || '').includes('font-weight:800') || (cell.getAttribute('style') || '').includes('font-weight:700')) {
              styles.fontStyle = 'bold';
            }
          }
          return { content: text, colSpan, styles };
        });
      });
    };

    const head = parseSectionRows(tableEl.querySelector(':scope > thead'), false);
    const body = parseSectionRows(tableEl.querySelector(':scope > tbody'), false);
    const footRows = parseSectionRows(tableEl.querySelector(':scope > tfoot'), true);

    // Anexamos o tfoot ao final do body (para NÃO repetir em toda página, apenas no final da tabela!)
    const allBody = [...body, ...footRows];
    if (head.length === 0 && allBody.length === 0) return;

    // Captura larguras proporcionais dos <th width="XX%"> respeitando colunas sem width (= espaço restante!)
    const columnStyles = {};
    const firstHeadRow = tableEl.querySelector(':scope > thead > tr');
    if (firstHeadRow) {
      const ths = Array.from(firstHeadRow.querySelectorAll(':scope > th'));
      let pctSum = 0;
      let missingCount = 0;
      const pcts = ths.map((th) => {
        const wAttr = th.getAttribute('width') || '';
        const m = wAttr.match(/(\d+(?:\.\d+)?)%/);
        const val = m ? parseFloat(m[1]) : 0;
        if (val > 0) pctSum += val;
        else missingCount++;
        return val;
      });
      if (pctSum > 0) {
        // Distribui o saldo restante (100 - pctSum) entre as colunas sem width (ex.: coluna de Descrição!)
        const remainingPct = missingCount > 0 ? Math.max(missingCount * 18, 100 - pctSum) : 0;
        const resolvedPcts = pcts.map((v) => (v > 0 ? v : remainingPct / missingCount));
        const totalPct = resolvedPcts.reduce((acc, v) => acc + v, 0);
        // Garante largura mínima legível para nenhuma coluna esmagar texto ou quebrar palavras curtas
        const rawWidths = resolvedPcts.map((v, idx) => {
          const w = (CONTENT_W * v) / totalPct;
          const thTxt = (ths[idx]?.textContent || '').trim();
          const thLow = thTxt.toLowerCase();
          const minW = thTxt === '#'
            ? 6.5
            : thLow.includes('status')
              ? 15.5
              : thLow.includes('mês/ano') || thLow.includes('mes/ano')
                ? 19.5
                : thLow === 'dado'
                  ? 14.5
                  : thTxt.length <= 5
                    ? 10.5
                    : 13.5;
          return Math.max(minW, w);
        });
        const sumW = rawWidths.reduce((acc, v) => acc + v, 0);
        const scale = CONTENT_W / sumW;
        rawWidths.forEach((w, idx) => {
          columnStyles[idx] = { cellWidth: Number((w * scale).toFixed(2)) };
        });
      }
    }

    ensureSpace(16);

    autoTable(doc, {
      startY: y,
      head,
      body: allBody,
      theme: 'grid',
      margin: { top: M_TOP, right: M_RIGHT, bottom: M_BOTTOM, left: M_LEFT },
      tableWidth: CONTENT_W,
      showHead: 'everyPage',
      rowPageBreak: 'auto',
      styles: {
        font: 'helvetica',
        fontSize: isUltra ? 6.0 : isCompact ? 6.5 : 7.0,
        cellPadding: isUltra ? { top: 1.0, right: 1.3, bottom: 1.0, left: 1.3 } : isCompact ? { top: 1.3, right: 1.5, bottom: 1.3, left: 1.5 } : { top: 1.6, right: 1.8, bottom: 1.6, left: 1.8 },
        lineColor: [226, 232, 240],
        lineWidth: 0.18,
        textColor: [15, 23, 42],
        overflow: 'linebreak',
        valign: 'top'
      },
      headStyles: {
        fillColor: cls.includes('mini-table') ? [51, 65, 85] : [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: isUltra ? 5.8 : isCompact ? 6.1 : 6.4,
        cellPadding: isUltra ? { top: 1.2, right: 1.3, bottom: 1.2, left: 1.3 } : { top: 1.6, right: 1.5, bottom: 1.6, left: 1.5 }
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252]
      },
      columnStyles
    });

    y = (doc.lastAutoTable?.finalY || y) + 2.4;
  }

  function renderContractCard(cardEl) {
    // Mede cabeçalho ANTES do ensureSpace para nunca encostar ou sobrepor o rodapé
    const headEl = cardEl.querySelector('.contract-card-head, .infl-head');
    const headText = cleanPdfText(extractNodeTextWithBreaks(headEl || cardEl.firstElementChild));
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    const headLines = doc.splitTextToSize(headText, CONTENT_W - 6);
    const headH = Math.max(8, headLines.length * 3.25 + 3.6);
    ensureSpace(headH + 24);

    doc.setFillColor(255, 241, 242);
    doc.setDrawColor(253, 164, 175);
    doc.setLineWidth(0.25);
    doc.roundedRect(M_LEFT, y, CONTENT_W, headH, 1.3, 1.3, 'FD');
    doc.setFillColor(190, 18, 60);
    doc.rect(M_LEFT, y, 1.4, headH, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(15, 23, 42);
    doc.text(headLines, M_LEFT + 3.6, y + 3.5);
    y += headH + 1.4;

    // Provas lado a lado (.proof-grid ou .infl-proofs)
    const proofBoxes = Array.from(cardEl.querySelectorAll('.proof-box, .infl-proof-ok, .infl-proof-err'));
    if (proofBoxes.length >= 2) {
      const gap = 2;
      const boxW = (CONTENT_W - gap) / 2;
      const t1 = cleanPdfText(extractNodeTextWithBreaks(proofBoxes[0]));
      const t2 = cleanPdfText(extractNodeTextWithBreaks(proofBoxes[1]));
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.3);
      const l1 = doc.splitTextToSize(t1, boxW - 4);
      const l2 = doc.splitTextToSize(t2, boxW - 4);
      const ph = Math.max(l1.length, l2.length) * 2.9 + 3.4;
      ensureSpace(ph + 2);

      // Verde (acordo)
      doc.setFillColor(240, 253, 244);
      doc.setDrawColor(187, 247, 208);
      doc.roundedRect(M_LEFT, y, boxW, ph, 1.2, 1.2, 'FD');
      doc.setTextColor(6, 95, 70);
      doc.text(l1, M_LEFT + 2.2, y + 3.2);

      // Vermelho (cobrança Estela)
      doc.setFillColor(255, 241, 242);
      doc.setDrawColor(254, 205, 211);
      doc.roundedRect(M_LEFT + boxW + gap, y, boxW, ph, 1.2, 1.2, 'FD');
      doc.setTextColor(159, 18, 57);
      doc.text(l2, M_LEFT + boxW + gap + 2.2, y + 3.2);

      y += ph + 1.4;
    }

    // Tabela de parcelas do contrato
    const tbl = cardEl.querySelector('table');
    if (tbl) {
      renderTable(tbl, true);
    }
    y += 1.2;
  }

  function renderGrandTotalBar(el) {
    const txt = cleanPdfText(extractNodeTextWithBreaks(el));
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    const lines = doc.splitTextToSize(txt, CONTENT_W - 8);
    const h = lines.length * 3.6 + 5;
    ensureSpace(h + 2);
    doc.setFillColor(159, 18, 57);
    doc.roundedRect(M_LEFT, y, CONTENT_W, h, 1.8, 1.8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.text(lines, M_LEFT + 4, y + 4.3);
    y += h + 3;
  }

  function renderFooterSign(el) {
    const txt = cleanPdfText(extractNodeTextWithBreaks(el));
    if (!txt) return;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.7);
    const lines = doc.splitTextToSize(txt, CONTENT_W - 4);
    const h = lines.length * 3.1 + 4;
    ensureSpace(h + 2);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.35);
    doc.line(M_LEFT, y, M_LEFT + CONTENT_W, y);
    doc.setTextColor(71, 85, 105);
    doc.text(lines, M_LEFT, y + 3.6);
    y += h + 2;
  }

  function walkElement(el) {
    if (!el || el.nodeType !== 1) return;
    const tag = el.tagName.toUpperCase();
    if (tag === 'STYLE' || tag === 'SCRIPT' || tag === 'BUTTON') return;
    const cls = (el.className || '').toString();
    if (cls.includes('no-print') || cls.includes('print-bar')) return;

    if (cls.includes('cover') || cls.includes('report-banner') || cls.includes('header-banner')) {
      renderCover(el);
      return;
    }
    if (cls.includes('verdict-card') || cls.includes('verdict-box') || /\bverdict\b/.test(cls)) {
      renderVerdict(el);
      return;
    }
    if (cls.includes('kpi-grid') || cls.includes('kpi-row')) {
      renderKpiGrid(el);
      return;
    }
    if (cls.includes('split-bar-card') || cls.includes('split-bar-box')) {
      renderSplitBar(el);
      return;
    }
    if (cls.includes('sec-title')) {
      renderSecTitle(el);
      return;
    }
    if (cls.includes('callout')) {
      renderCallout(el);
      return;
    }
    if (cls.includes('contract-card') || cls.includes('infl-card')) {
      renderContractCard(el);
      return;
    }
    if (cls.includes('grand-total-bar')) {
      renderGrandTotalBar(el);
      return;
    }
    if (cls.includes('footer-sign') || cls.includes('doc-footer')) {
      renderFooterSign(el);
      return;
    }
    if (tag === 'TABLE') {
      renderTable(el, false);
      return;
    }

    // Verifica se o bloco contém filhos estruturais (tabelas, seções, cards, callouts)
    const hasStructuredChild = el.querySelector(
      'table, .sec-title, .callout, .kpi-grid, .kpi-row, .contract-card, .infl-card, .verdict, .verdict-card, .verdict-box, .cover, .report-banner, .header-banner, .grand-total-bar, .footer-sign, .split-bar-card, .split-bar-box'
    );
    if (hasStructuredChild) {
      for (const child of el.children) {
        walkElement(child);
      }
      return;
    }

    // Bloco folha de texto (subtítulo de seção, faixa de ano, observação)
    const text = cleanPdfText(extractNodeTextWithBreaks(el));
    if (!text) return;

    const st = (el.getAttribute('style') || '').toLowerCase();
    const isBanner = st.includes('background:#e2e8f0') || st.includes('background: #e2e8f0') || st.includes('background:#0f172a');
    const isBold = isBanner || st.includes('font-weight:900') || st.includes('font-weight: 900') || st.includes('font-weight:800') || st.includes('font-weight:700') || tag === 'H2' || tag === 'H3' || tag === 'H4';
    const isSmallNote = st.includes('font-size:6') || st.includes('font-size: 6');

    if (isBanner) {
      ensureSpace(18);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.0);
      const lines = doc.splitTextToSize(text, CONTENT_W - 6);
      const h = lines.length * 3.5 + 3.4;
      doc.setFillColor(226, 232, 240);
      doc.roundedRect(M_LEFT, y, CONTENT_W, h, 1.2, 1.2, 'F');
      doc.setTextColor(15, 23, 42);
      doc.text(lines, M_LEFT + 3, y + 3.7);
      y += h + 1.8;
      return;
    }

    if (isBold) {
      ensureSpace(14); // keep-with-next para subtítulos de tabela
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.6);
      doc.setTextColor(15, 23, 42);
    } else {
      ensureSpace(6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(isSmallNote ? 6.3 : 7.0);
      doc.setTextColor(71, 85, 105);
    }
    const lines = doc.splitTextToSize(text, CONTENT_W);
    doc.text(lines, M_LEFT, y + 3);
    y += lines.length * (isSmallNote ? 2.8 : 3.2) + 1.6;
  }

  for (const child of root.children) {
    walkElement(child);
  }

  // Numeração de páginas e rodapé profissional em TODAS as páginas
  const totalPages = doc.getNumberOfPages();
  const shortFooter = docTitle.length > 95 ? `${docTitle.slice(0, 92)}...` : docTitle;
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(M_LEFT, PAGE_H - 8.2, M_LEFT + CONTENT_W, PAGE_H - 8.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.4);
    doc.setTextColor(100, 116, 139);
    doc.text(shortFooter, M_LEFT, PAGE_H - 4.8);
    doc.setFont('helvetica', 'bold');
    doc.text(`Página ${p} de ${totalPages}`, M_LEFT + CONTENT_W, PAGE_H - 4.8, { align: 'right' });
  }

  return doc;
}

/**
 * Baixa o arquivo .pdf DIRETAMENTE no Chrome (sem abrir janela de impressão!).
 * Tenta primeiro o motor Chromium/Edge local (se Vite estiver ativo no PC)
 * e, automaticamente, usa o motor vetorial nativo jsPDF+autoTable no navegador.
 */
export async function downloadHtmlAsDirectPdf({ html, filename }) {
  const safeName = (filename || 'Laudo_Pericial_Orbita.pdf').toLowerCase().endsWith('.pdf')
    ? (filename || 'Laudo_Pericial_Orbita.pdf')
    : `${filename}.pdf`;

  // 1) Tenta motor Chromium/Edge local (fidelidade HTML 100% exata)
  const localRes = await tryLocalChromiumPdfDownload(html, safeName);
  if (localRes && localRes.ok) {
    return localRes;
  }

  // 2) Motor vetorial nativo 100% no navegador (funciona offline e na Vercel — download direto!)
  const doc = buildVectorPdfFromReportHtml(html);
  const pdfBlob = doc.output('blob');
  const downloadedName = triggerBlobDownload(pdfBlob, safeName);
  return {
    ok: true,
    engine: 'browser-vector-jspdf',
    filename: downloadedName,
    pages: doc.getNumberOfPages(),
    sizeBytes: pdfBlob.size
  };
}
