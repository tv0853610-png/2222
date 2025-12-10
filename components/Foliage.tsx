import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CONFIG, COLORS } from '../constants';

// Custom Shader for the Foliage
const vertexShader = `
  uniform float uTime;
  uniform float uProgress; // 0 = Chaos, 1 = Formed
  
  attribute vec3 aChaosPos;
  attribute vec3 aTargetPos;
  attribute float aRandom;
  
  varying vec2 vUv;
  varying float vProgress;

  // Cubic Ease In Out
  float easeInOutCubic(float x) {
    return x < 0.5 ? 4.0 * x * x * x : 1.0 - pow(-2.0 * x + 2.0, 3.0) / 2.0;
  }

  void main() {
    vUv = uv;
    
    // Add some individual variance to the transition
    float effectiveProgress = smoothstep(0.0, 1.0, uProgress * 1.2 - aRandom * 0.2);
    effectiveProgress = easeInOutCubic(effectiveProgress);
    vProgress = effectiveProgress;

    vec3 pos = mix(aChaosPos, aTargetPos, effectiveProgress);
    
    // Slight wind effect when formed
    if (effectiveProgress > 0.9) {
      pos.x += sin(uTime * 2.0 + pos.y) * 0.05;
      pos.z += cos(uTime * 1.5 + pos.y) * 0.05;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = (6.0 * (1.0 + effectiveProgress * 0.5)) * (20.0 / -mvPosition.z);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const fragmentShader = `
  uniform vec3 uColorA; // Emerald
  uniform vec3 uColorB; // Gold
  varying float vProgress;

  void main() {
    // Circular particle
    vec2 center = gl_PointCoord - 0.5;
    float dist = length(center);
    if (dist > 0.5) discard;

    // Mix colors based on progress (Chaos is more chaotic/gold, Formed is Green)
    vec3 color = mix(uColorB, uColorA, vProgress * 0.8 + 0.2);
    
    // Add sparkle
    float strength = 1.0 - (dist * 2.0);
    strength = pow(strength, 3.0);
    
    gl_FragColor = vec4(color, strength);
  }
`;

interface FoliageProps {
  progress: number;
}

export const Foliage: React.FC<FoliageProps> = ({ progress }) => {
  const meshRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const { positions, chaosPositions, randoms } = useMemo(() => {
    const pos = [];
    const chaos = [];
    const rands = [];
    
    const count = CONFIG.PARTICLE_COUNT;
    const height = CONFIG.TREE_HEIGHT;
    const baseRadius = CONFIG.TREE_RADIUS;

    for (let i = 0; i < count; i++) {
      let x, y, z;

      // Logic: 20% of particles are dedicated to covering the trunk (center axis)
      // The rest define the volume of the cone
      const isTrunkParticle = i < count * 0.2;

      if (isTrunkParticle) {
        // Trunk generation: Cylindrical core
        y = (Math.random() * height) - height/2;
        const trunkRadius = 0.5 + Math.random() * 1.0; // Dense core radius 0.5-1.5
        const angle = Math.random() * Math.PI * 2;
        x = trunkRadius * Math.cos(angle);
        z = trunkRadius * Math.sin(angle);
      } else {
        // Main Cone generation
        const h = Math.random() * height; // 0 to height (local calc)
        y = h - height/2; // centering
        const percent = 1 - (h / height);
        const radiusAtHeight = baseRadius * percent;
        
        // Distribution: weighted slightly outwards for surface definition, but filling volume
        const rRatio = Math.sqrt(Math.random()); 
        const r = radiusAtHeight * rRatio;
        const angle = Math.random() * Math.PI * 2;
        
        x = r * Math.cos(angle);
        z = r * Math.sin(angle);
      }
      
      pos.push(x, y, z);

      // Chaos Shape (Sphere) - INCREASED RADIUS
      // Increased from 15 to 45 to create a dramatic "shrinking" effect
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const sphereR = 45 * Math.cbrt(Math.random());
      
      const cx = sphereR * Math.sin(phi) * Math.cos(theta);
      const cy = sphereR * Math.sin(phi) * Math.sin(theta);
      const cz = sphereR * Math.cos(phi);
      
      chaos.push(cx, cy, cz);
      rands.push(Math.random());
    }

    return {
      positions: new Float32Array(pos),
      chaosPositions: new Float32Array(chaos),
      randoms: new Float32Array(rands)
    };
  }, []);

  useFrame(({ clock }) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = clock.getElapsedTime();
      materialRef.current.uniforms.uProgress.value = progress; 
    }
  });

  return (
    <points ref={meshRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={positions.length / 3}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aTargetPos"
          count={positions.length / 3}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aChaosPos"
          count={chaosPositions.length / 3}
          array={chaosPositions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aRandom"
          count={randoms.length}
          array={randoms}
          itemSize={1}
        />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent={true}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{
          uTime: { value: 0 },
          uProgress: { value: 0 },
          uColorA: { value: new THREE.Color(COLORS.EMERALD) },
          uColorB: { value: new THREE.Color(COLORS.GOLD) },
        }}
      />
    </points>
  );
};