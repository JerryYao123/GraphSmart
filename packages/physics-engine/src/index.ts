export interface Launch {
  speed: number; // m/s
  angle: number; // degrees above horizontal
  height: number; // m
  gravity: number; // m/s^2
}

/** Projectile motion without air resistance. */
export function projectile({ speed, angle, height, gravity }: Launch) {
  if (![speed, angle, height, gravity].every(Number.isFinite)) throw new Error("All values must be numbers");
  if (speed < 0 || height < 0 || gravity <= 0) throw new Error("Speed and height can't be negative, and gravity must be positive");
  if (angle < -90 || angle > 90) throw new Error("Angle must be between -90 and 90 degrees");

  const radians = (angle * Math.PI) / 180;
  const vx = speed * Math.cos(radians);
  const vy = speed * Math.sin(radians);
  const flightTime = (vy + Math.sqrt(vy * vy + 2 * gravity * height)) / gravity;
  const peakTime = Math.max(vy / gravity, 0);

  return {
    flightTime,
    range: vx * flightTime,
    maxHeight: height + vy * peakTime - (gravity * peakTime ** 2) / 2,
    position: (t: number) => ({ x: vx * t, y: height + vy * t - (gravity * t * t) / 2 }),
  };
}
