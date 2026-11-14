"use server";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import {
  ROLE_PASSWORDS,
  ROLE_COOKIE_NAME,
  createSignedRoleToken,
  verifySignedRoleToken,
} from "@/lib/auth";

/**
 * Server Action: Authenticate a non-admin role with its passcode.
 * Sets a cryptographically signed, httpOnly session cookie.
 */
export async function verifyRolePasswordAction(
  role: string,
  passcode: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const cleanRole = (role || "").trim().toLowerCase();
    const expectedPassword = ROLE_PASSWORDS[cleanRole];

    if (!expectedPassword || !passcode || passcode.trim() !== expectedPassword.trim()) {
      return {
        success: false,
        error: "Invalid passcode. Please check your credentials.",
      };
    }

    const token = await createSignedRoleToken(cleanRole);
    const cookieStore = await cookies();

    // Set the cryptographically signed httpOnly session cookie (the only auth evidence used by assertRole)
    cookieStore.set(ROLE_COOKIE_NAME, token, {
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });

    return { success: true };
  } catch (err: any) {
    console.error("[verifyRolePasswordAction] Error:", err);
    return { success: false, error: err?.message || "Failed to authenticate." };
  }
}

/**
 * Server Action: Clear all role sessions and cookies on sign out.
 */
export async function logoutRoleAction(): Promise<{ success: boolean }> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(ROLE_COOKIE_NAME);
    cookieStore.delete("mock_auth_role");
    cookieStore.delete("mock_auth_authenticated");
    cookieStore.delete("cog_announce_session");
    return { success: true };
  } catch (err) {
    console.error("[logoutRoleAction] Error:", err);
    return { success: false };
  }
}

/**
 * Server Action: Authoritatively get the current active role from the signed session.
 */
export async function getRoleSessionAction(): Promise<string | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(ROLE_COOKIE_NAME)?.value;
    return await verifySignedRoleToken(token);
  } catch {
    return null;
  }
}

/**
 * Server Action: Set cryptographically signed admin role session after successful admin login.
 */
export async function setAdminSessionAction(): Promise<{ success: boolean }> {
  try {
    const cookieStore = await cookies();

    // 1. Require a live Supabase Auth session before issuing any admin role token
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !anonKey) return { success: false };

    const ssrSupabase = createServerClient(supabaseUrl, anonKey, {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll() {},
      },
    });
    const { data: { user } } = await ssrSupabase.auth.getUser();
    if (!user) return { success: false };

    // 2. Require the user to be flagged as an admin in Supabase Auth metadata
    const userRole =
      user.app_metadata?.role ??
      user.user_metadata?.role ??
      (user as any)?.raw_user_meta_data?.role;
    if (userRole !== "admin") return { success: false };

    // 3. Issue only the cryptographically signed, httpOnly role cookie
    const token = await createSignedRoleToken("admin");
    cookieStore.set(ROLE_COOKIE_NAME, token, {
      path: "/",
      maxAge: 60 * 60 * 24 * 7, // 7 days
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });

    return { success: true };
  } catch (err) {
    console.error("[setAdminSessionAction] Error:", err);
    return { success: false };
  }
}

/**
 * Server Action Guard: Asserts that the current request has one of the allowed roles.
 * Trusts only the HMAC-signed role session cookie (and, for admin, a verified Supabase admin session).
 * Throws an Error if unauthorized.
 */
export async function assertRole(allowedRoles: string[]): Promise<string> {
  const cookieStore = await cookies();

  // 1. Only the HMAC-signed role cookie counts as auth evidence
  const token = cookieStore.get(ROLE_COOKIE_NAME)?.value;
  const verifiedRole = await verifySignedRoleToken(token);

  if (verifiedRole) {
    if (allowedRoles.includes(verifiedRole) || verifiedRole === "admin") {
      return verifiedRole;
    }
  }

  // 2. If 'admin' is required, additionally accept a verified Supabase admin session
  if (allowedRoles.includes("admin")) {
    try {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (supabaseUrl && anonKey) {
        const ssrSupabase = createServerClient(supabaseUrl, anonKey, {
          cookies: {
            getAll() {
              return cookieStore.getAll();
            },
            setAll() {},
          },
        });
        const {
          data: { user },
        } = await ssrSupabase.auth.getUser();

        if (
          user &&
          (user.app_metadata?.role === "admin" ||
            user.user_metadata?.role === "admin" ||
            (user as any)?.raw_user_meta_data?.role === "admin")
        ) {
          return "admin";
        }
      }
    } catch (e) {
      console.warn("[assertRole] Supabase user check note:", e);
    }
  }

  throw new Error(
    `Unauthorized: You do not have permission to perform this action. Required role: ${allowedRoles.join(
      ", "
    )}.`
  );
}

