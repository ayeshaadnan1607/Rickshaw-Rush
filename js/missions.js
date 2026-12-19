/**
 * Missions.
 * Picks 3 active missions at the start of each round and checks them while the
 * round runs. A finished mission pays its bonus at once and shows a banner.
 * The active list is shown on the start screen and on the pause screen.
 */

import { PROGRESS_CONFIG } from "./progressConfig.js";

/**
 * Create the mission tracker.
 * @param {ReturnType<import("./progress.js").createProgress>} progress
 * @param {ReturnType<import("./gameManager.js").createGameManager>} game
 */
export function createMissions(progress, game) {
  const scene = {
    /** Active missions for this round. */
    active: [],
    /** Deliveries counted so far this round, for the bookkeeping. */
    lastDeliveries: 0,
    weatherDeliveries: 0,

    /** New round: pick 3 missions at random and reset the round counters. */
    startRound() {
      scene.lastDeliveries = 0;
      scene.weatherDeliveries = 0;

      const pool = Object.keys(PROGRESS_CONFIG.missions);
      scene.active = [];
      const count = Math.min(PROGRESS_CONFIG.missionsPerRound, pool.length);
      for (let i = 0; i < count; i += 1) {
        const index = Math.floor(Math.random() * pool.length);
        const id = pool.splice(index, 1)[0];
        const def = PROGRESS_CONFIG.missions[id];
        scene.active.push({
          id,
          label: def.label,
          metric: def.metric,
          target: def.target,
          reward: def.reward,
          value: 0,
          done: false,
        });
      }

      progress.stats.roundsStarted += 1;
      progress.save();
      progress.checkAchievements();
    },

    /** One step: read the round values, finish missions that reached the goal. */
    update() {
      if (scene.active.length === 0) return;
      const state = game.state;
      if (state === "menu" || state === "quit") return;

      // Count each delivery of this round while the weather pays a bonus.
      if (game.deliveries > scene.lastDeliveries) {
        const added = game.deliveries - scene.lastDeliveries;
        scene.lastDeliveries = game.deliveries;
        if (game.weather && game.weather.fareMultiplier > 1) scene.weatherDeliveries += added;
      }

      // Lifetime bests for the achievements.
      let changed = false;
      if (game.comboMultiplier > progress.stats.bestCombo) {
        progress.stats.bestCombo = game.comboMultiplier;
        changed = true;
      }
      if (game.money > progress.stats.bestRound) {
        progress.stats.bestRound = game.money;
        changed = true;
      }
      if (changed) progress.save();

      // A mission may finish only while the round runs or at its end.
      const playing = state === "playing" || state === "ready";
      const roundOver = state === "over";
      if (!playing && !roundOver) return;

      for (const mission of scene.active) {
        if (mission.done) continue;
        let value = 0;
        if (mission.metric === "deliveries") value = game.deliveries;
        else if (mission.metric === "weatherDeliveries") value = scene.weatherDeliveries;
        else if (mission.metric === "combo") value = game.comboMultiplier;
        else if (mission.metric === "roundMoney") value = Math.max(0, game.money);
        else if (mission.metric === "crashFreeRound") {
          value = roundOver && game.endReason === "time" && game.crashes === 0 ? 1 : 0;
        }
        mission.value = value;
        if (value >= mission.target) completeMission(mission);
      }

      progress.checkAchievements();
    },
  };

  /** Pay a mission bonus, count it and show the banner. */
  function completeMission(mission) {
    mission.done = true;
    mission.value = mission.target;
    // The bonus goes to the round money and to the saved total money.
    game.addFare(mission.reward);
    progress.addMoney(mission.reward);
    game.queueBanner({
      title: "Mission complete!",
      subtitle: `${mission.label}  +Rs. ${mission.reward}`,
      color: "#ffd84d",
      seconds: PROGRESS_CONFIG.bannerSeconds,
    });
    // Counts the mission and may unlock an achievement banner as well.
    progress.recordMission();
  }

  return scene;
}
