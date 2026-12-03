/* Headless CDP check for fare-zone-aware route selection. */
const PORT = process.env.CDP_PORT || "9231";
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
  const pick = async (inputId, listId, name) => {
    await evalJs(`(() => { const i=document.getElementById('${inputId}'); i.value='${name}'; i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
    await sleep(120);
    await evalJs(`document.getElementById('${listId}').querySelector('button').dispatchEvent(new MouseEvent('mousedown',{bubbles:true}))`);
  };

  await send("Runtime.enable");
  await send("Page.enable");
  await send("Page.navigate", { url: PAGE });
  await sleep(1200);
  await pick("fromInput", "fromSuggestions", "真如");
  await pick("toInput", "toSuggestions", "陆家嘴");
  await sleep(250);

  const result = await evalJs(`(() => {
    const r = document.getElementById('routeResult');
    return {
      text: r.innerText,
      fare: document.querySelector('#routeResult .fare-value')?.textContent,
      kv: Array.from(document.querySelectorAll('#routeResult .kv dt')).map((dt,i)=>dt.textContent+': '+document.querySelectorAll('#routeResult .kv dd')[i].textContent),
      cards: document.getElementById('strategyCards').innerText
    };
  })()`);
  console.log("--- 真如→陆家嘴 route ---\n" + result.text);
  console.log("fare:", result.fare);
  console.log("kv:", JSON.stringify(result.kv, null, 1));

  const expected = {
    fare: result.fare === "¥5",
    direct: result.text.includes("直达"),
    line14: result.kv.some((k) => k.includes("14号线") && !k.includes("→")),
    tradeoff: result.text.includes("少换乘") || result.text.includes("最短路径"),
    noUndefined: !result.text.includes("undefined"),
    best: result.cards.includes("¥2340") || result.cards.includes("¥2339")
  };
  console.log("assertions:", JSON.stringify(expected));
  console.log("JS errors:", errors.length ? errors : "none");
  await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false }).then((r) =>
    require("fs").writeFileSync("tmp/route-check.png", Buffer.from(r.data, "base64")));
  ws.close();
  if (errors.length || Object.values(expected).some((v) => !v)) process.exitCode = 1;
}
main().catch((e) => { console.error(e); process.exitCode = 1; });
