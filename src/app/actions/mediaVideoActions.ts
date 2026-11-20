"use server";

import { createClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { 
  VideoDestination, 
  VideoPublicationStatus, 
  VideoSectionSettings, 
  VideoShowcaseItem,
  DEFAULT_VIDEO_SECTION_SETTINGS,
} from "@/lib/types";
import { assertRole } from "@/app/actions/authActions";
import { parseMediaUrl } from "@/lib/mediaUrlParser";

const VIDEO_SHOWCASES_STORE_KEY = "festival_video_showcases_store";
const VIDEO_SECTION_SETTINGS_KEY = "festival_video_section_settings_store";

function getAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://vsoeijxwqqiilhiwsgdf.supabase.co";
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });
}

/**
 * Metadata response from URL importer
 */
export interface MediaUrlMetadataResult {
  success: boolean;
  data?: {
    platform: "youtube" | "instagram" | "other";
    media_type: "video" | "reel" | "short";
    original_url: string;
    platform_id: string;
    destination: VideoDestination;
    title: string;
    description: string;
    thumbnail_url: string;
    channel_name: string;
    embed_url: string;
  };
  warning?: string;
  error?: string;
}

/**
 * Server Action: Smart Media URL Importer
 * Validates the media URL, extracts platform identifiers, and queries oEmbed metadata.
 */
export async function fetchMediaUrlMetadataAction(inputUrl: string): Promise<MediaUrlMetadataResult> {
  try {
    const parseRes = parseMediaUrl(inputUrl);
    if (!parseRes.success) {
      return { success: false, error: parseRes.error };
    }

    const { platform, mediaType, platformId, canonicalUrl, defaultDestination, embedUrl } = parseRes.data;

    // 1. YouTube metadata extraction via oEmbed
    if (platform === "youtube") {
      try {
        const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`;
        const res = await fetch(oembedUrl, {
          headers: { "User-Agent": "CogniziumMediaImporter/1.0" },
          next: { revalidate: 3600 },
          signal: AbortSignal.timeout(5000),
        });

        if (res.ok) {
          const json = await res.json();
          // High-res YouTube thumbnail with fallback
          const highResThumb = `https://i.ytimg.com/vi/${platformId}/hqdefault.jpg`;

          return {
            success: true,
            data: {
              platform: "youtube",
              media_type: mediaType,
              original_url: canonicalUrl,
              platform_id: platformId,
              destination: defaultDestination,
              title: json.title || `Cognizium ${mediaType === "short" ? "Short" : "Feature"}`,
              description: "",
              thumbnail_url: json.thumbnail_url || highResThumb,
              channel_name: json.author_name || "HIDA YouTube",
              embed_url: embedUrl,
            },
          };
        }
      } catch (ytErr) {
        console.warn("[mediaVideoActions] YouTube oEmbed fetch issue:", ytErr);
      }

      // Fallback if oEmbed is unreachable but URL is valid
      return {
        success: true,
        data: {
          platform: "youtube",
          media_type: mediaType,
          original_url: canonicalUrl,
          platform_id: platformId,
          destination: defaultDestination,
          title: `Cognizium ${mediaType === "short" ? "Short" : "Feature"} (${platformId})`,
          description: "",
          thumbnail_url: `https://i.ytimg.com/vi/${platformId}/hqdefault.jpg`,
          channel_name: "HIDA YouTube",
          embed_url: embedUrl,
        },
        warning: "Could not retrieve live video title from YouTube. Default title and standard thumbnail were applied.",
      };
    }

    // 2. Instagram metadata extraction
    if (platform === "instagram") {
      // Unauthenticated oEmbed has been restricted by Meta, so we attempt it and gracefully degrade
      try {
        const instaOembedUrl = `https://api.instagram.com/oembed/?url=${encodeURIComponent(canonicalUrl)}`;
        const res = await fetch(instaOembedUrl, {
          headers: { "User-Agent": "CogniziumMediaImporter/1.0" },
          signal: AbortSignal.timeout(4000),
        });

        if (res.ok) {
          const json = await res.json();
          return {
            success: true,
            data: {
              platform: "instagram",
              media_type: "reel",
              original_url: canonicalUrl,
              platform_id: platformId,
              destination: "moments_in_motion",
              title: json.title || `Cognizium Reel (${platformId})`,
              description: "",
              thumbnail_url: json.thumbnail_url || "",
              channel_name: json.author_name || "Instagram",
              embed_url: embedUrl,
            },
          };
        }
      } catch (instaErr) {
        console.warn("[mediaVideoActions] Instagram oEmbed fetch notice:", instaErr);
      }

      // Graceful fallback for Instagram without blocking the admin
      return {
        success: true,
        data: {
          platform: "instagram",
          media_type: "reel",
          original_url: canonicalUrl,
          platform_id: platformId,
          destination: "moments_in_motion",
          title: `Cognizium Reel (${platformId})`,
          description: "",
          thumbnail_url: "",
          channel_name: "Instagram",
          embed_url: embedUrl,
        },
        warning: "Instagram requires manual title or thumbnail adjustment because Meta restricts unauthenticated metadata queries. The Reel link is fully verified.",
      };
    }

    return {
      success: false,
      error: "Platform metadata resolver not implemented for this URL.",
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || "Failed to process media URL.",
    };
  }
}

/**
 * Server Action: Fetch video showcase items
 * Reads from video_showcases table or fallback system_settings
 */
export async function fetchVideoShowcasesAction(options?: {
  destination?: VideoDestination;
  status?: VideoPublicationStatus;
}): Promise<{ success: boolean; data: VideoShowcaseItem[]; error?: string }> {
  const supabase = getAdminClient();

  try {
    let query = supabase
      .from("video_showcases")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (options?.destination) {
      query = query.eq("destination", options.destination);
    }
    if (options?.status) {
      query = query.eq("status", options.status);
    }

    const { data, error } = await query;

    if (!error && Array.isArray(data)) {
      return { success: true, data: data as VideoShowcaseItem[] };
    }

    // Fallback to system_settings if table does not exist (PGRST205)
    if (error && error.code === "PGRST205") {
      const { data: settingData } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", VIDEO_SHOWCASES_STORE_KEY)
        .maybeSingle();

      if (settingData?.setting_value) {
        try {
          let list: VideoShowcaseItem[] = JSON.parse(settingData.setting_value);
          if (Array.isArray(list)) {
            if (options?.destination) {
              list = list.filter((item) => item.destination === options.destination);
            }
            if (options?.status) {
              list = list.filter((item) => item.status === options.status);
            }
            list.sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
            return { success: true, data: list };
          }
        } catch {}
      }
      return { success: true, data: [] };
    }

    return { success: false, data: [], error: error?.message };
  } catch (err: any) {
    return { success: false, data: [], error: err?.message || "Failed to fetch video showcases" };
  }
}

/**
 * Server Action: Save or update a video showcase item
 * Protected: requires media or admin role
 */
export async function saveVideoShowcaseAction(
  item: Partial<VideoShowcaseItem> & {
    original_url: string;
    title: string;
    destination: VideoDestination;
    platform: "youtube" | "instagram" | "other";
    media_type: "video" | "reel" | "short";
    platform_id: string;
  }
): Promise<{ success: boolean; data?: VideoShowcaseItem; error?: string }> {
  try {
    await assertRole(["media", "admin"]);
    const supabase = getAdminClient();

    const isUpdate = Boolean(item.id);
    const now = new Date().toISOString();

    const recordToSave: VideoShowcaseItem = {
      id: item.id || `vid_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      platform: item.platform,
      media_type: item.media_type,
      original_url: item.original_url,
      platform_id: item.platform_id,
      destination: item.destination,
      title: item.title.trim(),
      description: item.description?.trim() || null,
      thumbnail_url: item.thumbnail_url || "",
      channel_name: item.channel_name?.trim() || null,
      is_featured: Boolean(item.is_featured),
      display_order: typeof item.display_order === "number" ? item.display_order : 0,
      status: item.status || "published",
      created_at: item.created_at || now,
      updated_at: now,
    };

    // If setting as featured, ensure all other items in the same destination have is_featured unset
    if (recordToSave.is_featured) {
      try {
        await supabase
          .from("video_showcases")
          .update({ is_featured: false })
          .eq("destination", recordToSave.destination)
          .neq("id", recordToSave.id);
      } catch (unfeatErr) {
        console.warn("[mediaVideoActions] Single featured update notice:", unfeatErr);
      }
    }

    // Try DB upsert
    const { data: dbData, error: dbErr } = await supabase
      .from("video_showcases")
      .upsert(recordToSave, { onConflict: "id" })
      .select("*")
      .single();

    if (!dbErr && dbData) {
      revalidatePath("/");
      revalidatePath("/media");
      revalidatePath("/media-console");
      return { success: true, data: dbData as VideoShowcaseItem };
    }

    // Fallback store in system_settings if table doesn't exist
    if (dbErr && dbErr.code === "PGRST205") {
      const { data: currentSetting } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", VIDEO_SHOWCASES_STORE_KEY)
        .maybeSingle();

      let currentList: VideoShowcaseItem[] = [];
      if (currentSetting?.setting_value) {
        try {
          const parsed = JSON.parse(currentSetting.setting_value);
          if (Array.isArray(parsed)) currentList = parsed;
        } catch {}
      }

      // If featured, unset others in currentList
      if (recordToSave.is_featured) {
        currentList = currentList.map((c) =>
          c.destination === recordToSave.destination ? { ...c, is_featured: false } : c
        );
      }

      let updatedList: VideoShowcaseItem[];
      if (isUpdate) {
        updatedList = currentList.map((c) => (c.id === recordToSave.id ? recordToSave : c));
      } else {
        updatedList = [recordToSave, ...currentList];
      }

      await supabase.from("system_settings").upsert({
        setting_key: VIDEO_SHOWCASES_STORE_KEY,
        setting_value: JSON.stringify(updatedList),
        updated_at: now,
      });

      revalidatePath("/");
      revalidatePath("/media");
      revalidatePath("/media-console");
      return { success: true, data: recordToSave };
    }

    return { success: false, error: dbErr?.message || "Failed to save video showcase item" };
  } catch (err: any) {
    return { success: false, error: err?.message || "Unauthorized or execution error" };
  }
}

/**
 * Server Action: Delete a video showcase item
 * Protected: requires media or admin role
 */
export async function deleteVideoShowcaseAction(
  id: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["media", "admin"]);
    const supabase = getAdminClient();

    const { error: dbErr } = await supabase
      .from("video_showcases")
      .delete()
      .eq("id", id);

    if (dbErr && dbErr.code === "PGRST205") {
      // Fallback delete
      const { data: currentSetting } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", VIDEO_SHOWCASES_STORE_KEY)
        .maybeSingle();

      if (currentSetting?.setting_value) {
        try {
          const parsed: VideoShowcaseItem[] = JSON.parse(currentSetting.setting_value);
          if (Array.isArray(parsed)) {
            const updated = parsed.filter((item) => item.id !== id);
            await supabase.from("system_settings").upsert({
              setting_key: VIDEO_SHOWCASES_STORE_KEY,
              setting_value: JSON.stringify(updated),
              updated_at: new Date().toISOString(),
            });
          }
        } catch {}
      }
    }

    revalidatePath("/");
    revalidatePath("/media");
    revalidatePath("/media-console");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to delete video item" };
  }
}

/**
 * Server Action: Reorder video showcase items
 * Protected: requires media or admin role
 */
export async function reorderVideoShowcasesAction(
  orderMap: { id: string; display_order: number }[]
): Promise<{ success: boolean; error?: string }> {
  try {
    await assertRole(["media", "admin"]);
    const supabase = getAdminClient();

    let tableUpdated = false;
    for (const item of orderMap) {
      const { error } = await supabase
        .from("video_showcases")
        .update({ display_order: item.display_order })
        .eq("id", item.id);
      if (!error) {
        tableUpdated = true;
      }
    }

    if (!tableUpdated) {
      // Update in fallback store
      const { data: currentSetting } = await supabase
        .from("system_settings")
        .select("setting_value")
        .eq("setting_key", VIDEO_SHOWCASES_STORE_KEY)
        .maybeSingle();

      if (currentSetting?.setting_value) {
        try {
          const parsed: VideoShowcaseItem[] = JSON.parse(currentSetting.setting_value);
          if (Array.isArray(parsed)) {
            const map = new Map(orderMap.map((o) => [o.id, o.display_order]));
            const updated = parsed.map((it) => ({
              ...it,
              display_order: map.has(it.id) ? map.get(it.id)! : it.display_order,
            }));
            await supabase.from("system_settings").upsert({
              setting_key: VIDEO_SHOWCASES_STORE_KEY,
              setting_value: JSON.stringify(updated),
              updated_at: new Date().toISOString(),
            });
          }
        } catch {}
      }
    }

    revalidatePath("/");
    revalidatePath("/media");
    revalidatePath("/media-console");
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to reorder items" };
  }
}

/**
 * Server Action: Fetch Video Section Settings (visibility, subtitles, channel link)
 */
export async function fetchVideoSectionSettingsAction(): Promise<{
  success: boolean;
  data: VideoSectionSettings;
}> {
  try {
    const supabase = getAdminClient();
    const { data: settingData } = await supabase
      .from("system_settings")
      .select("setting_value")
      .eq("setting_key", VIDEO_SECTION_SETTINGS_KEY)
      .maybeSingle();

    if (settingData?.setting_value) {
      try {
        const parsed = JSON.parse(settingData.setting_value);
        return {
          success: true,
          data: { ...DEFAULT_VIDEO_SECTION_SETTINGS, ...parsed },
        };
      } catch {}
    }

    return {
      success: true,
      data: DEFAULT_VIDEO_SECTION_SETTINGS,
    };
  } catch {
    return {
      success: true,
      data: DEFAULT_VIDEO_SECTION_SETTINGS,
    };
  }
}

/**
 * Server Action: Update Video Section Settings
 * Protected: requires media or admin role
 */
export async function updateVideoSectionSettingsAction(
  settings: Partial<VideoSectionSettings>
): Promise<{ success: boolean; data?: VideoSectionSettings; error?: string }> {
  try {
    await assertRole(["media", "admin"]);
    const supabase = getAdminClient();

    const currentRes = await fetchVideoSectionSettingsAction();
    const merged: VideoSectionSettings = {
      ...currentRes.data,
      ...settings,
    };

    const { error } = await supabase.from("system_settings").upsert({
      setting_key: VIDEO_SECTION_SETTINGS_KEY,
      setting_value: JSON.stringify(merged),
      updated_at: new Date().toISOString(),
    });

    if (error) {
      return { success: false, error: error.message };
    }

    revalidatePath("/");
    revalidatePath("/media");
    revalidatePath("/media-console");
    return { success: true, data: merged };
  } catch (err: any) {
    return { success: false, error: err?.message || "Failed to update video settings" };
  }
}
