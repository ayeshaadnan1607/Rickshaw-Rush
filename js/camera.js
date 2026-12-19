/**
 * Camera that follows a target smoothly.
 * It stores the world point at the centre of the view and eases toward the
 * player, then clamps itself so the view never shows the area outside the map.
 *
 * It has three zoom levels. The player changes them with C or the mouse wheel,
 * and the zoom eases to the new level instead of jumping.
 *
 * It also has a Driver View. The view turns with the rickshaw, so the rickshaw
 * always faces up on screen, and it looks closer and further ahead. The change
 * between the two views is a short tween.
 *
 * The camera looks a little ahead of the rickshaw, in the direction it moves,
 * so oncoming traffic comes into view sooner.
 */

/** Zoom tuning. Change these to adjust the view. */
export const CAMERA = {
  // The three zoom levels. A smaller zoom number shows more of the world.
  levels: [
    { name: "Close", zoom: 1.15 },
    { name: "Normal", zoom: 0.82 },
    { name: "Wide", zoom: 0.6 },
  ],
  // Level used when the game starts. "Normal" is wider than the old view (1.0).
  defaultLevel: 1,
  zoomSmoothing: 7,       // how fast the zoom eases to the chosen level (per second)
  lookAhead: 150,         // how far ahead of the rickshaw the camera looks, in pixels
  lookAheadSmoothing: 2.5, // how fast the look-ahead swings round (per second)
  lookAheadMinSpeed: 30,  // below this speed the camera uses the heading, not the travel
  followSpeed: 5.5,       // how quickly the camera catches up (per second)
};

/** Driver View tuning. Change these to adjust the view. */
export const DRIVER = {
  zoom: 1.4,              // closer than the "Close" zoom level (1.15)
  offsetAhead: 0.22,      // how far ahead the view sits, as a part of the screen height.
                          // 0.22 puts the rickshaw in the lower third of the screen.
  rotationSmoothing: 5.5, // how fast the view turns with the rickshaw (per second)
  viewSmoothing: 7,       // how fast the view eases in and out of Driver View (per second)
  followSpeed: 14,        // how quickly the camera catches the rickshaw in Driver View
  shakeStrength: 1.9,     // crash and pothole shakes are this much stronger
  roadShake: 2.4,         // pixels of shake at top speed
  roadShakeMinSpeed: 150, // below this speed the road does not shake
  roadShakeMaxSpeed: 430, // speed where the road shake is at its strongest
  cabinOpacity: 0.92,     // opacity of the cabin overlay
};

/** Where the rickshaw must face on screen: the heading points up. */
export function driverAngle(angle) {
  return -angle - Math.PI / 2;
}

export function createCamera(worldWidth, worldHeight) {
  const camera = {
    x: 0,
    y: 0,
    // Smoothly changing zoom. `level` is the chosen index.
    zoom: CAMERA.levels[CAMERA.defaultLevel].zoom,
    level: CAMERA.defaultLevel,
    // Smoothed look-ahead offset, in world pixels.
    aheadX: 0,
    aheadY: 0,
    // Driver View: the chosen mode, how far the view has eased into it
    // (0 = normal, 1 = Driver View) and the smoothed screen rotation.
    driverView: false,
    driverBlend: 0,
    viewAngle: 0,
    // Shake from the road at high speed. It changes every frame with the speed.
    roadShake: 0,
    // Small offset used for impact shake. It runs down on its own.
    shakeTime: 0,
    shakeDuration: 0.3,
    shakeAmount: 0,

    /** Name of the chosen zoom level, for the HUD. */
    get zoomName() {
      return CAMERA.levels[camera.level].name;
    },

    /** Text for the view panel in the HUD. */
    get viewName() {
      return camera.driverView ? "Driver" : camera.zoomName;
    },

    /** Choose a zoom level by index. The view eases to it. */
    setLevel(index) {
      const count = CAMERA.levels.length;
      camera.level = ((index % count) + count) % count;
    },

    /** C key: go to the next zoom level. */
    cycleLevel(step = 1) {
      camera.setLevel(camera.level + step);
    },

    /** V key: turn Driver View on or off. The view eases across. */
    toggleDriverView() {
      camera.setDriverView(!camera.driverView);
    },

    /** Turn Driver View on or off. */
    setDriverView(on) {
      camera.driverView = Boolean(on);
    },

    /** Jump straight to the target with no easing (used at start). */
    snapTo(target) {
      camera.x = target.x;
      camera.y = target.y;
      camera.aheadX = 0;
      camera.aheadY = 0;
      camera.zoom = CAMERA.levels[camera.level].zoom +
        (DRIVER.zoom - CAMERA.levels[camera.level].zoom) * camera.driverBlend;
      camera.viewAngle = camera.driverView ? driverAngle(target.angle || 0) : 0;
      camera.roadShake = 0;
      camera.shakeTime = 0;
      camera.shakeAmount = 0;
    },

    /**
     * Shake the view for a moment.
     * In Driver View the shake is stronger, so a crash or a pothole is easy to
     * feel. The normal view keeps the same amount as before.
     * @param {number} amount biggest offset in pixels
     * @param {number} seconds how long the shake lasts
     */
    shake(amount, seconds) {
      const scaled = camera.driverView ? amount * DRIVER.shakeStrength : amount;
      camera.shakeAmount = Math.max(camera.shakeAmount, scaled);
      camera.shakeDuration = seconds;
      camera.shakeTime = Math.max(camera.shakeTime, seconds);
    },

    /**
     * Ease toward the target, look ahead and ease the zoom.
     * @param {{x:number,y:number,angle?:number,vx?:number,vy?:number}} target
     * @param {number} viewWidth  width of the screen in CSS pixels
     * @param {number} viewHeight height of the screen in CSS pixels
     * @param {number} dt seconds
     */
    update(target, viewWidth, viewHeight, dt) {
      // --- Ease into or out of Driver View --------------------------------
      const blendTarget = camera.driverView ? 1 : 0;
      if (camera.driverBlend !== blendTarget) {
        const blendT = 1 - Math.exp(-DRIVER.viewSmoothing * dt);
        camera.driverBlend += (blendTarget - camera.driverBlend) * blendT;
        if (Math.abs(camera.driverBlend - blendTarget) < 0.003) {
          camera.driverBlend = blendTarget;
        }
      }
      const blend = camera.driverBlend;

      // --- Turn the view with the rickshaw ---------------------------------
      // The target angle takes the shortest way round, so a turn across the
      // -PI / +PI line does not spin the view the long way.
      const angleTarget = camera.driverView ? driverAngle(target.angle || 0) : 0;
      let turn = angleTarget - camera.viewAngle;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      camera.viewAngle += turn * (1 - Math.exp(-DRIVER.rotationSmoothing * dt));
      if (angleTarget === 0 && Math.abs(camera.viewAngle) < 0.0005) camera.viewAngle = 0;

      // --- Look ahead in the direction of travel --------------------------
      // At low speed the heading is used, so the view does not flicker while
      // the rickshaw creeps or slides.
      const speed = Math.hypot(target.vx || 0, target.vy || 0);
      let dirX = Math.cos(target.angle || 0);
      let dirY = Math.sin(target.angle || 0);
      if (speed > CAMERA.lookAheadMinSpeed) {
        dirX = target.vx / speed;
        dirY = target.vy / speed;
      }

      const aheadT = 1 - Math.exp(-CAMERA.lookAheadSmoothing * dt);
      camera.aheadX += (dirX * CAMERA.lookAhead - camera.aheadX) * aheadT;
      camera.aheadY += (dirY * CAMERA.lookAhead - camera.aheadY) * aheadT;

      // --- Follow the rickshaw -------------------------------------------
      // The normal view sits at the rickshaw plus the look-ahead. Driver View
      // sits ahead of the rickshaw along its heading, so more road shows in
      // front than behind. The two are mixed while the view eases across.
      const headX = Math.cos(target.angle || 0);
      const headY = Math.sin(target.angle || 0);
      const aheadPx = (viewHeight / Math.max(camera.zoom, 0.2)) * DRIVER.offsetAhead * blend;
      const normalX = target.x + camera.aheadX;
      const normalY = target.y + camera.aheadY;
      const goalX = normalX + (target.x + headX * aheadPx - normalX) * blend;
      const goalY = normalY + (target.y + headY * aheadPx - normalY) * blend;

      // Frame-rate independent smoothing: 1 - e^(-k * dt).
      const follow = CAMERA.followSpeed + (DRIVER.followSpeed - CAMERA.followSpeed) * blend;
      const t = 1 - Math.exp(-follow * dt);
      camera.x += (goalX - camera.x) * t;
      camera.y += (goalY - camera.y) * t;

      // --- Ease the zoom toward the chosen level or Driver View -----------
      const levelZoom = CAMERA.levels[camera.level].zoom;
      const zoomGoal = levelZoom + (DRIVER.zoom - levelZoom) * blend;
      const zoomT = 1 - Math.exp(-CAMERA.zoomSmoothing * dt);
      camera.zoom += (zoomGoal - camera.zoom) * zoomT;

      // --- Shake from the road at high speed ------------------------------
      const roadK = clamp01(
        (speed - DRIVER.roadShakeMinSpeed) /
          (DRIVER.roadShakeMaxSpeed - DRIVER.roadShakeMinSpeed)
      );
      camera.roadShake = blend * DRIVER.roadShake * roadK;

      // The impact shake dies away on its own.
      if (camera.shakeTime > 0) {
        camera.shakeTime = Math.max(0, camera.shakeTime - dt);
        if (camera.shakeTime === 0) camera.shakeAmount = 0;
      }

      // Keep the view inside the map. A larger view shows more, so the clamp
      // uses the world size that the zoom makes visible. A turned view also
      // reaches further into the corners, so it uses the half diagonal.
      const halfDiag = Math.hypot(viewWidth, viewHeight) / 2;
      const halfWidth = (viewWidth / 2) * (1 - blend) + halfDiag * blend;
      const halfHeight = (viewHeight / 2) * (1 - blend) + halfDiag * blend;
      camera.x = clampAxis(camera.x, halfWidth * 2, worldWidth);
      camera.y = clampAxis(camera.y, halfHeight * 2, worldHeight);
    },

    /**
     * Put the camera transform on the context so world coordinates draw in
     * the right screen spot. Call ctx.save() before and ctx.restore() after.
     */
    applyTo(ctx, viewWidth, viewHeight) {
      // A short random offset while the shake runs.
      let shakeX = 0;
      let shakeY = 0;
      if (camera.shakeTime > 0) {
        const k = camera.shakeTime / camera.shakeDuration;
        shakeX = (Math.random() * 2 - 1) * camera.shakeAmount * k;
        shakeY = (Math.random() * 2 - 1) * camera.shakeAmount * k;
      }
      if (camera.roadShake > 0.01) {
        shakeX += (Math.random() * 2 - 1) * camera.roadShake;
        shakeY += (Math.random() * 2 - 1) * camera.roadShake;
      }
      ctx.translate(viewWidth / 2, viewHeight / 2);
      if (camera.viewAngle !== 0) ctx.rotate(camera.viewAngle);
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x + shakeX, -camera.y + shakeY);
    },

    /**
     * Screen-space offset of a world point from the centre of the view.
     * The HUD uses this to place the objective arrow in a turned view.
     * @returns {{x:number, y:number}} offset in screen pixels
     */
    screenOffset(worldX, worldY) {
      const zoom = camera.zoom || 1;
      const dx = (worldX - camera.x) * zoom;
      const dy = (worldY - camera.y) * zoom;
      if (!camera.viewAngle) return { x: dx, y: dy };
      const cos = Math.cos(camera.viewAngle);
      const sin = Math.sin(camera.viewAngle);
      return { x: dx * cos - dy * sin, y: dx * sin + dy * cos };
    },
  };

  return camera;
}

/** Keep a centre point such that [centre - half, centre + half] stays in [0, size]. */
function clampAxis(centre, viewSize, worldSize) {
  const half = viewSize / 2;
  if (viewSize >= worldSize) return worldSize / 2;
  return Math.max(half, Math.min(worldSize - half, centre));
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}
