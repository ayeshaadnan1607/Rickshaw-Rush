/**
 * Passenger scene.
 * Owns the pickup and drop-off markers, the passenger, and the small visual
 * effects (glow markers, pop rings and floating money text).
 *
 * Passengers always stand on a footpath beside the road. The rickshaw picks
 * them up and drops them off from the road edge: drive into the pickup zone
 * at the curb, slowly, and the passenger boards.
 *
 * The scene asks the game manager for the money and the current phase, so it
 * keeps no money of its own.
 */

import { PASSENGER_CONFIG } from "../passengerConfig.js";

const COLORS = {
  pickup: "#5ef2a2",
  dropoff: "#5cc8ff",
  skin: "#f0c9a0",
  text: "#ffe08a",
};

/**
 * Create the passenger scene.
 * @param {ReturnType<import("./mainScene.js").createMapLayout>} layout the map
 *        layout: road edges and footpaths as functions of y
 * @param {ReturnType<import("../gameManager.js").createGameManager>} game
 * @param {object} [audio] the sound player, for the pickup and cash sounds
 */
export function createPassengerScene(layout, game, audio = null) {
  const scene = {
    layout,
    audio,
    phase: "pickup",
    // {x, y} on the footpath, side, curbX/curbY of the zone on the road edge.
    pickup: null,
    dropoff: null,
    time: 0,        // total time, used for the marker pulse
    elapsed: 0,     // seconds spent on the current trip
    tripDistance: 0,
    passengerType: null, // type of the waiting passenger ("normal", ...)
    onboardType: null,   // type of the passenger on board, or null
    hurryLimit: 0,  // seconds allowed for a Hurry trip (0 = no limit)
    hurryLeft: 0,   // seconds left on that limit
    carX: 0,        // rickshaw position, for the countdown over the passenger
    carY: 0,
    effects: [],    // pop rings
    popups: [],     // floating texts
    // TEMPORARY: counts for the debug overlay. Remove with the overlay.
    stats: { created: 0, freed: 0 },

    /** Clear all markers and effects, then start again with a pickup. */
    reset(player) {
      scene.stats.freed += scene.effects.length + scene.popups.length;
      scene.effects = [];
      scene.popups = [];
      scene.elapsed = 0;
      scene.tripDistance = 0;
      scene.onboardType = null;
      scene.hurryLimit = 0;
      scene.hurryLeft = 0;
      scene.carX = player.x;
      scene.carY = player.y;
      scene.spawnPickup(player);
    },

    /** Put a new waiting passenger on a footpath, far from the rickshaw. */
    spawnPickup(player) {
      scene.pickup = footpathSpot(scene, player, PASSENGER_CONFIG.minSpawnDistance);
      scene.dropoff = null;
      scene.passengerType = pickPassengerType();
      scene.phase = "pickup";
      game.setPhase("pickup");
    },

    /** Money loss multiplier for a crash right now (Fragile = 2). */
    crashCostMultiplier() {
      if (scene.phase !== "dropoff" || !scene.onboardType) return 1;
      return PASSENGER_CONFIG.types[scene.onboardType].crashCostMultiplier;
    },

    /** Add an expanding ring effect. */
    addEffect(x, y, color) {
      scene.effects.push({ x, y, color, age: 0, life: PASSENGER_CONFIG.effectLife });
      scene.stats.created += 1;
    },

    /** Add a floating text effect. */
    addPopup(x, y, text, color = COLORS.text) {
      scene.popups.push({ x, y, text, color, age: 0, life: PASSENGER_CONFIG.popupLife });
      scene.stats.created += 1;
    },

    /** Advance the passenger logic by one step. */
    update(dt, player) {
      scene.time += dt;
      scene.carX = player.x;
      scene.carY = player.y;

      // Age the effects and drop the finished ones. The lists are compacted in
      // place, so no new array is made every frame.
      scene.stats.freed += ageAndCompact(scene.effects, dt);
      scene.stats.freed += ageAndCompact(scene.popups, dt);

      if (scene.phase === "pickup") {
        if (!scene.pickup) return;
        // The rickshaw must be in the curb zone and slow enough to stop.
        if (canBoard(scene, player, scene.pickup)) boardPassenger(scene, game);
      } else if (scene.phase === "dropoff") {
        if (!scene.dropoff) return;
        scene.elapsed += dt;

        // Hurry trips run against a countdown. At 0 the passenger leaves.
        if (scene.onboardType === "hurry") {
          scene.hurryLeft -= dt;
          if (game.passenger) game.passenger.timeLeft = Math.max(0, scene.hurryLeft);
          if (scene.hurryLeft <= 0) {
            failHurry(scene, game, player);
            return;
          }
        }

        if (inZone(scene, player, scene.dropoff)) finishTrip(scene, game, player);
      }
    },

    /** Markers and the standing passenger. Drawn under the rickshaw. */
    drawMarkers(ctx) {
      const t = scene.time;

      if (scene.phase === "pickup" && scene.pickup) {
        const type = PASSENGER_CONFIG.types[scene.passengerType] || PASSENGER_CONFIG.types.normal;
        drawCurbZone(ctx, scene, scene.pickup, COLORS.pickup, t);
        drawGlowMarker(ctx, scene.pickup.x, scene.pickup.y, COLORS.pickup, t);
        drawPassenger(ctx, scene.pickup.x, scene.pickup.y, type, t);
      }

      if (scene.phase === "dropoff" && scene.dropoff) {
        const type = PASSENGER_CONFIG.types[scene.onboardType] || PASSENGER_CONFIG.types.normal;
        drawCurbZone(ctx, scene, scene.dropoff, COLORS.dropoff, t);
        drawGlowMarker(ctx, scene.dropoff.x, scene.dropoff.y, COLORS.dropoff, t);
        drawPassenger(ctx, scene.dropoff.x, scene.dropoff.y, type, t);
      }
    },

    /** Pop rings, floating text and the Hurry countdown. Drawn over the rickshaw. */
    drawEffects(ctx) {
      // Small countdown over the passenger (inside the rickshaw) on a Hurry trip.
      if (scene.phase === "dropoff" && scene.onboardType === "hurry" && scene.hurryLimit > 0) {
        drawHurryCountdown(ctx, scene.carX, scene.carY - 64, Math.max(0, scene.hurryLeft), scene.hurryLimit);
      }

      for (const effect of scene.effects) {
        const k = effect.age / effect.life;
        ctx.save();
        ctx.globalAlpha = (1 - k) * 0.9;
        ctx.strokeStyle = effect.color;
        ctx.lineWidth = 6 * (1 - k) + 2;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, 24 + 90 * k, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const popup of scene.popups) {
        const k = popup.age / popup.life;
        ctx.save();
        ctx.globalAlpha = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.55) / 0.45);
        ctx.font = "bold 24px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 5;
        ctx.strokeStyle = "rgba(0, 0, 0, 0.65)";
        const y = popup.y - 46 * k;
        ctx.strokeText(popup.text, popup.x, y);
        ctx.fillStyle = popup.color;
        ctx.fillText(popup.text, popup.x, y);
        ctx.restore();
      }
    },
  };

  return scene;
}

/** True when the rickshaw is in the curb zone. */
function inZone(scene, player, marker) {
  const zoneWidth = scene.layout.footpaths.zoneWidth;
  const centreX = marker.zoneX + zoneWidth / 2;
  return (
    Math.abs(player.x - centreX) <= zoneWidth / 2 + 24 &&
    Math.abs(player.y - marker.y) <= scene.layout.footpaths.zoneHalfLength
  );
}

/** True when the rickshaw is in the zone and slow enough to stop. */
function canBoard(scene, player, marker) {
  return inZone(scene, player, marker) && player.speed < PASSENGER_CONFIG.boardSpeed;
}

/** Pick a random passenger type, weighted by PASSENGER_CONFIG.typeChance. */
function pickPassengerType() {
  const chance = PASSENGER_CONFIG.typeChance;
  const roll = Math.random();
  let sum = 0;
  for (const id of Object.keys(chance)) {
    sum += chance[id];
    if (roll < sum) return id;
  }
  return "normal";
}

/** The passenger gets in and the drop-off point is chosen. */
function boardPassenger(scene, game) {
  const pickup = scene.pickup;
  const type = PASSENGER_CONFIG.types[scene.passengerType] || PASSENGER_CONFIG.types.normal;

  // Tourist rides are longer. Trip length is measured between the two spots.
  scene.dropoff = footpathSpot(scene, pickup, PASSENGER_CONFIG.minTripDistance * type.routeMultiplier);
  scene.tripDistance = distance(pickup, scene.dropoff);
  scene.elapsed = 0;
  scene.phase = "dropoff";
  scene.onboardType = scene.passengerType;
  scene.pickup = null;

  // Hurry trips get a tighter time limit based on the reference trip time.
  scene.hurryLimit =
    type.timeLimitFactor > 0
      ? Math.max(type.minTimeLimit || 0, (scene.tripDistance / PASSENGER_CONFIG.referenceSpeed) * type.timeLimitFactor)
      : 0;
  scene.hurryLeft = scene.hurryLimit;

  game.setPhase("dropoff");
  game.setPassenger({
    typeId: scene.onboardType,
    label: type.label,
    color: type.color,
    badge: type.badge,
    fareMultiplier: type.fareMultiplier,
    crashMultiplier: type.crashCostMultiplier,
    hasTime: scene.hurryLimit > 0,
    timeLeft: scene.hurryLeft,
  });
  game.showNotice(scene.onboardType === "normal" ? "Passenger picked up!" : `${type.label} passenger picked up!`);
  scene.audio?.play("pickup");

  scene.addEffect(pickup.x, pickup.y, COLORS.pickup);
}

/** Pay the fare plus a tip for a quick trip, then look for a new passenger. */
function finishTrip(scene, game, player) {
  const point = scene.dropoff;
  const type = PASSENGER_CONFIG.types[scene.onboardType] || PASSENGER_CONFIG.types.normal;
  const base = scene.tripDistance * PASSENGER_CONFIG.farePerPixel;
  const referenceTime = scene.tripDistance / PASSENGER_CONFIG.referenceSpeed;
  const quickness = clamp(1 - scene.elapsed / referenceTime, 0, 1);
  const fare = Math.round(base * type.fareMultiplier);
  const tip = Math.round(base * type.fareMultiplier * PASSENGER_CONFIG.tipMaxRatio * quickness);
  const combo = game.comboMultiplier;
  // Rain and night pay a bonus on the whole fare plus tip.
  const weatherMultiplier = game.weatherFareMultiplier || 1;
  const total = Math.round((fare + tip) * combo * weatherMultiplier);

  // The manager adds the money, counts the delivery, adds bonus seconds and
  // raises the combo. The combo shown is the one before this delivery.
  game.completeDelivery(total);
  scene.audio?.play("cash");
  scene.addPopup(point.x, point.y - 20, `+Rs. ${total}`, COLORS.text);
  scene.addEffect(point.x, point.y, COLORS.dropoff);

  let text = tip > 0 ? `${type.label} fare Rs. ${fare} + tip Rs. ${tip}` : `${type.label} fare Rs. ${fare}`;
  text += combo > 1 ? `  x${combo} combo` : "";
  if (weatherMultiplier > 1) text += `  ${game.weather.label} fare x${weatherMultiplier}`;
  game.showNotice(text);

  // Start the next trip straight away.
  scene.onboardType = null;
  scene.hurryLimit = 0;
  scene.hurryLeft = 0;
  game.setPassenger(null);
  scene.spawnPickup(player);
}

/** The Hurry countdown ran out: no fare and no delivery, then a new passenger. */
function failHurry(scene, game, player) {
  const point = scene.dropoff;
  scene.addPopup(point.x, point.y - 20, "Too slow! No fare", "#ff6b6b");
  game.showNotice("Hurry passenger left! No fare", 1.8);
  scene.onboardType = null;
  scene.hurryLimit = 0;
  scene.hurryLeft = 0;
  game.setPassenger(null);
  scene.spawnPickup(player);
}

/** Small countdown pill in world space, above the rickshaw on a Hurry trip. */
function drawHurryCountdown(ctx, x, y, left, limit) {
  const urgent = left < 3;
  const nearEnd = limit > 0 ? left / limit < 0.35 : false;
  const color = urgent || nearEnd ? "#ff5c5c" : "#ff9f43";
  const text = `${left.toFixed(1)}s`;

  ctx.save();
  ctx.font = "bold 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const w = ctx.measureText(text).width + 24;
  ctx.fillStyle = "rgba(10, 12, 18, 0.78)";
  roundedRect(ctx, x - w / 2, y - 15, w, 30, 10);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillText(text, x, y + 1);
  ctx.restore();
}

/**
 * Pick a spot on a footpath. The footpath follows the road, so x is read at
 * the chosen y. Passengers stay on the footpath on every map.
 * @param {object} scene passenger scene, for the map layout
 * @param {{x:number,y:number}} avoid keep away from this point
 * @param {number} minDistance how far away the spot must be
 */
function footpathSpot(scene, avoid, minDistance) {
  const paths = scene.layout.footpaths;
  let best = null;
  let bestDistance = -1;

  for (let i = 0; i < 80; i += 1) {
    // Pick a random side, then a random spot on its walking strip.
    const path = paths.sides[Math.floor(Math.random() * paths.sides.length)];
    const y = randomBetween(paths.minY, paths.maxY);
    const minX = path.minX(y);
    const maxX = path.maxX(y);
    const x = randomBetween(minX + 16, maxX - 16);

    const point = {
      x,
      y,
      side: path.side,
      curbX: path.curbX(y),
      curbY: y,
      // The pickup / drop-off zone sits on the road edge, at the curb.
      zoneX: path.zoneX(y),
    };

    const dist = distance(point, avoid);
    if (dist >= minDistance) return point;
    if (dist > bestDistance) {
      bestDistance = dist;
      best = point;
    }
  }

  return best;
}

/** Age each item and keep only the live ones. Returns how many were removed. */
function ageAndCompact(list, dt) {
  let keep = 0;
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    item.age += dt;
    if (item.age < item.life) list[keep++] = item;
  }
  const removed = list.length - keep;
  list.length = keep;
  return removed;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Translucent zone on the road edge where the rickshaw stops. */
function drawCurbZone(ctx, scene, marker, color, time) {
  const fp = scene.layout.footpaths;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);

  ctx.save();
  ctx.globalAlpha = 0.3 + 0.08 * pulse;
  ctx.fillStyle = color;
  ctx.fillRect(marker.zoneX, marker.y - fp.zoneHalfLength, fp.zoneWidth, fp.zoneHalfLength * 2);

  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(marker.zoneX, marker.y - fp.zoneHalfLength, fp.zoneWidth, fp.zoneHalfLength * 2);

  // Short dashed line from the curb zone to the passenger on the footpath.
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(marker.zoneX + (marker.side === "left" ? fp.zoneWidth : 0), marker.y);
  ctx.lineTo(marker.x, marker.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

/** Pulsing ring of light on the ground. */
function drawGlowMarker(ctx, x, y, color, time) {
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);

  ctx.save();

  // Soft glow on the footpath.
  ctx.globalAlpha = 0.16 + 0.1 * pulse;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, 64 + 6 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Solid ring.
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x, y, 46, 0, Math.PI * 2);
  ctx.stroke();

  // Outer pulse ring.
  ctx.globalAlpha = 0.25 + 0.25 * pulse;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, 46 + 14 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

/** Small standing passenger placeholder, with a type badge and name tag. */
function drawPassenger(ctx, x, y, type, time) {
  const bob = Math.sin(time * 4) * 2;

  ctx.save();
  ctx.translate(x, y + bob);

  // Shadow on the ground.
  ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
  ctx.beginPath();
  ctx.ellipse(0, 18, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body in the type colour.
  ctx.fillStyle = type.color;
  roundedRect(ctx, -10, -10, 20, 26, 7);
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.3)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Head.
  ctx.fillStyle = COLORS.skin;
  ctx.beginPath();
  ctx.arc(0, -19, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Type badge on the chest.
  ctx.fillStyle = "rgba(10, 12, 18, 0.78)";
  ctx.beginPath();
  ctx.arc(0, 3, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = type.color;
  ctx.font = "bold 12px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(type.badge, 0, 4);

  // Name tag above the head.
  ctx.font = "bold 14px system-ui, sans-serif";
  const tagWidth = ctx.measureText(type.label).width + 14;
  ctx.fillStyle = "rgba(10, 12, 18, 0.75)";
  roundedRect(ctx, -tagWidth / 2, -50, tagWidth, 20, 8);
  ctx.fill();
  ctx.fillStyle = type.color;
  ctx.fillText(type.label, 0, -39);

  ctx.restore();
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x + w, y, x + w, y, r);
  ctx.closePath();
}
