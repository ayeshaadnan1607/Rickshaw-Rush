/**
 * Start scene.
 * The short "Get ready!" 3-2-1 countdown shown when a round starts.
 * The clock and the rickshaw stay frozen until it ends. The three active
 * missions for the round are listed under the countdown.
 */
import { dimScreen, drawText } from "../ui.js";

/**
 * @param {ReturnType<import("../gameManager.js").createGameManager>} game
 * @param {ReturnType<import("../missions.js").createMissions>} [missions]
 */
export function createStartScene(game, missions = null) {
  return {
    get visible() {
      return game.state === "ready";
    },

    draw(ctx, viewWidth, viewHeight) {
      dimScreen(ctx, viewWidth, viewHeight, 0.55);

      const cx = viewWidth / 2;
      const cy = viewHeight / 2;
      const count = Math.max(1, Math.ceil(game.readyTimer));

      drawText(ctx, "Get ready!", cx, cy - 90, { size: 44, weight: "800", color: "#ffe08a" });
      drawText(ctx, String(count), cx, cy + 16, { size: 132, weight: "800", color: "#ffffff" });
      drawText(ctx, "Drive to the glowing passenger and stop in the ring.", cx, cy + 128, {
        size: 17,
        weight: "500",
        color: "#c9d3e3",
      });

      // Missions for this round.
      const list = missions ? missions.active : [];
      if (list.length === 0) return;
      drawText(ctx, "Missions this round", cx, cy + 166, { size: 14, weight: "700", color: "#9fb0c8" });
      list.forEach((mission, i) => {
        const text = `• ${mission.label}   +Rs. ${mission.reward}`;
        drawText(ctx, text, cx, cy + 192 + i * 25, {
          size: 15,
          weight: "600",
          color: "#ffe08a",
        });
      });
    },
  };
}
