import { useEffect, useState, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { formatPrice } from "@/hooks/use-products";

export interface SpotlightSlide {
  id: string;
  kicker: string;
  title: string;
  subtitle?: string | null;
  image?: string | null;
  price?: number | null;
  cta: { label: string; to: string };
}

const DURATION = 7000;

export function AnimeSpotlightHero({ slides }: { slides: SpotlightSlide[] }) {
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [hoverPaused, setHoverPaused] = useState(false);
  const [touchPaused, setTouchPaused] = useState(false);
  const [interactionOverride, setInteractionOverride] = useState(false);
  const [isVisible, setIsVisible] = useState(() => document.visibilityState === "visible");
  const [progress, setProgress] = useState(0);
  const elapsedRef = useRef(0);
  const resetElapsedOnCleanup = useRef(false);
  const touchStartX = useRef<number | null>(null);
  const reduceMotion = useReducedMotion();
  const count = slides.length;
  const paused = userPaused || (!interactionOverride && (hoverPaused || touchPaused)) || !isVisible || !!reduceMotion;

  const go = useCallback((i: number) => {
    resetElapsedOnCleanup.current = true;
    elapsedRef.current = 0;
    setIndex(((i % count) + count) % count);
    setProgress(0);
  }, [count]);

  useEffect(() => {
    const updateVisibility = () => setIsVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", updateVisibility);
    return () => document.removeEventListener("visibilitychange", updateVisibility);
  }, []);

  useEffect(() => {
    if (paused || count < 2) return;
    resetElapsedOnCleanup.current = false;
    const started = performance.now();
    let lastUpdate = started;
    let raf = 0;
    let completed = false;
    const tick = (t: number) => {
      const elapsed = elapsedRef.current + t - started;
      if (t - lastUpdate >= 100) {
        setProgress(Math.min(elapsed / DURATION, 1));
        lastUpdate = t;
      }
      if (elapsed >= DURATION) {
        completed = true;
        resetElapsedOnCleanup.current = true;
        elapsedRef.current = 0;
        setProgress(0);
        setIndex((current) => (current + 1) % count);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (completed) return;
      if (resetElapsedOnCleanup.current) {
        resetElapsedOnCleanup.current = false;
        elapsedRef.current = 0;
        return;
      }
      elapsedRef.current = Math.min(DURATION, elapsedRef.current + performance.now() - started);
    };
  }, [paused, count, index]);

  if (count === 0) return null;
  const s = slides[Math.min(index, count - 1)];

  const togglePlayback = () => {
    if (paused) {
      setUserPaused(false);
      setInteractionOverride(true);
    } else {
      setUserPaused(true);
      setInteractionOverride(false);
    }
  };

  const handleTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    const target = event.target;
    const touchingPauseControl = target instanceof Element && target.closest("[data-carousel-pause]");
    if (touchingPauseControl) return;
    touchStartX.current = event.changedTouches[0]?.clientX ?? null;
    setTouchPaused(true);
  };

  const handleTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    const start = touchStartX.current;
    const end = event.changedTouches[0]?.clientX;
    if (start !== null && end !== undefined && Math.abs(end - start) > 48) {
      go(index + (end < start ? 1 : -1));
    }
    touchStartX.current = null;
    setTouchPaused(false);
  };

  return (
    <section
      className="relative min-h-[560px] overflow-hidden bg-background md:min-h-[70vh]"
      role="region"
      aria-roledescription="carousel"
      aria-label="Spotlight"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          go(index - 1);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          go(index + 1);
        }
      }}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") {
          setHoverPaused(true);
          setInteractionOverride(false);
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") {
          setHoverPaused(false);
          setInteractionOverride(false);
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => {
        touchStartX.current = null;
        setTouchPaused(false);
      }}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={s.id}
          initial={reduceMotion ? false : { opacity: 0, scale: 1.04 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.5 }}
          className="absolute inset-0"
        >
          {s.image && <img src={s.image} alt="" className="w-full h-full object-cover opacity-50" />}
          <div className="absolute inset-0 bg-gradient-to-r from-background via-background/70 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
        </motion.div>
      </AnimatePresence>

      <div className="container relative z-10 flex min-h-[560px] items-center px-4 md:min-h-[70vh]">
        <AnimatePresence mode="wait">
          <motion.div
            key={s.id}
            initial={reduceMotion ? false : { opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 30 }}
            transition={{ duration: reduceMotion ? 0 : 0.4 }}
            className="max-w-xl"
            role="group"
            aria-roledescription="slide"
            aria-label={`Slide ${index + 1} of ${count}: ${s.title}`}
          >
            <p className="text-neon font-display font-bold uppercase tracking-[0.35em] text-xs mb-3">{s.kicker}</p>
            <h2 className="font-heading text-5xl sm:text-7xl md:text-8xl text-gold-gradient leading-none mb-4">{s.title}</h2>
            {s.subtitle && <p className="text-foreground/80 text-base md:text-lg mb-4 line-clamp-3">{s.subtitle}</p>}
            {s.price != null && <p className="font-heading text-3xl text-primary mb-4">{formatPrice(s.price)}</p>}
            <Link
              to={s.cta.to}
              className="inline-block bg-primary text-primary-foreground px-7 py-3 rounded font-display font-bold uppercase tracking-wider text-sm hover:bg-gold-dark transition-colors shadow-gold"
            >
              {s.cta.label}
            </Link>
          </motion.div>
        </AnimatePresence>
      </div>

      {count > 1 && (
        <>
          <button aria-label="Previous slide" onClick={() => go(index - 1)} className="hidden md:flex absolute left-3 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-background/50 text-foreground hover:text-primary">
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button aria-label="Next slide" onClick={() => go(index + 1)} className="hidden md:flex absolute right-3 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-background/50 text-foreground hover:text-primary">
            <ChevronRight className="h-6 w-6" />
          </button>
          <div className="absolute bottom-6 left-0 right-0 z-20">
            <div className="container flex items-center gap-3 px-4">
              <div className="flex flex-1 gap-2">
                {slides.map((sl, i) => (
                  <button
                    key={sl.id}
                    type="button"
                    onClick={() => go(i)}
                    aria-label={`Go to slide ${i + 1}: ${sl.title}`}
                    aria-current={i === index ? "true" : undefined}
                    className="flex-1 py-2"
                  >
                    <span className="block h-1 overflow-hidden rounded-full bg-foreground/20">
                      <span
                        className="block h-full bg-primary"
                        style={{ width: i < index ? "100%" : i === index ? `${progress * 100}%` : "0%" }}
                      />
                    </span>
                  </button>
                ))}
              </div>
              {!reduceMotion && (
                <button
                  type="button"
                  data-carousel-pause
                  onClick={togglePlayback}
                  aria-label={paused ? "Resume carousel" : "Pause carousel"}
                  title={paused ? "Resume carousel" : "Pause carousel"}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-background/70 text-foreground transition-colors hover:text-primary"
                >
                  {paused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
