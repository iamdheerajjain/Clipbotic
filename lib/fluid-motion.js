/**
 * The physical half of the interface: where a flick ends, how an edge pushes
 * back, and a spring that can be retargeted mid-flight from wherever it
 * happens to be. Frame driven, so a gesture and the settle that follows it
 * never come from different clocks.
 */

/** Normal scroll feel; 0.99 reads snappier, 0.998 is the Apple default. */
export const DECELERATION = 0.998;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Resting point of a released gesture, in the exponential-decay form. */
export function project(velocity, deceleration = DECELERATION) {
  return ((velocity / 1000) * deceleration) / (1 - deceleration);
}

/** Soft edge: the further past the bound, the less the surface follows. */
export function rubberband(overshoot, dimension, constant = 0.55) {
  if (!overshoot || dimension <= 0) return 0;
  const magnitude = Math.abs(overshoot);
  const travel =
    (overshoot * dimension * constant) / (dimension + constant * magnitude);
  return Number.isFinite(travel) ? travel : overshoot;
}

/** The live translateX of an element, read off its presentation matrix. */
export function currentX(element) {
  if (typeof element === "undefined" || !element) return 0;
  const transform = getComputedStyle(element).transform;
  if (!transform || transform === "none") return 0;
  try {
    return new DOMMatrixReadOnly(transform).m41;
  } catch {
    return 0;
  }
}

/**
 * A damped spring driven by requestAnimationFrame.
 *
 * `response` is how long, in seconds, the value takes to reach the target —
 * not a duration, the settle emerges from it. `damping` is the ratio: 1 lands
 * without overshoot, lower carries a bounce. Returns controls so a new gesture
 * can retarget the same spring instead of starting a competing animation.
 */
export function spring({
  from,
  to,
  velocity = 0,
  damping = 1,
  response = 0.32,
  precision = 0.35,
  onUpdate,
  onComplete,
}) {
  const stiffness = (2 * Math.PI) / response;
  const dampingCoefficient = 4 * Math.PI * damping;

  let position = from;
  let speed = velocity;
  let target = to;
  let frame = 0;
  let last = 0;
  let done = false;

  const emit = () => onUpdate(position, speed);

  const step = (now) => {
    frame = 0;
    if (done) return;

    // A tab that was in the background hands back one huge delta; clamp it so
    // the surface never teleports across the screen on the first frame back
    const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
    last = now;

    const acceleration =
      stiffness * stiffness * (target - position) -
      dampingCoefficient * stiffness * speed;
    speed += acceleration * dt;
    position += speed * dt;

    emit();

    if (
      Math.abs(target - position) < precision &&
      Math.abs(speed) < precision * 10
    ) {
      position = target;
      emit();
      done = true;
      onComplete?.(target);
      return;
    }

    frame = requestAnimationFrame(step);
  };

  frame = requestAnimationFrame(step);

  return {
    /** Pick a new target without losing where the surface currently is. */
    retarget(nextTarget, nextVelocity = speed) {
      target = nextTarget;
      speed = nextVelocity;
      last = 0;
      if (done) {
        done = false;
        frame = requestAnimationFrame(step);
      }
    },
    cancel() {
      done = true;
      if (frame) cancelAnimationFrame(frame);
    },
    get running() {
      return !done;
    },
  };
}

export function prefersReducedMotion() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true
  );
}

/** Motion is only half of the feedback loop; a committed gesture deserves a tap. */
export function haptic(pattern = 8) {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  if (!navigator.vibrate) return;
  if (!window.matchMedia?.("(pointer: coarse)").matches) return;
  navigator.vibrate(pattern);
}
