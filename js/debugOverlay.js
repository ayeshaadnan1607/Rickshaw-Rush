/**
 * TEMPORARY debug overlay.
 * Shows the frame rate and how many objects are alive, so leaks and slow
 * frames are easy to spot. In this game there are no engine nodes: the "nodes"
 * are the live game objects plus the DOM nodes of the page. "Made", "freed"
 * and "left over" show whether the objects are cleaned up.
 *
 * Remove this file and its two calls in main.js when the checks are done.
 */

const FONT = "ui-monospace, SFMono-Regular, Menlo, monospace";

export function createDebugOverlay() {
  const overlay = {
    fps: 0,
    frameMs: 0,
    drawMs: 0,
    worstFrameMs: 0,
    made: 0,
    freed: 0,
    leftOver: 0,
    live: 0,
    cars: 0,
    peds: 0,
    holes: 0,
    pooled: 0,
    domNodes: 0,
    _frames: 0,
    _since: 0,

    /** Count one frame. Runs at 4 Hz for the numbers, every frame for the FPS. */
    update(dt, drawMs, world) {
      const { passengers, traffic } = world;
      overlay._frames += 1;
      overlay._since += dt;
      overlay.drawMs = overlay.drawMs * 0.9 + drawMs * 0.1;
      overlay.frameMs = overlay.frameMs * 0.9 + dt * 1000 * 0.1;
      overlay.worstFrameMs = Math.max(overlay.worstFrameMs * 0.995, dt * 1000);

      if (overlay._since >= 0.25) {
        overlay.fps = overlay._frames / overlay._since;
        overlay._frames = 0;
        overlay._since = 0;

        const counts = traffic.counts;
        // Objects that were made by the game (the markers are not counted).
        const madeObjects =
          passengers.effects.length +
          passengers.popups.length +
          counts.vehicles +
          counts.pedestrians +
          counts.potholes;
        const live = madeObjects + (passengers.pickup ? 1 : 0) + (passengers.dropoff ? 1 : 0);

        overlay.live = live;
        overlay.cars = counts.vehicles;
        overlay.peds = counts.pedestrians;
        overlay.holes = counts.potholes;
        overlay.pooled = counts.pooled;
        overlay.made = passengers.stats.created + traffic.stats.created;
        overlay.freed = passengers.stats.freed + traffic.stats.freed;
        overlay.leftOver = overlay.made - overlay.freed - madeObjects;
        // DOM nodes are counted once every 0.25 s, not every frame.
        overlay.domNodes = document.getElementsByTagName("*").length;
      }
    },

    draw(ctx, viewHeight) {
      const lines = [
        `FPS ${overlay.fps.toFixed(0)}  frame ${overlay.frameMs.toFixed(1)}ms  draw ${overlay.drawMs.toFixed(1)}ms`,
        `live ${overlay.live}  cars ${overlay.cars} peds ${overlay.peds} holes ${overlay.holes} pool ${overlay.pooled}`,
        `made ${overlay.made}  freed ${overlay.freed}  left over ${overlay.leftOver}`,
        `DOM nodes ${overlay.domNodes}  worst frame ${overlay.worstFrameMs.toFixed(0)}ms`,
      ];

      ctx.save();
      ctx.font = `12px ${FONT}`;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      const width = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
      const height = lines.length * 16 + 14;
      const x = 14;
      const y = viewHeight - height - 52;
      ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
      ctx.fillRect(x, y, width, height);
      ctx.fillStyle = "#8ef2a8";
      lines.forEach((line, i) => ctx.fillText(line, x + 10, y + 15 + i * 16));
      ctx.restore();
    },
  };

  return overlay;
}
