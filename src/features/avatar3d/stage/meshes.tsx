'use client';
// Body, cloth and shoe meshes of the 3D avatar (US-38, US-41 – US-44). Every mesh carries the same 4 morph targets.
import * as React from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import { TILE_M, type Morphs } from '../morph';
import { patternUniforms } from '../pattern';
import { hexToLinear } from '../color';
import type { Layer3D } from '../scene';
import type { Manifest3D } from '../manifest';
import { makeFabric, setPattern } from './fabricMaterial';

const url = (p: string) => `/3d/${p}`;
/** Shoe upper finish per catalog material (the shoe's own tone/normal maps give the detail). */
const SHOE_ROUGHNESS: Record<string, number> = { leather: 0.42, suede: 0.95, canvas: 0.85, mesh: 0.8, fabric: 0.85 };

/** Frame on demand: every mount / morph / material change asks for one render (Canvas frameloop="demand"). */
function useRedraw(deps: React.DependencyList) {
  const invalidate = useThree((s) => s.invalidate);
  React.useLayoutEffect(() => { invalidate(); }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}

export function applyMorphs(root: THREE.Object3D, m: Morphs) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
    for (const [name, i] of Object.entries(mesh.morphTargetDictionary)) mesh.morphTargetInfluences[i] = (m as Record<string, number>)[name] ?? 0;
  });
}

export function Body({ file, morphs, showFeet }: { file: string; morphs: Morphs; showFeet: boolean }) {
  const { scene: cached } = useGLTF(url(file));
  // own copy: the outfit dialog and the dress-up page can each show a scene (a THREE object has one parent);
  // geometry and materials stay shared, morph influences live on the clone
  const scene = React.useMemo(() => cached.clone(true), [cached]);
  React.useLayoutEffect(() => {
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.map && mat.transparent) { mat.alphaTest = 0.4; mat.transparent = false; mat.depthWrite = true; } // hair/brows: cutout
    });
  }, [scene]);
  // MakeHuman shoes are not shaped around the foot → the "feet" mesh is hidden while shoes are worn (US-42 AC3)
  React.useLayoutEffect(() => { scene.traverse((o) => { if (o.name.startsWith('feet')) o.visible = showFeet; }); }, [scene, showFeet]);
  React.useLayoutEffect(() => applyMorphs(scene, morphs), [scene, morphs]);
  useRedraw([scene, morphs, showFeet]);
  return <primitive object={scene} />;
}

export interface PatternScale { girth: { up: number; down: number }; heightFactor: number }

export function Cloth({ layer, morphs, scale }: { layer: Layer3D; morphs: Morphs; scale: PatternScale }) {
  const { scene } = useGLTF(url(layer.file));
  const obj = React.useMemo(() => scene.clone(true), [scene]);
  const key = layer.material;
  const paths = [`/3d/materials/${key}/tone.webp`, `/3d/materials/${key}/normal.webp`, `/3d/materials/${key}/rough.webp`, ...(layer.detail ? [url(layer.detail.tone)] : [])];
  const tex = useTexture(paths);
  const u = patternUniforms(layer, morphs, scale);
  const material = React.useMemo(
    () => makeFabric({ tone: tex[0], normal: tex[1], rough: tex[2], tileM: TILE_M[key] ?? 0.25, detail: tex[3] ?? null }, u),
    // colours/pattern are uniforms (setPattern below): rebuilding the material only when the textures change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tex],
  );
  React.useLayoutEffect(() => setPattern(material, u), [material, u.uPattern, u.uPeriod, ...u.uC1, ...u.uC2, ...u.uScale]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useLayoutEffect(() => {
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const uv1 = mesh.geometry.getAttribute('uv1');
      if (uv1 && !mesh.geometry.getAttribute('detailUv')) mesh.geometry.setAttribute('detailUv', uv1); // pants detail UV
      mesh.material = material;
      mesh.renderOrder = layer.order;
    });
  }, [obj, material, layer.order]);
  React.useLayoutEffect(() => applyMorphs(obj, morphs), [obj, morphs]);
  React.useEffect(() => () => material.dispose(), [material]);
  useRedraw([obj, material, morphs, u.uPattern, ...u.uC1, ...u.uC2]);
  return <primitive object={obj} />;
}

export function Shoe({ layer, morphs, manifest }: { layer: Layer3D; morphs: Morphs; manifest: Manifest3D }) {
  const { scene } = useGLTF(url(layer.file));
  const obj = React.useMemo(() => scene.clone(true), [scene]);
  const key = layer.file.replace(/^.*\//, '').replace(/\.glb$/, '');
  const hasNormal = !!manifest.shoeTextures?.[key]?.normal;
  const maps = useTexture(hasNormal ? [`/3d/shoes/${key}/tone.webp`, `/3d/shoes/${key}/normal.webp`] : [`/3d/shoes/${key}/tone.webp`]);
  const mats = React.useMemo(() => {
    for (const t of maps) { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; } // glTF UV convention
    const [tone, normal] = maps;
    const lin = (hex: string) => new THREE.Color().setRGB(...hexToLinear(hex), THREE.LinearSRGBColorSpace);
    return {
      upper: new THREE.MeshStandardMaterial({ name: 'shoe_upper', color: lin(layer.primary), map: tone, normalMap: normal ?? null, roughness: SHOE_ROUGHNESS[layer.material] ?? 0.8 }),
      sole: new THREE.MeshStandardMaterial({ name: 'shoe_sole', color: lin(layer.soleHex ?? '#F2F0EA'), roughness: 0.9 }),
      sock: new THREE.MeshStandardMaterial({ name: 'shoe_sock', color: 0xffffff, map: tone, roughness: 1 }),
    };
  }, [maps, layer.primary, layer.material, layer.soleHex]);
  React.useLayoutEffect(() => {
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const name = (mesh.material as THREE.Material).name;
      mesh.material = name.includes('_sole') ? mats.sole : name.includes('_sock') ? mats.sock : mats.upper;
    });
  }, [obj, mats]);
  React.useLayoutEffect(() => applyMorphs(obj, morphs), [obj, morphs]);
  React.useEffect(() => () => { mats.upper.dispose(); mats.sole.dispose(); mats.sock.dispose(); }, [mats]);
  useRedraw([obj, mats, morphs]);
  return <primitive object={obj} />;
}
