import { spawn } from "node:child_process";

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9222;

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const chrome = spawn(
    CHROME_PATH,
    [
      `--remote-debugging-port=${PORT}`,
      "--headless=new",
      "--disable-gpu",
      "--window-size=1440,900",
      "--no-first-run",
      "--no-default-browser-check",
      "about:blank",
    ],
    { stdio: "ignore" }
  );

  let wsUrl = null;
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (res.ok) {
        const list = await res.json();
        const page = list.find((t) => t.type === "page");
        if (page?.webSocketDebuggerUrl) {
          wsUrl = page.webSocketDebuggerUrl;
          break;
        }
      }
    } catch {}
    await sleep(200);
  }

  const ws = new WebSocket(wsUrl);
  await new Promise((r) => (ws.onopen = r));

  const consoleLogs = [];
  const errors = [];

  let id = 1;
  const send = (method, params = {}) =>
    new Promise((resolve) => {
      const curId = id++;
      const handler = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id === curId) {
          ws.removeEventListener("message", handler);
          resolve(msg.result);
        }
      };
      ws.addEventListener("message", handler);
      ws.send(JSON.stringify({ id: curId, method, params }));
    });

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.method === "Runtime.consoleAPICalled") {
      consoleLogs.push(msg.params);
    }
    if (msg.method === "Runtime.exceptionThrown") {
      errors.push(msg.params);
    }
  };

  await send("Page.enable");
  await send("Runtime.enable");

  console.log("Navigating to http://localhost:3000/ ...");
  await send("Page.navigate", { url: "http://localhost:3000/" });
  await sleep(4000);

  console.log("=== EXCEPTIONS THROWN ===");
  for (const err of errors) {
    console.log(JSON.stringify(err.exceptionDetails, null, 2));
  }

  console.log("\n=== CONSOLE ERRORS ===");
  for (const log of consoleLogs) {
    if (log.type === "error" || log.type === "warning") {
      console.log(`[${log.type}]`, log.args?.map((a) => a.value || a.description).join(" "));
    }
  }

  // Inspect the nextjs error overlay
  const overlayText = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `
      (() => {
        const p = document.querySelector("nextjs-portal");
        if (p && p.shadowRoot) {
          return p.shadowRoot.innerText;
        }
        return "No nextjs-portal found";
      })()
    `,
  });
  console.log("\n=== OVERLAY TEXT ===");
  console.log(overlayText.result?.value);

  ws.close();
  chrome.kill();
}

main().catch(console.error);
