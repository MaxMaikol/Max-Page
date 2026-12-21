// Ejecuta la medición fuera del hilo principal para que las animaciones no la alteren.
import { runTest } from './speedtest.js';
onmessage = async ({ data }) => {
  try { postMessage({ type: 'done', result: await runTest(data, postMessage, new AbortController().signal) }); } catch (e) { postMessage({ type: 'error', message: e.message, stop: e.name === 'StopError' }); }
};
