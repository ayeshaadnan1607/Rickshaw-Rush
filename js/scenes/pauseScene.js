/**
 * Pause scene.
 * A small overlay with the active missions, the sound controls (music and
 * effects volume sliders and a mute button), and Resume and Quit.
 */
import { dimScreen, drawText, drawPanel, drawButton, buttonRect, hitButton } from "../ui.js";
import { AUDIO } from "../audio.js";

const BUTTON_W = 260;
const GAP = 14;
const SLIDER_W = 260;
const SLIDER_H = 10;
const CARD_W = 380;
const CARD_H = 468;

/**
 * @param {ReturnType<import("../gameManager.js").createGameManager>} game
 * @param {ReturnType<import("../audio.js").createAudio>} audio
 * @param {ReturnType<import("../missions.js").createMissions>} [missions]
 */
export function createPauseScene(game, audio, missions = null) {
  const scene = {
    get visible() {
      return game.state === "paused";
    },

    /** The card, the buttons and the slider tracks for this view size. */
    layout(viewWidth, viewHeight) {
      const x = viewWidth / 2;
      const card = {
        x: x - CARD_W / 2,
        y: viewHeight / 2 - CARD_H / 2,
        w: CARD_W,
        h: CARD_H,
      };
      const sliderX = x - SLIDER_W / 2;
      return {
        card,
        music: { x: sliderX, y: card.y + 232, w: SLIDER_W, h: SLIDER_H },
        effects: { x: sliderX, y: card.y + 280, w: SLIDER_W, h: SLIDER_H },
        mute: buttonRect(x, card.y + 302, BUTTON_W, 38),
        resume: buttonRect(x, card.y + 348, BUTTON_W, 44),
        quit: buttonRect(x, card.y + 400, BUTTON_W, 44),
      };
    },

    /** "resume", "quit" or null for a click at (x, y). */
    hit(x, y, viewWidth, viewHeight) {
      const buttons = scene.layout(viewWidth, viewHeight);
      if (hitButton(buttons.resume, x, y)) return "resume";
      if (hitButton(buttons.quit, x, y)) return "quit";
      if (hitButton(buttons.mute, x, y)) return "mute";
      return null;
    },

    /** "music", "effects" or null when the point is on a slider track. */
    sliderAt(x, y, viewWidth, viewHeight) {
      const buttons = scene.layout(viewWidth, viewHeight);
      // A taller hit box than the track, so the slider is easy to grab.
      for (const name of ["music", "effects"]) {
        const track = buttons[name];
        if (
          x >= track.x - 10 &&
          x <= track.x + track.w + 10 &&
          y >= track.y - 16 &&
          y <= track.y + track.h + 16
        ) {
          return name;
        }
      }
      return null;
    },

    /** Set a slider from a mouse x position. Returns the new 0..1 value. */
    setSlider(name, x, viewWidth, viewHeight) {
      const buttons = scene.layout(viewWidth, viewHeight);
      const track = buttons[name];
      const value = Math.max(0, Math.min(1, (x - track.x) / track.w));
      if (name === "music") audio.setMusicVolume(value);
      else audio.setEffectsVolume(value);
      return value;
    },

    draw(ctx, viewWidth, viewHeight) {
      dimScreen(ctx, viewWidth, viewHeight, 0.6);
      const buttons = scene.layout(viewWidth, viewHeight);
      const { card } = buttons;
      const cx = viewWidth / 2;
      drawPanel(ctx, card.x, card.y, card.w, card.h);

      drawText(ctx, "Paused", cx, card.y + 44, { size: 32, weight: "800", color: "#ffffff" });
      drawText(ctx, `Money Rs. ${game.money}`, cx, card.y + 78, {
        size: 16,
        weight: "600",
        color: "#ffe08a",
      });
      drawText(ctx, `${game.deliveries} deliveries · ${Math.ceil(game.timeLeft)}s left`, cx, card.y + 100, {
        size: 13,
        weight: "500",
        color: "#aab6c8",
      });

      // Active missions for this round.
      const list = missions ? missions.active : [];
      if (list.length > 0) {
        drawText(ctx, "Missions this round", cx, card.y + 126, {
          size: 12,
          weight: "700",
          color: "#9fb0c8",
        });
        list.forEach((mission, i) => {
          const text = mission.done
            ? `Done · ${mission.label} +Rs. ${mission.reward}`
            : `• ${mission.label}  +Rs. ${mission.reward}`;
          drawText(ctx, text, cx, card.y + 146 + i * 19, {
            size: 12,
            weight: mission.done ? "700" : "500",
            color: mission.done ? "#7ff2c0" : "#c9d3e3",
          });
        });
      }

      drawText(ctx, "Music", cx, card.y + 214, {
        size: 12,
        weight: "600",
        color: "#9fb0c8",
      });
      drawSlider(ctx, buttons.music, AUDIO.music);
      drawText(ctx, "Effects", cx, card.y + 262, {
        size: 12,
        weight: "600",
        color: "#9fb0c8",
      });
      drawSlider(ctx, buttons.effects, AUDIO.effects);

      drawButton(ctx, buttons.mute, AUDIO.muted ? "Sound: off (click to unmute)" : "Mute sound");
      drawButton(ctx, buttons.resume, "Resume", { primary: true });
      drawButton(ctx, buttons.quit, "Quit");
    },
  };

  return scene;
}

/** Slider track, filled part and round knob. */
function drawSlider(ctx, track, value) {
  const y = track.y + track.h / 2;
  ctx.save();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = track.h;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(track.x, y);
  ctx.lineTo(track.x + track.w, y);
  ctx.stroke();

  ctx.strokeStyle = "#f2b134";
  ctx.beginPath();
  ctx.moveTo(track.x, y);
  ctx.lineTo(track.x + track.w * value, y);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(track.x + track.w * value, y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
