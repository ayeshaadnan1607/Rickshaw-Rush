/**
 * Traffic manager.
 * Owns the AI traffic, the pedestrians, the potholes and the footpath walkers
 * of one map: spawns them, moves them, frees them off screen, and handles the
 * hits. All numbers come from the map config (MAPS_CONFIG) and the shared
 * defaults in TRAFFIC below.
 *
 * There is no engine node tree here: a "freed" vehicle goes back into a pool
 * and is reused for the next spawn, so nothing piles up over time. Switching
 * maps calls dispose(), which drops every live object and every pool.
 */

import { ROUND } from "./gameManager.js";
import { VEHICLE_KINDS, createVehicle, updateVehicle, drawVehicle, drawVehicleGlows } from "./scenes/vehicleScene.js";
import { createPedestrian, updatePedestrian, drawPedestrian, reactToHorn } from "./scenes/pedestrianScene.js";
import { createPothole, updatePothole, drawPothole } from "./scenes/potholeScene.js";

/** Shared traffic defaults. Each map overrides some of them in MAPS_CONFIG. */
export const TRAFFIC = {
  maxVehicles: 5,          // most AI vehicles on screen at the same time
  maxPedestrians: 0,       // crossing pedestrians stay off: nobody walks into the road
  potholes: 0,             // potholes per map, from the map config

  spawnInterval: 1.5,      // seconds between vehicle spawns at the start
  minSpawnInterval: 0.85,  // fastest spawn rate, at full difficulty
  rampSeconds: 80,         // seconds until the traffic is at full difficulty
  speedStart: 0.85,        // vehicle speed multiplier at the start
  speedMax: 1.5,           // vehicle speed multiplier at full difficulty

  pedestrianInterval: 3,
  pedestrianMinInterval: 1.2,
  pedestrianSpeedMin: 47,
  pedestrianSpeedMax: 77,
  hornRadius: 520,         // how far the horn reaches

  spawnMargin: 140,        // how far outside the view vehicles appear
  freeMargin: 700,         // how far outside the view they are freed
  potholeCooldown: 2,      // seconds before the same hole bumps the rickshaw again
  potholeSlowSeconds: 0.7, // seconds of reduced top speed after a pothole
  potholeHitspeed: 60,     // minimum speed for a pothole to count

  hitMoney: 100,           // rupees lost per crash
  hitSeconds: 3,           // seconds lost per crash
  invincibleSeconds: 1.5,  // no second hit for this long after a crash
  bounce: 210,             // px/s pushed back on impact
  hitRadius: 30,           // the rickshaw's collision radius
};

/**
 * Create the traffic manager for one map.
 * @param {ReturnType<import("./scenes/mainScene.js").createMapLayout>} layout
 * @param {ReturnType<import("./gameManager.js").createGameManager>} game
 * @param {{passengers: object, camera: object, audio?: object, progress?: object}} helpers
 */
export function createTrafficManager(layout, game, helpers) {
  // Map traffic values override the shared defaults.
  const rules = {
    ...TRAFFIC,
    ...(layout.config.traffic || {}),
    potholes: layout.config.potholes || 0,
  };
  const people = layout.config.pedestrians || { count: 0, speedMin: 28, speedMax: 50 };

  // Lanes: the left two drive down, the right two drive up.
  const lanes = [0, 1, 2, 3].map((i) => ({ index: i, direction: i < 2 ? 1 : -1 }));

  const scene = {
    layout,
    rules,
    lanes,
    game,
    helpers,
    vehicles: [],
    pedestrians: [],
    potholes: [],
    walkers: [],
    // Freed objects wait here and are reused, so nothing grows.
    vehiclePool: [],
    pedestrianPool: [],
    spawnTimer: 0,
    pedestrianTimer: 0,
    difficulty: 0,
    spawnInterval: rules.spawnInterval,
    speedFactor: rules.speedStart,
    // Counters for the debug overlay.
    stats: { created: 0, freed: 0 },

    /** Clear the road, then place potholes, walkers and a little traffic. */
    reset(player, viewHeight = 720) {
      // Put every live object back in its pool. No object is left behind.
      scene.stats.freed += scene.vehicles.length + scene.pedestrians.length;
      for (const vehicle of scene.vehicles) scene.vehiclePool.push(vehicle);
      for (const pedestrian of scene.pedestrians) scene.pedestrianPool.push(pedestrian);
      scene.vehicles.length = 0;
      scene.pedestrians.length = 0;

      // Potholes are placed fresh every round from the map config.
      scene.stats.freed += scene.potholes.length;
      scene.potholes.length = 0;
      placePotholes(scene, player);

      // Footpath walkers of this map (Bazaar has many, Highway none).
      resetWalkers(scene, player);

      scene.spawnTimer = 0.6;
      scene.pedestrianTimer = 2;
      scene.difficulty = 0;
      scene.spawnInterval = rules.spawnInterval;
      scene.speedFactor = rules.speedStart;

      // A few vehicles already on the road, so the round does not start empty.
      for (let i = 0; i < 2; i += 1) spawnVehicle(scene, player, viewHeight, true);
    },

    /** Drop every live object and every pool: used when the map changes. */
    dispose() {
      scene.stats.freed += scene.vehicles.length + scene.pedestrians.length + scene.potholes.length + scene.walkers.length;
      scene.vehicles.length = 0;
      scene.pedestrians.length = 0;
      scene.potholes.length = 0;
      scene.walkers.length = 0;
      scene.vehiclePool.length = 0;
      scene.pedestrianPool.length = 0;
    },

    /** One step of traffic, pedestrians, potholes and collisions. */
    update(dt, player, viewHeight) {
      const layout = scene.layout;
      // Difficulty climbs from 0 to 1 over the first part of the round.
      const elapsed = Math.max(0, ROUND.time - game.timeLeft);
      const t = clamp(elapsed / rules.rampSeconds, 0, 1);
      scene.difficulty = t;
      scene.spawnInterval = lerp(rules.spawnInterval, rules.minSpawnInterval, t);
      scene.speedFactor = lerp(rules.speedStart, rules.speedMax, t);

      const view = {
        halfHeight: viewHeight / 2,
        spawn: viewHeight / 2 + TRAFFIC.spawnMargin,
        free: viewHeight / 2 + TRAFFIC.freeMargin,
      };

      // --- Vehicles -------------------------------------------------------
      scene.spawnTimer -= dt;
      if (scene.spawnTimer <= 0) {
        scene.spawnTimer = scene.spawnInterval;
        spawnVehicle(scene, player, viewHeight, false);
      }

      for (let i = scene.vehicles.length - 1; i >= 0; i -= 1) {
        const vehicle = scene.vehicles[i];
        updateVehicle(vehicle, dt, layout);

        if (isOffScreen(vehicle, player, view, layout)) {
          recycle(scene, scene.vehicles, scene.vehiclePool, i);
          continue;
        }

        if (player.invincible <= 0) {
          const distance = Math.hypot(player.x - vehicle.x, player.y - vehicle.y);
          if (distance < vehicle.radius + TRAFFIC.hitRadius) {
            hitPlayer(scene, player, vehicle.x, vehicle.y);
          }
        }
      }

      // --- Crossing pedestrians (off by default) -------------------------
      scene.pedestrianTimer -= dt;
      if (scene.pedestrianTimer <= 0) {
        scene.pedestrianTimer = lerp(TRAFFIC.pedestrianInterval, TRAFFIC.pedestrianMinInterval, t);
        spawnPedestrian(scene, player, viewHeight);
      }

      for (let i = scene.pedestrians.length - 1; i >= 0; i -= 1) {
        const pedestrian = scene.pedestrians[i];
        updatePedestrian(pedestrian, dt);

        const away = Math.abs(pedestrian.y - player.y) > view.free + 300;
        const crossed = pedestrian.x < layout.roadLeft(pedestrian.y) - 150 || pedestrian.x > layout.roadRight(pedestrian.y) + 150;
        if (away || crossed) {
          recycle(scene, scene.pedestrians, scene.pedestrianPool, i);
          continue;
        }

        if (player.invincible <= 0) {
          const distance = Math.hypot(player.x - pedestrian.x, player.y - pedestrian.y);
          if (distance < pedestrian.radius + TRAFFIC.hitRadius) {
            hitPlayer(scene, player, pedestrian.x, pedestrian.y);
            recycle(scene, scene.pedestrians, scene.pedestrianPool, i);
          }
        }
      }

      // --- Footpath walkers (Bazaar and Old Town) ------------------------
      updateWalkers(scene, dt, player);

      // --- Potholes -------------------------------------------------------
      for (const pothole of scene.potholes) {
        updatePothole(pothole, dt);
        if (pothole.cooldown > 0) continue;
        if (player.speed < TRAFFIC.potholeHitspeed) continue;

        const distance = Math.hypot(player.x - pothole.x, player.y - pothole.y);
        if (distance > pothole.radius + 20) continue;

        // Slow down for a moment and shake the camera a little.
        pothole.cooldown = TRAFFIC.potholeCooldown;
        player.slowTimer = TRAFFIC.potholeSlowSeconds;
        player.vx *= 0.55;
        player.vy *= 0.55;
        player.speed = Math.hypot(player.vx, player.vy);
        helpers.camera.shake(4, 0.3);
        helpers.audio?.play("pothole");
        helpers.passengers.addEffect(pothole.x, pothole.y, "#d8d2b8");
      }
    },

    /** Space: sound the horn. Returns how many people heard it. */
    horn(player) {
      helpers.passengers.addEffect(player.x, player.y - 10, "#ffe08a");
      let heard = 0;
      for (const pedestrian of scene.pedestrians) {
        if (Math.hypot(pedestrian.x - player.x, pedestrian.y - player.y) > TRAFFIC.hornRadius) continue;
        reactToHorn(pedestrian);
        heard += 1;
      }
      for (const walker of scene.walkers) {
        if (Math.hypot(walker.x - player.x, walker.y - player.y) > TRAFFIC.hornRadius) continue;
        reactToHorn(walker);
        heard += 1;
      }
      return heard;
    },

    /** Potholes under everything, then the moving traffic and people. */
    draw(ctx) {
      for (const pothole of scene.potholes) drawPothole(ctx, pothole);
      for (const vehicle of scene.vehicles) drawVehicle(ctx, vehicle);
      for (const pedestrian of scene.pedestrians) drawPedestrian(ctx, pedestrian);
      for (const walker of scene.walkers) drawPedestrian(ctx, walker);
    },

    /** Night only: headlight and tail light glows, drawn over the night shade. */
    drawLights(ctx) {
      for (const vehicle of scene.vehicles) drawVehicleGlows(ctx, vehicle);
    },

    /** Live object counts for the debug overlay and the map switch test. */
    get counts() {
      return {
        vehicles: scene.vehicles.length,
        pedestrians: scene.pedestrians.length,
        potholes: scene.potholes.length,
        walkers: scene.walkers.length,
        pooled: scene.vehiclePool.length + scene.pedestrianPool.length,
      };
    },
  };

  return scene;
}

/** Spawn one vehicle from the pool, outside the view. */
function spawnVehicle(scene, player, viewHeight, initial) {
  const layout = scene.layout;
  if (scene.vehicles.length >= scene.rules.maxVehicles) return false;

  // Try a few lanes so one busy lane does not block every spawn.
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const lane = scene.lanes[Math.floor(Math.random() * scene.lanes.length)];
    const outside = viewHeight / 2 + TRAFFIC.spawnMargin;
    const offset = initial ? outside + Math.random() * 500 : outside;
    // Spawn behind the vehicle's own direction of travel, so it drives across
    // the view and not away from it.
    const y = player.y - lane.direction * offset;

    // No room outside the map? Then wait for the next try.
    if (y < 120 || y > layout.height - 120) continue;

    // Keep a gap from the vehicles already in this lane.
    const crowded = scene.vehicles.some(
      (vehicle) => vehicle.lane === lane.index && Math.abs(vehicle.y - y) < 220
    );
    if (crowded) continue;

    const kind = pickKind();
    const spec = VEHICLE_KINDS[kind];
    const base = lerp(spec.minSpeed, spec.maxSpeed, Math.random()) * scene.speedFactor;
    const vehicle = scene.vehiclePool.pop() || createVehicle(kind, 0, 0, lane.direction, base);

    // Reuse the pooled object: give it the new values.
    vehicle.kind = kind;
    vehicle.lane = lane.index;
    vehicle.offset = (Math.random() - 0.5) * 16;
    vehicle.y = y;
    vehicle.x = layout.laneCenter(lane.index, y) + vehicle.offset;
    vehicle.direction = lane.direction;
    vehicle.speed = base;
    vehicle.angle = Math.atan2(lane.direction, lane.direction * layout.roadSlope(y));
    vehicle.radius = spec.radius;
    vehicle.length = spec.length;
    vehicle.width = spec.width;
    vehicle.color = spec.colors[Math.floor(Math.random() * spec.colors.length)];

    scene.vehicles.push(vehicle);
    scene.stats.created += 1;
    return true;
  }

  return false;
}

/** Spawn one crossing pedestrian from the pool (off on every map now). */
function spawnPedestrian(scene, player, viewHeight) {
  if (scene.pedestrians.length >= scene.rules.maxPedestrians) return;

  const direction = Math.random() < 0.5 ? 1 : -1;
  const startX = direction > 0 ? scene.layout.roadLeft(player.y) - 70 : scene.layout.roadRight(player.y) + 70;
  const y = clamp(player.y + (Math.random() - 0.5) * viewHeight * 0.65, 140, scene.layout.height - 140);

  const crowded = scene.pedestrians.some((pedestrian) => Math.abs(pedestrian.y - y) < 110);
  if (crowded) return;

  const speed = lerp(TRAFFIC.pedestrianSpeedMin, TRAFFIC.pedestrianSpeedMax, Math.random());
  const pedestrian = scene.pedestrianPool.pop() || createPedestrian(startX, y, direction, speed);

  pedestrian.x = startX;
  pedestrian.y = y;
  pedestrian.direction = direction;
  pedestrian.speed = speed;
  pedestrian.reaction = "none";
  pedestrian.reactionTimer = 0;
  pedestrian.walk = Math.random() * Math.PI * 2;
  pedestrian.color = ["#e77aa8", "#7ad0e7", "#e7c47a", "#9ee77a"][Math.floor(Math.random() * 4)];

  scene.pedestrians.push(pedestrian);
  scene.stats.created += 1;
}

/** Place the fixed potholes of the map, spread over the driving lanes. */
function placePotholes(scene, player) {
  const layout = scene.layout;
  if (scene.rules.potholes <= 0) return;

  let tries = 0;
  while (scene.potholes.length < scene.rules.potholes && tries < 900) {
    tries += 1;
    const lane = Math.floor(Math.random() * 4);
    const y = randomBetween(260, layout.height - 260);
    const x = layout.laneCenter(lane, y) + randomBetween(-layout.laneWidth * 0.3, layout.laneWidth * 0.3);

    // Keep the start area clear.
    if (Math.abs(y - player.y) < 520 && Math.abs(x - player.x) < 320) continue;
    // Keep the holes apart, so they do not overlap.
    if (scene.potholes.some((hole) => Math.hypot(hole.x - x, hole.y - y) < 420)) continue;

    scene.potholes.push(createPothole(x, y, randomBetween(26, 34)));
    scene.stats.created += 1;
  }
}

const WALKER_COLORS = ["#e77aa8", "#7ad0e7", "#e7c47a", "#9ee77a", "#d98a5f", "#b08cff"];

/** Build the footpath walkers of this map near the rickshaw. */
function resetWalkers(scene, player) {
  scene.walkers.length = 0;
  const count = (scene.layout.config.pedestrians || {}).count || 0;
  for (let i = 0; i < count; i += 1) {
    const walker = {
      x: 0, y: 0, sideIndex: 0, offset: 0, dirY: 1, speed: 30,
      walk: Math.random() * Math.PI * 2,
      color: WALKER_COLORS[i % WALKER_COLORS.length],
      reaction: "none", reactionTimer: 0,
    };
    placeWalker(scene, walker, player);
    scene.walkers.push(walker);
  }
}

/** Put one walker on a footpath near the player, inside the map limits. */
function placeWalker(scene, walker, player) {
  const fp = scene.layout.footpaths;
  const people = scene.layout.config.pedestrians || {};
  walker.sideIndex = Math.random() < 0.5 ? 0 : 1;
  walker.offset = (Math.random() * 2 - 1) * 0.8;
  walker.y = clamp(player.y + randomBetween(-900, 900), fp.minY + 80, fp.maxY - 80);
  walker.dirY = Math.random() < 0.5 ? 1 : -1;
  walker.speed = randomBetween(people.speedMin || 28, people.speedMax || 50);
  walker.walk = Math.random() * Math.PI * 2;
  walker.reaction = "none";
  walker.reactionTimer = 0;
  updateWalkerX(scene, walker);
}

/** Footpath walkers stroll along the footpath; they never cross the road. */
function updateWalkers(scene, dt, player) {
  if (scene.walkers.length === 0) return;
  const fp = scene.layout.footpaths;
  for (const walker of scene.walkers) {
    if (walker.reactionTimer > 0) {
      walker.reactionTimer -= dt;
      if (walker.reactionTimer <= 0) {
        walker.reaction = "none";
        walker.reactionTimer = 0;
      }
    }
    // Far from the player: move to a fresh spot near the view.
    if (Math.abs(walker.y - player.y) > 1300) {
      placeWalker(scene, walker, player);
      continue;
    }

    const factor = walker.reaction === "pause" ? 0 : walker.reaction === "hurry" ? 1.8 : 1;
    walker.y += walker.speed * walker.dirY * factor * dt;
    if (walker.y < fp.minY + 80) {
      walker.y = fp.minY + 80;
      walker.dirY = 1;
    } else if (walker.y > fp.maxY - 80) {
      walker.y = fp.maxY - 80;
      walker.dirY = -1;
    }
    walker.walk += dt * (walker.reaction === "hurry" ? 14 : 8);
    updateWalkerX(scene, walker);
  }
}

/** Set the x from the footpath at the walker's y. */
function updateWalkerX(scene, walker) {
  const fp = scene.layout.footpaths;
  const path = fp.sides[walker.sideIndex] || fp.sides[0];
  const minX = path.minX(walker.y);
  const maxX = path.maxX(walker.y);
  const half = Math.max(4, (maxX - minX) / 2 - 14);
  walker.x = (minX + maxX) / 2 + walker.offset * half;
}

/** Take an object out of the live list and put it in its pool. */
function recycle(scene, list, pool, index) {
  pool.push(list[index]);
  list[index] = list[list.length - 1];
  list.pop();
  scene.stats.freed += 1;
}

/** True when a vehicle is far enough away that nobody can see it. */
function isOffScreen(vehicle, player, view, layout) {
  if (vehicle.y < -200 || vehicle.y > layout.height + 200) return true;
  return Math.abs(vehicle.y - player.y) > view.free + 300;
}

/** Rupees, seconds and a crash for one hit. */
function hitPlayer(scene, player, x, y) {
  const { game, helpers, rules } = scene;
  // A Fragile passenger on board doubles the money lost. The Body upgrade
  // takes a share off both the money and the time lost.
  const costMultiplier = helpers.passengers.crashCostMultiplier();
  const bodyReduction = helpers.progress ? helpers.progress.crashReduction : 0;
  const durability = 1 - bodyReduction;
  const loss = Math.round(rules.hitMoney * costMultiplier * durability);
  const secondsLost = Math.round(rules.hitSeconds * durability * 10) / 10;
  game.money -= loss;
  game.timeLeft = Math.max(0, game.timeLeft - secondsLost);
  // Any crash breaks the combo.
  game.breakCombo();

  // No second hit while the rickshaw blinks.
  player.invincible = rules.invincibleSeconds;

  // Bounce back, away from what was hit.
  const dx = player.x - x;
  const dy = player.y - y;
  const length = Math.hypot(dx, dy) || 1;
  player.vx = (dx / length) * rules.bounce;
  player.vy = (dy / length) * rules.bounce;
  player.speed = rules.bounce;

  helpers.passengers.addPopup(player.x, player.y - 20, `-Rs. ${loss}`, "#ff6b6b");
  helpers.passengers.addEffect(player.x, player.y, "#ff6b6b");
  helpers.camera.shake(9, 0.4);
  helpers.audio?.play("crash");

  game.showNotice(
    costMultiplier > 1
      ? `Crash! Fragile x${costMultiplier} -Rs. ${loss} -${secondsLost}s`
      : `Crash! -Rs. ${loss} -${secondsLost}s`,
    1.4
  );
  game.addCrash();
}

/** Random kind: mostly cars, some bikes, a few buses. */
function pickKind() {
  const roll = Math.random();
  if (roll < 0.15) return "bus";
  if (roll < 0.45) return "bike";
  return "car";
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
