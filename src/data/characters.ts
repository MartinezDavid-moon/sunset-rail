export type TrailStyle = 'ribbon' | 'spark' | 'crystal' | 'arc' | 'stardust';
export type HelmetStyle = 'visor' | 'goggles' | 'blade' | 'cat_antenna' | 'mecha';

export interface CharacterDef {
  id: string;
  name: string;
  title: string;
  primary: string;
  secondary: string;
  glow: string;
  visor: string;
  suitDark: string;
  helmet: HelmetStyle;
  trail: TrailStyle;
}

export const CHARACTERS: readonly CharacterDef[] = [
  {
    id: 'vectra',
    name: 'VECTRA',
    title: '脉冲游侠',
    primary: '#ff2d95',
    secondary: '#00f0ff',
    glow: 'rgba(0, 240, 255, 0.72)',
    visor: '#00f0ff',
    suitDark: '#1b1138',
    helmet: 'visor',
    trail: 'ribbon',
  },
  {
    id: 'solar',
    name: 'SOLAR',
    title: '落日滑手',
    primary: '#ff9e2c',
    secondary: '#ff3cac',
    glow: 'rgba(255, 158, 44, 0.72)',
    visor: '#ffd166',
    suitDark: '#2c1426',
    helmet: 'goggles',
    trail: 'spark',
  },
  {
    id: 'kyro',
    name: 'KYRO',
    title: '冰晶刺客',
    primary: '#38e8ff',
    secondary: '#eefcff',
    glow: 'rgba(56, 232, 255, 0.75)',
    visor: '#ffffff',
    suitDark: '#10243d',
    helmet: 'blade',
    trail: 'crystal',
  },
  {
    id: 'volt',
    name: 'VOLT',
    title: '电弧骇客',
    primary: '#a6ff00',
    secondary: '#7b2cbf',
    glow: 'rgba(166, 255, 0, 0.72)',
    visor: '#c8ff4d',
    suitDark: '#1b1033',
    helmet: 'cat_antenna',
    trail: 'arc',
  },
  {
    id: 'nova',
    name: 'NOVA',
    title: '星云机甲',
    primary: '#ff5c5c',
    secondary: '#b565ff',
    glow: 'rgba(181, 101, 255, 0.72)',
    visor: '#ff9e2c',
    suitDark: '#241236',
    helmet: 'mecha',
    trail: 'stardust',
  },
] as const;

export const DEFAULT_CHARACTER_ID = CHARACTERS[0].id;

export function getCharacterById(id: string): CharacterDef {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];
}
