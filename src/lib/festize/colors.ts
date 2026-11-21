/**
 * COGNIZIUM 2026 — TEAM & HOUSE PALETTE
 * Provides high-contrast, accessible visual identities for all festival teams and rank badges.
 */

import { getRankBadgeClass as getUnifiedRankBadgeClass, RANK_PALETTE } from "@/lib/rankStyles";

export { RANK_PALETTE };

export const FESTIZE_TEAM_COLORS: Record<string, string> = {
  NABLAX: "#86f5f6",
  MATRIX: "#f5f8a9",
  SCALARX: "#a8f5d0",
  NOMOPHY: "#38bdf8",
  LOGIPHY: "#fb7185",
  METRIPHY: "#c084fc",
  DECIPHY: "#ec4899",
  AXIOPHY: "#f59e0b",
  RADIPHY: "#06b6d4",
};

export function getFestizeTeamColor(teamName?: string | null): string {
  if (!teamName) return "#86f5f6";
  const normalized = teamName.trim().toUpperCase();
  return FESTIZE_TEAM_COLORS[normalized] || "#86f5f6";
}

export function getRankBadgeClass(place: number): {
  bg: string;
  text: string;
  border: string;
  label: string;
} {
  const badge = getUnifiedRankBadgeClass(place);
  return {
    bg: badge.bg,
    text: badge.text,
    border: badge.border,
    label: badge.label,
  };
}
