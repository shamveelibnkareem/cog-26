"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { MediaAsset } from "@/lib/types";
import { assertRole } from "@/app/actions/authActions";
import { isValidGoogleDriveUrl, isValidGoogleDriveFolderUrl } from "@/lib/mediaUrlParser";

const FALLBACK_STORE_KEY = "festival_media_assets_store";
const GALLERY_HD_DRIVE_FOLDER_SETTING_KEY = "gallery_hd_drive_folder_url";

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://vsoeijxwqqiilhiwsgdf.supabase.co";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });
}

/**
 * Fetch media assets from media_assets table, with support for active/archived/published filtering
 */
export async function fetchMediaAssetsServerAction(options?: {
  view?: "active" | "archived" | "all";
  publishedOnly?: boolean;
}): Promise<{
  success: boolean;
  data: MediaAsset[];
  error?: string;
}> {
  const supabase = getAdminClient();

  try {
    let query = supabase
      .from("media_assets")
      .select("id, file_url, caption, uploaded_by, created_at, hd_drive_url, is_published, is_archived, display_order");

    if (options?.publishedOnly) {
      query = query.eq("is_published", true).eq("is_archived", false);
    } else if (options?.view === "active") {
      query = query.eq("is_archived", false);
    } else if (options?.view === "archived") {
      query = query.eq("is_archived", true);
    }

    const { data, error } = await query
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      return { success: true, data: data as MediaAsset[] };
    }

    // P0/Legacy Schema Fallback: If publication columns or hd_drive_url do not exist yet (PostgreSQL error 42703)
    if (
      error &&
      (error.code === "42703" ||
        error.message?.includes("hd_drive_url") ||
        error.message?.includes("is_published") ||
        error.message?.includes("is_archived") ||
        error.message?.includes("display_order"))
    ) {
      // If caller specifically requested published-only or active-only, historical unmigrated rows must be excluded
      if (options?.publishedOnly || options?.view === "active") {
        return { success: true, data: [] };
      }

      // Query legacy base columns
      const { data: legacyData, error: legacyErr } = await supabase
        .from("media_assets")
        .select("id, file_url, caption, uploaded_by, created_at")
        .order("created_at", { ascending: false });

      if (!legacyErr && Array.isArray(legacyData)) {
        // Under legacy schema, existing historical photos are safely normalized as archived historical items
        const normalized = legacyData.map((row: any) => ({
          ...row,
          hd_drive_url: null,
          is_published: false,
          is_archived: true,
          display_order: 0,
        })) as MediaAsset[];

        return { success: true, data: normalized };
      }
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
            let filtered = parsed;
            if (options?.publishedOnly) {
              filtered = parsed.filter((p: any) => p.is_published && !p.is_archived);
            } else if (options?.view === "active") {
              filtered = parsed.filter((p: any) => !p.is_archived);
            } else if (options?.view === "archived") {
              filtered = parsed.filter((p: any) => p.is_archived);
            }
            return { success: true, data: filtered };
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
  is_published?: boolean;
  is_archived?: boolean;
  display_order?: number;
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
      is_published: asset.is_published !== undefined ? asset.is_published : true,
      is_archived: asset.is_archived !== undefined ? asset.is_archived : false,
      display_order: asset.display_order !== undefined ? asset.display_order : 0,
    };

    const { data, error } = await supabase
      .from("media_assets")
      .insert(newRecord)
      .select("id, file_url, caption, uploaded_by, created_at, hd_drive_url, is_published, is_archived, display_order")
      .single();

    if (!error && data) {
      revalidatePath("/media");
      revalidatePath("/media-console");
      revalidatePath("/gallery");
      return { success: true, data: data as MediaAsset };
    }

    // P0/P3 Fix: Handle PostgreSQL error 42703 (undefined_column)
    if (
      error &&
      (error.code === "42703" ||
        error.message?.includes("hd_drive_url") ||
        error.message?.includes("is_published") ||
        error.message?.includes("is_archived") ||
        error.message?.includes("display_order"))
    ) {
      if (cleanHdUrl || asset.is_published !== undefined || asset.is_archived !== undefined || asset.display_order !== undefined) {
        return {
          success: false,
          error:
            "Database migration required: The 'hd_drive_url' or publication columns have not been added to public.media_assets yet. Please run migrations 25 & 28 in Supabase SQL editor before uploading new photos.",
        };
      }

      // If purely legacy insert without new features
      const legacyRecord = {
        file_url: asset.file_url,
        caption: asset.caption?.trim() || null,
        uploaded_by: asset.uploaded_by?.trim() || "Media Team",
        created_at: newRecord.created_at,
      };

      const { data: legacyData, error: legacyErr } = await supabase
        .from("media_assets")
        .insert(legacyRecord)
        .select("id, file_url, caption, uploaded_by, created_at")
        .single();

      if (!legacyErr && legacyData) {
        revalidatePath("/media");
        revalidatePath("/media-console");
        revalidatePath("/gallery");
        return {
          success: true,
          data: {
            ...legacyData,
            hd_drive_url: null,
            is_published: true,
            is_archived: false,
            display_order: 0,
          } as MediaAsset,
        };
      }

      return { success: false, error: legacyErr?.message };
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
 * Update an existing media asset's caption, Google Drive HD link, publication, or archival status
 */
export async function updateMediaAssetServerAction(asset: {
  id: string;
  caption?: string | null;
  hd_drive_url?: string | null;
  is_published?: boolean;
  is_archived?: boolean;
  display_order?: number;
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

    const updateFields: Record<string, any> = {};

    if (asset.caption !== undefined) {
      updateFields.caption = asset.caption ? asset.caption.trim() : null;
    }
    if (asset.hd_drive_url !== undefined) {
      updateFields.hd_drive_url = cleanHdUrl;
    }
    if (asset.is_published !== undefined) {
      updateFields.is_published = asset.is_published;
    }
    if (asset.is_archived !== undefined) {
      updateFields.is_archived = asset.is_archived;
      if (asset.is_archived) {
        updateFields.is_published = false;
      }
    }
    if (asset.display_order !== undefined) {
      updateFields.display_order = asset.display_order;
    }

    const { data, error } = await supabase
      .from("media_assets")
      .update(updateFields)
      .eq("id", asset.id)
      .select("id, file_url, caption, uploaded_by, created_at, hd_drive_url, is_published, is_archived, display_order")
      .single();

    if (!error && data) {
      revalidatePath("/media");
      revalidatePath("/media-console");
      revalidatePath("/gallery");
      return { success: true, data: data as MediaAsset };
    }

    // P0/P3 Fix: Handle PostgreSQL error 42703 (undefined_column)
    if (
      error &&
      (error.code === "42703" ||
        error.message?.includes("hd_drive_url") ||
        error.message?.includes("is_published") ||
        error.message?.includes("is_archived") ||
        error.message?.includes("display_order"))
    ) {
      if (
        (asset.hd_drive_url !== undefined && cleanHdUrl !== null) ||
        asset.is_published !== undefined ||
        asset.is_archived !== undefined ||
        asset.display_order !== undefined
      ) {
        return {
          success: false,
          error:
            "Database migration required: Migration 25 or 28 has not been executed in the Supabase SQL editor yet. Please run migrations 25 & 28 to support HD links, publication, and archival.",
        };
      }

      // If only caption is being updated
      if (asset.caption !== undefined) {
        const { data: legacyData, error: legacyErr } = await supabase
          .from("media_assets")
          .update({ caption: updateFields.caption })
          .eq("id", asset.id)
          .select("id, file_url, caption, uploaded_by, created_at")
          .single();

        if (!legacyErr && legacyData) {
          revalidatePath("/media");
          revalidatePath("/media-console");
          revalidatePath("/gallery");
          return {
            success: true,
            data: {
              ...legacyData,
              hd_drive_url: null,
              is_published: false,
              is_archived: true,
              display_order: 0,
            } as MediaAsset,
          };
        }

        return { success: false, error: legacyErr?.message };
      }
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
                  ...updateFields,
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
 * Toggle publication status of a media asset
 */
export async function toggleMediaAssetPublicationServerAction(
  id: string,
  is_published: boolean
): Promise<{ success: boolean; data?: MediaAsset; error?: string }> {
  return updateMediaAssetServerAction({
    id,
    is_published,
    ...(is_published ? { is_archived: false } : {}),
  });
}

/**
 * Toggle archive status of a media asset
 */
export async function toggleMediaAssetArchivalServerAction(
  id: string,
  is_archived: boolean
): Promise<{ success: boolean; data?: MediaAsset; error?: string }> {
  return updateMediaAssetServerAction({
    id,
    is_archived,
    ...(is_archived ? { is_published: false } : {}),
  });
}

/**
 * Batch reorder media assets
 */
export async function reorderMediaAssetsServerAction(
  items: { id: string; display_order: number }[]
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["media", "admin"]);
    const supabase = getAdminClient();

    for (const item of items) {
      const { error } = await supabase
        .from("media_assets")
        .update({ display_order: item.display_order })
        .eq("id", item.id);

      if (error) {
        if (error.code === "42703") {
          return {
            success: false,
            error:
              "Database migration required: Please run migration 28 in Supabase SQL editor to enable custom ordering.",
          };
        }
        return { success: false, error: error.message };
      }
    }

    revalidatePath("/media");
    revalidatePath("/media-console");
    revalidatePath("/gallery");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to reorder media assets" };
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

/**
 * Server Action: Fetch the globally configured Google Drive HD Folder URL for Supabase Gallery.
 * Publicly accessible (no authentication required) so public gallery visitors can resolve HD downloads.
 */
export async function fetchGalleryHdDriveFolderUrlAction(): Promise<{
  success: boolean;
  url: string | null;
  error?: string;
}> {
  try {
    const supabase = getAdminClient();
    const { data, error } = await supabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", GALLERY_HD_DRIVE_FOLDER_SETTING_KEY)
      .maybeSingle();

    if (!error && data && data.setting_value !== undefined && data.setting_value !== null) {
      const raw = String(data.setting_value).trim();
      if (raw && isValidGoogleDriveFolderUrl(raw)) {
        return { success: true, url: raw };
      }
      return { success: true, url: null };
    }

    return { success: true, url: null };
  } catch (err: any) {
    console.warn("[fetchGalleryHdDriveFolderUrlAction] Notice:", err?.message);
    return { success: false, url: null, error: err?.message || "Failed to fetch gallery HD folder URL" };
  }
}

/**
 * Server Action: Save / update the globally configured Google Drive HD Folder URL.
 * Strictly restricted to authorized administrators and media team members (assertRole).
 * Passing an empty string or null cleanly clears / disables the setting.
 */
export async function saveGalleryHdDriveFolderUrlAction(folderUrl?: string | null): Promise<{
  success: boolean;
  url?: string | null;
  error?: string;
}> {
  try {
    // 1. Authorize role: only media and admin can modify the global gallery folder URL
    await assertRole(["media", "admin"]);

    const cleanUrl = folderUrl ? folderUrl.trim() : "";

    // 2. If non-empty, strictly validate that it's a genuine Google Drive folder URL
    if (cleanUrl) {
      if (!isValidGoogleDriveFolderUrl(cleanUrl)) {
        return {
          success: false,
          error:
            "Invalid Google Drive folder link. Please enter a valid drive.google.com folder URL (e.g., https://drive.google.com/drive/folders/...). Direct file links are not allowed.",
        };
      }
    }

    // 3. Persist to system_settings table via admin client
    const supabase = getAdminClient();
    const { error } = await supabase
      .from("system_settings")
      .upsert(
        {
          setting_key: GALLERY_HD_DRIVE_FOLDER_SETTING_KEY,
          setting_value: cleanUrl,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "setting_key" }
      );

    if (error) {
      console.error("[saveGalleryHdDriveFolderUrlAction] Supabase error:", error);
      return { success: false, error: error.message || "Failed to save gallery HD folder URL to database" };
    }

    // 4. Revalidate all public and administrative media routes
    revalidatePath("/");
    revalidatePath("/gallery");
    revalidatePath("/media");
    revalidatePath("/media-console");

    return { success: true, url: cleanUrl || null };
  } catch (err: any) {
    console.error("[saveGalleryHdDriveFolderUrlAction] Exception:", err);
    return { success: false, error: err?.message || "Failed to save gallery HD folder URL" };
  }
}

