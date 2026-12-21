// Exportación del historial en CSV y PDF.
import { csv, download } from './ui.js';
import { t } from './translations.js';
import { S, conv, data, ms, pct, speed, srvName, unit, when } from './state.js';
import { gameScore, grade, bloat } from './scoring.js';
import { newPdf } from './pdfkit.js';
const r2 = v => v == null ? '' : Math.round(v * 100) / 100, stamp = () => new Date().toLocaleDateString('en-CA');
export function exportCSV(list) {
  const H = [t('date'), t('time'), `${t('mDown')} (${unit()})`, `${t('mUp')} (${unit()})`, `${t('mPing')} (ms)`, `${t('mJitter')} (ms)`, `${t('mLoss')} (%)`, `${t('mLoaded')} (ms)`, `${t('mStab')} (%)`, `${t('mData')} (MB)`, t('server')];
  const f = `max-speed-test-${stamp()}.csv`; download(f, csv([H, ...list.map(r => { const d = new Date(r.at); return [d.toLocaleDateString('en-CA'), d.toLocaleTimeString('en-GB'), r.down ? r2(conv(r.down.avg)) : '', r.up ? r2(conv(r.up.avg)) : '', r2(r.ping), r2(r.jitter), r2(r.loss), r2(r.loaded), r2(r.stability), r2((r.bytes || 0) / 1e6), srvName(r.server)]; })]), 'text/csv;charset=utf-8'); return f;
}
export const resultRows = r => [[t('mDown'), r.down ? speed(r.down.avg) : t('notMeasured')], [`${t('mDown')} – ${t('mMax')}`, speed(r.down?.max)], [`${t('mDown')} – ${t('mSust')}`, speed(r.down?.sustained)], [t('mUp'), r.up ? speed(r.up.avg) : t('notMeasured')], [`${t('mUp')} – ${t('mMax')}`, speed(r.up?.max)], [`${t('mUp')} – ${t('mSust')}`, speed(r.up?.sustained)], [t('mPing'), ms(r.ping)], [t('mMin'), ms(r.pingMin)], [t('mJitter'), ms(r.jitter)], [t('mLoss'), r.loss == null ? t('notMeasured') : pct(r.loss)], [t('mLoaded'), ms(r.loaded)], [t('mBloat'), ms(bloat(r))], [t('mFailed'), pct(r.failed)], [t('mStab'), pct(r.stability)], [t('mData'), data(r.bytes || 0)], [t('mDur'), t('seconds', { n: Math.round(r.duration) })]];
export async function exportPDF(list, canvases = []) {
  const k = await newPdf(t('pdfTitle'), when(new Date().toISOString())), r = list[0];
  if (r) { const g = gameScore(r).score; k.h(`${when(r.at)} – ${srvName(r.server)}`); k.table([t('pdfItem'), t('pdfValue')], [...resultRows(r), [t('gameScoreT'), g == null ? '–' : `${g} / 100 (${t(grade(g))})`]], { right: [1] }); }
  canvases.forEach(c => c && k.image(c, 150));
  if (list.length > 1) { k.h(t('histTitle')); k.table([t('date'), t('mDown'), t('mUp'), t('mPing'), t('mJitter'), t('mLoss'), t('server')], list.slice(0, 200).map(r => [when(r.at, { dateStyle: 'short', timeStyle: 'short' }), speed(r.down?.avg), speed(r.up?.avg), ms(r.ping), ms(r.jitter), pct(r.loss), srvName(r.server)]), { right: [1, 2, 3, 4, 5] }); }
  k.text(t('howT'), { size: 8, color: [110, 100, 130] }); const f = `max-speed-test-${stamp()}.pdf`; k.save(f, t('footer')); return f;
}
