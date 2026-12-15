// Runs the Rust engine (wasm) off the main thread: solving, symmetry, antipodes, patterns.
let api = null;
const ready = (async () => {
  const mod = await import(/* @vite-ignore */ new URL('../engine/babel.js', import.meta.url).href);
  await mod.default({ module_or_path: new URL('../engine/babel_bg.wasm', import.meta.url).href });
  api = mod;
  const info = JSON.parse(api.init());
  return info;
})();

self.onmessage = async ({ data: { id, fn, args } }) => {
  try {
    await ready;
    if (fn === 'ready') return self.postMessage({ id, result: await ready });
    const out = api[fn](...args);
    self.postMessage({ id, result: typeof out === 'string' ? JSON.parse(out) : out });
  } catch (e) {
    self.postMessage({ id, error: String(e && e.message || e) });
  }
};
