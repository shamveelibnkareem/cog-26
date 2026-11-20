async function main() {
  const res = await fetch("http://127.0.0.1:9222/json/list");
  const list = await res.json();
  const page = list.find((t) => t.type === "page");
  if (!page) {
    console.log("No page found");
    return;
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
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

  const errRes = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `
      (() => {
        const portal = document.querySelector("nextjs-portal");
        if (portal && portal.shadowRoot) {
          return {
            shadowHtml: portal.shadowRoot.innerHTML,
            text: portal.shadowRoot.textContent,
          };
        }
        return {
          bodyText: document.body.innerText.slice(0, 1000),
          title: document.title,
        };
      })()
    `,
  });

  console.log("Error details:", JSON.stringify(errRes.result?.value, null, 2));
  ws.close();
}

main().catch(console.error);
