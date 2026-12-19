/**
 * Map Select screen.
 * Opens after Play on the main menu. Shows the 3 maps with a small preview,
 * their traffic and difficulty values, and their locked state. Locked maps
 * show the total money needed.
 */
import { dimScreen, drawPanel, drawButton, buttonRect, hitButton, roundedRect, FONT } from "../ui.js";
import { MAPS_CONFIG } from "../mapsConfig.js";

const CLOSE_W = 200;
const CLOSE_H = 40;

/**
 * @param {ReturnType<import("../progress.js").createProgress>} progress
 */
export function createMapScene(progress) {
  const scene = {
    /** The card, the map rows and the Back button for this view size. */
    layout(viewWidth, viewHeight) {
      const cardW = Math.min(560, viewWidth - 16);
      const cardH = Math.min(viewHeight - 16, 560);
      const card = { x: (viewWidth - cardW) / 2, y: (viewHeight - cardH) / 2, w: cardW, h: cardH };
      const innerX = card.x + 16;
      const innerW = card.w - 32;
      const headerH = 60;
      const closeY = card.y + card.h - CLOSE_H - 12;
      const listTop = card.y + headerH;
      const listBottom = closeY - 8;
      const gap = 10;
      const count = MAPS_CONFIG.order.length;
      const rowH = Math.min(112, (listBottom - listTop - gap * (count - 1)) / count);
      const rows = MAPS_CONFIG.order.map((id, i) => {
        const y = listTop + i * (rowH + gap);
        const btnW = 108;
        const btnH = 38;
        return {
          id,
          y,
          h: rowH,
          play: { x: innerX + innerW - btnW - 12, y: y + (rowH - btnH) / 2, w: btnW, h: btnH },
        };
      });
      return {
        card,
        innerX,
        innerRight: innerX + innerW,
        rows,
        back: buttonRect(viewWidth / 2, closeY, CLOSE_W, CLOSE_H),
      };
    },

    /**
     * What a click at (x, y) means for main.js:
     * {action:"play", id} for an unlocked map, {action:"locked", id} for a
     * locked one, {action:"close"} for Back, or null.
     */
    hit(x, y, viewWidth, viewHeight) {
      const L = scene.layout(viewWidth, viewHeight);
      if (hitButton(L.back, x, y)) return { action: "close" };
      for (const row of L.rows) {
        const rowRect = { x: L.innerX, y: row.y, w: L.innerRight - L.innerX, h: row.h };
        if (hitButton(rowRect, x, y) || hitButton(row.play, x, y)) {
          if (progress.isMapUnlocked(row.id)) return { action: "play", id: row.id };
          return { action: "locked", id: row.id };
        }
      }
      return null;
    },

    draw(ctx, viewWidth, viewHeight) {
      dimScreen(ctx, viewWidth, viewHeight, 0.76);
      const L = scene.layout(viewWidth, viewHeight);
      const { card } = L;
      drawPanel(ctx, card.x, card.y, card.w, card.h);

      label(ctx, "Choose a map", L.innerX, card.y + 30, 22, "800", "#ffffff");
      label(ctx, `Money Rs. ${progress.totalMoney}`, L.innerRight, card.y + 30, 14, "700", "#ffe08a", "right");
      label(ctx, "Maps unlock with your total money. The unlocked maps stay open.", L.innerX, card.y + 50, 11, "500", "#9fb0c8");

      for (const row of L.rows) {
        const def = MAPS_CONFIG.maps[row.id];
        const unlocked = progress.isMapUnlocked(row.id);
        const active = progress.activeMap === row.id;

        ctx.fillStyle = active && unlocked ? "rgba(255, 216, 77, 0.1)" : "rgba(255, 255, 255, 0.05)";
        roundedRect(ctx, L.innerX, row.y, L.innerRight - L.innerX, row.h, 12);
        ctx.fill();

        // Small preview of the map: ground, road and a detail.
        drawPreview(ctx, def, row.id, L.innerX + 12, row.y + row.h / 2, Math.min(96, row.h - 24));

        const textX = L.innerX + 122;
        const compact = row.h < 92;
        const line1 = row.y + (compact ? 0.24 : 0.2) * row.h;
        const line2 = row.y + (compact ? 0.5 : 0.45) * row.h;
        const line3 = row.y + (compact ? 0.78 : 0.74) * row.h;

        label(ctx, def.label, textX, line1, compact ? 16 : 18, "800", unlocked ? "#ffffff" : "#8a94a6");
        label(ctx, def.desc, textX, line2, compact ? 11 : 12, "500", unlocked ? "#aab6c8" : "#7b8597");

        // Traffic and difficulty line, so each map's settings are clear.
        const traffic = def.traffic;
        const facts = `Traffic x${traffic.speedStart}-${traffic.speedMax} · Cars ${traffic.maxVehicles} · Potholes ${def.potholes} · People ${def.pedestrians.count}`;
        label(ctx, facts, textX, line3, compact ? 10 : 11, "500", unlocked ? "#9fb0c8" : "#77808f");

        const canPlay = unlocked;
        const buttonLabel = canPlay ? "Play" : `Rs. ${def.unlockTotal.toLocaleString("en-US")}`;
        drawButton(ctx, row.play, buttonLabel, { primary: canPlay });

        if (!unlocked) {
          // Locked: state the money still needed.
          label(ctx, "Locked", L.innerRight - 12, row.y + 14, 11, "700", "#ffb0b0", "right");
        }
      }

      drawButton(ctx, L.back, "Back");
    },
  };

  return scene;
}

/** Left or right aligned text, vertically centred on y. */
function label(ctx, text, x, y, size, weight, color, align = "left") {
  ctx.save();
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** Tiny map preview: ground, road shape and one detail, no image files. */
function drawPreview(ctx, def, id, x, cy, size) {
  const h = size;
  const w = 96;
  const top = cy - h / 2;
  const colors = def.colors;
  ctx.save();
  roundedRect(ctx, x, top, w, h, 10);
  ctx.clip();
  ctx.fillStyle = colors.grass;
  ctx.fillRect(x, top, w, h);

  if (id === "oldTown") {
    // Winding road through the middle.
    ctx.strokeStyle = colors.road;
    ctx.lineWidth = h * 0.42;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + w * 0.2, top - 4);
    ctx.quadraticCurveTo(x + w * 0.9, top + h * 0.35, x + w * 0.5, top + h * 0.6);
    ctx.quadraticCurveTo(x + w * 0.1, top + h * 0.8, x + w * 0.8, top + h + 4);
    ctx.stroke();
    ctx.fillStyle = colors.footpath;
    ctx.fillRect(x + 6, top + h * 0.2, 8, 8);
    ctx.fillStyle = "#22252b";
    ctx.beginPath();
    ctx.arc(x + w * 0.55, top + h * 0.55, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Straight road: narrow for Bazaar, wide for Highway.
    const roadW = id === "bazaar" ? w * 0.34 : w * 0.72;
    ctx.fillStyle = colors.road;
    ctx.fillRect(x + (w - roadW) / 2, top, roadW, h);
    ctx.fillStyle = colors.lane;
    ctx.fillRect(x + w / 2 - 1, top, 2, h);
    ctx.fillStyle = colors.footpath;
    ctx.fillRect(x + (w - roadW) / 2 - 8, top, 6, h);
    ctx.fillRect(x + (w + roadW) / 2 + 2, top, 6, h);
    if (id === "bazaar") {
      ctx.fillStyle = "#e0453a";
      ctx.fillRect(x + 5, top + h * 0.3, 12, 9);
      ctx.fillStyle = "#f2b134";
      ctx.fillRect(x + 5, top + h * 0.55, 12, 9);
    } else {
      ctx.fillStyle = "#f2b134";
      ctx.fillRect(x + (w - roadW) / 2 + 3, top + h * 0.25, 5, 5);
      ctx.fillRect(x + (w + roadW) / 2 - 8, top + h * 0.6, 5, 5);
    }
  }
  ctx.restore();
}
