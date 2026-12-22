// FFmpeg.wasm (un solo hilo): codifica y decodifica en este equipo.
import create from '../../vendor/ffmpeg/ffmpeg-core.js';
let core, log = [], cur;
async function load(on) {
  if (core) return core; const r = await fetch(new URL('../../vendor/ffmpeg/ffmpeg-core.gz.bin', self.location.href)); if (!r.ok) throw new Error('ffmpeg-core ' + r.status); const total = +r.headers.get('content-length') || 0, rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (total) on(Math.min(1, got / total), 'load'); }
  const b = new Blob(parts), h = new Uint8Array(await b.slice(0, 2).arrayBuffer()), wasmBinary = h[0] === 0x1f && h[1] === 0x8b ? await new Response(b.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : await b.arrayBuffer();
  const url = URL.createObjectURL(new Blob([wasmBinary], { type: 'application/wasm' })), c = await create({ mainScriptUrlOrBlob: 'core#' + btoa(JSON.stringify({ wasmURL: url })) }); URL.revokeObjectURL(url); c.setLogger(({ message }) => { log.push(message); if (log.length > 60) log.shift(); if (cur?.dur) { const m = /time=(\d+):(\d+):([\d.]+)/.exec(message); if (m) cur.on(Math.min(.99, (m[1] * 3600 + m[2] * 60 + +m[3]) / cur.dur), 'run'); } else { const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(message); if (m && cur) cur.dur = m[1] * 3600 + m[2] * 60 + +m[3]; } }); return core = c;
}
onmessage = async ({ data: { id, op, args } }) => {
  if (!op) return; const on = (progress, msg) => postMessage({ id, progress, msg });
  try { const c = await load(on), { files, cmd, out, dur } = args; log = []; cur = { on, dur }; for (const [n, d] of files) c.FS.writeFile(n, d); on(0, 'run'); c.setTimeout(-1); c.exec(...cmd); const ret = c.ret; c.reset(); let data = null; try { data = c.FS.readFile(out); } catch { /* sin salida */ } for (const n of [...files.map(f => f[0]), out]) try { c.FS.unlink(n); } catch { /* ya no está */ } if (ret || !data?.length) throw new Error(log.filter(l => /error|invalid|no such|unsupported|could not/i.test(l)).slice(-1)[0] || log.slice(-1)[0] || 'ffmpeg ' + ret); postMessage({ id, out: data }, [data.buffer]); }
  catch (e) { postMessage({ id, error: e.message || String(e), name: e.name }); } finally { cur = null; }
};
