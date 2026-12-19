/**
 * HUD.
 * Draws in screen space, so call it after the camera transform is restored.
 * It shows the money, the round timer, the current objective, short notices
 * and an arrow that points to the current objective when the marker is off
 * screen.
 *
 * Text widths and the arrow sprite are cached, because this runs every frame.
 */

import { PASSENGER_CONFIG } from "./passengerConfig.js";

const FONT = "system-ui, -apple-system, 'Segoe UI', sans-serif";
const MAX_CACHED_WIDTHS = 300;

/** Measured text widths, keyed by font and text. */
const widthCache = new Map();

/** Arrow sprites, one per colour. */
const arrowSprites = new Map();

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {{money:number, objective:string, notice:string, noticeTimer:number,
 *          timeLeft:number}} game
 * @param {number} viewWidth
 * @param {number} viewHeight
 * @param {string} [zoomName] current camera zoom level, for the view panel
 * @param {boolean} [driverView] true in Driver View, which changes the panel
 */
export function drawHud(ctx, game, viewWidth, viewHeight, zoomName = "", driverView = false) {
  ctx.save();
  ctx.textBaseline = "middle";

  // Money, top right.
  ctx.font = `bold 22px ${FONT}`;
  const moneyText = `Rs. ${game.money}`;
  const moneyWidth = textWidth(ctx, moneyText);
  panel(ctx, viewWidth - moneyWidth - 46, 18, moneyWidth + 28, 46);
  ctx.fillStyle = "#ffe08a";
  ctx.textAlign = "right";
  ctx.fillText(moneyText, viewWidth - 32, 42);

  // Crash counter, under the money. It turns red after the first crash.
  ctx.font = `600 15px ${FONT}`;
  const crashText = `Crashes ${game.crashes} / ${game.maxCrashes}`;
  const crashWidth = textWidth(ctx, crashText);
  panel(ctx, viewWidth - crashWidth - 46, 72, crashWidth + 28, 38);
  ctx.fillStyle = game.crashes > 0 ? "#ff9b9b" : "#dbe4f2";
  ctx.textAlign = "right";
  ctx.fillText(crashText, viewWidth - 32, 91);

  // Objective, top left. On a narrow screen it moves below the top row so it
  // does not run into the timer.
  ctx.font = `600 16px ${FONT}`;
  const objectiveWidth = textWidth(ctx, game.objective);
  const objectiveY = viewWidth < 760 ? 74 : 18;
  panel(ctx, 18, objectiveY, objectiveWidth + 28, 42);
  ctx.fillStyle = "#dbe4f2";
  ctx.textAlign = "left";
  ctx.fillText(game.objective, 32, objectiveY + 22);

  // View name and the view controls, under the objective. The HUD is drawn in
  // screen space, so these stay upright in Driver View too.
  let leftY = objectiveY + 50;
  if (zoomName) {
    const lines = [
      { text: `View: ${driverView ? "Driver" : zoomName}`, color: "#dbe4f2" },
    ];
    if (!driverView) lines.push({ text: "C or scroll: zoom", color: "#9fb0c8" });
    lines.push({ text: driverView ? "V: normal view" : "V: driver view", color: "#9fb0c8" });

    ctx.font = `600 13px ${FONT}`;
    const zoomWidth = Math.max(...lines.map((line) => textWidth(ctx, line.text)));
    const zoomY = objectiveY + 50;
    const zoomHeight = 12 + lines.length * 18;
    panel(ctx, 18, zoomY, zoomWidth + 28, zoomHeight);
    ctx.textAlign = "left";
    lines.forEach((line, i) => {
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, 32, zoomY + 18 + i * 18);
    });
    leftY = zoomY + zoomHeight + 8;
  }

  // Passenger on board: type, its rule and the Hurry countdown.
  if (game.passenger) {
    const p = game.passenger;
    let text = `Passenger: ${p.label}`;
    if (p.fareMultiplier !== 1) text += `  fare x${p.fareMultiplier}`;
    if (p.crashMultiplier !== 1) text += `  crash x${p.crashMultiplier}`;
    if (p.hasTime) text += `  ${Math.max(0, p.timeLeft).toFixed(1)}s`;

    ctx.font = `600 15px ${FONT}`;
    const chipWidth = textWidth(ctx, text);
    panel(ctx, 18, leftY, chipWidth + 28, 38);
    ctx.fillStyle = p.color;
    ctx.textAlign = "left";
    ctx.fillText(text, 32, leftY + 20);
    leftY += 46;
  }

  // Weather of this round: small icon, name and the fare bonus.
  drawWeather(ctx, game, leftY);

  // Combo multiplier, under the crash counter. Pops when it rises.
  drawCombo(ctx, game, viewWidth);

  // Round timer, top centre. Red and pulsing under 10 seconds.
  drawTimer(ctx, game, viewWidth);

  // Notice, centred under the top bar. Fades out at the end.
  if (game.notice) {
    const alpha = Math.min(1, game.noticeTimer / 0.35);
    ctx.globalAlpha = alpha;
    ctx.font = `bold 20px ${FONT}`;
    const noticeWidth = textWidth(ctx, game.notice);
    const x = viewWidth / 2;
    panel(ctx, x - noticeWidth / 2 - 18, viewHeight * 0.16 - 22, noticeWidth + 36, 44);
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(game.notice, x, viewHeight * 0.16);
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

/** Weather chip on the left: icon, condition name and the fare bonus. */
function drawWeather(ctx, game, leftY) {
  const weather = game.weather;
  if (!weather) return;

  const bonus = weather.fareMultiplier > 1;
  const text = bonus ? `${weather.label}  fare x${weather.fareMultiplier}` : weather.label;
  ctx.font = `600 15px ${FONT}`;
  const width = textWidth(ctx, text) + 60;
  panel(ctx, 18, leftY, width, 38);

  drawWeatherIcon(ctx, weather.id, 44, leftY + 19);
  ctx.fillStyle = weather.id === "rain" ? "#9cc9ff" : weather.id === "night" ? "#c9c4ff" : "#ffe08a";
  ctx.textAlign = "left";
  ctx.fillText(text, 64, leftY + 20);
}

/** Small 24 px weather icon: sun for clear, cloud and drops for rain, moon for night. */
function drawWeatherIcon(ctx, id, cx, cy) {
  ctx.save();
  if (id === "rain") {
    ctx.fillStyle = "#b9c9de";
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 2, 5, 0, Math.PI * 2);
    ctx.arc(cx + 1, cy - 5, 6.5, 0, Math.PI * 2);
    ctx.arc(cx + 6, cy - 1, 4.5, 0, Math.PI * 2);
    ctx.rect(cx - 9, cy - 2, 19, 5);
    ctx.fill();
    ctx.strokeStyle = "#7fb8ff";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy + 6);
    ctx.lineTo(cx - 7, cy + 11);
    ctx.moveTo(cx + 1, cy + 6);
    ctx.lineTo(cx - 1, cy + 11);
    ctx.moveTo(cx + 7, cy + 6);
    ctx.lineTo(cx + 5, cy + 11);
    ctx.stroke();
  } else if (id === "night") {
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fill();
    // Cut a bite out of the circle to make a crescent moon.
    ctx.fillStyle = "#12161f";
    ctx.beginPath();
    ctx.arc(cx + 4.5, cy - 2.5, 6.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = "#ffd84d";
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffd84d";
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI / 4) * i;
      ctx.moveTo(cx + Math.cos(a) * 7.5, cy + Math.sin(a) * 7.5);
      ctx.lineTo(cx + Math.cos(a) * 10.5, cy + Math.sin(a) * 10.5);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Combo multiplier at the top right, with a short pop when it rises. */
function drawCombo(ctx, game, viewWidth) {
  const text = `Combo x${game.comboMultiplier}`;
  ctx.font = `bold 18px ${FONT}`;
  const width = textWidth(ctx, text) + 28;
  const height = 40;
  const cx = viewWidth - 32 - width / 2;
  const cy = 136;

  // Scale up at the start of the pulse, then ease back to normal size.
  const pulseSeconds = PASSENGER_CONFIG.combo.pulseSeconds;
  const k = pulseSeconds > 0 ? Math.max(0, game.comboPulse) / pulseSeconds : 0;
  const scale = 1 + 0.35 * k;
  const raised = game.comboMultiplier > 1;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  panel(ctx, -width / 2, -height / 2, width, height);
  if (k > 0) {
    ctx.shadowColor = "#ffd84d";
    ctx.shadowBlur = 16 * k;
  }
  ctx.fillStyle = raised ? "#ffd84d" : "#9fb0c8";
  ctx.textAlign = "center";
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

/** Timer at the top centre of the screen. */
function drawTimer(ctx, game, viewWidth) {
  const seconds = Math.max(0, Math.ceil(game.timeLeft));
  const minutes = Math.floor(seconds / 60);
  const text = `${minutes}:${String(seconds % 60).padStart(2, "0")}`;

  // Under 10 seconds it turns red and pulses.
  const low = game.timeLeft < 10;
  const pulse = low ? 1 + 0.07 * Math.sin(game.timeLeft * 9) : 1;

  ctx.save();
  ctx.translate(viewWidth / 2, 41);
  ctx.scale(pulse, pulse);
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.font = `bold 26px ${FONT}`;

  const width = textWidth(ctx, text);
  panel(ctx, -width / 2 - 22, -23, width + 44, 46);

  ctx.fillStyle = low ? "#ff5c5c" : "#ffffff";
  if (low) {
    ctx.shadowColor = "#ff5c5c";
    ctx.shadowBlur = 14;
  }
  ctx.fillText(text, 0, 1);
  ctx.restore();
}

/**
 * Mission and achievement pop-up banner. Drawn over every screen, so it also
 * shows on the menu, the shop and the pause screen.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{banner: object|null}} game
 * @param {number} viewWidth
 * @param {number} viewHeight
 */
export function drawBanner(ctx, game, viewWidth, viewHeight) {
  const banner = game.banner;
  if (!banner) return;

  // Fade in quickly, then fade out at the end of its life.
  const sinceStart = banner.life - banner.timer;
  const alpha = Math.max(0, Math.min(1, Math.min(sinceStart / 0.22, banner.timer / 0.4)));
  if (alpha <= 0) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = `800 20px ${FONT}`;
  const titleWidth = textWidth(ctx, banner.title);
  ctx.font = `600 14px ${FONT}`;
  const subWidth = textWidth(ctx, banner.subtitle);
  const width = Math.max(titleWidth, subWidth) + 58;
  const height = banner.subtitle ? 68 : 46;

  // Small pop at the start. A banner over a screen (results, pause, menu)
  // sits near the top so it does not cover the screen title; in a round it
  // sits below the timer and the notice.
  const pop = 1 + 0.07 * Math.max(0, 1 - sinceStart / 0.2);
  const inRound = game.state === "playing" || game.state === "ready";
  ctx.translate(viewWidth / 2, inRound ? Math.min(viewHeight * 0.3, 190) : 64);
  ctx.scale(pop, pop);
  panel(ctx, -width / 2, -height / 2, width, height);
  ctx.fillStyle = banner.color;
  roundedRect(ctx, -width / 2, -height / 2, 8, height, 4);
  ctx.fill();

  ctx.fillStyle = banner.color;
  ctx.font = `800 20px ${FONT}`;
  ctx.fillText(banner.title, 4, banner.subtitle ? -12 : 1);
  if (banner.subtitle) {
    ctx.fillStyle = "#e8edf7";
    ctx.font = `600 14px ${FONT}`;
    ctx.fillText(banner.subtitle, 4, 15);
  }
  ctx.restore();
}

/**
 * Short control hint, shown at the bottom of the screen at the start of the
 * first round only.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} viewWidth
 * @param {number} viewHeight
 * @param {number} alpha 0 to 1, for the fade out
 */
export function drawControlsHint(ctx, viewWidth, viewHeight, alpha = 1) {
  const lines = ["W / S  drive and brake      A / D  steer", "Space  horn      V  Driver View      Esc  pause"];

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = `600 15px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const width = Math.max(...lines.map((line) => textWidth(ctx, line))) + 48;
  const height = lines.length * 24 + 28;
  const x = viewWidth / 2;
  const y = viewHeight - height - 54;
  panel(ctx, x - width / 2, y, width, height);

  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? "#ffffff" : "#c9d3e3";
    ctx.fillText(line, x, y + 26 + i * 24);
  });
  ctx.restore();
}

/**
 * Arrow at the screen edge that points to the objective.
 * It hides when the marker is already on screen.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number}} camera world point at the centre of the view
 * @param {number} viewWidth
 * @param {number} viewHeight
 * @param {{x:number, y:number}|null} target marker in world space
 * @param {string} color
 */
export function drawObjectiveArrow(ctx, camera, viewWidth, viewHeight, target, color) {
  if (!target) return;

  const cx = viewWidth / 2;
  const cy = viewHeight / 2;
  // The camera scales and turns world space, so the offset is in screen pixels
  // and points the right way in the turned Driver View.
  const offset = camera.screenOffset
    ? camera.screenOffset(target.x, target.y)
    : { x: (target.x - camera.x) * (camera.zoom || 1), y: (target.y - camera.y) * (camera.zoom || 1) };
  const dx = offset.x;
  const dy = offset.y;

  // Keep the arrow inside the view, with a margin from the edges.
  const maxX = Math.max(60, cx - 96);
  const maxY = Math.max(60, cy - 96);
  if (Math.abs(dx) <= maxX && Math.abs(dy) <= maxY) return;

  const scale = Math.min(
    Math.abs(dx) > 0.001 ? maxX / Math.abs(dx) : Infinity,
    Math.abs(dy) > 0.001 ? maxY / Math.abs(dy) : Infinity,
    1
  );
  const ax = cx + dx * scale;
  const ay = cy + dy * scale;

  // The glow is baked into the sprite, so no shadow work happens per frame.
  const sprite = arrowSprite(color);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.drawImage(sprite, -36, -36, 72, 72);
  ctx.restore();
}

/** Build the arrow once per colour, shadow included. */
function arrowSprite(color) {
  let sprite = arrowSprites.get(color);
  if (sprite) return sprite;

  sprite = document.createElement("canvas");
  const scale = 2; // drawn at 2x, then scaled down, so it stays sharp
  sprite.width = 72 * scale;
  sprite.height = 72 * scale;
  const sctx = sprite.getContext("2d");
  sctx.scale(scale, scale);
  sctx.translate(36, 36);
  sctx.shadowColor = color;
  sctx.shadowBlur = 16;
  sctx.fillStyle = color;
  sctx.beginPath();
  sctx.moveTo(16, 0);
  sctx.lineTo(-12, -12);
  sctx.lineTo(-6, 0);
  sctx.lineTo(-12, 12);
  sctx.closePath();
  sctx.fill();

  arrowSprites.set(color, sprite);
  return sprite;
}

/** Text width with a small cache, so measureText does not run every frame. */
function textWidth(ctx, text) {
  const key = `${ctx.font}|${text}`;
  const cached = widthCache.get(key);
  if (cached !== undefined) return cached;

  const width = ctx.measureText(text).width;
  if (widthCache.size > MAX_CACHED_WIDTHS) widthCache.clear();
  widthCache.set(key, width);
  return width;
}

/** Dark rounded panel behind the HUD text. */
function panel(ctx, x, y, w, h) {
  ctx.fillStyle = "rgba(10, 12, 18, 0.62)";
  roundedRect(ctx, x, y, w, h, 12);
  ctx.fill();
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
