"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter(undefined, {
      granularity: "grapheme",
    });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

/**
 * Splits a text element into visual lines (wrapped in optional overflow:hidden masks)
 * and returns the animated elements for "lines", "words", or "chars" mode.
 * Pure DOM Range implementation — no GSAP SplitText or external CDN needed.
 */
function splitTextIntoMasks(
  el: HTMLElement,
  rawText: string,
  splitMode: "lines" | "words" | "chars",
  maskLines: boolean
): HTMLElement[] {
  el.textContent = rawText;
  const textNode = el.firstChild;
  if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return [];

  const range = document.createRange();
  const hostTop = el.getBoundingClientRect().top;
  const lineGroups: Array<{ offset: number; start: number; end: number }> = [];

  let cursor = 0;
  for (const part of graphemes(rawText)) {
    range.setStart(textNode, cursor);
    range.setEnd(textNode, cursor + part.length);
    const rects = range.getClientRects();
    const rect = rects[rects.length - 1] ?? range.getBoundingClientRect();

    if (rect.height > 0) {
      const offset = rect.top - hostTop;
      const last = lineGroups[lineGroups.length - 1];
      if (!last || Math.abs(last.offset - offset) > 1.5) {
        lineGroups.push({
          offset,
          start: cursor,
          end: cursor + part.length,
        });
      } else {
        last.end = cursor + part.length;
      }
    } else if (lineGroups.length > 0) {
      lineGroups[lineGroups.length - 1].end = cursor + part.length;
    }

    cursor += part.length;
  }

  if (lineGroups.length === 0) return [];

  const fragment = document.createDocumentFragment();
  const targets: HTMLElement[] = [];

  for (const group of lineGroups) {
    const lineText = rawText.slice(group.start, group.end).replace(/\n+$/, "");
    if (!lineText) continue;

    const maskWrapper = document.createElement("span");
    maskWrapper.style.display = "block";
    maskWrapper.style.overflow = maskLines ? "hidden" : "visible";
    maskWrapper.setAttribute("aria-hidden", "true");

    if (splitMode === "lines") {
      const lineSpan = document.createElement("span");
      lineSpan.style.display = "block";
      lineSpan.style.willChange = "transform, opacity, filter";
      lineSpan.textContent = lineText;
      maskWrapper.appendChild(lineSpan);
      targets.push(lineSpan);
    } else if (splitMode === "words") {
      const tokens = lineText.split(/(\s+)/);
      for (const token of tokens) {
        if (!token) continue;
        if (/^\s+$/.test(token)) {
          maskWrapper.appendChild(document.createTextNode(token));
        } else {
          const wordSpan = document.createElement("span");
          wordSpan.style.display = "inline-block";
          wordSpan.style.willChange = "transform, opacity, filter";
          wordSpan.textContent = token;
          maskWrapper.appendChild(wordSpan);
          targets.push(wordSpan);
        }
      }
    } else {
      // chars mode: keep words non-wrapping while animating each grapheme
      const tokens = lineText.split(/(\s+)/);
      for (const token of tokens) {
        if (!token) continue;
        if (/^\s+$/.test(token)) {
          maskWrapper.appendChild(document.createTextNode(token));
        } else {
          const wordGroup = document.createElement("span");
          wordGroup.style.display = "inline-block";
          wordGroup.style.whiteSpace = "nowrap";
          for (const ch of graphemes(token)) {
            const charSpan = document.createElement("span");
            charSpan.style.display = "inline-block";
            charSpan.style.willChange = "transform, opacity, filter";
            charSpan.textContent = ch;
            wordGroup.appendChild(charSpan);
            targets.push(charSpan);
          }
          maskWrapper.appendChild(wordGroup);
        }
      }
    }

    fragment.appendChild(maskWrapper);
  }

  el.replaceChildren(fragment);
  return targets;
}

export type LineMaskSplitTag =
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "h6"
  | "p"
  | "div"
  | "span";

export interface LineMaskAnimationConfig {
  /** Initial horizontal offset in px (default: 0) */
  translateXInitial?: number;
  /** Initial vertical offset in px (default: 100) */
  translateYInitial?: number;
  /** Initial opacity from 0 to 1 (default: 1) */
  opacityInitial?: number;
  /** Initial rotation in deg (default: 0) */
  rotateInitial?: number;
  /** Initial scale multiplier (default: 1) */
  scaleInitial?: number;
  /** Initial blur radius in px (default: 0) */
  blurInitial?: number;
}

export interface LineMaskTransitionConfig {
  /** Animation duration in seconds (default: 0.4) */
  duration?: number;
  /** Initial delay before first unit in seconds (default: 0) */
  delay?: number;
  /** CSS easing string or 4-number cubic-bezier tuple (default: [0.1, 0.8, 0.4, 1]) */
  ease?: string | [number, number, number, number];
}

export interface LineMaskSplitProps {
  /** Text content to split and reveal */
  text: string;
  /** Semantic HTML tag (default: "h1") */
  as?: LineMaskSplitTag;
  /** Text color (defaults to inheriting parent color) */
  color?: string;
  /** Trigger immediately on mount or when scrolled into view (default: "Scroll") */
  trigger?: "Appear" | "Scroll";
  /** Which vertical point of the element triggers scroll reveal (default: "center") */
  scrollTriggerPosition?: "top" | "center" | "bottom";
  /** Reset and replay when element leaves and re-enters viewport (default: true) */
  reverse?: boolean;
  /** Animate by lines, words, or characters (default: "lines") */
  splitMode?: "lines" | "words" | "chars";
  /** Clip each line with overflow: hidden (default: true) */
  maskLines?: boolean;
  /** Delay between consecutive elements in seconds (default: 0.05) */
  staggerAmount?: number;
  /** Initial transform/opacity/blur values before reveal */
  animation?: LineMaskAnimationConfig;
  /** Timing & easing configuration */
  transition?: LineMaskTransitionConfig;
  /** Class name for the outer container */
  className?: string;
  /** Class name for the inner heading/text tag */
  textClassName?: string;
  style?: React.CSSProperties;
}

function formatEasing(
  ease: string | [number, number, number, number] | undefined
): string {
  if (!ease) return "cubic-bezier(0.1, 0.8, 0.4, 1)";
  if (Array.isArray(ease)) {
    return `cubic-bezier(${ease[0]}, ${ease[1]}, ${ease[2]}, ${ease[3]})`;
  }
  return ease;
}

export default function LineMaskSplit({
  text,
  as = "h1",
  color = "inherit",
  trigger = "Scroll",
  scrollTriggerPosition = "center",
  reverse = true,
  splitMode = "lines",
  maskLines = true,
  staggerAmount = 0.05,
  animation,
  transition,
  className = "",
  textClassName = "",
  style,
}: LineMaskSplitProps) {
  const Tag = as;
  const translateXInitial = animation?.translateXInitial ?? 0;
  const translateYInitial = animation?.translateYInitial ?? 100;
  const opacityInitial = animation?.opacityInitial ?? 1;
  const rotateInitial = animation?.rotateInitial ?? 0;
  const scaleInitial = animation?.scaleInitial ?? 1;
  const blurInitial = animation?.blurInitial ?? 0;

  const durationSec = transition?.duration ?? 0.4;
  const delaySec = transition?.delay ?? 0;
  const easingCss = formatEasing(transition?.ease);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLElement | null>(null);
  const elementsRef = useRef<HTMLElement[]>([]);
  const animationsRef = useRef<Animation[]>([]);
  const hasAnimatedRef = useRef(false);
  const isAtInitialRef = useRef(true);

  const [isInView, setIsInView] = useState(false);
  const [isFullyOutOfView, setIsFullyOutOfView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useBrowserLayoutEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const initialTransform = `translate(${translateXInitial}px, ${translateYInitial}px) rotate(${rotateInitial}deg) scale(${scaleInitial})`;
  const finalTransform = "translate(0px, 0px) rotate(0deg) scale(1)";
  const initialFilter = blurInitial > 0 ? `blur(${blurInitial}px)` : "none";
  const finalFilter = "none";

  const applyInitial = (els: HTMLElement[]) => {
    for (const el of els) {
      el.style.opacity = String(opacityInitial);
      el.style.transform = initialTransform;
      el.style.filter = initialFilter;
    }
    isAtInitialRef.current = true;
  };

  const applyFinal = (els: HTMLElement[]) => {
    for (const el of els) {
      el.style.opacity = "1";
      el.style.transform = finalTransform;
      el.style.filter = finalFilter;
    }
    isAtInitialRef.current = false;
  };

  const stopAnimations = () => {
    for (const anim of animationsRef.current) {
      anim.cancel();
    }
    animationsRef.current = [];
  };

  const playForward = (els: HTMLElement[]) => {
    stopAnimations();
    if (reducedMotion) {
      applyFinal(els);
      return;
    }

    applyInitial(els);
    isAtInitialRef.current = false;

    const durationMs = Math.max(1, durationSec * 1000);
    const baseDelayMs = Math.max(0, delaySec * 1000);
    const staggerMs = Math.max(0, staggerAmount * 1000);

    els.forEach((el, index) => {
      const anim = el.animate(
        [
          {
            opacity: opacityInitial,
            transform: initialTransform,
            filter: initialFilter,
          },
          {
            opacity: 1,
            transform: finalTransform,
            filter: finalFilter,
          },
        ],
        {
          duration: durationMs,
          delay: baseDelayMs + index * staggerMs,
          easing: easingCss,
          fill: "forwards",
        }
      );

      anim.onfinish = () => {
        el.style.opacity = "1";
        el.style.transform = finalTransform;
        el.style.filter = finalFilter;
      };

      animationsRef.current.push(anim);
    });
  };

  // Build split lines on mount/prop change and re-split cleanly on resize/font load
  useBrowserLayoutEffect(() => {
    const textEl = textRef.current;
    const containerEl = containerRef.current;
    if (!textEl || !containerEl) return;

    let disposed = false;
    let resizeTimer: number | null = null;
    let lastWidth = containerEl.getBoundingClientRect().width;

    const build = (preserveSettledState: boolean) => {
      if (disposed) return;
      stopAnimations();
      const targets = splitTextIntoMasks(textEl, text, splitMode, maskLines);
      elementsRef.current = targets;

      if (reducedMotion || (preserveSettledState && hasAnimatedRef.current)) {
        applyFinal(targets);
      } else if (trigger === "Appear") {
        hasAnimatedRef.current = true;
        playForward(targets);
      } else {
        applyInitial(targets);
      }
    };

    hasAnimatedRef.current = false;
    build(false);

    const resizeObserver = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width ?? lastWidth;
      if (Math.abs(nextWidth - lastWidth) < 0.5) return;
      lastWidth = nextWidth;
      if (resizeTimer !== null) clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        build(true);
      }, 50);
    });
    resizeObserver.observe(containerEl);

    document.fonts?.ready.then(() => {
      if (!disposed) build(true);
    });

    return () => {
      disposed = true;
      if (resizeTimer !== null) clearTimeout(resizeTimer);
      resizeObserver.disconnect();
      stopAnimations();
      textEl.textContent = text;
      elementsRef.current = [];
    };
  }, [
    text,
    splitMode,
    maskLines,
    trigger,
    reducedMotion,
    translateXInitial,
    translateYInitial,
    opacityInitial,
    rotateInitial,
    scaleInitial,
    blurInitial,
  ]);

  // Track scroll alignment when trigger === "Scroll"
  useEffect(() => {
    if (trigger !== "Scroll") return;
    let rafId: number | null = null;

    const checkAlignment = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 0;

      const elementPoint =
        scrollTriggerPosition === "top"
          ? rect.top
          : scrollTriggerPosition === "center"
            ? rect.top + rect.height / 2
            : rect.bottom;

      setIsInView(elementPoint <= viewportHeight && rect.bottom >= 0);
      setIsFullyOutOfView(rect.bottom <= 0 || rect.top >= viewportHeight);
    };

    const handleScroll = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(checkAlignment);
    };

    checkAlignment();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", checkAlignment);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", checkAlignment);
    };
  }, [trigger, scrollTriggerPosition]);

  // Trigger forward animation or reset on scroll
  useEffect(() => {
    if (trigger !== "Scroll") return;
    const els = elementsRef.current;
    if (!els.length) return;

    if (isFullyOutOfView && reverse && !reducedMotion) {
      stopAnimations();
      applyInitial(els);
      hasAnimatedRef.current = false;
      return;
    }

    if (isInView && isAtInitialRef.current) {
      hasAnimatedRef.current = true;
      playForward(els);
    }
  }, [isInView, isFullyOutOfView, reverse, trigger, reducedMotion]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        width: "100%",
        height: "auto",
        backgroundColor: "transparent",
        ...style,
      }}
    >
      <Tag
        ref={textRef as React.Ref<never>}
        aria-label={text}
        className={textClassName}
        style={{
          margin: 0,
          padding: 0,
          width: "100%",
          color,
        }}
      >
        {text}
      </Tag>
    </div>
  );
}