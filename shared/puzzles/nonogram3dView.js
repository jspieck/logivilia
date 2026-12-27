// Geometry of the 3D nonogram board: turning the box, which faces of which
// cubes are visible, where they are on screen and what the pointer hits.
//
// Parallel projection: every face is a parallelogram, so a plain 2D canvas
// can draw it (numbers included) with one affine transform, and no 3D library
// is needed. x runs right, y down, z away from the viewer; the box is centred
// on (0, 0). No canvas calls here, so it can be tested in Node.

const AXES = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

/**
 * The turned axes: for each of x, y, z its step on screen and in depth
 * (positive = away from the viewer), for one cube.
 * yaw turns around the upright axis, pitch > 0 looks from above.
 */
export function axesFor (yaw, pitch) {
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  return AXES.map(([x, y, z]) => {
    const forward = -x * sy + z * cy;
    return { x: x * cy + z * sy, y: y * cp - forward * sp, depth: forward * cp + y * sp };
  });
}

/** Radius (in cubes) of a circle the box fits into however it is turned. */
export const boxRadius = (width, height, depth) => Math.hypot(width, height, depth) / 2;

/**
 * The way a face's number reads best: of the four quarter turns the one most
 * upright on screen, never mirrored.
 */
function readable (a, b) {
  const negative = v => ({ x: -v.x, y: -v.y });
  let best = null;
  for (const [u, v] of [[a, b], [a, negative(b)], [negative(a), b], [negative(a), negative(b)]]) {
    for (const [right, down] of [[u, v], [v, u]]) {
      if (right.x * down.y - right.y * down.x <= 0) continue;
      const score = down.y / Math.hypot(down.x, down.y) + right.x / Math.hypot(right.x, right.y);
      if (!best || score > best.score) best = { right, down, score };
    }
  }
  return best;
}

/**
 * Visible faces, back to front, in cube units around the box centre.
 * @param {{ width: number, height: number, depth: number }} size
 * @param {ReturnType<typeof axesFor>} axes
 * @param {(index: number) => boolean} isThere is a cube drawn here?
 * Each face: { index, x, y, z, axis (0-2), side (-1 | 1), cx, cy (centre),
 * right, down (one cube along the number's directions) }.
 */
export function visibleFaces ({ width, height, depth }, axes, isThere) {
  const sizes = [width, height, depth];
  const strides = [1, width, width * height];
  // Far cubes first along each axis is far-to-near for the whole box.
  const order = sizes.map((n, i) => {
    const list = Array.from({ length: n }, (_, k) => k);
    return axes[i].depth > 0 ? list.reverse() : list;
  });
  // The side of each axis that faces the viewer (none if seen edge-on).
  const facing = axes.flatMap((v, axis) => {
    if (Math.abs(v.depth) < 1e-6) return [];
    const [a, b] = axes.filter((_, i) => i !== axis);
    const text = readable(a, b);
    return text ? [{ axis, side: v.depth > 0 ? -1 : 1, right: text.right, down: text.down }] : [];
  });
  const faces = [];
  for (const z of order[2]) {
    for (const y of order[1]) {
      for (const x of order[0]) {
        const at = [x, y, z];
        const index = x + y * strides[1] + z * strides[2];
        if (!isThere(index)) continue;
        const middle = at.map((v, i) => v + 0.5 - sizes[i] / 2);
        for (const { axis, side, right, down } of facing) {
          const next = at[axis] + side;
          if (next >= 0 && next < sizes[axis] && isThere(index + side * strides[axis])) continue;
          const p = middle.map((v, i) => (i === axis ? v + side / 2 : v));
          faces.push({
            index, x, y, z, axis, side, right, down,
            cx: p[0] * axes[0].x + p[1] * axes[1].x + p[2] * axes[2].x,
            cy: p[0] * axes[0].y + p[1] * axes[1].y + p[2] * axes[2].y
          });
        }
      }
    }
  }
  return faces;
}

/** The face at a point (cube units around the centre), or null. */
export function faceAt (faces, px, py) {
  for (let i = faces.length - 1; i >= 0; i--) {
    const { cx, cy, right, down } = faces[i];
    const det = right.x * down.y - right.y * down.x;
    const u = ((px - cx) * down.y - (py - cy) * down.x) / det;
    const v = ((py - cy) * right.x - (px - cx) * right.y) / det;
    if (Math.abs(u) <= 0.5 && Math.abs(v) <= 0.5) return faces[i];
  }
  return null;
}
