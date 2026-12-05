import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function createPaperFibreTexture() {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const v = 195 + Math.floor(Math.sin(i * 12.9898) * 30 + Math.cos(i * 78.233) * 28);
    const clamped = Math.max(120, Math.min(255, v));
    data[i * 4] = clamped;
    data[i * 4 + 1] = clamped - 4;
    data[i * 4 + 2] = clamped - 10;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.needsUpdate = true;
  return tex;
}

function CrumplePaperMesh({ unfoldFactor = 0 }) {
  const groupRef = useRef();
  const geoRef = useRef();

  const paperBump = useMemo(() => createPaperFibreTexture(), []);

  const { basePositions, noiseOffsets } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(3.1, 4.0, 28, 34);
    const pos = geo.attributes.position.array.slice();
    const offsets = new Float32Array(pos.length);

    for (let i = 0; i < pos.length; i += 3) {
      const x = pos[i];
      const y = pos[i + 1];
      const n1 = Math.sin(x * 3.1 + y * 2.4) * 0.42;
      const n2 = Math.cos(x * 5.7 - y * 4.3) * 0.25;
      const n3 = Math.sin((x + y) * 7.2) * 0.14;
      const radialPull = 0.48;
      offsets[i] = -x * radialPull + n2 * 0.45;
      offsets[i + 1] = -y * radialPull + n1 * 0.35;
      offsets[i + 2] = (n1 + n2 + n3) * 0.95;
    }

    return { basePositions: pos, noiseOffsets: offsets };
  }, []);

  const currentUnfold = useRef(unfoldFactor);

  useFrame((state, delta) => {
    currentUnfold.current = THREE.MathUtils.lerp(
      currentUnfold.current,
      unfoldFactor,
      Math.min(1, delta * 4.5)
    );
    const crumple = 1 - currentUnfold.current;

    if (geoRef.current) {
      const posAttr = geoRef.current.attributes.position;
      const arr = posAttr.array;
      const t = state.clock.elapsedTime;
      for (let i = 0; i < arr.length; i += 3) {
        const idleRipple = Math.sin(t * 1.3 + basePositions[i] * 1.4) * 0.025 * currentUnfold.current;
        arr[i] = basePositions[i] + noiseOffsets[i] * crumple;
        arr[i + 1] = basePositions[i + 1] + noiseOffsets[i + 1] * crumple;
        arr[i + 2] = basePositions[i + 2] + noiseOffsets[i + 2] * crumple + idleRipple;
      }
      posAttr.needsUpdate = true;
      geoRef.current.computeVertexNormals();
    }

    if (groupRef.current) {
      const targetRotY = THREE.MathUtils.clamp(state.pointer.x * 0.14, -0.14, 0.14);
      const targetRotX = THREE.MathUtils.clamp(-state.pointer.y * 0.12, -0.12, 0.12);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        targetRotY + (1 - currentUnfold.current) * 0.35,
        delta * 4
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        targetRotX,
        delta * 4
      );
    }
  });

  const showDetails = unfoldFactor > 0.35;

  return (
    <group ref={groupRef} position={[0, 0.15, 0]}>
      <mesh castShadow receiveShadow>
        <planeGeometry ref={geoRef} args={[3.1, 4.0, 28, 34]} />
        <meshStandardMaterial
          color="#F3EAD7"
          roughness={0.85}
          metalness={0.0}
          bumpMap={paperBump}
          bumpScale={0.035}
          emissive="#12288A"
          emissiveIntensity={0.04}
          side={THREE.DoubleSide}
        />
      </mesh>

      {showDetails && (
        <group position={[0, 0, 0.05]}>
          <mesh position={[-0.35, 1.38, 0]}>
            <planeGeometry args={[1.9, 0.16]} />
            <meshBasicMaterial color="#12288A" />
          </mesh>

          <mesh position={[-0.2, 0.82, 0]}>
            <planeGeometry args={[2.1, 0.22]} />
            <meshBasicMaterial color="#1A3BB8" />
          </mesh>
          <mesh position={[-0.35, 0.36, 0]}>
            <planeGeometry args={[1.8, 0.22]} />
            <meshBasicMaterial color="#1A3BB8" />
          </mesh>

          {/* Punched holes revealing cobalt-950 with terracotta rings */}
          <mesh position={[-1.05, -0.35, 0]}>
            <ringGeometry args={[0.14, 0.19, 24]} />
            <meshBasicMaterial color="#C4553A" />
          </mesh>
          <mesh position={[-1.05, -0.35, 0]}>
            <circleGeometry args={[0.14, 24]} />
            <meshBasicMaterial color="#071344" />
          </mesh>
          <mesh position={[-0.1, -0.35, 0]}>
            <planeGeometry args={[1.4, 0.11]} />
            <meshBasicMaterial color="#9C3A22" />
          </mesh>

          <mesh position={[-1.05, -0.82, 0]}>
            <ringGeometry args={[0.14, 0.19, 24]} />
            <meshBasicMaterial color="#C4553A" />
          </mesh>
          <mesh position={[-1.05, -0.82, 0]}>
            <circleGeometry args={[0.14, 24]} />
            <meshBasicMaterial color="#071344" />
          </mesh>
          <mesh position={[-0.25, -0.82, 0]}>
            <planeGeometry args={[1.1, 0.11]} />
            <meshBasicMaterial color="#9C3A22" />
          </mesh>
        </group>
      )}
    </group>
  );
}

export default function CrumpleHeroScene({ unfoldFactor }) {
  return <CrumplePaperMesh unfoldFactor={unfoldFactor} />;
}
