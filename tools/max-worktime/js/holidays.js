// Calendario hebreo y festivos con derecho a pago (9 días), calculados con el calendario del propio navegador.
const fmt = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const pad = n => String(n).padStart(2, '0');
export const toUTC = d => { const [y, m, x] = d.split('-').map(Number); return Date.UTC(y, m - 1, x); };
export const iso = ms => { const d = new Date(ms); return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`; };
export const addDays = (d, n) => iso(toUTC(d) + n * 864e5);
export const dow = d => new Date(toUTC(d)).getUTCDay();
export function hebrew(d) { const p = Object.fromEntries(fmt.formatToParts(new Date(toUTC(d))).map(x => [x.type, x.value])); return { day: +p.day, month: p.month, year: p.year }; }
const heFmt = new Intl.DateTimeFormat('he-u-ca-hebrew-nu-latn', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export const hebrewLabel = d => heFmt.format(new Date(toUTC(d)));
const FIX = { 'Tishri-1': 'rosh1', 'Tishri-2': 'rosh2', 'Tishri-10': 'kippur', 'Tishri-15': 'sukkot', 'Tishri-22': 'simchat', 'Nisan-15': 'pesach1', 'Nisan-21': 'pesach7', 'Sivan-6': 'shavuot' };
const cache = {};
export function jewishHolidays(year) {
  if (cache[year]) return cache[year];
  const out = {};
  for (let ms = Date.UTC(year, 0, 1); ms <= Date.UTC(year, 11, 31); ms += 864e5) {
    const d = iso(ms), h = hebrew(d), k = FIX[`${h.month}-${h.day}`];
    if (k) out[d] = k;
    if (h.month === 'Iyar' && h.day === 5) { const w = dow(d); out[addDays(d, w === 5 ? -1 : w === 6 ? -2 : w === 1 ? 1 : 0)] = 'atzmaut'; } // se adelanta o retrasa según la ley
  }
  return cache[year] = out;
}
/** Festivo aplicable a una fecha según el perfil: calendario judío, o la lista propia del trabajador. */
export function holidayAt(d, p) {
  const c = (p.customHolidays || []).find(h => h.date === d); if (c) return { key: 'custom', name: c.name };
  if ((p.holidaySet || 'jewish') !== 'jewish') return null;
  const k = jewishHolidays(+d.slice(0, 4))[d]; return k ? { key: k } : null;
}
/** Puesta de sol en Jerusalén (minutos UTC del día). Precisión de ±2 min, suficiente para una estimación. */
export function sunsetUTC(d, lat = 31.778, lon = 35.235) {
  const n = (toUTC(d) - Date.UTC(+d.slice(0, 4), 0, 0)) / 864e5, g = 2 * Math.PI / 365 * (n - 1 + .25), r = Math.PI / 180;
  const eq = 229.18 * (.000075 + .001868 * Math.cos(g) - .032077 * Math.sin(g) - .014615 * Math.cos(2 * g) - .040849 * Math.sin(2 * g));
  const dec = .006918 - .399912 * Math.cos(g) + .070257 * Math.sin(g) - .006758 * Math.cos(2 * g) + .000907 * Math.sin(2 * g) - .002697 * Math.cos(3 * g) + .00148 * Math.sin(3 * g);
  const ha = Math.acos(Math.cos(90.833 * r) / (Math.cos(lat * r) * Math.cos(dec)) - Math.tan(lat * r) * Math.tan(dec)) / r;
  return Math.round(720 - 4 * (lon - ha) - eq);
}
