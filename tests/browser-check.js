/* Headless browser verification via Chrome DevTools Protocol (no dependencies).
   Launch Chrome with --remote-debugging-port first; then `node tests/browser-check.js`. */
const fs = require("fs");

const PORT = process.env.CDP_PORT || "9222";
const PAGE = "file:///E:/DeepSeek/new-project/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  const target = targets.find((t) => t.type === "page");
  if (!target) throw new Error("no page target");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else if (msg.method === "Runtime.exceptionThrown") {
      errors.push(msg.params.exceptionDetails.text + " " + (msg.params.exceptionDetails.exception?.description || ""));
    } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
      errors.push("console: " + msg.params.args.map((a) => a.value || a.description).join(" "));
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const n = ++id;
    pending.set(n, { resolve, reject });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  const evalJs = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Page.navigate", { url: PAGE });
  await sleep(1500);

  console.log("title:", await evalJs("document.title"));
  console.log("stations:", await evalJs("window.METRO_DATA.stations.length"));
  console.log("empty placeholder:", await evalJs("document.getElementById('routeResult').innerText.trim()"));

  // Simulate typing a station name and picking a suggestion.
  await evalJs(`(() => {
    const i = document.getElementById('fromInput');
    i.value = '莘庄'; i.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(200);
  console.log("suggestions for 莘庄:", await evalJs("document.getElementById('fromSuggestions').innerText.trim().slice(0,80)"));
  await evalJs("document.getElementById('fromSuggestions').querySelector('button').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))");
  await evalJs(`(() => {
    const i = document.getElementById('toInput');
    i.value = '人民广场'; i.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await sleep(200);
  await evalJs("document.getElementById('toSuggestions').querySelector('button').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))");
  await sleep(300);

  console.log("\n--- route result ---\n" + await evalJs("document.getElementById('routeResult').innerText.trim()"));
  console.log("\n--- strategy note ---\n" + await evalJs("document.getElementById('strategyNote').innerText"));
  console.log("\n--- cards ---\n" + await evalJs("document.getElementById('strategyCards').innerText.trim()"));
  console.log("\n--- recommendation ---\n" + await evalJs("document.getElementById('recommend').innerText.trim()"));
  console.log("\n--- month table rows ---\n" + await evalJs("Array.from(document.querySelectorAll('#monthTable tbody tr')).map(r=>r.innerText).join(' | ')"));
  console.log("\n--- plan detail ---\n" + (await evalJs("document.getElementById('planDetail').hidden")) ? "(hidden)" : await evalJs("document.getElementById('planBody').innerText.slice(0,200)"));

  // Layout sanity at desktop and mobile widths.
  for (const w of [1280, 390]) {
    await send("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: w < 500 });
    await sleep(200);
    const m = await evalJs(`(() => {
      const p = document.querySelector('.page').getBoundingClientRect();
      const c = document.querySelector('.controls').getBoundingClientRect();
      const r = document.querySelector('.results').getBoundingClientRect();
      return { pageW: Math.round(p.width), scrollW: document.documentElement.scrollWidth,
        controls: [Math.round(c.x), Math.round(c.y), Math.round(c.width)],
        results: [Math.round(r.x), Math.round(r.y), Math.round(r.width)],
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
    })()`);
    console.log(`layout ${w}px:`, JSON.stringify(m));
  }
  await send("Emulation.clearDeviceMetricsOverride");

  // Contrast for key text/background pairs.
  const contrast = await evalJs(`(() => {
    const lum = (c) => { const [r,g,b] = c.match(/\\d+/g).slice(0,3).map(Number).map(v=>v/255)
      .map(v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)); return 0.2126*r+0.7152*g+0.0722*b; };
    const pair = (sel) => { const el=document.querySelector(sel); const s=getComputedStyle(el);
      let bg=s.backgroundColor, p=el.parentElement;
      while(bg==='rgba(0, 0, 0, 0)' && p){bg=getComputedStyle(p).backgroundColor;p=p.parentElement;}
      const a=lum(s.color), b=lum(bg); return {sel,color:s.color,bg,ratio:+((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)}; };
    return ['h1','.muted','.hint','.card-name','.foot','.fare-value'].map(pair);
  })()`);
  console.log("contrast:", JSON.stringify(contrast));

  await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }).then((r) =>
    fs.writeFileSync("tmp/browser-check.png", Buffer.from(r.data, "base64")));
  console.log("screenshot: tmp/browser-check.png");
  console.log("JS errors:", errors.length ? errors : "none");
  ws.close();
  if (errors.length) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
