export interface GameProfile {
  id: string;
  name: string;
  yawDegPerCount: number;
  defaultHfovDeg: number;
  minSens: number;
  maxSens: number;
}

export const VALORANT_PROFILE: GameProfile = {
  id: 'valorant',
  name: 'Valorant',
  yawDegPerCount: 0.07,
  defaultHfovDeg: 103,
  minSens: 0.01,
  maxSens: 10,
};
