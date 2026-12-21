// Lectura de nóminas en el propio dispositivo: texto de PDF con pdf.js y OCR (hebreo + inglés) con Tesseract.
import { t } from './translations.js';
import { lib } from './ui.js';
const V = p => new URL('vendor/' + p, document.baseURI).href;
const HE = /[\u0590-\u05FF]/;

export async function readFile(file, onProgress) {
  if (file.size > 20 * 1024 * 1024) throw new Error(t('slipBig'));
  const head = new Uint8Array(await file.slice(0, 5).arrayBuffer()), pdf = String.fromCharCode(...head) === '%PDF-';
  if (!pdf && !/^image\/(png|jpe?g|webp|bmp|gif)$/.test(file.type)) throw new Error(t('slipBad'));
  if (!pdf) { const c = await imageCanvas(file); return { text: await ocr([c], onProgress), ocr: true }; }
  const lib = await import(V('pdf.min.mjs')); lib.GlobalWorkerOptions.workerSrc = V('pdf.worker.min.mjs');
  let doc; try { doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise; } catch (e) { throw new Error(e.name === 'PasswordException' ? t('slipLocked') : t('slipFail', { e: e.message })); }
  const pages = Math.min(doc.numPages, 4); let text = '';
  for (let i = 1; i <= pages; i++) text += lines((await (await doc.getPage(i)).getTextContent()).items) + '\n';
  if ((text.match(/[\p{L}\d]/gu) || []).length > 60) return { text, ocr: false };
  const cs = []; for (let i = 1; i <= pages; i++) { const pg = await doc.getPage(i), vp = pg.getViewport({ scale: 2.4 }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp, canvas: c }).promise; cs.push(c); }
  return { text: await ocr(cs, onProgress), ocr: true };
}
/** Agrupa los fragmentos del PDF por renglón y los ordena de derecha a izquierda si hay hebreo. */
function lines(items, sep = '  ') {
  const rows = []; for (const it of items) { if (!it.str.trim()) continue; const y = it.transform[5], x = it.transform[4], h = Math.abs(it.transform[3]) || it.height || 9; const r = rows.find(r => Math.abs(r.y - y) < h * .45); (r || (rows.push({ y, a: [] }), rows.at(-1))).a.push({ x, s: it.str }); }
  return rows.sort((a, b) => b.y - a.y).map(r => { const he = r.a.some(i => HE.test(i.s)); return r.a.sort((a, b) => he ? b.x - a.x : a.x - b.x).map(i => i.s).join(sep); }).join('\n');
}
/** Recompone los renglones con la posición de cada palabra: así no se pegan las columnas de números. */
function wordRows(data, H) {
  const ws = (data.blocks || []).flatMap(b => b.paragraphs).flatMap(p => p.lines).flatMap(l => l.words).filter(w => w.text.trim());
  if (!ws.length) return data.text;
  return lines(ws.map(w => ({ str: w.text, height: w.bbox.y1 - w.bbox.y0, transform: [0, 0, 0, w.bbox.y1 - w.bbox.y0, w.bbox.x0, H - (w.bbox.y0 + w.bbox.y1) / 2] })), ' ');
}
async function imageCanvas(file) {
  const b = await createImageBitmap(file), k = b.width < 1100 ? Math.min(3, 1700 / b.width) : 1, s = Math.min(k, 3200 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = b.width * s; c.height = b.height * s; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(b, 0, 0, c.width, c.height); return c;
}
async function ocr(canvases, onProgress) {
  await lib('tesseract/tesseract.min.js'); let page = 0;
  const w = await window.Tesseract.createWorker('heb+eng', 1, { workerPath: V('tesseract/worker.min.js'), corePath: V('tesseract/tesseract-core-simd-lstm.wasm.js'), langPath: V('tesseract').replace(/\/$/, ''), workerBlobURL: false, gzip: true, logger: m => { if (m.status === 'recognizing text') onProgress?.(Math.round((page + m.progress) / canvases.length * 100)); } });
  try { await w.setParameters({ tessedit_pageseg_mode: '6' }); let s = ''; for (const c of canvases) { const { data } = await w.recognize(c, {}, { text: true, blocks: true }); s += wordRows(data, c.height) + '\n'; page++; } return s; } finally { await w.terminate(); }
}

/* ---------- Extracción de datos ---------- */
const NUMRE = /-?\d{1,3}(?:[,’']\d{3})+(?:\.\d{1,2})?|-?\d+(?:\.\d{1,3})?/g;
export const FIELDS = [
  { k: 'gross', l: 'gross', re: [/סה"?כ\s*(?:תש\S{3,}ם|ברוטו|שכר)/, /(?:סך\s*(?:הכל|כל)|סהכ).{0,8}תשלומים/, /שכר\s*ברוטו|ברוטו/, /gross|salario bruto/i], pick: 'max', min: 100 },
  { k: 'net', l: 'slipNet', re: [/נטו\s*לתשלום/, /לתשלום\s*נטו/, /שכר\s*נטו/, /סכום\s*לתשלום/, /שכר\s+\S{2,5}\s+לת\S{3,}/, /נטו/, /net\s*(?:pay|salary)|neto/i], pick: 'max', min: 100 },
  { k: 'totalDed', l: 'slipDed', re: [/סה"?כ\s*ניכויים/, /(?:סך\s*(?:הכל|כל)|סהכ).{0,8}ניכויים/, /total deductions/i], pick: 'max', min: 1 },
  { k: 'incomeTax', l: 'incomeTax', re: [/מס\s*הכנסה/, /income tax/i], pick: 'last', min: 0, not: /חייב|נקודות|מדרג|מצטבר|תיק/ },
  { k: 'ni', l: 'ni', re: [/ב(?:יטוח|\.)\s*לאומי|ביט'?\s*לאומי/, /national insurance/i], pick: 'last', min: 0, not: /חייב|מעסיק|מעביד/ },
  { k: 'health', l: 'health', re: [/(?:מס|ביטוח|דמי|ב\.)\s*בריאות/, /health/i], pick: 'last', min: 0, not: /חייב/ },
  { k: 'pensionEr', l: 'pensionEr', re: [/(?:תגמולי|תגמולים|הפרשת|פנסיה|גמל).{0,14}(?:מעסיק|מעביד)/, /(?:מעסיק|מעביד).{0,10}(?:תגמולים|פנסיה)/, /employer pension/i], pick: 'last', min: 1 },
  { k: 'pension', l: 'pensionEe', re: [/(?:תגמולי|תגמולים|ניכוי|פנסיה|גמל).{0,14}עובד/, /ניכוי\s*(?:פנסיה|גמל)|קרן\s*פנסיה|פנסיה/, /pension/i], pick: 'last', min: 1, not: /מעסיק|מעביד/ },
  { k: 'severance', l: 'severance', re: [/פיצויים/, /severance/i], pick: 'last', min: 1 },
  { k: 'travel', l: 'travel', re: [/נסיעות/, /travel/i], pick: 'last', min: 1 },
  { k: 'regH', l: 'slipHours', re: [/שעות\s*(?:רגילות|עבודה)|100\s*%/, /regular hours/i], pick: 'hours', min: 1, unit: 'h' },
  { k: 'ot1H', l: 'slipOt1', re: [/125\s*%|%\s*125/], pick: 'hours', min: .01, unit: 'h' },
  { k: 'ot2H', l: 'slipOt2', re: [/150\s*%|%\s*150/], pick: 'hours', min: .01, unit: 'h', not: /שבת|חג/ }
];
const nums = s => (s.replace(/\d{1,2}[/.]\d{1,2}[/.]\d{2,4}|\d{1,2}\/\d{4}/g, ' ').match(NUMRE) || []).map(x => ({ v: Math.abs(+x.replace(/[,’']/g, '')), d: /\.\d/.test(x) })).filter(x => Number.isFinite(x.v));
/** Devuelve por campo { value, options }. Es una propuesta que la persona revisa siempre. */
export function parse(text) {
  const src = text.replace(/[״”“„]|''/g, '"').replace(/[׳’](?=\s|$)/g, "'").split(/\n+/).map(s => s.replace(/[\u200e\u200f\u202a-\u202e]/g, '').trim()).filter(Boolean), out = {};
  // Algunos PDF guardan el hebreo al revés: se prueba también el renglón con las letras hebreas invertidas.
  const rev = s => s.replace(/[\u0590-\u05FF"'][\u0590-\u05FF"' ]*[\u0590-\u05FF"']/g, m => [...m].reverse().join(''));
  const L = src.map(s => ({ s, r: HE.test(s) ? rev(s) : s }));
  for (const f of FIELDS) {
    let hit = null; const opts = new Set();
    for (const re of f.re) { for (let i = 0; i < L.length; i++) { const m = [L[i].s, L[i].r].find(x => re.test(x)); if (!m || (f.not && (f.not.test(L[i].s) || f.not.test(L[i].r)))) continue; let ns = nums(m.replace(/\d+(?:\.\d+)?\s*%|%\s*\d+(?:\.\d+)?/g, ' ')); if (!ns.length && L[i + 1] && !/[\u0590-\u05FFA-Za-z]{3}/.test(L[i + 1].s)) ns = nums(L[i + 1].s); ns = ns.filter(n => n.v >= f.min); if (!ns.length) continue; ns.forEach(n => opts.add(n.v)); if (hit == null) { const dec = ns.filter(n => n.d), use = dec.length ? dec : ns, vs = use.map(n => n.v); hit = f.pick === 'max' ? Math.max(...vs) : f.pick === 'hours' ? (vs.filter(v => v <= 320)[0] ?? null) : vs.length > 1 ? vs.at(-1) : vs[0]; } } if (hit != null) break; }
    out[f.k] = { value: hit, options: [...opts].slice(0, 12) };
  }
  if (out.gross.value == null && out.net.value != null && out.totalDed.value != null) out.gross.value = Math.round((out.net.value + out.totalDed.value) * 100) / 100;
  const mm = text.match(/(?:^|\D)(0?[1-9]|1[0-2])[/.-](20\d\d)(?!\d)/); return { fields: out, month: mm ? `${mm[2]}-${mm[1].padStart(2, '0')}` : null };
}
/** Compara la nómina con el cálculo. Tolerancia: 1 % o 5 ₪ (0,25 h en horas). */
export function compare(v, r) {
  const calc = { gross: r.gross, net: r.net, totalDed: r.deductions.total, incomeTax: r.deductions.incomeTax, ni: r.deductions.ni, health: r.deductions.health, pension: r.deductions.pension, pensionEr: r.employer.pension, severance: r.employer.severance, travel: r.earnings.filter(e => e.key === 'travel').reduce((s, e) => s + e.amount, 0), regH: r.hours.reg / 60, ot1H: r.hours.ot1 / 60, ot2H: r.hours.ot2 / 60 };
  return FIELDS.map(f => { const a = v[f.k], b = calc[f.k]; return { ...f, slip: a, calc: b, diff: a == null ? null : a - b, state: a == null ? 'none' : Math.abs(a - b) <= (f.unit ? .25 : Math.max(5, Math.abs(b) * .01)) ? 'ok' : 'diff' }; });
}
