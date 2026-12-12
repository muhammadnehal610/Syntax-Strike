// Game entities, word banks, and procedural canvas rendering for Cyber-Typing Defense

export const SCOUT_WORDS = [
  "async", "mutex", "stack", "queue", "proxy", "redis", "linux", "shell",
  "fetch", "parse", "token", "cache", "bytes", "nodes", "ports", "route",
  "float", "array", "tuple", "class", "debug", "patch", "merge", "build",
  "chmod", "nginx", "kafka", "react", "scala", "swift", "cargo", "crate",
  "scope", "yield", "await", "regex", "graph", "shard", "epoch", "pulse"
];

export const HEAVY_WORDS = [
  "docker", "kernel", "thread", "socket", "compiler", "pointer", "deploy",
  "binary", "cluster", "webhook", "hashmap", "payload", "runtime", "sandbox",
  "pipeline", "closure", "promise", "decrypt", "gateway", "graphql", "ansible",
  "network", "process", "virtual", "boolean", "integer", "storage", "console",
  "syscall", "monitor", "firewall", "replica"
];

export const MINI_DRONE_WORDS = [
  "bit", "hex", "cpu", "ram", "ssh", "tcp", "udp", "dns",
  "api", "sdk", "jwt", "git", "rpc", "tls", "cli", "env",
  "pid", "tty", "ack", "syn", "fin", "sql", "orm", "dom"
];

export const BOSS_WORDS = [
  "microarchitecture",
  "garbage collector",
  "distributed lock",
  "asynchronous io",
  "synchronization",
  "virtualization",
  "cryptographic key",
  "containerization",
  "dependency tree",
  "load balancer",
  "memory allocator",
  "interrupt vector",
  "zero trust mesh",
  "neural pipeline"
];

export class Starfield {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.layers = [
      this._createLayer(70, 14, 1.1, "rgba(249, 250, 251, 0.35)"),
      this._createLayer(45, 28, 1.7, "rgba(136, 117, 255, 0.55)"),
      this._createLayer(22, 52, 2.3, "rgba(34, 211, 238, 0.75)")
    ];
  }

  _createLayer(count, speed, size, color) {
    const stars = [];
    for (let i = 0; i < count; i++) {
      stars.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        size: size * (0.75 + Math.random() * 0.5),
        speed: speed * (0.85 + Math.random() * 0.3),
        phase: Math.random() * Math.PI * 2,
        color
      });
    }
    return stars;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  update(dt) {
    for (const layer of this.layers) {
      for (const star of layer) {
        star.y += star.speed * dt;
        star.phase += dt * 2.2;
        if (star.y > this.height + 4) {
          star.y = -4;
          star.x = Math.random() * this.width;
        }
      }
    }
  }

  draw(ctx) {
    // Subtle cyber grid horizon lines
    ctx.save();
    ctx.strokeStyle = "rgba(136, 117, 255, 0.045)";
    ctx.lineWidth = 1;
    const gridSize = 64;
    for (let x = 0; x < this.width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, this.height);
      ctx.stroke();
    }
    for (let y = 0; y < this.height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(this.width, y);
      ctx.stroke();
    }

    // Parallax stars
    for (const layer of this.layers) {
      for (const star of layer) {
        const twinkle = 0.65 + 0.35 * Math.sin(star.phase);
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = star.color;
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

export class PlayerShip {
  constructor(width, height) {
    this.resize(width, height);
    this.aimAngle = -Math.PI / 2;
    this.recoil = 0;
    this.shieldFlash = 0;
    this.errorFlash = 0;
  }

  resize(width, height) {
    this.x = width / 2;
    const compact = height < 520;
    this.y = height - (compact ? 42 : 62);
    this.shieldY = height - (compact ? 74 : 108);
    this.arenaWidth = width;
  }

  update(dt, lockedEnemy) {
    let targetAngle = -Math.PI / 2;
    if (lockedEnemy) {
      targetAngle = Math.atan2(lockedEnemy.y - this.y, lockedEnemy.x - this.x);
    }
    // Smooth angular interpolation
    const diff = targetAngle - this.aimAngle;
    this.aimAngle += diff * Math.min(1, dt * 16);

    this.recoil = Math.max(0, this.recoil - dt * 18);
    this.shieldFlash = Math.max(0, this.shieldFlash - dt * 2.5);
    this.errorFlash = Math.max(0, this.errorFlash - dt * 3.5);
  }

  getMuzzlePos() {
    const dist = 24 - this.recoil;
    return {
      x: this.x + Math.cos(this.aimAngle) * dist,
      y: this.y + Math.sin(this.aimAngle) * dist
    };
  }

  draw(ctx, shieldsPct, empCharge) {
    ctx.save();

    // Orbital Shield Line / Arc across bottom
    const shieldColor = this.shieldFlash > 0
      ? `rgba(255, 59, 92, ${0.45 + this.shieldFlash * 0.5})`
      : shieldsPct <= 30
        ? "rgba(255, 59, 92, 0.45)"
        : "rgba(136, 117, 255, 0.45)";

    ctx.strokeStyle = shieldColor;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = this.shieldFlash > 0 ? "#FF3B5C" : "#8875FF";
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(24, this.shieldY + 14);
    ctx.quadraticCurveTo(this.arenaWidth / 2, this.shieldY - 22, this.arenaWidth - 24, this.shieldY + 14);
    ctx.stroke();

    // EMP Ready Aura
    if (empCharge >= 100) {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.008);
      ctx.beginPath();
      ctx.strokeStyle = `rgba(34, 211, 238, ${0.35 + pulse * 0.45})`;
      ctx.lineWidth = 2;
      ctx.shadowColor = "#22D3EE";
      ctx.shadowBlur = 20;
      ctx.arc(this.x, this.y, 38 + pulse * 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Ship body rotated toward aimAngle
    ctx.translate(this.x, this.y);
    ctx.rotate(this.aimAngle + Math.PI / 2);

    const recoilOffset = this.recoil;
    ctx.shadowColor = this.errorFlash > 0 ? "#FF3B5C" : "#8875FF";
    ctx.shadowBlur = 18;

    // Thruster flame
    const flameLen = 10 + Math.random() * 7;
    ctx.fillStyle = "#22D3EE";
    ctx.beginPath();
    ctx.moveTo(-6, 16 + recoilOffset);
    ctx.lineTo(0, 16 + flameLen + recoilOffset);
    ctx.lineTo(6, 16 + recoilOffset);
    ctx.closePath();
    ctx.fill();

    // Delta Interceptor Hull
    ctx.fillStyle = "#111827";
    ctx.strokeStyle = this.errorFlash > 0 ? "#FF3B5C" : "#8875FF";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -26 + recoilOffset);
    ctx.lineTo(22, 16 + recoilOffset);
    ctx.lineTo(8, 10 + recoilOffset);
    ctx.lineTo(0, 16 + recoilOffset);
    ctx.lineTo(-8, 10 + recoilOffset);
    ctx.lineTo(-22, 16 + recoilOffset);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit core
    ctx.fillStyle = "#22D3EE";
    ctx.beginPath();
    ctx.moveTo(0, -10 + recoilOffset);
    ctx.lineTo(5, 4 + recoilOffset);
    ctx.lineTo(-5, 4 + recoilOffset);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}

export class Enemy {
  constructor({ id, type, word, x, y, speed, vx = 0 }) {
    this.id = id;
    this.type = type; // 'scout' | 'heavy' | 'boss' | 'mini'
    this.word = word;
    this.typedIndex = 0;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = speed;
    this.isBoss = type === "boss";
    this.isLocked = false;
    this.hitFlash = 0;
    this.wobblePhase = Math.random() * Math.PI * 2;
    this.miniDroneTimer = 3.2;

    if (type === "boss") {
      this.radius = 40;
      this.points = 500;
      this.empGain = 35;
      this.damage = 100;
    } else if (type === "heavy") {
      this.radius = 24;
      this.points = 150;
      this.empGain = 25;
      this.damage = 30;
    } else if (type === "mini") {
      this.radius = 13;
      this.points = 60;
      this.empGain = 10;
      this.damage = 15;
    } else {
      this.radius = 17;
      this.points = 100;
      this.empGain = 20;
      this.damage = 20;
    }
  }

  getNextChar() {
    return this.word[this.typedIndex] || "";
  }

  isComplete() {
    return this.typedIndex >= this.word.length;
  }

  nudge(amount, minY = 88) {
    this.y = Math.max(minY, this.y - amount);
    this.hitFlash = 1;
  }

  update(dt, arenaWidth) {
    this.y += this.vy * dt;
    this.wobblePhase += dt * (this.isBoss ? 1.4 : 2.5);

    if (this.isBoss) {
      // Boss glides slightly side-to-side
      this.x += Math.sin(this.wobblePhase) * 32 * dt;
    } else {
      this.x += this.vx * dt;
    }

    const margin = Math.min(arenaWidth * 0.35, Math.max(54, this.radius + 24));
    if (this.x < margin) {
      this.x = margin;
      this.vx = Math.abs(this.vx);
    } else if (this.x > arenaWidth - margin) {
      this.x = arenaWidth - margin;
      this.vx = -Math.abs(this.vx);
    }

    this.hitFlash = Math.max(0, this.hitFlash - dt * 6);
  }

  draw(ctx, arenaWidth = 800) {
    ctx.save();
    ctx.translate(this.x, this.y);

    // Target lock reticle
    if (this.isLocked) {
      const pulse = 1 + 0.08 * Math.sin(performance.now() * 0.012);
      const r = (this.radius + 11) * pulse;
      ctx.save();
      ctx.strokeStyle = "#22D3EE";
      ctx.lineWidth = 2;
      ctx.shadowColor = "#22D3EE";
      ctx.shadowBlur = 14;
      const b = 9;
      // 4 corner brackets
      const corners = [
        [-r, -r, 1, 1],
        [r, -r, -1, 1],
        [r, r, -1, -1],
        [-r, r, 1, -1]
      ];
      for (const [cx, cy, dx, dy] of corners) {
        ctx.beginPath();
        ctx.moveTo(cx, cy + dy * b);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + dx * b, cy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Ship silhouette
    const strokeCol = this.hitFlash > 0.25 ? "#F9FAFB" : "#FF3B5C";
    ctx.shadowColor = "#FF3B5C";
    ctx.shadowBlur = this.isBoss ? 24 : 16;
    ctx.fillStyle = this.hitFlash > 0.4 ? "rgba(255, 59, 92, 0.45)" : "#111827";
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = this.isBoss ? 3 : 2.2;

    if (this.type === "boss") {
      // Dreadnought Capital Ship
      ctx.beginPath();
      ctx.moveTo(0, 38);
      ctx.lineTo(22, 18);
      ctx.lineTo(44, 22);
      ctx.lineTo(36, -12);
      ctx.lineTo(18, -28);
      ctx.lineTo(-18, -28);
      ctx.lineTo(-36, -12);
      ctx.lineTo(-44, 22);
      ctx.lineTo(-22, 18);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Reactor core
      ctx.fillStyle = "#FF3B5C";
      ctx.beginPath();
      ctx.arc(0, 4, 10, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.type === "heavy") {
      // Armored Cruiser
      ctx.beginPath();
      ctx.moveTo(0, 22);
      ctx.lineTo(24, 6);
      ctx.lineTo(20, -16);
      ctx.lineTo(7, -10);
      ctx.lineTo(-7, -10);
      ctx.lineTo(-20, -16);
      ctx.lineTo(-24, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#FF3B5C";
      ctx.fillRect(-5, -2, 10, 8);
    } else if (this.type === "mini") {
      // Mini Drone
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(11, -9);
      ctx.lineTo(-11, -9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Scout Drone (sleek diamond dart)
      ctx.beginPath();
      ctx.moveTo(0, 18);
      ctx.lineTo(15, -4);
      ctx.lineTo(0, -16);
      ctx.lineTo(-15, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#FF3B5C";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Floating Word Pill above the ship
    this._drawWordPill(ctx, arenaWidth);
  }

  _drawWordPill(ctx, arenaWidth) {
    ctx.save();
    const isNarrow = arenaWidth < 520;
    const fontSize = this.isBoss ? (isNarrow ? 13 : 16) : (isNarrow ? 12 : 14);
    ctx.font = `700 ${fontSize}px "JetBrains Mono", "Fira Code", monospace`;

    const typedPart = this.word.slice(0, this.typedIndex);
    const remainingPart = this.word.slice(this.typedIndex);
    const displayRemaining = remainingPart.replace(/ /g, "␣");
    const displayTyped = typedPart.replace(/ /g, "␣");

    const typedWidth = ctx.measureText(displayTyped).width;
    const remWidth = ctx.measureText(displayRemaining).width;
    const totalTextWidth = typedWidth + remWidth;

    const padX = isNarrow ? 9 : 12;
    const pillW = totalTextWidth + padX * 2;
    const pillH = this.isBoss ? (isNarrow ? 26 : 30) : (isNarrow ? 23 : 26);
    const rawPillX = this.x - pillW / 2;
    const pillX = Math.max(8, Math.min(arenaWidth - pillW - 8, rawPillX));
    const pillY = this.y - this.radius - pillH - 10;

    // Pill Background
    ctx.fillStyle = this.isLocked ? "rgba(17, 24, 39, 0.96)" : "rgba(17, 24, 39, 0.86)";
    ctx.strokeStyle = this.isLocked
      ? "#8875FF"
      : this.isBoss
        ? "rgba(255, 59, 92, 0.85)"
        : "rgba(255, 59, 92, 0.45)";
    ctx.lineWidth = this.isLocked ? 2 : 1.25;

    if (this.isLocked) {
      ctx.shadowColor = "#8875FF";
      ctx.shadowBlur = 12;
    }

    this._roundRect(ctx, pillX, pillY, pillW, pillH, 999);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Text baseline
    const textX = pillX + padX;
    const textY = pillY + pillH / 2 + 5;

    if (displayTyped.length > 0) {
      ctx.fillStyle = "#34D399"; // Bright green for typed letters
      ctx.shadowColor = "#8875FF";
      ctx.shadowBlur = 6;
      ctx.fillText(displayTyped, textX, textY);
      ctx.shadowBlur = 0;
    }

    if (displayRemaining.length > 0) {
      // Highlight next character if locked
      if (this.isLocked) {
        const nextChar = displayRemaining[0];
        const rest = displayRemaining.slice(1);
        const nextW = ctx.measureText(nextChar).width;

        ctx.fillStyle = "#22D3EE";
        ctx.fillText(nextChar, textX + typedWidth, textY);

        // Underline next char
        ctx.fillRect(textX + typedWidth, textY + 3, nextW, 2);

        if (rest.length > 0) {
          ctx.fillStyle = "#F9FAFB";
          ctx.fillText(rest, textX + typedWidth + nextW, textY);
        }
      } else {
        ctx.fillStyle = "#F9FAFB";
        ctx.fillText(displayRemaining, textX + typedWidth, textY);
      }
    }

    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, h / 2, w / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }
}

export class LaserBeam {
  constructor(x1, y1, x2, y2, color = "#8875FF") {
    this.x1 = x1;
    this.y1 = y1;
    this.x2 = x2;
    this.y2 = y2;
    this.color = color;
    this.life = 1;
  }

  update(dt) {
    this.life -= dt * 7.5;
  }

  isDead() {
    return this.life <= 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.lineCap = "round";

    // Outer neon beam
    ctx.strokeStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 5 * this.life;
    ctx.beginPath();
    ctx.moveTo(this.x1, this.y1);
    ctx.lineTo(this.x2, this.y2);
    ctx.stroke();

    // Inner white core
    ctx.strokeStyle = "#F9FAFB";
    ctx.lineWidth = 2 * this.life;
    ctx.beginPath();
    ctx.moveTo(this.x1, this.y1);
    ctx.lineTo(this.x2, this.y2);
    ctx.stroke();

    // Impact flare
    ctx.fillStyle = "#22D3EE";
    ctx.beginPath();
    ctx.arc(this.x2, this.y2, 7 * this.life, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

export class Particle {
  constructor(x, y, color, speed = 160, size = 3) {
    const angle = Math.random() * Math.PI * 2;
    const mag = speed * (0.35 + Math.random() * 0.9);
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * mag;
    this.vy = Math.sin(angle) * mag;
    this.color = color;
    this.size = size * (0.7 + Math.random() * 0.7);
    this.life = 1;
    this.decay = 1.4 + Math.random() * 1.4;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.96;
    this.vy *= 0.96;
    this.life -= this.decay * dt;
  }

  isDead() {
    return this.life <= 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size * this.life, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export class FloatingText {
  constructor(x, y, text, color = "#F9FAFB", size = 16) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.size = size;
    this.life = 1;
  }

  update(dt) {
    this.y -= 42 * dt;
    this.life -= dt * 1.1;
  }

  isDead() {
    return this.life <= 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.font = `800 ${this.size}px "JetBrains Mono", monospace`;
    ctx.textAlign = "center";
    ctx.fillStyle = this.color;
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 10;
    ctx.fillText(this.text, this.x, this.y);
    ctx.restore();
  }
}

export class Shockwave {
  constructor(x, y, maxRadius) {
    this.x = x;
    this.y = y;
    this.radius = 20;
    this.maxRadius = maxRadius;
    this.life = 1;
  }

  update(dt) {
    this.radius += (this.maxRadius - this.radius) * Math.min(1, dt * 6.5) + 420 * dt;
    this.life -= dt * 1.35;
  }

  isDead() {
    return this.life <= 0;
  }

  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.strokeStyle = "#22D3EE";
    ctx.shadowColor = "#8875FF";
    ctx.shadowBlur = 28;
    ctx.lineWidth = 8 * this.life;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = "#8875FF";
    ctx.lineWidth = 3 * this.life;
    ctx.beginPath();
    ctx.arc(this.x, this.y, Math.max(0, this.radius * 0.85), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
