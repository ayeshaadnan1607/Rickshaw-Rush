/**
 * Pedestrian scene: one person who walks across the road.
 * The traffic manager owns the list, spawns them and frees them off screen.
 *
 * A pedestrian can react to the horn: either stop for a moment, or hurry.
 */

const SKIN = "#f0c9a0";

/**
 * Make a pedestrian.
 * @param {number} x start x
 * @param {number} y start y
 * @param {1|-1} direction 1 = walks right, -1 = walks left
 * @param {number} speed px/s
 */
export function createPedestrian(x, y, direction, speed) {
  return {
    x,
    y,
    direction,
    speed,
    radius: 16,
    // "none" | "pause" | "hurry"
    reaction: "none",
    reactionTimer: 0,
    // Used for the leg animation.
    walk: Math.random() * Math.PI * 2,
    color: ["#e77aa8", "#7ad0e7", "#e7c47a", "#9ee77a"][Math.floor(Math.random() * 4)],
  };
}

/** Walk, and run down the reaction timer. */
export function updatePedestrian(pedestrian, dt) {
  if (pedestrian.reactionTimer > 0) {
    pedestrian.reactionTimer -= dt;
    if (pedestrian.reactionTimer <= 0) {
      pedestrian.reaction = "none";
      pedestrian.reactionTimer = 0;
    }
  }

  if (pedestrian.reaction === "pause") return;

  const speed = pedestrian.reaction === "hurry" ? pedestrian.speed * 2 : pedestrian.speed;
  pedestrian.x += speed * pedestrian.direction * dt;
  pedestrian.walk += dt * (pedestrian.reaction === "hurry" ? 16 : 9);
}

/** The horn reached this pedestrian: stop, or hurry out of the way. */
export function reactToHorn(pedestrian) {
  const hurry = Math.random() < 0.6;
  pedestrian.reaction = hurry ? "hurry" : "pause";
  pedestrian.reactionTimer = hurry ? 1.4 : 0.9;
}

/** Draw a pedestrian in world space. */
export function drawPedestrian(ctx, pedestrian) {
  const swing = Math.sin(pedestrian.walk) * 4;

  ctx.save();
  ctx.translate(pedestrian.x, pedestrian.y);

  // Shadow on the ground.
  ctx.fillStyle = "rgba(0, 0, 0, 0.32)";
  ctx.beginPath();
  ctx.ellipse(0, 14, 12, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs.
  ctx.strokeStyle = "#2b3542";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-3, 4);
  ctx.lineTo(-3 + swing, 15);
  ctx.moveTo(3, 4);
  ctx.lineTo(3 - swing, 15);
  ctx.stroke();

  // Body.
  ctx.fillStyle = pedestrian.color;
  roundedRect(ctx, -9, -12, 18, 20, 6);
  ctx.fill();
  ctx.strokeStyle = "rgba(0, 0, 0, 0.3)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Head.
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(0, -20, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // A small mark over the head while the horn is working on them.
  if (pedestrian.reaction !== "none") {
    ctx.fillStyle = pedestrian.reaction === "hurry" ? "#5ef2a2" : "#ffe08a";
    ctx.font = "bold 14px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(pedestrian.reaction === "hurry" ? "!" : "?", 0, -34);
  }

  ctx.restore();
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
