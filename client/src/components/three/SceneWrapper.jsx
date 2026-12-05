import React, { Component, Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import { useCalmMode } from '../../context/CalmModeContext';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function SceneWrapper({
  children,
  fallback,
  camera = { position: [0, 0, 5.2], fov: 40 },
  className = 'w-full h-full',
  shadowY = -2.05,
}) {
  const { calmMode } = useCalmMode();

  if (calmMode) {
    return <div className={className}>{fallback}</div>;
  }

  return (
    <WebGLErrorBoundary fallback={<div className={className}>{fallback}</div>}>
      <div className={className} aria-hidden="true">
        <Suspense fallback={fallback}>
          <Canvas
            dpr={[1, 2]}
            camera={camera}
            gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
          >
            {/* Cobalt-tinted hemisphere light + warm key from top-left + cobalt-400 rim from behind-right */}
            <hemisphereLight args={['#FAF5E9', '#12288A', 0.52]} />
            <ambientLight intensity={0.28} color="#FFE9C7" />
            <directionalLight position={[-4.5, 6, 5]} intensity={1.45} color="#FFE9C7" />
            <directionalLight position={[5, -1.5, -4]} intensity={1.05} color="#5A7AE0" />
            {children}
            <ContactShadows
              position={[0, shadowY, 0]}
              opacity={0.32}
              scale={9}
              blur={2.4}
              far={4}
              color="#071344"
            />
          </Canvas>
        </Suspense>
      </div>
    </WebGLErrorBoundary>
  );
}
