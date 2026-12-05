import React, { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import PaperSheet from './PaperSheet';

interface HeroPaperProps {
  unfolded: boolean;
  hovered?: boolean;
  pinned?: boolean;
  isMobile?: boolean;
}

function PhysicalPaperRig({
  unfolded,
  hovered,
  pinned,
  isMobile,
  segments,
  onLowPerf,
}: {
  unfolded: boolean;
  hovered: boolean;
  pinned: boolean;
  isMobile: boolean;
  segments: number;
  onLowPerf: () => void;
}) {
  const rigRef = useRef<THREE.Group>(null);
  const foldRef = useRef<number>(unfolded ? 0 : 1);
  const liftRef = useRef<number>(0);

  const velRef = useRef(0);
  const slowTimeRef = useRef(0);
  const lowPerfTriggered = useRef(false);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);

    // Frame-time watchdog (>24ms for 2s => drop segments & dpr)
    if (!lowPerfTriggered.current && delta > 0.024 && delta < 0.2) {
      slowTimeRef.current += delta;
      if (slowTimeRef.current > 2.0) {
        lowPerfTriggered.current = true;
        onLowPerf();
      }
    } else if (delta <= 0.024) {
      slowTimeRef.current = Math.max(0, slowTimeRef.current - delta * 0.5);
    }

    // Continuous idle loop when not pinned/hovered: flat -> fold -> crumpled -> unfold -> flat
    let targetFold = unfolded ? 0 : 1;
    if (!pinned && !hovered) {
      const cycle = (state.clock.elapsedTime * 0.16) % 1; // ~6.25s full physical cycle
      if (cycle < 0.25) {
        targetFold = 0; // Stage 1: Flat paper with curled corner
      } else if (cycle < 0.5) {
        targetFold = (cycle - 0.25) / 0.25; // Stage 2: Folding inward
      } else if (cycle < 0.72) {
        targetFold = 1; // Stage 3: Crumpled state
      } else {
        targetFold = 1 - (cycle - 0.72) / 0.28; // Stage 4: Unfolding back to flat
      }
    }

    // Spring physics with slight paper resistance & damping
    const stiffness = 18;
    const damping = 7.2;
    const force = (targetFold - foldRef.current) * stiffness;
    velRef.current = (velRef.current + force * dt) * Math.exp(-damping * dt);
    foldRef.current = THREE.MathUtils.clamp(foldRef.current + velRef.current * dt, 0, 1);

    // Gentle hover lift
    const targetLift = hovered ? 1 : 0;
    liftRef.current = THREE.MathUtils.lerp(liftRef.current, targetLift, Math.min(1, dt * 6));

    if (rigRef.current) {
      const targetRotY = isMobile
        ? 0
        : THREE.MathUtils.clamp(state.pointer.x * 0.14, -0.14, 0.14);
      const targetRotX = isMobile
        ? 0
        : THREE.MathUtils.clamp(-state.pointer.y * 0.12, -0.12, 0.12);

      // Subtle secondary motion during folding
      const secondaryTilt = Math.sin(foldRef.current * Math.PI) * 0.08;

      rigRef.current.rotation.y = THREE.MathUtils.lerp(
        rigRef.current.rotation.y,
        targetRotY + secondaryTilt,
        Math.min(1, dt * 5)
      );
      rigRef.current.rotation.x = THREE.MathUtils.lerp(
        rigRef.current.rotation.x,
        targetRotX,
        Math.min(1, dt * 5)
      );

      const scaleBase = isMobile ? 0.82 : 1.0;
      const liftScale = 1 + liftRef.current * 0.03;
      rigRef.current.scale.setScalar(scaleBase * liftScale);
      rigRef.current.position.z = liftRef.current * 0.16;
    }
  });

  return (
    <group ref={rigRef} position={[0, 0.12, 0]}>
      <PaperSheet foldRef={foldRef} liftRef={liftRef} segments={segments} />
    </group>
  );
}

export default function HeroPaper({
  unfolded,
  hovered = false,
  pinned = false,
  isMobile = false,
}: HeroPaperProps) {
  const [segments, setSegments] = useState(160);
  const [maxDpr, setMaxDpr] = useState(2);

  return (
    <Canvas
      shadows
      dpr={[1, maxDpr]}
      frameloop="always"
      camera={{ position: [0, 0, 5.25], fov: 40 }}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        outputColorSpace: THREE.SRGBColorSpace,
      }}
    >
      <hemisphereLight args={['#FAF5E9', '#12288A', 0.55]} />
      <ambientLight intensity={0.2} color="#FFE9C7" />
      <directionalLight
        position={[-4.5, 6, 5]}
        intensity={2.35}
        color="#FFE9C7"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[5, -1.5, -4.5]} intensity={1.25} color="#5A7AE0" />

      <Environment resolution={128}>
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#FFE9C7"
          scale={[6, 4, 1]}
          position={[-4, 5, 4]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          color="#5A7AE0"
          scale={[5, 5, 1]}
          position={[5, -2, -4]}
          target={[0, 0, 0]}
        />
      </Environment>

      <PhysicalPaperRig
        unfolded={unfolded}
        hovered={hovered}
        pinned={pinned}
        isMobile={isMobile}
        segments={segments}
        onLowPerf={() => {
          setSegments(112);
          setMaxDpr(1);
        }}
      />

      <ContactShadows
        position={[0, -2.05, 0]}
        opacity={0.48}
        scale={8.5}
        blur={2.4}
        far={4.2}
        color="#071344"
      />
    </Canvas>
  );
}
