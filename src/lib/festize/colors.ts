/**
 * COGNIZIUM 2026 — TEAM & HOUSE PALETTE
 * Provides high-contrast, accessible visual identities for all festival teams and rank badges.
 */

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
  switch (place) {
    case 1:
      return {
        bg: "bg-[#86f5f6]",
        text: "text-black",
        border: "border-[#86f5f6]/40",
        label: "1ST PLACE",
      };
    case 2:
      return {
        bg: "bg-[#f5f8a9]",
        text: "text-black",
        border: "border-[#f5f8a9]/40",
        label: "2ND PLACE",
      };
    case 3:
      return {
        bg: "bg-[#a8f5d0]",
        text: "text-black",
        border: "border-[#a8f5d0]/40",
        label: "3RD PLACE",
      };
    default:
      return {
        bg: "bg-zinc-800",
        text: "text-zinc-300",
        border: "border-zinc-700",
        label: `${place}TH PLACE`,
      };
  }
}
