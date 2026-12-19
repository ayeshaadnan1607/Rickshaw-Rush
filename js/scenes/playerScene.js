/**
 * Player scene: the rickshaw.
 * This file owns the rickshaw's state, its arcade car physics and its drawing.
 *
 * Physics model:
 * - The rickshaw has a heading (angle) and a velocity vector.
 * - The engine pushes along the heading.
 * - Steering turns the heading, but only when the rickshaw is moving.
 * - Velocity is split into "forward" and "sideways" parts. The sideways part
 *   is damped by grip. Less grip at speed = a little drift.
 */

/**
 * STEERING: the feel of the steering. Change these to make it stiffer or looser.
 * Numbers are rounded and easy to tune. The comments say what each one does.
 */
export const STEERING = {
  turnRate: 1.44,              // rad/s at full lock, low speed. Higher = turns quicker.
  steerRampSpeed: 5,           // how fast the wheels reach full lock while a key is held (per second)
  steerReturnSpeed: 3.2,       // how fast the wheels return to centre when the key is released (per second)
  highSpeedTurnReduction: 0.45, // 0 = turns the same at every speed, 1 = no turn at top speed
  driftAmount: 0.92,           // grip during a hard turn: 0 = no slide, 1 = ice
};

const CONFIG = {
  maxSpeed: 430,          // px/s forward
  maxReverseSpeed: 150,   // px/s backward
  accel: 280,             // px/s^2 when accelerating
  reverseAccel: 190,      // px/s^2 when reversing from a stop
  brake: 640,             // px/s^2 when braking against forward motion
  rollingResistance: 1.1, // how fast the rickshaw slows when you let go (per second)
  minTurnSpeed: 18,       // below this speed the wheels cannot turn the rickshaw
  grip: 0.88,             // 0 = no slide, 1 = ice. Damping per 1/60 s.
  driftSpeed: 230,        // speed where drifting starts
  driftSteer: 0.35,       // how far the wheels must be turned before it slides
  slowTopSpeed: 0.35,     // fastest the rickshaw goes for a moment after a pothole
  radius: 34,             // collision radius used for the map walls
};

/**
 * Create the rickshaw.
 * @param {number} x start x in world pixels
 * @param {number} y start y in world pixels
 * @param {number} angle start heading in radians (0 = facing right)
 */
export function createRickshaw(x, y, angle = -Math.PI / 2) {
  return {
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    steer: 0, // smoothed steering, -1 = full left, 1 = full right
    // Seconds left of the blink window after a crash (0 = not invincible).
    invincible: 0,
    // Seconds left of the slow-down after a pothole.
    slowTimer: 0,
    // Read-outs that other code (or debugging) can use.
    speed: 0,
    drifting: false,
  };
}

/**
 * Advance the rickshaw by one step.
 * @param {ReturnType<typeof createRickshaw>} car
 * @param {{throttle:number, steer:number}} input
 * @param {number} dt seconds
 * @param {{width:number, height:number}} world
 * @param {{slide:number, brake:number}} [slippery] road feel from the weather.
 *        `slide` above 1 = more sliding, `brake` below 1 = longer braking.
 * @param {{topSpeed:number, brake:number}} [tuning] bought upgrade multipliers:
 *        `topSpeed` above 1 = higher top speed, `brake` above 1 = stronger brakes.
 */
export function updateRickshaw(car, input, dt, world, slippery = null, tuning = null) {
  const slide = slippery ? slippery.slide : 1;
  const brakeForce = CONFIG.brake * (slippery ? slippery.brake : 1) * (tuning ? tuning.brake : 1);
  const speedMultiplier = tuning ? tuning.topSpeed : 1;

  // Timers for the invincibility blink and the pothole slow-down.
  if (car.invincible > 0) car.invincible = Math.max(0, car.invincible - dt);
  if (car.slowTimer > 0) car.slowTimer = Math.max(0, car.slowTimer - dt);

  // --- 1. Work out how fast we move along the current heading --------------
  let cos = Math.cos(car.angle);
  let sin = Math.sin(car.angle);
  let forwardSpeed = car.vx * cos + car.vy * sin;
  const sideSpeedNow = -car.vx * sin + car.vy * cos;

  // --- 2. Engine, brake and reverse ---------------------------------------
  if (input.throttle > 0) {
    forwardSpeed += CONFIG.accel * dt;
  } else if (input.throttle < 0) {
    // Going forward? The pedal is a brake. Stopped or reversing? It reverses.
    if (forwardSpeed > 4) {
      forwardSpeed -= brakeForce * dt;
    } else {
      forwardSpeed -= CONFIG.reverseAccel * dt;
    }
  } else {
    // Coast: lose speed smoothly.
    forwardSpeed *= Math.exp(-CONFIG.rollingResistance * dt);
  }
  forwardSpeed = clamp(forwardSpeed, -CONFIG.maxReverseSpeed, topSpeed(car, speedMultiplier));

  // --- 3. Put the new forward speed back into the world velocity ----------
  // The sideways part is kept. That is what lets the rickshaw slide.
  car.vx = cos * forwardSpeed - sin * sideSpeedNow;
  car.vy = sin * forwardSpeed + cos * sideSpeedNow;

  // --- 4. Steering --------------------------------------------------------
  // The wheels turn smoothly. A held key ramps up to full lock, and a released
  // key returns to centre a little slower. A new key in the other direction
  // first has to bring the wheels back through centre.
  const steerTarget = clamp(input.steer, -1, 1);
  const sameWay = steerTarget !== 0 && (car.steer === 0 || Math.sign(steerTarget) === Math.sign(car.steer));
  const steerSpeed = sameWay ? STEERING.steerRampSpeed : STEERING.steerReturnSpeed;
  car.steer = approach(car.steer, steerTarget, steerSpeed * dt);

  // The wheels only steer while the rickshaw rolls, and reverse flips the turn.
  const absSpeed = Math.abs(forwardSpeed);
  if (absSpeed > CONFIG.minTurnSpeed) {
    // Full turn rate once rolling, and less turn rate at high speed so it feels
    // heavy when it goes fast.
    const speedRatio = Math.min(absSpeed / 180, 1);
    const highSpeedEase = 1 - STEERING.highSpeedTurnReduction * Math.min(absSpeed / CONFIG.maxSpeed, 1);
    const turnDir = Math.sign(forwardSpeed);
    car.angle += car.steer * STEERING.turnRate * speedRatio * highSpeedEase * turnDir * dt;
  }

  // --- 5. Work out the new heading and the slide --------------------------
  // The heading turned, but the velocity did not. So the velocity now has a
  // sideways part: the rickshaw slides a little.
  cos = Math.cos(car.angle);
  sin = Math.sin(car.angle);
  const newForward = car.vx * cos + car.vy * sin;
  let sideSpeed = -car.vx * sin + car.vy * cos;

  // Grip pushes the slide back to zero. Less grip while drifting.
  car.drifting = Math.abs(car.steer) > CONFIG.driftSteer && absSpeed > CONFIG.driftSpeed;
  // A slippery road (rain) keeps more of the sideways speed, so the rickshaw
  // slides more and for longer. A higher grip value means less damping.
  const baseGrip = car.drifting ? STEERING.driftAmount : CONFIG.grip;
  const grip = 1 - (1 - baseGrip) / slide;
  sideSpeed *= Math.pow(grip, dt * 60);

  // Stop tiny sideways wiggle so the rickshaw does not creep sideways.
  if (absSpeed < 4) sideSpeed *= 0.9;

  // --- 6. Back to a world velocity and move ------------------------------
  car.vx = cos * newForward - sin * sideSpeed;
  car.vy = sin * newForward + cos * sideSpeed;

  // A slide can push the total speed a little over the limit. Keep a cap.
  const totalSpeed = Math.hypot(car.vx, car.vy);
  const speedCap = CONFIG.maxSpeed * speedMultiplier * 1.08;
  if (totalSpeed > speedCap) {
    const scale = speedCap / totalSpeed;
    car.vx *= scale;
    car.vy *= scale;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // --- 7. Invisible walls at the map edges -------------------------------
  const r = CONFIG.radius;
  if (car.x < r) {
    car.x = r;
    car.vx = Math.max(0, car.vx);
  } else if (car.x > world.width - r) {
    car.x = world.width - r;
    car.vx = Math.min(0, car.vx);
  }
  if (car.y < r) {
    car.y = r;
    car.vy = Math.max(0, car.vy);
  } else if (car.y > world.height - r) {
    car.y = world.height - r;
    car.vy = Math.min(0, car.vy);
  }

  // Save the speed so other code can read it.
  car.speed = Math.hypot(car.vx, car.vy);
}

/** Colours of the free Classic skin, used when no skin is passed. */
const DEFAULT_SKIN = {
  body: "#f2b134",
  bodyStroke: "#c9871d",
  canopy: "#2f6f6a",
  canopyStroke: "#1f4f4b",
  glass: "#9fd6e0",
  stripe: "rgba(255, 255, 255, 0.35)",
  accent: "#ffe08a",
  pattern: "plain",
};

/**
 * Draw the rickshaw in world space: body, canopy, wheels and a small
 * windscreen, in the colours of the active skin.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReturnType<typeof createRickshaw>} car
 * @param {object} [skin] skin colours and pattern from PROGRESS_CONFIG.skins
 */
export function drawRickshaw(ctx, car, skin = null) {
  const look = skin || DEFAULT_SKIN;

  // Blink while the invincibility window is open, so the player sees the hits
  // cannot count again yet.
  if (car.invincible > 0 && Math.floor(car.invincible * 12) % 2 === 0) return;

  ctx.save();
  ctx.translate(car.x, car.y);

  // Soft shadow under the rickshaw.
  ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
  ctx.beginPath();
  ctx.ellipse(4, 6, 44, 26, car.angle, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(car.angle);

  // Rear wheels (left and right).
  ctx.fillStyle = "#1b1b1f";
  roundedRect(ctx, -22, -22, 20, 44, 6);
  ctx.fill();

  // Front wheel.
  roundedRect(ctx, 22, -8, 16, 16, 5);
  ctx.fill();

  // Chassis.
  ctx.fillStyle = look.body;
  roundedRect(ctx, -34, -20, 64, 40, 12);
  ctx.fill();
  ctx.strokeStyle = look.bodyStroke;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Canopy over the passenger area (back half).
  ctx.fillStyle = look.canopy;
  roundedRect(ctx, -30, -17, 34, 34, 9);
  ctx.fill();
  ctx.strokeStyle = look.canopyStroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Canopy stripes.
  ctx.strokeStyle = look.stripe;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-13, -16);
  ctx.lineTo(-13, 16);
  ctx.stroke();

  if (look.pattern === "truckArt") drawTruckArt(ctx, look);

  // Driver seat / windscreen at the front.
  ctx.fillStyle = look.glass;
  roundedRect(ctx, 10, -14, 10, 28, 4);
  ctx.fill();

  // Headlight.
  ctx.fillStyle = "#fff3b0";
  roundedRect(ctx, 28, -6, 5, 12, 2);
  ctx.fill();

  ctx.restore();
}

/** Truck-art decoration: side dots, canopy diamonds, tassels and bumper. */
function drawTruckArt(ctx, look) {
  // Rows of bright dots along both sides of the body.
  const dots = ["#ffd84d", "#45d6c8", "#ff7ab6", "#ffffff"];
  for (let i = 0; i < 6; i += 1) {
    const x = -26 + i * 9;
    const color = dots[i % dots.length];
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, -17, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, 17, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Painted diamonds on the canopy roof.
  ctx.fillStyle = look.accent;
  for (let i = 0; i < 3; i += 1) {
    const x = -23 + i * 9;
    ctx.beginPath();
    ctx.moveTo(x, -4);
    ctx.lineTo(x + 3.2, 0);
    ctx.lineTo(x, 4);
    ctx.lineTo(x - 3.2, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Tassels hanging from the back corners.
  ctx.strokeStyle = look.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-32, -23);
  ctx.lineTo(-36, -26);
  ctx.moveTo(-32, 23);
  ctx.lineTo(-36, 26);
  ctx.stroke();
  ctx.fillStyle = "#ff7ab6";
  ctx.beginPath();
  ctx.arc(-36, -26, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#45d6c8";
  ctx.beginPath();
  ctx.arc(-36, 26, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Bright front bumper.
  ctx.fillStyle = look.accent;
  roundedRect(ctx, 29, -16, 4, 32, 2);
  ctx.fill();
}

/** Small helper: a rounded rectangle path. */
function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/** Top forward speed right now: lower for a moment after a pothole. */
function topSpeed(car, speedMultiplier = 1) {
  return CONFIG.maxSpeed * speedMultiplier * (car.slowTimer > 0 ? CONFIG.slowTopSpeed : 1);
}

/** Move a value toward a target by at most `step`. */
function approach(value, target, step) {
  if (value < target) return Math.min(value + step, target);
  if (value > target) return Math.max(value - step, target);
  return target;
}
