/* SOLO Phase 0 spike — Python in a Web Worker (throw-away).
   Messages out: {type:'ready'} {type:'out', text} {type:'done', ms} {type:'error', text} */
const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const CAP = 100 * 1024; // 100 KB of output per run
import { loadPyodide } from 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs';

let sent = 0, cut = false;
function emit(text) {
  if (cut) return;
  if (sent + text.length > CAP) {
    postMessage({ type: 'out', text: text.slice(0, CAP - sent) });
    postMessage({ type: 'out', text: '\n(output cut off at 100 KB)\n' });
    sent = CAP; cut = true;
    return;
  }
  sent += text.length;
  postMessage({ type: 'out', text });
}

const ready = loadPyodide({ indexURL: PYODIDE }).then((py) => {
  py.setStdout({ batched: (s) => emit(s + '\n') });
  py.setStderr({ batched: (s) => emit(s + '\n') });
  postMessage({ type: 'ready' });
  return py;
});

onmessage = async (e) => {
  const py = await ready;
  sent = 0; cut = false;
  const t = performance.now();
  try {
    await py.runPythonAsync(String(e.data.code || ''));
    postMessage({ type: 'done', ms: Math.round(performance.now() - t) });
  } catch (err) {
    // Keep the readable end of the traceback.
    const lines = String((err && err.message) || err).trim().split('\n');
    postMessage({ type: 'error', text: lines.slice(-4).join('\n') });
  }
};
