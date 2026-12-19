/**
 * Rickshaw Rush - entry point.
 * Sets up the canvas, the scenes, the camera, the sound and the game manager,
 * then runs the game loop and the screen buttons.
 */
import { createInput } from "./input.js";
import { createCamera } from "./camera.js";
import { createGameManager } from "./gameManager.js";
import { createProgress } from "./progress.js";
import { createMissions } from "./missions.js";
import { drawHud, drawObjectiveArrow, drawControlsHint, drawBanner } from "./hud.js";
import { createMapLayout, drawMainScene } from "./scenes/mainScene.js";
import { MAPS_CONFIG } from "./mapsConfig.js";
import { createMapScene } from "./scenes/mapScene.js";
import { createRickshaw, updateRickshaw, drawRickshaw } from "./scenes/playerScene.js";
import { createPassengerScene } from "./scenes/passengerScene.js";
import { createStartScene } from "./scenes/startScene.js";
import { createMenuScene } from "./scenes/menuScene.js";
import { createPauseScene } from "./scenes/pauseScene.js";
import { createResultsScene } from "./scenes/resultsScene.js";
import { createTrafficManager } from "./trafficManager.js";
import { createWeatherScene } from "./weatherScene.js";
import { createShopScene } from "./scenes/shopScene.js";
import { createAchievementsScene } from "./scenes/achievementsScene.js";
import { drawCabin } from "./scenes/cabinScene.js";
import { createAudio, AUDIO } from "./audio.js";
// Debug counters: drawn only with ?debug=1 in the address.
import { createDebugOverlay } from "./debugOverlay.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// Seconds the control hint stays up at the start of the first round.
const HINT_SECONDS = 6;
const SEEN_CONTROLS_KEY = "rickshawRush.seenControls";

// Logical (CSS pixel) size of the view.
let viewWidth = 0;
let viewHeight = 0;

// Drawing is skipped while the game is paused or finished, so remember when a
// redraw is still needed.
let needsRedraw = true;
let idleDrawTimer = 0;

// Seconds left on the first-round control hint.
let controlsHint = 0;
// The last whole second the low-time warning played, so it ticks once a second.
let lastTickSecond = -1;

// The canvas is painted from scratch every frame, so its pixel count decides
// most of the cost. On a big or high-density screen a 2x buffer is millions of
// extra pixels. This caps the buffer at about 2.6 megapixels (a bit above
// 1080p), which keeps large screens fast without a visible loss in this game.
const MAX_CANVAS_PIXELS = 2600000;

/** Match the drawing buffer to the window and the device pixel ratio. */
function resize() {
  const nextWidth = window.innerWidth;
  const nextHeight = window.innerHeight;

  let scale = Math.min(window.devicePixelRatio || 1, 2);
  if (nextWidth * nextHeight * scale * scale > MAX_CANVAS_PIXELS) {
    scale = Math.sqrt(MAX_CANVAS_PIXELS / (nextWidth * nextHeight));
  }

  if (nextWidth === viewWidth && nextHeight === viewHeight && canvas.width === Math.round(nextWidth * scale)) {
    return;
  }

  viewWidth = nextWidth;
  viewHeight = nextHeight;
  canvas.width = Math.round(nextWidth * scale);
  canvas.height = Math.round(nextHeight * scale);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  needsRedraw = true;
}

window.addEventListener("resize", resize);
resize();

const input = createInput();
// Saved progress: total money, upgrades, skins, maps, achievements and stats.
const progress = createProgress();
const game = createGameManager(undefined, progress);
const audio = createAudio();

// The current map: layout, camera, passengers and traffic. buildMap()
// replaces all of them together, so nothing from the old map stays alive.
let layout = null;
let camera = null;
let passengers = null;
let traffic = null;

/** Build one map fresh. The previous map is fully cleared first. */
function buildMap(mapId) {
  // Only an unlocked map can be chosen; anything else falls back to the save.
  const wanted = MAPS_CONFIG.maps[mapId] && progress.isMapUnlocked(mapId) ? mapId : progress.activeMap;
  const id = MAPS_CONFIG.maps[wanted] ? wanted : MAPS_CONFIG.order[0];

  // Drop every live object and pool of the previous map.
  if (traffic) traffic.dispose();

  layout = createMapLayout(id);
  camera = createCamera(layout.width, layout.height);
  passengers = createPassengerScene(layout, game, audio);
  traffic = createTrafficManager(layout, game, { passengers, camera, audio, progress });
  progress.selectMap(id);

  window.__rickshawMap = layout;
  window.__rickshawCamera = camera;
  window.__rickshawPassengers = passengers;
  window.__rickshawTraffic = traffic;
}

/** Start spot on the current map: a lane on the correct side, facing up. */
function startSpot() {
  const y = layout.height - 900;
  const slope = layout.roadSlope(y);
  return { x: layout.laneCenter(2, y), y, angle: Math.atan2(-1, -slope) };
}

/** Put the rickshaw on the start spot of the current map and snap the camera. */
function placePlayerAtStart() {
  const start = startSpot();
  player.x = start.x;
  player.y = start.y;
  player.angle = start.angle;
  player.vx = 0;
  player.vy = 0;
  player.speed = 0;
  player.steer = 0;
  player.drifting = false;
  player.invincible = 0;
  player.slowTimer = 0;
  camera.snapTo(player);
}

buildMap(progress.activeMap);

const player = createRickshaw(0, 0);
placePlayerAtStart();

// The passenger system, plus the first waiting passenger.
passengers.spawnPickup(player);

// AI traffic, walkers and potholes of the current map.
traffic.reset(player, visibleWorldHeight());

// Weather and time of day: clear, rain or night.
const weather = createWeatherScene(game);
weather.reset(player);

// The three missions of the current round.
const missions = createMissions(progress, game);

// The game screens.
const menuScene = createMenuScene(game);
const startScene = createStartScene(game, missions);
const pauseScene = createPauseScene(game, audio, missions);
const resultsScene = createResultsScene(game);
const shopScene = createShopScene(progress);
const achievementsScene = createAchievementsScene(progress);
const mapScene = createMapScene(progress);

// The overlay screen open on top of the menu or the results screen, or null.
let overlay = null;

// The static control hint under the canvas is hidden while a shop or
// achievements screen covers the screen.
const hintElement = document.querySelector(".hint");
let hintHidden = false;

// The debug counters are off unless the address has ?debug=1.
const debugOn = new URLSearchParams(window.location.search).has("debug");
const debugOverlay = createDebugOverlay();
window.__rickshawDebug = debugOverlay;
window.__rickshawTraffic = traffic;
window.__rickshawWeather = weather;
window.__rickshawGame = game;
window.__rickshawCamera = camera;
window.__rickshawPlayer = player;
window.__rickshawAudio = audio;
window.__rickshawProgress = progress;
window.__rickshawMissions = missions;
window.__rickshawShop = shopScene;
window.__rickshawAchievements = achievementsScene;
window.__rickshawOverlay = () => overlay;
window.__rickshawView = () => ({ width: viewWidth, height: viewHeight });
window.__rickshawFullscreen = () => Boolean(document.fullscreenElement);

let lastTime = performance.now();
let lastState = game.state;
let lastBanner = game.banner;

/** One frame: update the world, then draw it. */
function frame(now) {
  // Clamp dt so a paused tab cannot teleport the rickshaw through a wall.
  const dt = Math.min((now - lastTime) / 1000, 1 / 30);
  lastTime = now;

  // The clock always runs (it also handles the countdown and the pause).
  game.update(dt);

  // Only a running round moves the rickshaw and the passengers.
  if (game.running) {
    updateRickshaw(player, input, dt, layout.world, weather.slippery, progress.tuning);
    passengers.update(dt, player);
    traffic.update(dt, player, visibleWorldHeight());
    weather.update(dt, viewWidth, viewHeight);
  } else if (player.speed > 0) {
    // Paused or finished: stop the rickshaw at once.
    player.vx = 0;
    player.vy = 0;
    player.speed = 0;
  }

  // Rain keeps falling during the "Get ready!" countdown too.
  if (game.state === "ready") weather.update(dt, viewWidth, viewHeight);

  // The engine loop follows the speed, and stops when the round is not running.
  audio.engine(player.speed, game.running);
  updateLowTimeTick();

  if (controlsHint > 0) {
    if (game.running || game.state === "ready") controlsHint = Math.max(0, controlsHint - dt);
  }

  camera.update(player, viewWidth, viewHeight, dt);

  // A pause, a game over or a restart changes what is on screen: redraw once.
  // A finished round also records its stats for the achievements.
  if (game.state !== lastState) {
    if (game.state === "over") {
      progress.recordRoundEnd({ weatherId: weather.id, crashes: game.crashes, endReason: game.endReason });
    }
    lastState = game.state;
    needsRedraw = true;
  }

  // Hide the page hint line while the shop or achievements screen is open.
  const hideHint = overlay !== null;
  if (hintElement && hideHint !== hintHidden) {
    hintHidden = hideHint;
    hintElement.style.visibility = hideHint ? "hidden" : "";
  }

  // Missions of this round: check goals, pay bonuses and queue banners.
  if (game.state !== "menu") missions.update();

  // Saved-progress pop-ups (achievements) join the banner queue.
  for (const banner of progress.takeBanners()) game.queueBanner(banner);
  if (game.banner !== lastBanner) {
    lastBanner = game.banner;
    needsRedraw = true;
  }

  const animating = game.running || game.state === "ready";
  const hintShowing = controlsHint > 0 && (game.running || game.state === "ready");
  const bannerShowing = Boolean(game.banner) || game.bannerQueue.length > 0;

  // Nothing on screen moves while paused or finished, so redraw about once a
  // second only, to keep the debug overlay counter alive.
  if (!animating) {
    idleDrawTimer += dt;
    if (idleDrawTimer >= 1) {
      idleDrawTimer = 0;
      needsRedraw = true;
    }
  }

  if (animating || needsRedraw || hintShowing || bannerShowing) {
    const drawStart = performance.now();
    draw();
    debugOverlay.update(dt, performance.now() - drawStart, { passengers, traffic });
    needsRedraw = false;
  }

  requestAnimationFrame(frame);
}

function draw() {
  // Clear the screen (the canvas transform is the scaled one from resize()).
  ctx.fillStyle = "#1d2a26";
  ctx.fillRect(0, 0, viewWidth, viewHeight);

  ctx.save();
  camera.applyTo(ctx, viewWidth, viewHeight);
  const view = visibleWorldRect();
  drawMainScene(ctx, view, layout);
  traffic.draw(ctx);
  passengers.drawMarkers(ctx);
  drawRickshaw(ctx, player, progress.activeSkinDef);
  passengers.drawEffects(ctx);
  // Night shade, lit rickshaw area and headlight cone, under the HUD.
  weather.drawNight(ctx, player, view);
  // Traffic lamps go on top of the shade so they stay bright at night.
  if (weather.night) traffic.drawLights(ctx);
  ctx.restore();

  // Screen space: the Driver View cabin, then the rain, the HUD and the
  // objective arrow. All stay upright, because the camera transform is restored.
  if (camera.driverBlend > 0.01) {
    drawCabin(ctx, viewWidth, viewHeight, camera.driverBlend);
  }

  // Rain tint and streaks, over the scene but under the HUD.
  weather.drawScreen(ctx, viewWidth, viewHeight);

  // The HUD and the arrow belong to a round, so the menu has none.
  if (game.state !== "menu") {
    drawHud(ctx, game, viewWidth, viewHeight, camera.zoomName, camera.driverView);

    const target = passengers.phase === "pickup" ? passengers.pickup : passengers.dropoff;
    const markerColor = passengers.phase === "pickup" ? "#5ef2a2" : "#5cc8ff";
    if (game.state === "playing" || game.state === "ready") {
      drawObjectiveArrow(ctx, camera, viewWidth, viewHeight, target, markerColor);
    }
  }

  // The control hint at the start of the first round.
  if (controlsHint > 0 && (game.state === "playing" || game.state === "ready")) {
    drawControlsHint(ctx, viewWidth, viewHeight, Math.min(1, controlsHint / 0.6));
  }

  // Screens go on top of everything.
  if (menuScene.visible) menuScene.draw(ctx, viewWidth, viewHeight);
  if (startScene.visible) startScene.draw(ctx, viewWidth, viewHeight);
  if (pauseScene.visible) pauseScene.draw(ctx, viewWidth, viewHeight);
  if (resultsScene.visible) resultsScene.draw(ctx, viewWidth, viewHeight);

  // Map Select, Shop and Achievements screens open over the menu or results.
  if (overlay === "maps") mapScene.draw(ctx, viewWidth, viewHeight);
  else if (overlay === "shop") shopScene.draw(ctx, viewWidth, viewHeight);
  else if (overlay === "achievements") achievementsScene.draw(ctx, viewWidth, viewHeight);

  // Mission and achievement pop-up, over every screen.
  drawBanner(ctx, game, viewWidth, viewHeight);

  // Debug counters, drawn last so they stay on top.
  if (debugOn) debugOverlay.draw(ctx, viewHeight);
}

/** The part of the world the camera can see, with a little margin. */
function visibleWorldRect() {
  const pad = 40;
  // Zoomed out, the view covers more of the world than the screen size. A
  // turned view (Driver View) also needs a bigger box to cover the corners.
  const cos = Math.abs(Math.cos(camera.viewAngle || 0));
  const sin = Math.abs(Math.sin(camera.viewAngle || 0));
  const spanW = cos * viewWidth + sin * viewHeight;
  const spanH = sin * viewWidth + cos * viewHeight;
  const worldW = spanW / camera.zoom;
  const worldH = spanH / camera.zoom;
  return {
    x: camera.x - worldW / 2 - pad,
    y: camera.y - worldH / 2 - pad,
    w: worldW + pad * 2,
    h: worldH + pad * 2,
  };
}

/** Height of the world that the camera can see, for traffic spawning. */
function visibleWorldHeight() {
  return viewHeight / camera.zoom;
}

/** True the first time the game runs on this machine. */
function firstRound() {
  try {
    return window.localStorage.getItem(SEEN_CONTROLS_KEY) !== "1";
  } catch {
    return true;
  }
}

function rememberControlsShown() {
  try {
    window.localStorage.setItem(SEEN_CONTROLS_KEY, "1");
  } catch {
    // A blocked store only means the hint shows again next time.
  }
}

/**
 * Start a fresh round on a map. The map is built again from scratch, so every
 * vehicle, pothole, walker and marker of the previous round is cleared.
 * @param {string} [mapId] map from MAPS_CONFIG; defaults to the active map
 */
function restartGame(mapId = progress.activeMap) {
  audio.unlock();
  game.restart();
  menuScene.showHelp = false;

  // Show the controls at the start of the first round only.
  if (firstRound()) {
    controlsHint = HINT_SECONDS;
    rememberControlsShown();
  } else {
    controlsHint = 0;
  }
  lastTickSecond = -1;

  // Build the chosen map fresh: the previous map is disposed of first.
  buildMap(mapId);
  placePlayerAtStart();
  passengers.reset(player);
  traffic.reset(player, visibleWorldHeight());
  // New round, new weather: clear, rain or night.
  weather.reset(player);
  // New round, new missions. If this is the 10th round, the achievement
  // banner waits in the progress queue and shows on the next frame.
  missions.startRound();
  overlay = null;
  input.clear();
  needsRedraw = true;
}

/** The tick for the last 10 seconds, once per second. */
function updateLowTimeTick() {
  if (!game.running || game.timeLeft >= 10) {
    lastTickSecond = -1;
    return;
  }

  const second = Math.max(1, Math.ceil(game.timeLeft));
  if (second === lastTickSecond) return;
  lastTickSecond = second;
  audio.play("tick");
}

/** F11: fullscreen on or off. */
function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen().catch(() => {});
    return;
  }
  const root = document.documentElement;
  if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
}

/**
 * Esc pauses the round, C changes the zoom, V switches Driver View, Space
 * sounds the horn and F11 toggles fullscreen.
 */
window.addEventListener("keydown", (event) => {
  audio.unlock();

  if (event.code === "F11") {
    event.preventDefault();
    toggleFullscreen();
    return;
  }

  // Esc closes the shop or achievements screen first.
  if (event.code === "Escape" && overlay) {
    event.preventDefault();
    if (overlay === "shop" && shopScene.confirmReset) shopScene.confirmReset = false;
    else overlay = null;
    needsRedraw = true;
    return;
  }

  if (event.code === "KeyV") {
    event.preventDefault();
    if (event.repeat || !game.running) return;
    camera.toggleDriverView();
    needsRedraw = true;
    return;
  }

  if (event.code === "KeyC") {
    event.preventDefault();
    if (event.repeat || !game.running) return;
    camera.cycleLevel(1);
    needsRedraw = true;
    return;
  }

  if (event.code === "Escape") {
    event.preventDefault();
    if (game.togglePause() === "paused") input.clear();
    needsRedraw = true;
    return;
  }

  if (event.code === "Space") {
    event.preventDefault();
    if (event.repeat || !game.running) return;
    traffic.horn(player);
    audio.play("horn");
    game.showNotice("HONK!", 0.7);
  }
});

/** Mouse wheel: one notch steps the zoom one level, then eases to it. */
let lastWheelTime = 0;
canvas.addEventListener(
  "wheel",
  (event) => {
    event.preventDefault();
    if (!game.running) return;
    // A trackpad sends many small wheel events: only take one per step.
    const now = performance.now();
    if (now - lastWheelTime < 220) return;
    lastWheelTime = now;
    camera.cycleLevel(event.deltaY > 0 ? 1 : -1);
    needsRedraw = true;
  },
  { passive: false }
);

// The pause screen slider that the mouse is dragging, if any.
let dragSlider = null;

function pointerPosition(event) {
  const box = canvas.getBoundingClientRect();
  return { x: event.clientX - box.left, y: event.clientY - box.top };
}

/** Mouse clicks on the shop, achievements, menu, pause and results screens. */
canvas.addEventListener("mousedown", (event) => {
  audio.unlock();
  const { x, y } = pointerPosition(event);

  // An open Map Select, Shop or Achievements screen takes the click first.
  if (overlay === "maps") {
    const hit = mapScene.hit(x, y, viewWidth, viewHeight);
    if (hit) {
      if (hit.action === "close") overlay = null;
      else if (hit.action === "play") restartGame(hit.id);
      else if (hit.action === "locked") {
        const def = MAPS_CONFIG.maps[hit.id];
        game.queueBanner({
          title: "Map locked",
          subtitle: `${def.label}: reach Rs. ${def.unlockTotal.toLocaleString("en-US")} total money`,
          color: "#ffb0b0",
          seconds: 2.4,
        });
      }
      needsRedraw = true;
    }
    return;
  }
  if (overlay === "shop") {
    const hit = shopScene.hit(x, y, viewWidth, viewHeight);
    if (hit) {
      if (hit.action === "close") overlay = null;
      else if (hit.action === "ask-reset") shopScene.confirmReset = true;
      else if (hit.action === "cancel-reset") shopScene.confirmReset = false;
      else if (hit.action === "reset") {
        progress.reset();
        shopScene.confirmReset = false;
      } else if (hit.action === "upgrade") {
        progress.buyUpgrade(hit.id);
      } else if (hit.action === "skin") {
        // Buy a new skin, or select one that is already owned.
        if (progress.skinOwned(hit.id)) progress.selectSkin(hit.id);
        else progress.buySkin(hit.id);
      }
      needsRedraw = true;
    }
    return;
  }
  if (overlay === "achievements") {
    if (achievementsScene.hit(x, y, viewWidth, viewHeight) === "close") overlay = null;
    needsRedraw = true;
    return;
  }

  if (game.state === "menu") {
    const action = menuScene.hit(x, y, viewWidth, viewHeight);
    if (action === "play") {
      // Play opens the Map Select screen first.
      overlay = "maps";
      needsRedraw = true;
    } else if (action === "shop") {
      overlay = "shop";
      shopScene.confirmReset = false;
      needsRedraw = true;
    } else if (action === "achievements") {
      overlay = "achievements";
      needsRedraw = true;
    } else if (action === "help") {
      menuScene.showHelp = true;
      needsRedraw = true;
    } else if (action === "back") {
      menuScene.showHelp = false;
      needsRedraw = true;
    } else if (action === "quit") {
      game.quit();
      needsRedraw = true;
    }
    return;
  }

  if (game.state === "paused") {
    // A slider takes the click before a button sees it.
    const slider = pauseScene.sliderAt(x, y, viewWidth, viewHeight);
    if (slider) {
      dragSlider = slider;
      pauseScene.setSlider(slider, x, viewWidth, viewHeight);
      needsRedraw = true;
      return;
    }

    const action = pauseScene.hit(x, y, viewWidth, viewHeight);
    if (action === "resume") game.resume();
    else if (action === "quit") game.quit();
    else if (action === "mute") audio.setMuted(!AUDIO.muted);
    needsRedraw = true;
    return;
  }

  if (game.state === "over" || game.state === "quit") {
    const action = resultsScene.hit(x, y, viewWidth, viewHeight);
    if (action === "restart") restartGame();
    else if (action === "shop") {
      overlay = "shop";
      shopScene.confirmReset = false;
      needsRedraw = true;
    } else if (action === "menu") {
      game.toMenu();
      menuScene.showHelp = false;
      audio.stopEngine();
      needsRedraw = true;
    }
    needsRedraw = true;
  }
});

canvas.addEventListener("mousemove", (event) => {
  if (!dragSlider || game.state !== "paused") return;
  const { x } = pointerPosition(event);
  pauseScene.setSlider(dragSlider, x, viewWidth, viewHeight);
  needsRedraw = true;
});

window.addEventListener("mouseup", () => {
  dragSlider = null;
});
window.addEventListener("blur", () => {
  dragSlider = null;
});

requestAnimationFrame(frame);
