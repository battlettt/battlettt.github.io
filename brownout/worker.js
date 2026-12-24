// Runs one build of the database (WebAssembly) off the main thread.
// Messages in: {type:'load', url} once, then lab commands. Messages out:
// {kind, json} from the Go side (ready, snapshot, reply, inspect, harness).
importScripts('vendor/wasm_exec.js');

let ready = false;
const queue = [];

self.brownoutEmit = (kind, json) => {
  if (kind === 'ready') {
    ready = true;
    for (const m of queue.splice(0)) self.brownoutCmd(JSON.stringify(m));
  }
  postMessage({ kind, json });
};

async function load(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(url + ': HTTP ' + res.status);
    let buf = new Uint8Array(await res.arrayBuffer());
    // Builds ship gzipped. If the server already undid the gzip, use as is.
    if (buf[0] === 0x1f && buf[1] === 0x8b) {
      const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
      buf = new Uint8Array(await new Response(stream).arrayBuffer());
    }
    const go = new Go();
    const { instance } = await WebAssembly.instantiate(buf, go.importObject);
    go.run(instance);
  } catch (err) {
    postMessage({ kind: 'fatal', json: JSON.stringify({ error: String(err && err.message || err) }) });
  }
}

onmessage = (e) => {
  const m = e.data;
  if (m.type === 'load') { load(m.url); return; }
  if (!ready) { queue.push(m); return; }
  self.brownoutCmd(JSON.stringify(m));
};
