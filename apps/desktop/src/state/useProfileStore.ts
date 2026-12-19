import { create } from 'zustand';
import type { DataService } from '../data/appData';
import type { Profile, CreateProfileInput, UpdateProfileInput } from '../data/schemas';

let _service: DataService | null = null;

export function setProfileStoreService(service: DataService): void {
  _service = service;
}

export function resetProfileStoreServiceForTesting(): void {
  _service = null;
}

export interface ProfileStore {
  profiles: Profile[];
  activeProfile: Profile | null;
  onboardingCompleted: boolean;
  isLoading: boolean;
  error: string | null;

  setDataService: (service: DataService) => void;
  load: () => Promise<void>;
  setActiveProfile: (id: number) => Promise<void>;
  createProfile: (input: CreateProfileInput) => Promise<void>;
  updateProfile: (id: number, patch: UpdateProfileInput) => Promise<void>;
  deleteProfile: (id: number) => Promise<void>;
  setOnboardingCompleted: (completed: boolean) => Promise<void>;
}

export const useProfileStore = create<ProfileStore>((set, get) => ({
  profiles: [],
  activeProfile: null,
  onboardingCompleted: false,
  isLoading: false,
  error: null,

  setDataService: service => {
    setProfileStoreService(service);
    set({ error: null });
    void get().load();
  },

  load: async () => {
    if (!_service) {
      set({ error: 'No data service configured' });
      return;
    }
    set({ isLoading: true, error: null });
    try {
      const [profiles, activeProfile, onboardingCompleted] = await Promise.all([
        _service.listProfiles(),
        _service.getActiveProfile(),
        _service.isOnboardingCompleted(),
      ]);
      set({
        profiles,
        activeProfile,
        onboardingCompleted,
        isLoading: false,
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to load profiles',
        isLoading: false,
      });
    }
  },

  setActiveProfile: async id => {
    if (!_service) throw new Error('No data service configured');
    set({ isLoading: true, error: null });
    try {
      const profile = await _service.setActiveProfile(id);
      set(state => ({
        activeProfile: profile,
        profiles: state.profiles.map(p => (p.id === id ? profile : { ...p, is_active: false })),
        isLoading: false,
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to set active profile',
        isLoading: false,
      });
      throw error;
    }
  },

  createProfile: async input => {
    if (!_service) throw new Error('No data service configured');
    set({ isLoading: true, error: null });
    try {
      const profile = await _service.createProfile(input);
      set(state => ({
        profiles: profile.is_active
          ? state.profiles.map(p => ({ ...p, is_active: false })).concat(profile)
          : [...state.profiles, profile],
        activeProfile: profile.is_active ? profile : state.activeProfile,
        isLoading: false,
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to create profile',
        isLoading: false,
      });
      throw error;
    }
  },

  updateProfile: async (id, patch) => {
    if (!_service) throw new Error('No data service configured');
    set({ isLoading: true, error: null });
    try {
      const profile = await _service.updateProfile(id, patch);
      set(state => ({
        profiles: state.profiles.map(p => (p.id === id ? profile : p)),
        activeProfile: state.activeProfile?.id === id ? profile : state.activeProfile,
        isLoading: false,
      }));
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to update profile',
        isLoading: false,
      });
      throw error;
    }
  },

  deleteProfile: async id => {
    if (!_service) throw new Error('No data service configured');
    set({ isLoading: true, error: null });
    try {
      await _service.deleteProfile(id);
      set(state => {
        const next = state.profiles.filter(p => p.id !== id);
        let active = state.activeProfile;
        if (active?.id === id) {
          active = next.length > 0 ? next[0]! : null;
          const activated = next.map(p => ({
            ...p,
            is_active: p.id === active!.id,
          }));
          return {
            profiles: activated,
            activeProfile: active,
            isLoading: false,
          };
        }
        return {
          profiles: next,
          activeProfile: active,
          isLoading: false,
        };
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to delete profile',
        isLoading: false,
      });
      throw error;
    }
  },

  setOnboardingCompleted: async completed => {
    if (!_service) throw new Error('No data service configured');
    try {
      await _service.setOnboardingCompleted(completed);
      set({ onboardingCompleted: completed });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to save onboarding state',
      });
      throw error;
    }
  },
}));
