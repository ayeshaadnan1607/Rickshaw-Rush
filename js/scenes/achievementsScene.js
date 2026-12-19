/**
 * Achievements screen.
 * Lists every achievement from PROGRESS_CONFIG. Unlocked ones show their name
 * and rule; locked ones show "?".
 */
import { dimScreen, drawPanel, drawButton, buttonRect, hitButton, roundedRect, FONT } from "../ui.js";
import { PROGRESS_CONFIG } from "../progressConfig.js";

const BUTTON_W = 220;
const BUTTON_H = 40;

/**
 * @param {ReturnType<import("../progress.js").createProgress>} progress
 */
export function createAchievementsScene(progress) {
  const scene = {
    /** Achievement ids in display order, and their definitions. */
    ids: PROGRESS_CONFIG.achievementOrder,
    defs: PROGRESS_CONFIG.achievements,

    /** The card, the rows and the Close button for this view size. */
    layout(viewWidth, viewHeight) {
      const cardW = Math.min(560, viewWidth - 16);
      const cardH = Math.min(viewHeight - 16, 690);
      const card = { x: (viewWidth - cardW) / 2, y: (viewHeight - cardH) / 2, w: cardW, h: cardH };
      const ids = scene.ids;
      const listTop = card.y + 66;
      const footerY = card.y + card.h - BUTTON_H - 12;
      const listBottom = footerY - 6;
      const rowH = (listBottom - listTop) / ids.length;
      const rows = ids.map((id, i) => ({ id, y: listTop + i * rowH, h: rowH }));
      return {
        card,
        innerX: card.x + 16,
        innerRight: card.x + card.w - 16,
        rows,
        close: buttonRect(viewWidth / 2, footerY, BUTTON_W, BUTTON_H),
      };
    },

    /** "close" for a click on the Close button, else null. */
    hit(x, y, viewWidth, viewHeight) {
      const L = scene.layout(viewWidth, viewHeight);
      return hitButton(L.close, x, y) ? "close" : null;
    },

    draw(ctx, viewWidth, viewHeight) {
      dimScreen(ctx, viewWidth, viewHeight, 0.72);
      const L = scene.layout(viewWidth, viewHeight);
      const { card } = L;
      drawPanel(ctx, card.x, card.y, card.w, card.h);

      const total = scene.ids.length;
      const count = progress.achievementCount;
      label(ctx, "Achievements", L.innerX, card.y + 30, 22, "800", "#ffffff");
      label(ctx, `${count} / ${total}`, L.innerRight, card.y + 30, 15, "700", "#ffe08a", "right");

      for (const row of L.rows) {
        const def = progress.achievements[row.id] ? scene.defs[row.id] : null;
        const unlocked = Boolean(def);

        ctx.fillStyle = unlocked ? "rgba(127, 242, 192, 0.07)" : "rgba(255, 255, 255, 0.04)";
        roundedRect(ctx, L.innerX, row.y + 1, L.innerRight - L.innerX, row.h - 2, 8);
        ctx.fill();

        // Small status dot on the left.
        ctx.fillStyle = unlocked ? "#7ff2c0" : "#4d5668";
        ctx.beginPath();
        ctx.arc(L.innerX + 14, row.y + row.h / 2, 4.5, 0, Math.PI * 2);
        ctx.fill();

        const compact = row.h < 32;
        const nameSize = compact ? 12 : 14;
        const descSize = compact ? 10 : 11.5;
        const name = unlocked ? def.name : "?";
        const desc = unlocked ? def.desc : "Locked";

        label(ctx, name, L.innerX + 28, row.y + row.h * 0.33, nameSize, "700", unlocked ? "#ffffff" : "#7f8a9c");
        label(ctx, desc, L.innerX + 28, row.y + row.h * 0.70, descSize, "500", unlocked ? "#aab6c8" : "#667082");

        if (unlocked) {
          label(ctx, "Unlocked", L.innerRight - 12, row.y + row.h / 2, compact ? 10 : 11, "700", "#7ff2c0", "right");
        } else {
          label(ctx, "Locked", L.innerRight - 12, row.y + row.h / 2, compact ? 10 : 11, "600", "#667082", "right");
        }
      }

      drawButton(ctx, L.close, "Close", { primary: true });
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
