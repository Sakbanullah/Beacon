/**
 * Randomised expansion geometry for the theme reveal.
 *
 * The origin is ALWAYS the exact centre of the clicked toggle button — it is
 * never randomised. Only the shape / aspect ratio / scale of the expanding
 * wave changes per toggle. Theme colours and tokens are never touched.
 *
 * Variations that need a rotated or egg-shaped wave are emitted as clip-path
 * polygons (equal vertex counts), which CSS interpolates smoothly. Plain
 * circular / axis-aligned stretched waves use native `ellipse()` for the
 * crispest edge. Every final radius is solved against the real viewport
 * corners, so all four corners are always covered.
 */

const EASINGS = [
  'cubic-bezier(0.22, 1, 0.36, 1)',
  'cubic-bezier(0.16, 1, 0.3, 1)',
  'cubic-bezier(0.4, 0, 0.2, 1)',
]

const DURATION_MIN = 450
const DURATION_MAX = 750
const POLYGON_POINTS = 72
const COVER_MARGIN = 1.06

let lastSignature = null
let lastVariation = null

const between = (min, max) => min + Math.random() * (max - min)
const pick = (list) => list[Math.floor(Math.random() * list.length)]

function signature(v) {
  return [v.variation, Math.round(v.duration), v.easing, v.angle.toFixed(2)].join('|')
}

/** Corners of the viewport relative to the reveal origin. */
function cornerOffsets(x, y, width, height) {
  return [
    [-x, -y],
    [width - x, -y],
    [-x, height - y],
    [width - x, height - y],
  ]
}

/**
 * Smallest ellipse with the given rotation and aspect ratio (rx/ry) that
 * contains every viewport corner when centred at the origin.
 */
function coveringEllipse(corners, angleRad, aspect) {
  const cos = Math.cos(angleRad)
  const sin = Math.sin(angleRad)
  let max = 0
  for (const [dx, dy] of corners) {
    const u = dx * cos + dy * sin
    const v = -dx * sin + dy * cos
    const value = (u / aspect) ** 2 + v ** 2
    if (value > max) max = value
  }
  const ry = Math.sqrt(max) * COVER_MARGIN
  return { rx: ry * aspect, ry }
}

function ellipseClip(x, y, rx, ry) {
  return `ellipse(${Math.max(1, rx).toFixed(1)}px ${Math.max(1, ry).toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`
}

/** Polygon approximating an ellipse (optionally rotated / radially modulated). */
function ellipsePolygon(x, y, rx, ry, angleRad = 0, lobes = 0, lobeDepth = 0) {
  const cos = Math.cos(angleRad)
  const sin = Math.sin(angleRad)
  const points = []
  for (let i = 0; i < POLYGON_POINTS; i++) {
    const theta = (i / POLYGON_POINTS) * Math.PI * 2
    const wobble = lobes ? 1 + Math.sin(theta * lobes) * lobeDepth : 1
    const ux = Math.cos(theta) * rx * wobble
    const uy = Math.sin(theta) * ry * wobble
    points.push(`${(x + ux * cos - uy * sin).toFixed(1)}px ${(y + ux * sin + uy * cos).toFixed(1)}px`)
  }
  return `polygon(${points.join(', ')})`
}

/**
 * Build a fresh expansion config anchored at the toggle centre.
 *
 * @param {DOMRect|null} toggleRect - clicked button's bounding rect
 * @param {{width:number,height:number}|null} [viewport] - defaults to window
 */
export function nextThemeTransition(toggleRect = null, viewport = null) {
  const width = viewport?.width ?? window.innerWidth
  const height = viewport?.height ?? window.innerHeight
  const x = toggleRect ? toggleRect.left + toggleRect.width / 2 : width / 2
  const y = toggleRect ? toggleRect.top + toggleRect.height / 2 : height / 2

  const corners = cornerOffsets(x, y, width, height)

  const variations = ['circle', 'horizontal', 'vertical', 'diagonal', 'asymmetric']
  const pool = variations.filter((v) => v !== lastVariation)
  const variation = pick(pool.length ? pool : variations)
  const easing = pick(EASINGS)
  const duration = Math.round(between(DURATION_MIN, DURATION_MAX))
  const delay = Math.random() < 0.2 ? Math.round(between(0, 30)) : 0

  let angle = 0
  let clipFrom
  let clipTo

  if (variation === 'diagonal') {
    angle = pick([-1, 1]) * between(22, 42) * (Math.PI / 180)
    const aspect = between(1.08, 1.18)
    const { rx, ry } = coveringEllipse(corners, angle, aspect)
    const start = 2
    clipFrom = ellipsePolygon(x, y, start, start, angle)
    clipTo = ellipsePolygon(x, y, rx, ry, angle)
  } else if (variation === 'asymmetric') {
    angle = pick([-1, 1]) * between(3, 9) * (Math.PI / 180)
    const aspect = between(0.96, 1.06)
    const { rx, ry } = coveringEllipse(corners, angle, aspect)
    const depth = between(0.05, 0.09)
    const start = 2
    clipFrom = ellipsePolygon(x, y, start, start, angle, 3, depth)
    clipTo = ellipsePolygon(x, y, rx, ry, angle, 3, depth)
  } else {
    const aspect =
      variation === 'horizontal'
        ? between(1.1, 1.25)
        : variation === 'vertical'
          ? between(0.8, 0.9)
          : between(1.0, 1.06)
    const { rx, ry } = coveringEllipse(corners, angle, aspect)
    clipFrom = ellipseClip(x, y, 0, 0)
    clipTo = ellipseClip(x, y, rx, ry)
  }

  const config = {
    variation,
    x,
    y,
    angle,
    duration,
    easing,
    delay,
    clipFrom,
    clipTo,
  }

  if (lastSignature && signature(config) === lastSignature) {
    lastSignature = null
    return nextThemeTransition(toggleRect, viewport)
  }
  lastSignature = signature(config)
  lastVariation = variation
  return config
}
