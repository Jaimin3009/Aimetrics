import { useCallback, useRef } from 'react';
import type { CSSProperties, MouseEvent, ReactNode } from 'react';

export interface GlassSpotlightCardProps {
  readonly title: string;
  readonly index: number;
  readonly testId?: string;
  readonly children: ReactNode;
}

export function GlassSpotlightCard({ title, index, testId, children }: GlassSpotlightCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const spotlightRef = useRef<HTMLDivElement>(null);

  const handleMouseMove = useCallback((event: MouseEvent<HTMLDivElement>) => {
    const card = cardRef.current;
    const spotlight = spotlightRef.current;
    if (!card || !spotlight) return;
    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    spotlight.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }, []);

  const handleMouseLeave = useCallback(() => {
    const spotlight = spotlightRef.current;
    if (spotlight) {
      spotlight.style.transform = 'translate3d(-999px, -999px, 0)';
    }
  }, []);

  const style = { '--lux-idx': index } as CSSProperties;

  return (
    <section
      ref={cardRef}
      className="lux-glass-card lux-stagger"
      style={style}
      aria-label={title}
      data-testid={testId}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div ref={spotlightRef} className="lux-card-spotlight" aria-hidden="true" />
      <div className="lux-card-content">
        <h2 className="lux-card-title">{title}</h2>
        {children}
      </div>
    </section>
  );
}
