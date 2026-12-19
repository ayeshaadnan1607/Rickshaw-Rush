/**
 * Weather scene.
 * Picks Clear, Rain or Night for each round and draws the effects:
 * - Rain: a capped list of streaks and a slight dark tint on the screen.
 * - Night: a dark shade over the world, with a lit area around the rickshaw
 *   and a headlight cone in front of it.
 * The slippery road values live in WEATHER_CONFIG and are read by the
 * rickshaw physics through `slippery`.
 */

import { WEATHER_CONFIG } from "./weatherConfig.js";

/**
 * Create the weather scene.
 * @param {ReturnType<import("./gameManager.js").createGameManager>} game
 */
export function createWeatherScene(game) {
  const scene = {
    conditionId: "clear",
    condition: WEATHER_CONFIG.conditions.clear,
    drops: [],
    dropWidth: 0,
    dropHeight: 0,
    time: 0,

    /** Short name of the current condition: "clear" | "rain" | "night". */
    get id() {
      return scene.conditionId;
    },

    /** True when the traffic must show headlights and tail lights. */
    get night() {
      return scene.condition.headlights;
    },

    /** Road feel for the rickshaw physics. */
    get slippery() {
      return scene.condition.slippery;
    },

    /** New round: pick a new condition at random. */
    reset() {
      scene.pick();
    },

    /** Pick Clear, Rain or Night, weighted by WEATHER_CONFIG.typeChance. */
    pick() {
      const chance = WEATHER_CONFIG.typeChance;
      const roll = Math.random();
      let sum = 0;
      let picked = "clear";
      for (const id of Object.keys(chance)) {
        sum += chance[id];
        if (roll < sum) {
          picked = id;
          break;
        }
      }
      scene.setCondition(picked);
    },

    /** Force a condition, for the test hooks. Unknown names fall back to clear. */
    setCondition(id) {
      const known = WEATHER_CONFIG.conditions[id] ? id : "clear";
      scene.conditionId = known;
      scene.condition = WEATHER_CONFIG.conditions[known];
      scene.drops.length = 0;
      game.setWeather({
        id: known,
        label: scene.condition.label,
        fareMultiplier: scene.condition.fareMultiplier,
      });
    },

    /** One step: move the rain streaks. Rain only runs when it is raining. */
    update(dt, viewWidth, viewHeight) {
      scene.time += dt;
      if (!scene.condition.rain) return;

      ensureDrops(scene, viewWidth, viewHeight);
      const rain = WEATHER_CONFIG.rain;
      const slant = rain.slant;
      for (const drop of scene.drops) {
        drop.y += drop.speed * dt;
        drop.x += drop.speed * slant * dt;
        if (drop.y - drop.length > viewHeight) {
          // Back to the top with a fresh column and speed.
          drop.y = -drop.length - Math.random() * 60;
          drop.x = Math.random() * (viewWidth + 140) - 70;
          drop.speed = rain.speedMin + Math.random() * (rain.speedMax - rain.speedMin);
        } else if (drop.x - drop.length * slant > viewWidth + 70) {
          drop.x = -70;
        }
      }
    },

    /**
     * Night shade in world space, drawn after the world and before the HUD.
     * The shade covers the view except a circle around the rickshaw and, at
     * night, a headlight cone in front of it.
     * @param {CanvasRenderingContext2D} ctx
     * @param {{x:number, y:number, angle:number}} player
     * @param {{x:number, y:number, w:number, h:number}} view visible world rect
     */
    drawNight(ctx, player, view) {
      const darkness = scene.condition.darkness;
      if (darkness <= 0.01) return;

      const night = WEATHER_CONFIG.night;
      const [r, g, b] = night.color;

      ctx.save();
      ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${darkness})`;
      ctx.beginPath();

      // The area to darken: the visible part of the world, with a margin.
      const pad = 240;
      ctx.rect(view.x - pad, view.y - pad, view.w + pad * 2, view.h + pad * 2);

      // Lit circle around the rickshaw, so it stays readable.
      const bodyR = night.bodyRadius;
      ctx.moveTo(player.x + bodyR, player.y);
      ctx.arc(player.x, player.y, bodyR, 0, Math.PI * 2);

      // Headlight cone: a ring sector that starts at the lit circle and does
      // not overlap it, so the even-odd fill does not cancel the light.
      let a0 = 0;
      let a1 = 0;
      if (scene.condition.headlights) {
        a0 = player.angle - night.headlightHalfAngle;
        a1 = player.angle + night.headlightHalfAngle;
        ctx.moveTo(player.x + Math.cos(a0) * bodyR, player.y + Math.sin(a0) * bodyR);
        ctx.arc(player.x, player.y, night.headlightLength, a0, a1);
        ctx.arc(player.x, player.y, bodyR, a1, a0, true);
        ctx.closePath();
      }
      ctx.fill("evenodd");

      // Warm glow inside the headlight cone.
      if (scene.condition.headlights) {
        const grad = ctx.createRadialGradient(player.x, player.y, bodyR, player.x, player.y, night.headlightLength);
        grad.addColorStop(0, night.beamStart);
        grad.addColorStop(0.5, night.beamMid);
        grad.addColorStop(1, "rgba(255, 240, 170, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(player.x, player.y);
        ctx.arc(player.x, player.y, night.headlightLength, a0, a1);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    },

    /**
     * Rain tint and streaks in screen space, drawn before the HUD.
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} viewWidth
     * @param {number} viewHeight
     */
    drawScreen(ctx, viewWidth, viewHeight) {
      const rain = WEATHER_CONFIG.rain;
      const darkness = scene.condition.darkness;

      // Rain darkens the screen a little. A clear night has its own shade in
      // world space, so no screen tint is needed there.
      if (darkness > 0 && !scene.condition.rain) return;

      ctx.save();
      if (scene.condition.rain) {
        ctx.fillStyle = rain.tint;
        ctx.fillRect(0, 0, viewWidth, viewHeight);

        ensureDrops(scene, viewWidth, viewHeight);
        ctx.strokeStyle = rain.color;
        ctx.lineWidth = 1.5;
        ctx.lineCap = "round";
        ctx.beginPath();
        const slant = rain.slant;
        for (const drop of scene.drops) {
          ctx.moveTo(drop.x, drop.y);
          ctx.lineTo(drop.x - drop.length * slant, drop.y - drop.length);
        }
        ctx.stroke();
      }
      ctx.restore();
    },

    /** Number of rain streaks right now, for the tests. */
    get dropCount() {
      return scene.drops.length;
    },
  };

  return scene;
}

/** Build the rain streak list to fit the screen, never above the cap. */
function ensureDrops(scene, viewWidth, viewHeight) {
  const rain = WEATHER_CONFIG.rain;
  const wanted = Math.min(
    rain.maxDrops,
    Math.max(rain.minDrops, Math.round(viewWidth * viewHeight * rain.dropsPerPixel))
  );

  // Same screen size and same count: keep the streaks running.
  if (scene.dropWidth === viewWidth && scene.dropHeight === viewHeight && scene.drops.length === wanted) {
    return;
  }

  scene.dropWidth = viewWidth;
  scene.dropHeight = viewHeight;
  scene.drops.length = 0;
  for (let i = 0; i < wanted; i += 1) {
    scene.drops.push(makeDrop(rain, viewWidth, viewHeight));
  }
}

function makeDrop(rain, viewWidth, viewHeight) {
  return {
    x: Math.random() * (viewWidth + 140) - 70,
    y: Math.random() * viewHeight,
    length: rain.lengthMin + Math.random() * (rain.lengthMax - rain.lengthMin),
    speed: rain.speedMin + Math.random() * (rain.speedMax - rain.speedMin),
  };
}
