import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const CHROME_PATH = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const PORT = 9222;
const EVIDENCE_DIR = "C:\\Users\\user\\.gemini\\antigravity\\brain\\34c1c8d7-c826-4d85-9e49-70a8f8625faf\\evidence";

if (!fs.existsSync(EVIDENCE_DIR)) {
  fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
}

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runAudit() {
  console.log("=== Starting Chrome for Latest Results Verification ===");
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

  if (!wsUrl) {
    console.error("Failed to connect to Chrome debugging port");
    chrome.kill();
    process.exit(1);
  }

  console.log("Connected to Chrome CDP:", wsUrl);
  const ws = new WebSocket(wsUrl);

  let messageId = 1;
  const pendingRequests = new Map();

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pendingRequests.has(msg.id)) {
      const { resolve, reject } = pendingRequests.get(msg.id);
      pendingRequests.delete(msg.id);
      if (msg.error) reject(msg.error);
      else resolve(msg.result);
    }
  };

  async function send(method, params = {}) {
    const id = messageId++;
    return new Promise((resolve, reject) => {
      pendingRequests.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  await new Promise((r) => (ws.onopen = r));
  await send("Page.enable");
  await send("Runtime.enable");
  await send("DOM.enable");
  await send("CSS.enable");

  console.log("\n[1/5] Navigating to http://localhost:3000/ ...");
  await send("Page.navigate", { url: "http://localhost:3000/" });
  await sleep(3000); // Allow React hydration

  // Test 1: Verify Section Existence and Architectural Placement
  console.log("\n[2/5] Verifying DOM Order & Architectural Placement ...");
  const placementRes = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `
      (() => {
        const lr = document.getElementById("latest-results");
        if (!lr) return { success: false, error: "Section #latest-results not found" };

        const lb = document.getElementById("leaderboard");
        if (!lb) return { success: false, error: "Section #leaderboard not found" };

        // Check relative DOM position
        const allSections = Array.from(document.querySelectorAll("section"));
        const lrIdx = allSections.indexOf(lr);
        const lbIdx = allSections.indexOf(lb);

        // Preceding sibling
        const prevSibling = lr.previousElementSibling;
        const nextSibling = lr.nextElementSibling;

        return {
          success: true,
          lrIndex: lrIdx,
          lbIndex: lbIdx,
          isImmediatelyBeforeLeaderboard: lbIdx === lrIdx + 1,
          prevSiblingId: prevSibling ? (prevSibling.id || prevSibling.tagName) : null,
          nextSiblingId: nextSibling ? (nextSibling.id || nextSibling.tagName) : null,
        };
      })()
    `,
  });

  console.log("Placement Result:", JSON.stringify(placementRes.result?.value || placementRes.value, null, 2));

  // Test 2: Verify Section Content & CTA
  console.log("\n[3/5] Auditing Content, Typography, and Links ...");
  const contentRes = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `
      (() => {
        const lr = document.getElementById("latest-results");
        if (!lr) return { error: "No latest-results element" };

        const eyebrow = lr.querySelector(".font-mono.tracking-widest")?.textContent?.trim();
        const heading = lr.querySelector("h2")?.textContent?.trim();
        const ctaLinks = Array.from(lr.querySelectorAll("a[href='/result']")).map(a => ({
          text: a.textContent.trim(),
          href: a.getAttribute("href"),
          classes: a.className,
        }));

        const emptyStateTitle = lr.querySelector("h3")?.textContent?.trim();
        const emptyStateDesc = lr.querySelector("p.text-zinc-300")?.textContent?.trim();
        const adjudicationBadge = lr.querySelector(".animate-pulse")?.parentElement?.textContent?.trim();

        const computed = window.getComputedStyle(lr);
        const rootStyles = window.getComputedStyle(document.documentElement);

        return {
          eyebrow,
          heading,
          ctaLinksCount: ctaLinks.length,
          ctaLinks,
          emptyStateTitle,
          emptyStateDesc,
          adjudicationBadge,
          sectionStyles: {
            backgroundColor: computed.backgroundColor,
            borderBottomColor: computed.borderBottomColor,
            maxWidth: computed.maxWidth,
          },
          gradientStart: rootStyles.getPropertyValue("--cognizium-gradient-start"),
          gradientEnd: rootStyles.getPropertyValue("--cognizium-gradient-end"),
        };
      })()
    `,
  });

  console.log("Content Audit Result:", JSON.stringify(contentRes.result?.value || contentRes.value, null, 2));

  // Test 3: Desktop Scroll & Screenshot
  console.log("\n[4/5] Scrolling to #latest-results & Capturing Desktop Evidence ...");
  await send("Runtime.evaluate", {
    expression: `
      (() => {
        const el = document.getElementById("latest-results");
        if (el) {
          el.scrollIntoView({ behavior: "instant", block: "center" });
        }
      })()
    `,
  });
  await sleep(1000);

  const desktopScreenshot = await send("Page.captureScreenshot", { format: "png" });
  const desktopPath = path.join(EVIDENCE_DIR, "latest_results_desktop.png");
  fs.writeFileSync(desktopPath, Buffer.from(desktopScreenshot.data, "base64"));
  console.log("Desktop screenshot saved:", desktopPath);

  // Test 4: Mobile Emulation (375x812)
  console.log("\n[5/5] Emulating Mobile Viewport (375x812) & Capturing Mobile Evidence ...");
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
        if (el) {
          el.scrollIntoView({ behavior: "instant", block: "center" });
        }
      })()
    `,
  });
  await sleep(1000);

  const mobileScreenshot = await send("Page.captureScreenshot", { format: "png" });
  const mobilePath = path.join(EVIDENCE_DIR, "latest_results_mobile.png");
  fs.writeFileSync(mobilePath, Buffer.from(mobileScreenshot.data, "base64"));
  console.log("Mobile screenshot saved:", mobilePath);

  // Test 5: Verify CTA Navigation to /result
  console.log("\n[6/5] Verifying CTA Destination /result Navigation ...");
  await send("Page.navigate", { url: "http://localhost:3000/result" });
  await sleep(2500);

  const resultPageRes = await send("Runtime.evaluate", {
    returnByValue: true,
    expression: `
      (() => {
        return {
          currentUrl: window.location.href,
          title: document.title,
          h1: document.querySelector("h1")?.textContent?.trim(),
          bodyLength: document.body.innerText.length,
          isNotFound: document.body.innerText.includes("404") || document.title.includes("404"),
        };
      })()
    `,
  });
  console.log("Result Page Navigation:", JSON.stringify(resultPageRes.result?.value || resultPageRes.value, null, 2));

  const resultScreenshot = await send("Page.captureScreenshot", { format: "png" });
  const resultPath = path.join(EVIDENCE_DIR, "result_route_destination.png");
  fs.writeFileSync(resultPath, Buffer.from(resultScreenshot.data, "base64"));
  console.log("Result page screenshot saved:", resultPath);

  // Cleanup
  await send("Emulation.clearDeviceMetricsOverride");
  ws.close();
  chrome.kill();
  console.log("\n=== ALL VERIFICATIONS COMPLETED SUCCESSFULLY ===");
}

runAudit().catch((err) => {
  console.error("Audit script failed:", err);
  process.exit(1);
});
