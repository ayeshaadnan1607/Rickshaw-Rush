/**
 * Vehicle scene: one AI vehicle.
 * Vehicles drive in a straight line along a lane: up or down the road. The
 * traffic manager owns the list, spawns them and frees them off screen.
 *
 * This is a plain data object, not an engine node. Freed vehicles go back into
 * a pool in the traffic manager and are reused.
 */

/** The three vehicle kinds. Sizes are world pixels. */
export const VEHICLE_KINDS = {
  car: {
    width: 42,
    length: 78,
    radius: 30,
    minSpeed: 148,
    maxSpeed: 220,
    colors: ["#d95b5b", "#5b8fd9", "#6dc46d", "#c9c9cf", "#d9a441"],
  },
  bus: {
    width: 56,
    length: 152,
    radius: 42,
    minSpeed: 104,
    maxSpeed: 148,
    colors: ["#e0b13a", "#3f7fbf"],
  },
  bike: {
    width: 26,
    length: 52,
    radius: 20,
    minSpeed: 130,
    maxSpeed: 184,
    colors: ["#4fb3a6", "#c46dc4", "#e0854a"],
  },
};

/**
 * Make a vehicle.
 * @param {"car"|"bus"|"bike"} kind
 * @param {number} x lane centre
 * @param {number} y start position
 * @param {1|-1} direction 1 = drives down the screen, -1 = drives up
 * @param {number} speed px/s
 */
export function createVehicle(kind, x, y, direction, speed) {
  const spec = VEHICLE_KINDS[kind];
  return {
    kind,
    x,
    y,
    direction,
    speed,
    angle: direction > 0 ? Math.PI / 2 : -Math.PI / 2,
    radius: spec.radius,
    length: spec.length,
    width: spec.width,
    color: spec.colors[Math.floor(Math.random() * spec.colors.length)],
  };
}

/**
 * Move a vehicle along its lane. With a map layout, the lane follows the road
 * curve: the x and the angle are read from the layout at the new y.
 */
export function updateVehicle(vehicle, dt, layout = null) {
  vehicle.y += vehicle.speed * vehicle.direction * dt;
  if (layout && vehicle.lane !== undefined) {
    vehicle.x = layout.laneCenter(vehicle.lane, vehicle.y) + (vehicle.offset || 0);
    const slope = layout.roadSlope(vehicle.y);
    vehicle.angle = Math.atan2(vehicle.direction, vehicle.direction * slope);
  }
}

/** Draw a vehicle in world space. */
export function drawVehicle(ctx, vehicle) {
  const length = vehicle.length;
  const width = vehicle.width;

  ctx.save();
  ctx.translate(vehicle.x, vehicle.y);

  // Shadow on the road.
  ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
  ctx.beginPath();
  ctx.ellipse(3, 5, length / 2 + 4, width / 2 + 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(vehicle.angle);

  if (vehicle.kind === "bike") {
    drawBike(ctx, length, width, vehicle.color);
  } else {
    drawBoxVehicle(ctx, length, width, vehicle.color, vehicle.kind === "bus");
  }

  ctx.restore();
}

/** Soft lamp glow sprites, made once per colour and reused. */
const lightSprites = new Map();

/**
 * Night lamps: headlight glows at the front (+x) and tail light glows at the
 * back (-x). Drawn after the night shade so the lamps stay bright.
 */
export function drawVehicleGlows(ctx, vehicle) {
  ctx.save();
  ctx.translate(vehicle.x, vehicle.y);
  ctx.rotate(vehicle.angle);
  drawVehicleLights(ctx, vehicle.length, vehicle.width, vehicle.kind);
  ctx.restore();
}

/** Lamp glows in the vehicle's own turned space. Sprites, so no per-frame shadow work. */
function drawVehicleLights(ctx, length, width, kind) {
  const size = 46;
  const half = size / 2;
  const head = lightSprite("255, 240, 170");
  const tail = lightSprite("255, 70, 70");

  if (kind === "bike") {
    ctx.drawImage(head, length / 2 - half + 2, -half, size, size);
    ctx.drawImage(tail, -length / 2 - half, -half, size, size);
    return;
  }

  const side = width / 2 - 9;
  ctx.drawImage(head, length / 2 - half, -side - half, size, size);
  ctx.drawImage(head, length / 2 - half, side - half, size, size);
  ctx.drawImage(tail, -length / 2 - half, -side - half, size, size);
  ctx.drawImage(tail, -length / 2 - half, side - half, size, size);
}

/** Build one radial glow sprite in the given rgb colour. */
function lightSprite(rgb) {
  let sprite = lightSprites.get(rgb);
  if (sprite) return sprite;

  sprite = document.createElement("canvas");
  sprite.width = 64;
  sprite.height = 64;
  const sctx = sprite.getContext("2d");
  const grad = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, `rgba(${rgb}, 0.95)`);
  grad.addColorStop(0.4, `rgba(${rgb}, 0.45)`);
  grad.addColorStop(1, `rgba(${rgb}, 0)`);
  sctx.fillStyle = grad;
  sctx.fillRect(0, 0, 64, 64);

  lightSprites.set(rgb, sprite);
  return sprite;
}

/** Car or bus: a rounded body with a roof and lights. */
function drawBoxVehicle(ctx, length, width, color, isBus) {
  // Body.
  ctx.fillStyle = color;
  roundedRect(ctx, -length / 2, -width / 2, length, width, isBus ? 10 : 12);
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Roof and windows.
  ctx.fillStyle = "rgba(20, 30, 40, 0.55)";
  roundedRect(ctx, -length / 2 + 14, -width / 2 + 7, length - 28, width - 14, 6);
  ctx.fill();

  if (isBus) {
    // A row of passenger windows.
    ctx.fillStyle = "rgba(200, 230, 255, 0.35)";
    for (let i = 0; i < 5; i += 1) {
      roundedRect(ctx, -length / 2 + 16 + i * 24, -width / 2 + 9, 16, width - 18, 4);
      ctx.fill();
    }
  } else {
    // Windscreen and rear window.
    ctx.fillStyle = "rgba(200, 230, 255, 0.45)";
    roundedRect(ctx, length / 2 - 30, -width / 2 + 8, 14, width - 16, 4);
    ctx.fill();
    roundedRect(ctx, -length / 2 + 16, -width / 2 + 8, 10, width - 16, 4);
    ctx.fill();
  }

  // Headlights at the front, tail lights at the back. The front is +x.
  ctx.fillStyle = "#fff3b0";
  roundedRect(ctx, length / 2 - 6, -width / 2 + 5, 5, 9, 2);
  ctx.fill();
  roundedRect(ctx, length / 2 - 6, width / 2 - 14, 5, 9, 2);
  ctx.fill();
  ctx.fillStyle = "#ff6b6b";
  roundedRect(ctx, -length / 2 + 2, -width / 2 + 5, 4, 8, 2);
  ctx.fill();
  roundedRect(ctx, -length / 2 + 2, width / 2 - 13, 4, 8, 2);
  ctx.fill();
}

/** Bike: two wheels, a small body and a rider. */
function drawBike(ctx, length, width, color) {
  ctx.fillStyle = "#1b1b1f";
  roundedRect(ctx, -length / 2, -width / 2 + 2, 14, width - 4, 6);
  ctx.fill();
  roundedRect(ctx, length / 2 - 14, -width / 2 + 2, 14, width - 4, 6);
  ctx.fill();

  ctx.fillStyle = color;
  roundedRect(ctx, -length / 2 + 10, -width / 2 + 6, length - 20, width - 12, 5);
  ctx.fill();

  ctx.fillStyle = "#f0c9a0";
  ctx.beginPath();
  ctx.arc(2, 0, 6, 0, Math.PI * 2);
  ctx.fill();
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
