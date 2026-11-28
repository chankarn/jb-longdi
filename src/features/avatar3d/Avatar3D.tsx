'use client';
// Phase 2 spike: MPFB body + garments (.glb with morph targets) in React Three Fiber.
// Rotation/zoom via OrbitControls; height/weight via morph influences; garment color from the DB (tints a grayscale tone map).
import * as React from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, OrbitControls, useGLTF, useTexture } from '@react-three/drei';
import { morphInfluences, TILE_M, type Morphs } from './morph';

export type Garment3D =
  | { slot: 'top' | 'bottom'; model: string; hex: string; material: string }
  /** Shoe meshes have three material slots named *_upper / *_sole / *_sock (scripts/blender/spike_build.py). */
  | { slot: 'shoes'; model: string; hex: string; material: string; tone: string; normal?: string; soleHex: string };

/** Shoe upper finish per catalog material (spike: roughness only; the shoe's own tone/normal maps give the detail). */
const SHOE_ROUGHNESS: Record<string, number> = { leather: 0.42, suede: 0.95, canvas: 0.85, mesh: 0.8, fabric: 0.85 };

const BODY = '/3d/body.glb';
/** Spike viewer only (removed in chunk 4 task 10): height table copied from public/3d/manifest.json. */
const HEIGHTS: [number, number][] = [[-1, 127.3], [-0.5, 145.08], [0, 162.87], [0.5, 197.95], [1, 233.04]];

function applyMorphs(root: THREE.Object3D, m: Morphs) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
    for (const [name, i] of Object.entries(mesh.morphTargetDictionary)) {
      mesh.morphTargetInfluences[i] = (m as Record<string, number>)[name] ?? 0;
    }
  });
}

function Body({ morphs, showFeet }: { morphs: Morphs; showFeet: boolean }) {
  const { scene } = useGLTF(BODY);
  React.useLayoutEffect(() => {
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = true;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (mat.map && mat.transparent) { mat.alphaTest = 0.4; mat.transparent = false; mat.depthWrite = true; } // hair/brows: cutout, no sorting artefacts
    });
  }, [scene]);
  // shoes replace the feet (MakeHuman shoes are not shaped around the foot) → hide the "feet" mesh while shoes are on
  React.useLayoutEffect(() => {
    scene.traverse((o) => { if (o.name.startsWith('feet')) o.visible = showFeet; });
  }, [scene, showFeet]);
  React.useLayoutEffect(() => applyMorphs(scene, morphs), [scene, morphs]);
  return <primitive object={scene} />;
}

function useFabric(key: string, hex: string) {
  const [tone, normal, rough] = useTexture([`/3d/materials/${key}/tone.webp`, `/3d/materials/${key}/normal.webp`, `/3d/materials/${key}/rough.webp`]);
  return React.useMemo(() => {
    const rep = 1 / (TILE_M[key] ?? 0.25);
    for (const t of [tone, normal, rough]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
    }
    return new THREE.MeshStandardMaterial({
      color: new THREE.Color(hex), map: tone, normalMap: normal, roughnessMap: rough, roughness: 1, metalness: 0,
      side: THREE.DoubleSide, normalScale: new THREE.Vector2(1, 1),
    });
  }, [key, hex, tone, normal, rough]);
}

function ShoeMesh({ g, morphs }: { g: Extract<Garment3D, { slot: 'shoes' }>; morphs: Morphs }) {
  const { scene } = useGLTF(g.model);
  const obj = React.useMemo(() => scene.clone(true), [scene]);
  const maps = useTexture(g.normal ? [g.tone, g.normal] : [g.tone]);
  const mats = React.useMemo(() => {
    for (const t of maps) { t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; } // glTF UV convention
    const [tone, normal] = maps;
    return {
      upper: new THREE.MeshStandardMaterial({ color: new THREE.Color(g.hex), map: tone, normalMap: normal ?? null, roughness: SHOE_ROUGHNESS[g.material] ?? 0.8 }),
      sole: new THREE.MeshStandardMaterial({ color: new THREE.Color(g.soleHex), roughness: 0.9 }),
      sock: new THREE.MeshStandardMaterial({ color: new THREE.Color('#EDEBE6'), map: tone, roughness: 1 }),
    };
  }, [maps, g.hex, g.material, g.soleHex]);
  React.useLayoutEffect(() => {
    obj.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const name = (mesh.material as THREE.Material).name;
      mesh.material = name.includes('_sole') ? mats.sole : name.includes('_sock') ? mats.sock : mats.upper;
      mesh.castShadow = true;
    });
  }, [obj, mats]);
  React.useLayoutEffect(() => applyMorphs(obj, morphs), [obj, morphs]);
  return <primitive object={obj} />;
}

function GarmentMesh({ g, morphs }: { g: Garment3D; morphs: Morphs }) {
  if (g.slot === 'shoes') return <ShoeMesh g={g} morphs={morphs} />;
  return <ClothMesh g={g} morphs={morphs} />;
}

function ClothMesh({ g, morphs }: { g: Garment3D; morphs: Morphs }) {
  const { scene } = useGLTF(g.model);
  const obj = React.useMemo(() => scene.clone(true), [scene]);
  const material = useFabric(g.material, g.hex);
  React.useLayoutEffect(() => {
    obj.traverse((o) => { const mesh = o as THREE.Mesh; if (mesh.isMesh) { mesh.material = material; mesh.castShadow = true; } });
  }, [obj, material]);
  React.useLayoutEffect(() => applyMorphs(obj, morphs), [obj, morphs]);
  return <primitive object={obj} />;
}

export default function Avatar3D({ heightCm, weightKg, garments }: { heightCm: number; weightKg: number; garments: Garment3D[] }) {
  const morphs = React.useMemo(() => morphInfluences(heightCm, weightKg, HEIGHTS), [heightCm, weightKg]);
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [1.1, 1.25, 3.6], fov: 32 }} gl={{ antialias: true }}>
      <hemisphereLight args={[0xfff4e8, 0x6b5a4a, 1.1]} />
      <directionalLight position={[2.5, 4, 3]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]} />
      <directionalLight position={[-3, 2, -2]} intensity={0.6} />
      <React.Suspense fallback={null}>
        <Body morphs={morphs} showFeet={!garments.some((g) => g.slot === 'shoes')} />
        {garments.map((g) => <GarmentMesh key={g.slot} g={g} morphs={morphs} />)}
      </React.Suspense>
      <ContactShadows position={[0, 0, 0]} opacity={0.35} scale={3} blur={2.4} far={1.5} />
      <OrbitControls target={[0, 0.95, 0]} enablePan={false} minDistance={1.2} maxDistance={6} minPolarAngle={0.3} maxPolarAngle={Math.PI / 2} />
    </Canvas>
  );
}

useGLTF.preload(BODY);
