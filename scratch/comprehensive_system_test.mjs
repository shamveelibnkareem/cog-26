const ALLOWED_YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
]);

const ALLOWED_INSTAGRAM_HOSTS = new Set([
  "instagram.com",
  "www.instagram.com",
  "m.instagram.com",
]);

function isDisallowedOrPrivateHost(hostname) {
  const host = hostname.toLowerCase().trim();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const oct1 = parseInt(ipv4Match[1], 10);
    const oct2 = parseInt(ipv4Match[2], 10);
    if (oct1 === 10) return true;
    if (oct1 === 127) return true;
    if (oct1 === 169 && oct2 === 254) return true;
    if (oct1 === 172 && oct2 >= 16 && oct2 <= 31) return true;
    if (oct1 === 192 && oct2 === 168) return true;
    if (oct1 === 0) return true;
  }
  return false;
}

function parseMediaUrl(inputUrl) {
  if (!inputUrl || typeof inputUrl !== "string") {
    return { success: false, error: "Please provide a valid URL string." };
  }
  const trimmed = inputUrl.trim();
  let parsedUrl;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    return { success: false, error: "Invalid URL structure. Ensure it begins with https://" };
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return { success: false, error: "Only HTTP and HTTPS URLs are permitted." };
  }
  if (parsedUrl.username || parsedUrl.password) {
    return { success: false, error: "Credentials in URL are strictly prohibited." };
  }
  const host = parsedUrl.hostname.toLowerCase();
  if (isDisallowedOrPrivateHost(host)) {
    return { success: false, error: "Access to private or local network hosts is blocked." };
  }
  if (ALLOWED_YOUTUBE_HOSTS.has(host)) {
    let videoId = "";
    let isShort = false;
    if (host === "youtu.be") {
      videoId = parsedUrl.pathname.replace(/^\/+/, "").split("/")[0] || "";
    } else if (parsedUrl.pathname.startsWith("/shorts/")) {
      videoId = parsedUrl.pathname.replace(/^\/shorts\/+/, "").split("/")[0] || "";
      isShort = true;
    } else if (parsedUrl.pathname.startsWith("/embed/")) {
      videoId = parsedUrl.pathname.replace(/^\/embed\/+/, "").split("/")[0] || "";
    } else if (parsedUrl.pathname === "/watch") {
      videoId = parsedUrl.searchParams.get("v") || "";
    }
    videoId = videoId.trim();
    if (!videoId || !/^[a-zA-Z0-9_-]{6,16}$/.test(videoId)) {
      return { success: false, error: "Could not extract a valid YouTube video ID from the provided URL." };
    }
    const canonicalUrl = isShort 
      ? `https://www.youtube.com/shorts/${videoId}` 
      : `https://www.youtube.com/watch?v=${videoId}`;
    const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}`;
    return {
      success: true,
      data: {
        platform: "youtube",
        mediaType: isShort ? "short" : "video",
        platformId: videoId,
        canonicalUrl,
        defaultDestination: isShort ? "moments_in_motion" : "beyond_the_frame",
        embedUrl,
      },
    };
  }
  if (ALLOWED_INSTAGRAM_HOSTS.has(host)) {
    const pathParts = parsedUrl.pathname.split("/").filter(Boolean);
    if (pathParts.length < 2) {
      return { success: false, error: "Please provide a link to an Instagram Reel or Post (/reel/{code} or /p/{code})." };
    }
    const segment = pathParts[0].toLowerCase();
    const shortcode = pathParts[1];
    if (!["reel", "reels", "p", "tv"].includes(segment)) {
      return { success: false, error: "Unsupported Instagram URL format. Expected /reel/{code} or /p/{code}." };
    }
    if (!shortcode || !/^[a-zA-Z0-9_-]{5,30}$/.test(shortcode)) {
      return { success: false, error: "Invalid Instagram shortcode extracted from URL." };
    }
    const canonicalUrl = `https://www.instagram.com/reel/${shortcode}/`;
    const embedUrl = `https://www.instagram.com/reel/${shortcode}/embed/`;
    return {
      success: true,
      data: {
        platform: "instagram",
        mediaType: "reel",
        platformId: shortcode,
        canonicalUrl,
        defaultDestination: "moments_in_motion",
        embedUrl,
      },
    };
  }
  return {
    success: false,
    error: "Unsupported platform. Supported URLs: YouTube (Videos and Shorts) and Instagram (Reels and Posts).",
  };
}

async function runTests() {
  console.log("=== COGNIZIUM 2026: VIDEO SHOWCASE SYSTEM VERIFICATION ===");

  // 1. URL Parser Test Suite
  console.log("\n--- TEST 1: URL Parser & Platform Detection ---");
  const testCases = [
    {
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      expectedPlatform: "youtube",
      expectedType: "video",
      expectedDestination: "beyond_the_frame",
    },
    {
      url: "https://youtu.be/dQw4w9WgXcQ?si=festival_track_123",
      expectedPlatform: "youtube",
      expectedType: "video",
      expectedDestination: "beyond_the_frame",
    },
    {
      url: "https://www.youtube.com/shorts/3xyz987_abc",
      expectedPlatform: "youtube",
      expectedType: "short",
      expectedDestination: "moments_in_motion",
    },
    {
      url: "https://www.instagram.com/reel/C-xyz123abc/?utm_source=ig_web_copy_link",
      expectedPlatform: "instagram",
      expectedType: "reel",
      expectedDestination: "moments_in_motion",
    },
    {
      url: "https://instagram.com/p/DB123456789/",
      expectedPlatform: "instagram",
      expectedType: "reel",
      expectedDestination: "moments_in_motion",
    },
  ];

  for (const tc of testCases) {
    const res = parseMediaUrl(tc.url);
    if (!res.success) {
      console.error(`FAIL: ${tc.url} -> ${res.error}`);
    } else {
      const match =
        res.data.platform === tc.expectedPlatform &&
        res.data.mediaType === tc.expectedType &&
        res.data.defaultDestination === tc.expectedDestination;
      console.log(
        `${match ? "PASS" : "FAIL"}: [${res.data.platform.toUpperCase()}] ${tc.url.substring(0, 45)}... => ${res.data.mediaType} -> ${res.data.defaultDestination} (ID: ${res.data.platformId})`
      );
    }
  }

  // 2. SSRF & Security Defense Test
  console.log("\n--- TEST 2: SSRF & Hostname Validation ---");
  const securityTests = [
    "http://localhost:3000/bad",
    "https://127.0.0.1:8080/exploit",
    "https://192.168.1.1/admin",
    "https://10.0.0.1/private",
    "https://evil.internal/api",
    "ftp://youtube.com/video",
    "https://attacker@youtube.com/watch?v=123456789",
    "https://vimeo.com/12345678",
  ];

  for (const sUrl of securityTests) {
    const res = parseMediaUrl(sUrl);
    if (!res.success) {
      console.log(`PASS (Blocked): ${sUrl} -> Reason: "${res.error}"`);
    } else {
      console.error(`SECURITY DEFECT: Allowed untrusted URL: ${sUrl}`);
    }
  }

  // 3. YouTube oEmbed Live Test
  console.log("\n--- TEST 3: YouTube oEmbed Metadata Query ---");
  try {
    const ytUrl = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
    const parsed = parseMediaUrl(ytUrl);
    if (parsed.success) {
      const oembedRes = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(parsed.data.canonicalUrl)}&format=json`
      );
      if (oembedRes.ok) {
        const json = await oembedRes.json();
        console.log(`PASS: YouTube oEmbed successfully returned:`);
        console.log(`   Title: "${json.title}"`);
        console.log(`   Author: "${json.author_name}"`);
        console.log(`   Thumbnail: ${json.thumbnail_url}`);
      } else {
        console.warn(`WARNING: YouTube oEmbed returned status ${oembedRes.status}`);
      }
    }
  } catch (err) {
    console.error(`oEmbed fetch error:`, err);
  }

  // 4. Endpoint Health on Local Next.js Server (Port 3005)
  console.log("\n--- TEST 4: Production Next.js Server Health (Port 3005) ---");
  try {
    const routes = [
      { name: "Public Homepage", url: "http://localhost:3005/" },
      { name: "Media Login Route", url: "http://localhost:3005/login/media" },
      { name: "Gallery Route", url: "http://localhost:3005/gallery" },
    ];

    for (const r of routes) {
      const res = await fetch(r.url);
      console.log(`Route [${r.name}] -> Status: ${res.status} ${res.statusText}`);
      if (res.ok) {
        const html = await res.text();
        if (r.url.endsWith("/")) {
          const hasBeyond = html.includes("beyond-the-frame") || html.includes("BEYOND THE FRAME");
          const hasMoments = html.includes("moments-in-motion") || html.includes("MOMENTS IN MOTION");
          console.log(`   - Beyond the Frame section present in HTML: ${hasBeyond ? "YES (PASS)" : "NO"}`);
          console.log(`   - Moments in Motion section present in HTML: ${hasMoments ? "YES (PASS)" : "NO"}`);
        }
      }
    }
  } catch (err) {
    console.error(`Route fetch error:`, err);
  }

  console.log("\n=== ALL TEST PHASES COMPLETED ===");
}

runTests();
