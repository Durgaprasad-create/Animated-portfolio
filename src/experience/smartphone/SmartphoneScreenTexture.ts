import * as THREE from 'three';
import {
  DEFAULT_INTRO_NOTIFICATION,
  type SmartphoneSurfaceState,
} from '@/experience/smartphone/SmartphoneController';

const SCREEN_W = 512;
const SCREEN_H = 1040;

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const radius = Math.min(r, w * 0.5, h * 0.5);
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

export interface SmartphoneScreenRenderer {
  texture: THREE.CanvasTexture;
  redraw: (surface: SmartphoneSurfaceState, hovered: boolean, pulseAlpha: number) => void;
  dispose: () => void;
}

/**
 * Creates a crisp dynamic 2D canvas texture painted directly onto the 3D
 * smartphone OLED mesh (`09:24` morning lock screen and `"Durga: Hi"` card).
 */
export function createSmartphoneScreenRenderer(): SmartphoneScreenRenderer {
  const canvas = document.createElement('canvas');
  canvas.width = SCREEN_W;
  canvas.height = SCREEN_H;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  const redraw = (surface: SmartphoneSurfaceState, hovered: boolean, pulseAlpha: number): void => {
    if (!ctx) {
      return;
    }

    const w = SCREEN_W;
    const h = SCREEN_H;

    // 1. Soft A Silent Voice morning sky wallpaper gradient
    const sky = ctx.createLinearGradient(0, 0, w * 0.25, h);
    sky.addColorStop(0.0, '#6CA9DF');
    sky.addColorStop(0.45, '#A9D2F0');
    sky.addColorStop(0.78, '#DCEAF5');
    sky.addColorStop(1.0, '#F4EFE4');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Painted soft morning cumulus billow silhouettes on lockscreen wallpaper
    const paintPuff = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
      const grad = ctx.createRadialGradient(cx, cy - ry * 0.25, 4, cx, cy, Math.max(rx, ry));
      grad.addColorStop(0.0, `rgba(255, 251, 242, ${alpha})`);
      grad.addColorStop(0.65, `rgba(232, 241, 250, ${alpha * 0.65})`);
      grad.addColorStop(1.0, 'rgba(220, 232, 245, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    paintPuff(w * 0.72, h * 0.42, 165, 85, 0.78);
    paintPuff(w * 0.28, h * 0.51, 145, 72, 0.64);
    paintPuff(w * 0.54, h * 0.68, 210, 110, 0.48);

    // Status bar
    ctx.fillStyle = 'rgba(20, 32, 48, 0.78)';
    ctx.font = '600 21px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Morning', 34, 46);
    ctx.textAlign = 'right';
    ctx.fillText('100%', w - 34, 46);

    // Morning time display (`09:24`)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#182436';
    ctx.font = '300 116px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      surface.payload.displayTime || DEFAULT_INTRO_NOTIFICATION.displayTime,
      w * 0.5,
      216,
    );

    ctx.fillStyle = 'rgba(24, 36, 54, 0.75)';
    ctx.font = '500 24px system-ui, -apple-system, sans-serif';
    ctx.fillText('Sunday · Peaceful Walk', w * 0.5, 260);

    // Hero notification banner (`Durga` — `Hi`)
    if (surface.notificationExpanded || surface.visible) {
      const cardX = 32;
      const cardY = 345;
      const cardW = w - 64;
      const cardH = 224;

      // Subtle card shadow
      ctx.save();
      ctx.shadowColor = hovered ? 'rgba(44, 74, 112, 0.34)' : 'rgba(20, 32, 48, 0.16)';
      ctx.shadowBlur = hovered ? 32 : 20;
      ctx.shadowOffsetY = 8;
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
      ctx.fillStyle = hovered ? 'rgba(255, 255, 255, 0.98)' : 'rgba(255, 255, 255, 0.94)';
      ctx.fill();
      ctx.restore();

      // Card hairline border
      drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 32);
      ctx.lineWidth = hovered ? 3 : 1.5;
      ctx.strokeStyle = hovered ? '#2C4A70' : 'rgba(255, 255, 255, 0.96)';
      ctx.stroke();

      // Minimal circular monogram avatar
      ctx.fillStyle = '#2C4A70';
      ctx.beginPath();
      ctx.arc(cardX + 54, cardY + 62, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 26px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('D', cardX + 54, cardY + 63);

      // Sender + Timestamp
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#141820';
      ctx.font = '700 28px system-ui, -apple-system, sans-serif';
      ctx.fillText(surface.payload.sender, cardX + 96, cardY + 61);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#627082';
      ctx.font = '500 20px system-ui, -apple-system, sans-serif';
      ctx.fillText('now', cardX + cardW - 28, cardY + 58);

      // Message text ("Hi")
      ctx.textAlign = 'left';
      ctx.fillStyle = '#1E293B';
      ctx.font = '700 42px system-ui, -apple-system, sans-serif';
      ctx.fillText(surface.payload.message, cardX + 32, cardY + 128);

      // Interactive CTA pill inside notification card
      drawRoundedRect(ctx, cardX + 32, cardY + 150, 210, 44, 22);
      ctx.fillStyle = hovered || pulseAlpha > 0.2 ? '#2C4A70' : '#EBF1F6';
      ctx.fill();

      ctx.fillStyle = hovered || pulseAlpha > 0.2 ? '#FFFFFF' : '#2C4A70';
      ctx.font = '600 21px system-ui, -apple-system, sans-serif';
      ctx.fillText('Tap to open →', cardX + 56, cardY + 179);
    }

    // Minimal home indicator bar at bottom
    drawRoundedRect(ctx, w * 0.5 - 78, h - 38, 156, 7, 4);
    ctx.fillStyle = 'rgba(20, 32, 48, 0.35)';
    ctx.fill();

    // Subtle morning light bloom during NOTIFICATION_OPENED -> CAMERA_TRANSITION
    if (pulseAlpha > 0.01) {
      ctx.fillStyle = `rgba(246, 250, 255, ${Math.min(1, pulseAlpha)})`;
      ctx.fillRect(0, 0, w, h);
    }

    texture.needsUpdate = true;
  };

  redraw(
    {
      visible: true,
      notificationExpanded: true,
      portalActive: false,
      payload: DEFAULT_INTRO_NOTIFICATION,
    },
    false,
    0,
  );

  return {
    texture,
    redraw,
    dispose: () => {
      texture.dispose();
    },
  };
}
