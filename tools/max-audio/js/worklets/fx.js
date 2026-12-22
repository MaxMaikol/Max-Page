// Dinámica en tiempo real. Usa exactamente los mismos núcleos que la exportación.
import { Comp, Limiter, Gate } from '../workers/dspfx.js';
for (const [n, K] of [['max-comp', Comp], ['max-limiter', Limiter], ['max-gate', Gate]]) registerProcessor(n, class extends AudioWorkletProcessor {
  constructor(o) { super(); this.k = new K(sampleRate); this.k.set(o.processorOptions); this.port.onmessage = e => this.k.set(e.data); this.z = [new Float32Array(128), new Float32Array(128)]; }
  process([i], [o]) { const I = i.length ? i : this.z.slice(0, o.length); while (I.length < o.length) I.push(I[0]); this.k.run(I.slice(0, o.length), o, o[0].length); return true; }
});
