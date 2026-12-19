/**
 * Main scene: the street of the active map.
 * Each map has its own road width, curve, colours and roadside decorations,
 * all from MAPS_CONFIG. `createMapLayout(id)` turns one map into a layout
 * object with the road edges as functions of y, so a straight road and a
 * curvy road use the same code.
 *
 * Only the part of the world that the camera can see is drawn. The road is
 * painted in thin horizontal strips, so the curved road edge stays smooth.
 */

import { MAPS_CONFIG } from "../mapsConfig.js";

// Road cross-section sizes, in world pixels. Same for every map.
const STRIP = 40;        // height of one painted road strip
const CURB = 14;         // curb strip width
const CURB_LINE = 6;     // light line on the curb
const SHOULDER = 26;     // darker strip at the road edges
const CURB_GAP = 24;     // gap between curb and footpath
const ZONE_W = 100;      // pickup / drop-off zone width on the road edge
const ZONE_HALF = 90;    // half length of that zone
const LANE_DASH = 90;
const LANE_GAP = 70;
const LANE_STEP = LANE_DASH + LANE_GAP;
const LANE_COUNT = 4;

/**
 * Build the layout of one map.
 * @param {string} mapId id from MAPS_CONFIG.order
 */
export function createMapLayout(mapId) {
  const id = MAPS_CONFIG.maps[mapId] ? mapId : MAPS_CONFIG.order[0];
  const config = MAPS_CONFIG.maps[id];
  const width = config.world.width;
  const height = config.world.height;
  const centerX = width / 2;
  const roadWidth = config.roadWidth;
  const laneWidth = roadWidth / LANE_COUNT;
  const sway = config.sway || 0;
  const swayLength = config.swayLength || 1000;
  const band = config.footpathBand;
  const minY = 240;
  const maxY = height - 240;

  // Road center, slope and edges as functions of y.
  const roadCenter = (y) => centerX + (sway ? sway * Math.sin(y / swayLength) : 0);
  const roadSlope = (y) => (sway ? (sway / swayLength) * Math.cos(y / swayLength) : 0);
  const roadLeft = (y) => roadCenter(y) - roadWidth / 2;
  const roadRight = (y) => roadCenter(y) + roadWidth / 2;
  const laneCenter = (lane, y) => roadLeft(y) + laneWidth * (lane + 0.5);

  // Footpath strips on both sides. Their x values follow the road at y.
  const sides = [
    {
      side: "left",
      minX: (y) => roadLeft(y) - CURB_GAP - band,
      maxX: (y) => roadLeft(y) - CURB_GAP,
      zoneX: (y) => roadLeft(y) + 8,
      curbX: (y) => roadLeft(y) + 40,
    },
    {
      side: "right",
      minX: (y) => roadRight(y) + CURB_GAP,
      maxX: (y) => roadRight(y) + CURB_GAP + band,
      zoneX: (y) => roadRight(y) - 8 - ZONE_W,
      curbX: (y) => roadRight(y) - 40,
    },
  ];

  return {
    id,
    config,
    world: { width, height },
    width,
    height,
    centerX,
    roadWidth,
    laneWidth,
    laneCount: LANE_COUNT,
    sway,
    swayLength,
    roadCenter,
    roadSlope,
    roadLeft,
    roadRight,
    laneCenter,
    footpaths: {
      band,
      curbGap: CURB_GAP,
      zoneWidth: ZONE_W,
      zoneHalfLength: ZONE_HALF,
      curb: CURB,
      curbLine: CURB_LINE,
      minY,
      maxY,
      sides,
    },
  };
}

/**
 * Draw the street background for the visible part of the world.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{x:number, y:number, w:number, h:number}} view visible world rect
 * @param {ReturnType<typeof createMapLayout>} layout
 */
export function drawMainScene(ctx, view, layout) {
  const { width, height, roadLeft, roadRight, footpaths, config } = layout;
  const colors = config.colors;

  // The slice of the world we must draw.
  const x0 = Math.max(0, view.x);
  const x1 = Math.min(width, view.x + view.w);
  const y0 = Math.max(0, view.y);
  const y1 = Math.min(height, view.y + view.h);
  if (x1 <= x0 || y1 <= y0) return;

  // Ground behind everything.
  ctx.fillStyle = colors.grass;
  ctx.fillRect(x0, y0, x1 - x0, y1 - y0);

  const band = footpaths.band;

  // Road and its bands, drawn in thin strips so the edges follow the curve.
  const firstStrip = Math.floor(y0 / STRIP) * STRIP;
  for (let y = firstStrip; y < y1; y += STRIP) {
    const ya = Math.max(y, y0);
    const yb = Math.min(y + STRIP, y1);
    if (yb <= ya) continue;
    const la = roadLeft(ya);
    const lb = roadLeft(yb);
    const ra = roadRight(ya);
    const rb = roadRight(yb);

    // Sidewalks on both sides.
    fillQuad(ctx, 0, la, lb, 0, ya, yb, colors.sidewalk);
    fillQuad(ctx, ra, width, width, rb, ya, yb, colors.sidewalk);

    // Footpaths: the paving strip beside each curb. Passengers stand here.
    fillQuad(ctx, la - CURB_GAP - band, la - CURB_GAP, lb - CURB_GAP, lb - CURB_GAP - band, ya, yb, colors.footpath);
    fillQuad(ctx, ra + CURB_GAP, ra + CURB_GAP + band, rb + CURB_GAP + band, rb + CURB_GAP, ya, yb, colors.footpath);

    // Curbs with a light top line.
    fillQuad(ctx, la - CURB, la, lb, lb - CURB, ya, yb, colors.curb);
    fillQuad(ctx, ra, ra + CURB, rb + CURB, rb, ya, yb, colors.curb);
    fillQuad(ctx, la - CURB - CURB_LINE, la - CURB, lb - CURB, lb - CURB - CURB_LINE, ya, yb, colors.curbLine);
    fillQuad(ctx, ra + CURB, ra + CURB + CURB_LINE, rb + CURB + CURB_LINE, rb + CURB, ya, yb, colors.curbLine);

    // Road surface and the darker strips near the edges.
    fillQuad(ctx, la, ra, rb, lb, ya, yb, colors.road);
    fillQuad(ctx, la, la + SHOULDER, lb + SHOULDER, lb, ya, yb, colors.shoulder);
    fillQuad(ctx, ra - SHOULDER, ra, rb, rb - SHOULDER, ya, yb, colors.shoulder);

    // Solid edge lines.
    fillQuad(ctx, la + SHOULDER, la + SHOULDER + 8, lb + SHOULDER + 8, lb + SHOULDER, ya, yb, colors.roadEdge);
    fillQuad(ctx, ra - SHOULDER - 8, ra - SHOULDER, rb - SHOULDER, rb - SHOULDER - 8, ya, yb, colors.roadEdge);
  }

  // Pavement joint lines, so the sidewalk and footpath show movement.
  ctx.strokeStyle = colors.sidewalkLine;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let y = Math.ceil(y0 / 160) * 160; y <= y1; y += 160) {
    ctx.moveTo(0, y);
    ctx.lineTo(roadLeft(y), y);
    ctx.moveTo(roadRight(y), y);
    ctx.lineTo(width, y);
  }
  ctx.stroke();

  ctx.strokeStyle = colors.footpathLine;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = Math.ceil(y0 / 80) * 80; y <= y1; y += 80) {
    ctx.moveTo(roadLeft(y) - CURB_GAP - band, y);
    ctx.lineTo(roadLeft(y) - CURB_GAP, y);
    ctx.moveTo(roadRight(y) + CURB_GAP, y);
    ctx.lineTo(roadRight(y) + CURB_GAP + band, y);
  }
  ctx.stroke();

  // Dashed lane lines, bent with the road. Outer lines are thinner.
  drawLaneDashes(ctx, layout, y0, y1, [1, 3], 7);
  drawLaneDashes(ctx, layout, y0, y1, [2], 10);

  // Map border, so the invisible walls have a visible edge.
  if (x0 <= 0 || y0 <= 0 || x1 >= width || y1 >= height) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, width, height);
  }

  drawDecor(ctx, view, layout);
}

/** Fill one road band between two strips: a four-sided shape. */
function fillQuad(ctx, leftTop, rightTop, rightBottom, leftBottom, yTop, yBottom, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(leftTop, yTop);
  ctx.lineTo(rightTop, yTop);
  ctx.lineTo(rightBottom, yBottom);
  ctx.lineTo(leftBottom, yBottom);
  ctx.closePath();
  ctx.fill();
}

/** Dashed lane lines for the given lane borders, in one stroke. */
function drawLaneDashes(ctx, layout, y0, y1, lanes, lineWidth) {
  const firstDash = Math.floor(y0 / LANE_STEP) * LANE_STEP;
  ctx.strokeStyle = layout.config.colors.lane;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "butt";
  ctx.beginPath();
  for (const lane of lanes) {
    // Lane lines sit on the borders between lanes: roadLeft + laneWidth * lane.
    for (let y = firstDash; y < y1; y += LANE_STEP) {
      ctx.moveTo(layout.roadLeft(y) + layout.laneWidth * lane, y);
      ctx.lineTo(layout.roadLeft(y + LANE_DASH) + layout.laneWidth * lane, y + LANE_DASH);
    }
  }
  ctx.stroke();
}

/** Roadside decoration of the map, drawn procedurally (no image files). */
function drawDecor(ctx, view, layout) {
  const decor = layout.config.decor;
  if (decor === "stalls") drawStalls(ctx, view, layout);
  else if (decor === "barriers") drawBarriers(ctx, view, layout);
  else if (decor === "houses") drawHouses(ctx, view, layout);
}

const STALL_COLORS = ["#e0453a", "#f2b134", "#45a6c8", "#7fbf5f", "#d97ab0"];

/** Bazaar stalls along the sidewalks, in view only. */
function drawStalls(ctx, view, layout) {
  const spacing = 520;
  const first = Math.floor((view.y - 100) / spacing);
  const last = Math.ceil((view.y + view.h + 100) / spacing);
  for (let i = first; i <= last; i += 1) {
    const y = i * spacing + 260;
    if (y < 60 || y > layout.height - 60) continue;
    const left = i % 2 === 0;
    const cx = left ? layout.roadLeft(y) - 220 : layout.roadRight(y) + 220;
    if (cx < view.x - 80 || cx > view.x + view.w + 80) continue;
    const color = STALL_COLORS[((i % STALL_COLORS.length) + STALL_COLORS.length) % STALL_COLORS.length];

    // Shadow, counter and striped awning.
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(cx - 46, y - 22, 96, 60);
    ctx.fillStyle = "#4a3a2a";
    ctx.fillRect(cx - 40, y + 2, 80, 18);
    ctx.fillStyle = color;
    ctx.fillRect(cx - 46, y - 30, 92, 34);
    ctx.fillStyle = "#fff3d0";
    for (let s = 0; s < 4; s += 1) ctx.fillRect(cx - 46 + s * 24 + 12, y - 30, 10, 34);
  }
}

/** Highway guardrail posts along both road edges. */
function drawBarriers(ctx, view, layout) {
  const spacing = 240;
  const first = Math.floor((view.y - 60) / spacing);
  const last = Math.ceil((view.y + view.h + 60) / spacing);
  for (let i = first; i <= last; i += 1) {
    const y = i * spacing + 120;
    if (y < 40 || y > layout.height - 40) continue;
    const lx = layout.roadLeft(y) + 12;
    const rx = layout.roadRight(y) - 12;
    // Post and reflector on each side.
    ctx.fillStyle = "#d8dbe2";
    ctx.fillRect(lx - 6, y - 12, 12, 24);
    ctx.fillRect(rx - 6, y - 12, 12, 24);
    ctx.fillStyle = "#f2b134";
    ctx.fillRect(lx - 6, y - 12, 12, 6);
    ctx.fillRect(rx - 6, y - 12, 12, 6);
  }
}

/** Old Town houses along the sidewalks, in view only. */
function drawHouses(ctx, view, layout) {
  const spacing = 560;
  const first = Math.floor((view.y - 120) / spacing);
  const last = Math.ceil((view.y + view.h + 120) / spacing);
  const walls = ["#b98a6a", "#a8745c", "#c9a07f", "#9c7f66"];
  for (let i = first; i <= last; i += 1) {
    const y = i * spacing + 300;
    if (y < 80 || y > layout.height - 80) continue;
    const left = i % 2 === 0;
    const cx = left ? layout.roadLeft(y) - 240 : layout.roadRight(y) + 240;
    if (cx < view.x - 90 || cx > view.x + view.w + 90) continue;
    const wall = walls[((i % walls.length) + walls.length) % walls.length];

    // Body, roof and two windows.
    ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
    ctx.fillRect(cx - 60, y - 44, 130, 104);
    ctx.fillStyle = wall;
    ctx.fillRect(cx - 64, y - 48, 128, 96);
    ctx.fillStyle = "#8a4f3e";
    ctx.fillRect(cx - 68, y - 54, 136, 16);
    ctx.fillStyle = "#3b3632";
    ctx.fillRect(cx - 40, y - 26, 20, 24);
    ctx.fillRect(cx + 20, y - 26, 20, 24);
    ctx.fillRect(cx - 10, y + 10, 22, 38);
  }
}
