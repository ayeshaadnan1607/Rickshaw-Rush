/**
 * Results scene.
 * Shown when the timer reaches 0 and after Quit. It shows the money earned,
 * the number of deliveries and the saved best score, plus buttons.
 *
 * After a round there are Restart, Shop and Main Menu buttons. After Quit
 * there are Play again and Main Menu buttons.
 */
import { dimScreen, drawText, drawPanel, drawButton, buttonRect, hitButton } from "../ui.js";

const BUTTON_W = 260;
const BUTTON_H = 52;
const GAP = 14;

/** Headline for the card: the reason the round ended. */
function titleFor(game) {
  if (game.state !== "over") return "Thanks for playing";
  return game.endReason === "crashes" ? "Too many crashes!" : "Time's up!";
}

/**
 * @param {ReturnType<import("../gameManager.js").createGameManager>} game
 */
export function createResultsScene(game) {
  const scene = {
    get visible() {
      return game.state === "over" || game.state === "quit";
    },

    /** The card and its button rectangles. */
    layout(viewWidth, viewHeight) {
      const x = viewWidth / 2;
      const over = game.state === "over";
      const cardW = 420;
      const cardH = over ? 540 : 350;
      const card = { x: x - cardW / 2, y: viewHeight / 2 - cardH / 2, w: cardW, h: cardH };
      const top = card.y + (over ? 292 : 200);
      return {
        card,
        primary: buttonRect(x, top, BUTTON_W, BUTTON_H),
        shop: over ? buttonRect(x, top + BUTTON_H + GAP, BUTTON_W, BUTTON_H) : null,
        menu: buttonRect(x, top + (over ? (BUTTON_H + GAP) * 2 : BUTTON_H + GAP), BUTTON_W, BUTTON_H),
      };
    },

    /** "restart", "shop", "menu" or null for a click at (x, y). */
    hit(x, y, viewWidth, viewHeight) {
      const buttons = scene.layout(viewWidth, viewHeight);
      if (hitButton(buttons.primary, x, y)) return "restart";
      if (hitButton(buttons.shop, x, y)) return "shop";
      if (hitButton(buttons.menu, x, y)) return "menu";
      return null;
    },

    draw(ctx, viewWidth, viewHeight) {
      dimScreen(ctx, viewWidth, viewHeight, 0.72);

      const cx = viewWidth / 2;
      const buttons = scene.layout(viewWidth, viewHeight);
      const cardX = buttons.card.x;
      const cardY = buttons.card.y;
      drawPanel(ctx, cardX, cardY, buttons.card.w, buttons.card.h);

      const title = titleFor(game);
      drawText(ctx, title, cx, cardY + 58, {
        size: game.state === "over" ? 32 : 26,
        weight: "800",
        color: "#ffffff",
      });

      if (game.state === "over" && game.isNewBest) {
        drawText(ctx, "New best score!", cx, cardY + 90, {
          size: 15,
          weight: "700",
          color: "#5ef2a2",
        });
      }

      if (game.state === "quit") {
        drawText(ctx, "Your score is saved.", cx, cardY + 100, {
          size: 15,
          weight: "500",
          color: "#aab6c8",
        });
        drawText(ctx, "Best score", cx, cardY + 140, {
          size: 13,
          weight: "600",
          color: "#9fb0c8",
        });
        drawText(ctx, `Rs. ${game.bestScore}`, cx, cardY + 163, {
          size: 22,
          weight: "800",
          color: "#ffe08a",
        });
      } else {
        // Three score rows: label on the left, value on the right.
        const rows = [
          ["Money earned", `Rs. ${game.money}`],
          ["Deliveries", String(game.deliveries)],
          ["Best score", `Rs. ${game.bestScore}`],
        ];
        const rowLeft = cardX + 44;
        const rowRight = cardX + buttons.card.w - 44;
        rows.forEach(([label, value], i) => {
          const y = cardY + 138 + i * 36;
          ctx.save();
          ctx.font = "600 17px system-ui, sans-serif";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillStyle = "#aab6c8";
          ctx.fillText(label, rowLeft, y);

          ctx.font = "800 19px system-ui, sans-serif";
          ctx.textAlign = "right";
          ctx.fillStyle = i === 2 ? "#ffe08a" : "#ffffff";
          ctx.fillText(value, rowRight, y);
          ctx.restore();
        });
      }

      drawButton(ctx, buttons.primary, game.state === "over" ? "Restart" : "Play again", {
        primary: true,
      });
      if (buttons.shop) drawButton(ctx, buttons.shop, "Shop");
      drawButton(ctx, buttons.menu, "Main Menu");
    },
  };

  return scene;
}
