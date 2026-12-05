import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function Tray({ position, color, count, triggerTime }) {
  const cardsRef = useRef([]);

  useFrame((state) => {
    const elapsed = Math.max(0, state.clock.elapsedTime - triggerTime);
    cardsRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const delay = idx * 0.14;
      const t = Math.max(0, Math.min(1, (elapsed - delay) * 2.6));
      const bounce = t < 1 ? Math.sin(t * Math.PI * 2.2) * (1 - t) * 0.35 : 0;
      const targetY = 0.15 + idx * 0.14;
      const startY = 2.1;
      mesh.position.y = THREE.MathUtils.lerp(startY, targetY, t) + bounce;
      mesh.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.04 * t;
    });
  });

  return (
    <group position={position}>
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[1.65, 0.12, 1.35]} />
        <meshStandardMaterial color="#12288A" roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.08, -0.62]}>
        <boxGeometry args={[1.65, 0.22, 0.1]} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>

      {Array.from({ length: Math.min(4, Math.max(1, count)) }).map((_, idx) => (
        <mesh
          key={idx}
          ref={(el) => (cardsRef.current[idx] = el)}
          position={[0, 0.15 + idx * 0.14, 0.05]}
          castShadow
        >
          <boxGeometry args={[1.32, 0.07, 0.96]} />
          <meshStandardMaterial
            color={idx === 0 ? '#F3EAD7' : '#E6D8BC'}
            roughness={0.85}
            emissive="#12288A"
            emissiveIntensity={0.03}
          />
        </mesh>
      ))}
    </group>
  );
}

export default function SortingTrayScene({
  confirmedCount = 3,
  assumedCount = 2,
  missingCount = 3,
  runId = 0,
}) {
  const rootRef = useRef();
  const triggerRef = useRef(0);
  const prevRun = useRef(runId);

  useFrame((state, delta) => {
    if (prevRun.current !== runId) {
      prevRun.current = runId;
      triggerRef.current = state.clock.elapsedTime;
    }
    if (rootRef.current) {
      const rx = THREE.MathUtils.clamp(-state.pointer.y * 0.1, -0.1, 0.1);
      const ry = THREE.MathUtils.clamp(state.pointer.x * 0.12, -0.12, 0.12);
      rootRef.current.rotation.x = THREE.MathUtils.lerp(rootRef.current.rotation.x, 0.34 + rx, delta * 3);
      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, ry, delta * 3);
    }
  });

  return (
    <group ref={rootRef} position={[0, -0.25, 0]} rotation={[0.34, 0, 0]}>
      <Tray position={[-1.95, 0, 0]} color="#1A3BB8" count={confirmedCount} triggerTime={triggerRef.current} />
      <Tray position={[0, 0, 0]} color="#C9B68F" count={assumedCount} triggerTime={triggerRef.current} />
      <Tray position={[1.95, 0, 0]} color="#C4553A" count={missingCount} triggerTime={triggerRef.current} />
    </group>
  );
}
