"use client";

/* eslint-disable @next/next/no-img-element -- hero layers must be pixel-aligned with the WebGL canvas, so they use the exact same files */
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { useCallback, useEffect, useRef, useState } from "react";
import { brand, contacts, facts, hero, loaderFrames, prologue } from "@/lib/content";
import { HeroGL, loadImage } from "@/lib/hero-gl";
import Cursor from "./Cursor";
import Header from "./Header";
import MenuOverlay from "./MenuOverlay";
import VisitPanel from "./VisitPanel";

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);

const ASSETS = {
  desktop: { image: "/media/hero-2048.webp", horse: "/media/hero-horse-2048.webp" },
  mobile: { image: "/media/hero-1280.webp", horse: "/media/hero-horse-1280.webp" },
  water: "/media/hero-water.png",
  fallback: "/media/hero-1600.jpg",
};
const INTRO_KEY = "op-intro-seen";
const MOBILE_BP = 900;
const FLICKER_END = 72; // % of the counter spent on photographs, the rest engraves the hero

/** Same maths as CSS object-position; keep in sync with the shader's uFocal. */
function focalFor(w: number, h: number): [number, number] {
  const a = w / h;
  if (a < 0.8) return [0.72, 0.5];
  if (a < 1.25) return [0.66, 0.45];
  return [0.5, 0.36];
}

export default function Experience() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [visitOpen, setVisitOpen] = useState(false);

  const lenisRef = useRef<Lenis | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const apertureRef = useRef<HTMLDivElement>(null);
  const mediaRef = useRef<HTMLDivElement>(null);
  const cutoutWrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fallbackRef = useRef<HTMLImageElement>(null);
  const cutoutRef = useRef<HTMLImageElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLElement>(null);

  // ─── Overlays pause smooth scrolling ───
  useEffect(() => {
    const lenis = lenisRef.current;
    const locked = menuOpen || visitOpen;
    if (lenis) {
      if (locked) lenis.stop();
      else lenis.start();
    }
    document.documentElement.classList.toggle("is-locked", locked);
  }, [menuOpen, visitOpen]);

  const openVisit = useCallback(() => {
    setMenuOpen(false);
    setVisitOpen(true);
  }, []);
  const closeVisit = useCallback(() => setVisitOpen(false), []);
  const toggleMenu = useCallback(() => setMenuOpen((v) => !v), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const discover = useCallback(() => {
    const section = sectionRef.current;
    if (!section) return;
    const target = section.offsetTop + (section.offsetHeight - window.innerHeight) * 0.92;
    if (lenisRef.current) lenisRef.current.scrollTo(target, { duration: 2.4 });
    else window.scrollTo({ top: target, behavior: "smooth" });
  }, []);

  // ─── The whole choreography ───
  useEffect(() => {
    const html = document.documentElement;
    const params = new URLSearchParams(window.location.search);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches || params.get("motion") === "reduce";
    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const mobile = window.innerWidth < MOBILE_BP;
    const fullIntro = !reduced && (params.has("intro") || window.sessionStorage.getItem(INTRO_KEY) !== "1");

    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    html.classList.add("is-locked");

    CustomEase.create("aperture", "M0,0 C0.7,0 0.14,1 1,1");
    CustomEase.create("soft", "M0,0 C0.25,0.1 0.1,1 1,1");

    const ctx = gsap.context(() => {});
    const cleanups: Array<() => void> = [];
    let gl: HeroGL | null = null;
    let disposed = false;

    const set = mobile ? ASSETS.mobile : ASSETS.desktop;
    const sticky = stickyRef.current!;
    const layers = [mediaRef.current!, cutoutWrapRef.current!];
    const baseScale = mobile ? 1 : 1.06; // desktop keeps a margin for pointer parallax

    const applyFocal = () => {
      const f = focalFor(sticky.clientWidth, sticky.clientHeight);
      const pos = `${f[0] * 100}% ${f[1] * 100}%`;
      if (cutoutRef.current) cutoutRef.current.style.objectPosition = pos;
      if (fallbackRef.current) fallbackRef.current.style.objectPosition = pos;
      gl?.setFocal(f);
      gl?.resize();
    };

    // Initial states (before html.is-ready reveals anything)
    const q = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(sel));
    ctx.add(() => {
      gsap.set(headerRef.current, { autoAlpha: 0, yPercent: -40 });
      gsap.set(q("[data-hero-reveal]"), { autoAlpha: 0 });
      gsap.set(cutoutWrapRef.current, { autoAlpha: 0 });
      gsap.set(layers, { scale: fullIntro ? 1.32 : 1.18 });
      if (!fullIntro) gsap.set(q(".loader__piece"), { autoAlpha: 0 });
    });

    // ─── Lenis ───
    let lenis: Lenis | null = null;
    if (!reduced) {
      lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
      lenis.stop();
      lenisRef.current = lenis;
      lenis.on("scroll", ScrollTrigger.update);
      const raf = (t: number) => lenis!.raf(t * 1000);
      gsap.ticker.add(raf);
      gsap.ticker.lagSmoothing(0);
      cleanups.push(() => {
        gsap.ticker.remove(raf);
        lenis!.destroy();
        lenisRef.current = null;
      });
    }

    // ─── Loading ───
    const sources = [set.image, set.horse, ASSETS.water, ...(fullIntro ? loaderFrames : [])];
    let loaded = 0;
    const total = sources.length + 1; // + fonts
    const bump = () => {
      loaded += 1;
    };
    const fontsReady = document.fonts.ready.then(bump, bump);
    const imagePromises = sources.map((src) => {
      const p = loadImage(src);
      p.then(bump, bump);
      return p;
    });
    const timeout = new Promise((r) => window.setTimeout(r, 9000));
    const allSettled = Promise.race([Promise.allSettled([...imagePromises, fontsReady]), timeout]);

    // Build the renderer as soon as the hero textures exist.
    Promise.all([imagePromises[0], imagePromises[1], imagePromises[2]])
      .then(([img, horse, water]) => {
        if (disposed) return;
        if (cutoutRef.current) cutoutRef.current.src = horse.src;
        if (HeroGL.isSupported()) {
          try {
            gl = new HeroGL({
              canvas: canvasRef.current!,
              image: img,
              horse,
              water,
              focal: focalFor(sticky.clientWidth, sticky.clientHeight),
              maxDpr: mobile ? 1.5 : 1.6,
              linePitch: mobile ? 4 : 5,
              reducedMotion: reduced,
            });
            gl.values.reveal = 0;
            gl.values.draw = fullIntro ? 0 : 1;
            if (!reduced) gl.play();
            canvasRef.current!.style.visibility = "visible";
          } catch (err) {
            console.warn("[hero] WebGL disabled:", err);
            gl = null;
          }
        }
        if (!gl && fallbackRef.current) {
          fallbackRef.current.src = img.src;
          fallbackRef.current.style.visibility = "visible";
        }
        applyFocal();
      })
      .catch(() => {
        // Hero imagery failed: keep the typographic hero on the dark ground.
        if (fallbackRef.current) {
          fallbackRef.current.src = ASSETS.fallback;
          fallbackRef.current.style.visibility = "visible";
        }
      });

    // ─── Loader progress (smoothly chases real progress, with a sensible minimum) ───
    const frames = fullIntro
      ? Array.from(frameRef.current?.querySelectorAll<HTMLImageElement>(".loader__img") ?? [])
      : [];
    let shown = 0;
    let done = false;
    let finished = false;
    const minDuration = 2.9;
    allSettled.then(() => (done = true));

    if (fullIntro) {
      ctx.add(() =>
        gsap
          .timeline({ defaults: { ease: "expo.out" } })
          .from(q(".loader__title .ch"), { yPercent: 110, duration: 1.2, stagger: 0.035 }, 0.1)
          .from(q(".loader__corner, .loader__caption"), { autoAlpha: 0, y: 12, duration: 1, stagger: 0.08 }, 0.2)
          .from(q(".loader__count"), { autoAlpha: 0, duration: 0.8 }, 0.2)
          .from(frameRef.current, { clipPath: "inset(50% 0% 50% 0%)", duration: 1.1, ease: "expo.inOut" }, 0),
      );
    }

    const tick = (_t: number, dtMs: number) => {
      if (finished) return;
      const dt = Math.min(dtMs, 64) / 1000;
      const target = done ? 100 : Math.min(96, (loaded / total) * 100);
      if (fullIntro) {
        const rate = 100 / minDuration;
        shown = Math.min(target, shown + dt * rate);
      } else {
        shown = target >= 100 ? 100 : shown;
      }
      if (countRef.current) countRef.current.textContent = String(Math.round(shown)).padStart(3, "0");
      if (barRef.current) barRef.current.style.transform = `scaleX(${shown / 100})`;

      if (fullIntro && frames.length) {
        const idx = shown < FLICKER_END ? Math.floor((shown / FLICKER_END) * frames.length) : -1;
        frames.forEach((f, i) => f.classList.toggle("is-on", i === idx));
      }
      if (gl && fullIntro) {
        gl.values.draw = gsap.utils.clamp(0, 1, (shown - FLICKER_END + 4) / (100 - FLICKER_END));
      }
      if (shown >= 100 && done && (gl || !fullIntro || loaded >= 3)) {
        finished = true;
        gsap.ticker.remove(tick);
        startReveal();
      }
    };
    gsap.ticker.add(tick);
    cleanups.push(() => gsap.ticker.remove(tick));

    // ─── Reveal: aperture opens, engraving develops into photograph ───
    function startReveal() {
      if (disposed) return;
      ctx.add(() => reveal());
    }
    function reveal() {
      window.sessionStorage.setItem(INTRO_KEY, "1");
      const frameEl = frameRef.current!;
      const r = frameEl.getBoundingClientRect();
      const W = sticky.clientWidth;
      const H = sticky.clientHeight;
      const inset = `inset(${r.top}px ${W - r.right}px ${H - r.bottom}px ${r.left}px)`;
      gsap.set(apertureRef.current, { clipPath: inset });
      html.classList.add("is-ready");

      if (reduced) {
        gsap.set(apertureRef.current, { clipPath: "inset(0px 0px 0px 0px)" });
        gsap.set(layers, { scale: baseScale });
        if (gl) {
          gl.values.reveal = 1;
          gl.values.draw = 1;
          gl.render();
        }
        gsap.set(cutoutWrapRef.current, { autoAlpha: 1 });
        gsap.set(loaderRef.current, { autoAlpha: 0 });
        gsap.to([headerRef.current, ...q("[data-hero-reveal]")], { autoAlpha: 1, yPercent: 0, duration: 0.6 });
        afterIntro();
        return;
      }

      const tl = gsap.timeline({ onComplete: afterIntro });
      if (fullIntro) {
        tl.to(q(".loader__title .ch"), { yPercent: -110, duration: 0.7, ease: "power3.in", stagger: 0.02 }, 0)
          .to(
            q(".loader__corner, .loader__caption, .loader__count"),
            { autoAlpha: 0, y: -14, duration: 0.6, ease: "power2.in" },
            0,
          )
          .to(barRef.current, { scaleX: 0, transformOrigin: "right center", duration: 0.6, ease: "power3.in" }, 0);
      }
      const start = fullIntro ? 0.45 : 0.05;
      tl.to(
        apertureRef.current,
        { clipPath: "inset(0px 0px 0px 0px)", duration: fullIntro ? 1.7 : 1.3, ease: "aperture" },
        start,
      )
        .to(layers, { scale: baseScale, duration: 2.6, ease: "expo.out" }, start + 0.1)
        .set(loaderRef.current, { autoAlpha: 0 }, start + 0.6);
      if (gl) tl.to(gl.values, { reveal: 1, duration: 2.1, ease: "power2.inOut" }, start + 0.15);
      // the horse is lifted onto its own layer once the photograph has developed
      tl.to(cutoutWrapRef.current, { autoAlpha: 1, duration: 0.4, ease: "none" }, start + 1.6);
      tl.add(heroIntro(), start + 1.15);
    }

    // ─── Typography & interface entrance ───
    function heroIntro() {
      const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
      const wordmarkSplit = SplitText.create(q(".wordmark__line"), { type: "chars", mask: "chars" });
      const leadSplit = SplitText.create(q(".hero__lead"), { type: "lines", mask: "lines" });
      gsap.set(q("[data-hero-reveal]"), { autoAlpha: 1 });

      tl.from(wordmarkSplit.chars, { yPercent: 118, duration: 1.7, stagger: 0.045 }, 0)
        .from(q(".hero__eyebrow i"), { scaleX: 0, duration: 1.4 }, 0.2)
        .from(q(".hero__eyebrow"), { autoAlpha: 0, x: -14, duration: 1.2 }, 0.35)
        .to(headerRef.current, { autoAlpha: 1, yPercent: 0, duration: 1.4 }, 0.5)
        .from(leadSplit.lines, { yPercent: 105, duration: 1.3, stagger: 0.09 }, 0.6)
        .from(q(".hero__desc"), { autoAlpha: 0, y: 18, duration: 1.3 }, 0.75)
        .from(q(".hero__actions > *"), { autoAlpha: 0, y: 18, duration: 1.2, stagger: 0.08 }, 0.85)
        .from(q(".fact"), { autoAlpha: 0, y: 22, duration: 1.3, stagger: 0.09 }, 0.8)
        .from(q(".fact__rule"), { scaleX: 0, duration: 1.6, stagger: 0.09 }, 0.9)
        .from(q(".scroll-cue, .hero__side"), { autoAlpha: 0, duration: 1.2 }, 1.1);

      q("[data-count]").forEach((el, i) => {
        const to = Number(el.dataset.count);
        const o = { v: 0 };
        tl.to(
          o,
          { v: to, duration: 2, ease: "power3.out", onUpdate: () => (el.textContent = String(Math.round(o.v))) },
          0.9 + i * 0.09,
        );
      });
      tl.call(() => leadSplit.revert());
      return tl;
    }

    // ─── After the intro: scroll story, pointer, header behaviour ───
    function afterIntro() {
      if (disposed) return;
      ctx.add(() => settle());
    }
    function settle() {
      html.classList.remove("is-locked");
      gsap.set(apertureRef.current, { clearProps: "clipPath" });
      lenis?.start();

      {
        const section = sectionRef.current!;
        const words = SplitText.create(q(".prologue__text"), { type: "words", wordsClass: "word" });

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: section,
            start: "top top",
            end: "bottom bottom",
            scrub: reduced ? true : 0.9,
            onToggle: (self) => {
              if (!gl || reduced) return;
              if (self.isActive) gl.play();
              else gl.pause();
            },
            onUpdate: () => {
              if (gl && reduced) gl.render();
            },
          },
        });
        tl.to(
          q(".hero__bottom, .hero__eyebrow, .hero__side"),
          { y: -70, autoAlpha: 0, duration: 0.2, ease: "power1.in" },
          0,
        )
          .to(
            q(".wordmark__line"),
            { yPercent: -60, autoAlpha: 0, duration: 0.28, stagger: 0.05, ease: "power1.in" },
            0.03,
          )
          .to(cutoutWrapRef.current, { autoAlpha: 0, duration: 0.14 }, 0.16)
          .to(layers, { scale: 1.24, duration: 1 }, 0);
        if (gl) tl.to(gl.values, { engrave: 1, duration: 0.32, ease: "power1.inOut" }, 0.1);
        tl.to(veilRef.current, { opacity: gl ? 0.56 : 0.8, duration: 0.3 }, 0.25)
          .set(q(".prologue"), { visibility: "visible" }, 0.36)
          .fromTo(q(".prologue__label"), { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.08 }, 0.38)
          .to(words.words, { opacity: 1, duration: 0.04, stagger: 0.014 }, 0.44);

        // Header tucks away while reading down, returns when scrolling up.
        let hidden = false;
        ScrollTrigger.create({
          start: 140,
          end: "max",
          onUpdate: (self) => {
            const hide = self.direction === 1 && self.scroll() > 140;
            if (hide !== hidden) {
              hidden = hide;
              gsap.to(headerRef.current, { yPercent: hide ? -120 : 0, duration: 0.8, ease: "expo.out" });
            }
          },
          onLeaveBack: () => {
            hidden = false;
            gsap.to(headerRef.current, { yPercent: 0, duration: 0.8, ease: "expo.out" });
          },
        });
      }

      if (reduced) return;

      // Pointer: parallax depth + engraving lens (desktop only)
      if (finePointer && !mobile) {
        const mx = layers.map((l) => gsap.quickTo(l, "x", { duration: 1.4, ease: "power3" }));
        const my = layers.map((l) => gsap.quickTo(l, "y", { duration: 1.4, ease: "power3" }));
        const tx = gsap.quickTo(q(".wordmark"), "x", { duration: 1.6, ease: "power3" });
        const ty = gsap.quickTo(q(".wordmark"), "y", { duration: 1.6, ease: "power3" });
        let lensActive = false;
        const lensOn = () => {
          if (!gl || lensActive || window.scrollY > window.innerHeight * 0.15) return;
          lensActive = true;
          gsap.to(gl.values, { lens: 1, duration: 1.1, ease: "expo.out", overwrite: "auto" });
        };
        const lensOff = () => {
          if (!gl || !lensActive) return;
          lensActive = false;
          gsap.to(gl.values, { lens: 0, duration: 0.7, ease: "power2.out", overwrite: "auto" });
        };
        const onMove = (e: PointerEvent) => {
          if (!lensActive && sticky.contains(e.target as Node)) lensOn();
          const nx = e.clientX / window.innerWidth - 0.5;
          const ny = e.clientY / window.innerHeight - 0.5;
          mx.forEach((f) => f(-nx * 22));
          my.forEach((f) => f(-ny * 14));
          tx(nx * 10);
          ty(ny * 6);
          if (gl && canvasRef.current) {
            const rect = canvasRef.current.getBoundingClientRect();
            const cw = canvasRef.current.clientWidth;
            const ch = canvasRef.current.clientHeight;
            gl.setPointer(((e.clientX - rect.left) / rect.width) * cw, ((e.clientY - rect.top) / rect.height) * ch);
          }
        };
        window.addEventListener("pointermove", onMove, { passive: true });
        sticky.addEventListener("pointerenter", lensOn);
        sticky.addEventListener("pointerleave", lensOff);
        const offScroll = ScrollTrigger.create({
          trigger: sectionRef.current,
          start: "top+=80 top",
          onEnter: lensOff,
          onLeaveBack: () => lensOn(),
        });
        cleanups.push(() => {
          window.removeEventListener("pointermove", onMove);
          sticky.removeEventListener("pointerenter", lensOn);
          sticky.removeEventListener("pointerleave", lensOff);
          offScroll.kill();
        });

        // Magnetic primary actions
        q("[data-magnetic]").forEach((el) => {
          const x = gsap.quickTo(el, "x", { duration: 0.8, ease: "elastic.out(1, 0.4)" });
          const y = gsap.quickTo(el, "y", { duration: 0.8, ease: "elastic.out(1, 0.4)" });
          const move = (e: PointerEvent) => {
            const r = el.getBoundingClientRect();
            x((e.clientX - (r.left + r.width / 2)) * 0.28);
            y((e.clientY - (r.top + r.height / 2)) * 0.36);
          };
          const leave = () => {
            x(0);
            y(0);
          };
          el.addEventListener("pointermove", move);
          el.addEventListener("pointerleave", leave);
          cleanups.push(() => {
            el.removeEventListener("pointermove", move);
            el.removeEventListener("pointerleave", leave);
          });
        });
      }
    }

    // ─── Housekeeping ───
    const onResize = () => applyFocal();
    window.addEventListener("resize", onResize);
    const onVis = () => {
      if (!gl || reduced) return;
      if (document.hidden) gl.pause();
      else if (window.scrollY < (sectionRef.current?.offsetHeight ?? 0)) gl.play();
    };
    document.addEventListener("visibilitychange", onVis);

    return () => {
      disposed = true;
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
      cleanups.forEach((fn) => fn());
      ctx.revert();
      ScrollTrigger.getAll().forEach((t) => t.kill());
      gl?.destroy();
      html.classList.remove("is-ready", "is-locked");
    };
  }, []);

  const titleChars = Array.from(brand.nameUpper);

  return (
    <>
      <div ref={loaderRef} className="loader" aria-hidden="true">
        <span className="loader__corner loader__corner--tl label loader__piece">{brand.kind}</span>
        <span className="loader__corner loader__corner--tr label loader__piece">{hero.region}</span>
        <span className="loader__corner loader__corner--bl label loader__piece">Горячий Ключ · 18 км</span>
        <span className="loader__caption loader__piece">Мир лошадей среди заповедного леса</span>
        <div ref={frameRef} className="loader__frame loader__piece">
          {loaderFrames.map((src) => (
            <img key={src} className="loader__img" src={src} alt="" />
          ))}
        </div>
        <span className="loader__bar loader__piece">
          <i ref={barRef} />
        </span>
        <span className="loader__title loader__piece" style={{ overflow: "hidden", display: "block" }}>
          {titleChars.map((c, i) => (
            <span key={i} className="ch" style={{ display: "inline-block", whiteSpace: "pre" }}>
              {c}
            </span>
          ))}
        </span>
        <span className="loader__count loader__piece">
          <span ref={countRef}>000</span>
          <sup>%</sup>
        </span>
      </div>

      <Header ref={headerRef} menuOpen={menuOpen} onMenu={toggleMenu} onVisit={openVisit} />

      <main id="top">
        <section ref={sectionRef} className="hero" aria-label={brand.name}>
          <div ref={stickyRef} className="hero__sticky" data-cursor="lens">
            <div ref={apertureRef} className="hero__aperture">
              <div ref={mediaRef} className="media-layer">
                <canvas ref={canvasRef} className="hero__canvas" style={{ visibility: "hidden" }} aria-hidden="true" />
                <img
                  ref={fallbackRef}
                  className="hero__fallback"
                  alt=""
                  style={{ visibility: "hidden" }}
                  aria-hidden="true"
                />
              </div>
            </div>
            <div className="hero__shade" aria-hidden="true" />

            <div className="hero__stack">
              <p className="hero__eyebrow label" data-hero-reveal>
                <i aria-hidden="true" />
                <span>
                  {hero.eyebrow}
                  <span className="hide-sm"> · {hero.region}</span>
                </span>
              </p>

              <h1 className="wordmark" data-hero-reveal>
                <span className="wordmark__line">Орлиное</span>
                <span className="wordmark__line wordmark__line--2">Плато</span>
              </h1>

              <div className="hero__bottom" data-hero-reveal>
                <div className="hero__intro">
                  <p className="hero__lead">{hero.lead}</p>
                  <p className="hero__desc">{hero.description}</p>
                  <div className="hero__actions">
                    <button
                      type="button"
                      className="pill pill--solid label"
                      onClick={openVisit}
                      data-magnetic
                      data-cursor="link"
                    >
                      <span className="pill__dot" aria-hidden="true" />
                      Запланировать визит
                    </button>
                    <button type="button" className="link-arrow label" onClick={discover} data-cursor="link">
                      <span className="link-arrow__line">Открыть мир хозяйства</span>
                      <svg width="12" height="14" viewBox="0 0 12 14" aria-hidden="true">
                        <path d="M6 1v12M1 8l5 5 5-5" stroke="currentColor" strokeWidth="1.1" fill="none" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="scroll-cue label" aria-hidden="true">
                  <span>Листайте</span>
                  <span className="scroll-cue__track" />
                </div>

                <ul className="facts" aria-label="Хозяйство в цифрах">
                  {facts.map((f) => (
                    <li key={f.label} className="fact">
                      <span className="fact__value">
                        {f.value === "2019" ? f.value : <span data-count={f.value}>{f.value}</span>}
                        {"unit" in f && <small>{f.unit}</small>}
                      </span>
                      <span className="fact__rule" aria-hidden="true" />
                      <span className="fact__label label">{f.label}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div ref={cutoutWrapRef} className="media-layer hero__cutout" aria-hidden="true">
              <img ref={cutoutRef} alt="" />
            </div>

            <p className="hero__side label" data-hero-reveal>
              {hero.location}
            </p>

            <div ref={veilRef} className="hero__veil" aria-hidden="true" />

            <div className="prologue">
              <div className="prologue__inner">
                <span className="prologue__label label">О хозяйстве</span>
                <p className="prologue__text">{prologue}</p>
              </div>
            </div>
          </div>
        </section>

        <footer className="closing">
          <div className="closing__grid">
            <div>
              <h2 className="closing__title">
                Приезжайте <em>в «Орлиное плато»</em>
              </h2>
              <button type="button" className="pill label" onClick={openVisit} data-cursor="link">
                <span className="pill__dot" aria-hidden="true" />
                Запланировать визит
              </button>
            </div>
            <div className="closing__col">
              <span className="label">Адрес</span>
              <span>{contacts.address}</span>
              <a href={contacts.routeHref} target="_blank" rel="noopener noreferrer" data-cursor="link">
                Маршрут в Яндекс Картах ↗
              </a>
            </div>
            <div className="closing__col">
              <span className="label">Связь</span>
              <a href={contacts.phoneHref} data-cursor="link">
                {contacts.phoneDisplay}
              </a>
              <a href={`mailto:${contacts.email}`} data-cursor="link">
                {contacts.email}
              </a>
            </div>
            <div className="closing__col">
              <span className="label">Соцсети</span>
              <a href={contacts.telegram} target="_blank" rel="noopener noreferrer" data-cursor="link">
                Telegram
              </a>
              <a href={contacts.vk} target="_blank" rel="noopener noreferrer" data-cursor="link">
                ВКонтакте
              </a>
            </div>
          </div>
          <div className="closing__base label">
            <span>© Племенное хозяйство «Орлиное плато»</span>
            <span>Концепция главного экрана · этап 1</span>
          </div>
        </footer>
      </main>

      <MenuOverlay open={menuOpen} onClose={closeMenu} />
      <VisitPanel open={visitOpen} onClose={closeVisit} />
      <Cursor />
      <div className="grain" aria-hidden="true" />
    </>
  );
}
