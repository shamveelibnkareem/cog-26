import { isValidGoogleDriveUrl } from "../src/lib/mediaUrlParser.js";

console.log("Testing Google Drive URL Validation...");

const testCases = [
  // Valid cases
  { url: "https://drive.google.com/file/d/1A2B3C4D5E6F7G/view?usp=sharing", expected: true, label: "Standard share link" },
  { url: "https://drive.google.com/file/d/1A2B3C4D5E6F7G/view", expected: true, label: "View link" },
  { url: "https://drive.google.com/open?id=1A2B3C4D5E6F7G", expected: true, label: "Open ID link" },
  { url: "https://drive.google.com/uc?id=1A2B3C4D5E6F7G&export=download", expected: true, label: "Direct download uc link" },
  { url: "https://docs.google.com/uc?id=1A2B3C4D5E6F7G", expected: true, label: "Docs UC link" },
  { url: "https://drive.google.com/drive/folders/1A2B3C4D5E6F7G", expected: true, label: "Folder link" },

  // Invalid / Attack cases
  { url: "http://drive.google.com/file/d/123", expected: false, label: "HTTP non-secure" },
  { url: "javascript:alert(document.cookie)", expected: false, label: "Javascript scheme XSS" },
  { url: "data:text/html,<script>alert(1)</script>", expected: false, label: "Data URI" },
  { url: "https://drive.google.com.phishing.attacker.com/file/d/123", expected: false, label: "Subdomain spoofing" },
  { url: "https://evil-drive.google.com/file/d/123", expected: false, label: "Domain spoofing" },
  { url: "https://dropbox.com/s/123/photo.jpg", expected: false, label: "Non-Google Drive platform" },
  { url: "https://drive.google.com/", expected: false, label: "Root Drive URL without item" },
  { url: "https://user:pass@drive.google.com/file/d/123", expected: false, label: "URL with credentials" },
  { url: "", expected: false, label: "Empty string" },
  { url: null, expected: false, label: "Null value" },
  { url: undefined, expected: false, label: "Undefined value" }
];

let failed = 0;
for (const tc of testCases) {
  const result = isValidGoogleDriveUrl(tc.url);
  if (result === tc.expected) {
    console.log(`PASS: [${tc.label}] => ${result}`);
  } else {
    console.error(`FAIL: [${tc.label}] Expected ${tc.expected}, got ${result} (input: ${tc.url})`);
    failed++;
  }
}

if (failed === 0) {
  console.log("\nALL 17 URL VALIDATION TESTS PASSED!");
  process.exit(0);
} else {
  console.error(`\n${failed} TESTS FAILED!`);
  process.exit(1);
}
