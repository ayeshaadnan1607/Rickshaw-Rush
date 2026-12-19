/**
 * Game manager.
 * Holds the money, the round timer, the crash count, the game state and the
 * best score, so the other scripts do not each need their own copy of it.
 *
 * States:
 *   "menu"    - the main menu is open, no round is running
 *   "ready"   - the 3-2-1 "Get ready!" countdown, rickshaw frozen
 *   "playing" - the round is running
 *   "paused"  - pause overlay is open, clock stopped
 *   "over"    - the round is finished (time out or too many crashes)
 *   "quit"    - the player pressed Quit
 */

/** Tuning values for the round. */
export const ROUND = {
  time: 90,      // seconds in a round
  bonus: 5,      // extra seconds for each delivery
  lowTime: 10,   // below this the timer shows in red
  ready: 3,      // seconds of the "Get ready!" countdown
};

import { PASSENGER_CONFIG } from "./passengerConfig.js";

/** Rules that end a round early. */
export const RULES = {
  maxCrashes: 5, // this many crashes ends the round
};

/** Key used to keep the best score between runs. */
const BEST_SCORE_KEY = "rickshawRush.bestScore";

/**
 * Create the game manager.
 * @param {{getItem:Function, setItem:Function}} [storage] where to keep the
 *        best score. Tests can pass a fake one.
 * @param {object} [progress] the saved progress store (total money, upgrades,
 *        achievements), or null in a bare test.
 */
export function createGameManager(storage = safeStorage(), progress = null) {
  const game = {
    /** Total money earned in this round, in rupees. */
    money: 0,

    /** Number of finished deliveries in this round. */
    deliveries: 0,

    /** Number of crashes in this round. */
    crashes: 0,

    /** Crashes that end the round. */
    maxCrashes: RULES.maxCrashes,

    /** "pickup" = fetch the passenger, "dropoff" = take them to the marker. */
    phase: "pickup",

    /** Short message shown at the top of the screen. */
    notice: "",
    noticeTimer: 0,

    /** "menu" | "ready" | "playing" | "paused" | "over" | "quit" */
    state: "menu",

    /** Why the round ended: "time" | "crashes" | "". */
    endReason: "",

    /** Seconds left in the round. */
    timeLeft: ROUND.time,

    /** Seconds left of the countdown before the round starts. */
    readyTimer: ROUND.ready,

    /** Best score (money) of any round on this machine. */
    bestScore: readBest(storage),

    /** True when the last round beat the saved best score. */
    isNewBest: false,

    /** Index into PASSENGER_CONFIG.combo.steps for the current combo. */
    comboIndex: 0,

    /** Seconds left of the combo pop animation in the HUD. */
    comboPulse: 0,

    /** Passenger on board, for the HUD. Null when nobody is on board. */
    passenger: null,

    /** Current weather: {id, label, fareMultiplier}. Set by the weather scene. */
    weather: { id: "clear", label: "Clear", fareMultiplier: 1 },

    /** Saved progress store (total money, upgrades, achievements), or null. */
    progress,

    /** Current pop-up banner {title, subtitle, color, timer, life}, or null. */
    banner: null,

    /** Banners waiting for their turn. */
    bannerQueue: [],

    /** Fare multiplier for the current weather: 1 for clear, 1.25 for rain or night. */
    get weatherFareMultiplier() {
      return this.weather ? this.weather.fareMultiplier : 1;
    },

    /** Saved total money across rounds, from the progress store. */
    get totalMoney() {
      return this.progress ? this.progress.totalMoney : 0;
    },

    /** Put a mission or achievement pop-up in the banner queue. */
    queueBanner(banner) {
      this.bannerQueue.push(banner);
    },

    /** Current combo multiplier: x1, x1.5, ... up to the top step. */
    get comboMultiplier() {
      const steps = PASSENGER_CONFIG.combo.steps;
      return steps[Math.min(this.comboIndex, steps.length - 1)];
    },

    /** Text for the HUD objective line. */
    get objective() {
      return this.phase === "pickup" ? "Pick up passenger" : "Drop off passenger";
    },

    /** True while the round is running and the rickshaw may move. */
    get running() {
      return this.state === "playing";
    },

    /** Add money and return the new total. */
    addFare(amount) {
      this.money += amount;
      return this.money;
    },

    /** Pay for one finished trip: money, delivery count, bonus seconds and combo. */
    completeDelivery(amount) {
      this.addFare(amount);
      this.deliveries += 1;
      // Time Bonus upgrade: extra seconds added to each delivery.
      const extraSeconds = this.progress ? this.progress.deliveryTimeBonus : 0;
      this.timeLeft += ROUND.bonus + extraSeconds;
      // Save the fare to the total money, the delivery stats and achievements.
      if (this.progress) {
        this.progress.recordDelivery({
          amount,
          typeId: this.passenger ? this.passenger.typeId : "normal",
        });
      }

      // One combo step per delivery. At the top step it stays there.
      const last = PASSENGER_CONFIG.combo.steps.length - 1;
      if (this.comboIndex < last) {
        this.comboIndex += 1;
        this.comboPulse = PASSENGER_CONFIG.combo.pulseSeconds;
      }
      return this.money;
    },

    /** A crash breaks the combo back to x1. */
    breakCombo() {
      this.comboIndex = 0;
      this.comboPulse = 0;
    },

    /** Remember the passenger on board for the HUD, or null. */
    setPassenger(info) {
      this.passenger = info;
    },

    /** Remember the weather of this round for the HUD and the fare bonus. */
    setWeather(info) {
      this.weather = info;
    },

    /** Tell the manager which part of the trip we are on. */
    setPhase(phase) {
      this.phase = phase;
    },

    /** Show a message for a short time. */
    showNotice(text, seconds = 1.8) {
      this.notice = text;
      this.noticeTimer = seconds;
    },

    /** Freeze the clock and the rickshaw. */
    pause() {
      if (this.state === "playing") this.state = "paused";
    },

    /** Continue a paused round. */
    resume() {
      if (this.state === "paused") this.state = "playing";
    },

    /** Esc key: pause a running round, or resume a paused one. */
    togglePause() {
      if (this.state === "playing") this.state = "paused";
      else if (this.state === "paused") this.state = "playing";
      return this.state;
    },

    /** Count one crash. Ends the round when the limit is reached. */
    addCrash() {
      this.crashes += 1;
      if (this.crashes >= RULES.maxCrashes) {
        this.endRound("crashes");
        return true;
      }
      return false;
    },

    /** Stop the round and keep any new best score. */
    endRound(reason = "time") {
      this.timeLeft = 0;
      this.endReason = reason;
      this.state = "over";
      this.isNewBest = this.money > this.bestScore;
      if (this.isNewBest) {
        this.bestScore = this.money;
        writeBest(storage, this.bestScore);
      }
    },

    /** Leave the round from the menu, the pause screen or the game-over screen. */
    quit() {
      if (this.state !== "quit") this.state = "quit";
    },

    /** Go back to the main menu. The best score is already saved. */
    toMenu() {
      this.state = "menu";
      this.notice = "";
      this.noticeTimer = 0;
    },

    /** Reset everything for a new round, starting with the countdown. */
    restart() {
      this.money = 0;
      this.deliveries = 0;
      this.crashes = 0;
      this.comboIndex = 0;
      this.comboPulse = 0;
      this.passenger = null;
      this.weather = { id: "clear", label: "Clear", fareMultiplier: 1 };
      this.banner = null;
      this.bannerQueue.length = 0;
      this.phase = "pickup";
      this.notice = "";
      this.noticeTimer = 0;
      this.endReason = "";
      this.timeLeft = ROUND.time;
      this.readyTimer = ROUND.ready;
      this.isNewBest = false;
      this.state = "ready";
    },

    /** Advance the clock, the countdown, the banners and notices by one step. */
    update(dt) {
      // Pop-up banners: the current one counts down, then the next one starts.
      if (this.banner) {
        this.banner.timer -= dt;
        if (this.banner.timer <= 0) this.banner = null;
      }
      if (!this.banner && this.bannerQueue.length > 0) {
        const next = this.bannerQueue.shift();
        const seconds = next.seconds || 3.2;
        this.banner = {
          title: next.title || "",
          subtitle: next.subtitle || "",
          color: next.color || "#ffe08a",
          timer: seconds,
          life: seconds,
        };
      }

      if (this.comboPulse > 0) this.comboPulse = Math.max(0, this.comboPulse - dt);

      if (this.noticeTimer > 0) {
        this.noticeTimer -= dt;
        if (this.noticeTimer <= 0) {
          this.noticeTimer = 0;
          this.notice = "";
        }
      }

      if (this.state === "ready") {
        this.readyTimer -= dt;
        if (this.readyTimer <= 0) {
          this.readyTimer = 0;
          this.state = "playing";
          this.showNotice("Go!", 0.9);
        }
        return;
      }

      if (this.state !== "playing") return;

      this.timeLeft -= dt;
      if (this.timeLeft <= 0) this.endRound("time");
    },
  };

  return game;
}

/** localStorage, or a dummy when the browser blocks it. */
function safeStorage() {
  try {
    const store = window.localStorage;
    // Some browsers throw only when the store is used.
    store.getItem(BEST_SCORE_KEY);
    return store;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
}

function readBest(storage) {
  try {
    const value = Number(storage.getItem(BEST_SCORE_KEY));
    return Number.isFinite(value) && value > 0 ? Math.round(value) : 0;
  } catch {
    return 0;
  }
}

function writeBest(storage, value) {
  try {
    storage.setItem(BEST_SCORE_KEY, String(value));
  } catch {
    // Saving is a nice-to-have. A blocked store must not stop the game.
  }
}
