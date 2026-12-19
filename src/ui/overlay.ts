import { CHARACTERS, getCharacterById } from '../data/characters.ts';
import {
  MAX_CALLSIGN_LENGTH,
  SHOP_ITEMS,
  type Inventory,
  type LeaderboardEntry,
  type ShopItemId,
} from '../data/storage.ts';
import type { GameMode, HudSnapshot } from '../engine/game.ts';

export interface OverlayCallbacks {
  onStart: () => void;
  onRestart: () => void;
  onResume: () => void;
  onPause: () => void;
  onQuit: () => void;
  onToggleMute: () => void;
  onSelectCharacter: (id: string) => void;
  onSaveCallsign: (name: string) => void;
  onBuyItem: (id: ShopItemId) => void;
  onUseItem: (id: ShopItemId) => void;
}

const SVG_COIN = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#ffd166" stroke="#ff9e2c" stroke-width="2"/><polygon points="12,6 16,12 12,18 8,12" fill="#fff8d6"/></svg>`;
const SVG_MAGNET = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 5v7a6 6 0 0 0 12 0V5" stroke="#ff2d95" stroke-width="3.2" stroke-linecap="square"/><rect x="4" y="4" width="4" height="4" fill="#00f0ff"/><rect x="16" y="4" width="4" height="4" fill="#00f0ff"/></svg>`;
const SVG_STAR = `<svg width="14" height="14" viewBox="0 0 24 24" fill="#ffd166" aria-hidden="true"><polygon points="12,2 15,9 22,9.5 16.8,14 18.4,21 12,17.2 5.6,21 7.2,14 2,9.5 9,9"/></svg>`;
const SVG_BOOTS = `<svg width="14" height="14" viewBox="0 0 24 24" fill="#a6ff00" aria-hidden="true"><path d="M7 4h5v9l5 3v3H5v-4l2-2V4z"/></svg>`;
const SVG_ROCKET = `<svg width="14" height="14" viewBox="0 0 24 24" fill="#ff7a18" aria-hidden="true"><path d="M12 2l5 8v6l-5 4-5-4v-6l5-8z"/></svg>`;
const SVG_JETPACK = `<svg width="14" height="14" viewBox="0 0 24 24" fill="#ff2d95" aria-hidden="true"><rect x="4" y="4" width="6" height="13" rx="2"/><rect x="14" y="4" width="6" height="13" rx="2"/><rect x="9" y="8" width="6" height="5"/></svg>`;
const SVG_PAUSE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/></svg>`;
const SVG_SOUND_ON = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>`;
const SVG_SOUND_OFF = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
const SVG_TROPHY = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M6 9H4a2 2 0 0 1-2-2V5h4"/><path d="M18 9h2a2 2 0 0 0 2-2V5h-4"/><path d="M6 5h12v5a6 6 0 0 1-12 0V5z"/><line x1="12" y1="16" x2="12" y2="20"/><line x1="8" y1="20" x2="16" y2="20"/></svg>`;
const SVG_CLOSE = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

export class GameOverlay {
  private readonly root: HTMLElement;
  private readonly callbacks: OverlayCallbacks;

  private readonly hudLayer: HTMLElement;
  private readonly scoreValEl: HTMLElement;
  private readonly multEl: HTMLElement;
  private readonly bestValEl: HTMLElement;
  private readonly coinsValEl: HTMLElement;
  private readonly magnetWrapEl: HTMLElement;
  private readonly magnetFillEl: HTMLElement;
  private readonly starWrapEl: HTMLElement;
  private readonly starFillEl: HTMLElement;
  private readonly bootsWrapEl: HTMLElement;
  private readonly bootsFillEl: HTMLElement;
  private readonly rocketWrapEl: HTMLElement;
  private readonly rocketFillEl: HTMLElement;
  private readonly jetpackWrapEl: HTMLElement;
  private readonly jetpackFillEl: HTMLElement;
  private readonly muteHudBtn: HTMLButtonElement;

  private readonly titleScreen: HTMLElement;
  private readonly muteTitleBtn: HTMLButtonElement;
  private readonly charCards = new Map<string, HTMLButtonElement>();

  private readonly pauseModal: HTMLElement;
  private readonly pauseStatsEl: HTMLElement;
  private readonly pauseMuteBtn: HTMLButtonElement;

  private readonly gameoverModal: HTMLElement;
  private readonly gameoverTitleEl: HTMLElement;
  private readonly goScoreEl: HTMLElement;
  private readonly goCoinsEl: HTMLElement;
  private readonly goDistEl: HTMLElement;
  private readonly callsignRowEl: HTMLElement;
  private readonly callsignInputEl: HTMLInputElement;
  private readonly goBoardListEl: HTMLElement;

  private readonly rankModal: HTMLElement;
  private readonly rankListEl: HTMLElement;

  private readonly shopModal: HTMLElement;
  private readonly shopCoinsEl: HTMLElement;
  private readonly shopListEl: HTMLElement;
  private readonly titleShopBtnEl: HTMLElement;
  private readonly hotbarEl: HTMLElement;
  private readonly goBankLineEl: HTMLElement;

  private lastHudScore = -1;
  private lastHudCoins = -1;
  private lastHudMult = -1;
  private lastHudBest = -1;
  private lastPowerupKey = '';
  private lastMode: GameMode | null = null;
  private currentSelectedCharId = CHARACTERS[0].id;
  private lastEntryId: string | null = null;

  constructor(root: HTMLElement, callbacks: OverlayCallbacks) {
    this.root = root;
    this.callbacks = callbacks;

    this.root.innerHTML = `
      <!-- ACTIVE HUD -->
      <div class="hud-layer hidden" data-role="hud">
        <div class="hud-top">
          <div class="hud-stats">
            <div class="hud-score-card">
              <div class="hud-label">
                <span>SCORE</span>
                <span class="hud-mult" data-role="mult">×1.0</span>
              </div>
              <div class="hud-score-value" data-role="score">0</div>
              <div class="hud-best-line">BEST <span data-role="best">0</span></div>
            </div>
            <div class="hud-coin-pill">
              ${SVG_COIN}
              <span data-role="coins">0</span>
            </div>
          </div>
          <div class="hud-actions">
            <button type="button" class="icon-btn" data-role="mute-hud" aria-label="Toggle audio" title="Mute (M)">${SVG_SOUND_ON}</button>
            <button type="button" class="icon-btn" data-role="pause-btn" aria-label="Pause game" title="Pause (Backspace / P / Esc)">${SVG_PAUSE}</button>
          </div>
        </div>
        <div class="hud-bottom-dock">
          <div class="hud-powerup-tray" data-role="powerup-tray">
            <div class="hud-magnet-wrap hidden" data-role="magnet-wrap">
              <div class="hud-magnet-label">${SVG_MAGNET}<span>MAGNET</span></div>
              <div class="hud-magnet-track"><div class="hud-magnet-fill" data-role="magnet-fill"></div></div>
            </div>
            <div class="hud-magnet-wrap is-gold hidden" data-role="star-wrap">
              <div class="hud-magnet-label">${SVG_STAR}<span>2X SCORE</span></div>
              <div class="hud-magnet-track"><div class="hud-magnet-fill" data-role="star-fill"></div></div>
            </div>
            <div class="hud-magnet-wrap is-green hidden" data-role="boots-wrap">
              <div class="hud-magnet-label">${SVG_BOOTS}<span>BOOTS</span></div>
              <div class="hud-magnet-track"><div class="hud-magnet-fill" data-role="boots-fill"></div></div>
            </div>
            <div class="hud-magnet-wrap is-amber hidden" data-role="rocket-wrap">
              <div class="hud-magnet-label">${SVG_ROCKET}<span>ROCKET</span></div>
              <div class="hud-magnet-track"><div class="hud-magnet-fill" data-role="rocket-fill"></div></div>
            </div>
            <div class="hud-magnet-wrap is-magenta hidden" data-role="jetpack-wrap">
              <div class="hud-magnet-label">${SVG_JETPACK}<span>JETPACK</span></div>
              <div class="hud-magnet-track"><div class="hud-magnet-fill" data-role="jetpack-fill"></div></div>
            </div>
          </div>
          <div class="hud-hotbar" data-role="hotbar"></div>
        </div>
      </div>

      <!-- TITLE SCREEN -->
      <div class="title-screen" data-role="title">
        <div class="title-topbar">
          <div class="brand-chip">STREET RUN // 3D</div>
          <div class="title-top-btns">
            <button type="button" class="pill-btn is-gold" data-role="open-shop" aria-label="Shop">${SVG_COIN}<span data-role="shop-btn-coins">SHOP</span></button>
            <button type="button" class="pill-btn" data-role="open-rank" aria-label="Leaderboard">${SVG_TROPHY}<span>RANK</span></button>
            <button type="button" class="icon-btn" data-role="mute-title" aria-label="Toggle audio">${SVG_SOUND_ON}</button>
          </div>
        </div>
        <div class="title-hero">
          <h1 class="title-logo">SUNSET<br/>RAIL</h1>
          <p class="title-subtitle">落日赛博跑酷</p>
        </div>
        <div class="title-footer">
          <div class="char-strip" data-role="char-strip"></div>
          <button type="button" class="cta-btn" data-role="play-btn">PLAY</button>
          <div class="control-hints">
            <span><kbd class="keycap">A/D</kbd><kbd class="keycap">←/→</kbd>换道</span>
            <span><kbd class="keycap">W/↑/SPACE</kbd>跳跃</span>
            <span><kbd class="keycap">S/↓</kbd>下滑</span>
            <span>手机滑动操作</span>
          </div>
        </div>
      </div>

      <!-- PAUSE MODAL -->
      <div class="modal-backdrop hidden" data-role="pause-modal">
        <div class="modal-card" role="dialog" aria-modal="true" aria-label="Paused">
          <div class="modal-header">
            <h2 class="modal-title">PAUSED</h2>
          </div>
          <div class="stat-grid" data-role="pause-stats"></div>
          <div class="modal-actions">
            <button type="button" class="cta-btn" style="width:100%" data-role="resume-btn">RESUME</button>
            <div class="modal-actions-row">
              <button type="button" class="secondary-btn" data-role="restart-pause-btn">RESTART</button>
              <button type="button" class="secondary-btn" data-role="mute-pause-btn">AUDIO: ON</button>
            </div>
            <button type="button" class="secondary-btn" style="width:100%" data-role="quit-pause-btn">TITLE</button>
          </div>
        </div>
      </div>

      <!-- GAMEOVER MODAL -->
      <div class="modal-backdrop hidden" data-role="gameover-modal">
        <div class="modal-card" role="dialog" aria-modal="true" aria-label="Run Over">
          <div class="modal-header">
            <h2 class="modal-title is-crash" data-role="go-title">CRASHED</h2>
          </div>
          <div class="stat-grid">
            <div class="stat-box">
              <div class="stat-box-label">SCORE</div>
              <div class="stat-box-val is-gold" data-role="go-score">0</div>
            </div>
            <div class="stat-box">
              <div class="stat-box-label">COINS</div>
              <div class="stat-box-val" data-role="go-coins">0</div>
            </div>
            <div class="stat-box">
              <div class="stat-box-label">DIST</div>
              <div class="stat-box-val" data-role="go-dist">0m</div>
            </div>
          </div>
          <div class="bank-banner" data-role="go-bank-line"></div>
          <div class="callsign-row hidden" data-role="callsign-row">
            <input
              type="text"
              class="callsign-input"
              maxlength="${MAX_CALLSIGN_LENGTH}"
              data-role="callsign-input"
              placeholder="CALLSIGN"
              aria-label="Player callsign"
            />
            <button type="button" class="secondary-btn" style="min-width:86px" data-role="save-callsign-btn">SAVE</button>
          </div>
          <ul class="board-list" data-role="go-board"></ul>
          <div class="modal-actions">
            <button type="button" class="cta-btn" style="width:100%" data-role="retry-btn">RUN AGAIN</button>
            <button type="button" class="secondary-btn" style="width:100%" data-role="quit-go-btn">CHARACTERS / TITLE</button>
          </div>
        </div>
      </div>

      <!-- SHOP MODAL -->
      <div class="modal-backdrop hidden" data-role="shop-modal">
        <div class="modal-card" role="dialog" aria-modal="true" aria-label="Shop">
          <div class="modal-header">
            <h2 class="modal-title is-record">ITEM SHOP</h2>
            <button type="button" class="icon-btn" data-role="close-shop" aria-label="Close">${SVG_CLOSE}</button>
          </div>
          <div class="shop-balance">
            ${SVG_COIN}
            <span>BANK: <strong data-role="shop-coins">0</strong></span>
          </div>
          <ul class="shop-list" data-role="shop-list"></ul>
          <button type="button" class="secondary-btn" style="width:100%" data-role="close-shop-btn">DONE</button>
        </div>
      </div>

      <!-- RANK PEEK MODAL -->
      <div class="modal-backdrop hidden" data-role="rank-modal">
        <div class="modal-card" role="dialog" aria-modal="true" aria-label="Leaderboard">
          <div class="modal-header">
            <h2 class="modal-title">TOP RUNNERS</h2>
            <button type="button" class="icon-btn" data-role="close-rank" aria-label="Close">${SVG_CLOSE}</button>
          </div>
          <ul class="board-list" data-role="rank-board"></ul>
          <button type="button" class="secondary-btn" style="width:100%" data-role="close-rank-btn">CLOSE</button>
        </div>
      </div>
    `;

    this.hudLayer = this.q('[data-role="hud"]');
    this.scoreValEl = this.q('[data-role="score"]');
    this.multEl = this.q('[data-role="mult"]');
    this.bestValEl = this.q('[data-role="best"]');
    this.coinsValEl = this.q('[data-role="coins"]');
    this.magnetWrapEl = this.q('[data-role="magnet-wrap"]');
    this.magnetFillEl = this.q('[data-role="magnet-fill"]');
    this.starWrapEl = this.q('[data-role="star-wrap"]');
    this.starFillEl = this.q('[data-role="star-fill"]');
    this.bootsWrapEl = this.q('[data-role="boots-wrap"]');
    this.bootsFillEl = this.q('[data-role="boots-fill"]');
    this.rocketWrapEl = this.q('[data-role="rocket-wrap"]');
    this.rocketFillEl = this.q('[data-role="rocket-fill"]');
    this.jetpackWrapEl = this.q('[data-role="jetpack-wrap"]');
    this.jetpackFillEl = this.q('[data-role="jetpack-fill"]');
    this.muteHudBtn = this.q('[data-role="mute-hud"]');

    this.titleScreen = this.q('[data-role="title"]');
    this.muteTitleBtn = this.q('[data-role="mute-title"]');

    this.pauseModal = this.q('[data-role="pause-modal"]');
    this.pauseStatsEl = this.q('[data-role="pause-stats"]');
    this.pauseMuteBtn = this.q('[data-role="mute-pause-btn"]');

    this.gameoverModal = this.q('[data-role="gameover-modal"]');
    this.gameoverTitleEl = this.q('[data-role="go-title"]');
    this.goScoreEl = this.q('[data-role="go-score"]');
    this.goCoinsEl = this.q('[data-role="go-coins"]');
    this.goDistEl = this.q('[data-role="go-dist"]');
    this.callsignRowEl = this.q('[data-role="callsign-row"]');
    this.callsignInputEl = this.q('[data-role="callsign-input"]');
    this.goBoardListEl = this.q('[data-role="go-board"]');

    this.rankModal = this.q('[data-role="rank-modal"]');
    this.rankListEl = this.q('[data-role="rank-board"]');

    this.shopModal = this.q('[data-role="shop-modal"]');
    this.shopCoinsEl = this.q('[data-role="shop-coins"]');
    this.shopListEl = this.q('[data-role="shop-list"]');
    this.titleShopBtnEl = this.q('[data-role="shop-btn-coins"]');
    this.hotbarEl = this.q('[data-role="hotbar"]');
    this.goBankLineEl = this.q('[data-role="go-bank-line"]');

    this.buildCharacterStrip();
    this.bindEvents();
  }

  private q<T extends HTMLElement>(selector: string): T {
    return this.root.querySelector(selector) as T;
  }

  private buildCharacterStrip(): void {
    const strip = this.q('[data-role="char-strip"]');
    for (const c of CHARACTERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'char-card';
      btn.style.setProperty('--char-primary', c.primary);
      btn.style.setProperty('--char-secondary', c.secondary);
      btn.style.setProperty('--char-glow', c.glow);
      btn.setAttribute('aria-label', `Select ${c.name} ${c.title}`);
      btn.innerHTML = `
        <div class="char-swatch">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="4" y="9" width="16" height="6" rx="3" fill="${c.visor}"/>
          </svg>
        </div>
        <span class="char-name">${c.name}</span>
        <span class="char-role">${c.title}</span>
      `;
      btn.addEventListener('click', () => {
        this.setSelectedCharacter(c.id);
        this.callbacks.onSelectCharacter(c.id);
      });
      strip.appendChild(btn);
      this.charCards.set(c.id, btn);
    }
  }

  private bindEvents(): void {
    this.q('[data-role="play-btn"]').addEventListener('click', () => this.callbacks.onStart());
    this.q('[data-role="retry-btn"]').addEventListener('click', () => this.callbacks.onRestart());
    this.q('[data-role="resume-btn"]').addEventListener('click', () => this.callbacks.onResume());
    this.q('[data-role="restart-pause-btn"]').addEventListener('click', () => this.callbacks.onRestart());
    this.q('[data-role="quit-pause-btn"]').addEventListener('click', () => this.callbacks.onQuit());
    this.q('[data-role="quit-go-btn"]').addEventListener('click', () => this.callbacks.onQuit());
    this.q('[data-role="pause-btn"]').addEventListener('click', () => this.callbacks.onPause());

    this.muteHudBtn.addEventListener('click', () => this.callbacks.onToggleMute());
    this.muteTitleBtn.addEventListener('click', () => this.callbacks.onToggleMute());
    this.pauseMuteBtn.addEventListener('click', () => this.callbacks.onToggleMute());

    this.q('[data-role="open-rank"]').addEventListener('click', () => {
      this.rankModal.classList.remove('hidden');
    });
    this.q('[data-role="close-rank"]').addEventListener('click', () => {
      this.rankModal.classList.add('hidden');
    });
    this.q('[data-role="close-rank-btn"]').addEventListener('click', () => {
      this.rankModal.classList.add('hidden');
    });

    this.q('[data-role="open-shop"]').addEventListener('click', () => {
      this.shopModal.classList.remove('hidden');
    });
    this.q('[data-role="close-shop"]').addEventListener('click', () => {
      this.shopModal.classList.add('hidden');
    });
    this.q('[data-role="close-shop-btn"]').addEventListener('click', () => {
      this.shopModal.classList.add('hidden');
    });

    const commitCallsign = () => {
      this.callbacks.onSaveCallsign(this.callsignInputEl.value);
    };
    this.q('[data-role="save-callsign-btn"]').addEventListener('click', commitCallsign);
    this.callsignInputEl.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        commitCallsign();
        this.callsignInputEl.blur();
      }
    });
  }

  setSelectedCharacter(id: string): void {
    this.currentSelectedCharId = id;
    for (const [cid, btn] of this.charCards.entries()) {
      btn.classList.toggle('is-selected', cid === id);
      btn.setAttribute('aria-pressed', cid === id ? 'true' : 'false');
    }
  }

  setMuted(muted: boolean): void {
    const icon = muted ? SVG_SOUND_OFF : SVG_SOUND_ON;
    this.muteHudBtn.innerHTML = icon;
    this.muteTitleBtn.innerHTML = icon;
    this.muteHudBtn.classList.toggle('is-muted', muted);
    this.muteTitleBtn.classList.toggle('is-muted', muted);
    this.pauseMuteBtn.textContent = muted ? 'AUDIO: OFF' : 'AUDIO: ON';
  }

  renderEconomy(totalCoins: number, inventory: Inventory): void {
    this.shopCoinsEl.textContent = totalCoins.toLocaleString();
    this.titleShopBtnEl.textContent = `SHOP · ${totalCoins.toLocaleString()}`;

    // Render shop items
    this.shopListEl.innerHTML = '';
    for (const item of SHOP_ITEMS) {
      const owned = inventory[item.id] ?? 0;
      const canAfford = totalCoins >= item.price;
      const li = document.createElement('li');
      li.className = 'shop-row';
      li.innerHTML = `
        <div class="shop-info">
          <div class="shop-name" style="color:${item.color}">
            ${this.getPowerupIcon(item.id)}
            <span>${item.name}</span>
            <span class="shop-key">${item.hotkey}</span>
          </div>
          <div class="shop-desc">${item.desc} · 持有 <strong>${owned}</strong></div>
        </div>
        <button type="button" class="shop-buy-btn" ${canAfford ? '' : 'disabled'}>
          ${SVG_COIN}<span>${item.price}</span>
        </button>
      `;
      const btn = li.querySelector('.shop-buy-btn') as HTMLButtonElement;
      btn.addEventListener('click', () => this.callbacks.onBuyItem(item.id));
      this.shopListEl.appendChild(li);
    }

    // Render in-run hotbar (only show items with count > 0)
    this.hotbarEl.innerHTML = '';
    for (const item of SHOP_ITEMS) {
      const owned = inventory[item.id] ?? 0;
      if (owned <= 0) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotbar-btn';
      btn.style.setProperty('--item-color', item.color);
      btn.title = `${item.name} (${item.hotkey})`;
      btn.innerHTML = `
        ${this.getPowerupIcon(item.id)}
        <span class="hotbar-key">${item.hotkey}</span>
        <span class="hotbar-count">${owned}</span>
      `;
      btn.addEventListener('click', () => {
        btn.blur();
        this.callbacks.onUseItem(item.id);
      });
      this.hotbarEl.appendChild(btn);
    }
  }

  private getPowerupIcon(id: ShopItemId): string {
    switch (id) {
      case 'magnet':
        return SVG_MAGNET;
      case 'multiplier':
        return SVG_STAR;
      case 'boots':
        return SVG_BOOTS;
      case 'rocket':
        return SVG_ROCKET;
      case 'jetpack':
        return SVG_JETPACK;
    }
  }

  renderLeaderboard(entries: readonly LeaderboardEntry[], highlightId: string | null = null): void {
    const html = entries
      .map((entry, idx) => {
        const ch = getCharacterById(entry.characterId);
        const cls = entry.id === highlightId ? 'board-row is-current' : 'board-row';
        const aiBadge = entry.isAI ? '<span class="ai-tag">AI</span>' : '';
        return `
          <li class="${cls}">
            <span class="board-rank">#${idx + 1}</span>
            <span class="board-name">
              <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${ch.primary}"></span>
              <span>${escapeHtml(entry.name)}</span>
              ${aiBadge}
            </span>
            <span class="board-score">${entry.score.toLocaleString()}</span>
          </li>
        `;
      })
      .join('');
    this.goBoardListEl.innerHTML = html;
    this.rankListEl.innerHTML = html;
  }

  updateHud(snapshot: HudSnapshot): void {
    if (this.lastMode !== snapshot.mode) {
      this.lastMode = snapshot.mode;
      this.titleScreen.classList.toggle('hidden', snapshot.mode !== 'title');
      this.hudLayer.classList.toggle('hidden', snapshot.mode !== 'playing');
      this.pauseModal.classList.toggle('hidden', snapshot.mode !== 'paused');
      this.gameoverModal.classList.toggle('hidden', snapshot.mode !== 'gameover');
      if (snapshot.mode === 'playing') {
        this.rankModal.classList.add('hidden');
        this.shopModal.classList.add('hidden');
      }
      if (snapshot.mode === 'paused') {
        this.pauseStatsEl.innerHTML = `
          <div class="stat-box"><div class="stat-box-label">SCORE</div><div class="stat-box-val is-gold">${snapshot.score.toLocaleString()}</div></div>
          <div class="stat-box"><div class="stat-box-label">COINS</div><div class="stat-box-val">${snapshot.coins}</div></div>
          <div class="stat-box"><div class="stat-box-label">DIST</div><div class="stat-box-val">${snapshot.distance}m</div></div>
        `;
      }
      this.setSelectedCharacter(this.currentSelectedCharId);
    }

    if (snapshot.mode !== 'playing') return;

    // Dirty-checked DOM updates to avoid unnecessary layout churn every frame.
    if (snapshot.score !== this.lastHudScore) {
      this.lastHudScore = snapshot.score;
      this.scoreValEl.textContent = snapshot.score.toLocaleString();
    }
    if (snapshot.coins !== this.lastHudCoins) {
      this.lastHudCoins = snapshot.coins;
      this.coinsValEl.textContent = String(snapshot.coins);
    }
    if (snapshot.speedMultiplier !== this.lastHudMult) {
      this.lastHudMult = snapshot.speedMultiplier;
      this.multEl.textContent = `×${snapshot.speedMultiplier.toFixed(1)}`;
    }
    if (snapshot.bestScore !== this.lastHudBest) {
      this.lastHudBest = snapshot.bestScore;
      this.bestValEl.textContent = snapshot.bestScore.toLocaleString();
    }

    const mPct = Math.round(snapshot.magnetRatio * 100);
    const sPct = Math.round(snapshot.multiplierRatio * 100);
    const bPct = Math.round(snapshot.bootsRatio * 100);
    const rPct = Math.round(snapshot.rocketRatio * 100);
    const jPct = Math.round(snapshot.jetpackRatio * 100);
    const pKey = `${mPct}|${sPct}|${bPct}|${rPct}|${jPct}`;
    if (pKey !== this.lastPowerupKey) {
      this.lastPowerupKey = pKey;
      this.syncBar(this.magnetWrapEl, this.magnetFillEl, snapshot.magnetRatio, mPct);
      this.syncBar(this.starWrapEl, this.starFillEl, snapshot.multiplierRatio, sPct);
      this.syncBar(this.bootsWrapEl, this.bootsFillEl, snapshot.bootsRatio, bPct);
      this.syncBar(this.rocketWrapEl, this.rocketFillEl, snapshot.rocketRatio, rPct);
      this.syncBar(this.jetpackWrapEl, this.jetpackFillEl, snapshot.jetpackRatio, jPct);
    }
  }

  private syncBar(wrap: HTMLElement, fill: HTMLElement, ratio: number, pct: number): void {
    if (pct <= 0) {
      wrap.classList.add('hidden');
    } else {
      wrap.classList.remove('hidden');
      fill.style.transform = `scaleX(${ratio.toFixed(3)})`;
    }
  }

  showGameOver(
    snapshot: HudSnapshot,
    entries: readonly LeaderboardEntry[],
    opts: {
      isNewRecord: boolean;
      qualified: boolean;
      entryId: string | null;
      defaultCallsign: string;
      totalCoins: number;
    }
  ): void {
    this.lastEntryId = opts.entryId;
    this.gameoverTitleEl.textContent = opts.isNewRecord ? 'NEW RECORD!' : 'CRASHED';
    this.gameoverTitleEl.classList.toggle('is-record', opts.isNewRecord);
    this.gameoverTitleEl.classList.toggle('is-crash', !opts.isNewRecord);

    this.goScoreEl.textContent = snapshot.score.toLocaleString();
    this.goCoinsEl.textContent = String(snapshot.coins);
    this.goDistEl.textContent = `${snapshot.distance}m`;
    this.goBankLineEl.innerHTML = `${SVG_COIN}<span>+${snapshot.coins} 已存入金库 · 累计 <strong>${opts.totalCoins.toLocaleString()}</strong></span>`;

    this.callsignRowEl.classList.toggle('hidden', !opts.qualified);
    if (opts.qualified) {
      this.callsignInputEl.value = opts.defaultCallsign;
    }

    this.renderLeaderboard(entries, this.lastEntryId);
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
