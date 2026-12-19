/**
 * Sound.
 * Music and the engine loop use audio elements, so they loop and change pitch
 * with no extra work. The short effects use a small pool of elements each, so
 * two crashes close together do not cut each other off.
 *
 * Browsers block sound until the player touches the page, so call unlock()
 * from a click or a key press.
 *
 * Volume settings and the mute switch are kept in localStorage.
 */

/** Volume settings, 0 to 1. The pause screen changes these. */
export const AUDIO = {
  music: 0.35,
  effects: 0.8,
  muted: false,
  // Music is background sound, so its own level is much lower than the slider.
  musicScale: 0.22,
  engineScale: 0.2,
};

const STORE_KEY = "rickshawRush.audio";

/** Files, plus the level each effect plays at. All are CC0 (see README). */
const EFFECTS = {
  horn: { src: "assets/audio/horn.ogg", level: 0.9 },
  crash: { src: "assets/audio/crash.ogg", level: 1.0 },
  pothole: { src: "assets/audio/pothole.ogg", level: 0.7 },
  pickup: { src: "assets/audio/pickup.ogg", level: 0.8 },
  cash: { src: "assets/audio/cash.wav", level: 0.8 },
  tick: { src: "assets/audio/tick.ogg", level: 0.5 },
};

/** Voices per effect, so a busy moment does not cut a sound short. */
const VOICES = 3;

export function createAudio() {
  loadSettings();

  const pools = new Map();
  for (const [name, spec] of Object.entries(EFFECTS)) {
    const voices = [];
    for (let i = 0; i < VOICES; i += 1) {
      const el = new Audio(spec.src);
      el.preload = "auto";
      el.volume = 0;
      voices.push({ el, index: i });
    }
    pools.set(name, { spec, voices, next: 0 });
  }

  const music = new Audio("assets/audio/music.mp3");
  music.loop = true;
  music.preload = "auto";
  music.volume = 0;

  const engine = new Audio("assets/audio/engine.ogg");
  engine.loop = true;
  engine.preload = "auto";
  engine.volume = 0;

  let unlocked = false;
  let engineOn = false;

  const audio = {
    /** True after the first click or key press. */
    get ready() {
      return unlocked;
    },

    /** Current sound state, for the pause screen and for tests. */
    get state() {
      return {
        ready: unlocked,
        muted: AUDIO.muted,
        music: AUDIO.music,
        effects: AUDIO.effects,
        musicVolume: +music.volume.toFixed(2),
        musicPaused: music.paused,
        engineRate: +engine.playbackRate.toFixed(2),
        engineVolume: +engine.volume.toFixed(2),
        enginePaused: engine.paused,
      };
    },

    /**
     * Start sound after a user gesture. Safe to call often: only the first
     * call does anything.
     */
    unlock() {
      if (unlocked) return;
      unlocked = true;
      applyMusicVolume();
      applyEffectVolumes();
      if (!AUDIO.muted) startMusic();
    },

    /** Play one short effect. */
    play(name, rate = 1) {
      if (!unlocked || AUDIO.muted) return;
      const pool = pools.get(name);
      if (!pool) return;

      // Take the next voice, so a new sound does not cut the last one.
      const voice = pool.voices[pool.next];
      pool.next = (pool.next + 1) % pool.voices.length;

      const el = voice.el;
      try {
        el.pause();
        el.currentTime = 0;
        el.playbackRate = rate;
        el.volume = clamp01(AUDIO.effects * pool.spec.level);
        const promise = el.play();
        if (promise) promise.catch(() => {});
      } catch {
        // A missing file must not stop the game.
      }
    },

    /**
     * Run the engine loop. The pitch rises with the speed.
     * Pass `false` when the round is not running: the loop goes quiet.
     */
    engine(speed, active) {
      if (!unlocked) return;

      const running = active && speed > 1 && !AUDIO.muted;
      if (!running) {
        if (engineOn) {
          engineOn = false;
          engine.pause();
        }
        engine.volume = 0;
        return;
      }

      if (!engineOn) {
        engineOn = true;
        const promise = engine.play();
        if (promise) promise.catch(() => {});
      }

      engine.playbackRate = 0.72 + clamp01(speed / 430) * 0.95;
      engine.volume = clamp01(AUDIO.engineScale * AUDIO.effects * (0.55 + 0.45 * clamp01(speed / 430)));
    },

    /** Music volume slider, 0 to 1. */
    setMusicVolume(value) {
      AUDIO.music = clamp01(value);
      applyMusicVolume();
      saveSettings();
    },

    /** Effects volume slider, 0 to 1. */
    setEffectsVolume(value) {
      AUDIO.effects = clamp01(value);
      applyEffectVolumes();
      applyMusicVolume();
      saveSettings();
    },

    /** Mute or unmute everything. The slider values do not change. */
    setMuted(muted) {
      AUDIO.muted = Boolean(muted);
      applyMusicVolume();
      applyEffectVolumes();
      if (AUDIO.muted) {
        engine.pause();
        engineOn = false;
        engine.volume = 0;
      }
      saveSettings();
    },

    /** Stop the engine sound at once (menu, pause or game over). */
    stopEngine() {
      engineOn = false;
      engine.pause();
      engine.volume = 0;
    },
  };

  function startMusic() {
    const promise = music.play();
    if (promise) promise.catch(() => {});
  }

  function applyMusicVolume() {
    const level = AUDIO.muted ? 0 : AUDIO.music * AUDIO.musicScale;
    music.volume = clamp01(level);
    // The browser can pause the loop when the page is hidden. Start it again.
    if (!AUDIO.muted && unlocked && music.paused) startMusic();
  }

  function applyEffectVolumes() {
    for (const pool of pools.values()) {
      const level = AUDIO.muted ? 0 : clamp01(AUDIO.effects * pool.spec.level);
      for (const voice of pool.voices) {
        if (voice.el.paused) voice.el.volume = level;
      }
    }
  }

  return audio;
}

/** Read the saved settings, if there are any. */
function loadSettings() {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return;
    const saved = JSON.parse(raw);
    if (Number.isFinite(saved.music)) AUDIO.music = clamp01(saved.music);
    if (Number.isFinite(saved.effects)) AUDIO.effects = clamp01(saved.effects);
    AUDIO.muted = Boolean(saved.muted);
  } catch {
    // A blocked or broken store just means default settings.
  }
}

/** Save the settings. A blocked store must not stop the game. */
function saveSettings() {
  try {
    window.localStorage.setItem(
      STORE_KEY,
      JSON.stringify({ music: AUDIO.music, effects: AUDIO.effects, muted: AUDIO.muted })
    );
  } catch {
    // Saving is a nice-to-have.
  }
}

function clamp01(value) {
  return Math.max(0, Math.min(1, value));
}
