/**
 * Shared drawing helpers for the full-screen game screens
 * (start countdown, pause and results).
 */

export const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";

/** Dark layer that dims the game behind a screen. */
export function dimScreen(ctx, viewWidth, viewHeight, alpha = 0.62) {
  ctx.fillStyle = `rgba(8, 10, 16, ${alpha})`;
  ctx.fillRect(0, 0, viewWidth, viewHeight);
}

/** Rounded panel that holds the screen content. */
export function drawPanel(ctx, x, y, w, h, radius = 22) {
  ctx.fillStyle = "rgba(20, 24, 34, 0.96)";
  roundedRect(ctx, x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
  ctx.lineWidth = 2;
  ctx.stroke();
}

/**
 * One line of text.
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} x centre x
 * @param {number} y centre y
 * @param {{size?:number, weight?:string, color?:string}} [style]
 */
export function drawText(ctx, text, x, y, style = {}) {
  const { size = 18, weight = "600", color = "#e8edf7" } = style;
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Button rectangle centred on `centerX`. */
export function buttonRect(centerX, y, w, h) {
  return { x: centerX - w / 2, y, w, h };
}

/** Draw a button with a rounded body and a label. */
export function drawButton(ctx, rect, label, { primary = false } = {}) {
  ctx.save();
  ctx.fillStyle = primary ? "#f2b134" : "rgba(255, 255, 255, 0.1)";
  roundedRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
  ctx.fill();

  ctx.strokeStyle = primary ? "#c9871d" : "rgba(255, 255, 255, 0.22)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.font = `700 18px ${FONT}`;
  ctx.fillStyle = primary ? "#2a1f06" : "#e8edf7";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2);
  ctx.restore();
}

/** True when the point is inside the rectangle. */
export function hitButton(rect, x, y) {
  if (!rect) return false;
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

/** Rounded rectangle path. */
export function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
