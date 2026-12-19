import { useState, useCallback } from 'react';
import { Modal } from '../components/ui/Modal';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { useProfileStore } from '../state/useProfileStore';
import { edpi, cmPer360, inPer360 } from '@valo-sens-lab/core';
import type { Profile, UpdateProfileInput } from '../data/schemas';

interface ProfileEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: Profile;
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

export function ProfileEditorModal({ isOpen, onClose, profile }: ProfileEditorModalProps) {
  const { updateProfile } = useProfileStore();
  const [form, setForm] = useState({
    name: profile.name,
    game: profile.game,
    dpi: String(profile.dpi),
    sens: String(profile.sens),
    count_scale: String(profile.count_scale),
    mousepad: profile.mousepad ?? '',
    agent: profile.agent ?? '',
    playstyle: profile.playstyle ?? '',
    weaknesses: [...(profile.weaknesses ?? [])],
    hfov_deg: String(profile.hfov_deg),
  });

  const dpi = Number(form.dpi);
  const sens = Number(form.sens);
  const computedEdpi = dpi && sens ? edpi(dpi, sens) : 0;
  const computedCm360 = dpi && sens ? cmPer360(dpi, sens) : 0;
  const computedIn360 = dpi && sens ? inPer360(dpi, sens) : 0;

  const handleSave = useCallback(async () => {
    const d = Number(form.dpi);
    const s = Number(form.sens);
    const cs = Number(form.count_scale);
    const h = Number(form.hfov_deg);
    if (!d || !s || !form.name) return;

    const patch: UpdateProfileInput = {
      name: form.name,
      game: form.game,
      dpi: d,
      sens: s,
      count_scale: Number.isFinite(cs) ? cs : 1.0,
      mousepad: form.mousepad || null,
      agent: form.agent || null,
      playstyle: form.playstyle || null,
      weaknesses: form.weaknesses,
      hfov_deg: Number.isFinite(h) ? h : 103.0,
      is_active: true,
    };
    await updateProfile(profile.id, patch);
    onClose();
  }, [form, profile.id, updateProfile, onClose]);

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
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Profile" size="lg">
      <div className="space-y-6">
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
            />
          </div>
          <div className="space-y-2">
            <Input
              label="In-game Sensitivity"
              type="number"
              step="0.01"
              value={form.sens}
              onChange={e => handleFieldChange('sens', e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Input
              label="Count Scale"
              type="number"
              step="0.01"
              value={form.count_scale}
              onChange={e => handleFieldChange('count_scale', e.target.value)}
              hint="Calibration correction factor (1.0 = unadjusted)"
            />
          </div>
          <div className="space-y-2">
            <Input
              label="HFOV (deg)"
              type="number"
              value={form.hfov_deg}
              onChange={e => handleFieldChange('hfov_deg', e.target.value)}
              hint="Horizontal field of view in degrees"
            />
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
          </div>
        </div>

        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          <h3 className="mb-3 text-sm font-semibold text-[var(--color-text)]">Computed Values</h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-muted)]">eDPI</p>
              <p className="font-mono text-lg font-bold text-[var(--color-text)]">
                {computedEdpi.toFixed(0)}
              </p>
              <p className="text-xs text-[var(--color-muted)]">DPI × Sens</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-muted)]">cm/360</p>
              <p className="font-mono text-lg font-bold text-[var(--color-text)]">
                {computedCm360.toFixed(2)} cm
              </p>
              <p className="text-xs text-[var(--color-muted)]">914.4 / (0.07 × eDPI)</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[var(--color-muted)]">in/360</p>
              <p className="font-mono text-lg font-bold text-[var(--color-text)]">
                {computedIn360.toFixed(2)} in
              </p>
              <p className="text-xs text-[var(--color-muted)]">cm/360 ÷ 2.54</p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 pt-4">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleSave}>Save Changes</Button>
        </div>
      </div>
    </Modal>
  );
}
