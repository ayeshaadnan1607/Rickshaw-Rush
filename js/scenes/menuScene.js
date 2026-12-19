/**
 * Main menu.
 * The start screen: the game title, the best score, the total money, and the
 * buttons Play, Shop, Achievements, How to Play and Quit. "How to play" opens
 * a short controls card on the same screen.
 */
import { dimScreen, drawText, drawPanel, drawButton, buttonRect, hitButton } from "../ui.js";

const BUTTON_W = 260;
const GAP = 14;

const HELP_ROWS = [
  ["W / Up", "Accelerate"],
  ["S / Down", "Brake, then reverse"],
  ["A / D or arrows", "Steer"],
  ["C or wheel", "Zoom level"],
  ["V", "Driver View"],
  ["Space", "Horn"],
  ["Esc", "Pause"],
  ["F11", "Fullscreen"],
];

/**
 * @param {ReturnType<import("../gameManager.js").createGameManager>} game
 */
export function createMenuScene(game) {
  const scene = {
    /** True while the "How to play" card is open. */
    showHelp: false,

    get visible() {
      return game.state === "menu";
    },

    /** The card and its button rectangles for this view size. */
    layout(viewWidth, viewHeight) {
      const x = viewWidth / 2;
      if (scene.showHelp) {
        const cardW = 460;
        const cardH = 440;
        const card = {
          x: x - cardW / 2,
          y: viewHeight / 2 - cardH / 2,
          w: cardW,
          h: cardH,
        };
        return {
          card,
          back: buttonRect(x, card.y + card.h - 74, BUTTON_W, 54),
        };
      }

      // A 540 px card keeps the bottom clear of the hint line under the canvas.
      const cardW = 460;
      const cardH = Math.min(540, Math.max(460, viewHeight - 160));
      const btnH = 46;
      const gap = 10;
      const card = { x: x - cardW / 2, y: viewHeight / 2 - cardH / 2, w: cardW, h: cardH };
      const top = card.y + 196;
      const at = (i) => buttonRect(x, top + i * (btnH + gap), BUTTON_W, btnH);
      return {
        card,
        play: at(0),
        shop: at(1),
        achievements: at(2),
        help: at(3),
        quit: at(4),
      };
    },

    /** "play", "shop", "achievements", "help", "back", "quit" or null. */
    hit(x, y, viewWidth, viewHeight) {
      const buttons = scene.layout(viewWidth, viewHeight);
      if (buttons.back) return hitButton(buttons.back, x, y) ? "back" : null;
      if (hitButton(buttons.play, x, y)) return "play";
      if (hitButton(buttons.shop, x, y)) return "shop";
      if (hitButton(buttons.achievements, x, y)) return "achievements";
      if (hitButton(buttons.help, x, y)) return "help";
      if (hitButton(buttons.quit, x, y)) return "quit";
      return null;
    },

    draw(ctx, viewWidth, viewHeight) {
      dimScreen(ctx, viewWidth, viewHeight, 0.74);
      const buttons = scene.layout(viewWidth, viewHeight);
      const { card } = buttons;
      const cx = viewWidth / 2;
      drawPanel(ctx, card.x, card.y, card.w, card.h);

      if (scene.showHelp) {
        drawText(ctx, "How to play", cx, card.y + 58, { size: 30, weight: "800" });
        drawText(ctx, "Deliver passengers before the clock runs out.", cx, card.y + 92, {
          size: 14,
          weight: "500",
          color: "#aab6c8",
        });

        const left = card.x + 46;
        const right = card.x + card.w - 46;
        HELP_ROWS.forEach(([key, action], i) => {
          const y = card.y + 134 + i * 30;
          ctx.save();
          ctx.font = "700 15px system-ui, sans-serif";
          ctx.fillStyle = "#ffe08a";
          ctx.textAlign = "left";
          ctx.textBaseline = "middle";
          ctx.fillText(key, left, y);

          ctx.font = "500 15px system-ui, sans-serif";
          ctx.fillStyle = "#dbe4f2";
          ctx.textAlign = "right";
          ctx.fillText(action, right, y);
          ctx.restore();
        });

        drawButton(ctx, buttons.back, "Back");
        return;
      }

      drawText(ctx, "RICKSHAW", cx, card.y + 50, { size: 20, weight: "700", color: "#9fb0c8" });
      drawText(ctx, "RUSH", cx, card.y + 90, { size: 48, weight: "800", color: "#ffe08a" });
      drawText(ctx, "Deliver passengers. Beat the clock.", cx, card.y + 122, {
        size: 15,
        weight: "500",
        color: "#c9d3e3",
      });

      // Saved scores in two columns: best score of one round, total money.
      drawText(ctx, "Best score", cx - 108, card.y + 150, { size: 13, weight: "600", color: "#9fb0c8" });
      drawText(ctx, `Rs. ${game.bestScore}`, cx - 108, card.y + 174, { size: 22, weight: "800", color: "#ffffff" });
      drawText(ctx, "Total money", cx + 108, card.y + 150, { size: 13, weight: "600", color: "#9fb0c8" });
      drawText(ctx, `Rs. ${game.totalMoney}`, cx + 108, card.y + 174, { size: 22, weight: "800", color: "#ffe08a" });

      drawButton(ctx, buttons.play, "Play", { primary: true });
      drawButton(ctx, buttons.shop, "Shop");
      drawButton(ctx, buttons.achievements, "Achievements");
      drawButton(ctx, buttons.help, "How to Play");
      drawButton(ctx, buttons.quit, "Quit");

      drawText(ctx, "Steer with A and D, press Space for the horn.", cx, card.y + card.h - 18, {
        size: 12,
        weight: "500",
        color: "#8794a8",
      });
    },
  };

  return scene;
}
