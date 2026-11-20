"use client";

import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import Image from "next/image";

const REVEAL_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const HOVER_EASING = "cubic-bezier(0.25, 1, 0.5, 1)";

export interface FestivalPhoto {
  src: string;
  alt: string;
  title: string;
  tag: string;
}

export const FESTIVAL_PHOTOS: FestivalPhoto[] = [
  {
    src: "/pic1.jpeg",
    alt: "Cognizium festival atmosphere and stage celebrations",
    title: "Stage & Atmosphere",
    tag: "CELEBRATION",
  },
  {
    src: "/pic2.jpeg",
    alt: "Scholarly dialogues, debates, and intellectual pursuits",
    title: "Intellectual Depth",
    tag: "ACADEMIA",
  },
  {
    src: "/pic3.jpeg",
    alt: "Artistic brilliance, painting, and creative showcases",
    title: "Creative Arts",
    tag: "FINE ARTS",
  },
  {
    src: "/pic4.jpeg",
    alt: "Zarrah Horizon championship spirit and student camaraderie",
    title: "Zarrah Horizon",
    tag: "HORIZON 2026",
  },
];

function useDeviceIsTouch(): boolean {
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    setIsTouch(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsTouch(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return isTouch;
}

function usePrefersReducedMotion(): boolean {
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return prefersReduced;
}

function useBreakpoint(): "mobile" | "tablet" | "desktop" {
  const [breakpoint, setBreakpoint] = useState<"mobile" | "tablet" | "desktop">("desktop");

  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      if (w < 640) setBreakpoint("mobile");
      else if (w < 1024) setBreakpoint("tablet");
      else setBreakpoint("desktop");
    };
    update();
    window.addEventListener("resize", update, { passive: true });
    return () => window.removeEventListener("resize", update);
  }, []);

  return breakpoint;
}

export interface CardFanProps {
  /** Optional custom card elements (if omitted, uses the 4 festival photos) */
  cards?: React.ReactNode[];
  /** Card elements passed as children */
  children?: React.ReactNode;
  /** Horizontal distance between card centers in px (responsive default applied if not set) */
  cardGap?: number;
  /** Rotations for each card in degrees (default: [-7, -2.5, 2.5, 7]) */
  rotations?: number[];
  /** Vertical lift of the active card on hover/tap in px (default: 26) */
  hoverLift?: number;
  /** How far neighboring cards spread away from active card in px (default: 24) */
  neighborSpread?: number;
  /** Intro reveal duration per card in ms (default: 850) */
  revealDuration?: number;
  /** Delay between each card's reveal in ms (default: 70) */
  revealStagger?: number;
  /** IntersectionObserver visibility threshold 0–1 (default: 0.2) */
  revealThreshold?: number;
  /** Hover/spread transition duration in ms (default: 380) */
  hoverDuration?: number;
  /** Show subtle diagonal gloss highlight on active card (default: true) */
  showShine?: boolean;
  /** Dim non-active cards when a card is active (default: true) */
  showDarken?: boolean;
  /** Opacity of the dim overlay on non-active cards (default: 0.18) */
  darkenAmount?: number;
  /** Optional callback fired when a card is clicked/tapped */
  onCardClick?: (index: number) => void;
  className?: string;
  style?: React.CSSProperties;
}

export default function CardFan({
  cards,
  children,
  cardGap: customCardGap,
  rotations: customRotations,
  hoverLift = 26,
  neighborSpread = 24,
  revealDuration = 850,
  revealStagger = 70,
  revealThreshold = 0.2,
  hoverDuration = 380,
  showShine = true,
  showDarken = true,
  darkenAmount = 0.18,
  onCardClick,
  className,
  style,
}: CardFanProps) {
  const isTouch = useDeviceIsTouch();
  const prefersReducedMotion = usePrefersReducedMotion();
  const breakpoint = useBreakpoint();

  // Responsive card geometry defaults
  const cardGap = useMemo(() => {
    if (typeof customCardGap === "number") return customCardGap;
    if (breakpoint === "mobile") return 44;
    if (breakpoint === "tablet") return 58;
    return 74;
  }, [customCardGap, breakpoint]);

  const cardDimensions = useMemo(() => {
    if (breakpoint === "mobile") {
      return { width: 136, height: 192, stageHeight: 260 };
    }
    if (breakpoint === "tablet") {
      return { width: 165, height: 232, stageHeight: 300 };
    }
    return { width: 196, height: 276, stageHeight: 340 };
  }, [breakpoint]);

  const rotations = useMemo(() => {
    if (customRotations && customRotations.length > 0) return customRotations;
    if (breakpoint === "mobile") return [-5.5, -2, 2, 5.5];
    return [-7, -2.5, 2.5, 7];
  }, [customRotations, breakpoint]);

  const yOffsets = useMemo(() => {
    return [0, -3, -3, 0];
  }, []);

  // Built-in cards: render the 4 festival photos if no custom cards are provided
  const defaultPhotoCards = useMemo(() => {
    return FESTIVAL_PHOTOS.map((photo, i) => (
      <div
        key={`festival-photo-${i}`}
        className="group relative w-full h-full rounded-2xl overflow-hidden bg-zinc-950 border border-white/[0.12] shadow-[0_16px_36px_rgba(0,0,0,0.7)] select-none transition-colors duration-300 hover:border-[#B4D3D9]/60"
        style={{ width: `${cardDimensions.width}px`, height: `${cardDimensions.height}px` }}
      >
        <Image
          src={photo.src}
          alt={photo.alt}
          fill
          sizes="(max-width: 640px) 140px, (max-width: 1024px) 170px, 200px"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          priority={i === 0}
        />

        {/* Fine hairline inner accent border */}
        <div className="absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10 pointer-events-none" />
      </div>
    ));
  }, [cardDimensions]);

  const slots = useMemo(() => {
    if (cards && cards.length > 0) return cards.filter(Boolean);
    const childrenArray = React.Children.toArray(children).filter(Boolean);
    if (childrenArray.length > 0) return childrenArray;
    return defaultPhotoCards;
  }, [cards, children, defaultPhotoCards]);

  const count = slots.length;

  const [phase, setPhase] = useState<"waiting" | "revealing" | "open">(
    prefersReducedMotion ? "open" : "waiting"
  );
  const [hoverIndex, setHoverIndex] = useState(-1);
  const [tappedIndex, setTappedIndex] = useState(-1);
  const [engaged, setEngaged] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const mountedRef = useRef(true);
  const hoverRef = useRef(-1);
  const rafRef = useRef(0);
  const lastMouseRef = useRef<{ x: number; y: number } | null>(null);
  const hasRevealedRef = useRef(false);
  const cardBoundsRef = useRef<DOMRect | null>(null);
  const timersRef = useRef<number[]>([]);

  // Unique keyframe identifier
  const rawId = useId();
  const animId = useMemo(
    () => `cf_${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`,
    [rawId]
  );

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const addTimer = useCallback((fn: () => void, ms: number) => {
    timersRef.current.push(window.setTimeout(fn, ms));
  }, []);

  // Compute resting X positions centered around 0
  const basePositions = useMemo(() => {
    if (count === 0) return [];
    const mid = (count - 1) / 2;
    return Array.from({ length: count }, (_, i) =>
      Math.round((i - mid) * cardGap)
    );
  }, [count, cardGap]);

  const staggerDelays = useMemo(() => {
    return Array.from({ length: count }, (_, i) => i * revealStagger);
  }, [count, revealStagger]);

  const maxStaggerDelay = useMemo(
    () => (staggerDelays.length ? Math.max(...staggerDelays) : 0),
    [staggerDelays]
  );

  const revealOrigin = useMemo(() => {
    if (count === 0) return 60;
    return Math.abs(basePositions[count - 1] || 60) + 40;
  }, [basePositions, count]);

  const runReveal = useCallback(() => {
    if (prefersReducedMotion) {
      setPhase("open");
      return;
    }
    clearTimers();
    setPhase("revealing");
    setHoverIndex(-1);
    setEngaged(false);
    setTappedIndex(-1);
    hoverRef.current = -1;
    const fullTime = maxStaggerDelay + revealDuration + 100;
    addTimer(() => {
      if (mountedRef.current) setPhase("open");
    }, fullTime);
  }, [prefersReducedMotion, maxStaggerDelay, revealDuration, clearTimers, addTimer]);

  useEffect(() => {
    if (prefersReducedMotion) {
      setPhase("open");
      return;
    }
    if (count === 0 || !rootRef.current) return;
    hasRevealedRef.current = false;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry && entry.isIntersecting && !hasRevealedRef.current) {
          hasRevealedRef.current = true;
          runReveal();
          observer.disconnect();
        }
      },
      { threshold: revealThreshold }
    );
    observer.observe(rootRef.current);
    return () => observer.disconnect();
  }, [count, runReveal, revealThreshold, prefersReducedMotion]);

  const measureCardBounds = useCallback(() => {
    if (!stageRef.current || count === 0) return;
    const cardEls = stageRef.current.querySelectorAll("[data-fan-card]");
    if (cardEls.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    cardEls.forEach((card) => {
      const r = card.getBoundingClientRect();
      if (r.left < minX) minX = r.left;
      if (r.top < minY) minY = r.top;
      if (r.right > maxX) maxX = r.right;
      if (r.bottom > maxY) maxY = r.bottom;
    });
    cardBoundsRef.current = new DOMRect(
      minX,
      minY,
      maxX - minX,
      maxY - minY
    );
  }, [count]);

  const isWithinHoverZone = useCallback((clientX: number, clientY: number) => {
    const bounds = cardBoundsRef.current;
    if (!bounds) return false;
    const padX = bounds.width * 0.2;
    const padY = bounds.height * 0.2;
    return (
      clientX >= bounds.left - padX &&
      clientX <= bounds.right + padX &&
      clientY >= bounds.top - padY &&
      clientY <= bounds.bottom + padY
    );
  }, []);

  const findClosest = useCallback(
    (clientX: number) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || count === 0) return -1;
      const mx = clientX - rect.left - rect.width / 2;
      let closest = 0;
      let minDist = Infinity;
      for (let i = 0; i < basePositions.length; i++) {
        const d = Math.abs(mx - basePositions[i]);
        if (d < minDist) {
          minDist = d;
          closest = i;
        }
      }
      return closest;
    },
    [basePositions, count]
  );

  const clearHover = useCallback(() => {
    hoverRef.current = -1;
    setHoverIndex(-1);
    setEngaged(false);
  }, []);

  useEffect(() => {
    if (phase !== "open") return;
    const measure = () => requestAnimationFrame(measureCardBounds);
    measure();
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", measure, { passive: true });
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [phase, measureCardBounds]);

  // Touch listener to reset tapped state when tapping elsewhere
  useEffect(() => {
    if (!isTouch || phase !== "open") return;
    const handler = (e: TouchEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest("[data-fan-card]")) {
        setTappedIndex(-1);
      }
    };
    document.addEventListener("touchstart", handler, { passive: true });
    return () => document.removeEventListener("touchstart", handler);
  }, [isTouch, phase]);

  const handleCardClick = useCallback(
    (i: number) => {
      if (phase !== "open") return;
      if (isTouch) {
        setTappedIndex((prev) => (prev === i ? -1 : i));
      }
      onCardClick?.(i);
    },
    [phase, isTouch, onCardClick]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (isTouch) return;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      if (phase !== "open" || count === 0) return;
      if (!isWithinHoverZone(e.clientX, e.clientY)) {
        if (engaged) clearHover();
        return;
      }
      if (!engaged) setEngaged(true);
      if (rafRef.current) return;
      const cx = e.clientX;
      rafRef.current = requestAnimationFrame(() => {
        rafRef.current = 0;
        const closest = findClosest(cx);
        if (closest >= 0 && closest !== hoverRef.current) {
          hoverRef.current = closest;
          setHoverIndex(closest);
        }
      });
    },
    [phase, count, engaged, findClosest, isWithinHoverZone, clearHover, isTouch]
  );

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handleCardEnter = useCallback(
    (i: number) => {
      if (isTouch || phase !== "open") return;
      if (!engaged) setEngaged(true);
      hoverRef.current = i;
      setHoverIndex(i);
    },
    [phase, engaged, isTouch]
  );

  const handleMouseLeave = useCallback(() => {
    if (isTouch) return;
    lastMouseRef.current = null;
    clearHover();
  }, [clearHover, isTouch]);

  const activeIndex = isTouch ? tappedIndex : hoverIndex;

  // Compute card transforms with subtle rotation, lift, and neighbor spreading
  const cardTransforms = useMemo(() => {
    return basePositions.map((base, i) => {
      let tx = base;
      let ty = yOffsets[i] ?? 0;
      let rot = rotations[i] ?? 0;
      let scale = 1;
      let zIndex = i + 1;

      if (activeIndex >= 0) {
        if (i === activeIndex) {
          ty = -hoverLift;
          rot = (rotations[i] ?? 0) * 0.25; // subtly straightens toward viewer
          scale = 1.05; // slightly scales
          zIndex = count + 10; // comes visually forward
        } else if (i < activeIndex) {
          const dist = activeIndex - i;
          tx = base - Math.round(neighborSpread / dist);
          rot = (rotations[i] ?? 0) - 1.5;
          scale = 0.98;
        } else {
          const dist = i - activeIndex;
          tx = base + Math.round(neighborSpread / dist);
          rot = (rotations[i] ?? 0) + 1.5;
          scale = 0.98;
        }
      }

      return { tx, ty, rot, scale, zIndex };
    });
  }, [basePositions, yOffsets, rotations, activeIndex, hoverLift, neighborSpread, count]);

  const buildTransform = useCallback(
    (tx: number, ty: number, rot: number, scale: number) => {
      return `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) rotate(${rot}deg) scale(${scale})`;
    },
    []
  );

  const keyframeStyles = useMemo(
    () => `
      @keyframes ${animId} {
        0% {
          transform: translate(calc(-50% + ${revealOrigin}px), -50%) rotate(0deg) scale(0.6);
          transform-origin: center bottom;
          opacity: 0;
        }
        25% {
          opacity: 1;
        }
        100% {
          transform: translate(calc(-50% + var(--cf-x)), calc(-50% + var(--cf-y))) rotate(var(--cf-rot)) scale(1);
          transform-origin: center bottom;
          opacity: 1;
        }
      }
    `,
    [animId, revealOrigin]
  );

  const getCardStyle = useCallback(
    (index: number): React.CSSProperties => {
      const base = basePositions[index] ?? 0;
      const baseRot = rotations[index] ?? 0;
      const baseY = yOffsets[index] ?? 0;
      const restingZ = index + 1;

      if (phase === "waiting") {
        return {
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: `translate(calc(-50% + ${base}px), calc(-50% + ${baseY}px)) rotate(${baseRot}deg) scale(0.7)`,
          opacity: 0,
          zIndex: restingZ,
          pointerEvents: "none",
          transformOrigin: "center bottom",
        };
      }

      if (phase === "revealing") {
        const delay = staggerDelays[index] ?? 0;
        return {
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: `translate(calc(-50% + ${revealOrigin}px), -50%) rotate(0deg) scale(0.6)`,
          opacity: 0,
          zIndex: restingZ,
          pointerEvents: "none",
          transformOrigin: "center bottom",
          animation: `${animId} ${revealDuration}ms ${REVEAL_EASING} ${delay}ms both`,
          ["--cf-x" as string]: `${base}px`,
          ["--cf-y" as string]: `${baseY}px`,
          ["--cf-rot" as string]: `${baseRot}deg`,
        };
      }

      const { tx, ty, rot, scale, zIndex } = cardTransforms[index] ?? {
        tx: base,
        ty: baseY,
        rot: baseRot,
        scale: 1,
        zIndex: restingZ,
      };

      return {
        position: "absolute",
        left: "50%",
        top: "50%",
        zIndex,
        transform: buildTransform(tx, ty, rot, scale),
        transition: prefersReducedMotion
          ? "none"
          : `transform ${hoverDuration}ms ${HOVER_EASING}`,
        pointerEvents: "auto",
        cursor: "pointer",
        transformOrigin: "center bottom",
      };
    },
    [
      phase,
      basePositions,
      rotations,
      yOffsets,
      revealOrigin,
      animId,
      revealDuration,
      staggerDelays,
      cardTransforms,
      hoverDuration,
      buildTransform,
      prefersReducedMotion,
    ]
  );

  if (count === 0) return null;

  return (
    <div
      ref={rootRef}
      className={className}
      role="region"
      aria-label="Cognizium Festival Photo Card Fan"
      style={{
        width: "100%",
        height: `${cardDimensions.stageHeight}px`,
        position: "relative",
        overflow: "visible",
        ...style,
      }}
    >
      <style dangerouslySetInnerHTML={{ __html: keyframeStyles }} />
      <div
        ref={stageRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={{
          position: "absolute",
          inset: 0,
          cursor: !isTouch && engaged ? "pointer" : undefined,
        }}
      >
        {slots.map((card, i) => {
          const isDarkened = showDarken && activeIndex >= 0 && i !== activeIndex;
          const isActive = activeIndex === i;

          return (
            <div
              key={`card-${i}`}
              data-fan-card=""
              style={getCardStyle(i)}
              onMouseEnter={() => handleCardEnter(i)}
              onClick={() => handleCardClick(i)}
              tabIndex={0}
              role="button"
              aria-label={`Photo card ${i + 1} of ${count}`}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleCardClick(i);
                }
              }}
              className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B4D3D9] rounded-2xl"
            >
              {card}

              {/* Dim overlay for non-active cards */}
              {showDarken && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "inherit",
                    backgroundColor: `rgba(0, 0, 0, ${isDarkened ? darkenAmount : 0})`,
                    pointerEvents: "none",
                    transition: prefersReducedMotion
                      ? "none"
                      : `background-color ${hoverDuration}ms ${HOVER_EASING}`,
                  }}
                />
              )}

              {/* Gloss highlight on active card */}
              {showShine && (
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: "inherit",
                    background:
                      "linear-gradient(135deg, rgba(255,255,255,0.18) 0%, transparent 45%, rgba(255,255,255,0.06) 100%)",
                    opacity: isActive ? 1 : 0,
                    transition: prefersReducedMotion ? "none" : "opacity 300ms ease",
                    pointerEvents: "none",
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
