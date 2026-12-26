import { useState, useCallback, useEffect } from 'react';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import { useProfileStore } from '../state/useProfileStore';
import { edpi, cmPer360, inPer360 } from '@valo-sens-lab/core';
import type { UpdateProfileInput } from '../data/schemas';

const HERO_TITLE = 'YOUR PERFECT SENSITIVITY IS WAITING.';
const HERO_SUBTITLE =
  'Aimetrics — Train. Measure. Master. Discover the sensitivity that matches your aim.';

type OnboardingStep = 'welcome' | 'profile' | 'calibration' | 'complete';
interface OnboardingModalProps {
  isOpen: boolean;
  onCompleteEvent: string;
}

const MOUSEPAD_OPTIONS = [
  { value: 'Small', label: 'Small (~30 cm)' },
  { value: 'Medium', label: 'Medium (~45 cm)' },
  { value: 'Large', label: 'Large (~60 cm)' },
  { value: 'Extra Large', label: 'Extra Large (~90 cm)' },
];
const AGENT_OPTIONS = [
  { value: 'Phoenix', label: 'Phoenix' },
  { value: 'Jett', label: 'Jett' },
  { value: 'Reyna', label: 'Reyna' },
  { value: 'Omen', label: 'Omen' },
  { value: 'Sage', label: 'Sage' },
  { value: 'Brimstone', label: 'Brimstone' },
  { value: 'Sova', label: 'Sova' },
  { value: 'Viper', label: 'Viper' },
  { value: 'Cypher', label: 'Cypher' },
  { value: 'Killjoy', label: 'Killjoy' },
];
const PLAYSTYLE_OPTIONS = [
  { value: 'Aggressive, entry-fragging', label: 'Aggressive, entry-fragging' },
  { value: 'Support, anchoring', label: 'Support, anchoring' },
  { value: 'Lurker, passive', label: 'Lurker, passive' },
  { value: 'Flexible, adaptive', label: 'Flexible, adaptive' },
];
const WEAKNESS_OPTIONS = [
  'Shaky crosshair',
  'Close-range flicks',
  'Long-range taps',
  'Tracking moving targets',
  'Switching targets',
  'Recoil control',
];
export function OnboardingModal({ isOpen, onCompleteEvent }: OnboardingModalProps) {
  const { profiles, activeProfile, createProfile, updateProfile, setOnboardingCompleted } =
    useProfileStore();
  const [step, setStep] = useState<OnboardingStep>('welcome');
  const [showHowItWorks, setShowHowItWorks] = useState(false);
  const [form, setForm] = useState<{
    name: string;
    game: string;
    dpi: string;
    sens: string;
    mousepad: string;
    agent: string;
    playstyle: string;
    weaknesses: string[];
  }>({
    name: '',
    game: 'VALORANT',
    dpi: '',
    sens: '',
    mousepad: 'Extra Large',
    agent: 'Phoenix',
    playstyle: 'Aggressive, entry-fragging',
    weaknesses: [],
  });
  const profile = activeProfile ?? profiles[0] ?? null;

  // Sync the form from the (preloaded) profile whenever the modal opens or the profile changes
  // so the Owner profile values show up instead of empty strings.
  useEffect(() => {
    if (!isOpen || !profile) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setForm({
      name: profile.name,
      game: profile.game,
      dpi: String(profile.dpi),
      sens: String(profile.sens),
      mousepad: profile.mousepad ?? 'Extra Large',
      agent: profile.agent ?? 'Phoenix',
      playstyle: profile.playstyle ?? 'Aggressive, entry-fragging',
      weaknesses: [...(profile.weaknesses ?? [])],
    });
  }, [isOpen, profile]);

  const computedEdpi = form.dpi && form.sens ? edpi(Number(form.dpi), Number(form.sens)) : 0;
  const computedCm360 = form.dpi && form.sens ? cmPer360(Number(form.dpi), Number(form.sens)) : 0;
  const computedIn360 = form.dpi && form.sens ? inPer360(Number(form.dpi), Number(form.sens)) : 0;
  const handleDismiss = useCallback(async () => {
    await setOnboardingCompleted(true).catch(() => {
      // Ignore errors; still dismiss onboarding so the user is not stuck.
    });
    window.dispatchEvent(new Event(onCompleteEvent));
  }, [setOnboardingCompleted, onCompleteEvent]);
  const handleWelcomeStart = useCallback(() => {
    setStep('profile');
  }, []);
  const handleViewHowItWorks = useCallback(() => {
    setShowHowItWorks(prev => !prev);
  }, []);
  const handleProfileBack = useCallback(() => {
    setStep('welcome');
  }, []);

  const handleProfileSave = useCallback(async () => {
    const dpi = Number(form.dpi);
    const sens = Number(form.sens);
    if (!dpi || !sens) return;
    const patch: UpdateProfileInput = {
      name: form.name || 'Owner',
      game: form.game,
      dpi,
      sens,
      count_scale: 1.0,
      mousepad: form.mousepad || null,
      agent: form.agent || null,
      playstyle: form.playstyle || null,
      weaknesses: form.weaknesses,
      hfov_deg: 103.0,
      is_active: true,
    };
    if (profile) {
      await updateProfile(profile.id, patch);
    } else {
      await createProfile({
        name: form.name || 'Owner',
        game: form.game,
        dpi,
        sens,
        count_scale: 1.0,
        mousepad: form.mousepad || null,
        agent: form.agent || null,
        playstyle: form.playstyle || null,
        weaknesses: form.weaknesses,
        hfov_deg: 103.0,
        is_active: true,
      });
    }
    await setStep('calibration');
  }, [form, profile, createProfile, updateProfile]);
  const handleFieldChange = useCallback((key: string, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
  }, []);
  const handleWeaknessToggle = useCallback((weakness: string) => {
    setForm(prev => {
      const next = [...prev.weaknesses];
      const idx = next.indexOf(weakness);
      if (idx >= 0) next.splice(idx, 1);
      else next.push(weakness);
      return { ...prev, weaknesses: next };
    });
  }, []);

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleDismiss}
      title="Onboarding"
      size="lg"
      showCloseButton={step !== 'welcome'}
    >
      {step === 'welcome' && (
        <div className="space-y-6">
          <div className="text-center">
            <h1 className="mb-2 text-3xl font-bold text-[var(--color-text)]">{HERO_TITLE}</h1>
            <p className="text-lg text-[var(--color-muted)]">{HERO_SUBTITLE}</p>
          </div>
          <Card>
            <CardContent className="p-6">
              <p className="mb-4 text-sm text-[var(--color-muted)]">
                We&rsquo;ll set up your profile in under a minute. Everything stays local &mdash; no
                accounts, no network, no telemetry.
              </p>
              <div className="flex items-center justify-between gap-4">
                <Button variant="danger" onClick={handleDismiss} data-testid="onboarding-skip">
                  Skip
                </Button>
                <Button onClick={handleViewHowItWorks}>VIEW HOW IT WORKS</Button>
                <Button onClick={handleWelcomeStart}>START MY AIM ANALYSIS</Button>
              </div>
            </CardContent>
          </Card>
          {showHowItWorks && (
            <Card variant="outlined">
              <CardHeader>
                <CardTitle>How it works</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-[var(--color-muted)]">
                  The offline Sensitivity Lab protocol measures your aim across multiple sensitivity
                  candidates using scripted target sequences. Each candidate gets the same targets
                  (same seeds) for a fair comparison. Results are analyzed statistically to
                  recommend your best-performing sensitivity. No data leaves your computer.
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      )}
      {step === 'profile' && (
        <div className="space-y-6">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-[var(--color-text)]">Your Profile</h2>
            <p className="text-sm text-[var(--color-muted)]">
              Inspect and edit your preloaded profile. All fields remain editable later.
            </p>
          </div>
          <Card>
            <CardContent className="space-y-6 p-6">
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Input
                    label="Name"
                    value={form.name}
                    onChange={e => handleFieldChange('name', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Select
                    label="Game"
                    options={[{ value: 'VALORANT', label: 'VALORANT' }]}
                    value={form.game}
                    onChange={e => handleFieldChange('game', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Input
                    label="Mouse DPI"
                    type="number"
                    value={form.dpi}
                    onChange={e => handleFieldChange('dpi', e.target.value)}
                    hint="Your mouse&rsquo;s DPI setting"
                  />
                </div>
                <div className="space-y-2">
                  <Input
                    label="In-game Sensitivity"
                    type="number"
                    step="0.01"
                    value={form.sens}
                    onChange={e => handleFieldChange('sens', e.target.value)}
                    hint="Valorant in-game sensitivity"
                  />
                </div>
                <div className="space-y-2">
                  <div>
                    <label className="label mb-1 block text-sm font-medium text-[var(--color-text)]">
                      Computed eDPI
                    </label>
                    <p className="font-mono text-xl font-bold text-[var(--color-text)]">
                      {computedEdpi.toFixed(0)}
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">
                      eDPI = DPI &times; Sensitivity
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  <div>
                    <label className="label mb-1 block text-sm font-medium text-[var(--color-text)]">
                      Computed cm/360
                    </label>
                    <p className="font-mono text-xl font-bold text-[var(--color-text)]">
                      {computedCm360.toFixed(2)} cm
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">914.4 / (0.07 &times; eDPI)</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <div>
                    <label className="label mb-1 block text-sm font-medium text-[var(--color-text)]">
                      Computed in/360
                    </label>
                    <p className="font-mono text-xl font-bold text-[var(--color-text)]">
                      {computedIn360.toFixed(2)} in
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">cm/360 &divide; 2.54</p>
                  </div>
                </div>
                <div className="space-y-2">
                  <Select
                    label="Mousepad"
                    options={MOUSEPAD_OPTIONS}
                    value={form.mousepad}
                    onChange={e => handleFieldChange('mousepad', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Select
                    label="Main Agent"
                    options={AGENT_OPTIONS}
                    value={form.agent}
                    onChange={e => handleFieldChange('agent', e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Select
                    label="Playstyle"
                    options={PLAYSTYLE_OPTIONS}
                    value={form.playstyle}
                    onChange={e => handleFieldChange('playstyle', e.target.value)}
                  />
                </div>
                <div className="col-span-full space-y-2">
                  <label className="label block text-sm font-medium text-[var(--color-text)]">
                    Weaknesses
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {WEAKNESS_OPTIONS.map(w => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => handleWeaknessToggle(w)}
                        className={`rounded-md border px-3 py-1.5 text-sm ${
                          form.weaknesses.includes(w)
                            ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-white'
                            : 'border-[var(--color-border)] bg-[var(--color-surface-2)] text-[var(--color-text)]'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-[var(--color-muted)]">
                    Click to toggle weaknesses you want to improve.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4">
                <Button variant="ghost" onClick={handleProfileBack}>
                  Back
                </Button>
                <Button variant="danger" onClick={handleDismiss} data-testid="onboarding-skip">
                  Skip
                </Button>
                <Button onClick={handleProfileSave}>Save &amp; Continue</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
      {step === 'calibration' && (
        <div className="space-y-6">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-[var(--color-text)]">
              Calibration (Optional)
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              Verify your DPI and check for mouse acceleration before training.
            </p>
          </div>
          <Card>
            <CardContent className="p-6">
              <p className="mb-4 text-sm text-[var(--color-muted)]">
                The Calibration Wizard walks you through idle noise, swipe distance, and
                acceleration checks. It produces a countScale correction factor attached to your
                profile.
              </p>
              <p className="mb-6 text-sm text-[var(--color-muted)]">
                <strong>Coming in Phase 4.</strong> You can skip this step and run calibration
                anytime from Settings or Diagnostics.
              </p>
              <div className="flex items-center justify-between gap-4">
                <Button variant="ghost" onClick={handleProfileBack}>
                  Back
                </Button>
                <Button variant="danger" onClick={handleDismiss} data-testid="onboarding-skip">
                  Skip
                </Button>
                <Button onClick={handleDismiss}>Finish</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </Modal>
  );
}
