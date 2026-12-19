/**
 * Passenger and combo config.
 * All fares, time limits and combo values live here.
 */
export const PASSENGER_CONFIG = {
  boardSpeed: 110,         // px/s. The passenger only boards below this speed
  minSpawnDistance: 700,   // a new passenger never spawns closer than this
  minTripDistance: 1400,   // the drop-off is at least this far from the pickup
  farePerPixel: 1 / 8,     // base fare = trip distance / 8, in rupees
  tipMaxRatio: 0.5,        // best possible tip = 50% of the base fare
  referenceSpeed: 260,     // px/s. Faster than this average = better tip
  popupLife: 1.6,          // seconds a floating text lives
  effectLife: 0.6,         // seconds a pop ring lives

  // Chance for each passenger type when a passenger spawns. The sum must be 1.
  typeChance: {
    normal: 0.4,
    hurry: 0.2,
    fragile: 0.2,
    tourist: 0.2,
  },

  // Passenger types. `badge` is the letter on the passenger, `color` is the
  // body colour. `fareMultiplier` scales the fare and the tip.
  // `routeMultiplier` scales the shortest drop-off distance.
  // `crashCostMultiplier` scales the money lost in a crash during the trip.
  // `timeLimitFactor` 0 = no time limit. Above 0, the limit is this share of
  // the reference trip time, but never less than `minTimeLimit` seconds.
  types: {
    normal: {
      label: "Normal",
      color: "#e77aa8",
      badge: "N",
      fareMultiplier: 1,
      routeMultiplier: 1,
      crashCostMultiplier: 1,
      timeLimitFactor: 0,
    },
    hurry: {
      label: "Hurry",
      color: "#ff9f43",
      badge: "H",
      fareMultiplier: 1.5,
      routeMultiplier: 1,
      crashCostMultiplier: 1,
      timeLimitFactor: 0.7,
      minTimeLimit: 8,
    },
    fragile: {
      label: "Fragile",
      color: "#b08cff",
      badge: "F",
      fareMultiplier: 1,
      routeMultiplier: 1,
      crashCostMultiplier: 2,
      timeLimitFactor: 0,
    },
    tourist: {
      label: "Tourist",
      color: "#45d6c8",
      badge: "T",
      fareMultiplier: 2,
      routeMultiplier: 1.6,
      crashCostMultiplier: 1,
      timeLimitFactor: 0,
    },
  },

  // Combo: one step per delivery without a crash. A crash goes back to step 0.
  combo: {
    steps: [1, 1.5, 2, 2.5, 3],
    pulseSeconds: 0.5, // length of the HUD pop when the combo rises
  },
};
