/**
 * Maps config.
 * Every map is defined here: its unlock total, road shape, colours, traffic
 * settings and difficulty, potholes and pedestrian count. Nothing else in the
 * code holds map numbers.
 */
export const MAPS_CONFIG = {
  /** Display and unlock order. */
  order: ["bazaar", "highway", "oldTown"],

  maps: {
    bazaar: {
      label: "Bazaar",
      desc: "Narrow roads, many pedestrians",
      unlockTotal: 0, // free from the start
      world: { width: 2000, height: 8000 },
      roadWidth: 640, // narrow road
      sway: 0,        // straight road
      swayLength: 1000,
      footpathBand: 96,
      decor: "stalls",
      colors: {
        grass: "#2a2119",
        sidewalk: "#8f7f6a",
        sidewalkLine: "#7a6b58",
        footpath: "#c2a06a",
        footpathLine: "#a68854",
        curb: "#6f6558",
        curbLine: "#f0e3c2",
        road: "#3b3632",
        roadEdge: "#e6d6a8",
        lane: "#f2de9c",
        shoulder: "#2f2b27",
      },
      // Traffic values override the shared defaults in TRAFFIC.
      traffic: {
        maxVehicles: 4,
        spawnInterval: 1.9,
        minSpawnInterval: 1.0,
        rampSeconds: 90,
        speedStart: 0.7,
        speedMax: 1.1,
      },
      potholes: 0,
      pedestrians: { count: 18, speedMin: 28, speedMax: 52 },
    },

    highway: {
      label: "Highway",
      desc: "Wide road, fast traffic",
      unlockTotal: 2000,
      world: { width: 2000, height: 8000 },
      roadWidth: 1600, // wide road
      sway: 0,
      swayLength: 1000,
      footpathBand: 96,
      decor: "barriers",
      colors: {
        grass: "#1f2a26",
        sidewalk: "#8791a0",
        sidewalkLine: "#727c8a",
        footpath: "#b7a887",
        footpathLine: "#9c8e70",
        curb: "#69707c",
        curbLine: "#e6e8ee",
        road: "#41454f",
        roadEdge: "#d8dbe2",
        lane: "#eef0f4",
        shoulder: "#363a43",
      },
      traffic: {
        maxVehicles: 6,
        spawnInterval: 1.1,
        minSpawnInterval: 0.55,
        rampSeconds: 60,
        speedStart: 1.25,
        speedMax: 2.0,
      },
      potholes: 0,
      pedestrians: { count: 0, speedMin: 0, speedMax: 0 },
    },

    oldTown: {
      label: "Old Town",
      desc: "Twisty roads and potholes",
      unlockTotal: 5000,
      world: { width: 2000, height: 8000 },
      roadWidth: 900,
      sway: 210,       // the road swings left and right: x = center + sway * sin(y / swayLength)
      swayLength: 1300,
      footpathBand: 96,
      decor: "houses",
      colors: {
        grass: "#2b2a22",
        sidewalk: "#a39580",
        sidewalkLine: "#8c7f6c",
        footpath: "#c9ae80",
        footpathLine: "#af9569",
        curb: "#776b5c",
        curbLine: "#efe2c4",
        road: "#49423a",
        roadEdge: "#e2d4b2",
        lane: "#ecdfb4",
        shoulder: "#3b362f",
      },
      traffic: {
        maxVehicles: 4,
        spawnInterval: 1.7,
        minSpawnInterval: 0.95,
        rampSeconds: 80,
        speedStart: 0.85,
        speedMax: 1.35,
      },
      potholes: 9,
      pedestrians: { count: 3, speedMin: 28, speedMax: 48 },
    },
  },
};
