/**
 * Saved progress.
 * Keeps the total money, the bought upgrades, the owned and active skins, the
 * achievements and the lifetime stats in localStorage.
 *
 * The round money, the best score and the pass not living here stay in the
 * game manager; this file is the part that survives round restarts, page
 * refreshes and closing the browser.
 */

import { PROGRESS_CONFIG } from "./progressConfig.js";
import { MAPS_CONFIG } from "./mapsConfig.js";

/**
 * Create the progress store and load the saved data.
 * @param {{getItem:Function, setItem:Function}} [storage] where to keep it.
 *        Tests can pass a fake one.
 */
export function createProgress(storage = safeStorage()) {
  const progress = {
    /** Money earned in all rounds minus all shop spending, in rupees. */
    totalMoney: 0,

    /** Upgrade levels, 0 to PROGRESS_CONFIG.maxLevel. */
    upgrades: {},

    /** Owned skin ids, in the order they were bought. */
    skins: ["classic"],

    /** Id of the skin the rickshaw uses now. */
    activeSkin: "classic",

    /** Unlocked map ids, in unlock order. Bazaar is free from the start. */
    unlockedMaps: ["bazaar"],

    /** Id of the map the next round uses. */
    activeMap: "bazaar",

    /** Unlocked achievement ids: id -> true. */
    achievements: {},

    /** Lifetime stats, used by the achievements. */
    stats: makeStats(),

    /** Banners waiting to be shown, for mission and achievement pop-ups. */
    pendingBanners: [],

    /** Top speed multiplier from the Engine upgrade. */
    get tuning() {
      return {
        topSpeed: 1 + effectValue("engine", progress.upgrades.engine || 0),
        brake: 1 + effectValue("brakes", progress.upgrades.brakes || 0),
      };
    },

    /** Share of a crash cost that the Body upgrade removes (0 to 0.5). */
    get crashReduction() {
      return effectValue("body", progress.upgrades.body || 0);
    },

    /** Extra seconds per delivery from the Time Bonus upgrade. */
    get deliveryTimeBonus() {
      return effectValue("timeBonus", progress.upgrades.timeBonus || 0);
    },

    /** The drawing values of the active skin. */
    get activeSkinDef() {
      return PROGRESS_CONFIG.skins[progress.activeSkin] || PROGRESS_CONFIG.skins.classic;
    },

    /** Load the saved data, filling anything missing with the defaults. */
    load() {
      let raw = null;
      try {
        raw = JSON.parse(storage.getItem(PROGRESS_CONFIG.saveKey) || "null");
      } catch {
        raw = null;
      }
      if (raw && typeof raw === "object") applyLoaded(progress, raw);
      else resetFields(progress);
      // Self-check: unlock any map whose goal the saved money already reaches.
      progress.checkMapUnlocks(true);
    },

    /** Write the saved fields to storage. */
    save() {
      try {
        storage.setItem(
          PROGRESS_CONFIG.saveKey,
          JSON.stringify({
            totalMoney: progress.totalMoney,
            upgrades: progress.upgrades,
            skins: progress.skins,
            activeSkin: progress.activeSkin,
            unlockedMaps: progress.unlockedMaps,
            activeMap: progress.activeMap,
            achievements: progress.achievements,
            stats: progress.stats,
          })
        );
      } catch {
        // A blocked store must not stop the game.
      }
    },

    // --- Money -------------------------------------------------------------

    /** Add earned money (a fare or a mission bonus) to the total. */
    addMoney(amount) {
      if (!(amount > 0)) return;
      progress.totalMoney = Math.round(progress.totalMoney + amount);
      // New total money may unlock a map; the unlock is saved for good.
      progress.checkMapUnlocks();
      progress.save();
    },

    // --- Maps --------------------------------------------------------------

    /** True when the map is unlocked in this save. */
    isMapUnlocked(id) {
      return progress.unlockedMaps.includes(id);
    },

    /**
     * Unlock every map whose total money goal is reached. The unlock stays in
     * the save even if the money is spent later. Queues a banner unless silent.
     */
    checkMapUnlocks(silent = false) {
      let changed = false;
      for (const id of MAPS_CONFIG.order) {
        const def = MAPS_CONFIG.maps[id];
        if (!def || progress.unlockedMaps.includes(id)) continue;
        if (progress.totalMoney < def.unlockTotal) continue;
        progress.unlockedMaps.push(id);
        changed = true;
        if (!silent) {
          progress.queueBanner({
            title: "New map unlocked!",
            subtitle: `${def.label} - pick it after Play`,
            color: "#9cc9ff",
            seconds: PROGRESS_CONFIG.bannerSeconds,
          });
        }
      }
      if (changed) progress.save();
      return changed;
    },

    /** Make an unlocked map the active one for the next round. */
    selectMap(id) {
      if (!MAPS_CONFIG.maps[id] || !progress.isMapUnlocked(id)) return false;
      if (progress.activeMap !== id) {
        progress.activeMap = id;
        progress.save();
      }
      return true;
    },

    // --- Upgrades ----------------------------------------------------------

    /** Current level of an upgrade, 0 to 5. */
    upgradeLevel(id) {
      return progress.upgrades[id] || 0;
    },

    /** Price of the next level, or null at the top level. */
    upgradePrice(id) {
      const def = PROGRESS_CONFIG.upgrades[id];
      if (!def) return null;
      const price = def.prices[progress.upgradeLevel(id)];
      return price === undefined ? null : price;
    },

    /** True when the upgrade is at the top level. */
    isMaxUpgrade(id) {
      return progress.upgradeLevel(id) >= PROGRESS_CONFIG.maxLevel;
    },

    /** Buy the next level of an upgrade. Returns true when it was bought. */
    buyUpgrade(id) {
      const price = progress.upgradePrice(id);
      if (price === null || progress.totalMoney < price) return false;
      progress.totalMoney -= price;
      progress.upgrades[id] = progress.upgradeLevel(id) + 1;
      progress.save();
      progress.checkAchievements();
      return true;
    },

    // --- Skins -------------------------------------------------------------

    /** Price of a skin (0 when it is already owned or free). */
    skinPrice(id) {
      const def = PROGRESS_CONFIG.skins[id];
      return def ? def.price : null;
    },

    /** True when the player owns the skin. */
    skinOwned(id) {
      return progress.skins.includes(id);
    },

    /** Buy a skin and make it the active one. Returns true when it was bought. */
    buySkin(id) {
      const price = progress.skinPrice(id);
      if (price === null || progress.skinOwned(id) || progress.totalMoney < price) return false;
      progress.totalMoney -= price;
      progress.skins.push(id);
      progress.activeSkin = id;
      progress.save();
      progress.checkAchievements();
      return true;
    },

    /** Use an owned skin. Returns true when it was selected. */
    selectSkin(id) {
      if (!progress.skinOwned(id) || progress.activeSkin === id) return false;
      progress.activeSkin = id;
      progress.save();
      return true;
    },

    // --- Round records -----------------------------------------------------

    /** One finished trip: money to the total, delivery stats, achievements. */
    recordDelivery({ amount = 0, typeId = "normal" } = {}) {
      progress.addMoney(amount);
      progress.stats.deliveries += 1;
      progress.stats.deliveriesByType[typeId] = (progress.stats.deliveriesByType[typeId] || 0) + 1;
      progress.save();
      progress.checkAchievements();
    },

    /** The round ended or was quit. Only "over" rounds count as finished. */
    recordRoundEnd({ weatherId = "clear", crashes = 0, endReason = "time" } = {}) {
      progress.stats.roundsFinished += 1;
      if (endReason === "time") {
        const weather = PROGRESS_CONFIG.weatherIds.includes(weatherId) ? weatherId : "clear";
        progress.stats.finishedWeather[weather] += 1;
        if (crashes === 0) {
          progress.stats.crashFreeRounds += 1;
          progress.stats.crashFreeWeather[weather] = true;
        }
      }
      progress.save();
      progress.checkAchievements();
    },

    /** One completed mission. */
    recordMission() {
      progress.stats.missionsCompleted += 1;
      progress.save();
      progress.checkAchievements();
    },

    // --- Achievements ------------------------------------------------------

    /** Unlock every achievement whose rule now holds. Queues a banner for each. */
    checkAchievements() {
      let changed = false;
      for (const id of PROGRESS_CONFIG.achievementOrder) {
        if (progress.achievements[id]) continue;
        const def = PROGRESS_CONFIG.achievements[id];
        if (!def || !def.check(progress)) continue;
        progress.achievements[id] = true;
        changed = true;
        progress.queueBanner({
          title: "Achievement unlocked!",
          subtitle: def.name,
          color: "#7ff2c0",
          seconds: PROGRESS_CONFIG.bannerSeconds,
        });
      }
      if (changed) progress.save();
    },

    /** Count of unlocked achievements. */
    get achievementCount() {
      return Object.keys(progress.achievements).length;
    },

    // --- Pop-up banners ----------------------------------------------------

    /** Queue a banner for the HUD. */
    queueBanner(banner) {
      progress.pendingBanners.push(banner);
    },

    /** Take all queued banners. */
    takeBanners() {
      return progress.pendingBanners.splice(0, progress.pendingBanners.length);
    },

    // --- Reset -------------------------------------------------------------

    /** Delete all saved progress and go back to the starting state. */
    reset() {
      resetFields(progress);
      progress.save();
    },
  };

  progress.load();
  return progress;
}

/** Starting value for a fresh save. */
function makeStats() {
  return {
    roundsStarted: 0,
    roundsFinished: 0,
    deliveries: 0,
    deliveriesByType: { normal: 0, hurry: 0, fragile: 0, tourist: 0 },
    missionsCompleted: 0,
    bestCombo: 1,
    bestRound: 0,
    crashFreeRounds: 0,
    crashFreeWeather: { clear: false, rain: false, night: false },
    finishedWeather: { clear: 0, rain: 0, night: 0 },
  };
}

/** Put the starting values back into the progress object. */
function resetFields(progress) {
  progress.totalMoney = 0;
  progress.upgrades = {};
  for (const id of PROGRESS_CONFIG.upgradeOrder) progress.upgrades[id] = 0;
  progress.skins = ["classic"];
  progress.activeSkin = "classic";
  progress.unlockedMaps = ["bazaar"];
  progress.activeMap = "bazaar";
  progress.achievements = {};
  progress.stats = makeStats();
}

/** Effect value of an upgrade at a level, from the config. */
function effectValue(id, level) {
  const def = PROGRESS_CONFIG.upgrades[id];
  if (!def) return 0;
  const clamped = Math.max(0, Math.min(def.effects.length - 1, Math.round(level)));
  return def.effects[clamped];
}

/** Apply loaded data to the progress object, ignoring bad values. */
function applyLoaded(progress, raw) {
  resetFields(progress);

  const money = Number(raw.totalMoney);
  progress.totalMoney = Number.isFinite(money) && money > 0 ? Math.round(money) : 0;

  if (raw.upgrades && typeof raw.upgrades === "object") {
    for (const id of PROGRESS_CONFIG.upgradeOrder) {
      const level = Number(raw.upgrades[id]);
      if (Number.isFinite(level)) {
        progress.upgrades[id] = Math.max(0, Math.min(PROGRESS_CONFIG.maxLevel, Math.floor(level)));
      }
    }
  }

  if (Array.isArray(raw.skins)) {
    progress.skins = ["classic"];
    for (const id of raw.skins) {
      if (PROGRESS_CONFIG.skins[id] && !progress.skins.includes(id)) progress.skins.push(id);
    }
  }

  if (PROGRESS_CONFIG.skins[raw.activeSkin] && progress.skins.includes(raw.activeSkin)) {
    progress.activeSkin = raw.activeSkin;
  }

  if (Array.isArray(raw.unlockedMaps)) {
    progress.unlockedMaps = ["bazaar"];
    for (const id of raw.unlockedMaps) {
      if (MAPS_CONFIG.maps[id] && !progress.unlockedMaps.includes(id)) progress.unlockedMaps.push(id);
    }
  }
  if (MAPS_CONFIG.maps[raw.activeMap] && progress.unlockedMaps.includes(raw.activeMap)) {
    progress.activeMap = raw.activeMap;
  }

  if (raw.achievements && typeof raw.achievements === "object") {
    for (const id of PROGRESS_CONFIG.achievementOrder) {
      if (raw.achievements[id] === true) progress.achievements[id] = true;
    }
  }

  if (raw.stats && typeof raw.stats === "object") {
    const s = raw.stats;
    const stats = progress.stats;
    for (const key of ["roundsStarted", "roundsFinished", "deliveries", "missionsCompleted", "crashFreeRounds"]) {
      const value = Number(s[key]);
      if (Number.isFinite(value) && value >= 0) stats[key] = Math.floor(value);
    }
    const bestCombo = Number(s.bestCombo);
    if (Number.isFinite(bestCombo) && bestCombo >= 1) stats.bestCombo = bestCombo;
    const bestRound = Number(s.bestRound);
    if (Number.isFinite(bestRound) && bestRound >= 0) stats.bestRound = Math.round(bestRound);
    if (s.deliveriesByType && typeof s.deliveriesByType === "object") {
      for (const type of Object.keys(stats.deliveriesByType)) {
        const value = Number(s.deliveriesByType[type]);
        if (Number.isFinite(value) && value >= 0) stats.deliveriesByType[type] = Math.floor(value);
      }
    }
    if (s.finishedWeather && typeof s.finishedWeather === "object") {
      for (const weather of Object.keys(stats.finishedWeather)) {
        const value = Number(s.finishedWeather[weather]);
        if (Number.isFinite(value) && value >= 0) stats.finishedWeather[weather] = Math.floor(value);
      }
    }
    if (s.crashFreeWeather && typeof s.crashFreeWeather === "object") {
      for (const weather of Object.keys(stats.crashFreeWeather)) {
        stats.crashFreeWeather[weather] = s.crashFreeWeather[weather] === true;
      }
    }
  }
}

/** localStorage, or a dummy when the browser blocks it. */
function safeStorage() {
  try {
    const store = window.localStorage;
    store.getItem(PROGRESS_CONFIG.saveKey);
    return store;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}
