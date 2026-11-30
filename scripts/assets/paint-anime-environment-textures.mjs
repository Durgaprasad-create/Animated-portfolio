import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const rawDir = path.join(repoRoot, 'artwork', 'textures', 'environment', 'raw');
const publicTexDir = path.join(repoRoot, 'public', 'textures', 'environment');

fs.mkdirSync(rawDir, { recursive: true });
fs.mkdirSync(publicTexDir, { recursive: true });

async function renderCanvasToPng(page, width, height, drawFnSource, outputPath) {
  await page.setViewportSize({ width, height });
  await page.setContent(`
    <!doctype html>
    <html>
      <body style="margin:0;padding:0;background:transparent;overflow:hidden;">
        <canvas id="c" width="${width}" height="${height}"></canvas>
      </body>
    </html>
  `);

  await page.evaluate(
    ({ w, h, fnBody }) => {
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      const fn = new Function('ctx', 'w', 'h', fnBody);
      fn(ctx, w, h);
    },
    { w: width, h: height, fnBody: drawFnSource },
  );

  await page.locator('#c').screenshot({ path: outputPath, omitBackground: true });
  console.log(`Painted ${path.basename(outputPath)} (${width}x${height})`);
}

const SKY_PAINTER = `
  // Seamless 360-degree FBM Kyoto Animation / A Silent Voice painted morning sky
  const img = ctx.createImageData(w, h);
  const d = img.data;

  function hash2(ix, iy, periodX) {
    const wx = ((ix % periodX) + periodX) % periodX;
    let n = (Math.imul(wx, 374761393) + Math.imul(iy, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177) | 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  }

  function smoothNoise(x, y, periodX) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy, periodX);
    const b = hash2(ix + 1, iy, periodX);
    const c = hash2(ix, iy + 1, periodX);
    const e = hash2(ix + 1, iy + 1, periodX);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + e) * ux * uy;
  }

  function fbmPeriodic(u, v, baseX, baseY, octaves) {
    let val = 0;
    let amp = 0.5;
    let norm = 0;
    let fx = baseX;
    let fy = baseY;
    for (let o = 0; o < octaves; o++) {
      val += amp * smoothNoise(u * fx, v * fy, fx);
      norm += amp;
      fx *= 2;
      fy *= 2;
      amp *= 0.5;
    }
    return val / norm;
  }

  // BackSide sky dome maps phi=270deg (u=0.75) straight down -Z vista and u=0.63 (+X, -Z) sun azimuth.
  const sunU = 0.63;
  const sunV = 0.44;

  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    // Crisp Kyoto Animation cerulean morning sky gradient visible right down to +3 deg elevation
    let sr, sg, sb;
    if (v < 0.49) {
      const t = v / 0.49;
      sr = 68 + (132 - 68) * Math.pow(t, 1.25);
      sg = 136 + (192 - 136) * Math.pow(t, 1.15);
      sb = 214 + (238 - 214) * Math.pow(t, 1.0);
    } else {
      const t = Math.min(1, (v - 0.49) / 0.09);
      sr = 132 + (222 - 132) * t;
      sg = 192 + (234 - 192) * t;
      sb = 238 + (245 - 238) * t;
    }

    for (let x = 0; x < w; x++) {
      const u = x / w;
      const duRaw = Math.abs(u - sunU);
      const du = Math.min(duRaw, 1 - duRaw);
      const dv = (v - sunV) * 0.65;
      const sunDist = Math.sqrt(du * du + dv * dv);
      const sunBloom = Math.exp(-sunDist * 10.5);
      const sunCore = Math.exp(-sunDist * 30.0);

      // Rich sculpted cumulus cloud banks spanning v ~ 0.39 .. 0.485 (visible above rooftops!)
      // Phase places sculptural cumulus clusters visibly across the u = 0.68 .. 0.88 street corridor
      const bandMask = Math.exp(-Math.pow((v - 0.442) / 0.052, 2));
      const shapeN = fbmPeriodic(u + 0.14, v * 2.0, 6, 6, 6);
      const detailN = fbmPeriodic(u + 0.42, v * 3.0, 14, 12, 5);
      const puffBias = 0.11 * Math.cos((u - 0.74) * 3.0 * Math.PI * 2) * bandMask;
      const density = shapeN * 0.68 + detailN * 0.32 + puffBias;

      const cloudField = density * (0.38 + 0.88 * bandMask);
      const cloudAlpha = Math.max(0, Math.min(1, (cloudField - 0.455) * 9.0));

      // Delicate morning cirrus streaks in upper visible sky
      const cirrusBand = Math.exp(-Math.pow((v - 0.385) / 0.042, 2));
      const cirrusN = fbmPeriodic(u + v * 0.4, v * 4.5, 6, 12, 4);
      const cirrusAlpha = Math.max(0, Math.min(0.45, (cirrusN - 0.50) * 3.8 * cirrusBand));

      // Sunlit warm cream tops -> soft periwinkle-lavender shadow bases
      const topSample = fbmPeriodic(u + 0.132, (v - 0.008) * 2.0, 6, 6, 5);
      const slopeLight = (density - topSample) * 8.4;
      const verticalLight = (0.452 - v) * 3.4;
      const cloudShade = Math.max(0, Math.min(1, 0.50 + slopeLight + verticalLight));
      const cr = 154 + (255 - 154) * cloudShade + sunBloom * 10;
      const cg = 176 + (250 - 176) * cloudShade + sunBloom * 8;
      const cb = 212 + (240 - 212) * cloudShade;

      let r = sr + sunBloom * 32 + sunCore * 22;
      let g = sg + sunBloom * 24 + sunCore * 18;
      let b = sb + sunBloom * 12 + sunCore * 6;

      r = r * (1 - cirrusAlpha) + 252 * cirrusAlpha;
      g = g * (1 - cirrusAlpha) + 249 * cirrusAlpha;
      b = b * (1 - cirrusAlpha) + 243 * cirrusAlpha;

      r = r * (1 - cloudAlpha) + cr * cloudAlpha;
      g = g * (1 - cloudAlpha) + cg * cloudAlpha;
      b = b * (1 - cloudAlpha) + cb * cloudAlpha;

      const horizFade = Math.max(0, Math.min(1, (v - 0.515) / 0.09));
      r = r * (1 - horizFade) + 226 * horizFade;
      g = g * (1 - horizFade) + 236 * horizFade;
      b = b * (1 - horizFade) + 245 * horizFade;

      const idx = (y * w + x) * 4;
      d[idx] = Math.max(0, Math.min(255, r));
      d[idx + 1] = Math.max(0, Math.min(255, g));
      d[idx + 2] = Math.max(0, Math.min(255, b));
      d[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
`;

const HORIZON_PAINTER = `
  // 2.5D Distant Japanese suburban rooftops, hills, and painterly leafy treeline
  ctx.clearRect(0, 0, w, h);

  let seed = 8813;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Distant layered soft blue-sage mountain ridges
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 16) {
    const u = x / w;
    const hill = Math.sin(u * Math.PI * 2.0 + 0.5) * 28 + Math.sin(u * Math.PI * 5.0 + 1.2) * 14;
    ctx.lineTo(x, h * 0.50 - hill);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  const hillGrad = ctx.createLinearGradient(0, h * 0.35, 0, h);
  hillGrad.addColorStop(0.0, 'rgba(182, 204, 222, 0.72)');
  hillGrad.addColorStop(1.0, 'rgba(218, 231, 242, 0.94)');
  ctx.fillStyle = hillGrad;
  ctx.fill();

  // Distant low-rise Japanese houses & small neighborhood rooflines (subtle pastel haze)
  const wallTones = ['#EAE5DC', '#E2E6EA', '#EFEAE0', '#DFE5E1', '#E7DFD5'];
  const roofTones = ['#7B8CA0', '#8692A0', '#6E7F91', '#99897E', '#758A7E'];
  for (let x = -10; x < w + 10; ) {
    const centerRatio = x / w;
    // Keep center street vanishing corridor open over misty foothills instead of blocking the road
    if (centerRatio > 0.45 && centerRatio < 0.55) {
      x += 48;
      continue;
    }
    const bw = 42 + rand() * 54;
    const bh = 42 + rand() * 52; // Low-rise suburban height
    const by = h - bh - 10;
    ctx.fillStyle = wallTones[Math.floor(rand() * wallTones.length)];
    ctx.globalAlpha = 0.78;
    ctx.fillRect(x, by, bw - 3, bh + 12);

    const roofH = 14 + rand() * 14;
    ctx.fillStyle = roofTones[Math.floor(rand() * roofTones.length)];
    if (rand() > 0.22) {
      // Pitched gable/hip roof
      ctx.beginPath();
      ctx.moveTo(x - 4, by);
      ctx.lineTo(x + (bw - 3) * 0.5, by - roofH);
      ctx.lineTo(x + bw + 1, by);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(x - 1, by - 5, bw - 1, 6);
    }

    // Distant subtle window blocks
    ctx.fillStyle = 'rgba(148, 174, 198, 0.40)';
    for (let wy = by + 10; wy < h - 32; wy += 16) {
      for (let wx = x + 7; wx < x + bw - 14; wx += 13) {
        ctx.fillRect(wx, wy, 7, 9);
      }
    }
    x += bw + rand() * 6;
  }

  // Crisp painterly distant tree canopies (leaf dabs, zero blurry balls)
  function drawDistantCanopy(cx, cy, radius) {
    const tones = ['rgba(128,162,122,0.85)', 'rgba(146,182,132,0.85)', 'rgba(166,198,144,0.82)'];
    for (let i = 0; i < 48; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(rand()) * radius;
      const lx = cx + Math.cos(a) * r;
      const ly = cy + Math.sin(a) * r * 0.82;
      const lr = 4 + rand() * 6;
      ctx.fillStyle = tones[i % tones.length];
      ctx.beginPath();
      ctx.ellipse(lx, ly, lr * 1.4, lr * 0.85, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let i = 0; i < 34; i++) {
    drawDistantCanopy(rand() * w, h - 24 - rand() * 42, 16 + rand() * 18);
  }

  // Soft morning atmospheric horizon wash at base
  ctx.globalAlpha = 1.0;
  const mist = ctx.createLinearGradient(0, h * 0.55, 0, h);
  mist.addColorStop(0.0, 'rgba(226, 236, 245, 0.0)');
  mist.addColorStop(1.0, 'rgba(228, 238, 246, 0.78)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, h * 0.55, w, h * 0.45);
`;

const FOLIAGE_PAINTER = `
  // Dense Kyoto Animation painterly deciduous leaf cluster on clean alpha
  ctx.clearRect(0, 0, w, h);

  let seed = 31337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  function drawLeaf(x, y, angle, len, wid, fillStyle, highlightStyle) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);

    ctx.fillStyle = fillStyle;
    ctx.beginPath();
    ctx.moveTo(-len * 0.48, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.52, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.48, 0);
    ctx.closePath();
    ctx.fill();

    if (highlightStyle) {
      ctx.fillStyle = highlightStyle;
      ctx.beginPath();
      ctx.moveTo(-len * 0.25, -wid * 0.06);
      ctx.quadraticCurveTo(len * 0.1, -wid * 0.65, len * 0.44, -wid * 0.04);
      ctx.quadraticCurveTo(len * 0.08, -wid * 0.12, -len * 0.25, -wid * 0.06);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  const cx = w * 0.5;
  const cy = h * 0.5;

  // Dense core olive shadow leaves (gives full natural canopy body)
  const deepTones = ['#38583D', '#406344', '#4B714D'];
  for (let i = 0; i < 250; i++) {
    const r = Math.sqrt(rand()) * w * 0.36;
    const a = rand() * Math.PI * 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    const len = 48 + rand() * 34;
    const wid = len * (0.40 + rand() * 0.14);
    drawLeaf(px, py, a + (rand() - 0.5) * 1.3, len, wid, deepTones[i % deepTones.length], null);
  }

  // Muted sage midtones
  const midTones = ['#5B8553', '#68945C', '#74A166'];
  for (let i = 0; i < 260; i++) {
    const r = Math.sqrt(rand()) * w * 0.38;
    const a = rand() * Math.PI * 2;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r - h * 0.012;
    const len = 42 + rand() * 30;
    const wid = len * (0.38 + rand() * 0.13);
    drawLeaf(px, py, a + (rand() - 0.5) * 1.4, len, wid, midTones[i % midTones.length], 'rgba(154, 198, 118, 0.26)');
  }

  // Sunlit morning highlight leaves on outer/upper crown
  const lightTones = ['#8BB86D', '#9DC776', '#B3D684'];
  for (let i = 0; i < 190; i++) {
    const r = (0.12 + Math.sqrt(rand()) * 0.30) * w;
    const a = rand() * Math.PI * 2;
    const px = cx + Math.cos(a) * r + w * 0.02;
    const py = cy + Math.sin(a) * r - h * 0.035;
    const len = 34 + rand() * 26;
    const wid = len * (0.36 + rand() * 0.12);
    drawLeaf(px, py, a + (rand() - 0.5) * 1.4, len, wid, lightTones[i % lightTones.length], 'rgba(232, 246, 186, 0.48)');
  }
`;

const ASPHALT_PAINTER = `
  ctx.fillStyle = '#6B717C';
  ctx.fillRect(0, 0, w, h);
  let seed = 1029;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(132, 138, 148, 0.10)' : 'rgba(82, 88, 98, 0.11)';
    const rx = rand() * w;
    const ry = rand() * h;
    const rw = 18 + rand() * 68;
    const rh = 90 + rand() * 240;
    ctx.fillRect(rx, ry, rw, rh);
    if (ry + rh > h) {
      ctx.fillRect(rx, ry - h, rw, rh);
    }
  }
  for (let i = 0; i < 8500; i++) {
    ctx.fillStyle = rand() > 0.48 ? 'rgba(166, 172, 180, 0.22)' : 'rgba(72, 76, 84, 0.24)';
    ctx.fillRect(rand() * w, rand() * h, 1 + rand() * 2.5, 1 + rand() * 2.5);
  }
`;

const SIDEWALK_PAINTER = `
  ctx.fillStyle = '#E6E0D3';
  ctx.fillRect(0, 0, w, h);
  let seed = 2048;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const cols = 4, rows = 4, cw = w / cols, ch = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = (rand() - 0.5) * 12;
      ctx.fillStyle = \`rgb(\${Math.round(230 + shade)},\${Math.round(224 + shade)},\${Math.round(211 + shade)})\`;
      ctx.fillRect(c * cw + 2, r * ch + 2, cw - 4, ch - 4);
    }
  }
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,252,245,0.22)' : 'rgba(182,174,160,0.22)';
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 4, 2 + rand() * 4);
  }
  ctx.strokeStyle = 'rgba(164, 156, 142, 0.55)';
  ctx.lineWidth = 3;
  for (let c = 0; c <= cols; c++) { ctx.beginPath(); ctx.moveTo(c * cw, 0); ctx.lineTo(c * cw, h); ctx.stroke(); }
  for (let r = 0; r <= rows; r++) { ctx.beginPath(); ctx.moveTo(0, r * ch); ctx.lineTo(w, r * ch); ctx.stroke(); }
`;

const BRICK_PAINTER = `
  ctx.fillStyle = '#DFD5C6';
  ctx.fillRect(0, 0, w, h);
  let seed = 5511;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const rows = 12, cols = 6, bh = h / rows, bw = w / cols;
  const palette = ['#B67B65', '#A96F5B', '#C08670', '#B0745E', '#BA826B'];
  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset, y = r * bh;
      ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
      ctx.fillRect(x + 3, y + 3, bw - 6, bh - 6);
      ctx.fillStyle = 'rgba(248, 226, 205, 0.16)';
      ctx.fillRect(x + 4, y + 3, bw - 8, 4);
      ctx.fillStyle = 'rgba(72, 46, 38, 0.14)';
      ctx.fillRect(x + 4, y + bh - 6, bw - 8, 3);
    }
  }
  // Subtle painterly plaster/brick grain overlay
  for (let i = 0; i < 4500; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,244,230,0.08)' : 'rgba(65,40,30,0.08)';
    ctx.fillRect(rand() * w, rand() * h, 3 + rand() * 5, 2 + rand() * 4);
  }
`;

const STUCCO_PAINTER = `
  // Soft warm cream anime stucco wall with gentle gouache variation
  ctx.fillStyle = '#F2ECE0';
  ctx.fillRect(0, 0, w, h);
  let seed = 9182;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 280; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255, 252, 245, 0.18)' : 'rgba(222, 212, 194, 0.16)';
    ctx.fillRect(rand() * w, rand() * h, 30 + rand() * 90, 20 + rand() * 70);
  }
  for (let i = 0; i < 5000; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,250,0.16)' : 'rgba(196,186,168,0.15)';
    ctx.fillRect(rand() * w, rand() * h, 2, 2);
  }
`;

const ROOF_PAINTER = `
  ctx.fillStyle = '#4A5769';
  ctx.fillRect(0, 0, w, h);
  let seed = 4271;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const cols = 10, rows = 8, tw = w / cols, th = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * tw, y = r * th;
      const toneShift = Math.round((rand() - 0.5) * 14);
      const g = ctx.createLinearGradient(x, y, x + tw, y);
      g.addColorStop(0.0, 'rgb(' + (61 + toneShift) + ',' + (72 + toneShift) + ',' + (89 + toneShift) + ')');
      g.addColorStop(0.45, 'rgb(' + (89 + toneShift) + ',' + (103 + toneShift) + ',' + (123 + toneShift) + ')');
      g.addColorStop(0.82, 'rgb(' + (78 + toneShift) + ',' + (91 + toneShift) + ',' + (111 + toneShift) + ')');
      g.addColorStop(1.0, 'rgb(' + (54 + toneShift) + ',' + (64 + toneShift) + ',' + (79 + toneShift) + ')');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, tw - 1, th - 3);
      ctx.fillStyle = 'rgba(28, 35, 45, 0.45)';
      ctx.fillRect(x, y + th - 5, tw, 5);
      ctx.fillStyle = 'rgba(196, 218, 236, 0.14)';
      ctx.fillRect(x + tw * 0.25, y + 2, tw * 0.45, 4);
    }
  }
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = rand() > 0.5 ? 'rgba(220,234,248,0.06)' : 'rgba(24,30,40,0.07)';
    ctx.fillRect(rand() * w, rand() * h, 4 + rand() * 8, 2 + rand() * 3);
  }
`;

const STOREFRONT_SIGNS_PAINTER = `
  ctx.fillStyle = '#F3EDE1';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#F7F2E7';
  ctx.fillRect(24, 24, w - 48, h * 0.5 - 36);
  ctx.strokeStyle = '#8F7A62';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, 24, w - 48, h * 0.5 - 36);
  ctx.fillStyle = '#4B3E33';
  ctx.font = 'bold 116px "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('日々のパン', w * 0.5, h * 0.21);
  ctx.fillStyle = '#7A6856';
  ctx.font = '600 34px system-ui, sans-serif';
  ctx.fillText('DAILY BAKERY · MORNING BREAD', w * 0.5, h * 0.34);

  ctx.fillStyle = '#EAF1F5';
  ctx.fillRect(24, h * 0.5 + 12, w - 48, h * 0.5 - 36);
  ctx.strokeStyle = '#5D7B8E';
  ctx.lineWidth = 8;
  ctx.strokeRect(24, h * 0.5 + 12, w - 48, h * 0.5 - 36);
  ctx.fillStyle = '#314554';
  ctx.font = 'bold 96px "Yu Gothic", "Meiryo", "Noto Sans JP", sans-serif';
  ctx.fillText('ひだまりカフェ', w * 0.5, h * 0.71);
  ctx.fillStyle = '#5A7384';
  ctx.font = '600 32px system-ui, sans-serif';
  ctx.fillText('HIDAMARI COFFEE & TEA', w * 0.5, h * 0.84);
`;

const STOREFRONT_INTERIOR_PAINTER = `
  // Soft cozy sunlit bakery/cafe interior backdrop seen through recessed glass windows
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0.0, '#F5EBDC');
  bg.addColorStop(0.55, '#E5D3BA');
  bg.addColorStop(1.0, '#C2A88A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Diagonal morning sunbeam across interior wall
  ctx.fillStyle = 'rgba(255, 248, 224, 0.42)';
  ctx.beginPath();
  ctx.moveTo(w * 0.15, 0);
  ctx.lineTo(w * 0.65, 0);
  ctx.lineTo(w * 0.95, h);
  ctx.lineTo(w * 0.45, h);
  ctx.closePath();
  ctx.fill();

  // Warm wooden shelves & display racks
  ctx.fillStyle = '#9D7B5C';
  ctx.fillRect(w * 0.08, h * 0.42, w * 0.84, 24);
  ctx.fillRect(w * 0.08, h * 0.62, w * 0.84, 24);
  ctx.fillStyle = '#87674B';
  ctx.fillRect(0, h * 0.78, w, h * 0.22);

  // Pastry/bread basket & jar silhouettes
  const items = ['#D49B63', '#C4844C', '#E8C594', '#8DA78E', '#B87A56'];
  for (let row = 0; row < 2; row++) {
    const sy = row === 0 ? h * 0.42 : h * 0.62;
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = items[(row * 6 + i) % items.length];
      const ix = w * (0.14 + i * 0.13);
      ctx.beginPath();
      ctx.ellipse(ix + 26, sy - 18, 34, 22, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }

  // Two understated warm pendant lamps hanging from ceiling
  for (const lx of [w * 0.30, w * 0.70]) {
    ctx.strokeStyle = '#5D5146';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(lx, 0);
    ctx.lineTo(lx, h * 0.19);
    ctx.stroke();
    ctx.fillStyle = '#F7F1E5';
    ctx.beginPath();
    ctx.moveTo(lx - 42, h * 0.26);
    ctx.lineTo(lx + 42, h * 0.26);
    ctx.lineTo(lx + 18, h * 0.18);
    ctx.lineTo(lx - 18, h * 0.18);
    ctx.closePath();
    ctx.fill();
    const glow = ctx.createRadialGradient(lx, h * 0.28, 4, lx, h * 0.28, 95);
    glow.addColorStop(0.0, 'rgba(255, 240, 200, 0.55)');
    glow.addColorStop(1.0, 'rgba(255, 240, 200, 0.0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, h * 0.28, 95, 0, Math.PI * 2);
    ctx.fill();
  }
`;

const VENDING_MACHINE_PAINTER = `
  ctx.fillStyle = '#F2F0EC';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#8CB8D8';
  ctx.fillRect(0, 0, w, h * 0.11);
  ctx.fillStyle = '#E8EEF2';
  ctx.fillRect(36, h * 0.14, w - 72, h * 0.36);
  ctx.strokeStyle = '#B8C1C9';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, h * 0.14, w - 72, h * 0.36);
  const canColors = ['#7AA8C8', '#8FBC8F', '#D9A773', '#E4E0D8', '#C68B83', '#9EB4C9'];
  for (let row = 0; row < 3; row++) {
    const sy = h * (0.18 + row * 0.105);
    ctx.fillStyle = '#C8D0D8';
    ctx.fillRect(46, sy + 52, w - 92, 6);
    for (let col = 0; col < 7; col++) {
      const cx = 66 + col * 58;
      ctx.fillStyle = canColors[(row * 7 + col) % canColors.length];
      ctx.fillRect(cx, sy + 6, 32, 46);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(cx + 4, sy + 10, 6, 36);
      ctx.fillStyle = '#4B5563';
      ctx.fillRect(cx + 4, sy + 53, 24, 5);
    }
  }
  ctx.fillStyle = '#D9D5CE';
  ctx.fillRect(44, h * 0.72, w - 88, h * 0.18);
  ctx.strokeStyle = '#9EA4AC';
  ctx.strokeRect(44, h * 0.72, w - 88, h * 0.18);
  ctx.fillStyle = '#B9C0C7';
  ctx.fillRect(w - 135, h * 0.55, 85, h * 0.12);
`;

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();

  const skyRaw = path.join(rawDir, 'sky-morning.png');
  await renderCanvasToPng(page, 2048, 1024, SKY_PAINTER, skyRaw);

  const horizonRaw = path.join(rawDir, 'distant-horizon.png');
  await renderCanvasToPng(page, 2048, 512, HORIZON_PAINTER, horizonRaw);

  await renderCanvasToPng(
    page,
    1024,
    1024,
    FOLIAGE_PAINTER,
    path.join(rawDir, 'foliage-cluster.png'),
  );
  await renderCanvasToPng(page, 1024, 1024, ASPHALT_PAINTER, path.join(rawDir, 'gouache-road.png'));
  await renderCanvasToPng(
    page,
    1024,
    1024,
    SIDEWALK_PAINTER,
    path.join(rawDir, 'gouache-sidewalk.png'),
  );
  await renderCanvasToPng(page, 1024, 1024, BRICK_PAINTER, path.join(rawDir, 'gouache-brick.png'));
  await renderCanvasToPng(
    page,
    1024,
    1024,
    STUCCO_PAINTER,
    path.join(rawDir, 'gouache-stucco.png'),
  );
  await renderCanvasToPng(page, 1024, 1024, ROOF_PAINTER, path.join(rawDir, 'gouache-roof.png'));
  await renderCanvasToPng(
    page,
    1024,
    1024,
    STOREFRONT_SIGNS_PAINTER,
    path.join(rawDir, 'storefront-signs.png'),
  );
  await renderCanvasToPng(
    page,
    1024,
    1024,
    STOREFRONT_INTERIOR_PAINTER,
    path.join(rawDir, 'storefront-interior.png'),
  );
  await renderCanvasToPng(
    page,
    512,
    1024,
    VENDING_MACHINE_PAINTER,
    path.join(rawDir, 'vending-machine.png'),
  );

  for (const [srcName, dstName] of [
    ['sky-morning.png', 'sky-morning.webp'],
    ['distant-horizon.png', 'distant-horizon.webp'],
  ]) {
    const srcPng = path.join(rawDir, srcName);
    const dstWebp = path.join(publicTexDir, dstName);
    const b64 = fs.readFileSync(srcPng).toString('base64');
    const webpDataUrl = await page.evaluate(async (dataUri) => {
      const img = new Image();
      img.src = dataUri;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      return canvas.toDataURL('image/webp', 0.9);
    }, `data:image/png;base64,${b64}`);
    const outBuf = Buffer.from(webpDataUrl.split(',')[1], 'base64');
    fs.writeFileSync(dstWebp, outBuf);
    console.log(`Optimized ${dstName} (${outBuf.length} bytes)`);
  }
} finally {
  await browser.close();
}
