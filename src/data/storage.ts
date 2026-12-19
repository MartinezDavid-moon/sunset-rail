import { DEFAULT_CHARACTER_ID, getCharacterById } from './characters.ts';

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  coins: number;
  distance: number;
  characterId: string;
  isAI?: boolean;
  date: string;
}

export type ShopItemId = 'magnet' | 'multiplier' | 'boots' | 'rocket' | 'jetpack';

export type Inventory = Record<ShopItemId, number>;

export interface ShopItemDef {
  id: ShopItemId;
  name: string;
  desc: string;
  price: number;
  hotkey: string;
  color: string;
}

export const SHOP_ITEMS: readonly ShopItemDef[] = [
  { id: 'magnet', name: 'MAGNET', desc: '8s 全三车道吸币', price: 40, hotkey: '1', color: '#00f0ff' },
  { id: 'multiplier', name: '2X STAR', desc: '10s 双倍得分', price: 60, hotkey: '2', color: '#ffd166' },
  { id: 'boots', name: 'BOOTS', desc: '10s 超高弹跳', price: 50, hotkey: '3', color: '#a6ff00' },
  { id: 'rocket', name: 'ROCKET', desc: '冲天三行金币+末端道具', price: 100, hotkey: 'Q', color: '#ff7a18' },
  { id: 'jetpack', name: 'JETPACK', desc: '8s 高空持续飞行吃币', price: 130, hotkey: 'E', color: '#ff2d95' },
] as const;

export interface SaveState {
  leaderboard: LeaderboardEntry[];
  selectedCharacterId: string;
  muted: boolean;
  lastCallsign: string;
  totalCoins: number;
  inventory: Inventory;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const STORAGE_KEY = 'sunset-rail:save:v1';
export const MAX_LEADERBOARD_ENTRIES = 8;
export const MAX_CALLSIGN_LENGTH = 8;

export const DEFAULT_AI_RIVALS: readonly LeaderboardEntry[] = [
  {
    id: 'ai-1',
    name: 'KAI-09',
    score: 12800,
    coins: 142,
    distance: 920,
    characterId: 'nova',
    isAI: true,
    date: 'SEED',
  },
  {
    id: 'ai-2',
    name: 'SYLV-X',
    score: 8400,
    coins: 96,
    distance: 640,
    characterId: 'kyro',
    isAI: true,
    date: 'SEED',
  },
  {
    id: 'ai-3',
    name: 'NEON-7',
    score: 4600,
    coins: 58,
    distance: 380,
    characterId: 'solar',
    isAI: true,
    date: 'SEED',
  },
  {
    id: 'ai-4',
    name: 'PULSE',
    score: 1850,
    coins: 28,
    distance: 190,
    characterId: 'volt',
    isAI: true,
    date: 'SEED',
  },
] as const;

export function createDefaultInventory(): Inventory {
  return {
    magnet: 1,
    multiplier: 0,
    boots: 0,
    rocket: 0,
    jetpack: 0,
  };
}

export function createDefaultSave(): SaveState {
  return {
    leaderboard: DEFAULT_AI_RIVALS.map((entry) => ({ ...entry })),
    selectedCharacterId: DEFAULT_CHARACTER_ID,
    muted: false,
    lastCallsign: 'RUNNER',
    totalCoins: 100, // Small starter coin stash so players can try the shop immediately!
    inventory: createDefaultInventory(),
  };
}

export function purchaseShopItem(
  save: SaveState,
  itemId: ShopItemId
): { ok: boolean; save: SaveState } {
  const def = SHOP_ITEMS.find((item) => item.id === itemId);
  if (!def || save.totalCoins < def.price) {
    return { ok: false, save };
  }
  return {
    ok: true,
    save: {
      ...save,
      totalCoins: save.totalCoins - def.price,
      inventory: {
        ...save.inventory,
        [itemId]: (save.inventory[itemId] ?? 0) + 1,
      },
    },
  };
}

export function consumeInventoryItem(
  save: SaveState,
  itemId: ShopItemId
): { ok: boolean; save: SaveState } {
  const count = save.inventory[itemId] ?? 0;
  if (count <= 0) return { ok: false, save };
  return {
    ok: true,
    save: {
      ...save,
      inventory: {
        ...save.inventory,
        [itemId]: count - 1,
      },
    },
  };
}

export function sanitizeCallsign(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\u4E00-\u9FA5_-]/g, '')
    .slice(0, MAX_CALLSIGN_LENGTH);
  return cleaned.length > 0 ? cleaned : 'RUNNER';
}

function isValidEntry(value: unknown): value is LeaderboardEntry {
  if (typeof value !== 'object' || value === null) return false;
  const e = value as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.name === 'string' &&
    typeof e.score === 'number' &&
    Number.isFinite(e.score) &&
    typeof e.coins === 'number' &&
    Number.isFinite(e.coins) &&
    typeof e.distance === 'number' &&
    Number.isFinite(e.distance) &&
    typeof e.characterId === 'string' &&
    typeof e.date === 'string'
  );
}

export function sortAndCapLeaderboard(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  return [...entries]
    .sort((a, b) => b.score - a.score || b.coins - a.coins)
    .slice(0, MAX_LEADERBOARD_ENTRIES);
}

export function qualifiesForLeaderboard(score: number, entries: readonly LeaderboardEntry[]): boolean {
  if (score <= 0) return false;
  if (entries.length < MAX_LEADERBOARD_ENTRIES) return true;
  const minScore = entries[entries.length - 1]?.score ?? 0;
  return score > minScore;
}

export function addLeaderboardEntry(
  save: SaveState,
  entry: Omit<LeaderboardEntry, 'id' | 'date'>,
  nowDate = new Date().toISOString().slice(0, 10)
): { save: SaveState; entryId: string; isNewRecord: boolean; rank: number } {
  const prevBest = save.leaderboard[0]?.score ?? 0;
  const safeName = sanitizeCallsign(entry.name);
  const entryId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const newEntry: LeaderboardEntry = {
    id: entryId,
    name: safeName,
    score: Math.max(0, Math.floor(entry.score)),
    coins: Math.max(0, Math.floor(entry.coins)),
    distance: Math.max(0, Math.floor(entry.distance)),
    characterId: getCharacterById(entry.characterId).id,
    isAI: false,
    date: nowDate,
  };
  const leaderboard = sortAndCapLeaderboard([...save.leaderboard, newEntry]);
  const rank = leaderboard.findIndex((e) => e.id === entryId);
  return {
    save: {
      ...save,
      leaderboard,
      lastCallsign: safeName,
    },
    entryId,
    isNewRecord: newEntry.score > prevBest,
    rank,
  };
}

export function getBrowserStorage(): StorageLike | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSaveState(storage: StorageLike | null = getBrowserStorage()): SaveState {
  if (!storage) return createDefaultSave();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const rawBoard = Array.isArray(parsed.leaderboard) ? parsed.leaderboard.filter(isValidEntry) : [];
    const leaderboard = sortAndCapLeaderboard(
      rawBoard.length > 0 ? rawBoard : DEFAULT_AI_RIVALS.map((e) => ({ ...e }))
    );
    const selectedCharacterId =
      typeof parsed.selectedCharacterId === 'string'
        ? getCharacterById(parsed.selectedCharacterId).id
        : DEFAULT_CHARACTER_ID;
    const muted = typeof parsed.muted === 'boolean' ? parsed.muted : false;
    const lastCallsign =
      typeof parsed.lastCallsign === 'string' ? sanitizeCallsign(parsed.lastCallsign) : 'RUNNER';
    const totalCoins =
      typeof parsed.totalCoins === 'number' && Number.isFinite(parsed.totalCoins) && parsed.totalCoins >= 0
        ? Math.floor(parsed.totalCoins)
        : 100;
    const hasInventory = typeof parsed.inventory === 'object' && parsed.inventory !== null;
    const rawInv = hasInventory ? (parsed.inventory as Record<string, unknown>) : null;
    const safeCount = (key: ShopItemId) => {
      const v = rawInv?.[key];
      return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0;
    };
    const inventory: Inventory = hasInventory
      ? {
          magnet: safeCount('magnet'),
          multiplier: safeCount('multiplier'),
          boots: safeCount('boots'),
          rocket: safeCount('rocket'),
          jetpack: safeCount('jetpack'),
        }
      : createDefaultInventory();

    return { leaderboard, selectedCharacterId, muted, lastCallsign, totalCoins, inventory };
  } catch {
    return createDefaultSave();
  }
}

export function persistSaveState(save: SaveState, storage: StorageLike | null = getBrowserStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore quota/privacy storage errors.
  }
}
