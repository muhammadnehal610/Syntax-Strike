import { AudioEngine } from "./audio.js";
import {
  SCOUT_WORDS,
  HEAVY_WORDS,
  MINI_DRONE_WORDS,
  BOSS_WORDS,
  Starfield,
  PlayerShip,
  Enemy,
  LaserBeam,
  Particle,
  FloatingText,
  Shockwave
} from "./entities.js";

const DIFFICULTIES = {
  normal: {
    speedScale: 1.0,
    spawnScale: 1.0,
    scoreScale: 1.0,
    nudgeScale: 1.0
  },
  hardcore: {
    speedScale: 1.35,
    spawnScale: 0.78,
    scoreScale: 1.5,
    nudgeScale: 0.72
  }
};

class CyberTypingDefense {
  constructor() {
    this.appEl = document.getElementById("app");
    this.canvas = document.getElementById("gameCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.mobileInput = document.getElementById("mobileInput");
    this.isTouchDevice =
      window.matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
    this._lastMobileValue = "";

    // UI Elements
    this.hud = document.getElementById("hud");
    this.hudScore = document.getElementById("hudScore");
    this.hudWave = document.getElementById("hudWave");
    this.hudCombo = document.getElementById("hudCombo");
    this.hudEmpText = document.getElementById("hudEmpText");
    this.hudEmpBar = document.getElementById("hudEmpBar");
    this.hudEmpCard = this.hudEmpBar.closest(".hud-emp");
    this.hudShieldText = document.getElementById("hudShieldText");
    this.hudShieldBar = document.getElementById("hudShieldBar");
    this.hudWpm = document.getElementById("hudWpm");
    this.hudAccuracy = document.getElementById("hudAccuracy");
    this.keyboardBtn = document.getElementById("keyboardBtn");
    this.muteBtn = document.getElementById("muteBtn");
    this.muteIcon = document.getElementById("muteIcon");
    this.empTouchBtn = document.getElementById("empTouchBtn");
    this.empTouchLabel = document.getElementById("empTouchLabel");

    this.waveBanner = document.getElementById("waveBanner");
    this.waveBannerLabel = document.getElementById("waveBannerLabel");
    this.waveBannerSub = document.getElementById("waveBannerSub");

    this.startScreen = document.getElementById("startScreen");
    this.startBtn = document.getElementById("startBtn");
    this.diffBtns = Array.from(document.querySelectorAll(".diff-btn"));

    this.gameOverScreen = document.getElementById("gameOverScreen");
    this.playAgainBtn = document.getElementById("playAgainBtn");
    this.finalScore = document.getElementById("finalScore");
    this.finalWave = document.getElementById("finalWave");
    this.finalPeakWpm = document.getElementById("finalPeakWpm");
    this.finalAccuracy = document.getElementById("finalAccuracy");

    this.audio = new AudioEngine();
    this.difficulty = "normal";
    this.state = "start"; // 'start' | 'playing' | 'gameover'

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.starfield = new Starfield(this.width, this.height);
    this.player = new PlayerShip(this.width, this.height);

    this._resetStats();
    this._bindEvents();
    this._resize();

    this.lastFrameTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  _resetStats() {
    this.enemies = [];
    this.lasers = [];
    this.particles = [];
    this.popups = [];
    this.shockwaves = [];

    this.lockedEnemy = null;
    this.nextEnemyId = 1;

    this.score = 0;
    this.wave = 1;
    this.streak = 0;
    this.combo = 1;
    this.empCharge = 0;
    this.shields = 100;

    this.totalKeystrokes = 0;
    this.correctKeystrokes = 0;
    this.elapsedPlayTime = 0;
    this.peakWpm = 0;

    this.shakeTime = 0;
    this.shakeIntensity = 0;

    // Wave spawning state
    this.waveQuota = 0;
    this.waveSpawned = 0;
    this.spawnTimer = 0;
    this.waveTransitionTimer = 0;
    this.bossSpawnedThisWave = false;
  }

  _bindEvents() {
    window.addEventListener("resize", () => this._resize());
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", () => this._resize());
      window.visualViewport.addEventListener("scroll", () => this._resize());
    }
    window.addEventListener("keydown", (e) => this._handleKeyDown(e));

    // Tap canvas during gameplay to bring up mobile keyboard
    this.canvas.addEventListener("pointerdown", () => {
      if (this.state === "playing" && this.isTouchDevice) {
        this._focusMobileInput();
      }
    });

    if (this.keyboardBtn) {
      this.keyboardBtn.addEventListener("click", () => {
        if (this.state === "playing") {
          this._focusMobileInput();
        }
      });
    }

    if (this.empTouchBtn) {
      this.empTouchBtn.addEventListener("click", () => {
        if (this.state === "playing" && this.empCharge >= 100) {
          this.audio.init();
          this._triggerEmp();
        }
        if (this.state === "playing" && this.isTouchDevice) {
          this._focusMobileInput();
        } else {
          this.empTouchBtn.blur();
        }
      });
    }

    if (this.mobileInput) {
      this.mobileInput.addEventListener("beforeinput", (e) => {
        if (this.state !== "playing") return;
        if (e.inputType === "insertLineBreak") {
          e.preventDefault();
          this.mobileInput.value = "";
          this._lastMobileValue = "";
          if (this.empCharge >= 100) {
            this.audio.init();
            this._triggerEmp();
          }
        }
      });

      this.mobileInput.addEventListener("input", (e) => {
        if (this.state !== "playing") {
          this.mobileInput.value = "";
          this._lastMobileValue = "";
          return;
        }
        this.audio.init();
        const val = this.mobileInput.value;
        if (!val) {
          this._lastMobileValue = "";
          return;
        }

        const prev = this._lastMobileValue || "";
        const delta = val.startsWith(prev) ? val.slice(prev.length) : val;
        this._lastMobileValue = val;

        for (const ch of delta) {
          if (/^[a-zA-Z ]$/.test(ch)) {
            this._processTypedChar(ch.toLowerCase());
          }
        }

        if (!e.isComposing) {
          this.mobileInput.value = "";
          this._lastMobileValue = "";
        }
      });

      this.mobileInput.addEventListener("compositionend", () => {
        this.mobileInput.value = "";
        this._lastMobileValue = "";
      });
    }

    this.diffBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        this.diffBtns.forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        this.difficulty = btn.dataset.difficulty || "normal";
        btn.blur();
      });
    });

    this.startBtn.addEventListener("click", () => {
      this.startBtn.blur();
      this.startGame();
    });

    this.playAgainBtn.addEventListener("click", () => {
      this.playAgainBtn.blur();
      this.startGame();
    });

    this.muteBtn.addEventListener("click", () => {
      this.audio.init();
      const muted = this.audio.toggleMute();
      this.muteIcon.textContent = muted ? "🔇" : "🔊";
      this.muteBtn.classList.toggle("muted", muted);
      if (this.state === "playing" && this.isTouchDevice) {
        this._focusMobileInput();
      } else {
        this.muteBtn.blur();
      }
    });
  }

  _focusMobileInput() {
    if (!this.mobileInput) return;
    this.mobileInput.value = "";
    this._lastMobileValue = "";
    try {
      this.mobileInput.focus({ preventScroll: true });
    } catch {
      this.mobileInput.focus();
    }
  }

  _getTopSafeY() {
    return this.width <= 600 ? 128 : 88;
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vp = window.visualViewport;
    this.width = Math.floor(vp ? vp.width : window.innerWidth);
    this.height = Math.floor(vp ? vp.height : window.innerHeight);

    if (this.appEl) {
      this.appEl.style.height = `${this.height}px`;
    }

    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.starfield.resize(this.width, this.height);
    this.player.resize(this.width, this.height);
  }

  startGame() {
    this.audio.init();
    this._resetStats();
    this.state = "playing";

    this.startScreen.classList.add("hidden");
    this.gameOverScreen.classList.add("hidden");
    this.hud.classList.remove("hidden");
    if (this.empTouchBtn) {
      this.empTouchBtn.classList.remove("hidden");
    }

    if (this.isTouchDevice) {
      this._focusMobileInput();
    }

    this._beginWave(1);
    this._updateHud();
  }

  _beginWave(waveNum) {
    this.wave = waveNum;
    const isBossWave = waveNum % 3 === 0;
    this.bossSpawnedThisWave = false;
    this.waveSpawned = 0;
    this.waveQuota = isBossWave ? 1 : 5 + waveNum * 2;
    this.spawnTimer = 0.9;

    this.waveBannerLabel.textContent = isBossWave ? `WAVE ${waveNum} // BOSS` : `WAVE ${waveNum}`;
    this.waveBannerSub.textContent = isBossWave
      ? "DREADNOUGHT SIGNAL DETECTED"
      : "INCOMING HOSTILE PAYLOADS";
    this.waveBanner.classList.toggle("boss", isBossWave);
    this.waveBanner.classList.remove("hidden");

    this.audio.playWaveAlert(isBossWave);

    clearTimeout(this._bannerTimeout);
    this._bannerTimeout = setTimeout(() => {
      this.waveBanner.classList.add("hidden");
    }, 1800);
  }

  _pickWord(pool) {
    // Avoid duplicating a starting letter if possible, and avoid exact active duplicate words
    const activeWords = new Set(this.enemies.map((e) => e.word));
    const activeFirstChars = new Set(this.enemies.map((e) => e.word[0]?.toLowerCase()));

    const freshFirst = pool.filter((w) => !activeWords.has(w) && !activeFirstChars.has(w[0].toLowerCase()));
    if (freshFirst.length > 0) {
      return freshFirst[Math.floor(Math.random() * freshFirst.length)];
    }
    const fresh = pool.filter((w) => !activeWords.has(w));
    const source = fresh.length > 0 ? fresh : pool;
    return source[Math.floor(Math.random() * source.length)];
  }

  _spawnEnemy(forcedType = null, originX = null, originY = null) {
    const cfg = DIFFICULTIES[this.difficulty];
    const isBossWave = this.wave % 3 === 0;
    let type = forcedType;

    if (!type) {
      if (isBossWave && !this.bossSpawnedThisWave) {
        type = "boss";
        this.bossSpawnedThisWave = true;
      } else {
        const heavyChance = Math.min(0.5, 0.22 + this.wave * 0.04);
        type = Math.random() < heavyChance ? "heavy" : "scout";
      }
    }

    let word;
    let speed;
    let vx = 0;
    const waveSpeedBoost = 1 + (this.wave - 1) * 0.08;
    const heightSpeedScale = Math.max(0.62, Math.min(1.0, this.height / 760));

    if (type === "boss") {
      word = this._pickWord(BOSS_WORDS);
      speed = 19 * waveSpeedBoost * cfg.speedScale * heightSpeedScale;
    } else if (type === "heavy") {
      word = this._pickWord(HEAVY_WORDS);
      speed = (30 + Math.random() * 10) * waveSpeedBoost * cfg.speedScale * heightSpeedScale;
      vx = (Math.random() - 0.5) * 20;
    } else if (type === "mini") {
      word = this._pickWord(MINI_DRONE_WORDS);
      speed = (52 + Math.random() * 16) * waveSpeedBoost * cfg.speedScale * heightSpeedScale;
      vx = (Math.random() - 0.5) * 44;
    } else {
      word = this._pickWord(SCOUT_WORDS);
      speed = (48 + Math.random() * 16) * waveSpeedBoost * cfg.speedScale * heightSpeedScale;
      vx = (Math.random() - 0.5) * 32;
    }

    const margin = Math.min(this.width * 0.32, Math.max(54, word.length * 6 + 24));
    const usableSpan = Math.max(20, this.width - margin * 2);
    const spawnX =
      originX !== null
        ? originX
        : type === "boss"
          ? this.width / 2
          : margin + Math.random() * usableSpan;
    const topSafeY = this._getTopSafeY();
    const spawnY = originY !== null ? originY : type === "boss" ? topSafeY + 28 : topSafeY;

    const enemy = new Enemy({
      id: this.nextEnemyId++,
      type,
      word,
      x: spawnX,
      y: spawnY,
      speed,
      vx
    });
    this.enemies.push(enemy);
    return enemy;
  }

  _handleKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    if (e.target === this.mobileInput) {
      if (e.key === "Enter") {
        e.preventDefault();
        this.mobileInput.value = "";
        this._lastMobileValue = "";
        if (this.state === "playing" && this.empCharge >= 100) {
          this.audio.init();
          this._triggerEmp();
        }
      }
      return;
    }

    if (this.state === "start" || this.state === "gameover") {
      if (e.key === "Enter") {
        e.preventDefault();
        this.startGame();
      }
      return;
    }

    if (this.state !== "playing") return;

    this.audio.init();

    // EMP Ultimate Trigger
    if (e.key === "Enter") {
      e.preventDefault();
      if (this.empCharge >= 100) {
        this._triggerEmp();
      }
      return;
    }

    // Typing characters (letters and space for multi-word boss phrases)
    if (e.key.length === 1 && /^[a-zA-Z ]$/.test(e.key)) {
      if (e.key === " ") {
        e.preventDefault();
      }
      this._processTypedChar(e.key.toLowerCase());
    }
  }

  _processTypedChar(ch) {
    // If no enemy is currently locked
    if (!this.lockedEnemy) {
      if (ch === " ") return; // Ignore stray space when unlocked

      const candidates = this.enemies.filter((enemy) => {
        const firstChar = enemy.word[0];
        return firstChar && firstChar.toLowerCase() === ch;
      });

      if (candidates.length === 0) {
        this._registerMistype();
        return;
      }

      // Lock onto the closest enemy (highest y, closest to player shield)
      candidates.sort((a, b) => b.y - a.y);
      this.lockedEnemy = candidates[0];
      this.lockedEnemy.isLocked = true;
    }

    const target = this.lockedEnemy;
    const expected = target.getNextChar().toLowerCase();

    if (ch === expected) {
      this._registerHit(target);
    } else {
      this._registerMistype();
    }
  }

  _registerHit(target) {
    this.totalKeystrokes++;
    this.correctKeystrokes++;
    this.streak++;
    this.combo = Math.min(12, 1 + Math.floor(this.streak / 4));

    const cfg = DIFFICULTIES[this.difficulty];
    target.typedIndex++;
    const nudgeDist = (target.isBoss ? 5 : 13) * cfg.nudgeScale;
    target.nudge(nudgeDist, this._getTopSafeY());

    // Fire neon laser from player ship
    this.player.recoil = 6;
    const muzzle = this.player.getMuzzlePos();
    this.lasers.push(new LaserBeam(muzzle.x, muzzle.y, target.x, target.y, "#8875FF"));

    // Slice sparks at target
    for (let i = 0; i < 6; i++) {
      this.particles.push(new Particle(target.x, target.y, i % 2 === 0 ? "#22D3EE" : "#8875FF", 130, 2.5));
    }

    this.audio.playLaser(this.combo);

    if (target.isComplete()) {
      this._destroyEnemy(target);
    }

    this._updateHud();
  }

  _registerMistype() {
    this.totalKeystrokes++;
    this.streak = 0;
    this.combo = 1;
    this.player.errorFlash = 1;
    this.audio.playError();
    this._updateHud();
  }

  _destroyEnemy(enemy, fromEmp = false) {
    const cfg = DIFFICULTIES[this.difficulty];
    const multiplier = fromEmp ? 1 : this.combo;
    const gained = Math.round(enemy.points * multiplier * cfg.scoreScale);
    this.score += gained;

    if (!fromEmp) {
      this.empCharge = Math.min(100, this.empCharge + enemy.empGain);
    }

    // Explosion particles
    const count = enemy.isBoss ? 48 : 20;
    for (let i = 0; i < count; i++) {
      const col = i % 3 === 0 ? "#22D3EE" : i % 2 === 0 ? "#FF3B5C" : "#8875FF";
      this.particles.push(new Particle(enemy.x, enemy.y, col, enemy.isBoss ? 280 : 180, enemy.isBoss ? 4.5 : 3.2));
    }

    // Floating combo popup
    const popupText = fromEmp
      ? `+${gained} EMP`
      : multiplier > 1
        ? `+${gained} x${multiplier}!`
        : `+${gained}`;
    this.popups.push(
      new FloatingText(enemy.x, enemy.y - 10, popupText, fromEmp ? "#22D3EE" : "#34D399", enemy.isBoss ? 22 : 16)
    );

    this._addScreenShake(enemy.isBoss ? 12 : 4.5, enemy.isBoss ? 0.35 : 0.16);

    if (!fromEmp) {
      this.audio.playExplosion(enemy.isBoss);
    }

    if (this.lockedEnemy === enemy) {
      this.lockedEnemy = null;
    }

    this.enemies = this.enemies.filter((e) => e !== enemy);
  }

  _triggerEmp() {
    this.empCharge = 0;
    const maxR = Math.hypot(this.width, this.height);
    this.shockwaves.push(new Shockwave(this.player.x, this.player.y, maxR));
    this.popups.push(new FloatingText(this.player.x, this.player.y - 48, "EMP SHOCKWAVE!", "#22D3EE", 22));

    this.audio.playEmpBlast();
    this._addScreenShake(15, 0.45);

    // Destroy all non-boss enemies on screen
    const targets = this.enemies.filter((e) => !e.isBoss);
    for (const enemy of targets) {
      this._destroyEnemy(enemy, true);
    }

    // Stun/push back boss if present
    for (const boss of this.enemies) {
      if (boss.isBoss) {
        boss.nudge(45, this._getTopSafeY());
      }
    }

    this._updateHud();
  }

  _addScreenShake(intensity, duration) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  _calculateWpm() {
    const effectiveMinutes = Math.max(this.elapsedPlayTime, 3) / 60;
    const wpm = Math.round((this.correctKeystrokes / 5) / effectiveMinutes);
    return this.correctKeystrokes === 0 ? 0 : wpm;
  }

  _calculateAccuracy() {
    if (this.totalKeystrokes === 0) return 100;
    return Math.round((this.correctKeystrokes / this.totalKeystrokes) * 100);
  }

  _updateHud() {
    const wpm = this._calculateWpm();
    if (this.correctKeystrokes >= 5 && wpm > this.peakWpm) {
      this.peakWpm = wpm;
    }
    const accuracy = this._calculateAccuracy();

    this.hudScore.textContent = this.score.toLocaleString();
    this.hudWave.textContent = this.wave % 3 === 0 ? `${this.wave} ★` : String(this.wave);
    this.hudCombo.textContent = `x${this.combo}`;

    const empPct = Math.round(this.empCharge);
    this.hudEmpText.textContent = empPct >= 100 ? "READY [ENTER]" : `${empPct}%`;
    this.hudEmpBar.style.width = `${empPct}%`;
    this.hudEmpCard.classList.toggle("emp-ready", empPct >= 100);

    if (this.empTouchBtn && this.empTouchLabel) {
      const ready = empPct >= 100;
      this.empTouchBtn.disabled = !ready;
      this.empTouchBtn.classList.toggle("ready", ready);
      this.empTouchLabel.textContent = ready ? "EMP READY" : `EMP ${empPct}%`;
    }

    const shieldPct = Math.max(0, Math.round(this.shields));
    this.hudShieldText.textContent = `${shieldPct}%`;
    this.hudShieldBar.style.width = `${shieldPct}%`;
    this.hudShieldBar.classList.toggle("low", shieldPct <= 30);

    this.hudWpm.textContent = String(wpm);
    this.hudAccuracy.textContent = `${accuracy}%`;
  }

  _endGame() {
    this.state = "gameover";
    this.lockedEnemy = null;
    this.hud.classList.add("hidden");
    this.waveBanner.classList.add("hidden");
    if (this.empTouchBtn) {
      this.empTouchBtn.classList.add("hidden");
    }
    if (this.mobileInput) {
      this.mobileInput.blur();
      this.mobileInput.value = "";
      this._lastMobileValue = "";
    }

    const finalWpm = Math.max(this.peakWpm, this._calculateWpm());
    this.finalScore.textContent = this.score.toLocaleString();
    this.finalWave.textContent = String(this.wave);
    this.finalPeakWpm.textContent = String(finalWpm);
    this.finalAccuracy.textContent = `${this._calculateAccuracy()}%`;

    this.gameOverScreen.classList.remove("hidden");
  }

  _update(dt) {
    this.starfield.update(dt);

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakeIntensity = 0;
    }

    if (this.state !== "playing") {
      this.player.update(dt, null);
      return;
    }

    this.elapsedPlayTime += dt;
    this.player.update(dt, this.lockedEnemy);

    // Wave spawning
    const cfg = DIFFICULTIES[this.difficulty];
    if (this.waveSpawned < this.waveQuota) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnEnemy();
        this.waveSpawned++;
        const baseInterval = Math.max(0.85, 2.3 - this.wave * 0.12);
        this.spawnTimer = baseInterval * cfg.spawnScale;
      }
    } else if (this.enemies.length === 0) {
      // Wave cleared!
      this.waveTransitionTimer += dt;
      if (this.waveTransitionTimer >= 0.9) {
        this.waveTransitionTimer = 0;
        this._beginWave(this.wave + 1);
      }
    }

    // Update enemies & check shield breach
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      enemy.update(dt, this.width);

      // Boss spawns mini-drones periodically
      if (enemy.isBoss) {
        enemy.miniDroneTimer -= dt;
        if (enemy.miniDroneTimer <= 0 && this.enemies.length < 7) {
          enemy.miniDroneTimer = this.difficulty === "hardcore" ? 3.2 : 4.2;
          const offset = (Math.random() < 0.5 ? -1 : 1) * (55 + Math.random() * 40);
          this._spawnEnemy("mini", enemy.x + offset, enemy.y + 18);
        }
      }

      if (enemy.y + enemy.radius >= this.player.shieldY) {
        // Enemy breaches the orbital shield
        this.shields = Math.max(0, this.shields - enemy.damage);
        this.streak = 0;
        this.combo = 1;
        this.player.shieldFlash = 1;
        this._addScreenShake(10, 0.28);
        this.audio.playShieldHit();

        // Enemy laser strike visual into player ship
        this.lasers.push(new LaserBeam(enemy.x, enemy.y, this.player.x, this.player.shieldY, "#FF3B5C"));
        this.popups.push(new FloatingText(enemy.x, this.player.shieldY - 14, `-${enemy.damage}% SHIELD`, "#FF3B5C", 15));

        for (let p = 0; p < 14; p++) {
          this.particles.push(new Particle(enemy.x, this.player.shieldY, "#FF3B5C", 160, 3));
        }

        if (this.lockedEnemy === enemy) {
          this.lockedEnemy = null;
        }
        this.enemies.splice(i, 1);

        if (this.shields <= 0) {
          this._updateHud();
          this._endGame();
          return;
        }
      }
    }

    // Update FX
    for (let i = this.lasers.length - 1; i >= 0; i--) {
      this.lasers[i].update(dt);
      if (this.lasers[i].isDead()) this.lasers.splice(i, 1);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      this.particles[i].update(dt);
      if (this.particles[i].isDead()) this.particles.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].update(dt);
      if (this.popups[i].isDead()) this.popups.splice(i, 1);
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].update(dt);
      if (this.shockwaves[i].isDead()) this.shockwaves.splice(i, 1);
    }

    // Periodic HUD refresh for live WPM
    this._hudRefreshAcc = (this._hudRefreshAcc || 0) + dt;
    if (this._hudRefreshAcc >= 0.25) {
      this._hudRefreshAcc = 0;
      this._updateHud();
    }
  }

  _draw() {
    this.ctx.clearRect(0, 0, this.width, this.height);

    this.ctx.save();
    if (this.shakeTime > 0) {
      const dx = (Math.random() - 0.5) * this.shakeIntensity * 2;
      const dy = (Math.random() - 0.5) * this.shakeIntensity * 2;
      this.ctx.translate(dx, dy);
    }

    this.starfield.draw(this.ctx);

    if (this.state === "playing") {
      // Faint targeting line to locked enemy
      if (this.lockedEnemy) {
        this.ctx.save();
        this.ctx.setLineDash([6, 8]);
        this.ctx.strokeStyle = "rgba(34, 211, 238, 0.28)";
        this.ctx.lineWidth = 1.5;
        this.ctx.beginPath();
        this.ctx.moveTo(this.player.x, this.player.y);
        this.ctx.lineTo(this.lockedEnemy.x, this.lockedEnemy.y);
        this.ctx.stroke();
        this.ctx.restore();
      }

      for (const wave of this.shockwaves) wave.draw(this.ctx);
      for (const laser of this.lasers) laser.draw(this.ctx);
      for (const enemy of this.enemies) enemy.draw(this.ctx, this.width);
      for (const particle of this.particles) particle.draw(this.ctx);
      for (const popup of this.popups) popup.draw(this.ctx);
    }

    this.player.draw(this.ctx, this.shields, this.empCharge);
    this.ctx.restore();
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    this._update(dt);
    this._draw();

    requestAnimationFrame((t) => this._loop(t));
  }
}

if (document.readyState === "loading") {
  window.addEventListener("DOMContentLoaded", () => {
    window.cyberTypingGame = new CyberTypingDefense();
  });
} else {
  window.cyberTypingGame = new CyberTypingDefense();
}
