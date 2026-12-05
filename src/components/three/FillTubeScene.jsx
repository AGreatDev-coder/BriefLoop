import React, { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function FillTubeScene({ progress = 68, isAtRisk = false }) {
  const fillRef = useRef();
  const needleRef = useRef();
  const groupRef = useRef();

  const currentProgress = useRef(progress / 100);

  useFrame((state, delta) => {
    currentProgress.current = THREE.MathUtils.lerp(
      currentProgress.current,
      Math.max(0.06, Math.min(1, progress / 100)),
      delta * 4.5
    );

    if (fillRef.current) {
      const maxH = 2.6;
      const h = maxH * currentProgress.current;
      fillRef.current.scale.y = currentProgress.current;
      fillRef.current.position.y = -maxH / 2 + h / 2;
    }

    if (needleRef.current) {
      // Positive angle = Cobalt zone (On-track), Negative angle = Terracotta zone (At-risk)
      const targetAngle = isAtRisk ? -0.55 : 0.48;
      needleRef.current.rotation.z = THREE.MathUtils.lerp(
        needleRef.current.rotation.z,
        targetAngle,
        delta * 5
      );
    }

    if (groupRef.current) {
      const ry = THREE.MathUtils.clamp(state.pointer.x * 0.14, -0.14, 0.14);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, ry, delta * 4);
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.1, 0]}>
      {/* Outer matte tube */}
      <mesh position={[-0.45, 0, 0]}>
        <cylinderGeometry args={[0.42, 0.42, 2.8, 28, 1, true]} />
        <meshStandardMaterial
          color="#5A7AE0"
          transparent
          opacity={0.32}
          roughness={0.6}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Base & cap */}
      <mesh position={[-0.45, -1.45, 0]}>
        <cylinderGeometry args={[0.48, 0.48, 0.14, 28]} />
        <meshStandardMaterial color="#071344" roughness={0.75} />
      </mesh>
      <mesh position={[-0.45, 1.45, 0]}>
        <cylinderGeometry args={[0.46, 0.46, 0.12, 28]} />
        <meshStandardMaterial color="#071344" roughness={0.75} />
      </mesh>

      {/* Matte Cobalt-600 liquid fill */}
      <mesh ref={fillRef} position={[-0.45, 0, 0]}>
        <cylinderGeometry args={[0.35, 0.35, 2.6, 24]} />
        <meshStandardMaterial color="#1A3BB8" roughness={0.75} />
      </mesh>

      {/* Physical needle gauge: Cobalt zone (left/on-track) vs Terracotta zone (right/at-risk) */}
      <group position={[0.95, 0.2, 0]}>
        <mesh>
          <cylinderGeometry args={[0.58, 0.58, 0.12, 28]} />
          <meshStandardMaterial color="#F3EAD7" roughness={0.85} />
        </mesh>
        <group rotation={[Math.PI / 2, 0, 0]}>
          {/* Terracotta at-risk arc */}
          <mesh position={[0, 0, 0.07]}>
            <ringGeometry args={[0.4, 0.52, 16, 1, 0, Math.PI * 0.48]} />
            <meshBasicMaterial color="#C4553A" />
          </mesh>
          {/* Cobalt on-track arc */}
          <mesh position={[0, 0, 0.07]}>
            <ringGeometry args={[0.4, 0.52, 16, 1, Math.PI * 0.52, Math.PI * 0.48]} />
            <meshBasicMaterial color="#1A3BB8" />
          </mesh>
          <group ref={needleRef} position={[0, -0.08, 0.09]}>
            <mesh position={[0, 0.2, 0]}>
              <boxGeometry args={[0.04, 0.42, 0.02]} />
              <meshBasicMaterial color="#071344" />
            </mesh>
            <mesh>
              <circleGeometry args={[0.07, 16]} />
              <meshBasicMaterial color={isAtRisk ? '#C4553A' : '#1A3BB8'} />
            </mesh>
          </group>
        </group>
      </group>
    </group>
  );
}
