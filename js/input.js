/**
 * Keyboard input.
 * It turns the raw keys into simple actions the player script can read:
 * throttle (forward), brake (back), steer (left/right).
 */
export function createInput(target = window) {
  // Keys held down right now.
  const keys = new Set();

  // Keys we care about. Other keys are ignored.
  const tracked = new Set([
    "KeyW", "KeyA", "KeyS", "KeyD",
    "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight",
  ]);

  function onKeyDown(event) {
    if (!tracked.has(event.code)) return;
    keys.add(event.code);
    // Stop the arrow keys from scrolling the page.
    event.preventDefault();
  }

  function onKeyUp(event) {
    if (!tracked.has(event.code)) return;
    keys.delete(event.code);
    event.preventDefault();
  }

  // If the window loses focus, drop all keys so the rickshaw does not run away.
  function onBlur() {
    keys.clear();
  }

  target.addEventListener("keydown", onKeyDown);
  target.addEventListener("keyup", onKeyUp);
  target.addEventListener("blur", onBlur);

  return {
    /** -1 = brake/reverse, 0 = coast, 1 = accelerate */
    get throttle() {
      const forward = keys.has("KeyW") || keys.has("ArrowUp");
      const back = keys.has("KeyS") || keys.has("ArrowDown");
      return (forward ? 1 : 0) - (back ? 1 : 0);
    },

    /** -1 = left, 0 = straight, 1 = right */
    get steer() {
      const left = keys.has("KeyA") || keys.has("ArrowLeft");
      const right = keys.has("KeyD") || keys.has("ArrowRight");
      return (right ? 1 : 0) - (left ? 1 : 0);
    },

    /** Forget every held key (used on pause and restart). */
    clear() {
      keys.clear();
    },

    /** Remove listeners when the game shuts down. */
    destroy() {
      target.removeEventListener("keydown", onKeyDown);
      target.removeEventListener("keyup", onKeyUp);
      target.removeEventListener("blur", onBlur);
    },
  };
}
