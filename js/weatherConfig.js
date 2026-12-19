/**
 * Weather and time-of-day config.
 * All weather values live here: the chance of each condition, the fare bonus,
 * how dark the scene gets, how slippery the road is and the rain settings.
 */
export const WEATHER_CONFIG = {
  // Chance for each condition when a round starts. The sum must be 1.
  typeChance: {
    clear: 0.34,
    rain: 0.33,
    night: 0.33,
  },

  conditions: {
    clear: {
      label: "Clear",
      fareMultiplier: 1,
      darkness: 0,    // 0 = full day, 1 = black night
      rain: false,
      headlights: false,
      // Road feel: 1 = normal. `slide` scales how much grip is lost in a
      // slide (above 1 = more sliding). `brake` scales the braking force
      // (below 1 = longer braking distance).
      slippery: { slide: 1, brake: 1 },
    },
    rain: {
      label: "Rain",
      fareMultiplier: 1.25,
      darkness: 0.18, // slight darkening
      rain: true,
      headlights: false,
      slippery: { slide: 2.2, brake: 0.55 },
    },
    night: {
      label: "Night",
      fareMultiplier: 1.25,
      darkness: 0.72,
      rain: false,
      headlights: true,
      slippery: { slide: 1, brake: 1 },
    },
  },

  rain: {
    maxDrops: 160,             // hard cap on rain streaks, so the frame rate stays up
    dropsPerPixel: 1 / 6500,   // drops scale with the screen area (then capped)
    minDrops: 60,              // never fewer than this on a small screen
    speedMin: 780,             // px/s
    speedMax: 1250,            // px/s
    lengthMin: 16,             // streak length in px
    lengthMax: 34,             // streak length in px
    slant: 0.18,               // sideways drift: 0 = straight down
    color: "rgba(190, 215, 255, 0.55)",
    tint: "rgba(24, 38, 66, 0.22)", // slight dark tint over the scene
  },

  night: {
    color: [4, 8, 22],         // rgb of the night shade
    bodyRadius: 70,            // lit circle around the rickshaw, world px
    headlightLength: 560,      // world px in front of the rickshaw
    headlightHalfAngle: 0.42,  // radians to each side
    beamStart: "rgba(255, 240, 170, 0.28)",
    beamMid: "rgba(255, 240, 170, 0.11)",
    trafficLightSize: 46,      // px size of the glow around each vehicle lamp
  },
};
