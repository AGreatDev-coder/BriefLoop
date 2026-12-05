import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

export default function PaperPlaneScene({ pulseKey = 0 }) {
  const planeRef = useRef();
  const stampRef = useRef();
  const pulseStart = useRef(-10);
  const lastPulse = useRef(pulseKey);

  const curve = useMemo(
    () =>
      new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(-2.1, -0.3, 0.2),
        new THREE.Vector3(0, 1.05, 0.6),
        new THREE.Vector3(2.1, -0.2, 0.2)
      ),
    []
  );

  useFrame((state, delta) => {
    if (lastPulse.current !== pulseKey) {
      lastPulse.current = pulseKey;
      pulseStart.current = state.clock.elapsedTime;
    }

    const t = (state.clock.elapsedTime * 0.24) % 1;
    if (planeRef.current) {
      const pos = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t);
      planeRef.current.position.copy(pos);
      planeRef.current.lookAt(pos.clone().add(tangent));
      planeRef.current.rotateY(Math.PI / 2);
      planeRef.current.rotateZ(Math.sin(state.clock.elapsedTime * 2.2) * 0.08);
    }

    if (stampRef.current) {
      const elapsed = state.clock.elapsedTime - pulseStart.current;
      const active = elapsed >= 0 && elapsed < 1.6;
      const scale = active ? 1 + Math.sin(elapsed * 8) * 0.08 : 1;
      stampRef.current.scale.setScalar(THREE.MathUtils.lerp(stampRef.current.scale.x, scale, delta * 8));
    }
  });

  return (
    <group>
      <mesh position={[-2.2, -0.45, 0]} rotation={[0, 0.15, -0.05]}>
        <boxGeometry args={[0.9, 1.15, 0.06]} />
        <meshStandardMaterial color="#E6D8BC" roughness={0.9} />
      </mesh>

      <group ref={stampRef} position={[2.2, -0.35, 0]} rotation={[0, -0.15, 0.04]}>
        <mesh>
          <boxGeometry args={[1.05, 1.35, 0.07]} />
          <meshStandardMaterial color="#F3EAD7" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.2, 0.05]}>
          <planeGeometry args={[0.72, 0.18]} />
          <meshBasicMaterial color="#1A3BB8" />
        </mesh>
      </group>

      <group ref={planeRef} scale={0.42}>
        <mesh>
          <coneGeometry args={[0.55, 1.6, 3]} />
          <meshStandardMaterial color="#F3EAD7" roughness={0.78} flatShading />
        </mesh>
        <mesh position={[0, -0.15, 0]} rotation={[0, Math.PI, 0]}>
          <boxGeometry args={[0.08, 1.2, 0.35]} />
          <meshStandardMaterial color="#C4553A" roughness={0.55} />
        </mesh>
      </group>
    </group>
  );
}
