/* ==========================================================================
   FILAMENT HELIOSTAT — Complete 2D HTML5 Puzzle Game Engine
   ========================================================================== */

(() => {
  'use strict';

  // ==================== CONSTANTS & CONFIGURATION ====================
  const LOGICAL_WIDTH = 960;
  const LOGICAL_HEIGHT = 600;
  const CELL_SIZE = 60; // 16 x 10 grid
  const LAB_MARGIN = 18;
  const MIRROR_LENGTH = 52;
  const MIRROR_HIT_RADIUS = 42;
  const COLLECTOR_RADIUS = 24;
  const ANODE_RADIUS = 23;
  const MAX_BOUNCES = 24;
  const INITIAL_LIVES = 3;
  const SAVE_KEY = 'filament_heliostat_save_v1';

  const PHASES = ['red', 'amber', 'cyan'];
  const PHASE_COLORS = {
    red: { main: '#ff3b5c', glow: 'rgba(255, 59, 92, 0.55)', label: 'RED' },
    amber: { main: '#ffaa22', glow: 'rgba(255, 170, 34, 0.55)', label: 'AMBER' },
    cyan: { main: '#00e5ff', glow: 'rgba(0, 229, 255, 0.55)', label: 'CYAN' }
  };

  const SCORE_RULES = {
    COLLECTOR_ACTIVE: 100,
    LEVEL_COMPLETE: 250,
    NO_OVERHEAT_BONUS: 100,
    TIME_BONUS: 150,
    LIFE_PENALTY: 50
  };

  // Grid helper: converts (col, row) to logical pixel center
  function pt(col, row) {
    return {
      x: col * CELL_SIZE + CELL_SIZE * 0.5,
      y: row * CELL_SIZE + CELL_SIZE * 0.5
    };
  }

  // Wall helper: converts inclusive grid rect (c1..c2, r1..r2) into pixel rect
  function wallGrid(c1, r1, c2, r2) {
    return {
      x: c1 * CELL_SIZE + 4,
      y: r1 * CELL_SIZE + 4,
      w: (c2 - c1 + 1) * CELL_SIZE - 8,
      h: (r2 - r1 + 1) * CELL_SIZE - 8
    };
  }

  // ==================== LEVEL DEFINITIONS (10 CHAMBERS) ====================
  const LEVELS = [
    // Level 1: Introduction to mirror rotation
    {
      id: 1,
      name: 'Ignition Calibration',
      tip: 'Tap or click the mirror mount to rotate it 45° and aim the tungsten beam at the collector.',
      energyTime: 45,
      phaseDuration: 4.5,
      emitters: [{ col: 2, row: 5, dx: 1, dy: 0 }],
      mirrors: [{ col: 7, row: 5, angleDeg: 0 }],
      collectors: [{ track: [[7, 2]], speed: 0, requiredDuration: 2.0 }],
      barriers: [],
      anodes: [],
      walls: [wallGrid(11, 2, 12, 7)]
    },

    // Level 2: Redirect light through two mirrors
    {
      id: 2,
      name: 'Dual Mirror Relay',
      tip: 'Route the beam around the central bulkhead using both heliostat mirrors.',
      energyTime: 50,
      phaseDuration: 4.5,
      emitters: [{ col: 2, row: 7, dx: 1, dy: 0 }],
      mirrors: [
        { col: 5, row: 7, angleDeg: 0 },
        { col: 5, row: 2, angleDeg: 90 }
      ],
      collectors: [{ track: [[13, 2]], speed: 0, requiredDuration: 2.0 }],
      barriers: [],
      anodes: [],
      walls: [
        wallGrid(8, 4, 9, 9),
        wallGrid(8, 0, 9, 0)
      ]
    },

    // Level 3: Introduce moving solar collectors
    {
      id: 3,
      name: 'Orbital Collector',
      tip: 'Track the moving collector along its vertical rail by switching the primary mirror.',
      energyTime: 55,
      phaseDuration: 4.5,
      emitters: [{ col: 2, row: 5, dx: 1, dy: 0 }],
      mirrors: [
        { col: 5, row: 5, angleDeg: 90 },
        { col: 5, row: 2, angleDeg: 0 },
        { col: 5, row: 8, angleDeg: 0 }
      ],
      collectors: [{ track: [[11, 2], [11, 8]], speed: 38, requiredDuration: 2.4 }],
      barriers: [],
      anodes: [],
      walls: [wallGrid(8, 0, 8, 1), wallGrid(8, 9, 8, 9)]
    },

    // Level 4: Introduce red barriers
    {
      id: 4,
      name: 'Crimson Gate',
      tip: 'Red barriers block light during the RED phase and open during AMBER and CYAN phases.',
      energyTime: 60,
      phaseDuration: 4.0,
      emitters: [{ col: 2, row: 7, dx: 1, dy: 0 }],
      mirrors: [
        { col: 5, row: 7, angleDeg: 0 },
        { col: 5, row: 3, angleDeg: 90 }
      ],
      collectors: [{ track: [[12, 3]], speed: 0, requiredDuration: 2.8 }],
      barriers: [{ col: 9, row: 3, orientation: 'vertical', color: 'red' }],
      anodes: [],
      walls: [
        wallGrid(9, 0, 9, 2),
        wallGrid(9, 4, 9, 9)
      ]
    },

    // Level 5: Introduce amber and cyan barriers
    {
      id: 5,
      name: 'Chromatic Lock',
      tip: 'Switch the splitter mirror to match open Amber and Cyan barrier phases.',
      energyTime: 65,
      phaseDuration: 4.0,
      emitters: [{ col: 2, row: 5, dx: 1, dy: 0 }],
      mirrors: [
        { col: 5, row: 5, angleDeg: 90 },
        { col: 5, row: 2, angleDeg: 0 },
        { col: 5, row: 8, angleDeg: 0 }
      ],
      collectors: [
        { track: [[13, 2]], speed: 0, requiredDuration: 2.4 },
        { track: [[13, 8]], speed: 0, requiredDuration: 2.4 }
      ],
      barriers: [
        { col: 10, row: 2, orientation: 'vertical', color: 'amber' },
        { col: 10, row: 8, orientation: 'vertical', color: 'cyan' }
      ],
      anodes: [],
      walls: [
        wallGrid(10, 0, 10, 1),
        wallGrid(10, 3, 10, 7),
        wallGrid(10, 9, 10, 9)
      ]
    },

    // Level 6: Introduce overheating glass anodes
    {
      id: 6,
      name: 'Thermal Hazard',
      tip: 'Redirect the beam away from glass anodes before their temperature hits 100%!',
      energyTime: 60,
      phaseDuration: 4.0,
      emitters: [{ col: 2, row: 5, dx: 1, dy: 0 }],
      mirrors: [
        { col: 5, row: 5, angleDeg: 0 },
        { col: 5, row: 8, angleDeg: 90 },
        { col: 12, row: 8, angleDeg: 0 }
      ],
      collectors: [{ track: [[12, 2]], speed: 0, requiredDuration: 2.5 }],
      barriers: [],
      anodes: [
        { col: 10, row: 5, heatRate: 30 },
        { col: 5, row: 2, heatRate: 34 }
      ],
      walls: [
        wallGrid(8, 1, 9, 3),
        wallGrid(8, 7, 9, 7)
      ]
    },

    // Level 7: Multiple mirrors and moving collectors
    {
      id: 7,
      name: 'Synchronized Array',
      tip: 'Coordinate four mirrors to charge both moving collectors while dodging the glass anode.',
      energyTime: 75,
      phaseDuration: 4.2,
      emitters: [{ col: 2, row: 3, dx: 1, dy: 0 }],
      mirrors: [
        { col: 5, row: 3, angleDeg: 90 },
        { col: 5, row: 2, angleDeg: 0 },
        { col: 5, row: 7, angleDeg: 0 },
        { col: 10, row: 7, angleDeg: 90 }
      ],
      collectors: [
        { track: [[8, 2], [13, 2]], speed: 46, requiredDuration: 2.4 },
        { track: [[10, 3], [10, 6]], speed: 44, requiredDuration: 2.4 }
      ],
      barriers: [{ col: 7, row: 2, orientation: 'vertical', color: 'red' }],
      anodes: [{ col: 13, row: 7, heatRate: 34 }],
      walls: [
        wallGrid(7, 0, 7, 1),
        wallGrid(7, 3, 7, 4)
      ]
    },

    // Level 8: Complex barrier timing puzzles
    {
      id: 8,
      name: 'Tri-Phase Gauntlet',
      tip: 'Route upper path during CYAN phase and lower path during AMBER phase.',
      energyTime: 80,
      phaseDuration: 4.5,
      emitters: [{ col: 2, row: 5, dx: 1, dy: 0 }],
      mirrors: [
        { col: 5, row: 5, angleDeg: 90 },
        { col: 9, row: 5, angleDeg: 0 },
        { col: 5, row: 8, angleDeg: 0 },
        { col: 12, row: 8, angleDeg: 90 }
      ],
      collectors: [
        { track: [[9, 1]], speed: 0, requiredDuration: 2.8 },
        { track: [[12, 2]], speed: 0, requiredDuration: 2.8 }
      ],
      barriers: [
        { col: 7, row: 5, orientation: 'vertical', color: 'red' },
        { col: 9, row: 3, orientation: 'horizontal', color: 'amber' },
        { col: 8, row: 8, orientation: 'vertical', color: 'cyan' },
        { col: 12, row: 5, orientation: 'horizontal', color: 'red' }
      ],
      anodes: [{ col: 14, row: 5, heatRate: 35 }],
      walls: [
        wallGrid(7, 0, 7, 4),
        wallGrid(10, 3, 11, 3),
        wallGrid(8, 9, 8, 9)
      ]
    },

    // Level 9: Multiple light paths and dangerous anodes
    {
      id: 9,
      name: 'Twin Anode Corridor',
      tip: 'Manage dual emitters simultaneously while avoiding three high-voltage glass anodes.',
      energyTime: 85,
      phaseDuration: 4.2,
      emitters: [
        { col: 1, row: 2, dx: 1, dy: 0 },
        { col: 1, row: 8, dx: 1, dy: 0 }
      ],
      mirrors: [
        { col: 5, row: 2, angleDeg: 90 },
        { col: 5, row: 6, angleDeg: 0 },
        { col: 11, row: 6, angleDeg: 0 },
        { col: 6, row: 8, angleDeg: 90 },
        { col: 6, row: 4, angleDeg: 0 }
      ],
      collectors: [
        { track: [[11, 1], [11, 3]], speed: 44, requiredDuration: 2.4 },
        { track: [[13, 4]], speed: 0, requiredDuration: 2.6 }
      ],
      barriers: [
        { col: 8, row: 6, orientation: 'vertical', color: 'amber' },
        { col: 9, row: 4, orientation: 'vertical', color: 'cyan' }
      ],
      anodes: [
        { col: 9, row: 2, heatRate: 36 },
        { col: 10, row: 8, heatRate: 36 },
        { col: 6, row: 1, heatRate: 36 }
      ],
      walls: [
        wallGrid(8, 7, 8, 7),
        wallGrid(9, 3, 9, 3)
      ]
    },

    // Level 10: Final heliostat laboratory challenge combining all mechanics
    {
      id: 10,
      name: 'Heliostat Core',
      tip: 'Master dual beams, moving collectors, all three phase gates, and triple thermal anodes.',
      energyTime: 95,
      phaseDuration: 4.4,
      emitters: [
        { col: 1, row: 5, dx: 1, dy: 0 },
        { col: 14, row: 8, dx: -1, dy: 0 }
      ],
      mirrors: [
        { col: 4, row: 5, angleDeg: 90 },
        { col: 4, row: 2, angleDeg: 0 },
        { col: 10, row: 8, angleDeg: 90 },
        { col: 10, row: 4, angleDeg: 0 },
        { col: 12, row: 8, angleDeg: 90 }
      ],
      collectors: [
        { track: [[9, 2], [13, 2]], speed: 50, requiredDuration: 2.5 },
        { track: [[13, 4], [14, 4]], speed: 34, requiredDuration: 2.4 }
      ],
      barriers: [
        { col: 7, row: 2, orientation: 'vertical', color: 'red' },
        { col: 10, row: 6, orientation: 'horizontal', color: 'amber' },
        { col: 12, row: 4, orientation: 'vertical', color: 'cyan' }
      ],
      anodes: [
        { col: 7, row: 5, heatRate: 38 },
        { col: 4, row: 8, heatRate: 38 },
        { col: 7, row: 8, heatRate: 38 }
      ],
      walls: [
        wallGrid(7, 0, 7, 1),
        wallGrid(7, 3, 7, 3),
        wallGrid(11, 6, 11, 6),
        wallGrid(12, 5, 12, 5)
      ]
    }
  ];

  // ==================== WEB AUDIO API SOUND ENGINE ====================
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicTimer = null;
      this.musicGain = null;
      this.musicRunning = false;
      this.noteIndex = 0;
      this.lastAnodeWarnTime = 0;
    }

    init() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.muted) {
        this.stopMusic();
      }
    }

    _playTone({ freq, endFreq = null, type = 'sine', duration = 0.12, gain = 0.14, delay = 0 }) {
      if (this.muted) return;
      this.init();
      if (!this.ctx) return;

      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playMirrorRotate() {
      this._playTone({ freq: 520, endFreq: 780, type: 'triangle', duration: 0.075, gain: 0.13 });
      this._playTone({ freq: 240, endFreq: 180, type: 'sine', duration: 0.05, gain: 0.08, delay: 0.01 });
    }

    playBeamHitCollector() {
      this._playTone({ freq: 440, endFreq: 660, type: 'sine', duration: 0.16, gain: 0.1 });
    }

    playCollectorActivated() {
      this._playTone({ freq: 523.25, type: 'sine', duration: 0.18, gain: 0.14, delay: 0 });
      this._playTone({ freq: 659.25, type: 'sine', duration: 0.18, gain: 0.14, delay: 0.07 });
      this._playTone({ freq: 783.99, type: 'triangle', duration: 0.28, gain: 0.16, delay: 0.14 });
    }

    playBarrierSwitch(phase) {
      const base = phase === 'red' ? 280 : phase === 'amber' ? 370 : 490;
      this._playTone({ freq: base, endFreq: base * 1.15, type: 'sine', duration: 0.11, gain: 0.065 });
    }

    playAnodeWarn(nowMs) {
      if (nowMs - this.lastAnodeWarnTime < 420) return;
      this.lastAnodeWarnTime = nowMs;
      this._playTone({ freq: 740, endFreq: 620, type: 'sawtooth', duration: 0.09, gain: 0.055 });
    }

    playOverheat() {
      this._playTone({ freq: 210, endFreq: 55, type: 'sawtooth', duration: 0.42, gain: 0.2 });
      this._playTone({ freq: 145, endFreq: 48, type: 'square', duration: 0.35, gain: 0.12, delay: 0.05 });
    }

    playVictory() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, idx) => {
        this._playTone({ freq: f, type: 'triangle', duration: 0.28, gain: 0.14, delay: idx * 0.09 });
      });
    }

    playGameOver() {
      const notes = [392, 330, 261.6, 174.6];
      notes.forEach((f, idx) => {
        this._playTone({ freq: f, type: 'sawtooth', duration: 0.25, gain: 0.11, delay: idx * 0.11 });
      });
    }

    startMusic() {
      if (this.muted || this.musicRunning) return;
      this.init();
      if (!this.ctx) return;

      this.musicRunning = true;
      const scale = [130.81, 164.81, 196.0, 246.94, 261.63, 196.0, 164.81, 146.83];

      const tick = () => {
        if (!this.musicRunning || this.muted || !this.ctx || this.ctx.state !== 'running') return;
        const freq = scale[this.noteIndex % scale.length];
        this.noteIndex += 1;

        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const filter = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(480, now);

        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.028, now + 0.18);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.88);

        osc.connect(filter);
        filter.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.92);
      };

      tick();
      this.musicTimer = window.setInterval(tick, 900);
    }

    stopMusic() {
      this.musicRunning = false;
      if (this.musicTimer !== null) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }
  }

  // ==================== GEOMETRY & RAY-TRACING HELPERS ====================
  function intersectRaySegment(ox, oy, dx, dy, ax, ay, bx, by) {
    const sx = bx - ax;
    const sy = by - ay;
    const denom = dx * sy - dy * sx;
    if (Math.abs(denom) < 1e-6) return null;

    const qx = ax - ox;
    const qy = ay - oy;
    const t = (qx * sy - qy * sx) / denom;
    const u = (qx * dy - qy * dx) / denom;

    if (t > 0.5 && u >= -0.02 && u <= 1.02) {
      return { t, x: ox + dx * t, y: oy + dy * t };
    }
    return null;
  }

  function intersectRayCircle(ox, oy, dx, dy, cx, cy, r) {
    const fx = ox - cx;
    const fy = oy - cy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - r * r;
    const disc = b * b - 4 * c;
    if (disc < 0) return null;

    const sqrtD = Math.sqrt(disc);
    const t1 = (-b - sqrtD) * 0.5;
    const t2 = (-b + sqrtD) * 0.5;
    const t = t1 > 0.5 ? t1 : t2 > 0.5 ? t2 : -1;
    if (t <= 0.5) return null;

    return { t, x: ox + dx * t, y: oy + dy * t };
  }

  function intersectRayRect(ox, oy, dx, dy, rx, ry, rw, rh) {
    let tmin = -Infinity;
    let tmax = Infinity;

    if (Math.abs(dx) > 1e-8) {
      const tx1 = (rx - ox) / dx;
      const tx2 = (rx + rw - ox) / dx;
      tmin = Math.max(tmin, Math.min(tx1, tx2));
      tmax = Math.min(tmax, Math.max(tx1, tx2));
    } else if (ox < rx || ox > rx + rw) {
      return null;
    }

    if (Math.abs(dy) > 1e-8) {
      const ty1 = (ry - oy) / dy;
      const ty2 = (ry + rh - oy) / dy;
      tmin = Math.max(tmin, Math.min(ty1, ty2));
      tmax = Math.min(tmax, Math.max(ty1, ty2));
    } else if (oy < ry || oy > ry + rh) {
      return null;
    }

    if (tmax < Math.max(0.5, tmin)) return null;
    const t = tmin > 0.5 ? tmin : tmax;
    if (t <= 0.5) return null;
    return { t, x: ox + dx * t, y: oy + dy * t };
  }

  function getBarrierEndpoints(barrier) {
    const half = CELL_SIZE * 0.45;
    if (barrier.orientation === 'vertical') {
      return { x1: barrier.x, y1: barrier.y - half, x2: barrier.x, y2: barrier.y + half };
    }
    return { x1: barrier.x - half, y1: barrier.y, x2: barrier.x + half, y2: barrier.y };
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  // ==================== SAVE DATA (localStorage) ====================
  function loadSaveData() {
    const fallback = {
      highScore: 0,
      unlockedLevel: 1,
      completedLevels: {},
      muted: false
    };
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return {
        highScore: Number(parsed.highScore) || 0,
        unlockedLevel: Math.min(LEVELS.length, Math.max(1, Number(parsed.unlockedLevel) || 1)),
        completedLevels: parsed.completedLevels && typeof parsed.completedLevels === 'object' ? parsed.completedLevels : {},
        muted: Boolean(parsed.muted)
      };
    } catch {
      return fallback;
    }
  }

  function writeSaveData(data) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota / privacy mode errors gracefully
    }
  }

  // ==================== MAIN GAME CONTROLLER ====================
  class FilamentHeliostatGame {
    constructor() {
      this.sound = new SoundEngine();
      this.save = loadSaveData();
      this.sound.setMuted(this.save.muted);

      // DOM elements
      this.el = {
        bgCanvas: document.getElementById('bgCanvas'),
        gameCanvas: document.getElementById('gameCanvas'),
        stageWrapper: document.getElementById('stageWrapper'),
        screens: {
          menu: document.getElementById('mainMenuScreen'),
          levels: document.getElementById('levelSelectScreen'),
          howto: document.getElementById('howToPlayScreen'),
          game: document.getElementById('gameScreen')
        },
        overlays: {
          pause: document.getElementById('pauseOverlay'),
          victory: document.getElementById('victoryOverlay'),
          gameover: document.getElementById('gameOverOverlay')
        },
        menuHighScore: document.getElementById('menuHighScore'),
        playBtn: document.getElementById('playBtn'),
        playBtnLabel: document.getElementById('playBtnLabel'),
        levelSelectBtn: document.getElementById('levelSelectBtn'),
        howToPlayBtn: document.getElementById('howToPlayBtn'),
        menuSoundBtn: document.getElementById('menuSoundBtn'),
        menuSoundState: document.getElementById('menuSoundState'),
        menuSoundIcon: document.getElementById('menuSoundIcon'),
        levelBackBtn: document.getElementById('levelBackBtn'),
        levelGrid: document.getElementById('levelGrid'),
        resetProgressBtn: document.getElementById('resetProgressBtn'),
        howToBackBtn: document.getElementById('howToBackBtn'),
        howToPlayStartBtn: document.getElementById('howToPlayStartBtn'),
        hudLevel: document.getElementById('hudLevel'),
        hudLevelName: document.getElementById('hudLevelName'),
        hudScore: document.getElementById('hudScore'),
        hudLives: document.getElementById('hudLives'),
        hudTimer: document.getElementById('hudTimer'),
        hudPhasePill: document.getElementById('hudPhasePill'),
        hudPhaseText: document.getElementById('hudPhaseText'),
        hudPhaseTimer: document.getElementById('hudPhaseTimer'),
        hudTempPercent: document.getElementById('hudTempPercent'),
        hudTempFill: document.getElementById('hudTempFill'),
        hudCollectors: document.getElementById('hudCollectors'),
        levelObjectiveTip: document.getElementById('levelObjectiveTip'),
        gameSoundBtn: document.getElementById('gameSoundBtn'),
        gameSoundIcon: document.getElementById('gameSoundIcon'),
        restartBtn: document.getElementById('restartBtn'),
        pauseBtn: document.getElementById('pauseBtn'),
        toastBanner: document.getElementById('toastBanner'),
        pauseLevelInfo: document.getElementById('pauseLevelInfo'),
        resumeBtn: document.getElementById('resumeBtn'),
        pauseRestartBtn: document.getElementById('pauseRestartBtn'),
        pauseSoundBtn: document.getElementById('pauseSoundBtn'),
        pauseSoundState: document.getElementById('pauseSoundState'),
        pauseLevelsBtn: document.getElementById('pauseLevelsBtn'),
        pauseMenuBtn: document.getElementById('pauseMenuBtn'),
        victorySubtitle: document.getElementById('victorySubtitle'),
        victoryEnergy: document.getElementById('victoryEnergy'),
        victoryTime: document.getElementById('victoryTime'),
        victoryLevelBonus: document.getElementById('victoryLevelBonus'),
        victoryTotalScore: document.getElementById('victoryTotalScore'),
        victoryBreakdown: document.getElementById('victoryBreakdown'),
        nextLevelBtn: document.getElementById('nextLevelBtn'),
        victoryReplayBtn: document.getElementById('victoryReplayBtn'),
        victoryMenuBtn: document.getElementById('victoryMenuBtn'),
        gameOverReason: document.getElementById('gameOverReason'),
        gameOverScore: document.getElementById('gameOverScore'),
        gameOverHighScore: document.getElementById('gameOverHighScore'),
        retryBtn: document.getElementById('retryBtn'),
        gameOverMenuBtn: document.getElementById('gameOverMenuBtn')
      };

      this.ctx = this.el.gameCanvas.getContext('2d');
      this.bgCtx = this.el.bgCanvas.getContext('2d');

      // Runtime state
      this.state = 'MENU'; // MENU | PLAYING | PAUSED | VICTORY | GAMEOVER
      this.currentLevelIndex = 0;
      this.runScore = 0;
      this.levelStartScore = 0;
      this.lives = INITIAL_LIVES;
      this.hadOverheat = false;
      this.timeRemaining = 45;
      this.elapsedTime = 0;
      this.globalAnimTime = 0;

      // Barrier phase state
      this.phaseIndex = 0;
      this.phaseTimer = 4.0;
      this.phaseDuration = 4.0;

      // Active level entities
      this.emitters = [];
      this.mirrors = [];
      this.collectors = [];
      this.barriers = [];
      this.anodes = [];
      this.walls = [];
      this.beamSegments = [];
      this.beamHitPoints = [];
      this.particles = [];
      this.tapRipples = [];

      this.hoveredMirrorId = null;
      this.screenShake = 0;
      this.toastTimer = null;

      // Ambient background motes
      this.bgMotes = Array.from({ length: 42 }, () => ({
        x: Math.random(),
        y: Math.random(),
        r: 1 + Math.random() * 2.2,
        vy: -0.015 - Math.random() * 0.025,
        alpha: 0.15 + Math.random() * 0.45,
        gold: Math.random() > 0.65
      }));

      this.lastFrameTime = performance.now();

      this.bindEvents();
      this.syncSoundUI();
      this.syncMenuUI();
      this.resizeCanvases();
      this.loop(this.lastFrameTime);
    }

    // ==================== EVENT BINDING ====================
    bindEvents() {
      // Unlock audio on first gesture
      const unlockAudio = () => {
        this.sound.init();
        if (this.state === 'PLAYING' && !this.sound.muted) {
          this.sound.startMusic();
        }
      };
      window.addEventListener('pointerdown', unlockAudio, { passive: true });
      window.addEventListener('keydown', unlockAudio, { passive: true });

      // Menu buttons
      this.el.playBtn.addEventListener('click', () => {
        this.runScore = 0;
        const startIdx = Math.min(LEVELS.length - 1, Math.max(0, this.save.unlockedLevel - 1));
        this.startLevel(startIdx, true);
      });

      this.el.levelSelectBtn.addEventListener('click', () => {
        this.renderLevelSelect();
        this.showScreen('levels');
      });

      this.el.howToPlayBtn.addEventListener('click', () => this.showScreen('howto'));
      this.el.levelBackBtn.addEventListener('click', () => this.showScreen('menu'));
      this.el.howToBackBtn.addEventListener('click', () => this.showScreen('menu'));

      this.el.howToPlayStartBtn.addEventListener('click', () => {
        this.runScore = 0;
        const startIdx = Math.min(LEVELS.length - 1, Math.max(0, this.save.unlockedLevel - 1));
        this.startLevel(startIdx, true);
      });

      this.el.resetProgressBtn.addEventListener('click', () => {
        this.save.highScore = 0;
        this.save.unlockedLevel = 1;
        this.save.completedLevels = {};
        writeSaveData(this.save);
        this.syncMenuUI();
        this.renderLevelSelect();
      });

      // Sound toggles
      const toggleSound = () => {
        this.sound.setMuted(!this.sound.muted);
        this.save.muted = this.sound.muted;
        writeSaveData(this.save);
        this.syncSoundUI();
        if (!this.sound.muted && this.state === 'PLAYING') {
          this.sound.startMusic();
        }
      };
      this.el.menuSoundBtn.addEventListener('click', toggleSound);
      this.el.gameSoundBtn.addEventListener('click', toggleSound);
      this.el.pauseSoundBtn.addEventListener('click', toggleSound);

      // Gameplay HUD buttons
      this.el.pauseBtn.addEventListener('click', () => this.togglePause());
      this.el.restartBtn.addEventListener('click', () => this.restartLevel());

      // Pause overlay buttons
      this.el.resumeBtn.addEventListener('click', () => this.resumeGame());
      this.el.pauseRestartBtn.addEventListener('click', () => {
        this.hideOverlays();
        this.restartLevel();
      });
      this.el.pauseLevelsBtn.addEventListener('click', () => {
        this.returnToMenu();
        this.renderLevelSelect();
        this.showScreen('levels');
      });
      this.el.pauseMenuBtn.addEventListener('click', () => this.returnToMenu());

      // Victory overlay buttons
      this.el.nextLevelBtn.addEventListener('click', () => this.advanceToNextLevel());
      this.el.victoryReplayBtn.addEventListener('click', () => {
        this.hideOverlays();
        this.runScore = this.levelStartScore;
        this.startLevel(this.currentLevelIndex, false);
      });
      this.el.victoryMenuBtn.addEventListener('click', () => this.returnToMenu());

      // Game over overlay buttons
      this.el.retryBtn.addEventListener('click', () => {
        this.hideOverlays();
        this.runScore = this.levelStartScore;
        this.startLevel(this.currentLevelIndex, false);
      });
      this.el.gameOverMenuBtn.addEventListener('click', () => this.returnToMenu());

      // Canvas pointer interaction (Mouse + Touch unified)
      this.el.gameCanvas.addEventListener('pointerdown', (e) => {
        if (this.state !== 'PLAYING') return;
        e.preventDefault();
        const pos = this.clientToLogical(e.clientX, e.clientY);
        this.handleCanvasTap(pos.x, pos.y);
      });

      this.el.gameCanvas.addEventListener('pointermove', (e) => {
        if (this.state !== 'PLAYING') {
          this.hoveredMirrorId = null;
          return;
        }
        const pos = this.clientToLogical(e.clientX, e.clientY);
        const mirror = this.findMirrorAt(pos.x, pos.y);
        this.hoveredMirrorId = mirror ? mirror.id : null;
        this.el.gameCanvas.style.cursor = mirror ? 'pointer' : 'default';
      });

      this.el.gameCanvas.addEventListener('pointerleave', () => {
        this.hoveredMirrorId = null;
      });

      // Prevent accidental scroll/pinch inside gameplay stage on touch devices
      this.el.stageWrapper.addEventListener(
        'touchstart',
        (e) => {
          if (this.state === 'PLAYING') e.preventDefault();
        },
        { passive: false }
      );
      this.el.stageWrapper.addEventListener(
        'touchmove',
        (e) => {
          if (this.state === 'PLAYING') e.preventDefault();
        },
        { passive: false }
      );

      // Desktop keyboard shortcuts
      window.addEventListener('keydown', (e) => {
        if (e.repeat) return;
        const key = e.key.toLowerCase();

        if (key === 'm') {
          toggleSound();
          return;
        }

        if (key === 'p' || key === 'escape') {
          if (this.state === 'PLAYING') {
            this.pauseGame();
          } else if (this.state === 'PAUSED') {
            this.resumeGame();
          }
          return;
        }

        if (key === 'r') {
          if (this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'GAMEOVER') {
            this.hideOverlays();
            this.restartLevel();
          }
          return;
        }

        if (key === 'n') {
          if (this.state === 'VICTORY') {
            this.advanceToNextLevel();
          } else if (
            this.state === 'PLAYING' &&
            this.currentLevelIndex + 1 < this.save.unlockedLevel &&
            this.currentLevelIndex + 1 < LEVELS.length
          ) {
            this.startLevel(this.currentLevelIndex + 1, false);
          }
        }
      });

      // Resize & orientation handling
      window.addEventListener('resize', () => this.resizeCanvases());
      window.addEventListener('orientationchange', () => {
        setTimeout(() => this.resizeCanvases(), 120);
      });

      // Pause cleanly when browser tab becomes hidden
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && this.state === 'PLAYING') {
          this.pauseGame();
        }
      });
      window.addEventListener('blur', () => {
        if (this.state === 'PLAYING') {
          this.pauseGame();
        }
      });
    }

    // ==================== SCREEN & UI MANAGEMENT ====================
    showScreen(name) {
      Object.entries(this.el.screens).forEach(([key, node]) => {
        node.classList.toggle('active', key === name);
      });
      if (name === 'game') {
        this.resizeCanvases();
        requestAnimationFrame(() => this.resizeCanvases());
      }
      if (name === 'menu') {
        this.syncMenuUI();
      }
    }

    hideOverlays() {
      Object.values(this.el.overlays).forEach((ov) => ov.classList.remove('active'));
    }

    syncMenuUI() {
      this.el.menuHighScore.textContent = String(this.save.highScore);
      const nextLvl = Math.min(LEVELS.length, Math.max(1, this.save.unlockedLevel));
      this.el.playBtnLabel.textContent = nextLvl > 1 ? `CONTINUE (CHAMBER ${nextLvl})` : 'PLAY LABORATORY';
    }

    syncSoundUI() {
      const on = !this.sound.muted;
      this.el.menuSoundState.textContent = on ? 'ON' : 'OFF';
      this.el.pauseSoundState.textContent = on ? 'ON' : 'OFF';
      const icon = on ? '&#128266;' : '&#128263;';
      this.el.menuSoundIcon.innerHTML = icon;
      this.el.gameSoundIcon.innerHTML = icon;
    }

    renderLevelSelect() {
      const grid = this.el.levelGrid;
      grid.innerHTML = '';

      LEVELS.forEach((lvl, idx) => {
        const unlocked = lvl.id <= this.save.unlockedLevel;
        const best = this.save.completedLevels[lvl.id];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'level-tile' + (best ? ' completed' : '') + (!unlocked ? ' locked' : '');
        btn.disabled = !unlocked;
        btn.setAttribute('role', 'listitem');

        const statusLabel = !unlocked
          ? 'LOCKED'
          : best
            ? `CLEARED • ${best} pts`
            : 'UNLOCKED';

        btn.innerHTML = `
          <span class="level-tile-num">${String(lvl.id).padStart(2, '0')}</span>
          <span class="level-tile-name">${lvl.name}</span>
          <span class="level-tile-meta">${statusLabel}</span>
        `;

        if (unlocked) {
          btn.addEventListener('click', () => {
            this.runScore = 0;
            this.startLevel(idx, true);
          });
        }
        grid.appendChild(btn);
      });
    }

    showToast(message) {
      const banner = this.el.toastBanner;
      banner.textContent = message;
      banner.classList.add('visible');
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        banner.classList.remove('visible');
      }, 2200);
    }

    // ==================== LEVEL LIFECYCLE ====================
    startLevel(levelIdx, resetCampaignScore = false) {
      this.currentLevelIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIdx));
      if (resetCampaignScore) {
        this.runScore = 0;
      }
      this.levelStartScore = this.runScore;

      const def = LEVELS[this.currentLevelIndex];

      this.lives = INITIAL_LIVES;
      this.hadOverheat = false;
      this.timeRemaining = def.energyTime;
      this.elapsedTime = 0;
      this.phaseIndex = 0;
      this.phaseDuration = def.phaseDuration || 4.0;
      this.phaseTimer = this.phaseDuration;
      this.screenShake = 0;
      this.particles = [];
      this.tapRipples = [];

      // Instantiate emitters
      this.emitters = def.emitters.map((em, i) => {
        const p = pt(em.col, em.row);
        const len = Math.hypot(em.dx, em.dy) || 1;
        return { id: i, x: p.x, y: p.y, dx: em.dx / len, dy: em.dy / len };
      });

      // Instantiate mirrors
      this.mirrors = def.mirrors.map((m, i) => {
        const p = pt(m.col, m.row);
        return {
          id: i,
          x: p.x,
          y: p.y,
          targetAngleDeg: m.angleDeg,
          displayAngleRad: (m.angleDeg * Math.PI) / 180,
          hitThisFrame: false
        };
      });

      // Instantiate collectors (supports stationary 1-point or multi-waypoint rails)
      this.collectors = def.collectors.map((c, i) => {
        const waypoints = c.track.map(([col, row]) => pt(col, row));
        return {
          id: i,
          waypoints,
          segmentIndex: 0,
          direction: 1,
          progressOnSeg: 0,
          x: waypoints[0].x,
          y: waypoints[0].y,
          speed: c.speed || 0,
          requiredDuration: c.requiredDuration || 2.5,
          charge: 0,
          activated: false,
          illuminated: false,
          wasIlluminated: false
        };
      });

      // Instantiate barriers
      this.barriers = def.barriers.map((b, i) => {
        const p = pt(b.col, b.row);
        return {
          id: i,
          x: p.x,
          y: p.y,
          orientation: b.orientation,
          color: b.color
        };
      });

      // Instantiate anodes
      this.anodes = def.anodes.map((a, i) => {
        const p = pt(a.col, a.row);
        return {
          id: i,
          x: p.x,
          y: p.y,
          heatRate: a.heatRate || 35,
          coolRate: 24,
          temperature: 0,
          cooldownGrace: 0,
          hitThisFrame: false
        };
      });

      // Walls
      this.walls = def.walls.map((w) => ({ ...w }));

      this.hideOverlays();
      this.showScreen('game');
      this.state = 'PLAYING';
      this.el.levelObjectiveTip.textContent = def.tip;
      this.traceBeams();
      this.updateHUD();
      this.sound.startMusic();
      this.showToast(`CHAMBER ${String(def.id).padStart(2, '0')}: ${def.name.toUpperCase()}`);
    }

    restartLevel() {
      this.runScore = this.levelStartScore;
      this.startLevel(this.currentLevelIndex, false);
    }

    pauseGame() {
      if (this.state !== 'PLAYING') return;
      this.state = 'PAUSED';
      this.sound.stopMusic();
      const def = LEVELS[this.currentLevelIndex];
      this.el.pauseLevelInfo.textContent = `Chamber ${def.id} — ${def.name}`;
      this.el.overlays.pause.classList.add('active');
    }

    resumeGame() {
      if (this.state !== 'PAUSED') return;
      this.hideOverlays();
      this.state = 'PLAYING';
      this.lastFrameTime = performance.now();
      this.sound.startMusic();
    }

    togglePause() {
      if (this.state === 'PLAYING') this.pauseGame();
      else if (this.state === 'PAUSED') this.resumeGame();
    }

    returnToMenu() {
      this.state = 'MENU';
      this.sound.stopMusic();
      this.hideOverlays();
      this.showScreen('menu');
    }

    advanceToNextLevel() {
      this.hideOverlays();
      if (this.currentLevelIndex + 1 < LEVELS.length) {
        this.startLevel(this.currentLevelIndex + 1, false);
      } else {
        this.runScore = 0;
        this.startLevel(0, true);
      }
    }

    // ==================== INPUT & MIRROR ROTATION ====================
    resizeCanvases() {
      // Background canvas
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.el.bgCanvas.width = Math.floor(window.innerWidth * dpr);
      this.el.bgCanvas.height = Math.floor(window.innerHeight * dpr);
      this.bgCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Game canvas responsive sizing inside stageWrapper
      const wrapper = this.el.stageWrapper;
      if (!wrapper) return;
      const rect = wrapper.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const targetRatio = LOGICAL_WIDTH / LOGICAL_HEIGHT;
      let cssW = rect.width;
      let cssH = cssW / targetRatio;
      if (cssH > rect.height) {
        cssH = rect.height;
        cssW = cssH * targetRatio;
      }

      this.el.gameCanvas.style.width = `${Math.floor(cssW)}px`;
      this.el.gameCanvas.style.height = `${Math.floor(cssH)}px`;
      this.el.gameCanvas.width = Math.floor(cssW * dpr);
      this.el.gameCanvas.height = Math.floor(cssH * dpr);

      const scaleX = this.el.gameCanvas.width / LOGICAL_WIDTH;
      const scaleY = this.el.gameCanvas.height / LOGICAL_HEIGHT;
      this.ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    }

    clientToLogical(clientX, clientY) {
      const rect = this.el.gameCanvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
        y: ((clientY - rect.top) / rect.height) * LOGICAL_HEIGHT
      };
    }

    findMirrorAt(x, y) {
      let best = null;
      let bestDist = MIRROR_HIT_RADIUS;
      for (const m of this.mirrors) {
        const d = Math.hypot(x - m.x, y - m.y);
        if (d <= bestDist) {
          bestDist = d;
          best = m;
        }
      }
      return best;
    }

    handleCanvasTap(x, y) {
      const mirror = this.findMirrorAt(x, y);
      if (!mirror) return;

      mirror.targetAngleDeg += 45;
      this.sound.playMirrorRotate();
      this.tapRipples.push({ x: mirror.x, y: mirror.y, r: 16, alpha: 0.9 });
      this.spawnParticles(mirror.x, mirror.y, '#00e5ff', 8, 95);
      this.traceBeams();
    }

    // ==================== SIMULATION & RAY-TRACING ====================
    update(dt, nowMs) {
      this.globalAnimTime += dt;
      this.updateBackgroundMotes(dt);

      if (this.state !== 'PLAYING') return;

      // Energy timer
      this.elapsedTime += dt;
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        this.triggerGameOver('Laboratory energy reserves depleted before charging all collectors.');
        return;
      }

      // Barrier phase cycling (only tick & announce if level contains barriers)
      if (this.barriers.length > 0) {
        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          this.phaseTimer += this.phaseDuration;
          this.phaseIndex = (this.phaseIndex + 1) % PHASES.length;
          this.sound.playBarrierSwitch(PHASES[this.phaseIndex]);
        }
      }

      // Smooth mirror rotation interpolation
      for (const m of this.mirrors) {
        const targetRad = (m.targetAngleDeg * Math.PI) / 180;
        const diff = targetRad - m.displayAngleRad;
        if (Math.abs(diff) < 0.005) {
          m.displayAngleRad = targetRad;
        } else {
          m.displayAngleRad += diff * Math.min(1, dt * 18);
        }
      }

      // Move collectors along their tracks
      for (const col of this.collectors) {
        this.updateCollectorMovement(col, dt);
      }

      // Trace light beams through current geometry
      this.traceBeams();

      // Update collector illumination & charging
      let newlyActivatedAll = true;
      for (const col of this.collectors) {
        if (col.illuminated && !col.wasIlluminated && !col.activated) {
          this.sound.playBeamHitCollector();
        }
        col.wasIlluminated = col.illuminated;

        if (!col.activated) {
          if (col.illuminated) {
            col.charge = Math.min(col.requiredDuration, col.charge + dt);
            if (Math.random() < 0.35) {
              this.spawnParticles(col.x, col.y, '#ffd24a', 1, 55);
            }
            if (col.charge >= col.requiredDuration) {
              col.activated = true;
              this.runScore += SCORE_RULES.COLLECTOR_ACTIVE;
              this.updateHighScore();
              this.sound.playCollectorActivated();
              this.spawnParticles(col.x, col.y, '#2ee69d', 22, 160);
              this.showToast(`COLLECTOR CHARGED (+${SCORE_RULES.COLLECTOR_ACTIVE} PTS)`);
            }
          } else if (col.charge > 0) {
            // Gentle decay while off-beam before locking in
            col.charge = Math.max(0, col.charge - dt * 0.12);
          }
        }
        if (!col.activated) {
          newlyActivatedAll = false;
        }
      }

      // Update glass anodes temperature
      for (const anode of this.anodes) {
        if (anode.cooldownGrace > 0) {
          anode.cooldownGrace = Math.max(0, anode.cooldownGrace - dt);
        }
        if (anode.hitThisFrame && anode.cooldownGrace <= 0) {
          anode.temperature = Math.min(100, anode.temperature + anode.heatRate * dt);
          if (Math.random() < 0.45) {
            this.spawnParticles(anode.x, anode.y, '#ff5c78', 1, 70);
          }
          if (anode.temperature >= 70) {
            this.sound.playAnodeWarn(nowMs);
          }
          if (anode.temperature >= 100) {
            this.handleAnodeOverheat(anode);
            if (this.state !== 'PLAYING') return;
          }
        } else {
          anode.temperature = Math.max(0, anode.temperature - anode.coolRate * dt);
        }
      }

      // Ambient mirror reflection sparks
      for (const hit of this.beamHitPoints) {
        if (hit.kind === 'mirror' && Math.random() < 0.22) {
          this.spawnParticles(hit.x, hit.y, '#ffd24a', 1, 45);
        } else if (hit.kind === 'barrier' && Math.random() < 0.28) {
          this.spawnParticles(hit.x, hit.y, hit.color, 1, 55);
        }
      }

      // Update particles & ripples
      this.updateParticles(dt);

      if (this.screenShake > 0) {
        this.screenShake = Math.max(0, this.screenShake - dt * 28);
      }

      // Check win condition
      if (newlyActivatedAll && this.collectors.length > 0) {
        this.triggerVictory();
        return;
      }

      this.updateHUD();
    }

    updateCollectorMovement(col, dt) {
      if (col.waypoints.length < 2 || col.speed <= 0) return;

      const a = col.waypoints[col.segmentIndex];
      const b = col.waypoints[col.segmentIndex + 1];
      const segLen = Math.hypot(b.x - a.x, b.y - a.y);
      if (segLen < 1) return;

      col.progressOnSeg += (col.speed * dt * col.direction) / segLen;

      if (col.progressOnSeg >= 1) {
        if (col.segmentIndex + 1 < col.waypoints.length - 1) {
          col.segmentIndex += 1;
          col.progressOnSeg = 0;
        } else {
          col.progressOnSeg = 1;
          col.direction = -1;
        }
      } else if (col.progressOnSeg <= 0) {
        if (col.segmentIndex > 0) {
          col.segmentIndex -= 1;
          col.progressOnSeg = 1;
        } else {
          col.progressOnSeg = 0;
          col.direction = 1;
        }
      }

      const p1 = col.waypoints[col.segmentIndex];
      const p2 = col.waypoints[col.segmentIndex + 1];
      col.x = p1.x + (p2.x - p1.x) * col.progressOnSeg;
      col.y = p1.y + (p2.y - p1.y) * col.progressOnSeg;
    }

    traceBeams() {
      this.beamSegments = [];
      this.beamHitPoints = [];

      for (const m of this.mirrors) m.hitThisFrame = false;
      for (const c of this.collectors) c.illuminated = false;
      for (const a of this.anodes) a.hitThisFrame = false;

      const currentPhase = PHASES[this.phaseIndex];

      for (const emitter of this.emitters) {
        let ox = emitter.x;
        let oy = emitter.y;
        let dx = emitter.dx;
        let dy = emitter.dy;
        let lastMirrorId = -1;

        for (let bounce = 0; bounce < MAX_BOUNCES; bounce++) {
          let closest = null;

          const consider = (hit) => {
            if (!hit) return;
            if (!closest || hit.t < closest.t) {
              closest = hit;
            }
          };

          // 1. Lab boundary
          const boundHit = intersectRayRect(
            ox,
            oy,
            dx,
            dy,
            LAB_MARGIN,
            LAB_MARGIN,
            LOGICAL_WIDTH - LAB_MARGIN * 2,
            LOGICAL_HEIGHT - LAB_MARGIN * 2
          );
          if (boundHit) {
            consider({ ...boundHit, kind: 'wall' });
          }

          // 2. Bulkhead walls
          for (const w of this.walls) {
            const wh = intersectRayRect(ox, oy, dx, dy, w.x, w.y, w.w, w.h);
            if (wh) consider({ ...wh, kind: 'wall' });
          }

          // 3. Closed color-coded barriers
          for (const b of this.barriers) {
            if (b.color !== currentPhase) continue; // Open during other 2 phases
            const seg = getBarrierEndpoints(b);
            const bh = intersectRaySegment(ox, oy, dx, dy, seg.x1, seg.y1, seg.x2, seg.y2);
            if (bh) {
              consider({ ...bh, kind: 'barrier', color: PHASE_COLORS[b.color].main });
            }
          }

          // 4. Glass anodes
          for (const a of this.anodes) {
            const ah = intersectRayCircle(ox, oy, dx, dy, a.x, a.y, ANODE_RADIUS);
            if (ah) {
              consider({ ...ah, kind: 'anode', anode: a });
            }
          }

          // 5. Solar collectors
          for (const c of this.collectors) {
            const ch = intersectRayCircle(ox, oy, dx, dy, c.x, c.y, COLLECTOR_RADIUS);
            if (ch) {
              consider({ ...ch, kind: 'collector', collector: c });
            }
          }

          // 6. Heliostat mirrors
          for (const m of this.mirrors) {
            if (m.id === lastMirrorId) continue;
            const rad = (m.targetAngleDeg * Math.PI) / 180;
            const tx = Math.cos(rad);
            const ty = Math.sin(rad);
            const nx = -ty;
            const ny = tx;

            // Parallel/edge-on rays pass cleanly over thin mirror plate
            const dotN = dx * nx + dy * ny;
            if (Math.abs(dotN) < 0.08) continue;

            const half = MIRROR_LENGTH * 0.5;
            const mh = intersectRaySegment(
              ox,
              oy,
              dx,
              dy,
              m.x - tx * half,
              m.y - ty * half,
              m.x + tx * half,
              m.y + ty * half
            );
            if (mh) {
              consider({ ...mh, kind: 'mirror', mirror: m, nx, ny, dotN });
            }
          }

          if (!closest) break;

          this.beamSegments.push({ x1: ox, y1: oy, x2: closest.x, y2: closest.y, dx, dy });

          if (closest.kind === 'mirror') {
            closest.mirror.hitThisFrame = true;
            // Specular reflection R = D - 2(D·N)N
            const rx = dx - 2 * closest.dotN * closest.nx;
            const ry = dy - 2 * closest.dotN * closest.ny;
            const rLen = Math.hypot(rx, ry) || 1;
            const ndx = rx / rLen;
            const ndy = ry / rLen;

            this.beamHitPoints.push({
              x: closest.x,
              y: closest.y,
              kind: 'mirror',
              rx: ndx,
              ry: ndy
            });

            ox = closest.x;
            oy = closest.y;
            dx = ndx;
            dy = ndy;
            lastMirrorId = closest.mirror.id;
          } else if (closest.kind === 'collector') {
            closest.collector.illuminated = true;
            this.beamHitPoints.push({ x: closest.x, y: closest.y, kind: 'collector' });
            break;
          } else if (closest.kind === 'anode') {
            closest.anode.hitThisFrame = true;
            this.beamHitPoints.push({ x: closest.x, y: closest.y, kind: 'anode' });
            break;
          } else if (closest.kind === 'barrier') {
            this.beamHitPoints.push({ x: closest.x, y: closest.y, kind: 'barrier', color: closest.color });
            break;
          } else {
            this.beamHitPoints.push({ x: closest.x, y: closest.y, kind: 'wall' });
            break;
          }
        }
      }
    }

    handleAnodeOverheat(anode) {
      this.lives -= 1;
      this.hadOverheat = true;
      this.runScore = Math.max(0, this.runScore - SCORE_RULES.LIFE_PENALTY);
      this.screenShake = 14;
      this.sound.playOverheat();
      this.spawnParticles(anode.x, anode.y, '#ff3b5c', 28, 210);

      // Reset all anodes and grant brief thermal recovery window
      for (const a of this.anodes) {
        a.temperature = 0;
        a.cooldownGrace = 1.6;
      }

      if (this.lives <= 0) {
        this.updateHUD();
        this.triggerGameOver('Glass anode thermal overload depleted all laboratory lives.');
      } else {
        this.showToast(`ANODE OVERHEAT! -1 LIFE (-${SCORE_RULES.LIFE_PENALTY} PTS)`);
        this.updateHUD();
      }
    }

    updateHighScore() {
      if (this.runScore > this.save.highScore) {
        this.save.highScore = this.runScore;
        writeSaveData(this.save);
      }
    }

    triggerVictory() {
      this.state = 'VICTORY';
      this.sound.stopMusic();
      this.sound.playVictory();

      const def = LEVELS[this.currentLevelIndex];
      const baseBonus = SCORE_RULES.LEVEL_COMPLETE;
      const timeBonus = this.timeRemaining > 0 ? SCORE_RULES.TIME_BONUS : 0;
      const noOverheatBonus = this.hadOverheat ? 0 : SCORE_RULES.NO_OVERHEAT_BONUS;
      const levelBonusTotal = baseBonus + timeBonus + noOverheatBonus;

      this.runScore += levelBonusTotal;
      const levelEarned = this.runScore - this.levelStartScore;

      // Save progression
      if (def.id >= this.save.unlockedLevel && def.id < LEVELS.length) {
        this.save.unlockedLevel = def.id + 1;
      }
      const prevBest = this.save.completedLevels[def.id] || 0;
      if (levelEarned > prevBest) {
        this.save.completedLevels[def.id] = levelEarned;
      }
      this.updateHighScore();
      writeSaveData(this.save);

      // Populate Victory UI
      const isFinal = this.currentLevelIndex === LEVELS.length - 1;
      this.el.victorySubtitle.textContent = isFinal
        ? 'All 10 Heliostat Vacuum Chambers stabilized!'
        : `Chamber ${def.id} (${def.name}) stabilized.`;
      this.el.victoryEnergy.textContent = `${this.collectors.length}/${this.collectors.length} (100%)`;
      this.el.victoryTime.textContent = `${this.elapsedTime.toFixed(1)}s`;
      this.el.victoryLevelBonus.textContent = `+${levelBonusTotal}`;
      this.el.victoryTotalScore.textContent = String(this.runScore);

      const tags = [`Clear +${baseBonus}`, `Time Limit +${timeBonus}`];
      if (noOverheatBonus > 0) tags.push(`Zero Overheat +${noOverheatBonus}`);
      this.el.victoryBreakdown.innerHTML = tags.map((t) => `<span class="bonus-tag">${t}</span>`).join('');

      this.el.nextLevelBtn.innerHTML = isFinal ? 'PLAY AGAIN FROM 01 &#9654;' : 'NEXT LEVEL &#9654;';
      this.el.overlays.victory.classList.add('active');
      this.updateHUD();
    }

    triggerGameOver(reason) {
      this.state = 'GAMEOVER';
      this.sound.stopMusic();
      this.sound.playGameOver();
      this.updateHighScore();
      writeSaveData(this.save);

      this.el.gameOverReason.textContent = reason;
      this.el.gameOverScore.textContent = String(this.runScore);
      this.el.gameOverHighScore.textContent = String(this.save.highScore);
      this.el.overlays.gameover.classList.add('active');
    }

    // ==================== HUD UPDATE ====================
    updateHUD() {
      const def = LEVELS[this.currentLevelIndex];
      this.el.hudLevel.textContent = `${String(def.id).padStart(2, '0')} / ${LEVELS.length}`;
      this.el.hudLevelName.textContent = def.name;
      this.el.hudScore.textContent = String(this.runScore);

      // Lives
      let livesHTML = '';
      for (let i = 0; i < INITIAL_LIVES; i++) {
        livesHTML += `<span class="life-core${i < this.lives ? '' : ' lost'}"></span>`;
      }
      this.el.hudLives.innerHTML = livesHTML;

      // Energy timer
      this.el.hudTimer.textContent = `${this.timeRemaining.toFixed(1)}s`;
      this.el.hudTimer.classList.toggle('warning', this.timeRemaining <= 10);

      // Barrier phase
      const pill = this.el.hudPhasePill;
      pill.className = 'phase-pill';
      if (this.barriers.length === 0) {
        pill.classList.add('phase-standby');
        this.el.hudPhaseText.textContent = 'STANDBY';
        this.el.hudPhaseTimer.textContent = '';
      } else {
        const p = PHASES[this.phaseIndex];
        pill.classList.add(`phase-${p}`);
        this.el.hudPhaseText.textContent = PHASE_COLORS[p].label;
        this.el.hudPhaseTimer.textContent = `${this.phaseTimer.toFixed(1)}s`;
      }

      // Anode peak temperature
      let peakTemp = 0;
      for (const a of this.anodes) {
        if (a.temperature > peakTemp) peakTemp = a.temperature;
      }
      const roundedTemp = Math.round(peakTemp);
      this.el.hudTempPercent.textContent = `${roundedTemp}%`;
      this.el.hudTempFill.style.width = `${roundedTemp}%`;

      // Collector pills
      this.el.hudCollectors.innerHTML = this.collectors
        .map((c, idx) => {
          const pct = Math.min(100, Math.round((c.charge / c.requiredDuration) * 100));
          const cls = c.activated ? 'active' : c.illuminated ? 'lit' : '';
          return `<span class="collector-pill ${cls}">C${idx + 1}: ${c.activated ? 'OK' : pct + '%'}</span>`;
        })
        .join('');
    }

    // ==================== PARTICLES ====================
    spawnParticles(x, y, color, count, speed) {
      if (this.particles.length > 180) return;
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.3 + Math.random() * 0.7) * speed;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          size: 1.5 + Math.random() * 2.5,
          color
        });
      }
    }

    updateParticles(dt) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }

      for (let i = this.tapRipples.length - 1; i >= 0; i--) {
        const r = this.tapRipples[i];
        r.r += dt * 110;
        r.alpha -= dt * 2.4;
        if (r.alpha <= 0) {
          this.tapRipples.splice(i, 1);
        }
      }
    }

    updateBackgroundMotes(dt) {
      for (const m of this.bgMotes) {
        m.y += m.vy * dt;
        if (m.y < -0.02) {
          m.y = 1.02;
          m.x = Math.random();
        }
      }
    }

    // ==================== RENDERING ====================
    renderBackground() {
      const ctx = this.bgCtx;
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.clearRect(0, 0, w, h);

      for (const m of this.bgMotes) {
        ctx.fillStyle = m.gold
          ? `rgba(255, 210, 74, ${m.alpha})`
          : `rgba(0, 229, 255, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    renderGame() {
      const ctx = this.ctx;
      ctx.save();
      ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      if (this.screenShake > 0) {
        const sx = (Math.random() - 0.5) * this.screenShake;
        const sy = (Math.random() - 0.5) * this.screenShake;
        ctx.translate(sx, sy);
      }

      this.drawLabEnvironment(ctx);
      this.drawCollectorTracks(ctx);
      this.drawWalls(ctx);
      this.drawBarriers(ctx);
      this.drawLightBeams(ctx);
      this.drawAnodes(ctx);
      this.drawCollectors(ctx);
      this.drawEmitters(ctx);
      this.drawMirrors(ctx);
      this.drawParticles(ctx);

      ctx.restore();
    }

    drawLabEnvironment(ctx) {
      // Deep laboratory floor gradient
      const bg = ctx.createRadialGradient(
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        60,
        LOGICAL_WIDTH * 0.5,
        LOGICAL_HEIGHT * 0.5,
        620
      );
      bg.addColorStop(0, '#0a1730');
      bg.addColorStop(1, '#040914');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      // Blueprint grid
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = CELL_SIZE; x < LOGICAL_WIDTH; x += CELL_SIZE) {
        ctx.moveTo(x, LAB_MARGIN);
        ctx.lineTo(x, LOGICAL_HEIGHT - LAB_MARGIN);
      }
      for (let y = CELL_SIZE; y < LOGICAL_HEIGHT; y += CELL_SIZE) {
        ctx.moveTo(LAB_MARGIN, y);
        ctx.lineTo(LOGICAL_WIDTH - LAB_MARGIN, y);
      }
      ctx.stroke();

      // Subtle vacuum tube frame & glass sheen around chamber
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(
        LAB_MARGIN,
        LAB_MARGIN,
        LOGICAL_WIDTH - LAB_MARGIN * 2,
        LOGICAL_HEIGHT - LAB_MARGIN * 2
      );

      // Outer glass tube corner brackets
      const corners = [
        [LAB_MARGIN, LAB_MARGIN, 1, 1],
        [LOGICAL_WIDTH - LAB_MARGIN, LAB_MARGIN, -1, 1],
        [LAB_MARGIN, LOGICAL_HEIGHT - LAB_MARGIN, 1, -1],
        [LOGICAL_WIDTH - LAB_MARGIN, LOGICAL_HEIGHT - LAB_MARGIN, -1, -1]
      ];
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 3;
      for (const [cx, cy, sx, sy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + sy * 22);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + sx * 22, cy);
        ctx.stroke();
      }
    }

    drawCollectorTracks(ctx) {
      for (const col of this.collectors) {
        if (col.waypoints.length < 2) continue;

        ctx.save();
        // Vacuum rail conduit
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.24)';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(col.waypoints[0].x, col.waypoints[0].y);
        for (let i = 1; i < col.waypoints.length; i++) {
          ctx.lineTo(col.waypoints[i].x, col.waypoints[i].y);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(0, 229, 255, 0.65)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Rail anchor nodes
        for (const wp of col.waypoints) {
          ctx.fillStyle = '#0d223f';
          ctx.strokeStyle = '#00e5ff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(wp.x, wp.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawWalls(ctx) {
      for (const w of this.walls) {
        ctx.save();
        const grad = ctx.createLinearGradient(w.x, w.y, w.x + w.w, w.y + w.h);
        grad.addColorStop(0, '#182842');
        grad.addColorStop(1, '#0d1729');
        ctx.fillStyle = grad;
        ctx.strokeStyle = 'rgba(130, 175, 225, 0.38)';
        ctx.lineWidth = 2;

        drawRoundRect(ctx, w.x, w.y, w.w, w.h, 8);
        ctx.fill();
        ctx.stroke();

        // Inner panel bevel
        ctx.strokeStyle = 'rgba(0, 229, 255, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(w.x + 5, w.y + 5, Math.max(0, w.w - 10), Math.max(0, w.h - 10));
        ctx.restore();
      }
    }

    drawBarriers(ctx) {
      const currentPhase = PHASES[this.phaseIndex];
      for (const b of this.barriers) {
        const seg = getBarrierEndpoints(b);
        const palette = PHASE_COLORS[b.color];
        const isClosed = b.color === currentPhase;

        ctx.save();
        if (isClosed) {
          ctx.shadowColor = palette.main;
          ctx.shadowBlur = 18;
          ctx.strokeStyle = palette.main;
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();

          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
        } else {
          ctx.strokeStyle = palette.glow;
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 7]);
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1);
          ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Emitter pylons at both ends
        for (const [px, py] of [
          [seg.x1, seg.y1],
          [seg.x2, seg.y2]
        ]) {
          ctx.shadowBlur = 0;
          ctx.fillStyle = '#13223b';
          ctx.strokeStyle = palette.main;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(px, py, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    drawLightBeams(ctx) {
      if (this.beamSegments.length === 0) return;

      ctx.save();
      ctx.lineCap = 'round';

      // Outer glowing tungsten halo
      ctx.shadowColor = 'rgba(255, 200, 50, 0.85)';
      ctx.shadowBlur = 22;
      ctx.strokeStyle = 'rgba(255, 205, 60, 0.34)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      for (const s of this.beamSegments) {
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();

      // Mid gold beam
      ctx.shadowBlur = 10;
      ctx.strokeStyle = '#ffd24a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (const s of this.beamSegments) {
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();

      // White-hot filament core
      ctx.shadowBlur = 0;
      ctx.strokeStyle = '#fff9de';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const s of this.beamSegments) {
        ctx.moveTo(s.x1, s.y1);
        ctx.lineTo(s.x2, s.y2);
      }
      ctx.stroke();

      // Directional photon pulses showing beam flow direction
      const pulseSpacing = 44;
      const offset = (this.globalAnimTime * 130) % pulseSpacing;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;

      for (const s of this.beamSegments) {
        const len = Math.hypot(s.x2 - s.x1, s.y2 - s.y1);
        const angle = Math.atan2(s.dy, s.dx);
        for (let d = offset; d < len - 10; d += pulseSpacing) {
          const px = s.x1 + s.dx * d;
          const py = s.y1 + s.dy * d;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(-5, -4);
          ctx.lineTo(3, 0);
          ctx.lineTo(-5, 4);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Impact flares
      for (const hit of this.beamHitPoints) {
        const glowColor = hit.kind === 'barrier' ? hit.color : hit.kind === 'anode' ? '#ff3b5c' : '#ffd24a';
        ctx.fillStyle = glowColor;
        ctx.beginPath();
        ctx.arc(hit.x, hit.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    drawEmitters(ctx) {
      for (const em of this.emitters) {
        ctx.save();
        ctx.translate(em.x, em.y);
        ctx.rotate(Math.atan2(em.dy, em.dx));

        // Glass vacuum housing
        ctx.fillStyle = 'rgba(18, 36, 66, 0.9)';
        ctx.strokeStyle = '#00e5ff';
        ctx.lineWidth = 2;
        drawRoundRect(ctx, -24, -18, 44, 36, 12);
        ctx.fill();
        ctx.stroke();

        // Tungsten filament core
        const pulse = 0.88 + 0.12 * Math.sin(this.globalAnimTime * 7);
        ctx.shadowColor = '#ffd24a';
        ctx.shadowBlur = 18 * pulse;
        ctx.fillStyle = '#fff3bd';
        ctx.beginPath();
        ctx.arc(0, 0, 9 * pulse, 0, Math.PI * 2);
        ctx.fill();

        // Collimator nozzle
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#ffd24a';
        ctx.fillRect(16, -6, 8, 12);

        ctx.restore();
      }
    }

    drawMirrors(ctx) {
      for (const m of this.mirrors) {
        ctx.save();
        ctx.translate(m.x, m.y);

        const isHovered = m.id === this.hoveredMirrorId;

        // Interactive gimbal ring
        ctx.strokeStyle = isHovered
          ? '#ffd24a'
          : m.hitThisFrame
            ? 'rgba(255, 210, 74, 0.72)'
            : 'rgba(0, 229, 255, 0.42)';
        ctx.lineWidth = isHovered ? 2.5 : 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 27, 0, Math.PI * 2);
        ctx.stroke();

        // 8 detent ticks (45 deg increments)
        ctx.strokeStyle = 'rgba(175, 220, 255, 0.35)';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 23, Math.sin(a) * 23);
          ctx.lineTo(Math.cos(a) * 27, Math.sin(a) * 27);
          ctx.stroke();
        }

        // Rotatable metallic mirror blade
        ctx.rotate(m.displayAngleRad);
        const half = MIRROR_LENGTH * 0.5;

        // Backing mount
        ctx.fillStyle = '#1b2e4b';
        ctx.strokeStyle = '#6da7d9';
        ctx.lineWidth = 1.5;
        drawRoundRect(ctx, -half, -5, MIRROR_LENGTH, 10, 4);
        ctx.fill();
        ctx.stroke();

        // Reflective glass edges (double-sided tungsten-silvered crystal)
        ctx.shadowColor = m.hitThisFrame ? '#ffd24a' : '#00e5ff';
        ctx.shadowBlur = m.hitThisFrame ? 14 : 6;
        ctx.strokeStyle = m.hitThisFrame ? '#fff5c8' : '#7ef3ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-half + 2, -4);
        ctx.lineTo(half - 2, -4);
        ctx.moveTo(-half + 2, 4);
        ctx.lineTo(half - 2, 4);
        ctx.stroke();

        // Center pivot hub
        ctx.shadowBlur = 0;
        ctx.fillStyle = m.hitThisFrame ? '#ffd24a' : '#00e5ff';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    drawCollectors(ctx) {
      for (const col of this.collectors) {
        const pct = Math.min(1, col.charge / col.requiredDuration);
        ctx.save();
        ctx.translate(col.x, col.y);

        // Outer glass shell
        ctx.fillStyle = col.activated
          ? 'rgba(18, 60, 52, 0.88)'
          : col.illuminated
            ? 'rgba(55, 42, 12, 0.88)'
            : 'rgba(12, 24, 48, 0.9)';
        ctx.strokeStyle = col.activated ? '#2ee69d' : col.illuminated ? '#ffd24a' : '#3a6696';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, COLLECTOR_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Charge progress arc
        if (pct > 0) {
          ctx.shadowColor = col.activated ? '#2ee69d' : '#ffd24a';
          ctx.shadowBlur = 12;
          ctx.strokeStyle = col.activated ? '#2ee69d' : '#ffd24a';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, COLLECTOR_RADIUS + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          ctx.stroke();
          ctx.shadowBlur = 0;
        }

        // Rotating solar core vanes
        ctx.save();
        ctx.rotate(this.globalAnimTime * (col.activated ? 2.5 : col.illuminated ? 1.8 : 0.4));
        ctx.strokeStyle = col.activated ? '#9affd6' : col.illuminated ? '#fff2b2' : '#5882b0';
        ctx.lineWidth = 2;
        for (let i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.beginPath();
          ctx.moveTo(5, 0);
          ctx.lineTo(14, 0);
          ctx.stroke();
        }
        ctx.restore();

        // Center core
        ctx.fillStyle = col.activated ? '#2ee69d' : col.illuminated ? '#ffd24a' : '#26446b';
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }
    }

    drawAnodes(ctx) {
      for (const a of this.anodes) {
        const heatRatio = Math.min(1, a.temperature / 100);
        const jitterX = heatRatio > 0.65 ? (Math.random() - 0.5) * 3 : 0;
        const jitterY = heatRatio > 0.65 ? (Math.random() - 0.5) * 3 : 0;

        ctx.save();
        ctx.translate(a.x + jitterX, a.y + jitterY);

        // Glass bulb envelope
        const r = Math.round(40 + heatRatio * 215);
        const g = Math.round(90 - heatRatio * 45);
        const b = Math.round(160 - heatRatio * 110);

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.28)`;
        ctx.strokeStyle = heatRatio > 0.5 ? '#ff3b5c' : '#6cb4ff';
        ctx.lineWidth = 2.2;
        if (heatRatio > 0.25) {
          ctx.shadowColor = '#ff3b5c';
          ctx.shadowBlur = 18 * heatRatio;
        }
        ctx.beginPath();
        ctx.arc(0, 0, ANODE_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Inner coiled filament electrode
        ctx.strokeStyle = heatRatio > 0.4 ? '#ff7c52' : '#96c9ff';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-10, -7);
        ctx.lineTo(10, -7);
        ctx.lineTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.lineTo(-10, 7);
        ctx.lineTo(10, 7);
        ctx.stroke();

        // Temperature ring around anode
        if (heatRatio > 0.01) {
          ctx.strokeStyle = heatRatio > 0.7 ? '#ff3b5c' : '#ffaa22';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, ANODE_RADIUS + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * heatRatio);
          ctx.stroke();
        }

        // Cooldown grace shield
        if (a.cooldownGrace > 0) {
          ctx.strokeStyle = 'rgba(0, 229, 255, 0.8)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(0, 0, ANODE_RADIUS + 8, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        ctx.restore();
      }
    }

    drawParticles(ctx) {
      for (const r of this.tapRipples) {
        ctx.save();
        ctx.strokeStyle = `rgba(0, 229, 255, ${Math.max(0, r.alpha)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const p of this.particles) {
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // ==================== MAIN LOOP ====================
    loop(now) {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      this.update(dt, now);
      this.renderBackground();
      if (this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'VICTORY' || this.state === 'GAMEOVER') {
        this.renderGame();
      }

      requestAnimationFrame((t) => this.loop(t));
    }
  }

  // Boot game once DOM is ready
  window.addEventListener('DOMContentLoaded', () => {
    window.__filamentHeliostat = new FilamentHeliostatGame();
  });
})();
