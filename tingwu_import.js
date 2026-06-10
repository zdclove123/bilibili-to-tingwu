// 通义听悟快速导入：只导入不等待转写（批量用）
const WebSocket = require("ws");

const CDN_URL = process.argv[2];
const CID = process.argv[3];
const TITLE = process.argv[4] || CID;

if (!CDN_URL || !CID) {
  console.error("Usage: node tingwu_import.js <CDN_URL> <CID> [title]");
  process.exit(1);
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ====== CDP Helpers ======
async function getPage(urlPattern) {
  const res = await fetch("http://127.0.0.1:9222/json");
  const pages = await res.json();
  return pages.find(p => p.url.includes(urlPattern));
}

function connectWS(wsUrl) {
  const ws = new WebSocket(wsUrl);
  const pending = new Map();
  ws.on("message", (data) => {
    const msg = JSON.parse(data.toString());
    if (msg.id !== undefined && pending.has(msg.id)) pending.get(msg.id)(msg);
  });
  function send(id, method, params = {}) {
    return new Promise((resolve) => {
      pending.set(id, resolve);
      ws.send(JSON.stringify({ id, method, params }));
    });
  }
  return { ws, send, pending };
}

function clickTextExpr(text) {
  return `(()=>{const a=document.querySelectorAll('*');let b=null,c=1/0;for(const e of a){const t=e.textContent.trim();if(t==='${text}'&&e.offsetParent!==null){const s=e.querySelectorAll('*').length;if(s<c){c=s;b=e}}}if(b){b.click();return'ok'}return'no'})()`;
}

// ====== Import Only (no wait, no extract) ======
async function importVideo() {
  await fetch("http://127.0.0.1:9222/json/new?https://tingwu.aliyun.com/home", { method: "PUT" });
  await sleep(2500);

  const page = await getPage("tingwu.aliyun.com/home");
  if (!page) throw new Error("No tingwu home page");

  const { ws, send } = connectWS(page.webSocketDebuggerUrl);
  await new Promise(r => ws.on("open", r));

  let id = 1;
  await send(id++, "Runtime.enable");
  await sleep(1500);

  // 点击 播客链接转写
  const r1 = await send(id++, "Runtime.evaluate", { expression: clickTextExpr('播客链接转写'), returnByValue: true });
  console.log("  btn:", r1.result?.result?.value);
  await sleep(2000);

  // 填入CDN链接
  const r2 = await send(id++, "Runtime.evaluate", {
    expression: `(()=>{const ts=document.querySelectorAll('textarea');for(const t of ts){if(t.offsetParent!==null){var ns=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set;ns.call(t,\`${CDN_URL}\`);t.dispatchEvent(new Event('input',{bubbles:true}));t.dispatchEvent(new Event('change',{bubbles:true}));return'ok '+t.value.length}}return'no'})()`,
    returnByValue: true
  });
  console.log("  fill:", r2.result?.result?.value);
  await sleep(800);

  // 点击 开始解析
  const r3 = await send(id++, "Runtime.evaluate", { expression: clickTextExpr('开始解析'), returnByValue: true });
  console.log("  parse:", r3.result?.result?.value);
  await sleep(3000);

  // 点击 开始转写
  const r4 = await send(id++, "Runtime.evaluate", { expression: clickTextExpr('开始转写'), returnByValue: true });
  console.log("  trans:", r4.result?.result?.value);

  ws.close();
  return true;
}

// ====== Main ======
async function main() {
  console.log(`[import] ${TITLE} (${CID})`);
  try {
    await importVideo();
    console.log(`  ✓ submitted`);
  } catch (e) {
    console.error(`  ✗ FAIL: ${e.message}`);
    process.exit(1);
  }
}

main();
