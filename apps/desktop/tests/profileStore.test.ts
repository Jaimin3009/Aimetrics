import { describe, it, expect, beforeEach } from 'vitest';
import { edpi, cmPer360, inPer360 } from '@valo-sens-lab/core';
import {
  useProfileStore,
  setProfileStoreService,
  resetProfileStoreServiceForTesting,
} from '../src/state/useProfileStore';
import { createLocalStorageDataService, resetDataServiceForTesting } from '../src/data/appData';
import type { CreateProfileInput } from '../src/data/schemas';

function makeService() {
  resetDataServiceForTesting();
  localStorage.clear();
  return createLocalStorageDataService();
}

function makeProfileInput(overrides?: Partial<CreateProfileInput>): CreateProfileInput {
  return {
    name: 'Test User',
    game: 'VALORANT',
    dpi: 800,
    sens: 0.17,
    ...overrides,
  };
}

describe('useProfileStore', () => {
  beforeEach(() => {
    resetProfileStoreServiceForTesting();
    useProfileStore.setState(useProfileStore.getInitialState());
    localStorage.clear();
  });

  it('has correct initial state', () => {
    const state = useProfileStore.getState();
    expect(state.profiles).toEqual([]);
    expect(state.activeProfile).toBeNull();
    expect(state.onboardingCompleted).toBe(false);
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('loads profiles from data service', async () => {
    const service = makeService();
    await service.ensureOwnerProfileSeeded();
    setProfileStoreService(service);
    await useProfileStore.getState().load();

    const state = useProfileStore.getState();
    expect(state.profiles.length).toBe(1);
    expect(state.profiles[0].name).toBe('Owner');
    expect(state.activeProfile?.name).toBe('Owner');
    expect(state.isLoading).toBe(false);
  });

  it('sets active profile', async () => {
    const service = makeService();
    await service.ensureOwnerProfileSeeded();
    await service.createProfile(makeProfileInput({ name: 'Alice', is_active: false }));
    setProfileStoreService(service);
    await useProfileStore.getState().load();

    await useProfileStore.getState().setActiveProfile(2);
    const state = useProfileStore.getState();
    expect(state.activeProfile?.id).toBe(2);
    expect(state.activeProfile?.name).toBe('Alice');
    const alice = state.profiles.find(p => p.id === 2);
    expect(alice?.is_active).toBe(true);
    const owner = state.profiles.find(p => p.id === 1);
    expect(owner?.is_active).toBe(false);
  });

  it('creates a profile', async () => {
    const service = makeService();
    await service.ensureOwnerProfileSeeded();
    setProfileStoreService(service);
    await useProfileStore.getState().load();

    await useProfileStore.getState().createProfile(makeProfileInput({ name: 'Bob' }));
    const state = useProfileStore.getState();
    expect(state.profiles.length).toBe(2);
    expect(state.profiles.some(p => p.name === 'Bob')).toBe(true);
  });

  it('updates a profile', async () => {
    const service = makeService();
    await service.ensureOwnerProfileSeeded();
    setProfileStoreService(service);
    await useProfileStore.getState().load();

    await useProfileStore.getState().updateProfile(1, { name: 'Updated Owner' });
    const state = useProfileStore.getState();
    expect(state.profiles[0].name).toBe('Updated Owner');
    expect(state.activeProfile?.name).toBe('Updated Owner');
  });

  it('deletes a profile', async () => {
    const service = makeService();
    await service.ensureOwnerProfileSeeded();
    await service.createProfile(makeProfileInput({ name: 'Alice' }));
    setProfileStoreService(service);
    await useProfileStore.getState().load();

    await useProfileStore.getState().deleteProfile(2);
    const state = useProfileStore.getState();
    expect(state.profiles.length).toBe(1);
    expect(state.profiles[0].id).toBe(1);
  });

  it('sets onboarding completed', async () => {
    const service = makeService();
    setProfileStoreService(service);

    await useProfileStore.getState().setOnboardingCompleted(true);
    expect(useProfileStore.getState().onboardingCompleted).toBe(true);
    expect(await service.isOnboardingCompleted()).toBe(true);
  });

  it('computes eDPI and cm/360 from profile', () => {
    const profile: Profile = {
      id: 1,
      name: 'Owner',
      game: 'VALORANT',
      dpi: 800,
      sens: 0.17,
      count_scale: 1.0,
      mousepad: 'Extra Large',
      aim_style: null,
      agent: 'Phoenix',
      playstyle: 'Aggressive, entry-fragging',
      weaknesses: ['Shaky crosshair'],
      hfov_deg: 103.0,
      is_active: true,
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    };
    expect(edpi(profile.dpi, profile.sens)).toBe(136);
    expect(cmPer360(profile.dpi, profile.sens)).toBeCloseTo(96.05, 1);
    expect(inPer360(profile.dpi, profile.sens)).toBeCloseTo(37.81, 1);
  });
});
