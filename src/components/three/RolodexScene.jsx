import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function RolodexScene({ activeIndex = 0, total = 4 }) {
  const wheelRef = useRef();

  useFrame((state, delta) => {
    if (!wheelRef.current) return;
    const targetRot = -(activeIndex * (Math.PI * 2)) / total;
    wheelRef.current.rotation.x = THREE.MathUtils.lerp(wheelRef.current.rotation.x, targetRot, delta * 5.2);
    const tiltY = THREE.MathUtils.clamp(state.pointer.x * 0.12, -0.12, 0.12);
    wheelRef.current.rotation.y = THREE.MathUtils.lerp(wheelRef.current.rotation.y, -0.22 + tiltY, delta * 4);
  });

  const radius = 1.25;

  return (
    <group ref={wheelRef} position={[0, 0, 0]} rotation={[0, -0.22, 0]}>
      {/* Cobalt-600 spindle */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.16, 0.16, 2.7, 20]} />
        <meshStandardMaterial color="#1A3BB8" roughness={0.65} />
      </mesh>

      {Array.from({ length: total }).map((_, i) => {
        const angle = (i * Math.PI * 2) / total;
        const y = Math.sin(angle) * radius;
        const z = Math.cos(angle) * radius;
        const isMissed = i === 2;
        const isActive = i === activeIndex;

        return (
          <group key={i} position={[0, y, z]} rotation={[-angle, 0, 0]}>
            <mesh>
              <boxGeometry args={[2.1, 1.35, 0.06]} />
              <meshStandardMaterial color={isMissed ? '#E6D8BC' : '#F3EAD7'} roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.45, 0.04]}>
              <planeGeometry args={[1.75, 0.16]} />
              <meshBasicMaterial color={isMissed ? '#C4553A' : isActive ? '#1A3BB8' : '#0C1F6B'} />
            </mesh>
            <mesh position={[-0.6, -0.52, 0.04]}>
              <circleGeometry args={[0.07, 16]} />
              <meshBasicMaterial color="#071344" />
            </mesh>
            <mesh position={[0.6, -0.52, 0.04]}>
              <circleGeometry args={[0.07, 16]} />
              <meshBasicMaterial color="#071344" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
