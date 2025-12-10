import React, { useRef, useState, useEffect } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, OrbitControls, Sparkles } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { Foliage } from './Foliage';
import { Ornaments } from './Ornaments';
import { Polaroids } from './Polaroids';
import { TreeState, PolaroidData, HandGesture } from '../types';
import { CONFIG, COLORS } from '../constants';

interface ExperienceProps {
  treeState: TreeState;
  polaroids: PolaroidData[];
  handGesture: HandGesture;
  onPolaroidClick: (id: string) => void;
}

export const Experience: React.FC<ExperienceProps> = ({ treeState, polaroids, handGesture, onPolaroidClick }) => {
  const { camera } = useThree();
  const [progress, setProgress] = useState(0); // 0 = Chaos, 1 = Formed
  
  // Camera Control Logic based on hand gesture x/y
  useFrame(() => {
    const targetProgress = treeState === TreeState.FORMED ? 1 : 0;
    // Smooth lerp for state transition
    const newProgress = THREE.MathUtils.lerp(progress, targetProgress, 0.05);
    setProgress(newProgress);

    // Camera swaying based on hand position if available, else idle
    if (handGesture.gesture !== "None") {
        // Map 0-1 to -5 to 5
        const targetX = (handGesture.x - 0.5) * 10;
        const targetY = (handGesture.y - 0.5) * 10 + 4; // Center around height 4
        
        camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, 0.05);
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, 0.05);
        camera.lookAt(0, 0, 0);
    } else {
        // Idle rotation
        const t = Date.now() * 0.0002;
        camera.position.x = Math.sin(t) * 20;
        camera.position.z = Math.cos(t) * 20;
        camera.lookAt(0, 2, 0);
    }
  });

  return (
    <>
      <color attach="background" args={[COLORS.DARK_BG]} />
      
      {/* Lighting */}
      <Environment preset="lobby" />
      <ambientLight intensity={0.5} color={COLORS.GOLD_HIGHLIGHT} />
      <spotLight 
        position={[10, 20, 10]} 
        angle={0.3} 
        penumbra={1} 
        intensity={2} 
        color={COLORS.GOLD} 
        castShadow 
      />
      
      {/* Magical Particles around the area */}
      <Sparkles count={500} scale={25} size={4} speed={0.4} opacity={0.5} color={COLORS.GOLD} />

      {/* Main Elements */}
      <group position={[0, 0, 0]}>
        <Foliage progress={progress} />
        <Ornaments progress={progress} />
        <Polaroids progress={progress} polaroids={polaroids} onPolaroidClick={onPolaroidClick} />
        
        {/* Tree Trunk (Simple Cylinder) - only visible when formed mostly */}
        <mesh position={[0, -CONFIG.TREE_HEIGHT/2 + 1, 0]} scale={[1, 1, 1]}>
             <cylinderGeometry args={[1, 2, 4, 8]} />
             <meshStandardMaterial color="#3d2817" />
        </mesh>
        
        {/* Floor Reflection */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -CONFIG.TREE_HEIGHT/2, 0]}>
          <planeGeometry args={[100, 100]} />
          <meshStandardMaterial 
            color="#001a0f"
            roughness={0.1}
            metalness={0.8}
          />
        </mesh>
      </group>

      {/* Post Processing */}
      <EffectComposer disableNormalPass>
        <Bloom 
          luminanceThreshold={0.8} 
          mipmapBlur 
          intensity={1.2} 
          radius={0.6}
        />
        <Vignette eskil={false} offset={0.1} darkness={1.1} />
      </EffectComposer>
      
      {/* Manual orbit controls disabled if using hand gestures, but useful fallback */}
      {handGesture.gesture === "None" && <OrbitControls enablePan={false} maxPolarAngle={Math.PI / 1.8} />}
    </>
  );
};