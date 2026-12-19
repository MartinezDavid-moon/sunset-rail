import { describe, expect, it } from 'vitest';
import { ObjectPool } from './pool.ts';

interface Dummy {
  active: boolean;
  value: number;
}

describe('ObjectPool', () => {
  it('acquires, recycles, and resets without exceeding capacity', () => {
    const pool = new ObjectPool<Dummy>(
      3,
      () => ({ active: false, value: 0 }),
      (item) => {
        item.value = 0;
      }
    );

    const a = pool.acquire();
    const b = pool.acquire();
    const c = pool.acquire();
    const overflow = pool.acquire();

    expect(a).not.toBeNull();
    expect(b).not.toBeNull();
    expect(c).not.toBeNull();
    expect(overflow).toBeNull();
    expect(pool.activeCount).toBe(3);

    a!.value = 99;
    pool.release(a!);
    expect(pool.activeCount).toBe(2);

    const reused = pool.acquire();
    expect(reused).not.toBeNull();
    expect(reused!.value).toBe(0);
    expect(pool.activeCount).toBe(3);

    pool.resetAll();
    expect(pool.activeCount).toBe(0);
  });
});
