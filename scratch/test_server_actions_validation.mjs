import { isValidGoogleDriveUrl } from "../src/lib/mediaUrlParser.js";

console.log("--- Testing Server Action Logic and Validation ---");

// Test 1: Validation in insertMediaAssetServerAction
function validateInsertAsset(asset) {
  let cleanHdUrl = null;
  if (asset.hd_drive_url && asset.hd_drive_url.trim()) {
    const trimmed = asset.hd_drive_url.trim();
    if (!isValidGoogleDriveUrl(trimmed)) {
      return {
        success: false,
        error: "Invalid Google Drive URL. Must be an official Google Drive link (e.g. drive.google.com).",
      };
    }
    cleanHdUrl = trimmed;
  }
  return {
    success: true,
    data: {
      file_url: asset.file_url,
      caption: asset.caption?.trim() || null,
      uploaded_by: asset.uploaded_by?.trim() || "Media Team",
      created_at: new Date().toISOString(),
      hd_drive_url: cleanHdUrl,
    }
  };
}

// Test 2: Validation in updateMediaAssetServerAction
function validateUpdateAsset(asset) {
  let cleanHdUrl = null;
  if (asset.hd_drive_url && asset.hd_drive_url.trim()) {
    const trimmed = asset.hd_drive_url.trim();
    if (!isValidGoogleDriveUrl(trimmed)) {
      return {
        success: false,
        error: "Invalid Google Drive URL. Must be an official Google Drive link (e.g. drive.google.com).",
      };
    }
    cleanHdUrl = trimmed;
  }
  return {
    success: true,
    data: {
      id: asset.id,
      caption: asset.caption !== undefined ? (asset.caption?.trim() || null) : undefined,
      hd_drive_url: asset.hd_drive_url !== undefined ? cleanHdUrl : undefined,
    }
  };
}

// Assertions
let allPassed = true;

// 1. Valid insert
const r1 = validateInsertAsset({
  file_url: "https://vsoeijxwqqiilhiwsgdf.supabase.co/storage/v1/object/public/festival_media/photo1.webp",
  caption: "Award Ceremony 2026",
  hd_drive_url: "https://drive.google.com/file/d/1B2C3D4E5F6G7H/view?usp=sharing",
});
if (r1.success && r1.data.hd_drive_url === "https://drive.google.com/file/d/1B2C3D4E5F6G7H/view?usp=sharing") {
  console.log("PASS: Valid insert with Google Drive HD link");
} else {
  console.error("FAIL: Valid insert failed", r1);
  allPassed = false;
}

// 2. Insert with empty / null hd_drive_url
const r2 = validateInsertAsset({
  file_url: "https://vsoeijxwqqiilhiwsgdf.supabase.co/storage/v1/object/public/festival_media/photo2.webp",
  caption: "Crowd Cheers",
  hd_drive_url: "",
});
if (r2.success && r2.data.hd_drive_url === null) {
  console.log("PASS: Insert with empty HD link correctly sets null");
} else {
  console.error("FAIL: Empty HD link failed", r2);
  allPassed = false;
}

// 3. Insert with malicious / non-Drive link rejected
const r3 = validateInsertAsset({
  file_url: "https://vsoeijxwqqiilhiwsgdf.supabase.co/storage/v1/object/public/festival_media/photo3.webp",
  caption: "Malicious test",
  hd_drive_url: "javascript:alert('pwned')",
});
if (!r3.success && r3.error.includes("Invalid Google Drive URL")) {
  console.log("PASS: Malicious scheme rejected on insert");
} else {
  console.error("FAIL: Malicious scheme was not rejected", r3);
  allPassed = false;
}

// 4. Update HD link without reuploading
const r4 = validateUpdateAsset({
  id: "media_test_123",
  caption: "Updated Caption",
  hd_drive_url: "https://drive.google.com/open?id=1234567890abcdef",
});
if (r4.success && r4.data.hd_drive_url === "https://drive.google.com/open?id=1234567890abcdef" && r4.data.caption === "Updated Caption") {
  console.log("PASS: Update HD link without reuploading succeeds");
} else {
  console.error("FAIL: Update HD link failed", r4);
  allPassed = false;
}

// 5. Update to clear HD link (set to null)
const r5 = validateUpdateAsset({
  id: "media_test_123",
  hd_drive_url: "",
});
if (r5.success && r5.data.hd_drive_url === null) {
  console.log("PASS: Clear existing HD link sets null cleanly");
} else {
  console.error("FAIL: Clear HD link failed", r5);
  allPassed = false;
}

// 6. Update with phishing domain rejected
const r6 = validateUpdateAsset({
  id: "media_test_123",
  hd_drive_url: "https://drive.google.com.phishing.io/file/d/123",
});
if (!r6.success && r6.error.includes("Invalid Google Drive URL")) {
  console.log("PASS: Subdomain phishing rejected on update");
} else {
  console.error("FAIL: Phishing domain was not rejected", r6);
  allPassed = false;
}

if (allPassed) {
  console.log("\nALL SERVER ACTION VALIDATION & INTEGRATION TESTS PASSED!");
  process.exit(0);
} else {
  console.error("\nTESTS FAILED!");
  process.exit(1);
}
