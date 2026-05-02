/**
 * HeroScene
 *
 * Interactive 3D scene rendered behind the landing hero. A wireframe
 * icosahedron rotates slowly and gently follows the cursor while a
 * field of soft particles drifts in the background. Around the central
 * shape, several smaller orbs orbit on independent paths to add depth
 * and motion. The colors are pulled from the active theme so the scene
 * always matches the rest of the page.
 */

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, Points, PointMaterial } from "@react-three/drei";
import * as THREE from "three";

/** Resolve a CSS variable from `:root` and turn it into an HSL color string. */
function readCssHsl(variableName: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(variableName)
    .trim();
  return value ? `hsl(${value})` : fallback;
}

/**
 * Tracks the active theme's primary color so all 3D materials stay in
 * sync with the chosen palette.
 */
function useThemeColors() {
  const [colors, setColors] = useState(() => ({
    primary: readCssHsl("--primary", "hsl(168 76% 42%)"),
    glow: readCssHsl("--primary-glow", "hsl(168 76% 55%)"),
  }));

  useEffect(() => {
    // Re-read whenever the theme attribute on <html> changes.
    const observer = new MutationObserver(() => {
      setColors({
        primary: readCssHsl("--primary", "hsl(168 76% 42%)"),
        glow: readCssHsl("--primary-glow", "hsl(168 76% 55%)"),
      });
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class"],
    });
    return () => observer.disconnect();
  }, []);

  return colors;
}

/** Generate a randomised cloud of points within a sphere. */
function useStarField(count: number, radius: number) {
  return useMemo(() => {
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      // Random direction with random radius produces a uniform sphere fill.
      const r = Math.cbrt(Math.random()) * radius;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    return positions;
  }, [count, radius]);
}

/** Slowly drifting particle background. */
function StarField() {
  const ref = useRef<THREE.Points>(null);
  const positions = useStarField(900, 6);
  const { glow } = useThemeColors();

  useFrame((_, delta) => {
    if (!ref.current) return;
    ref.current.rotation.y += delta * 0.04;
    ref.current.rotation.x += delta * 0.015;
  });

  return (
    <Points ref={ref} positions={positions} stride={3} frustumCulled>
      <PointMaterial
        transparent
        color={glow}
        size={0.025}
        sizeAttenuation
        depthWrite={false}
        opacity={0.7}
      />
    </Points>
  );
}

/** The main rotating wireframe knot in the center of the hero. */
function NeuralKnot() {
  const meshRef = useRef<THREE.Mesh>(null);
  const { primary, glow } = useThemeColors();

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    meshRef.current.rotation.x += delta * 0.18;
    meshRef.current.rotation.y += delta * 0.22;
    // Gentle parallax response to pointer position.
    const { x, y } = state.pointer;
    meshRef.current.rotation.x += y * delta * 0.4;
    meshRef.current.rotation.y += x * delta * 0.4;
  });

  return (
    <Float speed={1.3} rotationIntensity={0.4} floatIntensity={1}>
      <mesh ref={meshRef} scale={1.4}>
        <icosahedronGeometry args={[1.2, 1]} />
        <meshStandardMaterial
          color={primary}
          emissive={primary}
          emissiveIntensity={0.6}
          metalness={0.55}
          roughness={0.18}
          wireframe
        />
      </mesh>
      {/* Solid inner core to give the wireframe a sense of depth. */}
      <mesh scale={0.9}>
        <icosahedronGeometry args={[1.2, 0]} />
        <meshStandardMaterial
          color="#0a0a0a"
          emissive={glow}
          emissiveIntensity={0.25}
          transparent
          opacity={0.55}
        />
      </mesh>
    </Float>
  );
}

/**
 * Small glowing orb that orbits around the central knot. Each orb is
 * given a unique radius, speed and vertical offset so the cluster
 * feels organic instead of mechanical.
 */
function OrbitingOrb({
  radius,
  speed,
  height,
  size,
  phase,
}: {
  radius: number;
  speed: number;
  height: number;
  size: number;
  phase: number;
}) {
  const ref = useRef<THREE.Mesh>(null);
  const { glow } = useThemeColors();

  useFrame((state) => {
    if (!ref.current) return;
    const t = state.clock.getElapsedTime() * speed + phase;
    ref.current.position.x = Math.cos(t) * radius;
    ref.current.position.z = Math.sin(t) * radius;
    ref.current.position.y = Math.sin(t * 1.2) * height;
  });

  return (
    <mesh ref={ref}>
      <sphereGeometry args={[size, 24, 24]} />
      <meshStandardMaterial
        color={glow}
        emissive={glow}
        emissiveIntensity={1.4}
        toneMapped={false}
      />
    </mesh>
  );
}

export function HeroScene() {
  const { primary, glow } = useThemeColors();
  return (
    <div className="pointer-events-none absolute inset-0">
      <Canvas
        camera={{ position: [0, 0, 5], fov: 60 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
      >
        <ambientLight intensity={0.4} />
        <pointLight position={[5, 5, 5]} intensity={1.2} color={glow} />
        <pointLight position={[-5, -3, -2]} intensity={0.6} color={primary} />
        <Suspense fallback={null}>
          <StarField />
          <NeuralKnot />
          {/* Orbiting accent orbs on a few independent paths. */}
          <OrbitingOrb radius={2.6} speed={0.4} height={0.4} size={0.07} phase={0} />
          <OrbitingOrb radius={3.2} speed={0.27} height={0.6} size={0.05} phase={1.4} />
          <OrbitingOrb radius={2.2} speed={0.55} height={0.3} size={0.06} phase={2.8} />
          <OrbitingOrb radius={3.6} speed={0.18} height={0.7} size={0.08} phase={4.1} />
        </Suspense>
      </Canvas>
    </div>
  );
}