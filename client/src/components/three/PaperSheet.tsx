import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { createBriefCanvasTextures } from './briefCanvasTexture';

interface PaperSheetProps {
  foldRef: React.MutableRefObject<number>; // 0 = flat curled sheet, 1 = hand-crushed crumpled sheet
  liftRef: React.MutableRefObject<number>; // 0..1 hover gentle lift
  segments?: number;
}

const CRUSH_GLSL = /* glsl */ `
  vec2 hash22(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453123);
  }

  mat2 rot2d(float a) {
    float c = cos(a), s = sin(a);
    return mat2(c, -s, s, c);
  }

  // Returns vec2(ridgeHeight, valleyDepth) for sharp triangular facets
  vec2 voronoiFacet(vec2 x) {
    vec2 n = floor(x);
    vec2 f = fract(x);
    vec2 mg, mr;
    float md = 8.0;
    float cellRand = 0.0;

    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        vec2 r = g + o - f;
        float d = dot(r, r);
        if (d < md) {
          md = d;
          mr = r;
          mg = g;
          cellRand = o.x;
        }
      }
    }

    md = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = mg + vec2(float(i), float(j));
        vec2 o = hash22(n + g);
        vec2 r = g + o - f;
        if (dot(mr - r, mr - r) > 0.00001) {
          md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
        }
      }
    }
    // Sharp ridge at cell boundary + faceted tilt inside cell
    float ridge = 1.0 - abs(md * 2.1 - 0.58);
    return vec2(clamp(ridge, 0.0, 1.0), cellRand);
  }
`;

export default function PaperSheet({
  foldRef,
  liftRef,
  segments = 160,
}: PaperSheetProps) {
  const frontMatRef = useRef<THREE.MeshPhysicalMaterial | null>(null);
  const backMatRef = useRef<THREE.MeshStandardMaterial | null>(null);

  const uniformsRef = useRef({
    uFold: { value: foldRef.current },
    uLift: { value: liftRef.current },
    uTime: { value: 0 },
  });

  const textures = useMemo(() => createBriefCanvasTextures(1), []);

  useEffect(() => {
    return () => {
      textures.dispose();
    };
  }, [textures]);

  const geometry = useMemo(() => {
    return new THREE.PlaneGeometry(2.9, 3.62, segments, segments);
  }, [segments]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const applyPhysicalPaperShader = (mat: THREE.Material, isBack: boolean) => {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uFold = uniformsRef.current.uFold;
      shader.uniforms.uLift = uniformsRef.current.uLift;
      shader.uniforms.uTime = uniformsRef.current.uTime;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uFold;
          uniform float uLift;
          uniform float uTime;
          varying float vCreaseAO;
          varying float vFacetTone;
          varying float vCurlShadow;
          ${CRUSH_GLSL}`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float fold = clamp(uFold, 0.0, 1.0);
          float lift = clamp(uLift, 0.0, 1.0);

          float nx = position.x / 1.45;
          float ny = position.y / 1.81;
          float brDist = length(position.xy - vec2(1.45, -1.81));
          float diag = clamp((nx - ny) * 0.5 + 0.5, 0.0, 1.0);

          // STAGE 1: Natural slight curvature + idle breathing + curled bottom-right corner
          float idle = sin(uTime * 1.35 + nx * 1.1) * 0.018 * (1.0 - fold * 0.65);
          float baseCurve = cos(nx * 0.85) * 0.042 + sin(ny * 0.7) * 0.028 + idle;

          float curlZone = smoothstep(0.78, 0.0, brDist);
          float curlAngle = curlZone * (1.45 + lift * 0.28 + sin(uTime * 1.5) * 0.05) * (1.0 - smoothstep(0.35, 0.82, fold));
          vec3 flatPos = position;
          flatPos.x -= sin(curlAngle) * 0.16 * curlZone;
          flatPos.y += sin(curlAngle) * 0.14 * curlZone;
          flatPos.z += baseCurve + (1.0 - cos(curlAngle)) * 0.44 + lift * 0.18;

          // STAGE 2: Progressive diagonal inward bend from bottom-right corner
          float foldWave = smoothstep(0.0, 0.58, fold);
          float localBend = clamp(foldWave * 1.3 - (1.0 - diag) * 0.42, 0.0, 1.0);
          float bendAngle = localBend * 1.35;

          // STAGE 3: 3-octave asymmetric Voronoi creases (major folds, branching creases, micro-wrinkles)
          vec2 p1 = rot2d(0.41) * (position.xy * vec2(1.55, 1.92)) + vec2(1.3, 2.4);
          vec2 p2 = rot2d(-0.72) * (position.xy * vec2(3.35, 3.05)) + vec2(4.8, 1.9);
          vec2 p3 = rot2d(1.18) * (position.xy * vec2(7.2, 6.6)) + vec2(8.1, 5.3);

          vec2 f1 = voronoiFacet(p1);
          vec2 f2 = voronoiFacet(p2);
          vec2 f3 = voronoiFacet(p3);

          // Sharp triangular facets + secondary branching ridges
          float major = mix(f1.x, floor(f1.x * 4.0) / 4.0, 0.55);
          float branch = mix(f2.x, floor(f2.x * 5.0) / 5.0, 0.45);
          float micro = f3.x;

          float combinedCrease = major * 0.56 + branch * 0.30 + micro * 0.14;
          // Retain subtle ~3.5% micro-wrinkle when unfolded
          float creaseAmp = mix(0.032, 0.72, smoothstep(0.1, 0.96, fold));
          float zDisp = (combinedCrease - 0.42) * creaseAmp;

          // Irregular hand-crushed silhouette (non-circular protruding corners, inward folds, edge notches)
          float edgeDist = max(abs(nx), abs(ny));
          float edgeFactor = smoothstep(0.35, 1.0, edgeDist);
          float edgeIrregularity = (f1.y - 0.5) * 0.32 + (f2.x - 0.5) * 0.24 + (f3.x - 0.5) * 0.12;

          float compress = smoothstep(0.22, 1.0, fold);
          vec3 crushedPos = flatPos;
          // Compress unevenly in X/Y with protruding corners & inward crinkles
          crushedPos.x *= mix(1.0, 0.72 + edgeIrregularity * 0.35 * edgeFactor, compress);
          crushedPos.y *= mix(1.0, 0.68 - edgeIrregularity * 0.32 * edgeFactor, compress);
          // Cup the outer edges slightly forward/backward for real 3D crushed volume
          crushedPos.z += zDisp + sin(bendAngle) * 0.38 * diag * (1.0 - compress * 0.4) - edgeFactor * 0.22 * compress + (f1.y - 0.5) * 0.28 * compress;

          ${isBack ? 'crushedPos.z -= 0.016;' : ''}
          transformed = crushedPos;

          // Deep valley AO & subtle warm paper variation
          vCreaseAO = clamp(0.26 + combinedCrease * 0.84, 0.22, 1.0);
          vFacetTone = clamp(f1.y * 0.5 + combinedCrease * 0.5, 0.0, 1.0);
          vCurlShadow = curlZone * (1.0 - fold);`
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uFold;
          varying float vCreaseAO;
          varying float vFacetTone;
          varying float vCurlShadow;`
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          // Subtle beige / off-white / warm sand tonal variation across crushed facets
          vec3 sandHighlight = vec3(0.965, 0.937, 0.875);
          vec3 sandMid = vec3(0.922, 0.875, 0.785);
          vec3 crushedPaperTone = mix(sandMid, sandHighlight, vFacetTone);

          float inkVis = 1.0 - smoothstep(0.08, 0.52, uFold);
          ${isBack ? 'diffuseColor.rgb = vec3(0.875, 0.818, 0.706);' : 'diffuseColor.rgb = mix(crushedPaperTone, diffuseColor.rgb, inkVis);'}

          // Deep crease shadows + subtle blue-leaning ambient occlusion in valleys
          vec3 creaseTint = vec3(0.11, 0.19, 0.48);
          float valleyMix = mix(1.0, vCreaseAO, smoothstep(0.08, 0.65, uFold));
          diffuseColor.rgb = mix(creaseTint, diffuseColor.rgb, mix(0.48, 1.0, valleyMix));
          diffuseColor.rgb *= (1.0 - vCurlShadow * 0.09);`
        )
        .replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>
          vec3 fdx = dFdx(vViewPosition);
          vec3 fdy = dFdy(vViewPosition);
          vec3 flatNorm = normalize(cross(fdx, fdy));
          normal = normalize(mix(normal, flatNorm, smoothstep(0.12, 0.58, uFold)));`
        );
    };
  };

  useMemo(() => {
    const front = new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: textures.map,
      alphaMap: textures.alphaMap,
      alphaTest: 0.45,
      normalMap: textures.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: textures.roughnessMap,
      roughness: 0.9,
      metalness: 0,
      sheen: 0.28,
      sheenColor: new THREE.Color('#FAF5E9'),
      clearcoat: 0,
      side: THREE.FrontSide,
    });
    applyPhysicalPaperShader(front, false);
    frontMatRef.current = front;

    const back = new THREE.MeshStandardMaterial({
      color: '#E6D8BC',
      alphaMap: textures.alphaMap,
      alphaTest: 0.45,
      normalMap: textures.normalMap,
      normalScale: new THREE.Vector2(0.25, 0.25),
      roughness: 0.92,
      metalness: 0,
      side: THREE.BackSide,
    });
    applyPhysicalPaperShader(back, true);
    backMatRef.current = back;
  }, [textures]);

  useEffect(() => {
    return () => {
      frontMatRef.current?.dispose();
      backMatRef.current?.dispose();
    };
  }, []);

  useFrame((state) => {
    uniformsRef.current.uFold.value = foldRef.current;
    uniformsRef.current.uLift.value = liftRef.current;
    uniformsRef.current.uTime.value = state.clock.elapsedTime;
  });

  if (!frontMatRef.current || !backMatRef.current) return null;

  return (
    <group>
      <mesh geometry={geometry} material={frontMatRef.current} castShadow receiveShadow />
      <mesh geometry={geometry} material={backMatRef.current} castShadow receiveShadow />
    </group>
  );
}
