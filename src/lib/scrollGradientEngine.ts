/**
 * COGNIZIUM 2026 — SCROLL-SCRUBBED GRADIENT MORPHING ENGINE
 * 
 * Manages deterministic, progress-driven continuous gradient interpolation across
 * the approved 7-gradient cyclic palette:
 * - G1: linear-gradient(135deg, #8CF5F0, #EEF7AC) [Cyan Lime]
 * - G2: linear-gradient(135deg, #EEF7AC, #FFC9A8) [Lime Peach]
 * - G3: linear-gradient(135deg, #FFC9A8, #F8B9DD) [Peach Rose]
 * - G4: linear-gradient(135deg, #F8B9DD, #C9B8F5) [Rose Lavender]
 * - G5: linear-gradient(135deg, #C9B8F5, #8CC8F5) [Lavender Sky]
 * - G6: linear-gradient(135deg, #8CC8F5, #A8F5C8) [Sky Mint]
 * - G7: linear-gradient(135deg, #A8F5C8, #8CF5F0) [Mint Cyan]
 * - G8: Repeat G1 (linear-gradient(135deg, #8CF5F0, #EEF7AC))
 * 
 * Updates CSS Custom Properties directly on document.documentElement via requestAnimationFrame
 * with ZERO React re-renders, enabling smooth 60-120 FPS compositor execution.
 */

export type GradientId = "G1" | "G2" | "G3" | "G4" | "G5" | "G6" | "G7" | "G8";

export interface GradientKeyframe {
  id: GradientId | string;
  name: string;
  startHex: string;
  endHex: string;
  startRgb: [number, number, number];
  endRgb: [number, number, number];
}

export const GRADIENT_KEYFRAMES: GradientKeyframe[] = [
  {
    id: "G1",
    name: "Cyan Lime",
    startHex: "#8CF5F0",
    endHex: "#EEF7AC",
    startRgb: [140, 245, 240],
    endRgb: [238, 247, 172],
  },
  {
    id: "G2",
    name: "Lime Peach",
    startHex: "#EEF7AC",
    endHex: "#FFC9A8",
    startRgb: [238, 247, 172],
    endRgb: [255, 201, 168],
  },
  {
    id: "G3",
    name: "Peach Rose",
    startHex: "#FFC9A8",
    endHex: "#F8B9DD",
    startRgb: [255, 201, 168],
    endRgb: [248, 185, 221],
  },
  {
    id: "G4",
    name: "Rose Lavender",
    startHex: "#F8B9DD",
    endHex: "#C9B8F5",
    startRgb: [248, 185, 221],
    endRgb: [201, 184, 245],
  },
  {
    id: "G5",
    name: "Lavender Sky",
    startHex: "#C9B8F5",
    endHex: "#8CC8F5",
    startRgb: [201, 184, 245],
    endRgb: [140, 200, 245],
  },
  {
    id: "G6",
    name: "Sky Mint",
    startHex: "#8CC8F5",
    endHex: "#A8F5C8",
    startRgb: [140, 200, 245],
    endRgb: [168, 245, 200],
  },
  {
    id: "G7",
    name: "Mint Cyan",
    startHex: "#A8F5C8",
    endHex: "#8CF5F0",
    startRgb: [168, 245, 200],
    endRgb: [140, 245, 240],
  },
  {
    id: "G8",
    name: "Cyan Lime (Cycle Repeat)",
    startHex: "#8CF5F0",
    endHex: "#EEF7AC",
    startRgb: [140, 245, 240],
    endRgb: [238, 247, 172],
  },
];

export interface GradientDiagnostics {
  scrollY: number;
  scrollPercent: number;
  fromKeyframe: GradientKeyframe;
  toKeyframe: GradientKeyframe;
  factorT: number;
  currentStartHex: string;
  currentEndHex: string;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function interpolateRgb(
  rgb1: [number, number, number],
  rgb2: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(lerp(rgb1[0], rgb2[0], t)),
    Math.round(lerp(rgb1[1], rgb2[1], t)),
    Math.round(lerp(rgb1[2], rgb2[2], t)),
  ];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const clamp = (val: number) => Math.max(0, Math.min(255, Math.round(val)));
  return (
    "#" +
    clamp(r).toString(16).padStart(2, "0") +
    clamp(g).toString(16).padStart(2, "0") +
    clamp(b).toString(16).padStart(2, "0")
  ).toUpperCase();
}

/**
 * Calculates continuous interpolated colors at normalized progress t [0..1]
 * across sequential intervals connecting each section milestone.
 */
export function calculateGradientState(
  scrollY: number,
  milestones: number[]
): GradientDiagnostics {
  const numMilestones = milestones.length;
  const maxScroll = Math.max(1, milestones[numMilestones - 1]);
  const scrollPercent = Math.max(0, Math.min(100, (scrollY / maxScroll) * 100));

  let fromIdx = 0;
  let toIdx = 1;
  let intervalT = 0;

  if (scrollY <= milestones[0]) {
    fromIdx = 0;
    toIdx = 0;
    intervalT = 0;
  } else if (scrollY >= milestones[numMilestones - 1]) {
    fromIdx = numMilestones - 1;
    toIdx = numMilestones - 1;
    intervalT = 1;
  } else {
    // Find the active milestone interval
    for (let i = 0; i < numMilestones - 1; i++) {
      const mStart = milestones[i];
      const mEnd = milestones[i + 1];
      const isLast = i === numMilestones - 2;
      if (scrollY >= mStart && (isLast ? scrollY <= mEnd : scrollY < mEnd)) {
        fromIdx = i;
        toIdx = i + 1;
        const range = Math.max(1, mEnd - mStart);
        intervalT = Math.max(0, Math.min(1, (scrollY - mStart) / range));
        break;
      }
    }
  }

  // Handle cyclic keyframe mapping for arbitrary number of sections
  const getKeyframe = (idx: number): GradientKeyframe => {
    if (idx < GRADIENT_KEYFRAMES.length) {
      return GRADIENT_KEYFRAMES[idx];
    }
    // Cyclic repeat across G1..G7 for any index beyond 7
    return GRADIENT_KEYFRAMES[idx % 7];
  };

  const fromKf = getKeyframe(fromIdx);
  const toKf = getKeyframe(toIdx);

  const currentStartRgb = interpolateRgb(fromKf.startRgb, toKf.startRgb, intervalT);
  const currentEndRgb = interpolateRgb(fromKf.endRgb, toKf.endRgb, intervalT);

  return {
    scrollY,
    scrollPercent: parseFloat(scrollPercent.toFixed(1)),
    fromKeyframe: fromKf,
    toKeyframe: toKf,
    factorT: parseFloat(intervalT.toFixed(3)),
    currentStartHex: rgbToHex(currentStartRgb),
    currentEndHex: rgbToHex(currentEndRgb),
  };
}

/**
 * Directly writes CSS variables to document.documentElement with 135deg linear-gradient.
 */
export function applyGradientCssVariables(
  startHex: string,
  endHex: string,
  startRgb?: [number, number, number],
  endRgb?: [number, number, number]
): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.style.setProperty("--cognizium-gradient-start", startHex);
  root.style.setProperty("--cognizium-gradient-end", endHex);
  root.style.setProperty(
    "--cognizium-gradient-linear",
    `linear-gradient(135deg, ${startHex}, ${endHex})`
  );

  if (startRgb) {
    root.style.setProperty(
      "--cognizium-gradient-start-rgb",
      `${startRgb[0]}, ${startRgb[1]}, ${startRgb[2]}`
    );
  }
  if (endRgb) {
    root.style.setProperty(
      "--cognizium-gradient-end-rgb",
      `${endRgb[0]}, ${endRgb[1]}, ${endRgb[2]}`
    );
  }
}

/**
 * Measures actual section anchors in the DOM and caches their vertical offsets.
 * Guarantees zero DOM read thrashing during active scroll frames.
 * 
 * 8-Milestone Mapping:
 * Section 1: Hero Top (0px) -> G1
 * Section 2: About (#about) -> G2
 * Section 3: Theme (#theme) -> G3
 * Section 4: Brochure CTA (#brochure-cta) -> G4
 * Section 5: Festival Stages (#stages) -> G5
 * Section 6: Championship Standings (#leaderboard) -> G6
 * Section 7: Beyond the Frame (#beyond-the-frame) -> G7
 * Section 8: Moments in Motion (#moments-in-motion) -> G8 (Cycle Repeat G1)
 * Section 9: Gallery & Highlights (#gallery) -> G2
 * Section 10: Page Bottom / Footer (#footer / maxScroll) -> G3
 */
export function measureMilestoneOffsets(): number[] {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return [0, 700, 1400, 2100, 2800, 3500, 4200, 4900, 5600, 6300];
  }

  const scrollY = window.scrollY || window.pageYOffset || 0;
  const docHeight = document.documentElement.scrollHeight;
  const winHeight = window.innerHeight;
  const maxScroll = Math.max(1, docHeight - winHeight);

  const getElementAnchor = (id: string, fallbackRatio: number): number => {
    const el = document.getElementById(id);
    if (!el) return maxScroll * fallbackRatio;
    const rect = el.getBoundingClientRect();
    const top = rect.top + scrollY;
    // Anchor trigger point at ~30% into the section height
    return Math.max(0, Math.min(maxScroll, top + rect.height * 0.30));
  };

  const m0 = 0; // Section 1: Hero Top: 100% G1
  const m1 = getElementAnchor("about", 0.12); // Section 2: About / Decimal Voices: G2
  const m2 = getElementAnchor("theme", 0.22); // Section 3: Theme / Cosmic Precision: G3
  const m3 = getElementAnchor("brochure-cta", 0.32); // Section 4: Brochure CTA Banner: G4
  const m4 = getElementAnchor("stages", 0.44); // Section 5: Stages & Zones: G5
  const m5 = getElementAnchor("latest-results", 0.54); // Section 6: Latest Results (NEW)
  const m6 = getElementAnchor("leaderboard", 0.64); // Section 7: Standings Showcase: G6
  const m7 = getElementAnchor("beyond-the-frame", 0.74); // Section 8: Beyond the Frame (YouTube 16:9): G7
  const m8 = getElementAnchor("moments-in-motion", 0.84); // Section 9: Moments in Motion (Reels/Shorts 9:16): G8
  const m9 = getElementAnchor("gallery", 0.92); // Section 10: Gallery & Highlights
  const m10 = maxScroll; // Section 11: Footer / Page Bottom

  // Enforce strictly monotonic milestones
  const raw = [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10];
  const milestones: number[] = [0];

  for (let i = 1; i < raw.length; i++) {
    milestones.push(Math.max(milestones[i - 1] + 50, raw[i]));
  }

  return milestones;
}
