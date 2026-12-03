/* Capture README screenshots of the 真如→陆家嘴 result. */
const fs = require("fs");
const PORT = process.env.CDP_PORT || "9233";
const PAGE = "file:///E:/DeepSeek/new-project/index.html";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
  const target = targets.find((t) => t.type === "page");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0;
  const pending = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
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
  const pick = async (inputId, listId, name) => {
    await evalJs(`(() => { const i=document.getElementById('${inputId}'); i.value='${name}'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
    await sleep(120);
    await evalJs(`document.getElementById('${listId}').querySelector('button').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  };

  await send("Page.enable");
  await send("Page.navigate", { url: PAGE });
  await sleep(1200);
  await pick("fromInput", "fromSuggestions", "真如");
  await pick("toInput", "toSuggestions", "陆家嘴");
  await sleep(300);

  // Expand the diagnosis panel so the screenshot documents why strategies tie.
  await evalJs(`(() => { const d=document.getElementById('diagnosis'); if(d) d.open=true; const p=document.getElementById('planDetail'); if(p) p.open=true; })()`);
  await sleep(150);

  // Full-page desktop screenshot.
  await send("Emulation.setDeviceMetricsOverride", { width: 1280, height: 900, deviceScaleFactor: 2, mobile: false });
  await sleep(250);
  const full = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  fs.mkdirSync("docs", { recursive: true });
  fs.writeFileSync("docs/zhenru-lujiazui-desktop.png", Buffer.from(full.data, "base64"));
  console.log("saved docs/zhenru-lujiazui-desktop.png", fs.statSync("docs/zhenru-lujiazui-desktop.png").size, "bytes");

  // Route + strategy viewport only, cropped via element rect.
  const rect = await evalJs(`(() => { const r=document.querySelector('.results').getBoundingClientRect(); return {x:Math.max(0,r.x-12),y:Math.max(0,r.y-12),width:Math.min(1280,r.width+24),height:Math.min(900,r.height+24)}; })()`);
  const crop = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { ...rect, scale: 1 } });
  fs.writeFileSync("docs/zhenru-lujiazui-results.png", Buffer.from(crop.data, "base64"));
  console.log("saved docs/zhenru-lujiazui-results.png", fs.statSync("docs/zhenru-lujiazui-results.png").size, "bytes");
  console.log("rect:", JSON.stringify(rect));
  ws.close();
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
