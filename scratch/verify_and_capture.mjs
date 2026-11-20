import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9222;
const EVIDENCE_DIR = "C:\\Users\\user\\.gemini\\antigravity\\brain\\34c1c8d7-c826-4d85-9e49-70a8f8625faf\\evidence";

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
  await send("DOM.enable");

  console.log("Navigating to http://localhost:3000/ ...");
  await send("Page.navigate", { url: "http://localhost:3000/" });
  
  // Wait until #latest-results exists
  let found = false;
  for (let i = 0; i < 20; i++) {
    await sleep(1000);
    const checkRes = await send("Runtime.evaluate", {
      returnByValue: true,
      expression: `!!document.getElementById("latest-results")`,
    });
    if (checkRes.result?.value === true) {
      found = true;
      console.log(`Found #latest-results after ${i + 1} seconds!`);
      break;
    }
  }

  if (!found) {
    console.error("Timeout: #latest-results still not found");
  }

  // Check section details
  const details = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `
      (() => {
        const lr = document.getElementById("latest-results");
        if (!lr) return null;

        const lb = document.getElementById("leaderboard");
        const allSections = Array.from(document.querySelectorAll("section"));
        const lrIdx = allSections.indexOf(lr);
        const lbIdx = allSections.indexOf(lb);

        const eyebrow = lr.querySelector(".font-mono.tracking-widest")?.textContent?.trim();
        const heading = lr.querySelector("h2")?.textContent?.trim();
        const emptyStateTitle = lr.querySelector("h3")?.textContent?.trim();
        const emptyStateDesc = lr.querySelector("p.text-zinc-300")?.textContent?.trim();
        const adjudicationBadge = lr.querySelector(".animate-pulse")?.parentElement?.textContent?.trim();

        const ctaLinks = Array.from(lr.querySelectorAll("a[href='/result']")).map(a => ({
          text: a.textContent.trim(),
          href: a.getAttribute("href"),
          classes: a.className,
        }));

        const rect = lr.getBoundingClientRect();

        return {
          lrIdx,
          lbIdx,
          isDirectlyBeforeLeaderboard: lbIdx === lrIdx + 1,
          eyebrow,
          heading,
          emptyStateTitle,
          emptyStateDesc,
          adjudicationBadge,
          ctaLinks,
          rect: { top: rect.top, height: rect.height, width: rect.width },
        };
      })()
    `,
  });

  console.log("Section Details:", JSON.stringify(details.result?.value, null, 2));

  // Scroll to #latest-results and capture screenshot
  await send("Runtime.evaluate", {
    expression: `
      (() => {
        const el = document.getElementById("latest-results");
        if (el) el.scrollIntoView({ behavior: "instant", block: "center" });
      })()
    `,
  });
  await sleep(1000);

  const desktopScreenshot = await send("Page.captureScreenshot", { format: "png" });
  const desktopPath = path.join(EVIDENCE_DIR, "latest_results_desktop.png");
  fs.writeFileSync(desktopPath, Buffer.from(desktopScreenshot.data, "base64"));
  console.log("Desktop screenshot saved:", desktopPath);

  // Mobile screenshot
  await send("Emulation.setDeviceMetricsOverride", {
    width: 375,
    height: 812,
    deviceScaleFactor: 2,
    mobile: true,
  });

  await send("Runtime.evaluate", {
    expression: `
      (() => {
        const el = document.getElementById("latest-results");
        if (el) el.scrollIntoView({ behavior: "instant", block: "center" });
      })()
    `,
  });
  await sleep(1000);

  const mobileScreenshot = await send("Page.captureScreenshot", { format: "png" });
  const mobilePath = path.join(EVIDENCE_DIR, "latest_results_mobile.png");
  fs.writeFileSync(mobilePath, Buffer.from(mobileScreenshot.data, "base64"));
  console.log("Mobile screenshot saved:", mobilePath);

  ws.close();
  chrome.kill();
}

main().catch(console.error);
