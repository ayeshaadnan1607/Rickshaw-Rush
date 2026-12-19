/**
 * Pothole scene: a fixed hole in the road.
 * Potholes are placed once when the round starts and stay where they are. The
 * traffic manager owns the list and checks when the rickshaw drives over one.
 */

/**
 * Make a pothole.
 * @param {number} x world x
 * @param {number} y world y
 * @param {number} radius world pixels
 */
export function createPothole(x, y, radius) {
  // Each hole gets its own saved shape, so they do not all look the same.
  const blobs = [];
  for (let i = 0; i < 5; i += 1) {
    blobs.push({
      angle: (i / 5) * Math.PI * 2 + Math.random() * 0.5,
      size: radius * (0.22 + Math.random() * 0.16),
      reach: radius * (0.55 + Math.random() * 0.3),
    });
  }
  return { x, y, radius, blobs, cooldown: 0 };
}

/** Count down the time before this hole can bump the rickshaw again. */
export function updatePothole(pothole, dt) {
  if (pothole.cooldown > 0) pothole.cooldown -= dt;
}

/** Draw a pothole in world space. Drawn flat on the road. */
export function drawPothole(ctx, pothole) {
  const { x, y, radius } = pothole;

  ctx.save();
  ctx.translate(x, y);

  // Dark hole.
  ctx.fillStyle = "#22252b";
  ctx.beginPath();
  ctx.ellipse(0, 0, radius, radius * 0.78, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lighter broken tar around the rim.
  ctx.fillStyle = "#2c3037";
  for (const blob of pothole.blobs) {
    const bx = Math.cos(blob.angle) * blob.reach;
    const by = Math.sin(blob.angle) * blob.reach * 0.78;
    ctx.beginPath();
    ctx.arc(bx, by, blob.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Inner shadow, so the hole looks deep.
  ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
  ctx.beginPath();
  ctx.ellipse(0, 2, radius * 0.62, radius * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
