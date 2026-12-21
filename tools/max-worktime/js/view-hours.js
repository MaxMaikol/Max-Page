// Registro de horas: calendario, lista, formulario y horarios recurrentes.
import { $, $$, esc, icon, dialog, ask, toast, uid } from './ui.js';
import { t } from './translations.js';
import { S, hours, hrs, num, fday, fdate, lower, todayIL, saveItems, removeItem, wname } from './state.js';
import { ABSENCES, analyzeHours, expandSchedule, interval, monthDays, validateEntry, weekStart, CATS } from './calculations.js';
import { addDays, dow, hebrewLabel, holidayAt } from './holidays.js';
import { monthNav, bindMonth, ui } from './app.js';

let mode = 'month', week = '';
const COLS = { reg: 'var(--s1)', ot1: 'var(--s2)', ot2: 'var(--s2)', rest: 'var(--s3)', restOt1: 'var(--s3)', restOt2: 'var(--s3)' };
const bar = o => `<span class="bar" aria-hidden="true">${CATS.filter(c => o[c]).map(c => `<i style="flex:${o[c]};background:${COLS[c]}"></i>`).join('')}</span>`;
export const holLabel = d => { const h = holidayAt(d, S.profile); return h ? h.name || t(h.key) : ''; };

function dayCell(d) {
  const o = hours().days.get(d), es = S.entries.filter(e => e.date === d), ab = es.filter(e => e.type !== 'work'), hol = holLabel(d), rest = dow(d) === +S.profile.restDay || hol;
  return `<button type="button" class="day ${rest ? 'rest' : ''} ${d === todayIL() ? 'now' : ''}" data-day="${d}" aria-label="${esc([fday(d), hol, o && hrs(o.total), ...ab.map(e => t(e.type))].filter(Boolean).join(', '))}"><span class="n">${+d.slice(8)}<small>${esc(mode === 'week' ? fdate(d, { weekday: 'long' }) : hebrewLabel(d).split(' ')[0])}</small></span>${hol ? `<span class="hol">${esc(hol)}</span>` : ''}${ab.map(e => `<span class="ab">${esc(t(e.type))}</span>`).join('')}${mode === 'week' ? es.filter(e => e.type === 'work').map(e => `<span class="small"><bdi>${e.start} – ${e.end}</bdi></span>`).join('') : ''}${o ? `<span class="h"><bdi>${hrs(o.total)}</bdi></span>${bar(o)}` : ''}</button>`;
}
export function entryDialog(e, { fresh = false, error = '', done } = {}) {
  const m = { id: e.id || uid(), type: 'work', start: '', end: '', breaks: [], note: '', fraction: 1, breaksPaid: undefined, ...structuredClone(e) };
  const types = ['work', ...ABSENCES];
  const draw = d => {
    const w = m.type === 'work';
    $('.db', d).innerHTML = `<form novalidate class="stack"><div class="grid g2"><label class="f"><span>${esc(t('type'))}</span><select name="type">${types.map(x => `<option value="${x}" ${x === m.type ? 'selected' : ''}>${esc(t(x))}</option>`).join('')}</select></label><label class="f"><span>${esc(t('date'))}</span><input type="date" name="date" value="${esc(m.date)}" required></label></div>
    ${w ? `<div class="grid g2"><label class="f"><span>${esc(t('start'))}</span><input type="time" name="start" value="${esc(m.start)}" required></label><label class="f"><span>${esc(t('end'))}</span><input type="time" name="end" value="${esc(m.end)}" required></label></div>
    <fieldset><legend style="font-size:14px">${esc(t('breaks'))}</legend>${m.breaks.map((b, i) => `<div class="brk"><label class="f"><span>${esc(t('breakMin'))}</span><input type="number" min="0" max="600" step="1" inputmode="numeric" data-bm="${i}" value="${b.min ?? ''}"></label><label class="f"><span>${esc(t('breakStart'))}</span><input type="time" data-bs="${i}" value="${esc(b.start || '')}"></label><button type="button" class="btn sm ico" style="height:44px" data-bx="${i}" aria-label="${esc(t('delete'))}">${icon('x')}</button></div>`).join('')}<div class="row"><button type="button" class="btn sm" data-ba>${icon('plus')}${esc(t('breakAdd'))}</button><label class="chk"><input type="checkbox" name="paid" ${(m.breaksPaid ?? S.profile.breaksPaid) ? 'checked' : ''}><span>${esc(t('breaksPaid'))}</span></label></div></fieldset>` : `<label class="f"><span>${esc(t('fraction'))}</span><select name="fraction"><option value="1">${esc(t('fullDay'))}</option><option value="0.5" ${+m.fraction === .5 ? 'selected' : ''}>${esc(t('halfDay'))}</option></select></label>`}
    <label class="f"><span>${esc(t('note'))}</span><input name="note" maxlength="200" value="${esc(m.note)}"></label><div data-pv></div><p class="err" role="alert" data-err></p></form>`;
    refresh(d);
  };
  const refresh = (d, show = false) => {
    const err = validateEntry(m, S.entries), pv = $('[data-pv]', d); $('[data-err]', d).textContent = show && err ? t(err) : '';
    if (m.type !== 'work' || err) { pv.innerHTML = ''; return err; }
    const o = analyzeHours([...S.entries.filter(x => x.id !== m.id), m], S.profile).days.get(m.date);
    pv.innerHTML = `<div class="preview"><div class="ph"><strong>${esc(t('preview'))}</strong><strong><bdi>${hrs(o.total)}</bdi></strong></div>${bar(o)}<p class="small muted" style="margin-top:9px">${CATS.filter(c => o[c]).map(c => `${esc(t(c))}: <bdi>${hrs(o[c])}</bdi>`).join(' · ')}${interval(m).next ? `<br>${esc(t('nextDay'))}` : ''}</p></div>`;
    return null;
  };
  const d = dialog({
    title: fresh ? t('addEntry') : t('edit'), body: '', foot: `${fresh ? '' : `<button class="btn danger" data-del>${icon('trash')}${esc(t('delete'))}</button><span class="grow"></span>`}<button class="btn" data-x>${esc(t('cancel'))}</button><button class="btn pri" data-save>${esc(t('save'))}</button>`,
    onOpen: d => {
      draw(d); if (error) $('[data-err]', d).textContent = t(error);
      d.addEventListener('input', ev => { const x = ev.target; if (x.name === 'paid') m.breaksPaid = x.checked; else if (x.name === 'fraction') m.fraction = +x.value; else if (x.name && x.name !== 'type') m[x.name] = x.value; if (x.dataset.bm) m.breaks[x.dataset.bm].min = x.value === '' ? 0 : +x.value; if (x.dataset.bs) m.breaks[x.dataset.bs].start = x.value; refresh(d); });
      d.addEventListener('change', ev => { if (ev.target.name === 'type') { m.type = ev.target.value; draw(d); } });
      d.addEventListener('click', async ev => {
        const b = ev.target.closest('button'); if (!b) return;
        if ('ba' in b.dataset) { m.breaks.push({ min: 30, start: '' }); draw(d); } if (b.dataset.bx) { m.breaks.splice(b.dataset.bx, 1); draw(d); }
        if ('save' in b.dataset) { if (refresh(d, true)) { $('[data-err]', d).scrollIntoView({ block: 'nearest' }); return; } if (m.type === 'work') { m.breaks = m.breaks.filter(x => +x.min > 0); delete m.fraction; } else { delete m.start; delete m.end; delete m.breaks; delete m.breaksPaid; } d.close(); await saveItems('entries', m); await done?.(); toast(t('saved'), 'ok'); }
        if ('del' in b.dataset && await ask(t('delQ'), { yes: t('delete') })) { d.close(); await removeItem('entries', m.id); toast(t('deleted')); }
      });
      $('form', d).addEventListener('submit', ev => { ev.preventDefault(); $('[data-save]', d).click(); });
    }
  });
  d.addEventListener('submit', ev => ev.preventDefault());
}
function dayDialog(day) {
  const es = S.entries.filter(e => e.date === day); if (!es.length) return entryDialog({ date: day }, { fresh: true });
  const d = dialog({ title: fday(day), body: `<ul class="list">${es.map(e => `<li><span class="grow">${esc(t(e.type))}${e.type === 'work' ? ` · <bdi>${e.start} – ${e.end}</bdi>` : ''}${e.note ? `<br><span class="muted small">${esc(e.note)}</span>` : ''}</span><button class="btn sm" data-e="${e.id}">${icon('edit')}${esc(t('edit'))}</button></li>`).join('')}</ul>`, foot: `<button class="btn pri" data-n>${icon('plus')}${esc(t('addEntry'))}</button>` });
  d.addEventListener('click', ev => { const b = ev.target.closest('[data-e],[data-n]'); if (!b) return; d.close(); b.dataset.e ? entryDialog(S.entries.find(x => x.id === b.dataset.e)) : entryDialog({ date: day }, { fresh: true }); });
}
function schedDialog(s) {
  const m = { id: uid(), name: '', weekdays: [0, 1, 2, 3, 4], start: '08:00', end: '16:30', breakMin: 30, from: '', to: '', skipHolidays: true, ...structuredClone(s || {}) };
  const d = dialog({ title: s ? t('edit') : t('schedNew'), foot: `${s ? `<button class="btn danger" data-del>${esc(t('delete'))}</button><span class="grow"></span>` : ''}<button class="btn" data-x>${esc(t('cancel'))}</button><button class="btn pri" data-save>${esc(t('save'))}</button>`, body: `<form class="stack" novalidate><label class="f"><span>${esc(t('name'))}</span><input name="name" maxlength="60" value="${esc(m.name)}"></label><fieldset><legend style="font-size:14px">${esc(t('weekdays'))}</legend><div class="wds">${[0, 1, 2, 3, 4, 5, 6].map(i => `<label><input type="checkbox" name="wd" value="${i}" ${m.weekdays.includes(i) ? 'checked' : ''}><span>${esc(wname(i))}</span></label>`).join('')}</div></fieldset><div class="grid g3"><label class="f"><span>${esc(t('start'))}</span><input type="time" name="start" value="${m.start}"></label><label class="f"><span>${esc(t('end'))}</span><input type="time" name="end" value="${m.end}"></label><label class="f"><span>${esc(t('breakMin'))}</span><input type="number" min="0" max="600" name="breakMin" value="${m.breakMin}"></label></div><div class="grid g2"><label class="f"><span>${esc(t('from'))}</span><input type="date" name="from" value="${m.from}"></label><label class="f"><span>${esc(t('until'))}</span><input type="date" name="to" value="${m.to}"></label></div><label class="chk"><input type="checkbox" name="skipHolidays" ${m.skipHolidays ? 'checked' : ''}><span>${esc(t('skipHol'))}</span></label><p class="err" role="alert" data-err></p></form>` });
  const save = async () => {
    const f = new FormData($('form', d)); Object.assign(m, { name: f.get('name').trim(), weekdays: f.getAll('wd').map(Number), start: f.get('start'), end: f.get('end'), breakMin: +f.get('breakMin') || 0, from: f.get('from'), to: f.get('to'), skipHolidays: f.has('skipHolidays') });
    const err = !m.name ? 'vRequired' : !m.weekdays.length ? 'vWeekdays' : m.from && m.to && m.to < m.from ? 'vRange' : validateEntry({ id: 'x', date: '2026-01-05', type: 'work', start: m.start, end: m.end, breaks: [{ min: m.breakMin }] }, []);
    if (err) return $('[data-err]', d).textContent = (err === 'vRequired' ? t('name') + ': ' : '') + t(err); d.close(); await saveItems('schedules', m); toast(t('saved'), 'ok');
  };
  $('form', d).onsubmit = e => { e.preventDefault(); save(); }; $('[data-save]', d).onclick = save;
  $('[data-del]', d)?.addEventListener('click', async () => { if (await ask(t('schedDelQ'), { yes: t('delete') })) { d.close(); await removeItem('schedules', m.id); } });
}
export default {
  icon: 'clock', label: 'navHours',
  async render(el) {
    const td = todayIL(), P = S.profile, ds = monthDays(S.month); if (!week || !week.startsWith(S.month) && !addDays(week, 6).startsWith(S.month)) week = weekStart(td.startsWith(S.month) ? td : ds[0], P);
    const first = dow(ds[0]), W = hours().weekly.get(weekStart(week, P)), es = S.entries.filter(e => e.date.startsWith(S.month)).sort((a, b) => (a.date + (a.start || '')) < (b.date + (b.start || '')) ? -1 : 1);
    const weeks = [...hours().weekly].filter(([w]) => w <= ds.at(-1) && addDays(w, 6) >= ds[0]).sort();
    el.innerHTML = `<div class="head"><div><h1>${esc(t('hoursTitle'))}</h1><p>${esc(t('hoursIntro'))}</p></div>${monthNav()}</div>
    <section class="panel"><div class="ph"><div class="seg" role="group">${['month', 'week', 'list'].map(k => `<button aria-pressed="${mode === k}" data-mode="${k}">${esc(t({ month: 'vMonth', week: 'vWeek', list: 'vList' }[k]))}</button>`).join('')}</div>${mode === 'week' ? `<div class="monthnav"><button class="btn sm ico" data-w="-7" aria-label="${esc(t('prev'))}">${icon('left', 'flip')}</button><span class="small">${esc(fdate(week, { day: 'numeric', month: 'short' }))} – ${esc(fdate(addDays(week, 6), { day: 'numeric', month: 'short' }))}</span><button class="btn sm ico" data-w="7" aria-label="${esc(t('next'))}">${icon('right', 'flip')}</button></div>` : ''}<button class="btn pri" data-new>${icon('plus')}${esc(t('addEntry'))}</button></div>
    ${mode === 'list' ? (es.length ? `<div class="tblw"><table><thead><tr><th>${esc(t('date'))}</th><th>${esc(t('type'))}</th><th>${esc(t('start'))} – ${esc(t('end'))}</th><th class="r">${esc(t('breaks'))}</th><th class="r">${esc(t('hoursTot'))}</th><th>${esc(t('note'))}</th><th></th></tr></thead><tbody>${es.map(e => { const iv = e.type === 'work' && interval(e), b = (e.breaks || []).reduce((s, x) => s + +x.min, 0); return `<tr><td class="nowrap">${esc(fday(e.date))}</td><td>${esc(t(e.type))}</td><td><bdi>${iv ? e.start + ' – ' + e.end : ''}</bdi></td><td class="r">${iv && b ? b + '′' : ''}</td><td class="r"><bdi>${iv ? hrs(iv.e - iv.s - ((e.breaksPaid ?? P.breaksPaid) ? 0 : b)) : ''}</bdi></td><td class="small muted">${esc(e.note || '')}</td><td class="r"><button class="btn sm ico" data-edit="${e.id}" aria-label="${esc(t('edit'))}">${icon('edit')}</button> <button class="btn sm ico" data-rm="${e.id}" aria-label="${esc(t('delete'))}">${icon('trash')}</button></td></tr>`; }).join('')}</tbody></table></div>` : `<div class="empty">${icon('clock')}<p>${esc(t('noEntries'))}</p></div>`)
      : `<div class="cal ${mode === 'week' ? 'week' : ''}">${[0, 1, 2, 3, 4, 5, 6].map(i => `<span class="wd">${esc(wname(mode === 'week' ? (dow(week) + i) % 7 : i))}</span>`).join('')}${mode === 'week' ? Array.from({ length: 7 }, (_, i) => dayCell(addDays(week, i))).join('') : '<span></span>'.repeat(first) + ds.map(dayCell).join('')}</div>`}
    <div class="legend" style="margin-top:14px">${[['reg', 'gReg'], ['ot1', 'gOt'], ['rest', 'gRest']].map(([c, l]) => `<span><i style="background:${COLS[c]}"></i>${esc(t(l))}</span>`).join('')}</div>
    ${weeks.length ? `<div class="stack" style="margin-top:12px">${weeks.map(([w, x]) => `<p class="small muted">${esc(fdate(w, { day: 'numeric', month: 'short' }))} – ${esc(fdate(addDays(w, 6), { day: 'numeric', month: 'short' }))} · ${esc(t('weekTot', { h: hrs(x.total), o: hrs(x.ot) }))} ${x.over ? `<span class="tag warn">${esc(t('weekOver'))}</span>` : ''}</p>`).join('')}</div>` : ''}</section>
    <section class="panel" style="margin-top:16px"><div class="ph"><h2>${esc(t('schedules'))}</h2><button class="btn sm" data-sn>${icon('plus')}${esc(t('schedNew'))}</button></div>${S.schedules.length ? `<ul class="list">${S.schedules.map(s => `<li><span class="grow"><strong>${esc(s.name)}</strong><br><span class="small muted"><bdi>${s.start} – ${s.end}</bdi> · ${s.weekdays.map(i => esc(wname(i))).join(', ')}</span></span><button class="btn sm" data-sa="${s.id}">${icon('repeat')}${esc(t('schedApply', { m: lower(S.month) }))}</button><button class="btn sm ico" data-se="${s.id}" aria-label="${esc(t('edit'))}">${icon('edit')}</button></li>`).join('')}</ul>` : `<p class="muted">${esc(t('schedNone'))}</p>`}</section>`;
    bindMonth(el);
    el.onclick = async ev => {
      const b = ev.target.closest('button'); if (!b) return; const x = b.dataset;
      if (x.mode) { mode = x.mode; ui.paint(true); } if (x.w) { week = addDays(week, +x.w); S.month = addDays(week, 3).slice(0, 7); ui.paint(true); }
      if (x.day) dayDialog(x.day); if ('new' in x) entryDialog({ date: td.startsWith(S.month) ? td : ds[0] }, { fresh: true }); if (x.edit) entryDialog(S.entries.find(e => e.id === x.edit));
      if (x.rm && await ask(t('delQ'), { yes: t('delete') })) { await removeItem('entries', x.rm); toast(t('deleted')); }
      if ('sn' in x) schedDialog(); if (x.se) schedDialog(S.schedules.find(s => s.id === x.se));
      if (x.sa) { const r = expandSchedule(S.schedules.find(s => s.id === x.sa), S.month, S.entries, P, uid); if (r.add.length) await saveItems('entries', r.add); toast(t('schedDone', { n: r.add.length, s: r.skipped.length }), r.add.length ? 'ok' : 'warn'); }
    };
  }
};
