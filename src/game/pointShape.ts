import type * as THREE from 'three';

export type PointShape = 'spark' | 'petal' | 'rain';

/** `p`: the point's own square from -1 to 1. Gives how much of it is covered. */
const COVER: Record<PointShape, string> = {
  // A hot grain in its own soft light.
  spark: 'float r = length(p); float cover = smoothstep(0.34, 0.16, r) + 0.55 * exp(-r * r * 5.0) * smoothstep(1.0, 0.7, r);',
  // A cherry petal with its notch. It turns over while it falls.
  petal: `float cs = cos(vTurn), sn = sin(vTurn); p = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
    p.x /= mix(0.35, 1.0, abs(cos(vTurn * 1.7 + 0.6)));
    float y = p.y * 0.5 + 0.5, w = 0.62 * sin(3.1416 * pow(clamp(y, 0.0, 1.0), 0.8));
    float cover = smoothstep(0.0, 0.12, min(w - abs(p.x), 0.92 - y + abs(p.x) * 0.5));
    diffuseColor.rgb *= 0.86 + 0.24 * y;`,
  rain: 'float cover = smoothstep(1.0, 0.2, abs(p.x) * 13.0) * smoothstep(1.0, 0.3, abs(p.y));',
};

/** Points are squares by nature; this gives them the outline of what they stand for. */
export function shapePoints(material: THREE.PointsMaterial, shape: PointShape): THREE.PointsMaterial {
  material.onBeforeCompile = (shader) => {
    // Each its own angle, and a little further round with every hand's breadth it falls.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vTurn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTurn = float(gl_VertexID) * 2.399 + position.y * 1.6;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vTurn;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  {
    vec2 p = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y) * 2.0 - 1.0;
    ${COVER[shape]}
    if (cover < 0.01) discard;
    diffuseColor.a *= min(cover, 1.0);
  }`);
  };
  material.customProgramCacheKey = () => `points ${shape}`;
  return material;
}
