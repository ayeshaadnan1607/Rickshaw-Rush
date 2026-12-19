/**
 * Shop, skins, missions and achievements config.
 * All prices, effects, labels and unlock rules live here.
 */
export const PROGRESS_CONFIG = {
  saveKey: "rickshawRush.progress",
  maxLevel: 5,
  weatherIds: ["clear", "rain", "night"],

  // Upgrades. `prices[level]` is the price to go from `level` to `level + 1`
  // (level 0 = not bought yet). `effects[level]` is the value at that level.
  // There are 5 levels, so effects has 6 values and prices has 5.
  // `effectText(value)` turns a value into the text shown in the shop.
  upgrades: {
    engine: {
      label: "Engine",
      effectText: (value) => `Top speed +${Math.round(value * 100)}%`,
      effects: [0, 0.05, 0.1, 0.15, 0.2, 0.25],
      prices: [250, 500, 900, 1400, 2000],
    },
    brakes: {
      label: "Brakes",
      effectText: (value) => (value === 0 ? "Normal brakes" : `Stops ${Math.round((1 - 1 / (1 + value)) * 100)}% shorter`),
      effects: [0, 0.15, 0.3, 0.45, 0.6, 0.75],
      prices: [200, 450, 800, 1300, 1900],
    },
    body: {
      label: "Body",
      effectText: (value) => (value === 0 ? "Normal crash cost" : `Crash cost -${Math.round(value * 100)}%`),
      effects: [0, 0.1, 0.2, 0.3, 0.4, 0.5],
      prices: [300, 600, 1000, 1600, 2300],
    },
    timeBonus: {
      label: "Time Bonus",
      effectText: (value) => (value === 0 ? "No extra time" : `+${value}s per delivery`),
      effects: [0, 1, 2, 3, 4, 5],
      prices: [300, 550, 900, 1400, 1900],
    },
  },
  upgradeOrder: ["engine", "brakes", "body", "timeBonus"],

  // Skins. `price` 0 = free and owned from the start. The colour values are
  // used by the rickshaw drawing. `pattern` "truckArt" adds the painted dots,
  // bumper and tassels of a truck-art rickshaw.
  skins: {
    classic: {
      label: "Classic",
      price: 0,
      body: "#f2b134",
      bodyStroke: "#c9871d",
      canopy: "#2f6f6a",
      canopyStroke: "#1f4f4b",
      glass: "#9fd6e0",
      stripe: "rgba(255, 255, 255, 0.35)",
      accent: "#ffe08a",
      pattern: "plain",
    },
    truckArt: {
      label: "Truck Art",
      price: 700,
      body: "#e0453a",
      bodyStroke: "#8c1f18",
      canopy: "#1f8a8a",
      canopyStroke: "#0e5a5a",
      glass: "#bfe9f2",
      stripe: "#ffd84d",
      accent: "#ffd84d",
      pattern: "truckArt",
    },
    royal: {
      label: "Royal",
      price: 900,
      body: "#5b4bb5",
      bodyStroke: "#32266f",
      canopy: "#f2c14e",
      canopyStroke: "#b08a1e",
      glass: "#c8d8ff",
      stripe: "rgba(255, 255, 255, 0.45)",
      accent: "#ffd84d",
      pattern: "plain",
    },
    mint: {
      label: "Mint",
      price: 600,
      body: "#4fd6a8",
      bodyStroke: "#237a5c",
      canopy: "#1e4f5a",
      canopyStroke: "#0f2e36",
      glass: "#d8fbff",
      stripe: "rgba(255, 255, 255, 0.5)",
      accent: "#ffffff",
      pattern: "plain",
    },
  },
  skinOrder: ["classic", "truckArt", "royal", "mint"],

  // Missions. `missionsPerRound` of them are picked at random at the start of
  // each round. `metric` is the value the tracker reads, `target` the goal,
  // `reward` the bonus rupees.
  missions: {
    deliver3: { label: "Deliver 3 passengers", metric: "deliveries", target: 3, reward: 150 },
    deliver5: { label: "Deliver 5 passengers", metric: "deliveries", target: 5, reward: 300 },
    crashFree: { label: "Complete a round without a crash", metric: "crashFreeRound", target: 1, reward: 300 },
    combo3: { label: "Reach a x3 combo", metric: "combo", target: 3, reward: 300 },
    earn1000: { label: "Earn Rs. 1,000 in one round", metric: "roundMoney", target: 1000, reward: 350 },
    earn1500: { label: "Earn Rs. 1,500 in one round", metric: "roundMoney", target: 1500, reward: 500 },
    bonusTrips: { label: "Deliver 2 passengers in Rain or Night", metric: "weatherDeliveries", target: 2, reward: 250 },
  },
  missionsPerRound: 3,
  bannerSeconds: 3.2,

  // Achievements. `check(p)` reads the saved progress `p` and returns true
  // when the achievement is earned.
  achievements: {
    firstFare: {
      name: "First Fare",
      desc: "Deliver your first passenger.",
      check: (p) => p.stats.deliveries >= 1,
    },
    regular: {
      name: "Regular Driver",
      desc: "Deliver 10 passengers in total.",
      check: (p) => p.stats.deliveries >= 10,
    },
    veteran: {
      name: "Rickshaw Veteran",
      desc: "Deliver 50 passengers in total.",
      check: (p) => p.stats.deliveries >= 50,
    },
    comboMaster: {
      name: "Combo Master",
      desc: "Reach a x3 combo in a round.",
      check: (p) => p.stats.bestCombo >= 3,
    },
    bigEarner: {
      name: "Big Earner",
      desc: "Earn Rs. 1,000 in one round.",
      check: (p) => p.stats.bestRound >= 1000,
    },
    careful: {
      name: "Careful Driver",
      desc: "Finish a round without a crash.",
      check: (p) => p.stats.crashFreeRounds >= 1,
    },
    weatherProof: {
      name: "All Weathers",
      desc: "Finish a crash-free round in Clear, Rain and Night.",
      check: (p) =>
        p.stats.crashFreeWeather.clear && p.stats.crashFreeWeather.rain && p.stats.crashFreeWeather.night,
    },
    nightOwl: {
      name: "Night Owl",
      desc: "Finish a round at night.",
      check: (p) => p.stats.finishedWeather.night >= 1,
    },
    rainRider: {
      name: "Rain Rider",
      desc: "Finish a round in the rain.",
      check: (p) => p.stats.finishedWeather.rain >= 1,
    },
    tunedUp: {
      name: "Tuned Up",
      desc: "Buy your first upgrade.",
      check: (p) => PROGRESS_CONFIG.upgradeOrder.some((id) => p.upgrades[id] > 0),
    },
    fullThrottle: {
      name: "Full Throttle",
      desc: "Take the Engine to level 5.",
      check: (p) => p.upgrades.engine >= PROGRESS_CONFIG.maxLevel,
    },
    skinCollector: {
      name: "Style Icon",
      desc: "Own all 4 rickshaw skins.",
      check: (p) => PROGRESS_CONFIG.skinOrder.every((id) => p.skins.includes(id)),
    },
    missionRunner: {
      name: "Mission Runner",
      desc: "Complete 5 missions.",
      check: (p) => p.stats.missionsCompleted >= 5,
    },
    missionPro: {
      name: "Mission Pro",
      desc: "Complete 20 missions.",
      check: (p) => p.stats.missionsCompleted >= 20,
    },
    touristGuide: {
      name: "Tourist Guide",
      desc: "Deliver a Tourist passenger.",
      check: (p) => p.stats.deliveriesByType.tourist >= 1,
    },
    seasoned: {
      name: "Seasoned Driver",
      desc: "Play 10 rounds.",
      check: (p) => p.stats.roundsStarted >= 10,
    },
  },
  achievementOrder: [
    "firstFare",
    "regular",
    "veteran",
    "comboMaster",
    "bigEarner",
    "careful",
    "weatherProof",
    "nightOwl",
    "rainRider",
    "tunedUp",
    "fullThrottle",
    "skinCollector",
    "missionRunner",
    "missionPro",
    "touristGuide",
    "seasoned",
  ],
};
