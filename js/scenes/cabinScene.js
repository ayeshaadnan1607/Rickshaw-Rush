/**
 * Driver View cabin overlay.
 * Draws the inside of the rickshaw in screen space, so it never turns with the
 * road: a dashboard along the bottom, a handlebar across the lower part and a
 * windshield frame at the two sides.
 *
 * It stays out of the way of the road ahead: the middle and the top of the
 * screen are free, and every shape is drawn with the cabin opacity.
 */

import { DRIVER } from "../camera.js";

/**
 * Draw the cabin. Call it after the world, before the HUD.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} viewWidth  screen width in CSS pixels
 * @param {number} viewHeight screen height in CSS pixels
 * @param {number} blend      how far the view has eased into Driver View (0 to 1)
 */
export function drawCabin(ctx, viewWidth, viewHeight, blend) {
  const alpha = DRIVER.cabinOpacity * Math.max(0, Math.min(1, blend));
  if (alpha <= 0.015) return;

  const w = viewWidth;
  const h = viewHeight;
  const side = Math.max(9, w * 0.028); // width of the windshield pillars
  const dashTop = h * 0.825;

  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.save();
  drawShapes();
  ctx.restore();

  // Two functions, one scope: the shapes only need the values above.
  function drawShapes() {
    // --- Dashboard along the bottom ------------------------------------
    ctx.fillStyle = "#12181a";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, dashTop + h * 0.015);
    ctx.quadraticCurveTo(w * 0.5, dashTop - h * 0.02, w, dashTop + h * 0.015);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Lit top edge of the dashboard.
    ctx.strokeStyle = "rgba(120, 150, 145, 0.55)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, dashTop + h * 0.015);
    ctx.quadraticCurveTo(w * 0.5, dashTop - h * 0.02, w, dashTop + h * 0.015);
    ctx.stroke();

    // A small dial on the dashboard, in the middle.
    ctx.strokeStyle = "rgba(150, 190, 180, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.915, h * 0.022, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(w * 0.5, h * 0.915);
    ctx.lineTo(w * 0.5 + h * 0.014, h * 0.915 - h * 0.01);
    ctx.stroke();

    // --- Windshield frame around the screen ------------------------------
    // Narrow pillars at the two sides and a thin bar at the top, so the road
    // ahead stays visible.
    ctx.fillStyle = "#141a1c";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, 0);
    ctx.lineTo(side, 0);
    ctx.lineTo(side * 1.35, h);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(w, h);
    ctx.lineTo(w, 0);
    ctx.lineTo(w - side, 0);
    ctx.lineTo(w - side * 1.35, h);
    ctx.closePath();
    ctx.fill();

    // Thin top edge of the frame.
    ctx.fillRect(0, 0, w, Math.max(6, h * 0.009));

    // Small highlight where the glass meets the side pillars.
    ctx.strokeStyle = "rgba(150, 180, 172, 0.28)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(side, h * 0.06);
    ctx.lineTo(side * 1.28, h * 0.9);
    ctx.moveTo(w - side, h * 0.06);
    ctx.lineTo(w - side * 1.28, h * 0.9);
    ctx.stroke();

    // --- Handlebar across the lower part --------------------------------
    ctx.strokeStyle = "#0d1211";
    ctx.lineWidth = Math.max(9, h * 0.017);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h * 0.795);
    ctx.quadraticCurveTo(w * 0.5, h * 0.735, w * 0.9, h * 0.795);
    ctx.stroke();

    // Grips.
    ctx.strokeStyle = "#26302d";
    ctx.lineWidth = Math.max(14, h * 0.026);
    ctx.beginPath();
    ctx.moveTo(w * 0.1, h * 0.795);
    ctx.lineTo(w * 0.16, h * 0.792);
    ctx.moveTo(w * 0.84, h * 0.792);
    ctx.lineTo(w * 0.9, h * 0.795);
    ctx.stroke();

    // Thin highlight on the bar, so it reads as metal.
    ctx.strokeStyle = "rgba(150, 180, 172, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w * 0.18, h * 0.786);
    ctx.quadraticCurveTo(w * 0.5, h * 0.73, w * 0.82, h * 0.786);
    ctx.stroke();
  }

  ctx.restore();
}
