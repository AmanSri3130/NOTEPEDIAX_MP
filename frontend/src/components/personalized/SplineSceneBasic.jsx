import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Sparkles, Brain, Sliders } from 'lucide-react';
import { SplineScene } from '@/components/ui/splite';
import { Card } from '@/components/ui/card';
import { Spotlight } from '@/components/ui/spotlight';

const HUB_SLIDES = [
  {
    eyebrow: 'NotepediaX Adaptive Core',
    title: 'Precision Mastery for JEE, NEET & Boards',
    description:
      'Every quiz, note read, and flashcard drill feeds your live cognitive graph—adapting difficulty and topic priorities in real time.',
    statLabel: 'Tracked Signals',
    statValue: '8 Learning Events',
  },
  {
    eyebrow: 'Ebbinghaus Decay Engine',
    title: 'Catch Forgetting Before Exam Day',
    description:
      'Continuous exponential retention monitoring flags fading formulas and derivations early so spaced revision strikes at peak recall.',
    statLabel: 'Retention Formula',
    statValue: 'R = M₀ · e^(-λt)',
  },
  {
    eyebrow: 'Next Best Action Ranker',
    title: 'Multi-Factor Study Recommendations',
    description:
      'Ranked daily tasks balance knowledge gaps, syllabus weightage, retention risk, and your available study budget.',
    statLabel: 'Scoring Factors',
    statValue: '6-Dimension Fit',
  },
  {
    eyebrow: 'Constraint-Bounded Planner',
    title: 'Zero-Burnout Daily Study Blocks',
    description:
      'Prerequisite-gated study schedules automatically insert cognitive rest breaks and replan immediately whenever you skip or struggle.',
    statLabel: 'Auto-Rest Cadence',
    statValue: '10m / 45m Block',
  },
];

export function SplineSceneBasic({ onOpenDiagnostic, onOpenOnboard }) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    const timer = setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % HUB_SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [paused]);

  const activeSlide = HUB_SLIDES[slideIndex];

  return (
    <Card
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="w-full min-h-[440px] lg:h-[460px] bg-gradient-to-br from-brand-card via-brand-card to-brand-primary/10 border border-brand-border relative overflow-hidden"
    >
      <Spotlight
        className="-top-40 left-0 md:left-48 md:-top-24 opacity-40 dark:opacity-60"
        fill="#4F46E5"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 h-full">
        {/* Left content — NotepediaX Adaptive Hub Carousel */}
        <div className="lg:col-span-6 p-6 sm:p-8 relative z-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-brand-primary/10 border border-brand-primary/20 text-[11px] font-bold text-brand-primary uppercase tracking-wider font-jakarta">
                <Sparkles className="h-3.5 w-3.5 text-brand-orange" />
                {activeSlide.eyebrow}
              </span>
              <span className="text-[11px] font-mono font-semibold text-brand-muted">
                {slideIndex + 1} / {HUB_SLIDES.length}
              </span>
            </div>

            <h2 className="text-2xl sm:text-4xl font-extrabold font-jakarta tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-brand-text via-brand-primary to-brand-orange">
              {activeSlide.title}
            </h2>

            <p className="text-xs sm:text-sm text-brand-muted max-w-lg leading-relaxed">
              {activeSlide.description}
            </p>

            <div className="inline-flex items-center gap-3 rounded-2xl border border-brand-border bg-brand-base/70 px-4 py-2.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-brand-muted">
                {activeSlide.statLabel}
              </span>
              <span className="h-3.5 w-px bg-brand-border" />
              <span className="text-xs font-extrabold font-mono text-brand-primary">
                {activeSlide.statValue}
              </span>
            </div>
          </div>

          {/* Controls & Quick CTAs */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-brand-border/60">
            <div className="flex items-center gap-2">
              {onOpenDiagnostic && (
                <button
                  type="button"
                  onClick={onOpenDiagnostic}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-brand-primary to-brand-orange px-4 py-2 text-xs font-bold text-white shadow-sm hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <Brain className="h-3.5 w-3.5" />
                  Diagnostic Test
                </button>
              )}
              {onOpenOnboard && (
                <button
                  type="button"
                  onClick={onOpenOnboard}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-brand-border bg-brand-base px-3.5 py-2 text-xs font-bold text-brand-text hover:border-brand-primary/50 transition-colors cursor-pointer"
                >
                  <Sliders className="h-3.5 w-3.5 text-brand-primary" />
                  Goals
                </button>
              )}
            </div>

            {/* Carousel Pagination */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSlideIndex((prev) => (prev - 1 + HUB_SLIDES.length) % HUB_SLIDES.length)
                }
                aria-label="Previous adaptive feature"
                className="h-8 w-8 rounded-full border border-brand-border bg-brand-base flex items-center justify-center text-brand-muted hover:text-brand-text hover:border-brand-primary/50 transition-colors cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1.5">
                {HUB_SLIDES.map((s, idx) => (
                  <button
                    key={s.eyebrow}
                    type="button"
                    onClick={() => setSlideIndex(idx)}
                    aria-label={`Go to slide ${idx + 1}: ${s.eyebrow}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === slideIndex
                        ? 'w-6 bg-brand-primary'
                        : 'w-2 bg-brand-border hover:bg-brand-primary/50'
                    }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSlideIndex((prev) => (prev + 1) % HUB_SLIDES.length)}
                aria-label="Next adaptive feature"
                className="h-8 w-8 rounded-full border border-brand-border bg-brand-base flex items-center justify-center text-brand-muted hover:text-brand-text hover:border-brand-primary/50 transition-colors cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right content — Interactive 3D Spline Scene */}
        <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-full bg-gradient-to-tr from-slate-950 via-indigo-950/90 to-slate-900">
          <SplineScene
            scene="https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode"
            className="w-full h-full"
          />
          <div className="pointer-events-none absolute bottom-3 right-3 rounded-full bg-black/50 backdrop-blur-sm border border-white/10 px-3 py-1 text-[10px] font-mono text-white/80">
            Interactive 3D • Drag to inspect
          </div>
        </div>
      </div>
    </Card>
  );
}

export default SplineSceneBasic;
