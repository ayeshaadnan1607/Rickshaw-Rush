/**
 * Shop screen.
 * Opens from the main menu and the game-over screen. Shows the total money,
 * the four upgrades with level, effect and price, the four skins with a small
 * preview, and the Reset progress button with its confirmation box.
 *
 * Prices and effects come from PROGRESS_CONFIG. This scene only draws the
 * screen and tells main.js what was clicked.
 */
import { dimScreen, drawText, drawPanel, drawButton, buttonRect, hitButton, roundedRect, FONT } from "../ui.js";
import { PROGRESS_CONFIG } from "../progressConfig.js";

/**
 * @param {ReturnType<import("../progress.js").createProgress>} progress
 */
export function createShopScene(progress) {
  const scene = {
    /** True while the "Reset progress?" box is open. */
    confirmReset: false,

    /** The card, the rows and the buttons for this view size. */
    layout(viewWidth, viewHeight) {
      const cardW = Math.min(540, viewWidth - 16);
      const cardH = Math.min(viewHeight - 16, 680);
      const card = { x: (viewWidth - cardW) / 2, y: (viewHeight - cardH) / 2, w: cardW, h: cardH };
      const pad = 16;
      const innerX = card.x + pad;
      const innerW = card.w - pad * 2;
      const headerH = 56;
      const sectionH = 24;
      const footerH = 44;
      const gapU = 6;
      const gapS = 5;
      const baseContent = 4 * (56 + gapU) + 4 + 4 * (42 + gapS);

      // Shrink the rows a little on a short window so everything fits.
      const available = card.h - headerH - footerH - 20 - sectionH * 2;
      const scale = Math.min(1, Math.max(0.6, available / baseContent));
      const upH = 56 * scale;
      const skinH = 42 * scale;

      let y = card.y + headerH;
      const upTitleY = y + sectionH / 2;
      y += sectionH;
      const upgradeRows = [];
      for (const id of PROGRESS_CONFIG.upgradeOrder) {
        upgradeRows.push({
          id,
          y,
          h: upH,
          buy: { x: innerX + innerW - 108, y: y + (upH - 34) / 2, w: 108, h: 34 },
        });
        y += upH + gapU * scale;
      }
      y += 4;
      const skinTitleY = y + sectionH / 2;
      y += sectionH;
      const skinRows = [];
      for (const id of PROGRESS_CONFIG.skinOrder) {
        skinRows.push({
          id,
          y,
          h: skinH,
          action: { x: innerX + innerW - 108, y: y + (skinH - 30) / 2, w: 108, h: 30 },
        });
        y += skinH + gapS * scale;
      }

      const footerY = card.y + card.h - footerH - 12;
      const halfW = (innerW - 10) / 2;
      const reset = { x: innerX, y: footerY, w: halfW, h: footerH };
      const close = { x: innerX + halfW + 10, y: footerY, w: halfW, h: footerH };

      // Confirmation box in the middle of the screen.
      const dlgW = Math.min(370, card.w - 24);
      const dlgH = 180;
      const dlg = { x: (viewWidth - dlgW) / 2, y: (viewHeight - dlgH) / 2, w: dlgW, h: dlgH };
      const dlgBtnW = (dlgW - 40 - 12) / 2;
      const yes = { x: dlg.x + 20, y: dlg.y + dlgH - 54, w: dlgBtnW, h: 38 };
      const no = { x: yes.x + dlgBtnW + 12, y: yes.y, w: dlgBtnW, h: 38 };

      return {
        card,
        innerX,
        innerRight: innerX + innerW,
        upTitleY,
        upgradeRows,
        skinTitleY,
        skinRows,
        reset,
        close,
        dlg,
        yes,
        no,
      };
    },

    /**
     * What a click at (x, y) means. main.js does the buying and resetting.
     * @returns {{action:string, id?:string}|null}
     */
    hit(x, y, viewWidth, viewHeight) {
      const L = scene.layout(viewWidth, viewHeight);

      if (scene.confirmReset) {
        if (hitButton(L.yes, x, y)) return { action: "reset" };
        if (hitButton(L.no, x, y)) return { action: "cancel-reset" };
        return null;
      }

      if (hitButton(L.close, x, y)) return { action: "close" };
      if (hitButton(L.reset, x, y)) return { action: "ask-reset" };
      for (const row of L.upgradeRows) {
        if (hitButton(row.buy, x, y)) return { action: "upgrade", id: row.id };
      }
      for (const row of L.skinRows) {
        if (hitButton(row.action, x, y)) return { action: "skin", id: row.id };
      }
      return null;
    },

    draw(ctx, viewWidth, viewHeight) {
      dimScreen(ctx, viewWidth, viewHeight, 0.72);
      const L = scene.layout(viewWidth, viewHeight);
      const { card } = L;
      drawPanel(ctx, card.x, card.y, card.w, card.h);

      // Header: title on the left, total money on the right.
      label(ctx, "Shop", L.innerX, card.y + 28, 22, "800", "#ffffff");
      label(ctx, `Money Rs. ${progress.totalMoney}`, L.innerRight, card.y + 28, 15, "700", "#ffe08a", "right");

      // --- Upgrades -------------------------------------------------------
      label(ctx, "Upgrades", L.innerX, L.upTitleY, 12, "700", "#9fb0c8");
      for (const row of L.upgradeRows) {
        const def = PROGRESS_CONFIG.upgrades[row.id];
        const level = progress.upgradeLevel(row.id);
        const maxed = progress.isMaxUpgrade(row.id);
        const price = progress.upgradePrice(row.id);

        ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
        roundedRect(ctx, L.innerX, row.y, L.innerRight - L.innerX, row.h, 10);
        ctx.fill();

        label(ctx, `${def.label}  Lv ${level}/${PROGRESS_CONFIG.maxLevel}`, L.innerX + 12, row.y + row.h * 0.34, 14, "700", "#ffffff");

        // Current effect, and the next level's effect when not at the top.
        let effect = def.effectText(def.effects[level]);
        if (!maxed) effect += `  ->  ${def.effectText(def.effects[level + 1])}`;
        label(ctx, effect, L.innerX + 12, row.y + row.h * 0.72, 12, "500", "#aab6c8");

        const canBuy = !maxed && progress.totalMoney >= price;
        drawButton(ctx, row.buy, maxed ? "MAX" : `Rs. ${price}`, { primary: canBuy });
      }

      // --- Skins ----------------------------------------------------------
      label(ctx, "Skins", L.innerX, L.skinTitleY, 12, "700", "#9fb0c8");
      for (const row of L.skinRows) {
        const def = PROGRESS_CONFIG.skins[row.id];
        const owned = progress.skinOwned(row.id);
        const active = progress.activeSkin === row.id;

        ctx.fillStyle = active ? "rgba(255, 216, 77, 0.1)" : "rgba(255, 255, 255, 0.05)";
        roundedRect(ctx, L.innerX, row.y, L.innerRight - L.innerX, row.h, 10);
        ctx.fill();

        const cy = row.y + row.h / 2;
        drawSkinSwatch(ctx, def, L.innerX + 10, cy);

        label(ctx, def.label, L.innerX + 52, cy, 14, "700", "#ffffff");
        const status = active ? "Selected" : owned ? "Owned" : `Rs. ${def.price}`;
        label(ctx, status, L.innerX + 52 + textWidth(ctx, def.label, "700 14px") + 10, cy + 1, 12, "500", active ? "#ffd84d" : "#aab6c8");

        const canBuy = !owned && progress.totalMoney >= def.price;
        const actionLabel = active ? "Selected" : owned ? "Select" : `Rs. ${def.price}`;
        drawButton(ctx, row.action, actionLabel, { primary: canBuy });
      }

      // --- Footer buttons -------------------------------------------------
      drawButton(ctx, L.reset, "Reset progress");
      drawButton(ctx, L.close, "Close", { primary: true });

      // --- Reset confirmation box ----------------------------------------
      if (scene.confirmReset) {
        dimScreen(ctx, viewWidth, viewHeight, 0.55);
        drawPanel(ctx, L.dlg.x, L.dlg.y, L.dlg.w, L.dlg.h);
        drawText(ctx, "Reset progress?", viewWidth / 2, L.dlg.y + 36, { size: 22, weight: "800", color: "#ffffff" });
        drawText(ctx, "This deletes all money, upgrades, skins,", viewWidth / 2, L.dlg.y + 72, {
          size: 13,
          weight: "500",
          color: "#c9d3e3",
        });
        drawText(ctx, "achievements and stats. It cannot be undone.", viewWidth / 2, L.dlg.y + 92, {
          size: 13,
          weight: "500",
          color: "#c9d3e3",
        });
        drawButton(ctx, L.yes, "Yes, reset", { primary: true });
        drawButton(ctx, L.no, "Cancel");
      }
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

/** Width of one line in the given font. */
function textWidth(ctx, text, font) {
  ctx.save();
  ctx.font = `${font} ${FONT}`;
  const width = ctx.measureText(text).width;
  ctx.restore();
  return width;
}

/** Small 30 x 20 preview of a skin's colours. */
function drawSkinSwatch(ctx, skin, x, y) {
  ctx.save();
  ctx.fillStyle = skin.body;
  roundedRect(ctx, x, y - 10, 30, 20, 6);
  ctx.fill();
  ctx.strokeStyle = skin.bodyStroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = skin.canopy;
  roundedRect(ctx, x + 3, y - 7, 14, 14, 4);
  ctx.fill();

  ctx.fillStyle = skin.stripe;
  ctx.fillRect(x + 9, y - 7, 2, 14);

  if (skin.pattern === "truckArt") {
    ctx.fillStyle = skin.accent;
    ctx.beginPath();
    ctx.arc(x + 22, y - 5, 1.8, 0, Math.PI * 2);
    ctx.arc(x + 25, y + 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
