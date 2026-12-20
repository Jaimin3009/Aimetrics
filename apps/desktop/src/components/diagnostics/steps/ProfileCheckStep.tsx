import { edpi, cmPer360, inPer360 } from '@valo-sens-lab/core';
import type { Profile } from '../../../data/schemas';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';

export interface ProfileCheckStepProps {
  readonly profile: Profile;
  readonly onNext: () => void;
}

export function ProfileCheckStep({ profile, onNext }: ProfileCheckStepProps) {
  const computedEdpi = edpi(profile.dpi, profile.sens);
  const computedCm360 = cmPer360(profile.dpi, profile.sens);
  const computedIn360 = inPer360(profile.dpi, profile.sens);

  return (
    <section className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>1 / 6 — Profile Check</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1">
            <p className="text-xs text-[var(--color-muted)]">Game</p>
            <p className="font-medium text-[var(--color-text)]">{profile.game}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[var(--color-muted)]">Mouse DPI</p>
            <p className="font-mono font-bold text-[var(--color-text)]">{profile.dpi}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[var(--color-muted)]">In-game sensitivity</p>
            <p className="font-mono font-bold text-[var(--color-text)]">{profile.sens}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs text-[var(--color-muted)]">Current count_scale</p>
            <p className="font-mono font-bold text-[var(--color-text)]">
              {profile.count_scale.toFixed(2)}
            </p>
          </div>
          <div className="col-span-full space-y-1 lg:col-span-2">
            <p className="text-xs text-[var(--color-muted)]">eDPI (DPI × sens)</p>
            <p className="font-mono font-bold text-[var(--color-text)]">
              {computedEdpi.toFixed(0)}
            </p>
          </div>
          <div className="col-span-full space-y-1 lg:col-span-2">
            <p className="text-xs text-[var(--color-muted)]">cm/360</p>
            <p className="font-mono font-bold text-[var(--color-text)]">
              {computedCm360.toFixed(2)} cm
            </p>
          </div>
          <div className="col-span-full space-y-1 lg:col-span-2">
            <p className="text-xs text-[var(--color-muted)]">in/360</p>
            <p className="font-mono font-bold text-[var(--color-text)]">
              {computedIn360.toFixed(2)} in
            </p>
          </div>
        </CardContent>
      </Card>
      <p className="text-sm text-[var(--color-muted)]">
        Confirm your DPI and sensitivity above. The wizard uses them to verify measured DPI against
        the entered DPI in the swipe distance test.
      </p>
      <button type="button" onClick={onNext} className="btn btn-primary">
        Next: Idle Noise Test
      </button>
    </section>
  );
}
