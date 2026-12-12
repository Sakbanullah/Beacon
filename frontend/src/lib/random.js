/**
 * Deterministic pseudo-random helpers.
 *
 * Every generated value must be a pure function of its inputs (a stable seed
 * string derived from the dataset version, the service id, the bucket index,
 * ...) so that the same inputs produce identical data on every reload, in
 * every browser, and inside Node.js tests.
 */

/** 32-bit FNV-1a hash of a string. */
export function hashString(str) {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** Build a float in [0, 1) generator from a seed string. */
export function rng(seedKey) {
  let a = hashString(String(seedKey))
  return function next() {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Deterministic "noise" in [0, 1) for a key and integer coordinate.
 * Used to build smooth-ish series without keeping state.
 */
export function noise(seedKey, ...coords) {
  return rng(`${seedKey}:${coords.join(':')}`)()
}

/** Smooth interpolation between adjacent noise samples (value noise). */
export function smoothNoise(seedKey, x) {
  const i = Math.floor(x)
  const f = x - i
  const a = noise(seedKey, i)
  const b = noise(seedKey, i + 1)
  const t = f * f * (3 - 2 * f)
  return a + (b - a) * t
}

/** Mean-reverting random walk in [0,1], parameterised by step count. */
export function walk(seedKey, start, steps, volatility = 0.12) {
  const next = rng(seedKey)
  const out = [start]
  let v = start
  for (let i = 1; i < steps; i++) {
    v = v + (0.5 - v) * 0.08 + (next() - 0.5) * volatility
    v = Math.min(1, Math.max(0, v))
    out.push(v)
  }
  return out
}

export function pick(seedKey, list) {
  return list[Math.floor(noise(seedKey) * list.length)]
}
