import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SuiteIcon, type SuiteIconId } from './SuiteIcons';

gsap.registerPlugin(ScrollTrigger);

export interface SuiteFeatureItem {
  readonly id: SuiteIconId;
  readonly name: string;
  readonly tagline: string;
  readonly path: string;
}

interface SuiteOverviewSectionProps {
  readonly features: readonly SuiteFeatureItem[];
}

const HEADING_TEXT = 'Suite Overview';

export function SuiteOverviewSection({ features }: SuiteOverviewSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const expandRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [activeId, setActiveId] = useState<SuiteIconId | null>(null);
  const navigatingRef = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      section.classList.add('is-revealed');
      return;
    }

    const ctx = gsap.context(() => {
      const letters = section.querySelectorAll('.suite-letter');
      const underline = section.querySelector('.suite-heading-line');
      const cards = gsap.utils.toArray<HTMLElement>('.suite-card-wrap');
      const strokes = section.querySelectorAll('.suite-icon .si-draw');

      // 1. Heading letters rise from behind mask + crimson underline draws underneath (plays once)
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 76%',
          once: true,
          onEnter: () => section.classList.add('is-revealed'),
        },
      });

      tl.fromTo(
        letters,
        { yPercent: 115, opacity: 0 },
        { yPercent: 0, opacity: 1, duration: 0.52, stagger: 0.025, ease: 'power3.out' }
      ).fromTo(
        underline,
        { scaleX: 0 },
        { scaleX: 1, duration: 0.48, ease: 'power3.inOut' },
        '-=0.22'
      );

      // 2. Card entrance: start stacked like a deck, then spread into 2x2 grid (plays once)
      const deckOffsets = [
        { x: 140, y: 110, rotate: -6 },
        { x: -140, y: 110, rotate: 4 },
        { x: 140, y: -110, rotate: -3 },
        { x: -140, y: -110, rotate: 6 },
      ];
      tl.fromTo(
        cards,
        {
          x: i => deckOffsets[i]?.x ?? 0,
          y: i => deckOffsets[i]?.y ?? 0,
          rotate: i => deckOffsets[i]?.rotate ?? 0,
          scale: 0.9,
          opacity: 0,
        },
        {
          x: 0,
          y: 0,
          rotate: 0,
          scale: 1,
          opacity: 1,
          duration: 0.72,
          stagger: 0.06,
          ease: 'power3.out',
          clearProps: 'x,y,rotate,scale',
        },
        '-=0.28'
      );

      // 3. Draw each SVG icon line once on entry
      if (strokes.length > 0) {
        tl.fromTo(
          strokes,
          { strokeDashoffset: 120 },
          { strokeDashoffset: 0, duration: 0.65, stagger: 0.02, ease: 'power2.out' },
          '-=0.45'
        );
      }

      // 6. Scroll depth: slight vertical parallax at different speeds per card
      const speeds = [-22, 20, -14, 28];
      cards.forEach((card, i) => {
        const inner = card.querySelector('.suite-card-depth');
        if (!inner) return;
        gsap.fromTo(
          inner,
          { y: -(speeds[i] ?? 0) },
          {
            y: speeds[i] ?? 0,
            ease: 'none',
            scrollTrigger: {
              trigger: section,
              start: 'top bottom',
              end: 'bottom top',
              scrub: 0.5,
            },
          }
        );
      });
    }, section);

    return () => ctx.revert();
  }, []);

  const handleMouseMove = useCallback((idx: number, event: MouseEvent<HTMLButtonElement>) => {
    const card = cardRefs.current[idx];
    if (!card) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = card.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `perspective(900px) rotateX(${(-py * 7).toFixed(2)}deg) rotateY(${(px * 7).toFixed(2)}deg) translate3d(0, -6px, 0)`;
  }, []);

  const handleMouseLeave = useCallback((idx: number) => {
    const card = cardRefs.current[idx];
    if (card) card.style.transform = '';
    setActiveId(null);
  }, []);

  const handleCardClick = useCallback(
    (idx: number, path: string) => {
      if (navigatingRef.current) return;
      const card = cardRefs.current[idx];
      const layer = expandRef.current;
      if (!card || !layer || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        navigate(path);
        return;
      }

      navigatingRef.current = true;
      const rect = card.getBoundingClientRect();
      const scaleX = window.innerWidth / rect.width;
      const scaleY = window.innerHeight / rect.height;
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = window.innerWidth / 2 - centerX;
      const dy = window.innerHeight / 2 - centerY;

      layer.style.display = 'block';
      layer.style.left = `${rect.left}px`;
      layer.style.top = `${rect.top}px`;
      layer.style.width = `${rect.width}px`;
      layer.style.height = `${rect.height}px`;
      layer.style.opacity = '1';
      layer.style.transform = 'translate3d(0, 0, 0) scale(1)';

      const anim = layer.animate(
        [
          { transform: 'translate3d(0, 0, 0) scale(1)', opacity: 0.92 },
          {
            transform: `translate3d(${dx}px, ${dy}px, 0) scale(${Math.max(scaleX, scaleY) * 1.04})`,
            opacity: 1,
          },
        ],
        { duration: 300, easing: 'cubic-bezier(0.76, 0, 0.24, 1)', fill: 'forwards' }
      );

      anim.onfinish = () => {
        navigate(path);
        layer.style.display = 'none';
        anim.cancel();
        navigatingRef.current = false;
      };
    },
    [navigate]
  );

  return (
    <section
      ref={sectionRef}
      className={`suite-section ${activeId ? 'has-active' : ''}`}
      aria-labelledby="suite-overview-heading"
      data-testid="suite-overview"
    >
      <div className="suite-inner">
        <div className="suite-heading-wrap">
          <h2 id="suite-overview-heading" className="suite-heading">
            {HEADING_TEXT.split('').map((ch, idx) => (
              <span key={idx} className="suite-letter-mask">
                <span className="suite-letter">{ch === ' ' ? '\u00A0' : ch}</span>
              </span>
            ))}
          </h2>
          <span className="suite-heading-line" aria-hidden="true" />
        </div>

        <div className="suite-grid">
          {features.map((feature, idx) => {
            const isActive = activeId === feature.id;
            return (
              <div key={feature.id} className="suite-card-wrap">
                <div className="suite-card-depth">
                  <button
                    ref={el => {
                      cardRefs.current[idx] = el;
                    }}
                    type="button"
                    className={`suite-card ${isActive ? 'is-active' : ''}`}
                    data-testid={`suite-card-${feature.id}`}
                    onMouseEnter={() => setActiveId(feature.id)}
                    onMouseMove={e => handleMouseMove(idx, e)}
                    onMouseLeave={() => handleMouseLeave(idx)}
                    onFocus={() => setActiveId(feature.id)}
                    onBlur={() => setActiveId(null)}
                    onClick={() => handleCardClick(idx, feature.path)}
                  >
                    {/* Border trace SVG running once around perimeter on hover/focus */}
                    <svg
                      className="suite-border-svg"
                      viewBox="0 0 100 100"
                      preserveAspectRatio="none"
                      aria-hidden="true"
                    >
                      <polygon
                        className="suite-border-path"
                        points="5,0 100,0 100,90 95,100 0,100 0,10"
                        fill="none"
                        stroke="#C8363F"
                        strokeWidth="1.2"
                        vectorEffect="non-scaling-stroke"
                      />
                    </svg>

                    <div className="suite-card-head">
                      <SuiteIcon id={feature.id} />
                    </div>
                    <h3 className="suite-card-name">{feature.name}</h3>
                    <p className="suite-card-line">{feature.tagline}</p>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expand-to-page transition layer */}
      <div ref={expandRef} className="suite-expand-layer" aria-hidden="true" />
    </section>
  );
}
