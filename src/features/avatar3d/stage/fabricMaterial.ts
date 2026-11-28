// Fabric material: tone/normal/roughness tiles (US-43) × pattern drawn from the primary/secondary colour (US-44)
// × optional pants detail map on the second UV (US-46 AC4). Garment uv0 is in metres (scripts/blender/lib/export.py).
import * as THREE from 'three';
import type { PatternUniforms } from '../pattern';

export interface FabricMaps { tone: THREE.Texture; normal: THREE.Texture; rough: THREE.Texture; tileM: number; detail?: THREE.Texture | null }

/** Shared GLSL: anti-aliased stripe / check / dots in metres (vUv × uScale). */
const PATTERN_GLSL = /* glsl */ `
uniform int uPattern; uniform vec3 uC1; uniform vec3 uC2; uniform float uPeriod; uniform vec2 uScale;
#ifdef USE_DETAIL
uniform sampler2D uDetail; varying vec2 vDetUv;
#endif
float band(float x) { // 1 in the second half of each period (sin < 0), edges smoothed over about one pixel
  float v = sin(6.2831853 * x); float w = fwidth(v) + 1e-5;
  return smoothstep(-w, w, -v);
}
vec3 patternColour(vec2 uvM) {
  vec2 p = uvM * uScale / max(uPeriod, 1e-4);
  if (uPattern == 1) return mix(uC1, uC2, clamp(band(p.y), 0.0, 1.0));
  if (uPattern == 2) { float a = clamp(band(p.x), 0.0, 1.0), b = clamp(band(p.y), 0.0, 1.0); return mix(mix(uC1, (uC1 + uC2) * 0.5, a), mix((uC1 + uC2) * 0.5, uC2, a), b); }
  if (uPattern == 3) { vec2 c = fract(p) - 0.5; float d = length(c) * uPeriod; float w = fwidth(d); return mix(uC2, uC1, smoothstep(0.006 - w, 0.006 + w, d)); }
  return uC1;
}
`;

export function makeFabric(maps: FabricMaps, u: PatternUniforms): THREE.MeshStandardMaterial {
  const rep = 1 / maps.tileM;
  for (const t of [maps.tone, maps.normal, maps.rough]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  }
  if (maps.detail) {
    const d = maps.detail; d.wrapS = THREE.RepeatWrapping; d.wrapT = THREE.ClampToEdgeWrapping; d.flipY = false; d.colorSpace = THREE.NoColorSpace; d.needsUpdate = true;
  }
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff, map: maps.tone, normalMap: maps.normal, roughnessMap: maps.rough, roughness: 1, metalness: 0, side: THREE.DoubleSide,
  });
  const uniforms = {
    uPattern: { value: u.uPattern }, uC1: { value: new THREE.Vector3(...u.uC1) }, uC2: { value: new THREE.Vector3(...u.uC2) },
    uPeriod: { value: u.uPeriod }, uScale: { value: new THREE.Vector2(...u.uScale) }, uDetail: { value: maps.detail ?? null },
  };
  mat.defines = { ...(mat.defines ?? {}), USE_UV: '', ...(maps.detail ? { USE_DETAIL: '' } : {}) };
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\n#ifdef USE_DETAIL\nattribute vec2 detailUv; varying vec2 vDetUv;\n#endif')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_DETAIL\nvDetUv = detailUv;\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PATTERN_GLSL}`)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= patternColour(vUv);\n#ifdef USE_DETAIL\ndiffuseColor.rgb *= texture2D(uDetail, vDetUv).rgb;\n#endif');
  };
  mat.customProgramCacheKey = () => `fabric${maps.detail ? '+detail' : ''}`;
  return mat;
}

/** Update colours / pattern without recompiling. */
export function setPattern(mat: THREE.MeshStandardMaterial, u: PatternUniforms) {
  const un = mat.userData.uniforms;
  un.uPattern.value = u.uPattern; un.uC1.value.set(...u.uC1); un.uC2.value.set(...u.uC2); un.uPeriod.value = u.uPeriod; un.uScale.value.set(...u.uScale);
}
