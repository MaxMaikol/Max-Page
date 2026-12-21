// Generador de PDF con texto real (seleccionable) y soporte de hebreo de derecha a izquierda.
import { lib } from './ui.js';
import { isRTL } from './translations.js';
const b64 = async p => { const r = await fetch(new URL(p, document.baseURI)); if (!r.ok) throw new Error(p); const u = new Uint8Array(await r.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const HE = /[\u0590-\u05FF]/, MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '<': '>', '>': '<', '{': '}', '}': '{' };
/** Orden visual: jsPDF dibuja de izquierda a derecha, así que reordenamos las palabras y mantenemos números y latín en su sentido. */
export function visual(str, rtl = isRTL()) {
  str = String(str ?? '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\u00a0|\u202f/g, ' ');
  if (!HE.test(str)) return str;
  const cls = c => HE.test(c) ? 'R' : /[A-Za-zÀ-ÿ0-9₪%]/.test(c) ? 'L' : 'N';
  const ch = [...str], k = ch.map(cls);
  // Neutros: puntuación interna de números o latín (12.50, a-b) queda LTR; el resto toma la dirección del párrafo.
  for (let i = 0; i < ch.length; i++) if (k[i] === 'N') { let j = i; while (j < ch.length && k[j] === 'N') j++; const v = i && j < ch.length && k[i - 1] === 'L' && k[j] === 'L' ? 'L' : (i && j < ch.length && k[i - 1] === 'R' && k[j] === 'R') ? 'R' : rtl ? 'R' : 'L'; for (; i < j; i++) k[i] = v; i--; }
  const runs = []; ch.forEach((c, i) => { const r = runs.at(-1); r && r.k === k[i] ? r.s.push(c) : runs.push({ k: k[i], s: [c] }); });
  const out = runs.map(r => r.k === 'R' ? r.s.reverse().map(c => MIRROR[c] || c).join('') : r.s.join(''));
  return (rtl ? out.reverse() : out).join('');
}
export async function newPdf(title, subtitle) {
  await lib('jspdf.umd.min.js'); await lib('jspdf.autotable.min.js');
  const doc = new window.jspdf.jsPDF({ unit: 'pt', format: 'a4' }), rtl = isRTL(), W = 595.28, M = 40;
  for (const [w, s] of [[400, 'normal'], [700, 'bold']]) { doc.addFileToVFS(`Heebo-${w}.ttf`, await b64(`assets/fonts/Heebo-${w}.ttf`)); doc.addFont(`Heebo-${w}.ttf`, 'Heebo', s, undefined, 'Identity-H'); }
  // El motor bidi interno se desactiva: el orden visual ya lo calcula visual().
  const plain = doc.text.bind(doc); doc.text = (s, x, y, o) => plain(s, x, y, { ...(typeof o === 'object' ? o : {}), isInputVisual: true, isOutputVisual: true, isInputRtl: false, isOutputRtl: false });
  const raw = (s, x, y, o = {}) => doc.text(s, x, y, o), logical = x => String(x ?? '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\u00a0|\u202f/g, ' ');
  const k = {
    doc, y: 0, rtl,
    need(h) { if (k.y + h > 800) { doc.addPage(); k.y = 48; } },
    text(s, { size = 10, bold = false, color = [40, 30, 60], gap = 5, w = W - 2 * M } = {}) {
      doc.setFont('Heebo', bold ? 'bold' : 'normal').setFontSize(size).setTextColor(...color);
      for (const l of doc.splitTextToSize(String(s).replace(/[\u200e\u200f]/g, ''), w)) { k.need(size * 1.4); raw(visual(l), rtl ? W - M : M, k.y + size, { align: rtl ? 'right' : 'left' }); k.y += size * 1.4; } k.y += gap;
    },
    h(s) { k.y += 8; k.need(60); k.text(s, { size: 13, bold: true, color: [104, 38, 196] }); },
    table(head, body, { right = [] } = {}) {
      const flip = r => rtl ? [...r].reverse() : r, n = head.length;
      doc.autoTable({ startY: k.y, head: [flip(head.map(logical))], body: body.map(r => flip(r.map(logical))), margin: { left: M, right: M, top: 48, bottom: 44 }, styles: { font: 'Heebo', fontSize: 8.5, cellPadding: 4.5, textColor: [40, 30, 60], lineColor: [226, 216, 242], lineWidth: .5, halign: rtl ? 'right' : 'left' }, headStyles: { fillColor: [74, 26, 140], textColor: 255, font: 'Heebo', fontStyle: 'bold' }, alternateRowStyles: { fillColor: [249, 246, 254] }, columnStyles: Object.fromEntries(right.map(i => [rtl ? n - 1 - i : i, { halign: rtl ? 'left' : 'right' }])),
        willDrawCell: d => { d.cell.text = d.cell.text.map(l => visual(l)); }, // primero se parte en renglones y después se ordena
        didParseCell: d => { if (d.section === 'head') { const o = d.table.columns.length && right.includes(rtl ? n - 1 - d.column.index : d.column.index); if (o) d.cell.styles.halign = rtl ? 'left' : 'right'; } } });
      k.y = doc.lastAutoTable.finalY + 14;
    },
    image(canvas, h = 170) {
      // Se aplana sobre el fondo oscuro para que los textos claros del gráfico se lean.
      const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; const g = c.getContext('2d'); g.fillStyle = '#120c20'; g.fillRect(0, 0, c.width, c.height); g.drawImage(canvas, 0, 0);
      const w = Math.min(W - 2 * M, h * c.width / c.height), hh = w * c.height / c.width; k.need(hh + 10); doc.addImage(c.toDataURL('image/jpeg', .9), 'JPEG', (W - w) / 2, k.y, w, hh); k.y += hh + 14;
    },
    save(name, foot) { const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i).setFont('Heebo', 'normal').setFontSize(7.5).setTextColor(120, 110, 140); const l = doc.splitTextToSize(foot, W - 2 * M - 50).slice(0, 2); l.forEach((s, j) => raw(visual(s), rtl ? W - M : M, 815 + j * 9, { align: rtl ? 'right' : 'left' })); raw(`${i} / ${n}`, rtl ? M : W - M, 815, { align: rtl ? 'left' : 'right' }); } doc.save(name); }
  };
  doc.setFillColor(18, 10, 34).rect(0, 0, W, 78, 'F'); doc.setFillColor(168, 85, 247).rect(0, 78, W * .7, 2.5, 'F'); doc.setFillColor(242, 59, 209).rect(W * .7, 78, W * .3, 2.5, 'F');
  k.y = 18; k.text(title, { size: 18, bold: true, color: [255, 255, 255], gap: 0 }); k.text(subtitle, { size: 10, color: [205, 180, 240] }); k.y = 98;
  return k;
}
