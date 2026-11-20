"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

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

export interface LineMaskTextSegment {
  text: string;
  className?: string;
  gradient?: string;
  href?: string;
  target?: string;
  rel?: string;
}

export interface LineMaskAnimationConfig {
  /** Initial horizontal offset in px (default: 0) */
  translateXInitial?: number;
  /** Initial vertical offset in px or percentage (default: 115%) */
  translateYInitial?: number | string;
  /** Initial opacity from 0 to 1 (default: 0) */
  opacityInitial?: number;
  /** Initial rotation in deg (default: 0) */
  rotateInitial?: number;
  /** Initial scale multiplier (default: 1) */
  scaleInitial?: number;
  /** Initial blur radius in px (default: 0) */
  blurInitial?: number;
}

export interface LineMaskTransitionConfig {
  /** Animation duration in seconds (default: 0.65) */
  duration?: number;
  /** Initial delay before first unit in seconds (default: 0) */
  delay?: number;
  /** CSS easing string or 4-number cubic-bezier tuple (default: [0.16, 1, 0.3, 1]) */
  ease?: string | [number, number, number, number];
}

export interface LineMaskSplitProps {
  id?: string;
  /** Plain text content to split and reveal */
  text?: string;
  /** Optional multi-part segments for mixing solid text and gradients within one wrapped line flow */
  segments?: LineMaskTextSegment[];
  /** Semantic HTML tag (default: "h1") */
  as?: LineMaskSplitTag;
  /** Text color (defaults to inheriting parent color) */
  color?: string;
  /** Tailwind gradient string (e.g. "from-[#B4D3D9] to-[#9B8EC7]") or CSS linear-gradient */
  gradient?: string;
  /** Trigger immediately on mount or when scrolled into view (default: "Scroll") */
  trigger?: "Appear" | "Scroll";
  /** Which vertical point of the element triggers scroll reveal (default: "center") */
  scrollTriggerPosition?: "top" | "center" | "bottom";
  /** Reset and replay when element leaves below viewport (default: false) */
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
  /** Callback fired when all animations settle */
  onComplete?: () => void;
}

function formatEasing(
  ease: string | [number, number, number, number] | undefined
): string {
  if (!ease) return "cubic-bezier(0.16, 1, 0.3, 1)";
  if (Array.isArray(ease)) {
    return `cubic-bezier(${ease[0]}, ${ease[1]}, ${ease[2]}, ${ease[3]})`;
  }
  return ease;
}

/**
 * Splits a text element into visual lines (wrapped in overflow:hidden masks)
 * and returns the animated elements for "lines", "words", or "chars" mode.
 * Native DOM Range implementation with gradient and segment preservation.
 */
function splitTextIntoMasks(
  el: HTMLElement,
  rawText: string,
  splitMode: "lines" | "words" | "chars",
  maskLines: boolean,
  gradient?: string,
  segments?: LineMaskTextSegment[]
): HTMLElement[] {
  el.textContent = rawText;
  const textNode = el.firstChild;
  if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return [];

  // Build character-to-segment lookup map if segments are provided
  const charSegmentMap: Array<{
    className?: string;
    gradient?: string;
    href?: string;
    target?: string;
    rel?: string;
  }> = [];
  if (segments && segments.length > 0) {
    for (const seg of segments) {
      for (let i = 0; i < seg.text.length; i++) {
        charSegmentMap.push({
          className: seg.className,
          gradient: seg.gradient || gradient,
          href: seg.href,
          target: seg.target,
          rel: seg.rel,
        });
      }
    }
  }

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

  // Safety fallback: If lineGroups is empty (e.g. unmeasured/invisible rects during hydration), treat rawText as 1 line
  if (lineGroups.length === 0) {
    lineGroups.push({ offset: 0, start: 0, end: rawText.length });
  }

  const fragment = document.createDocumentFragment();
  const targets: HTMLElement[] = [];

  const applyGradientStyle = (span: HTMLElement, grad?: string) => {
    if (!grad) return;
    // Always provide solid color fallback so text is NEVER transparent without a visible fill
    span.style.color = "var(--cognizium-gradient-start, #8CF5F0)";
    span.style.webkitBackgroundClip = "text";
    span.style.backgroundClip = "text";
    span.style.webkitTextFillColor = "transparent";
    if (
      grad === "morph" ||
      grad === "cognizium" ||
      grad.includes("var(--cognizium-gradient")
    ) {
      span.style.backgroundImage =
        "var(--cognizium-gradient-linear, linear-gradient(135deg, #8CF5F0, #EEF7AC))";
    } else if (
      grad.startsWith("linear") ||
      grad.startsWith("radial") ||
      grad.startsWith("conic") ||
      grad.startsWith("var(")
    ) {
      span.style.backgroundImage = grad;
    } else {
      // Tailwind gradient classes
      span.classList.add("bg-gradient-to-r");
      grad.split(" ").forEach((cls) => {
        if (cls.trim()) span.classList.add(cls.trim());
      });
    }
  };

  for (const group of lineGroups) {
    const lineText = rawText.slice(group.start, group.end).replace(/\n+$/, "");
    if (!lineText) continue;

    const maskWrapper = document.createElement("span");
    maskWrapper.style.display = "block";
    maskWrapper.style.overflow = maskLines ? "hidden" : "visible";
    // Padding & negative margin prevents descenders (g, y, p, q, j) from clipping
    maskWrapper.style.paddingBottom = "0.14em";
    maskWrapper.style.marginBottom = "-0.14em";
    maskWrapper.setAttribute("aria-hidden", "true");

    if (splitMode === "lines") {
      const lineSpan = document.createElement("span");
      lineSpan.style.display = "block";
      lineSpan.style.willChange = "transform, opacity, filter";

      if (segments && segments.length > 0) {
        let segCursor = group.start;
        while (segCursor < group.end) {
          const segInfo = charSegmentMap[segCursor];
          let nextCursor = segCursor + 1;
          while (
            nextCursor < group.end &&
            charSegmentMap[nextCursor]?.className === segInfo?.className &&
            charSegmentMap[nextCursor]?.gradient === segInfo?.gradient &&
            charSegmentMap[nextCursor]?.href === segInfo?.href
          ) {
            nextCursor++;
          }
          const chunkText = rawText.slice(segCursor, nextCursor);
          const chunkEl = segInfo?.href
            ? document.createElement("a")
            : document.createElement("span");
          chunkEl.textContent = chunkText;
          if (segInfo?.href) {
            (chunkEl as HTMLAnchorElement).href = segInfo.href;
            if (segInfo.target) (chunkEl as HTMLAnchorElement).target = segInfo.target;
            if (segInfo.rel) (chunkEl as HTMLAnchorElement).rel = segInfo.rel;
          }
          if (segInfo?.className) {
            segInfo.className.split(" ").forEach((c) => c && chunkEl.classList.add(c));
          }
          applyGradientStyle(chunkEl, segInfo?.gradient || gradient);
          lineSpan.appendChild(chunkEl);
          segCursor = nextCursor;
        }
      } else {
        lineSpan.textContent = lineText;
        applyGradientStyle(lineSpan, gradient);
      }

      maskWrapper.appendChild(lineSpan);
      targets.push(lineSpan);
    } else if (splitMode === "words") {
      const tokens = lineText.split(/(\s+)/);
      let wordCursor = group.start;

      for (const token of tokens) {
        if (!token) continue;
        if (/^\s+$/.test(token)) {
          maskWrapper.appendChild(document.createTextNode(token));
        } else {
          const segInfo = charSegmentMap[wordCursor];
          const wordSpan = segInfo?.href
            ? document.createElement("a")
            : document.createElement("span");
          wordSpan.style.display = "inline-block";
          wordSpan.style.willChange = "transform, opacity, filter";
          wordSpan.textContent = token;
          if (segInfo?.href) {
            (wordSpan as HTMLAnchorElement).href = segInfo.href;
            if (segInfo.target) (wordSpan as HTMLAnchorElement).target = segInfo.target;
            if (segInfo.rel) (wordSpan as HTMLAnchorElement).rel = segInfo.rel;
          }
          if (segInfo?.className) {
            segInfo.className.split(" ").forEach((c) => c && wordSpan.classList.add(c));
          }
          applyGradientStyle(wordSpan, segInfo?.gradient || gradient);

          maskWrapper.appendChild(wordSpan);
          targets.push(wordSpan);
        }
        wordCursor += token.length;
      }
    } else {
      // Chars mode: keep words non-wrapping while animating each grapheme
      const tokens = lineText.split(/(\s+)/);
      let charCursor = group.start;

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

            const segInfo = charSegmentMap[charCursor];
            if (segInfo?.className) {
              segInfo.className.split(" ").forEach((c) => c && charSpan.classList.add(c));
            }
            applyGradientStyle(charSpan, segInfo?.gradient || gradient);

            wordGroup.appendChild(charSpan);
            targets.push(charSpan);
            charCursor += ch.length;
          }
          maskWrapper.appendChild(wordGroup);
          continue;
        }
        charCursor += token.length;
      }
    }

    fragment.appendChild(maskWrapper);
  }

  el.replaceChildren(fragment);
  return targets;
}

export default function LineMaskSplit({
  id,
  text,
  segments,
  as = "h1",
  color = "inherit",
  gradient,
  trigger = "Scroll",
  scrollTriggerPosition = "center",
  reverse = false,
  splitMode = "lines",
  maskLines = true,
  staggerAmount = 0.05,
  animation,
  transition,
  className = "",
  textClassName = "",
  style,
  onComplete,
}: LineMaskSplitProps) {
  const Tag = as;

  // Resolve raw text string from segments or plain text prop
  const resolvedText = React.useMemo(() => {
    if (segments && segments.length > 0) {
      return segments.map((s) => s.text).join("");
    }
    return text || "";
  }, [text, segments]);

  // Stable serialized key for segments to avoid unnecessary re-splits on parent re-renders
  const segmentsKey = React.useMemo(() => {
    if (!segments || segments.length === 0) return "";
    return segments
      .map((s) => `${s.text}|${s.className || ""}|${s.gradient || ""}|${s.href || ""}`)
      .join("::");
  }, [segments]);

  const translateXInitial = animation?.translateXInitial ?? 0;
  const translateYInitial =
    animation?.translateYInitial !== undefined
      ? typeof animation.translateYInitial === "number"
        ? `${animation.translateYInitial}px`
        : animation.translateYInitial
      : "115%";
  const opacityInitial = animation?.opacityInitial ?? 0;
  const rotateInitial = animation?.rotateInitial ?? 0;
  const scaleInitial = animation?.scaleInitial ?? 1;
  const blurInitial = animation?.blurInitial ?? 0;

  const durationSec = transition?.duration ?? 0.65;
  const delaySec = transition?.delay ?? 0;
  const easingCss = formatEasing(transition?.ease);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLElement | null>(null);
  const elementsRef = useRef<HTMLElement[]>([]);
  const animationsRef = useRef<Animation[]>([]);
  const hasAnimatedRef = useRef(false);
  const isAtInitialRef = useRef(true);

  const lastScrollYRef = useRef(0);
  const scrollDirectionRef = useRef<"down" | "up">("down");

  const [reducedMotion, setReducedMotion] = useState(false);

  useBrowserLayoutEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const initialTransform = `translate(${translateXInitial}px, ${translateYInitial}) rotate(${rotateInitial}deg) scale(${scaleInitial})`;
  const finalTransform = "translate(0px, 0px) rotate(0deg) scale(1)";
  const initialFilter = blurInitial > 0 ? `blur(${blurInitial}px)` : "none";
  const finalFilter = "none";

  const applyInitial = useCallback(
    (els: HTMLElement[]) => {
      for (const el of els) {
        el.style.opacity = String(opacityInitial);
        el.style.transform = initialTransform;
        el.style.filter = initialFilter;
      }
      isAtInitialRef.current = true;
    },
    [opacityInitial, initialTransform, initialFilter]
  );

  const applyFinal = useCallback(
    (els: HTMLElement[]) => {
      for (const el of els) {
        el.style.opacity = "1";
        el.style.transform = finalTransform;
        el.style.filter = finalFilter;
      }
      isAtInitialRef.current = false;
    },
    [finalTransform, finalFilter]
  );

  const stopAnimations = useCallback(() => {
    for (const anim of animationsRef.current) {
      anim.cancel();
    }
    animationsRef.current = [];
  }, []);

  const playForward = useCallback(
    (els: HTMLElement[]) => {
      stopAnimations();
      if (reducedMotion) {
        applyFinal(els);
        onComplete?.();
        return;
      }

      applyInitial(els);
      isAtInitialRef.current = false;

      const durationMs = Math.max(1, durationSec * 1000);
      const baseDelayMs = Math.max(0, delaySec * 1000);
      const staggerMs = Math.max(0, staggerAmount * 1000);

      let completedCount = 0;
      const totalCount = els.length;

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
          completedCount++;
          if (completedCount === totalCount) {
            onComplete?.();
          }
        };

        animationsRef.current.push(anim);
      });
    },
    [
      stopAnimations,
      reducedMotion,
      applyFinal,
      onComplete,
      applyInitial,
      durationSec,
      delaySec,
      staggerAmount,
      opacityInitial,
      initialTransform,
      initialFilter,
      finalTransform,
      finalFilter,
      easingCss,
    ]
  );

  // Build split lines on mount/prop change and re-split cleanly on resize/font load
  useBrowserLayoutEffect(() => {
    const textEl = textRef.current;
    const containerEl = containerRef.current;
    if (!textEl || !containerEl || !resolvedText) return;

    let disposed = false;
    let resizeTimer: number | null = null;
    let lastWidth = containerEl.getBoundingClientRect().width;

    const build = (preserveSettledState: boolean) => {
      if (disposed) return;
      stopAnimations();
      const targets = splitTextIntoMasks(
        textEl,
        resolvedText,
        splitMode,
        maskLines,
        gradient,
        segments
      );
      elementsRef.current = targets;

      const rect = containerEl.getBoundingClientRect();
      const viewportHeight = window.innerHeight || 0;
      const isAlreadyAbove = rect.bottom <= 0;
      const isInViewport = rect.top < viewportHeight && rect.bottom >= 0;

      // PRESERVE SETTLED STATE:
      // If already settled, or reduced motion, or already scrolled past above, NEVER revert to hidden!
      if (
        reducedMotion ||
        isAlreadyAbove ||
        (preserveSettledState && hasAnimatedRef.current) ||
        (!reverse && hasAnimatedRef.current)
      ) {
        hasAnimatedRef.current = true;
        applyFinal(targets);
      } else if (trigger === "Appear") {
        hasAnimatedRef.current = true;
        playForward(targets);
      } else if (isInViewport && scrollDirectionRef.current === "up") {
        // Upward scroll into view: settle immediately with no mask animation
        hasAnimatedRef.current = true;
        applyFinal(targets);
      } else if (isInViewport && !hasAnimatedRef.current) {
        // In viewport on downward scroll / initial view: play reveal animation
        hasAnimatedRef.current = true;
        playForward(targets);
      } else {
        // Below viewport: set initial hidden state until scrolled into view
        applyInitial(targets);
      }
    };

    build(hasAnimatedRef.current);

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
      textEl.textContent = resolvedText;
      elementsRef.current = [];
    };
  }, [
    resolvedText,
    segmentsKey,
    gradient,
    splitMode,
    maskLines,
    trigger,
    reverse,
    reducedMotion,
    translateXInitial,
    translateYInitial,
    opacityInitial,
    rotateInitial,
    scaleInitial,
    blurInitial,
    durationSec,
    delaySec,
    easingCss,
    staggerAmount,
    applyFinal,
    applyInitial,
    playForward,
    stopAnimations,
  ]);

  // Track scroll alignment and direction when trigger === "Scroll"
  useEffect(() => {
    if (trigger !== "Scroll") return;
    let rafId: number | null = null;

    if (typeof window !== "undefined") {
      lastScrollYRef.current = window.scrollY || window.pageYOffset || 0;
    }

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

      const inView = elementPoint <= viewportHeight && rect.bottom >= 0;
      const outBelow = rect.top >= viewportHeight;

      const els = elementsRef.current;
      if (!els.length) return;

      // DIRECT REVEAL & SETTLE LOGIC
      if (inView && isAtInitialRef.current) {
        if (scrollDirectionRef.current === "up") {
          // UPWARD SCROLL: Settle immediately without masking animation
          applyFinal(els);
          hasAnimatedRef.current = true;
          onComplete?.();
        } else {
          // DOWNWARD SCROLL: Play forward masking animation
          hasAnimatedRef.current = true;
          playForward(els);
        }
      } else if (outBelow && reverse && !reducedMotion && !isAtInitialRef.current) {
        // RESET ONLY WHEN reverse IS EXPLICITLY TRUE AND OUT OF VIEW BELOW
        stopAnimations();
        applyInitial(els);
        hasAnimatedRef.current = false;
      }
    };

    const handleScroll = () => {
      if (typeof window !== "undefined") {
        const currentY = window.scrollY || window.pageYOffset || 0;
        if (currentY > lastScrollYRef.current + 1) {
          scrollDirectionRef.current = "down";
        } else if (currentY < lastScrollYRef.current - 1) {
          scrollDirectionRef.current = "up";
        }
        lastScrollYRef.current = currentY;
      }
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(checkAlignment);
    };

    checkAlignment();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", checkAlignment);
    window.addEventListener("hashchange", checkAlignment);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", checkAlignment);
      window.removeEventListener("hashchange", checkAlignment);
    };
  }, [
    trigger,
    scrollTriggerPosition,
    reverse,
    reducedMotion,
    applyFinal,
    applyInitial,
    playForward,
    stopAnimations,
    onComplete,
  ]);

  return (
    <div
      ref={containerRef}
      className={className}
      style={{
        display: "block",
        width: "100%",
        height: "auto",
        backgroundColor: "transparent",
        ...style,
      }}
    >
      <Tag
        ref={textRef as React.Ref<never>}
        id={id}
        aria-label={resolvedText}
        className={textClassName}
        style={{
          margin: 0,
          padding: 0,
          width: "100%",
          color: color || "inherit",
        }}
      >
        {resolvedText}
      </Tag>
    </div>
  );
}
