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

/** Fourth-order Runge–Kutta. Returns one state every dt, starting with the initial one. */
export function rk4(f: (s: number[]) => number[], start: number[], dt: number, steps: number): number[][] {
  const add = (a: number[], b: number[], k: number) => a.map((v, i) => v + b[i] * k);
  const out = [start];
  let s = start;
  for (let n = 0; n < steps; n++) {
    const a = f(s), b = f(add(s, a, dt / 2)), c = f(add(s, b, dt / 2)), d = f(add(s, c, dt));
    s = s.map((v, i) => v + (dt / 6) * (a[i] + 2 * b[i] + 2 * c[i] + d[i]));
    out.push(s);
  }
  return out;
}

/** Projectile with quadratic air drag; k = ρ·Cd·A / (2m). States are [x, y, vx, vy]. */
export function dragTrajectory(speed: number, angle: number, k: number, g = 9.81, dt = 0.02) {
  const a = (angle * Math.PI) / 180;
  const states = rk4(([, , vx, vy]) => {
    const v = Math.hypot(vx, vy);
    return [vx, vy, -k * v * vx, -g - k * v * vy];
  }, [0, 0, speed * Math.cos(a), speed * Math.sin(a)], dt, 3000);
  const end = states.findIndex((s, i) => i > 0 && s[1] <= 0);
  return states.slice(0, end < 0 ? states.length : end + 1);
}

/** Block on a slope (angle in degrees) pushed up it by `push` newtons, starting at rest. */
export function frictionForces(mass: number, angle: number, push: number, muS: number, muK: number, g = 9.81) {
  const a = (angle * Math.PI) / 180;
  const normal = mass * g * Math.cos(a);
  const drive = push - mass * g * Math.sin(a); // positive means up the slope
  const moving = Math.abs(drive) > muS * normal;
  const friction = moving ? -Math.sign(drive) * Math.min(muK, muS) * normal : -drive;
  return { normal, friction, moving, acceleration: moving ? (drive + friction) / mass : 0 };
}
