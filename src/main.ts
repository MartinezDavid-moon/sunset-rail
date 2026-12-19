import './style.css';
import { SynthAudio } from './audio/synth.ts';
import {
  addLeaderboardEntry,
  consumeInventoryItem,
  loadSaveState,
  persistSaveState,
  purchaseShopItem,
  qualifiesForLeaderboard,
  sanitizeCallsign,
  type ShopItemId,
} from './data/storage.ts';
import { GameSimulation } from './engine/game.ts';
import { FixedLoop } from './engine/loop.ts';
import { getCharacterById } from './data/characters.ts';
import { ThreeGameRenderer } from './render/three/renderer.ts';
import { GameOverlay } from './ui/overlay.ts';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;

let save = loadSaveState();
let lastRunEntryId: string | null = null;

const audio = new SynthAudio(save.muted);
const renderer = new ThreeGameRenderer(canvas, save.selectedCharacterId, getCharacterById);

const overlay = new GameOverlay(uiRoot, {
  onStart: () => startGame(),
  onRestart: () => startGame(),
  onResume: () => sim.togglePause(),
  onPause: () => sim.togglePause(),
  onQuit: () => {
    sim.quitToTitle();
    overlay.updateHud(sim.getHudSnapshot());
  },
  onToggleMute: () => {
    audio.unlock();
    const muted = audio.toggleMute();
    save = { ...save, muted };
    persistSaveState(save);
    overlay.setMuted(muted);
  },
  onSelectCharacter: (id) => {
    audio.unlock();
    sim.setCharacter(id);
    save = { ...save, selectedCharacterId: id };
    persistSaveState(save);
    audio.playLaneSwitch();
  },
  onSaveCallsign: (rawName) => {
    if (!lastRunEntryId) return;
    const safeName = sanitizeCallsign(rawName);
    save = {
      ...save,
      lastCallsign: safeName,
      leaderboard: save.leaderboard.map((e) =>
        e.id === lastRunEntryId ? { ...e, name: safeName } : e
      ),
    };
    persistSaveState(save);
    overlay.renderLeaderboard(save.leaderboard, lastRunEntryId);
  },
  onBuyItem: (id) => {
    audio.unlock();
    const res = purchaseShopItem(save, id);
    if (!res.ok) return;
    save = res.save;
    persistSaveState(save);
    overlay.renderEconomy(save.totalCoins, save.inventory);
    audio.playCoin(8);
  },
  onUseItem: (id) => useOwnedItem(id),
});

function useOwnedItem(id: ShopItemId): void {
  if (sim.mode !== 'playing') return;
  const res = consumeInventoryItem(save, id);
  if (!res.ok) return;
  if (sim.useItem(id)) {
    save = res.save;
    persistSaveState(save);
    overlay.renderEconomy(save.totalCoins, save.inventory);
  }
}

const sim = new GameSimulation(save.selectedCharacterId, save.leaderboard[0]?.score ?? 0, {
  onJump: () => audio.playJump(),
  onSlide: () => audio.playSlide(),
  onLaneSwitch: () => audio.playLaneSwitch(),
  onCoin: (combo) => audio.playCoin(combo),
  onMagnet: () => audio.playMagnet(),
  onCrash: () => audio.playCrash(),
  onModeChange: (mode) => {
    if (mode === 'gameover') {
      const snap = sim.getHudSnapshot();
      // Permanently bank every coin collected during this run!
      save = {
        ...save,
        totalCoins: save.totalCoins + snap.coins,
      };
      const qualified = qualifiesForLeaderboard(snap.score, save.leaderboard);
      let isNewRecord = false;
      if (qualified) {
        const res = addLeaderboardEntry(save, {
          name: save.lastCallsign,
          score: snap.score,
          coins: snap.coins,
          distance: snap.distance,
          characterId: snap.characterId,
        });
        save = res.save;
        lastRunEntryId = res.entryId;
        isNewRecord = res.isNewRecord;
        sim.setBestScore(save.leaderboard[0]?.score ?? 0);
      } else {
        lastRunEntryId = null;
      }
      persistSaveState(save);
      overlay.renderEconomy(save.totalCoins, save.inventory);
      overlay.showGameOver(snap, save.leaderboard, {
        isNewRecord,
        qualified,
        entryId: lastRunEntryId,
        defaultCallsign: save.lastCallsign,
        totalCoins: save.totalCoins,
      });
    }
    overlay.updateHud(sim.getHudSnapshot());
  },
});

function startGame(): void {
  if (document.activeElement instanceof HTMLElement) {
    document.activeElement.blur();
  }
  audio.unlock();
  audio.startBgm();
  lastRunEntryId = null;
  sim.startRun();
  overlay.updateHud(sim.getHudSnapshot());
}

// Initial UI sync.
overlay.setSelectedCharacter(save.selectedCharacterId);
overlay.setMuted(save.muted);
overlay.renderLeaderboard(save.leaderboard);
overlay.renderEconomy(save.totalCoins, save.inventory);
overlay.updateHud(sim.getHudSnapshot());

// Responsive resize.
window.addEventListener('resize', () => renderer.resize());

// Auto-pause on hidden browser tab.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && sim.mode === 'playing') {
    sim.togglePause();
    overlay.updateHud(sim.getHudSnapshot());
  }
  loop.resetClock();
});

// Keyboard controls.
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
    return;
  }

  audio.unlock();
  const key = e.key.toLowerCase();

  if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' ', 'backspace'].includes(key)) {
    e.preventDefault();
  }

  if (key === 'm') {
    const muted = audio.toggleMute();
    save = { ...save, muted };
    persistSaveState(save);
    overlay.setMuted(muted);
    return;
  }

  if (key === 'p' || key === 'escape' || key === 'backspace') {
    if (sim.mode === 'playing' || sim.mode === 'paused') {
      sim.togglePause();
      overlay.updateHud(sim.getHudSnapshot());
    }
    return;
  }

  if (sim.mode === 'title') {
    if (key === ' ' || key === 'enter') {
      startGame();
    }
    return;
  }

  if (sim.mode === 'gameover') {
    if (key === 'r' || key === ' ' || key === 'enter') {
      startGame();
    }
    return;
  }

  if (sim.mode !== 'playing') return;

  if (key === 'a' || key === 'arrowleft') {
    sim.handleAction('left');
  } else if (key === 'd' || key === 'arrowright') {
    sim.handleAction('right');
  } else if (key === 'w' || key === 'arrowup' || key === ' ') {
    sim.handleAction('jump');
  } else if (key === 's' || key === 'arrowdown') {
    sim.handleAction('slide');
  } else if (key === '1') {
    useOwnedItem('magnet');
  } else if (key === '2') {
    useOwnedItem('multiplier');
  } else if (key === '3') {
    useOwnedItem('boots');
  } else if (key === 'q') {
    useOwnedItem('rocket');
  } else if (key === 'e') {
    useOwnedItem('jetpack');
  }
});

// Touch swipe controls (with generous dead-zone for reliable mobile play).
let touchStartX = 0;
let touchStartY = 0;
let touchActive = false;
const SWIPE_THRESHOLD = 28;

canvas.addEventListener(
  'touchstart',
  (e) => {
    audio.unlock();
    if (e.touches.length === 0) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
    touchActive = true;
  },
  { passive: true }
);

canvas.addEventListener(
  'touchmove',
  (e) => {
    if (!touchActive || e.touches.length === 0) return;
    if (sim.mode !== 'playing') return;

    const dx = e.touches[0].clientX - touchStartX;
    const dy = e.touches[0].clientY - touchStartY;
    if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) return;

    if (Math.abs(dx) > Math.abs(dy)) {
      sim.handleAction(dx > 0 ? 'right' : 'left');
    } else {
      sim.handleAction(dy < 0 ? 'jump' : 'slide');
    }
    // Reset origin so continuous swipes feel snappy.
    touchActive = false;
  },
  { passive: true }
);

canvas.addEventListener(
  'touchend',
  () => {
    touchActive = false;
  },
  { passive: true }
);

// Start fixed-timestep loop.
const loop = new FixedLoop({
  step: (dt) => {
    sim.step(dt);
  },
  render: () => {
    renderer.render(sim, audio.getBeatPulse());
    overlay.updateHud(sim.getHudSnapshot());
  },
});

loop.start();
