import React, { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PolaroidData } from '../types';

interface PolaroidsProps {
  progress: number;
  polaroids: PolaroidData[];
  onPolaroidClick: (id: string) => void;
}

const PolaroidFrame: React.FC<{ 
  data: PolaroidData; 
  progress: number; 
  index: number; 
  onClick: (id: string) => void;
}> = ({ data, progress, index, onClick }) => {
  const groupRef = useRef<THREE.Group>(null);
  
  // Load texture if available, otherwise use a placeholder color or default
  const texture = useMemo(() => {
    // Force a new texture load when URL changes
    const loader = new THREE.TextureLoader();
    // Enable cross origin for picsum etc
    loader.setCrossOrigin('anonymous');
    return loader.load(data.textureUrl);
  }, [data.textureUrl]);

  // Visual feedback for interaction
  const [hovered, setHovered] = useState(false);

  useFrame((state) => {
    if (!groupRef.current) return;
    const time = state.clock.getElapsedTime();
    
    const targetPos = new THREE.Vector3(...data.position);
    const chaosPos = new THREE.Vector3(...data.chaosPosition);
    
    // Lerp Position
    groupRef.current.position.lerpVectors(chaosPos, targetPos, progress);
    
    // Lerp Rotation (Chaos is random spin, Target is fixed orientation)
    const targetRot = new THREE.Euler(...data.rotation);
    // Add some spin in chaos
    const chaosRot = new THREE.Euler(
        data.rotation[0] + time, 
        data.rotation[1] + time * 0.5, 
        data.rotation[2]
    );

    // Simple Euler lerp logic (manual for stability)
    groupRef.current.rotation.x = THREE.MathUtils.lerp(chaosRot.x, targetRot.x, progress);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(chaosRot.y, targetRot.y, progress);
    groupRef.current.rotation.z = THREE.MathUtils.lerp(chaosRot.z, targetRot.z, progress);

    // Hover effect: slight scale up
    const targetScale = hovered ? 1.2 : 1.0;
    groupRef.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1);
  });

  return (
    <group 
      ref={groupRef}
      onClick={(e) => { e.stopPropagation(); onClick(data.id); }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; setHovered(true); }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; setHovered(false); }}
    >
      {/* Paper backing */}
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[1.2, 1.5, 0.05]} />
        <meshStandardMaterial color={hovered ? "#fffacd" : "#fffff0"} roughness={0.9} />
      </mesh>
      {/* Photo area */}
      <mesh position={[0, 0.15, 0.02]}>
        <planeGeometry args={[1.0, 1.0]} />
        <meshBasicMaterial map={texture} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
};

export const Polaroids: React.FC<PolaroidsProps> = ({ progress, polaroids, onPolaroidClick }) => {
  return (
    <group>
      {polaroids.map((p, i) => (
        <PolaroidFrame 
          key={p.id} 
          data={p} 
          progress={progress} 
          index={i} 
          onClick={onPolaroidClick}
        />
      ))}
    </group>
  );
};