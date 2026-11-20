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

  await send("Page.enable");
  await send("Runtime.enable");

  console.log("Navigating to http://localhost:3000/ ...");
  await send("Page.navigate", { url: "http://localhost:3000/" });
  await sleep(6000);

  // Inspect all custom elements or portals
  const portalInfo = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `
      (() => {
        const allCustom = Array.from(document.querySelectorAll("*")).filter(el => el.tagName.includes("-"));
        const customDetails = allCustom.map(el => {
          return {
            tag: el.tagName,
            id: el.id,
            className: el.className,
            hasShadow: !!el.shadowRoot,
            shadowText: el.shadowRoot ? el.shadowRoot.textContent.slice(0, 500) : null,
            shadowHtml: el.shadowRoot ? el.shadowRoot.innerHTML.slice(0, 500) : null,
          };
        });

        // Also check if main or any section exists in light DOM
        const bodyChildren = Array.from(document.body.children).map(c => ({
          tag: c.tagName,
          id: c.id,
          className: c.className,
          style: c.getAttribute("style"),
        }));

        return {
          customDetails,
          bodyChildren,
          bodyHtmlSlice: document.body.innerHTML.slice(0, 1000),
          title: document.title,
        };
      })()
    `,
  });

  console.log("DOM Inspection:", JSON.stringify(portalInfo.result?.value, null, 2));

  ws.close();
  chrome.kill();
}

main().catch(console.error);
