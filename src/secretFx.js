/**
 * Full-Screen Ceremonial Celebration Engine for SECRET Blind Box Cards
 * Choreographed 5.2s sequence:
 * - Soft translucent winter aurora silk ribbon breathing across the upper sky
 * - Expanding champagne-gold filigree halo rings radiating from center
 * - 24 diagonal golden shooting-star meteors streaking across the viewport with glowing tails & sparks
 * - 80 drifting 4-point gold-foil stars & luminous bokeh motes
 * - Seamless 1.25s buildup -> reveals the gold-foil SECRET collector card while meteors keep falling!
 */

export class SecretCelebrationFX {
  constructor(canvasEl, bannerEl, bannerTitleEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.bannerEl = bannerEl;
    this.bannerTitleEl = bannerTitleEl;
    this.running = false;
    this.rafId = null;
    this.cardTimer = null;
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _drawFourPointStar(ctx, x, y, r, rot, alpha, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.fillStyle = color;
    ctx.beginPath();
    const inner = r * 0.22;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r : inner;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    if (this.cardTimer) clearTimeout(this.cardTimer);
    this.canvas.classList.add('hidden');
    if (this.bannerEl) {
      this.bannerEl.classList.add('hidden');
      this.bannerEl.classList.remove('is-leaving');
    }
  }

  play({ cardTitle = '流金隐藏款', onRevealCard = null } = {}) {
    this.stop();
    this._resize();
    this.canvas.classList.remove('hidden');

    if (this.bannerEl && this.bannerTitleEl) {
      this.bannerTitleEl.textContent = cardTitle;
      this.bannerEl.classList.remove('hidden', 'is-leaving');
    }

    const W = this.w;
    const H = this.h;
    const duration = 5.4;
    const revealAt = 1.35;

    // Schedule banner dissolve + card reveal right at the golden meteor peak
    this.cardTimer = setTimeout(() => {
      if (this.bannerEl) this.bannerEl.classList.add('is-leaving');
      setTimeout(() => {
        if (this.bannerEl) this.bannerEl.classList.add('hidden');
      }, 450);
      onRevealCard?.();
    }, revealAt * 1000);

    // 1. Pre-schedule 24 elegant diagonal golden shooting stars (upper-right -> lower-left)
    const meteors = Array.from({ length: 24 }, (_, idx) => {
      const wave = idx < 10 ? 0.08 + idx * 0.11 : 1.15 + (idx - 10) * 0.24;
      const speed = 780 + Math.random() * 520;
      const angle = Math.PI * (0.72 + Math.random() * 0.08); // graceful ~130-144° diagonal sweep
      return {
        delay: wave + Math.random() * 0.08,
        x: W * (0.28 + Math.random() * 0.88),
        y: -40 - Math.random() * H * 0.25,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        len: 130 + Math.random() * 145,
        width: 1.6 + Math.random() * 1.9,
        life: 0,
        maxLife: 1.05 + Math.random() * 0.55,
        hue: Math.random() < 0.72 ? 'gold' : 'pearl',
      };
    });

    // 2. Radial starburst sparks bursting from the center snow globe on frame 0
    const burst = Array.from({ length: 68 }, () => {
      const a = Math.random() * Math.PI * 2;
      const sp = 95 + Math.random() * 340;
      return {
        x: W * 0.5,
        y: H * 0.5,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 35,
        r: 2.2 + Math.random() * 5.8,
        rot: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 3.5,
        delay: Math.random() * 0.16,
        maxLife: 1.5 + Math.random() * 1.4,
        isStar: Math.random() < 0.55,
      };
    });

    // 3. Drifting atmospheric 4-point gold-foil stars & bokeh sparkles across the full screen
    const glitters = Array.from({ length: 72 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 3 + Math.random() * 7.5,
      vy: 14 + Math.random() * 28,
      vx: -10 + Math.random() * 20,
      phase: Math.random() * Math.PI * 2,
      speed: 2.6 + Math.random() * 3.2,
    }));

    // 4. Trailing stardust particles shed dynamically by meteors
    const sparks = [];

    this.running = true;
    const startTime = performance.now();
    let prevTime = startTime;

    const frame = (now) => {
      if (!this.running) return;
      const elapsed = (now - startTime) / 1000;
      const dt = Math.min((now - prevTime) / 1000, 0.05);
      prevTime = now;

      if (elapsed >= duration) {
        this.stop();
        return;
      }

      const ctx = this.ctx;
      ctx.clearRect(0, 0, W, H);

      // Master fade-in & fade-out envelope
      const fadeIn = Math.min(1, elapsed / 0.35);
      const fadeOut = elapsed > duration - 1.35 ? Math.max(0, (duration - elapsed) / 1.35) : 1;
      const env = fadeIn * fadeOut;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      // --- A. Ethereal Winter Aurora Silk Ribbon across upper sky ---
      const auroraAlpha = env * 0.34;
      for (let band = 0; band < 3; band++) {
        ctx.save();
        const yBase = H * (0.16 + band * 0.085);
        const grad = ctx.createLinearGradient(0, yBase - 90, W, yBase + 110);
        if (band === 0) {
          grad.addColorStop(0, `rgba(255, 215, 130, 0)`);
          grad.addColorStop(0.28, `rgba(255, 218, 138, ${(auroraAlpha * 0.9).toFixed(3)})`);
          grad.addColorStop(0.62, `rgba(176, 224, 218, ${(auroraAlpha * 0.72).toFixed(3)})`);
          grad.addColorStop(1, `rgba(255, 200, 140, 0)`);
        } else if (band === 1) {
          grad.addColorStop(0, `rgba(255, 198, 145, 0)`);
          grad.addColorStop(0.35, `rgba(255, 226, 165, ${(auroraAlpha * 0.75).toFixed(3)})`);
          grad.addColorStop(0.75, `rgba(244, 184, 178, ${(auroraAlpha * 0.55).toFixed(3)})`);
          grad.addColorStop(1, `rgba(255, 215, 140, 0)`);
        } else {
          grad.addColorStop(0, `rgba(190, 225, 255, 0)`);
          grad.addColorStop(0.5, `rgba(255, 232, 176, ${(auroraAlpha * 0.6).toFixed(3)})`);
          grad.addColorStop(1, `rgba(190, 225, 255, 0)`);
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, yBase);
        for (let x = 0; x <= W; x += 64) {
          const nx = x / W;
          const wave =
            Math.sin(nx * 5.2 + elapsed * (0.9 + band * 0.25) + band * 1.4) * 34 +
            Math.cos(nx * 9.0 - elapsed * 0.7) * 14;
          ctx.lineTo(x, yBase + wave);
        }
        ctx.lineTo(W, yBase + 135);
        ctx.lineTo(0, yBase + 135);
        ctx.closePath();
        ctx.filter = 'blur(26px)';
        ctx.fill();
        ctx.restore();
      }

      // --- B. Expanding Champagne-Gold Filigree Halo Rings from Snow Globe Center ---
      if (elapsed < 2.2) {
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const rt = Math.max(0, elapsed - rIdx * 0.22) / 1.75;
          if (rt > 0 && rt < 1) {
            const ease = 1 - Math.pow(1 - rt, 3);
            const radius = 80 + ease * Math.min(W, H) * 0.62;
            const ringAlpha = (1 - rt) * (1 - rt) * 0.72;
            ctx.save();
            ctx.strokeStyle = rIdx === 0 ? `rgba(255, 230, 165, ${ringAlpha.toFixed(3)})` : `rgba(255, 246, 220, ${(ringAlpha * 0.65).toFixed(3)})`;
            ctx.lineWidth = rIdx === 0 ? 2.2 * (1 - rt * 0.5) : 1.1;
            ctx.beginPath();
            ctx.arc(W * 0.5, H * 0.5, radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        // Soft warm central flash glow on reveal
        if (elapsed < 1.1) {
          const flash = Math.sin((elapsed / 1.1) * Math.PI) * 0.32;
          const fg = ctx.createRadialGradient(W * 0.5, H * 0.5, 10, W * 0.5, H * 0.5, Math.min(W, H) * 0.52);
          fg.addColorStop(0, `rgba(255, 240, 195, ${flash.toFixed(3)})`);
          fg.addColorStop(0.5, `rgba(255, 198, 112, ${(flash * 0.42).toFixed(3)})`);
          fg.addColorStop(1, 'rgba(255, 198, 112, 0)');
          ctx.fillStyle = fg;
          ctx.fillRect(0, 0, W, H);
        }
      }

      // --- C. Radial Starburst Sparks from Center ---
      for (const p of burst) {
        const pt = elapsed - p.delay;
        if (pt <= 0 || pt >= p.maxLife) continue;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.28, dt);
        p.vy = p.vy * Math.pow(0.32, dt) + 28 * dt;
        p.rot += p.vRot * dt;
        const lifeFrac = 1 - pt / p.maxLife;
        const al = lifeFrac * lifeFrac * 0.92 * fadeOut;
        if (p.isStar) {
          this._drawFourPointStar(ctx, p.x, p.y, p.r * (0.7 + lifeFrac * 0.5), p.rot, al, '#ffebb3');
        } else {
          ctx.fillStyle = `rgba(255, 224, 145, ${al.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // --- D. Diagonal Golden Meteor Shower ---
      for (const m of meteors) {
        if (elapsed < m.delay) continue;
        const mt = elapsed - m.delay;
        if (mt > m.maxLife) continue;

        m.x += m.vx * dt;
        m.y += m.vy * dt;

        const mEnv = Math.min(1, mt / 0.14) * Math.max(0, 1 - mt / m.maxLife) * fadeOut;
        const mag = Math.hypot(m.vx, m.vy) || 1;
        const tx = m.x - (m.vx / mag) * m.len;
        const ty = m.y - (m.vy / mag) * m.len;

        const grad = ctx.createLinearGradient(m.x, m.y, tx, ty);
        if (m.hue === 'gold') {
          grad.addColorStop(0, `rgba(255, 252, 235, ${(mEnv * 0.98).toFixed(3)})`);
          grad.addColorStop(0.24, `rgba(255, 218, 128, ${(mEnv * 0.82).toFixed(3)})`);
          grad.addColorStop(0.65, `rgba(240, 168, 80, ${(mEnv * 0.34).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(240, 168, 80, 0)');
        } else {
          grad.addColorStop(0, `rgba(255, 255, 255, ${(mEnv * 0.95).toFixed(3)})`);
          grad.addColorStop(0.3, `rgba(222, 236, 255, ${(mEnv * 0.72).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(200, 220, 255, 0)');
        }

        ctx.strokeStyle = grad;
        ctx.lineWidth = m.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(m.x, m.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();

        // Luminous 4-point star head on each shooting star
        this._drawFourPointStar(ctx, m.x, m.y, m.width * 3.8, elapsed * 2.2, mEnv * 0.95, '#fffaf0');

        // Shed fine glowing stardust trail sparks
        if (sparks.length < 180 && Math.random() < 0.55) {
          sparks.push({
            x: m.x + (Math.random() - 0.5) * 6,
            y: m.y + (Math.random() - 0.5) * 6,
            vx: -m.vx * 0.05 + (Math.random() - 0.5) * 32,
            vy: -m.vy * 0.05 + 15 + Math.random() * 25,
            r: 1.2 + Math.random() * 2.2,
            life: 0.55 + Math.random() * 0.45,
            max: 0.8,
          });
        }
      }

      // Update meteor shed sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const a = (s.life / s.max) * 0.85 * fadeOut;
        ctx.fillStyle = `rgba(255, 232, 168, ${Math.min(1, a).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // --- E. Ambient Twinkling Gold-Foil Stars across the Viewport ---
      for (const g of glitters) {
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        if (g.y > H + 12) g.y = -12;
        if (g.x < -12) g.x = W + 12;
        if (g.x > W + 12) g.x = -12;
        const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(elapsed * g.speed + g.phase));
        this._drawFourPointStar(ctx, g.x, g.y, g.r * (0.65 + tw * 0.45), elapsed * 0.5 + g.phase, tw * 0.78 * env, '#ffe8aa');
      }

      ctx.restore();
      this.rafId = requestAnimationFrame(frame);
    };

    this.rafId = requestAnimationFrame(frame);
  }
}
