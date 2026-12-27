import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import type { FighterId } from '../../shared/economyCatalog';
import { AnimeDevilFruitSvg, DEVIL_FRUIT_BLENDER_PNG_IDS } from './AnimeDevilFruitSvg';

export interface DevilFruit3DViewerProps {
  fighterId: FighterId;
  accentHex: string;
  secondaryHex: string;
  masteryLevel?: number;
  variant?: 'altar' | 'stage';
  autoRotate?: boolean;
  showOutline?: boolean;
  zoomStepSignal?: { dir: 1 | -1; seq: number } | null;
  resetSignal?: number;
  className?: string;
}

let sharedDracoLoader: DRACOLoader | null = null;
function getSharedDracoLoader(): DRACOLoader {
  if (!sharedDracoLoader) {
    sharedDracoLoader = new DRACOLoader();
    sharedDracoLoader.setDecoderPath('/draco/');
  }
  return sharedDracoLoader;
}

/** Builds a smooth vertex-normal extruded BackSide ink hull so curved swirls and fruit bodies keep crisp anime silhouettes. */
function buildNormalExtrudedOutline(
  sourceGeo: THREE.BufferGeometry,
  thickness: number
): THREE.BufferGeometry {
  const geo = sourceGeo.clone();
  const pos = geo.attributes.position;
  let norm = geo.attributes.normal;
  if (!norm) {
    geo.computeVertexNormals();
    norm = geo.attributes.normal;
  }
  if (pos && norm) {
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(
        i,
        pos.getX(i) + norm.getX(i) * thickness,
        pos.getY(i) + norm.getY(i) * thickness,
        pos.getZ(i) + norm.getZ(i) * thickness
      );
    }
    pos.needsUpdate = true;
  }
  return geo;
}

function disposeObject3DTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = (mesh as { material?: THREE.Material | THREE.Material[] }).material;
    if (Array.isArray(mat)) {
      mat.forEach((m) => m.dispose());
    } else if (mat) {
      mat.dispose();
    }
  });
}

export const DevilFruit3DViewer: React.FC<DevilFruit3DViewerProps> = ({
  fighterId,
  accentHex,
  secondaryHex,
  masteryLevel = 0,
  variant = 'altar',
  autoRotate = true,
  showOutline = true,
  zoomStepSignal = null,
  resetSignal = 0,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const outlineGroupRef = useRef<THREE.Group | null>(null);
  const autoRotateRef = useRef(autoRotate);
  const showOutlineRef = useRef(showOutline);

  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'fallback'>('loading');

  autoRotateRef.current = autoRotate;
  showOutlineRef.current = showOutline;

  const hasGlb = DEVIL_FRUIT_BLENDER_PNG_IDS.has(fighterId);
  const defaultCamPos = variant === 'stage' ? new THREE.Vector3(0.3, 0.62, 3.65) : new THREE.Vector3(0.26, 0.54, 3.4);

  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoRotate;
    }
  }, [autoRotate]);

  useEffect(() => {
    if (outlineGroupRef.current) {
      outlineGroupRef.current.visible = showOutline;
    }
  }, [showOutline]);

  useEffect(() => {
    const controls = controlsRef.current;
    const camera = cameraRef.current;
    if (!controls || !camera || resetSignal === 0) return;
    camera.position.copy(defaultCamPos);
    controls.target.set(0, 0, 0);
    controls.update();
  }, [resetSignal]);

  useEffect(() => {
    const controls = controlsRef.current;
    const camera = cameraRef.current;
    if (!controls || !camera || !zoomStepSignal) return;
    const offset = camera.position.clone().sub(controls.target);
    const factor = zoomStepSignal.dir > 0 ? 0.82 : 1.22;
    const minDist = variant === 'stage' ? 2.1 : 2.4;
    const maxDist = variant === 'stage' ? 5.6 : 4.6;
    const nextLen = Math.max(minDist, Math.min(maxDist, offset.length() * factor));
    offset.setLength(nextLen);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }, [zoomStepSignal?.seq, variant]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !hasGlb) {
      setLoadState('fallback');
      return;
    }

    let disposed = false;
    let rafId = 0;
    setLoadState('loading');

    const width = Math.max(120, host.clientWidth || (variant === 'stage' ? 380 : 148));
    const height = Math.max(120, host.clientHeight || (variant === 'stage' ? 380 : 148));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.copy(defaultCamPos);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setLoadState('fallback');
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.enablePan = false;
    controls.enableZoom = variant === 'stage';
    controls.minDistance = variant === 'stage' ? 2.1 : 2.4;
    controls.maxDistance = variant === 'stage' ? 5.6 : 4.6;
    controls.minPolarAngle = 0.12;
    controls.maxPolarAngle = Math.PI - 0.12;
    controls.rotateSpeed = 0.92;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = variant === 'stage' ? 1.8 : 2.2;
    controls.target.set(0, 0, 0);
    controls.update();
    controlsRef.current = controls;

    const accentColor = new THREE.Color(accentHex);
    const secondaryColor = new THREE.Color(secondaryHex);

    // 3-Point Anime Cel-Friendly Studio Lighting
    const hemi = new THREE.HemisphereLight(0xfffbeb, 0x1e293b, 1.35);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 2.35);
    keyLight.position.set(2.8, 3.6, 4.2);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe0f2fe, 0.95);
    fillLight.position.set(-3.4, 1.2, 2.6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(accentColor.clone().lerp(secondaryColor, 0.35), 1.7);
    rimLight.position.set(-1.8, 2.6, -4.0);
    scene.add(rimLight);

    const fruitPivot = new THREE.Group();
    scene.add(fruitPivot);

    const outlineGroup = new THREE.Group();
    outlineGroup.visible = showOutlineRef.current;
    fruitPivot.add(outlineGroup);
    outlineGroupRef.current = outlineGroup;

    const outlineMat = new THREE.MeshBasicMaterial({
      color: 0x090d16,
      side: THREE.BackSide,
    });

    // Optional holographic turntable base ring in expanded 3D Inspector mode
    let pedestalGroup: THREE.Group | null = null;
    if (variant === 'stage') {
      pedestalGroup = new THREE.Group();
      pedestalGroup.position.y = -1.08;
      scene.add(pedestalGroup);

      const ringGeo = new THREE.TorusGeometry(0.95, 0.022, 16, 64);
      ringGeo.rotateX(Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.48,
      });
      pedestalGroup.add(new THREE.Mesh(ringGeo, ringMat));

      const innerRingGeo = new THREE.TorusGeometry(0.68, 0.014, 12, 48);
      innerRingGeo.rotateX(Math.PI / 2);
      const innerRingMat = new THREE.MeshBasicMaterial({
        color: secondaryColor,
        transparent: true,
        opacity: 0.38,
      });
      pedestalGroup.add(new THREE.Mesh(innerRingGeo, innerRingMat));
    }

    // Awakening golden halo motes (Lv.6+)
    let motes: THREE.Points | null = null;
    if (masteryLevel >= 6) {
      const moteCount = variant === 'stage' ? 42 : 20;
      const positions = new Float32Array(moteCount * 3);
      for (let i = 0; i < moteCount; i++) {
        const a = (i / moteCount) * Math.PI * 2;
        const r = 1.08 + (i % 3) * 0.14;
        positions[i * 3] = Math.cos(a) * r;
        positions[i * 3 + 1] = ((i % 5) - 2) * 0.24;
        positions[i * 3 + 2] = Math.sin(a) * r;
      }
      const mGeo = new THREE.BufferGeometry();
      mGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const mMat = new THREE.PointsMaterial({
        color: masteryLevel >= 10 ? 0xfde047 : accentColor,
        size: variant === 'stage' ? 0.055 : 0.048,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      motes = new THREE.Points(mGeo, mMat);
      scene.add(motes);
    }

    const loader = new GLTFLoader();
    loader.setDRACOLoader(getSharedDracoLoader());
    const modelUrl = `/models/devil_fruits/${fighterId}.glb?v=bl_glb1`;

    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) {
          disposeObject3DTree(gltf.scene);
          return;
        }
        const root = gltf.scene;
        const rawBox = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        rawBox.getSize(size);
        rawBox.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z, 0.01);
        const normScale = 1.56 / maxDim;
        root.scale.setScalar(normScale);
        root.position.copy(center).multiplyScalar(-normScale);
        fruitPivot.add(root);

        // Attach crisp BackSide ink outlines on fruit body & primary features (skip semi-transparent clouds/aura)
        root.updateMatrixWorld(true);
        const invPivotWorld = fruitPivot.matrixWorld.clone().invert();
        root.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (!mesh.isMesh || !mesh.geometry) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const isTransparent = mats.some((m) => m && (m.transparent || m.opacity < 0.95));
          if (isTransparent) return;

          // Only outline major silhouettes (skip tiny scale/puff repeats to avoid visual clutter)
          mesh.geometry.computeBoundingBox();
          const bSize = new THREE.Vector3();
          mesh.geometry.boundingBox?.getSize(bSize);
          const worldApproxSize = Math.max(bSize.x, bSize.y, bSize.z) * normScale;
          if (worldApproxSize < 0.28) return;

          const outlineGeo = buildNormalExtrudedOutline(mesh.geometry, 0.022 / normScale);
          const outlineMesh = new THREE.Mesh(outlineGeo, outlineMat);
          outlineMesh.applyMatrix4(invPivotWorld.clone().multiply(mesh.matrixWorld));
          outlineGroup.add(outlineMesh);
        });

        setLoadState('ready');
      },
      undefined,
      () => {
        if (!disposed) {
          setLoadState('fallback');
        }
      }
    );

    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed || !entries.length) return;
      const rect = entries[0].contentRect;
      const w = Math.max(80, Math.floor(rect.width));
      const h = Math.max(80, Math.floor(rect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(host);

    const clock = new THREE.Clock();
    const animate = () => {
      if (disposed) return;
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      fruitPivot.position.y = Math.sin(t * 1.9) * 0.055;
      if (motes) {
        motes.rotation.y = t * 0.45;
      }
      if (pedestalGroup) {
        pedestalGroup.rotation.y = -t * 0.25;
      }
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      controls.dispose();
      controlsRef.current = null;
      cameraRef.current = null;
      outlineGroupRef.current = null;
      disposeObject3DTree(scene);
      outlineMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [fighterId, accentHex, secondaryHex, masteryLevel, variant, hasGlb]);

  return (
    <div className={`relative w-full h-full select-none ${className}`.trim()}>
      {/* Fallback / Loading smooth PNG underneath until WebGL GLB settles */}
      {loadState !== 'ready' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-2">
          <AnimeDevilFruitSvg
            fighterId={fighterId}
            accentHex={accentHex}
            secondaryHex={secondaryHex}
            masteryLevel={masteryLevel}
            size="lg"
            className="w-full h-full"
          />
        </div>
      )}

      {/* Interactive Three.js WebGL Canvas */}
      <div
        ref={hostRef}
        data-testid={`devil-fruit-3d-canvas-${variant}`}
        className={`w-full h-full cursor-grab active:cursor-grabbing touch-none transition-opacity duration-300 ${
          loadState === 'ready' ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />
    </div>
  );
};

export default DevilFruit3DViewer;
