import { memo, useEffect, useRef } from "react";
import type { WallpaperMotionSpeed } from "./customTheme.js";

export type LiveWallpaperEffectId =
  | "storm-hill"
  | "cyber-rain"
  | "alpine-dawn"
  | "aurora-veil"
  | "abyssal-caustics"
  | "obsidian-nebula";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
  hue: number;
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function createParticles(effect: LiveWallpaperEffectId, count: number): Particle[] {
  const rand = seededRandom(effect.length * 9173 + count * 31);
  const items: Particle[] = [];
  for (let i = 0; i < count; i++) {
    if (effect === "cyber-rain") {
      items.push({
        x: rand(),
        y: rand(),
        vx: -0.045 - rand() * 0.035,
        vy: 0.42 + rand() * 0.45,
        size: 10 + rand() * 20,
        alpha: 0.1 + rand() * 0.24,
        phase: rand() * Math.PI * 2,
        hue: rand() > 0.78 ? 38 : 198,
      });
    } else if (effect === "storm-hill") {
      items.push({
        x: rand(),
        y: 0.18 + rand() * 0.82,
        vx: 0.018 + rand() * 0.036,
        vy: -0.008 + (rand() - 0.5) * 0.014,
        size: 1.1 + rand() * 2.4,
        alpha: 0.25 + rand() * 0.55,
        phase: rand() * Math.PI * 2,
        hue: rand() > 0.35 ? 42 : 96,
      });
    } else if (effect === "alpine-dawn") {
      items.push({
        x: rand(),
        y: rand(),
        vx: 0.008 + rand() * 0.016,
        vy: 0.006 + rand() * 0.012,
        size: 1.2 + rand() * 2.6,
        alpha: 0.22 + rand() * 0.42,
        phase: rand() * Math.PI * 2,
        hue: rand() > 0.5 ? 42 : 200,
      });
    } else {
      items.push({
        x: rand(),
        y: rand(),
        vx: (rand() - 0.5) * 0.008,
        vy: -0.005 - rand() * 0.012,
        size: 0.9 + rand() * 2.1,
        alpha: 0.2 + rand() * 0.65,
        phase: rand() * Math.PI * 2,
        hue: rand() > 0.5 ? 168 : 210,
      });
    }
  }
  return items;
}

function drawStormHillOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  particles: Particle[],
) {
  // 1. 柔和金色侧逆光云隙光束，缓慢呼吸漂移
  ctx.save();
  const beamGrad = ctx.createRadialGradient(
    w * (0.72 + Math.sin(t * 0.18) * 0.04),
    h * (0.2 + Math.cos(t * 0.14) * 0.03),
    0,
    w * 0.7,
    h * 0.24,
    w * 0.55,
  );
  beamGrad.addColorStop(0, "rgba(255, 228, 178, 0.14)");
  beamGrad.addColorStop(0.45, "rgba(218, 196, 165, 0.05)");
  beamGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = beamGrad;
  ctx.fillRect(0, 0, w, h);

  // 2. 草坡微风花粉与蒲公英发光微粒
  for (const p of particles) {
    const px =
      ((((p.x + t * p.vx + Math.sin(t * 0.7 + p.phase) * 0.018) % 1.08) + 1.08) % 1.08) - 0.04;
    const py =
      ((((p.y + t * p.vy + Math.sin(t * 1.15 + p.phase) * 0.022) % 1.08) + 1.08) % 1.08) - 0.04;
    const flicker = 0.55 + 0.45 * Math.sin(t * 1.9 + p.phase);
    const x = px * w;
    const y = py * h;
    const r = p.size * (0.85 + 0.25 * flicker);

    const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
    glow.addColorStop(0, `hsla(${p.hue}, 82%, 88%, ${p.alpha * flicker})`);
    glow.addColorStop(0.5, `hsla(${p.hue}, 70%, 75%, ${p.alpha * flicker * 0.32})`);
    glow.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, r * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. 远景零星滑翔飞鸟剪影（极克制，呼应原野景深）
  ctx.strokeStyle = "rgba(24, 34, 46, 0.42)";
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";
  for (let b = 0; b < 3; b++) {
    const bx = (((0.62 + b * 0.13 + t * (0.008 + b * 0.002)) % 1.2) - 0.1) * w;
    const by = (0.28 + b * 0.045 + Math.sin(t * 0.8 + b * 2.1) * 0.012) * h;
    const flap = Math.sin(t * 4.2 + b * 1.7) * 2.2;
    const span = 5.5 - b * 0.8;
    ctx.beginPath();
    ctx.moveTo(bx - span, by + flap);
    ctx.quadraticCurveTo(bx - span * 0.4, by - 2.2, bx, by);
    ctx.quadraticCurveTo(bx + span * 0.4, by - 2.2, bx + span, by + flap);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCyberRainOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  particles: Particle[],
) {
  ctx.save();
  // 细雨斜织 + 远处霓虹反光脉冲
  const pulse = 0.06 + 0.035 * Math.sin(t * 0.65);
  const ambient = ctx.createRadialGradient(w * 0.8, h * 0.78, 0, w * 0.8, h * 0.78, w * 0.45);
  ambient.addColorStop(0, `rgba(56, 189, 248, ${pulse})`);
  ambient.addColorStop(0.55, `rgba(129, 140, 248, ${pulse * 0.55})`);
  ambient.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = ambient;
  ctx.fillRect(0, 0, w, h);

  ctx.lineCap = "round";
  for (const p of particles) {
    const px = ((((p.x + t * p.vx) % 1.1) + 1.1) % 1.1) - 0.05;
    const py = ((((p.y + t * p.vy) % 1.12) + 1.12) % 1.12) - 0.06;
    const x = px * w;
    const y = py * h;
    const dx = p.vx * p.size * 1.8;
    const dy = p.vy * p.size * 1.15;

    ctx.strokeStyle = `hsla(${p.hue}, 82%, 82%, ${p.alpha})`;
    ctx.lineWidth = p.size > 22 ? 1.15 : 0.75;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();
  }
  ctx.restore();
}

function drawAlpineDawnOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  particles: Particle[],
) {
  ctx.save();
  // 晨雾柔光带缓慢横移
  for (let i = 0; i < 2; i++) {
    const mx = w * (0.3 + i * 0.42 + Math.sin(t * 0.14 + i * 2) * 0.08);
    const my = h * (0.56 + i * 0.14);
    const mist = ctx.createRadialGradient(mx, my, 0, mx, my, w * 0.36);
    mist.addColorStop(0, "rgba(255, 250, 240, 0.14)");
    mist.addColorStop(0.55, "rgba(220, 238, 252, 0.06)");
    mist.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, w, h);
  }
  // 细微晨光雪尘/露珠粒子
  for (const p of particles) {
    const px =
      ((((p.x + t * p.vx + Math.sin(t * 0.5 + p.phase) * 0.015) % 1.05) + 1.05) % 1.05) - 0.025;
    const py = ((((p.y + t * p.vy) % 1.05) + 1.05) % 1.05) - 0.025;
    const twinkle = 0.45 + 0.55 * Math.sin(t * 1.4 + p.phase);
    ctx.fillStyle = `hsla(${p.hue}, 85%, 94%, ${p.alpha * twinkle})`;
    ctx.beginPath();
    ctx.arc(px * w, py * h, p.size * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAuroraVeilScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  particles: Particle[],
  isLight: boolean,
) {
  // 深邃极夜基底或清冷北极晨空
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (isLight) {
    bg.addColorStop(0, "#d9ecfa");
    bg.addColorStop(0.55, "#e7f3f9");
    bg.addColorStop(1, "#cbdce8");
  } else {
    bg.addColorStop(0, "#050912");
    bg.addColorStop(0.5, "#0a1524");
    bg.addColorStop(1, "#08121c");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 星尘微光
  ctx.save();
  for (const p of particles) {
    const twinkle = 0.35 + 0.65 * Math.sin(t * 1.6 + p.phase);
    ctx.fillStyle = isLight
      ? `rgba(15, 76, 117, ${p.alpha * twinkle * 0.25})`
      : `rgba(226, 240, 255, ${p.alpha * twinkle * 0.8})`;
    ctx.beginPath();
    ctx.arc(p.x * w, p.y * h * 0.72, p.size * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // 三层有机波动极光光幕
  ctx.globalCompositeOperation = isLight ? "multiply" : "screen";
  const ribbons = [
    {
      yBase: 0.36,
      amp: 0.08,
      freq: 2.2,
      speed: 0.28,
      color: isLight ? "rgba(11, 122, 94, 0.16)" : "rgba(16, 163, 127, 0.32)",
    },
    {
      yBase: 0.44,
      amp: 0.095,
      freq: 1.7,
      speed: -0.22,
      color: isLight ? "rgba(3, 105, 161, 0.14)" : "rgba(56, 189, 248, 0.26)",
    },
    {
      yBase: 0.31,
      amp: 0.07,
      freq: 2.8,
      speed: 0.19,
      color: isLight ? "rgba(79, 70, 229, 0.12)" : "rgba(129, 140, 248, 0.22)",
    },
  ];
  for (let r = 0; r < ribbons.length; r++) {
    const band = ribbons[r]!;
    ctx.beginPath();
    const steps = 28;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const x = u * w;
      const wave =
        Math.sin(u * Math.PI * band.freq + t * band.speed + r * 1.4) * band.amp +
        Math.cos(u * Math.PI * (band.freq * 0.6) - t * band.speed * 0.8) * (band.amp * 0.55);
      const y = (band.yBase + wave) * h;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();

    const grad = ctx.createLinearGradient(
      0,
      band.yBase * h - h * 0.16,
      0,
      band.yBase * h + h * 0.38,
    );
    grad.addColorStop(0, "rgba(0,0,0,0)");
    grad.addColorStop(0.35, band.color);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fill();
  }
  ctx.restore();

  // 远山剪影增强画框沉浸纵深
  ctx.save();
  ctx.fillStyle = isLight ? "rgba(148, 179, 200, 0.34)" : "rgba(5, 10, 18, 0.84)";
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.84);
  ctx.quadraticCurveTo(w * 0.22, h * 0.72, w * 0.44, h * 0.83);
  ctx.quadraticCurveTo(w * 0.72, h * 0.68, w, h * 0.82);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawAbyssalCausticsScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  particles: Particle[],
  isLight: boolean,
) {
  const bg = ctx.createLinearGradient(0, 0, w * 0.25, h);
  if (isLight) {
    bg.addColorStop(0, "#e0f2fe");
    bg.addColorStop(0.55, "#d4eef8");
    bg.addColorStop(1, "#bae0f0");
  } else {
    bg.addColorStop(0, "#04111e");
    bg.addColorStop(0.55, "#071c2f");
    bg.addColorStop(1, "#030b14");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalCompositeOperation = isLight ? "multiply" : "screen";
  // 斜向水下丁达尔光束
  for (let i = 0; i < 5; i++) {
    const cx = w * (0.12 + i * 0.2 + Math.sin(t * 0.22 + i * 1.3) * 0.05);
    const spread = w * (0.09 + 0.03 * Math.cos(t * 0.3 + i));
    const grad = ctx.createLinearGradient(cx, 0, cx + w * 0.14, h * 0.92);
    const alpha = (isLight ? 0.09 : 0.14) * (0.7 + 0.3 * Math.sin(t * 0.45 + i * 1.9));
    grad.addColorStop(0, `rgba(56, 189, 248, ${alpha})`);
    grad.addColorStop(0.5, `rgba(16, 163, 127, ${alpha * 0.55})`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx - spread * 0.5, 0);
    ctx.lineTo(cx + spread * 0.5, 0);
    ctx.lineTo(cx + w * 0.18 + spread * 1.2, h);
    ctx.lineTo(cx + w * 0.08 - spread * 0.8, h);
    ctx.closePath();
    ctx.fill();
  }

  // 上升生物冷光微粒
  for (const p of particles) {
    const px = (((p.x + Math.sin(t * 0.45 + p.phase) * 0.025) % 1) + 1) % 1;
    const py = ((((p.y + t * p.vy) % 1.06) + 1.06) % 1.06) - 0.03;
    const pulse = 0.45 + 0.55 * Math.sin(t * 1.8 + p.phase);
    const x = px * w;
    const y = py * h;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, p.size * 4);
    glow.addColorStop(
      0,
      isLight
        ? `rgba(3, 105, 161, ${p.alpha * pulse * 0.45})`
        : `rgba(103, 232, 249, ${p.alpha * pulse * 0.78})`,
    );
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y, p.size * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawObsidianNebulaScene(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  t: number,
  particles: Particle[],
  isLight: boolean,
) {
  ctx.fillStyle = isLight ? "#f4f7fb" : "#0b0d12";
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.globalCompositeOperation = isLight ? "multiply" : "screen";
  const clouds = [
    {
      x: 0.28,
      y: 0.36,
      r: 0.44,
      speed: 0.16,
      color: isLight ? "rgba(11, 122, 94, 0.13)" : "rgba(16, 163, 127, 0.24)",
    },
    {
      x: 0.72,
      y: 0.42,
      r: 0.48,
      speed: -0.14,
      color: isLight ? "rgba(79, 70, 229, 0.12)" : "rgba(129, 140, 248, 0.22)",
    },
    {
      x: 0.52,
      y: 0.72,
      r: 0.42,
      speed: 0.12,
      color: isLight ? "rgba(3, 105, 161, 0.11)" : "rgba(56, 189, 248, 0.19)",
    },
  ];
  for (let i = 0; i < clouds.length; i++) {
    const c = clouds[i]!;
    const cx = (c.x + Math.sin(t * c.speed + i * 2.1) * 0.08) * w;
    const cy = (c.y + Math.cos(t * c.speed * 0.8 + i) * 0.06) * h;
    const radius = c.r * Math.max(w, h);
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    grad.addColorStop(0, c.color);
    grad.addColorStop(0.55, c.color.replace(/[\d.]+\)$/u, "0.06)"));
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  for (const p of particles) {
    const angle = p.phase + t * 0.06 * (p.hue > 180 ? 1 : -1);
    const rx = (p.x - 0.5) * Math.cos(angle) - (p.y - 0.5) * Math.sin(angle) + 0.5;
    const ry = (p.x - 0.5) * Math.sin(angle) + (p.y - 0.5) * Math.cos(angle) + 0.5;
    const twinkle = 0.4 + 0.6 * Math.sin(t * 2 + p.phase);
    ctx.fillStyle = isLight
      ? `rgba(79, 70, 229, ${p.alpha * twinkle * 0.35})`
      : `rgba(224, 242, 254, ${p.alpha * twinkle * 0.75})`;
    ctx.beginPath();
    ctx.arc(rx * w, ry * h, p.size * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export const LiveWallpaperCanvas = memo(function LiveWallpaperCanvas({
  effect,
  motionSpeed,
  isLight,
  className,
}: {
  effect: LiveWallpaperEffectId;
  motionSpeed: WallpaperMotionSpeed;
  isLight: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const particleCount = effect === "cyber-rain" ? 78 : effect === "storm-hill" ? 42 : 52;
    const particles = createParticles(effect, particleCount);
    const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    let rafId = 0;
    let disposed = false;
    let lastNow = 0;
    let elapsedSec = 12; // 非零初值，保证首帧即为饱满动态构图

    // 每帧读取布局会迫使浏览器同步计算几何信息；仅在尺寸或像素比例改变时调整画布。
    let w = 0;
    let h = 0;
    let scale = 0;
    const drawFrame = (t: number) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (scale !== dpr) {
        scale = dpr;
        const targetW = Math.max(1, Math.round(w * dpr));
        const targetH = Math.max(1, Math.round(h * dpr));
        if (canvas.width !== targetW) canvas.width = targetW;
        if (canvas.height !== targetH) canvas.height = targetH;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      ctx.clearRect(0, 0, w, h);

      switch (effect) {
        case "storm-hill":
          drawStormHillOverlay(ctx, w, h, t, particles);
          break;
        case "cyber-rain":
          drawCyberRainOverlay(ctx, w, h, t, particles);
          break;
        case "alpine-dawn":
          drawAlpineDawnOverlay(ctx, w, h, t, particles);
          break;
        case "aurora-veil":
          drawAuroraVeilScene(ctx, w, h, t, particles, isLight);
          break;
        case "abyssal-caustics":
          drawAbyssalCausticsScene(ctx, w, h, t, particles, isLight);
          break;
        case "obsidian-nebula":
          drawObsidianNebulaScene(ctx, w, h, t, particles, isLight);
          break;
      }
    };

    const tick = (now: number) => {
      rafId = 0;
      if (disposed || document.hidden) return;
      const effectiveSpeed = reducedMotionMq.matches ? 0 : motionSpeed;
      if (lastNow > 0 && effectiveSpeed > 0) {
        const dt = Math.min(0.08, (now - lastNow) / 1000);
        elapsedSec += dt * effectiveSpeed;
      }
      lastNow = now;
      drawFrame(elapsedSec);
      if (effectiveSpeed > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const restart = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastNow = 0;
      if (!disposed && !document.hidden && w > 0 && h > 0) {
        drawFrame(elapsedSec);
        const effectiveSpeed = reducedMotionMq.matches ? 0 : motionSpeed;
        if (effectiveSpeed > 0) {
          rafId = window.requestAnimationFrame(tick);
        }
      }
    };

    const resizeObserver = new ResizeObserver(([entry]) => {
      if (!entry || disposed) return;
      w = entry.contentRect.width;
      h = entry.contentRect.height;
      scale = 0;
      restart();
    });
    resizeObserver.observe(canvas);
    document.addEventListener("visibilitychange", restart);
    reducedMotionMq.addEventListener("change", restart);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", restart);
      reducedMotionMq.removeEventListener("change", restart);
    };
  }, [effect, isLight, motionSpeed]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-zkali-live-wallpaper-canvas={effect}
      className={className}
    />
  );
});
