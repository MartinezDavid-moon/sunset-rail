import { describe, expect, it } from 'vitest';
import {
  addLeaderboardEntry,
  consumeInventoryItem,
  createDefaultSave,
  loadSaveState,
  MAX_LEADERBOARD_ENTRIES,
  persistSaveState,
  purchaseShopItem,
  type StorageLike,
} from './storage.ts';

class MemoryStorage implements StorageLike {
  data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

describe('storage & leaderboard', () => {
  it('falls back safely to default AI rival save on corrupt JSON', () => {
    const mem = new MemoryStorage();
    mem.setItem('sunset-rail:save:v1', '{broken json!!!');
    const loaded = loadSaveState(mem);
    expect(loaded.leaderboard.length).toBeGreaterThan(0);
    expect(loaded.leaderboard[0].isAI).toBe(true);
  });

  it('sorts descending, caps at Top 8, and detects new record', () => {
    let save = createDefaultSave();
    const res = addLeaderboardEntry(save, {
      name: 'ace!!',
      score: 99999,
      coins: 55,
      distance: 1200,
      characterId: 'kyro',
    });
    expect(res.isNewRecord).toBe(true);
    expect(res.rank).toBe(0);
    expect(res.save.leaderboard[0].name).toBe('ACE');

    save = res.save;
    for (let i = 0; i < 12; i++) {
      save = addLeaderboardEntry(save, {
        name: `P${i}`,
        score: 100 + i,
        coins: i,
        distance: i * 10,
        characterId: 'vectra',
      }).save;
    }
    expect(save.leaderboard.length).toBe(MAX_LEADERBOARD_ENTRIES);

    const mem = new MemoryStorage();
    persistSaveState(save, mem);
    const reloaded = loadSaveState(mem);
    expect(reloaded.leaderboard[0].score).toBe(99999);
    expect(reloaded.lastCallsign).toBe('P11');
  });

  it('persists coin bank, purchases shop items, and consumes inventory', () => {
    let save = createDefaultSave();
    expect(save.totalCoins).toBe(100);
    expect(save.inventory.magnet).toBe(1);

    const buyOk = purchaseShopItem(save, 'rocket');
    expect(buyOk.ok).toBe(true);
    expect(buyOk.save.totalCoins).toBe(0);
    expect(buyOk.save.inventory.rocket).toBe(1);

    const buyFail = purchaseShopItem(buyOk.save, 'jetpack');
    expect(buyFail.ok).toBe(false);

    const used = consumeInventoryItem(buyOk.save, 'rocket');
    expect(used.ok).toBe(true);
    expect(used.save.inventory.rocket).toBe(0);

    const mem = new MemoryStorage();
    persistSaveState(used.save, mem);
    const reloaded = loadSaveState(mem);
    expect(reloaded.totalCoins).toBe(0);
    expect(reloaded.inventory.magnet).toBe(1);
    expect(reloaded.inventory.rocket).toBe(0);
  });

  it('migrates legacy saves without inventory to include starter magnet', () => {
    const mem = new MemoryStorage();
    mem.setItem(
      'sunset-rail:save:v1',
      JSON.stringify({
        leaderboard: [],
        selectedCharacterId: 'vectra',
        muted: false,
        lastCallsign: 'OLD',
      })
    );
    const loaded = loadSaveState(mem);
    expect(loaded.totalCoins).toBe(100);
    expect(loaded.inventory.magnet).toBe(1);
  });
});
