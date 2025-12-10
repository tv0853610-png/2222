import React, { useMemo, useRef, useLayoutEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { CONFIG, COLORS, GEM_COLORS } from '../constants';

interface OrnamentsProps {
  progress: number; // 0 to 1
}

export const Ornaments: React.FC<OrnamentsProps> = ({ progress }) => {
  const count = CONFIG.ORNAMENT_COUNT;
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Data for each instance
  const instances = useMemo(() => {
    const data = [];
    const height = CONFIG.TREE_HEIGHT;
    const baseRadius = CONFIG.TREE_RADIUS;

    for (let i = 0; i < count; i++) {
      // Height Distribution
      const y = Math.random() * height;
      const relativeH = y / height; // 0 to 1
      const percent = 1 - relativeH; // 1 at bottom, 0 at top
      
      // Radius calculation
      // We want a solid volume, so we distribute from 50% radius to 100% radius
      // This fills the "gaps" inside while maintaining the cone shape
      const rRatio = 0.5 + (Math.random() * 0.6); // Allow slightly outside (1.1) for texture
      const radius = baseRadius * percent * rRatio; 
      const angle = Math.random() * Math.PI * 2;

      const tx = radius * Math.cos(angle);
      const tz = radius * Math.sin(angle);
      const ty = y - height / 2;

      // Chaos: Random sphere (Wide distribution matching foliage)
      // Expanded range to make the "shrink" effect dramatic
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const sphereR = 50 * Math.cbrt(Math.random()); // Large chaos cloud
      const cx = sphereR * Math.sin(phi) * Math.cos(theta);
      const cy = sphereR * Math.sin(phi) * Math.sin(theta);
      const cz = sphereR * Math.cos(phi);

      // Variable size logic for "Leaf-like" density
      const sizeRandom = Math.random();
      let scaleScalar;
      
      if (sizeRandom > 0.96) {
        // Huge Baubles (Top 4%)
        scaleScalar = 0.5 + Math.random() * 0.2;
      } else if (sizeRandom > 0.85) {
        // Medium/Large Ornaments (Next 11%)
        scaleScalar = 0.3 + Math.random() * 0.15;
      } else if (sizeRandom > 0.5) {
        // Standard "Berries" (Next 35%)
        scaleScalar = 0.2 + Math.random() * 0.1;
      } else {
        // Tiny Fillers / "Leaves" (Bottom 50%) - High count to fill gaps
        scaleScalar = 0.08 + Math.random() * 0.12;
      }

      const scale = new THREE.Vector3(scaleScalar, scaleScalar, scaleScalar);
      
      const speed = 0.2 + Math.random() * 0.8; 

      // Pick a random color
      const colorHex = GEM_COLORS[Math.floor(Math.random() * GEM_COLORS.length)];

      data.push({
        target: new THREE.Vector3(tx, ty, tz),
        chaos: new THREE.Vector3(cx, cy, cz),
        scale,
        speed,
        rotation: new THREE.Euler(Math.random() * Math.PI, Math.random() * Math.PI, 0),
        color: colorHex
      });
    }
    return data;
  }, [count]);

  useLayoutEffect(() => {
    if (meshRef.current) {
      instances.forEach((data, i) => {
        meshRef.current!.setColorAt(i, new THREE.Color(data.color));
      });
      meshRef.current.instanceColor!.needsUpdate = true;
    }
  }, [instances]);

  useFrame((state) => {
    if (!meshRef.current) return;

    const time = state.clock.getElapsedTime();

    instances.forEach((data, i) => {
      // Calculate individual progress
      // Use cubic ease for dramatic "snap" effect
      let p = smoothstep(0, 1, progress); 
      
      const pos = new THREE.Vector3();
      pos.lerpVectors(data.chaos, data.target, p);

      // Add floating when in chaos mode
      if (progress < 0.2) {
        // Chaotic float
        pos.y += Math.sin(time * data.speed + i) * 0.05;
        pos.x += Math.cos(time * data.speed * 0.5 + i) * 0.05;
      } else {
        // Formed tree breathe effect
        // Only slight movement to keep the tree looking solid
        const breathe = Math.sin(time * 2) * 0.02;
        pos.y += breathe;
      }

      dummy.position.copy(pos);
      dummy.rotation.copy(data.rotation);
      
      // Rotate ornaments slowly
      dummy.rotation.y += time * 0.2 * data.speed;
      dummy.rotation.x += time * 0.1 * data.speed;
      
      dummy.scale.copy(data.scale);
      
      // Pulse scale slightly for life
      const pulse = 1.0 + Math.sin(time * 3 + i) * 0.05;
      dummy.scale.multiplyScalar(pulse);

      dummy.updateMatrix();
      meshRef.current!.setMatrixAt(i, dummy.matrix);
    });
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  // Smoothstep helper
  function smoothstep(min: number, max: number, value: number) {
    var x = Math.max(0, Math.min(1, (value-min)/(max-min)));
    return x*x*(3 - 2*x);
  }

  return (
    <instancedMesh ref={meshRef} args={[undefined, undefined, count]} castShadow receiveShadow>
      <sphereGeometry args={[1, 12, 12]} /> 
      {/* 
         Low roughness for shiny gems.
         High metalness for luxury.
      */}
      <meshStandardMaterial 
        metalness={0.9} 
        roughness={0.1} 
        envMapIntensity={2.0}
      />
    </instancedMesh>
  );
};