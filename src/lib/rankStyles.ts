/**
 * COGNIZIUM 2026 — GLOBAL RANK & PODIUM STYLING UTILITY
 * Theme: Zarrah Horizon | The Next Decimal
 * 
 * Approved Unified Ranking Palette:
 * - 1st Place (Cyan):
 *     Background: #7CF4F1
 *     Text (on badge): #092124
 *     Bare Text on Dark: #7CF4F1
 * - 2nd Place (Pale Yellow):
 *     Background: #F5F7A4
 *     Text (on badge): #25270A
 *     Bare Text on Dark: #F5F7A4
 * - 3rd Place (Bronze):
 *     Background: #D99B72
 *     Text (on badge): #21130D
 *     Bare Text on Dark: #D99B72 (High contrast, never #21130D on dark!)
 * 
 * Strict Contrast Rule:
 * #21130D is a dark brown text color that MUST ONLY be used as text ON TOP OF
 * the #D99B72 bronze badge background. For unbadged text, card borders, or accents
 * rendered directly against the dark page background, use #D99B72.
 */

export interface RankBadgeDefinition {
  bg: string;
  text: string;
  border: string;
  label: string;
  ordinal: string;
  hexBg: string;
  hexText: string;
  hexBorder: string;
  hexAccent: string; // Safe for bare text on dark surfaces
  cardBorderClass: string;
  cardBgSubtleClass: string;
  shadowGlowClass: string;
}

export const RANK_PALETTE = {
  1: {
    bg: "bg-[#7CF4F1]",
    text: "text-[#092124]",
    border: "border-[#7CF4F1]/40",
    label: "1ST PLACE",
    ordinal: "1st",
    hexBg: "#7CF4F1",
    hexText: "#092124",
    hexBorder: "#7CF4F1",
    hexAccent: "#7CF4F1",
    cardBorderClass: "border-[#7CF4F1]/50 shadow-[0_0_30px_rgba(124,244,241,0.15)]",
    cardBgSubtleClass: "bg-[#7CF4F1]/10",
    shadowGlowClass: "shadow-[0_0_20px_rgba(124,244,241,0.2)]",
  },
  2: {
    bg: "bg-[#F5F7A4]",
    text: "text-[#25270A]",
    border: "border-[#F5F7A4]/40",
    label: "2ND PLACE",
    ordinal: "2nd",
    hexBg: "#F5F7A4",
    hexText: "#25270A",
    hexBorder: "#F5F7A4",
    hexAccent: "#F5F7A4",
    cardBorderClass: "border-[#F5F7A4]/40",
    cardBgSubtleClass: "bg-[#F5F7A4]/10",
    shadowGlowClass: "shadow-[0_0_20px_rgba(245,247,164,0.15)]",
  },
  3: {
    bg: "bg-[#D99B72]",
    text: "text-[#21130D]",
    border: "border-[#D99B72]/40",
    label: "3RD PLACE",
    ordinal: "3rd",
    hexBg: "#D99B72",
    hexText: "#21130D",
    hexBorder: "#D99B72",
    hexAccent: "#D99B72",
    cardBorderClass: "border-[#D99B72]/40",
    cardBgSubtleClass: "bg-[#D99B72]/10",
    shadowGlowClass: "shadow-[0_0_20px_rgba(217,155,114,0.15)]",
  },
} as const;

export const DEFAULT_RANK_BADGE: RankBadgeDefinition = {
  bg: "bg-zinc-800",
  text: "text-zinc-300",
  border: "border-zinc-700",
  label: "PARTICIPANT",
  ordinal: "",
  hexBg: "#27272a",
  hexText: "#d4d4d8",
  hexBorder: "#3f3f46",
  hexAccent: "#a1a1aa",
  cardBorderClass: "border-zinc-800",
  cardBgSubtleClass: "bg-zinc-900/20",
  shadowGlowClass: "",
};

/**
 * Returns complete styling definition for a given rank / place (1, 2, 3 or higher).
 */
export function getRankBadgeClass(place?: number | string | null): RankBadgeDefinition {
  const numericPlace = typeof place === "string" ? parseInt(place, 10) : Number(place);

  if (numericPlace === 1) return RANK_PALETTE[1];
  if (numericPlace === 2) return RANK_PALETTE[2];
  if (numericPlace === 3) return RANK_PALETTE[3];

  if (Number.isFinite(numericPlace) && numericPlace > 0) {
    return {
      ...DEFAULT_RANK_BADGE,
      label: `${numericPlace}TH PLACE`,
      ordinal: `${numericPlace}th`,
    };
  }

  return DEFAULT_RANK_BADGE;
}

/**
 * High-contrast foreground text color when rendered directly on dark surfaces (not in a filled badge).
 * Ensures #21130D is NEVER assigned directly on the dark page background.
 */
export function getRankTextAccent(place?: number | string | null): string {
  const badge = getRankBadgeClass(place);
  return badge.hexAccent;
}

/**
 * Card border class for top-3 podium cards and result item highlights.
 */
export function getRankCardBorder(place?: number | string | null): string {
  const badge = getRankBadgeClass(place);
  return badge.cardBorderClass;
}
