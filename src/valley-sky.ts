// One landscape for every RUN column. Only the cloud cover, light and drift vary.
type Context = CanvasRenderingContext2D;
function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d")!;
}

function randomStream(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const unit = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => x * x * (3 - 2 * x);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function noiseField() {
  const grid = Float32Array.from({ length: 256 * 256 }, randomStream(418));
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y);
    const a = i & 255, b = (i + 1) & 255;
    const row = (j & 255) * 256, next = ((j + 1) & 255) * 256;
    const fx = smooth(x - i);
    return lerp(lerp(grid[row + a], grid[row + b], fx),
                lerp(grid[next + a], grid[next + b], fx), smooth(y - j));
  };
}

function skies(noise: ReturnType<typeof noiseField>) {
  const w = 832, h = 160;
  const clear = surface(w, h), wet = surface(w, h);
  const fair = clear.createImageData(w, h), storm = wet.createImageData(w, h);
  // Irregular cloud base. Turn the noise coordinates between octaves so that
  // the rounded, low-frequency forms break up into wisps without a grid.
  const density = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let a = x / 135, b = y / 64, scale = .54, value = 0;
      for (let k = 0; k < 6; k++) {
        value += scale * (noise(a, b) - .5);
        const rotated = 1.67 * a + 1.23 * b;
        b = 1.67 * b - 1.23 * a;
        a = rotated;
        scale *= .55;
      }
      density[y * w + x] = value + .48 - .74 * (y / h) ** 2;
    }
  }
  // Shade toward the sunlit underside using the surrounding cloud thickness.
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      const i = y * w + x, p = i * 4;
      const d = density[i];
      const light = unit(1 - 3 * (x / w - .59) ** 2);
      const rim = d - (density[i + 2 * w + 1] ?? d);
      const relief = d - (density[i + 11 * w + 6] ?? d);
      const lum = 150 * rim + 68 * relief + light * 20;
      const haze = smooth(unit(.15 + .95 * v));
      const cloud = smooth(unit(5 * (d - .36)));
      const grey = 198 - 94 * d + lum + v * 50;
      fair.data[p] = lerp(53 + haze * 167, grey - 8, cloud);
      fair.data[p + 1] = lerp(111 + haze * 124, grey + 9, cloud);
      fair.data[p + 2] = lerp(148 + haze * 80, grey + 19, cloud);
      const deck = smooth(unit(4.2 * (d - .04)));
      const shade = 94 - 95 * d + lum + v * 13;
      const glow = smooth(unit(2.4 * (v - .17) + .96 * Math.abs(x / w - .5)));
      const blue = lerp(93 + haze * 84 + light * 16, shade, deck * (1 - .67 * glow));
      storm.data[p] = blue - 22;
      storm.data[p + 1] = blue + 5;
      storm.data[p + 2] = blue + 20;
      fair.data[p + 3] = storm.data[p + 3] = 255;
    }
  }
  clear.putImageData(fair, 0, 0);
  wet.putImageData(storm, 0, 0);
  return { clear: clear.canvas, wet: wet.canvas };
}

function mountains(noise: ReturnType<typeof noiseField>) {
  const w = 1024, h = 640, ctx = surface(w, h);
  const rng = randomStream(291);
  const layers = [
    ["#647e88", "#a1b6bb"], ["#4f717c", "#87a1a7"], ["#375d66", "#709598"],
    ["#284e53", "#456c6d"], ["#193d40", "#2e5152"], ["#132f31", "#183334"],
  ];
  for (const [k, [ridge, mist]] of layers.entries()) {
    const horizon = 144 + 28 * k;
    const fill = ctx.createLinearGradient(0, horizon - 65, 0, horizon + 12);
    fill.addColorStop(0, ridge);
    fill.addColorStop(1, mist);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w; x++) {
      const valley = Math.abs(x / w - .5 - .09 * Math.sin(k * 2.1));
      const y = horizon - 151 * valley + (noise(x / 164, k + 3) - .5) * 58
        + (noise(x / 42, k + 11) - .5) * 16 + noise(x / 9, k + 20) * 6;
      ctx.lineTo(x, y);
      if (k < 2 || rng() < .54) continue;
      const height = (k - 1) ** 2 * (rng() * 1.72 + .44);
      const radius = height * (.14 + rng() * .1);
      // Build a jagged conifer silhouette into the ridge path.
      for (const side of [-1, 1]) {
        for (let j = 0; j <= 5; j++) {
          const t = side === -1 ? 1 - j / 5 : j / 5;
          ctx.lineTo(x + side * radius * t * (.65 + .55 * rng()), y - height * (1 - t));
          ctx.lineTo(x + side * radius * t * .46, y - height * (1.1 - t));
        }
      }
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h);
    ctx.fill();
  }
  const vignette = ctx.createRadialGradient(w * .49, 150, 100, w * .49, 150, w * .57);
  vignette.addColorStop(0, "#172f3000");
  vignette.addColorStop(.78, "#172f3033");
  vignette.addColorStop(1, "#172f308f");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);
  const fade = ctx.createLinearGradient(0, h * .34, 0, h * .86);
  fade.addColorStop(0, "#172f3000");
  fade.addColorStop(1, "#172f30");
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);
  return ctx.canvas;
}

function landscape() {
  const noise = noiseField();
  return { ...skies(noise), ridges: mountains(noise) };
}
let backdrop: ReturnType<typeof landscape> | undefined;

export function drawSky(ctx: Context, w: number, h: number, rain: number, phase: number) {
  const { clear, wet, ridges } = backdrop ??= landscape();
  const cover = rain > 0 ? Math.min(1, .36 + .14 * Math.log1p(rain)) : 0;
  const offset = w * (-.11 + .10 * Math.sin(phase * .043));
  ctx.save();
  if (cover < 1) ctx.drawImage(clear, offset, 0, w * 1.22, h * .4);
  if (cover > 0) {
    ctx.globalAlpha = cover;
    ctx.drawImage(wet, offset, 0, w * 1.22, h * .4);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(ridges, 0, 0, w, h);
  ctx.restore();
}
