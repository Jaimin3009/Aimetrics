import { useCallback, useRef } from 'react';
import type { MouseEvent } from 'react';

export interface FeatureTiltCardProps {
  readonly name: string;
  readonly tagline: string;
  readonly onClick: () => void;
  readonly testId?: string;
}

export function FeatureTiltCard({ name, tagline, onClick, testId }: FeatureTiltCardProps) {
  const cardRef = useRef<HTMLButtonElement>(null);
  const lightRef = useRef<HTMLSpanElement>(null);

  const handleMouseMove = useCallback((event: MouseEvent<HTMLButtonElement>) => {
    const card = cardRef.current;
    const light = lightRef.current;
    if (!card || !light) return;
    const rect = card.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const px = x / rect.width - 0.5;
    const py = y / rect.height - 0.5;
    const rotateY = px * 8;
    const rotateX = -py * 8;
    card.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translate3d(0, -3px, 0)`;
    light.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }, []);

  const handleMouseLeave = useCallback(() => {
    const card = cardRef.current;
    const light = lightRef.current;
    if (card) card.style.transform = '';
    if (light) light.style.transform = 'translate3d(-999px, -999px, 0)';
  }, []);

  return (
    <div className="tilt-card-shell">
      <button
        ref={cardRef}
        type="button"
        className="tilt-card"
        data-testid={testId}
        onClick={onClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <span className="tilt-card-accent" aria-hidden="true" />
        <span ref={lightRef} className="tilt-card-light" aria-hidden="true" />
        <h3 className="tilt-card-name">{name}</h3>
        <p className="tilt-card-line">{tagline}</p>
      </button>
    </div>
  );
}
