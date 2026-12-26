import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FeatureTiltCard } from '../components/ui/FeatureTiltCard';
import { SuiteOverviewSection, type SuiteFeatureItem } from '../components/ui/SuiteOverviewSection';

gsap.registerPlugin(ScrollTrigger);

const FEATURES: readonly SuiteFeatureItem[] = [
  {
    id: 'tracker',
    name: 'Match Tracker',
    tagline: 'Review your recent games',
    path: '/tracker',
  },
  {
    id: 'training',
    name: 'Aim Trainer',
    tagline: 'Sharpen your flicks and tracking',
    path: '/training',
  },
  {
    id: 'sensitivity',
    name: 'Sensitivity Finder',
    tagline: 'Find your ideal sensitivity',
    path: '/sensitivity-lab',
  },
  {
    id: 'diagnostics',
    name: 'Mouse Diagnostics',
    tagline: 'Check your mouse performance',
    path: '/diagnostics',
  },
];

export function DashboardPage() {
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    const ctx = gsap.context(() => {
      // 1. Opening screen: diagonal crimson slash headline reveal
      const heroTl = gsap.timeline({ defaults: { ease: 'power4.out' } });
      heroTl
        .fromTo(
          '.hero-slash',
          { scaleX: 0, opacity: 1 },
          { scaleX: 1, duration: 0.42, ease: 'power3.inOut' }
        )
        .fromTo(
          '.hero-headline',
          { clipPath: 'polygon(0 0, 0 0, 0 100%, 0 100%)', opacity: 0.4 },
          {
            clipPath: 'polygon(0 0, 100% 0, 100% 100%, 0 100%)',
            opacity: 1,
            duration: 0.65,
            ease: 'power4.out',
          },
          '-=0.14'
        )
        .to('.hero-slash', { opacity: 0, duration: 0.35, ease: 'power2.out' }, '-=0.15')
        .fromTo('.hero-sub', { y: 18, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45 }, '-=0.3');

      // 2. Scroll rows: ONE deterministic timeline per row driven strictly by scroll progress
      // (scrub: true guarantees identical state scrolling down or up, even rapidly).
      const rows = gsap.utils.toArray<HTMLElement>('.feature-row');
      rows.forEach((row, idx) => {
        const title = row.querySelector('.feature-row-title');
        const card = row.querySelector('.tilt-card-shell');
        const fromX = idx % 2 === 0 ? -90 : 90;

        const rowTl = gsap.timeline({
          scrollTrigger: {
            trigger: row,
            start: 'top 90%',
            end: 'top 40%',
            scrub: true,
            invalidateOnRefresh: true,
          },
        });

        if (title) {
          rowTl.fromTo(title, { x: fromX, opacity: 0 }, { x: 0, opacity: 1, ease: 'none' }, 0);
        }

        if (card) {
          rowTl.fromTo(
            card,
            { scale: 0.88, opacity: 0 },
            { scale: 1, opacity: 1, ease: 'none' },
            0
          );
        }
      });
    }, root);

    let resizeTimer = 0;
    const handleResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    };
    window.addEventListener('resize', handleResize);
    void document.fonts?.ready.then(() => ScrollTrigger.refresh());

    return () => {
      window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleResize);
      ctx.revert();
    };
  }, []);

  return (
    <div ref={rootRef} className="esports-home" data-testid="dashboard-page">
      {/* 1. Opening Hero with Diagonal Crimson Slash */}
      <section className="hero-stage">
        <p className="hero-brand">Aimetrics</p>
        <div className="hero-headline-wrap">
          <div className="hero-slash" aria-hidden="true" />
          <h1 className="hero-headline">
            Precision
            <br />
            Engineered
          </h1>
        </div>
        <p className="hero-sub">
          Train. Measure. Master. Offline aim training, sensitivity discovery, mouse diagnostics,
          and match review.
        </p>
        <span className="hero-scroll-cue">Scroll to explore</span>
      </section>

      {/* 2. Spacious Scroll-Driven Feature Rows */}
      <section className="feature-flow" aria-label="Core tools">
        {FEATURES.map((feature, idx) => (
          <article
            key={feature.id}
            className="feature-row"
            data-testid={`feature-row-${feature.id}`}
          >
            <div>
              <h2 className="feature-row-title">
                <span className="feature-row-index">0{idx + 1}</span>
                {feature.name}
              </h2>
            </div>
            <FeatureTiltCard
              name={feature.name}
              tagline={feature.tagline}
              testId={`feature-card-${feature.id}`}
              onClick={() => navigate(feature.path)}
            />
          </article>
        ))}
      </section>

      {/* 3. Upgraded Suite Overview (deck spread, animated SVG icons, border trace, click expand) */}
      <SuiteOverviewSection features={FEATURES} />
    </div>
  );
}
