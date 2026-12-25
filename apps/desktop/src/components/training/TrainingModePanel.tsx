import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import type { PersonalBestRecord, SessionRecord } from '../../data/schemas';
import { ModePreview } from './ModePreview';
import type { MenuMode } from './modeCatalog';
import { plainCopyFor } from './modeCopy';

const DURATIONS: readonly number[] = [30000, 60000, 90000] as const;

interface TrainingModePanelProps {
  readonly mode: MenuMode;
  readonly displayedDifficulty: string;
  readonly sourceRect: DOMRect | null;
  readonly personalBest: PersonalBestRecord | null;
  readonly lastResult: SessionRecord | null;
  readonly selectedDuration: number;
  readonly onDurationChange: (durationMs: number) => void;
  readonly onStart: () => void;
  readonly onClose: () => void;
}

function ClockIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" strokeLinecap="round" />
    </svg>
  );
}

function ScoreIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" strokeLinecap="round" />
    </svg>
  );
}

function StatsIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M4 17l5-6 4 3 7-8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TrainingModePanel({
  mode,
  displayedDifficulty,
  sourceRect,
  personalBest,
  lastResult,
  selectedDuration,
  onDurationChange,
  onStart,
  onClose,
}: TrainingModePanelProps) {
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const closingRef = useRef(false);

  const copy = plainCopyFor(mode.modeId);
  const isGridshot = mode.modeId === 'gridshot';

  const runClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!panel || !backdrop || reduced) {
      onClose();
      return;
    }

    const tl = gsap.timeline({ onComplete: onClose });
    tl.to(panel.querySelectorAll('.tp-stagger'), {
      opacity: 0,
      duration: 0.12,
      ease: 'power2.in',
    });

    if (sourceRect) {
      const targetRect = panel.getBoundingClientRect();
      const dx = sourceRect.left + sourceRect.width / 2 - (targetRect.left + targetRect.width / 2);
      const dy = sourceRect.top + sourceRect.height / 2 - (targetRect.top + targetRect.height / 2);
      const sx = Math.max(0.2, sourceRect.width / Math.max(1, targetRect.width));
      const sy = Math.max(0.2, sourceRect.height / Math.max(1, targetRect.height));
      tl.to(
        panel,
        { x: dx, y: dy, scaleX: sx, scaleY: sy, opacity: 0.2, duration: 0.34, ease: 'power3.in' },
        '-=0.04'
      );
    } else {
      tl.to(panel, { scale: 0.94, opacity: 0, duration: 0.22, ease: 'power2.in' }, '-=0.04');
    }

    tl.to(backdrop, { opacity: 0, duration: 0.22 }, '<');
  }, [onClose, sourceRect]);

  useEffect(() => {
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!panel || !backdrop) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduced) {
      closeBtnRef.current?.focus();
      return;
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.28, ease: 'power2.out' });

      if (sourceRect) {
        const targetRect = panel.getBoundingClientRect();
        const dx =
          sourceRect.left + sourceRect.width / 2 - (targetRect.left + targetRect.width / 2);
        const dy =
          sourceRect.top + sourceRect.height / 2 - (targetRect.top + targetRect.height / 2);
        const sx = Math.max(0.2, sourceRect.width / Math.max(1, targetRect.width));
        const sy = Math.max(0.2, sourceRect.height / Math.max(1, targetRect.height));
        gsap.fromTo(
          panel,
          { x: dx, y: dy, scaleX: sx, scaleY: sy, opacity: 0.6 },
          { x: 0, y: 0, scaleX: 1, scaleY: 1, opacity: 1, duration: 0.48, ease: 'power3.out' }
        );
      } else {
        gsap.fromTo(
          panel,
          { scale: 0.94, opacity: 0 },
          { scale: 1, opacity: 1, duration: 0.36, ease: 'power3.out' }
        );
      }

      gsap.fromTo(
        panel.querySelectorAll('.tp-stagger'),
        { y: 12, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.34, stagger: 0.055, delay: 0.18, ease: 'power2.out' }
      );
    }, backdrop);

    closeBtnRef.current?.focus();
    return () => ctx.revert();
  }, [sourceRect]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        runClose();
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusables = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        ),
      ];
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [runClose]);

  const durationText = isGridshot ? `${selectedDuration / 1000}s` : mode.durationLabel;

  return (
    <div
      ref={backdropRef}
      className="tp-backdrop"
      role="presentation"
      data-testid="training-panel-backdrop"
      onMouseDown={e => {
        if (e.target === backdropRef.current) runClose();
      }}
    >
      <div
        ref={panelRef}
        className="tp-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tp-mode-title"
        data-testid={`training-panel-${mode.modeId}`}
      >
        <button
          ref={closeBtnRef}
          type="button"
          className="tp-close"
          aria-label="Close drill details"
          data-testid="tp-close-btn"
          onClick={runClose}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
          </svg>
        </button>

        {/* 1. Name and difficulty */}
        <div className="tp-head tp-stagger">
          <h2 id="tp-mode-title" className="tp-title">
            {mode.name}
          </h2>
          <span className={`tcard-tag tcard-tag--${displayedDifficulty.toLowerCase()}`}>
            {displayedDifficulty}
          </span>
        </div>

        {/* 2. Looping drill preview */}
        <div className="tp-preview tp-stagger">
          <ModePreview modeId={mode.modeId} className="h-full w-full max-w-[320px]" />
        </div>

        {/* 3. What you'll train */}
        <div className="tp-block tp-stagger">
          <p className="tp-label">What you&apos;ll train</p>
          <p className="tp-text">{copy.whatYouTrain}</p>
        </div>

        {/* 4. How it works */}
        <div className="tp-block tp-stagger">
          <p className="tp-label">How it works</p>
          <ul className="tp-list">
            {copy.howItWorks.map(line => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>

        {/* 5. Duration, scoring, measured stats (line icons, zero emojis) */}
        <div className="tp-meta-grid tp-stagger">
          <div className="tp-meta-cell">
            <div className="tp-meta-head">
              <ClockIcon />
              <span>Duration</span>
            </div>
            <p className="tp-meta-val">{durationText}</p>
          </div>
          <div className="tp-meta-cell">
            <div className="tp-meta-head">
              <ScoreIcon />
              <span>Scoring</span>
            </div>
            <p className="tp-meta-val">{copy.scoring}</p>
          </div>
          <div className="tp-meta-cell">
            <div className="tp-meta-head">
              <StatsIcon />
              <span>Measured stats</span>
            </div>
            <p className="tp-meta-val">{copy.measuredStats}</p>
          </div>
        </div>

        {isGridshot && (
          <div className="tp-durations tp-stagger" role="group" aria-label="Gridshot duration">
            {DURATIONS.map(d => (
              <button
                key={d}
                type="button"
                className={`tp-dur-btn ${d === selectedDuration ? 'is-active' : ''}`}
                onClick={() => onDurationChange(d)}
              >
                {d / 1000}s
              </button>
            ))}
          </div>
        )}

        {/* 6. Personal best and last result */}
        <div className="tp-scores tp-stagger">
          <div className="tp-meta-cell">
            <div className="tp-meta-head">
              <span>Personal best</span>
            </div>
            <p className="tp-score-val" data-testid={`pb-${mode.modeId}`}>
              {personalBest ? String(personalBest.best_score) : 'No score yet'}
            </p>
          </div>
          <div className="tp-meta-cell">
            <div className="tp-meta-head">
              <span>Last result</span>
            </div>
            <p className="tp-score-val" data-testid={`last-result-${mode.modeId}`}>
              {lastResult ? new Date(lastResult.started_at).toLocaleDateString() : 'No score yet'}
            </p>
          </div>
        </div>

        {/* 7. Single large Start button */}
        <button
          type="button"
          className="tp-start-btn tp-stagger"
          data-testid={`start-${mode.modeId}`}
          onClick={onStart}
        >
          Start {mode.name}
        </button>
      </div>
    </div>
  );
}
