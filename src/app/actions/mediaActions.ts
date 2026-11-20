"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { MediaAsset } from "@/lib/types";
import { assertRole } from "@/app/actions/authActions";
import { isValidGoogleDriveUrl } from "@/lib/mediaUrlParser";

const FALLBACK_STORE_KEY = "festival_media_assets_store";

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://vsoeijxwqqiilhiwsgdf.supabase.co";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });
}

/**
 * Fetch all media assets from media_assets table, with fallback to system_settings
 */
export async function fetchMediaAssetsServerAction(): Promise<{
  success: boolean;
  data: MediaAsset[];
  error?: string;
}> {
  const supabase = getAdminClient();

  try {
    const { data, error } = await supabase
      .from("media_assets")
      .select("id, file_url, caption, uploaded_by, created_at, hd_drive_url")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      return { success: true, data: data as MediaAsset[] };
    }

    // If table doesn't exist yet (PGRST205), fallback to system_settings
    if (error && error.code === "PGRST205") {
      const { data: settingData } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", FALLBACK_STORE_KEY)
        .maybeSingle();

      if (settingData?.setting_value) {
        try {
          const parsed = JSON.parse(settingData.setting_value);
          if (Array.isArray(parsed)) {
            return { success: true, data: parsed };
          }
        } catch {}
      }
      return { success: true, data: [] };
    }

    return { success: false, data: [], error: error?.message };
  } catch (err: any) {
    return { success: false, data: [], error: err?.message || "Failed to fetch media assets" };
  }
}

/**
 * Server Action: Upload a media file to festival_media bucket using service role admin client
 * Bypasses client-side RLS restrictions and ensures seamless uploads
 */
export async function uploadMediaFileServerAction(
  formData: FormData
): Promise<{ success: boolean; publicUrl?: string; error?: string }> {
  try {
    await assertRole(["media", "admin"]);
    const supabase = getAdminClient();

    const file = formData.get("file") as File;
    const filePath = formData.get("filePath") as string;

    if (!file || !filePath) {
      return { success: false, error: "Missing file or filePath parameter" };
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const { error: uploadErr } = await supabase.storage
      .from("festival_media")
      .upload(filePath, buffer, {
        contentType: file.type || "image/jpeg",
        cacheControl: "3600",
        upsert: true,
      });

    if (uploadErr) {
      return { success: false, error: uploadErr.message };
    }

    const { data: urlData } = supabase.storage
      .from("festival_media")
      .getPublicUrl(filePath);

    return { success: true, publicUrl: urlData.publicUrl };
  } catch (err: any) {
    return { success: false, error: err?.message || "Server upload failed" };
  }
}

/**
 * Insert a new media asset record into media_assets table (with fallback)
 */
export async function insertMediaAssetServerAction(asset: {
  file_url: string;
  caption?: string | null;
  uploaded_by?: string | null;
  hd_drive_url?: string | null;
}): Promise<{
  success: boolean;
  data?: MediaAsset;
  error?: string;
}> {
  try {
    await assertRole(["media", "admin"]);
    const supabase = getAdminClient();

    let cleanHdUrl: string | null = null;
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

    const newRecord = {
      file_url: asset.file_url,
      caption: asset.caption?.trim() || null,
      uploaded_by: asset.uploaded_by?.trim() || "Media Team",
      created_at: new Date().toISOString(),
      hd_drive_url: cleanHdUrl,
    };

    const { data, error } = await supabase
      .from("media_assets")
      .insert(newRecord)
      .select("id, file_url, caption, uploaded_by, created_at, hd_drive_url")
      .single();

    if (!error && data) {
      revalidatePath("/media");
      revalidatePath("/media-console");
      revalidatePath("/gallery");
      return { success: true, data: data as MediaAsset };
    }

    // Fallback store if table isn't created in schema cache yet
    if (error && error.code === "PGRST205") {
      const id = "media_" + Date.now() + "_" + Math.random().toString(36).substring(2, 9);
      const recordWithId: MediaAsset = { id, ...newRecord };

      const { data: currentSetting } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", FALLBACK_STORE_KEY)
        .maybeSingle();

      let currentList: MediaAsset[] = [];
      if (currentSetting?.setting_value) {
        try {
          const parsed = JSON.parse(currentSetting.setting_value);
          if (Array.isArray(parsed)) currentList = parsed;
        } catch {}
      }

      const updatedList = [recordWithId, ...currentList];

      await supabase.from("system_settings").upsert({
        setting_key: FALLBACK_STORE_KEY,
        setting_value: JSON.stringify(updatedList),
        updated_at: new Date().toISOString(),
      });

      revalidatePath("/media");
      revalidatePath("/media-console");
      revalidatePath("/gallery");
      return { success: true, data: recordWithId };
    }

    return { success: false, error: error?.message };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to save media asset" };
  }
}

/**
 * Update an existing media asset's caption or Google Drive HD link without re-uploading
 */
export async function updateMediaAssetServerAction(asset: {
  id: string;
  caption?: string | null;
  hd_drive_url?: string | null;
}): Promise<{
  success: boolean;
  data?: MediaAsset;
  error?: string;
}> {
  try {
    await assertRole(["media", "admin"]);
    const supabase = getAdminClient();

    let cleanHdUrl: string | null = null;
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

    const updateFields: {
      caption?: string | null;
      hd_drive_url?: string | null;
    } = {};

    if (asset.caption !== undefined) {
      updateFields.caption = asset.caption ? asset.caption.trim() : null;
    }
    if (asset.hd_drive_url !== undefined) {
      updateFields.hd_drive_url = cleanHdUrl;
    }

    const { data, error } = await supabase
      .from("media_assets")
      .update(updateFields)
      .eq("id", asset.id)
      .select("id, file_url, caption, uploaded_by, created_at, hd_drive_url")
      .single();

    if (!error && data) {
      revalidatePath("/media");
      revalidatePath("/media-console");
      revalidatePath("/gallery");
      return { success: true, data: data as MediaAsset };
    }

    // Fallback store update if table is in fallback mode
    if (error && error.code === "PGRST205") {
      const { data: currentSetting } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", FALLBACK_STORE_KEY)
        .maybeSingle();

      if (currentSetting?.setting_value) {
        try {
          const parsed: MediaAsset[] = JSON.parse(currentSetting.setting_value);
          if (Array.isArray(parsed)) {
            let updatedAsset: MediaAsset | undefined;
            const updatedList = parsed.map((item) => {
              if (item.id === asset.id) {
                updatedAsset = {
                  ...item,
                  ...(updateFields.caption !== undefined ? { caption: updateFields.caption } : {}),
                  ...(updateFields.hd_drive_url !== undefined ? { hd_drive_url: updateFields.hd_drive_url } : {}),
                };
                return updatedAsset;
              }
              return item;
            });

            await supabase.from("system_settings").upsert({
              setting_key: FALLBACK_STORE_KEY,
              setting_value: JSON.stringify(updatedList),
              updated_at: new Date().toISOString(),
            });

            revalidatePath("/media");
            revalidatePath("/media-console");
            revalidatePath("/gallery");
            return { success: true, data: updatedAsset };
          }
        } catch {}
      }
    }

    return { success: false, error: error?.message || "Failed to update media asset" };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to update media asset" };
  }
}

/**
 * Delete a media asset by ID and remove its physical file from festival_media bucket
 */
export async function deleteMediaAssetServerAction(
  id: string,
  fileUrl: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["media", "admin"]);
    const supabase = getAdminClient();
    // 1. Extract bucket file path from public URL
    let storagePath = "";
    if (fileUrl.includes("/festival_media/")) {
      const parts = fileUrl.split("/festival_media/");
      if (parts[1]) {
        // Strip any query params and decode URL
        storagePath = decodeURIComponent(parts[1].split("?")[0]);
      }
    }

    // 2. Delete file from Supabase Storage bucket festival_media
    if (storagePath) {
      const { error: storageErr } = await supabase.storage
        .from("festival_media")
        .remove([storagePath]);

      if (storageErr) {
        console.warn("[deleteMediaAsset] Storage removal notice:", storageErr.message);
      }
    }

    // 3. Delete row from media_assets table
    const { error: dbErr } = await supabase
      .from("media_assets")
      .delete()
      .eq("id", id);

    // If table doesn't exist yet, delete from fallback store
    if (dbErr && dbErr.code === "PGRST205") {
      const { data: currentSetting } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", FALLBACK_STORE_KEY)
        .maybeSingle();

      if (currentSetting?.setting_value) {
        try {
          const parsed: MediaAsset[] = JSON.parse(currentSetting.setting_value);
          if (Array.isArray(parsed)) {
            const updated = parsed.filter((item) => item.id !== id);
            await supabase.from("system_settings").upsert({
              setting_key: FALLBACK_STORE_KEY,
              setting_value: JSON.stringify(updated),
              updated_at: new Date().toISOString(),
            });
          }
        } catch {}
      }
    }

    revalidatePath("/media");
    revalidatePath("/media-console");
    revalidatePath("/gallery");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to delete media asset" };
  }
}
