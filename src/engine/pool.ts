export interface PoolItem {
  active: boolean;
}

/**
 * Fixed-capacity object pool with O(1) acquire and release.
 * Eliminates heap churn and GC spikes inside 60fps simulation loops.
 */
export class ObjectPool<T extends PoolItem> {
  readonly items: T[];
  private readonly freeIndices: number[];
  private readonly resetFn: (item: T) => void;
  private activeCountValue = 0;

  constructor(capacity: number, factory: () => T, resetFn: (item: T) => void) {
    this.items = new Array<T>(capacity);
    this.freeIndices = new Array<number>(capacity);
    this.resetFn = resetFn;

    for (let i = 0; i < capacity; i++) {
      const item = factory();
      item.active = false;
      this.items[i] = item;
      this.freeIndices[i] = capacity - 1 - i;
    }
  }

  get capacity(): number {
    return this.items.length;
  }

  get activeCount(): number {
    return this.activeCountValue;
  }

  acquire(): T | null {
    if (this.freeIndices.length === 0) return null;
    const idx = this.freeIndices.pop()!;
    const item = this.items[idx];
    this.resetFn(item);
    item.active = true;
    this.activeCountValue++;
    return item;
  }

  releaseAt(index: number): void {
    const item = this.items[index];
    if (!item || !item.active) return;
    item.active = false;
    this.freeIndices.push(index);
    this.activeCountValue--;
  }

  release(item: T): void {
    const idx = this.items.indexOf(item);
    if (idx !== -1) {
      this.releaseAt(idx);
    }
  }

  resetAll(): void {
    this.freeIndices.length = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      item.active = false;
      this.resetFn(item);
      this.freeIndices.push(i);
    }
    this.activeCountValue = 0;
  }

  forEachActive(cb: (item: T, index: number) => void): void {
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (item.active) cb(item, i);
    }
  }
}
