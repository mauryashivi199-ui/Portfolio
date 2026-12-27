import React, { useEffect, useMemo, useRef, useState, Suspense } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Stars, Float, Text, useGLTF, useAnimations, useTexture } from "@react-three/drei";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import * as THREE from "three";
import { PROJECTS } from "../data/portfolioData.js";
import { beatState } from "../audio/lofi.js";

/* Error boundary so 3D avatar never crashes the scene */
class AvatarErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

/* Smooth scroll-driven mood color palette (subtle nocturnal shift: indigo -> soft red -> green -> yellow -> violet) */
const MOOD_STOPS = [
  { t: 0.0, sky: new THREE.Color("#071026"), seaMid: new THREE.Color("#0f1c45"), fog: new THREE.Color("#070c22"), accent: new THREE.Color("#7fe9d2"), moonTint: new THREE.Color("#e8f3ff") },
  { t: 0.28, sky: new THREE.Color("#1f0c18"), seaMid: new THREE.Color("#2b1222"), fog: new THREE.Color("#170914"), accent: new THREE.Color("#ff8596"), moonTint: new THREE.Color("#ffe6ea") },
  { t: 0.56, sky: new THREE.Color("#0a1e1c"), seaMid: new THREE.Color("#102e29"), fog: new THREE.Color("#071816"), accent: new THREE.Color("#73e8b0"), moonTint: new THREE.Color("#e2fff2") },
  { t: 0.82, sky: new THREE.Color("#1d180a"), seaMid: new THREE.Color("#2b230f"), fog: new THREE.Color("#161208"), accent: new THREE.Color("#f5d76e"), moonTint: new THREE.Color("#fff6db") },
  { t: 1.0, sky: new THREE.Color("#100c26"), seaMid: new THREE.Color("#18153d"), fog: new THREE.Color("#0c091e"), accent: new THREE.Color("#9fd6ff"), moonTint: new THREE.Color("#ebf4ff") }
];

function sampleMood(ratio, out) {
  const s = Math.min(1, Math.max(0, ratio));
  let a = MOOD_STOPS[0];
  let b = MOOD_STOPS[MOOD_STOPS.length - 1];
  for (let i = 0; i < MOOD_STOPS.length - 1; i++) {
    if (s >= MOOD_STOPS[i].t && s <= MOOD_STOPS[i + 1].t) {
      a = MOOD_STOPS[i];
      b = MOOD_STOPS[i + 1];
      break;
    }
  }
  const f = b.t === a.t ? 0 : (s - a.t) / (b.t - a.t);
  out.sky.lerpColors(a.sky, b.sky, f);
  out.seaMid.lerpColors(a.seaMid, b.seaMid, f);
  out.fog.lerpColors(a.fog, b.fog, f);
  out.accent.lerpColors(a.accent, b.accent, f);
  out.moonTint.lerpColors(a.moonTint, b.moonTint, f);
  return out;
}

/* 1. GLSL MOONLIT OCEAN SHADER (subtle scroll color mood) */
function MoonlitOcean({ scrollRatio }) {
  const matRef = useRef();
  const mood = useMemo(() => ({
    sky: new THREE.Color(), seaMid: new THREE.Color(), fog: new THREE.Color(),
    accent: new THREE.Color(), moonTint: new THREE.Color()
  }), []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uBeat: { value: 0 },
      uSeaMid: { value: new THREE.Color("#0f1c45") },
      uFogCol: { value: new THREE.Color("#070c22") },
      uAccent: { value: new THREE.Color("#7fe9d2") },
      uMoonTint: { value: new THREE.Color("#e8f3ff") },
      uCamZ: { value: 8.4 }
    }),
    []
  );

  useFrame((state, delta) => {
    if (matRef.current) {
      sampleMood(scrollRatio, mood);
      matRef.current.uniforms.uTime.value += delta;
      matRef.current.uniforms.uBeat.value = beatState.getPulse();
      matRef.current.uniforms.uSeaMid.value.lerp(mood.seaMid, 0.08);
      matRef.current.uniforms.uFogCol.value.lerp(mood.fog, 0.08);
      matRef.current.uniforms.uAccent.value.lerp(mood.accent, 0.08);
      matRef.current.uniforms.uMoonTint.value.lerp(mood.moonTint, 0.08);
      matRef.current.uniforms.uCamZ.value = state.camera.position.z;
    }
  });

  const vertexShader = `
    uniform float uTime;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying float vWave;
    void main() {
      vUv = uv;
      vec3 pos = position;
      float w1 = sin(pos.x * 0.42 + uTime * 0.95) * 0.12;
      float w2 = cos(pos.y * 0.55 - uTime * 0.72) * 0.09;
      float w3 = sin((pos.x + pos.y) * 0.85 + uTime * 1.2) * 0.04;
      pos.z += w1 + w2 + w3;
      vWave = w1 + w2 + w3;
      vec4 wp = modelMatrix * vec4(pos, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = `
    uniform float uTime;
    uniform float uBeat;
    uniform vec3 uSeaMid;
    uniform vec3 uFogCol;
    uniform vec3 uAccent;
    uniform vec3 uMoonTint;
    uniform float uCamZ;
    varying vec2 vUv;
    varying vec3 vWorldPos;
    varying float vWave;
    void main() {
      vec3 deep = uFogCol * 0.55;
      float relZ = uCamZ - vWorldPos.z;
      float dist = length(vec2(vWorldPos.x, relZ * 0.55)) / 52.0;
      vec3 col = mix(uSeaMid, deep, clamp(dist, 0.0, 1.0));

      // Shimmering moonlight path aligned cleanly right under the centered full moon (x = -0.3)
      float ripple = sin(vWorldPos.z * 2.0 - uTime * 1.9 + sin(vWorldPos.x * 1.0 + uTime * 0.8) * 1.5);
      float moonPath = exp(-pow((vWorldPos.x + 0.3) * 0.22, 2.0));
      float moonGlow = smoothstep(-0.15, 0.95, ripple) * moonPath * smoothstep(2.0, 14.0, relZ) * smoothstep(82.0, 44.0, relZ);
      col += uMoonTint * moonGlow * (0.72 + uBeat * 0.16);

      float crest = smoothstep(0.04, 0.22, vWave);
      col += uAccent * crest * (0.20 + uBeat * 0.08);

      float fog = smoothstep(18.0, 74.0, relZ);
      col = mix(col, uFogCol, fog * 0.65);
      gl_FragColor = vec4(col, 1.0);
    }
  `;

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.0, -32]}>
      <planeGeometry args={[200, 190, 108, 108]} />
      <shaderMaterial ref={matRef} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader} />
    </mesh>
  );
}

/* Procedural realistic full moon texture (maria + craters + soft shading) */
function createMoonTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  // Base bright lunar surface
  const base = ctx.createRadialGradient(size * 0.42, size * 0.38, size * 0.05, size * 0.5, size * 0.5, size * 0.55);
  base.addColorStop(0, "#ffffff");
  base.addColorStop(0.55, "#dfe8f3");
  base.addColorStop(1, "#a7b8cc");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Soft dark lunar maria (seas)
  const maria = [
    [0.34, 0.36, 0.14, 0.2],
    [0.48, 0.30, 0.12, 0.16],
    [0.62, 0.42, 0.15, 0.18],
    [0.30, 0.55, 0.11, 0.15],
    [0.54, 0.60, 0.13, 0.14],
    [0.70, 0.56, 0.08, 0.12]
  ];
  maria.forEach(([mx, my, mr, alpha]) => {
    const g = ctx.createRadialGradient(size * mx, size * my, 0, size * mx, size * my, size * mr);
    g.addColorStop(0, `rgba(92, 108, 134, ${alpha})`);
    g.addColorStop(0.65, `rgba(110, 126, 152, ${alpha * 0.55})`);
    g.addColorStop(1, "rgba(110, 126, 152, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(size * mx, size * my, size * mr, 0, Math.PI * 2);
    ctx.fill();
  });

  // Subtle detailed craters
  for (let i = 0; i < 65; i++) {
    const cx = Math.random() * size;
    const cy = Math.random() * size;
    const cr = 3 + Math.random() * 14;
    ctx.fillStyle = `rgba(120, 135, 160, ${0.08 + Math.random() * 0.12})`;
    ctx.beginPath();
    ctx.arc(cx, cy, cr, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.12 + Math.random() * 0.15})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx - 1, cy - 1, cr * 0.92, Math.PI * 0.8, Math.PI * 1.9);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* Soft radial lunar glow sprite texture */
function createGlowTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  g.addColorStop(0, "rgba(235, 245, 255, 0.72)");
  g.addColorStop(0.28, "rgba(182, 212, 255, 0.34)");
  g.addColorStop(0.58, "rgba(130, 168, 235, 0.12)");
  g.addColorStop(1, "rgba(6, 10, 26, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/* 2. REALISTIC CENTERED FULL MOON (Daljit-style soft photographic maria + bloom halo!) */
function FullMoon({ scrollRatio }) {
  const groupRef = useRef();
  const moonMatRef = useRef();
  const haloMatRef = useRef();
  const moonTex = useMemo(() => createMoonTexture(), []);
  const glowTex = useMemo(() => createGlowTexture(), []);
  const mood = useMemo(() => ({
    sky: new THREE.Color(), seaMid: new THREE.Color(), fog: new THREE.Color(),
    accent: new THREE.Color(), moonTint: new THREE.Color()
  }), []);

  useFrame((state) => {
    sampleMood(scrollRatio, mood);
    if (groupRef.current) {
      // High, clean & centered in the upper sky just above the horizon
      groupRef.current.position.set(0.2, 8.6, state.camera.position.z - 50);
    }
    if (moonMatRef.current) moonMatRef.current.color.lerp(mood.moonTint, 0.08);
    if (haloMatRef.current) haloMatRef.current.color.lerp(mood.moonTint, 0.08);
  });

  return (
    <group ref={groupRef} position={[0.2, 8.6, -42]}>
      {/* Soft luminous bloom sprite behind the moon */}
      <sprite scale={[22, 22, 1]} position={[0, 0, -1]}>
        <spriteMaterial ref={haloMatRef} map={glowTex} color="#dcebff" transparent opacity={0.78} depthWrite={false} fog={false} />
      </sprite>
      {/* Crisp photographic moon disk facing camera */}
      <mesh>
        <circleGeometry args={[3.9, 64]} />
        <meshBasicMaterial ref={moonMatRef} map={moonTex} color="#f5f9ff" fog={false} />
      </mesh>
    </group>
  );
}

/* 2B. LOW-POLY ORIGAMI BIRDS FLYING ACROSS THE MOONLIT SKY */
function OrigamiBird({ startX, startY, offsetZ, speed, scale, phase }) {
  const ref = useRef();
  const leftWing = useRef();
  const rightWing = useRef();

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (!ref.current) return;
    // Loop gently across the sky ahead of the camera
    const span = 34;
    const x = (((startX + t * speed) + span * 0.5) % span) - span * 0.5;
    const y = startY + Math.sin(t * 1.1 + phase) * 0.45;
    const z = state.camera.position.z - offsetZ;
    ref.current.position.set(x, y, z);

    const flap = Math.sin(t * (3.6 + speed * 0.5) + phase) * 0.55;
    if (leftWing.current) leftWing.current.rotation.z = flap;
    if (rightWing.current) rightWing.current.rotation.z = -flap;
  });

  return (
    <group ref={ref} scale={scale} rotation={[0.1, Math.PI * 0.42, 0]}>
      {/* Body dart */}
      <mesh rotation={[0, 0, Math.PI / 2]}>
        <coneGeometry args={[0.1, 0.52, 3]} />
        <meshBasicMaterial color="#e8f1ff" side={THREE.DoubleSide} fog={false} />
      </mesh>
      {/* Left wing */}
      <group ref={leftWing} position={[0, 0, 0]}>
        <mesh position={[-0.28, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              array={new Float32Array([0, 0.16, 0, 0, -0.18, 0, -0.52, -0.05, 0])}
              count={3}
              itemSize={3}
            />
          </bufferGeometry>
          <meshBasicMaterial color="#f2f6ff" side={THREE.DoubleSide} fog={false} />
        </mesh>
      </group>
      {/* Right wing */}
      <group ref={rightWing} position={[0, 0, 0]}>
        <mesh position={[0.28, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              array={new Float32Array([0, 0.16, 0, 0, -0.18, 0, 0.52, -0.05, 0])}
              count={3}
              itemSize={3}
            />
          </bufferGeometry>
          <meshBasicMaterial color="#cfe6ff" side={THREE.DoubleSide} fog={false} />
        </mesh>
      </group>
    </group>
  );
}

function OrigamiBirds() {
  const flock = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => ({
        id: i,
        startX: -14 + i * 2.6,
        startY: 3.8 + (i % 4) * 1.15,
        offsetZ: 22 + (i % 5) * 4.5,
        speed: 0.9 + (i % 3) * 0.35,
        scale: 0.55 + (i % 3) * 0.18,
        phase: i * 0.85
      })),
    []
  );
  return (
    <group>
      {flock.map((b) => (
        <OrigamiBird key={b.id} {...b} />
      ))}
    </group>
  );
}

/* 2C. COMPACT SPARKLING PARTICLE NAME "SHIVI" — ONLY VISIBLE ON ABOUT (never covers the moon!) */
function ParticleName3D({ showAbout }) {
  const ptsRef = useRef();

  const { geometry, basePositions } = useMemo(() => {
    const canvas = document.createElement("canvas");
    const cw = 600;
    const ch = 150;
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, cw, ch);
    ctx.fillStyle = "#ffffff";
    ctx.font = "800 112px 'Inter', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("SHIVI", cw / 2, ch / 2);

    const img = ctx.getImageData(0, 0, cw, ch).data;
    const pos = [];
    const col = [];
    const palette = [
      new THREE.Color("#7fe9d2"),
      new THREE.Color("#9fd6ff"),
      new THREE.Color("#7d7bff"),
      new THREE.Color("#ff7ab0"),
      new THREE.Color("#ffd27a")
    ];

    const step = 6;
    for (let y = 0; y < ch; y += step) {
      for (let x = 0; x < cw; x += step) {
        const idx = (y * cw + x) * 4;
        if (img[idx + 3] > 140) {
          const px = (x - cw / 2) * 0.0115;
          const py = (ch / 2 - y) * 0.0115;
          const pz = (Math.random() - 0.5) * 0.2;
          pos.push(px, py, pz);
          const c = palette[Math.floor((x / cw) * palette.length + Math.random() * 1.4) % palette.length];
          col.push(c.r, c.g, c.b);
        }
      }
    }

    const geo = new THREE.BufferGeometry();
    const posArr = new Float32Array(pos);
    geo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(col), 3));
    return { geometry: geo, basePositions: posArr.slice() };
  }, []);

  useFrame((state) => {
    if (!ptsRef.current) return;
    const t = state.clock.elapsedTime;
    // Positioned cleanly on the right above the dancer, well away from the centered moon
    ptsRef.current.position.set(3.2, 3.6, state.camera.position.z - 16.5);

    const mat = ptsRef.current.material;
    // STRICTLY hidden unless About is open!
    const targetOp = showAbout ? 0.95 : 0.0;
    mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOp, 0.12);
    ptsRef.current.visible = mat.opacity > 0.01;

    if (ptsRef.current.visible) {
      const attr = ptsRef.current.geometry.attributes.position;
      for (let i = 0; i < attr.count; i++) {
        const ix = i * 3;
        attr.array[ix + 2] = basePositions[ix + 2] + Math.sin(t * 1.4 + basePositions[ix] * 0.9) * 0.06;
      }
      attr.needsUpdate = true;
    }
  });

  return (
    <points ref={ptsRef} geometry={geometry} position={[3.2, 3.6, -8]} visible={false}>
      <pointsMaterial
        vertexColors
        size={0.115}
        transparent
        opacity={0}
        sizeAttenuation
        depthWrite={false}
        fog={false}
      />
    </points>
  );
}

/* 3. BUILT-IN STYLIZED DANCING AVATAR (fallback only) */
function StylizedAvatar({ danceBoost }) {
  const group = useRef();
  const leftArm = useRef();
  const rightArm = useRef();
  const head = useRef();

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const pulse = beatState.getPulse();
    const speed = danceBoost ? 7.5 : beatState.playing ? 5.2 : 2.6;
    if (group.current) {
      group.current.position.y = Math.abs(Math.sin(t * speed)) * (danceBoost ? 0.22 : 0.08 + pulse * 0.1) + 0.08;
      group.current.rotation.z = Math.sin(t * speed * 0.5) * (danceBoost ? 0.09 : 0.03 + pulse * 0.04);
    }
    if (head.current) head.current.rotation.y = Math.sin(t * speed * 0.5) * 0.24;
    if (rightArm.current) rightArm.current.rotation.z = danceBoost ? -2.2 + Math.sin(t * 10) * 0.45 : -0.4 + Math.sin(t * 2.4) * 0.2;
    if (leftArm.current) leftArm.current.rotation.z = danceBoost ? 2.1 + Math.cos(t * 10) * 0.45 : 0.4 + Math.cos(t * 2.4) * 0.2;
  });

  return (
    <group ref={group}>
      <group ref={head} position={[0, 2.52, 0]}>
        <mesh><sphereGeometry args={[0.33, 24, 24]} /><meshStandardMaterial color="#f1c29e" roughness={0.45} /></mesh>
        <mesh position={[0, 0.1, -0.06]}><sphereGeometry args={[0.34, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.62]} /><meshStandardMaterial color="#1d1f35" /></mesh>
        <mesh position={[-0.31, 0.26, -0.05]}><sphereGeometry args={[0.14, 16, 16]} /><meshStandardMaterial color="#1d1f35" /></mesh>
        <mesh position={[0.31, 0.26, -0.05]}><sphereGeometry args={[0.14, 16, 16]} /><meshStandardMaterial color="#1d1f35" /></mesh>
        <mesh position={[0, 0.08, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.36, 0.032, 12, 32, Math.PI]} />
          <meshStandardMaterial color="#7fe9d2" emissive="#7fe9d2" emissiveIntensity={0.8} />
        </mesh>
        <mesh position={[0, 0.02, 0.29]}>
          <boxGeometry args={[0.42, 0.11, 0.07]} />
          <meshStandardMaterial color="#ff7ab0" emissive="#ff7ab0" emissiveIntensity={1.1} />
        </mesh>
      </group>
      <mesh position={[0, 1.72, 0]}><cylinderGeometry args={[0.28, 0.22, 0.88, 24]} /><meshStandardMaterial color="#252c4a" /></mesh>
      <group ref={leftArm} position={[-0.36, 2.02, 0]}><mesh position={[0, -0.34, 0]}><capsuleGeometry args={[0.085, 0.56, 8, 16]} /><meshStandardMaterial color="#f1c29e" /></mesh></group>
      <group ref={rightArm} position={[0.36, 2.02, 0]}><mesh position={[0, -0.34, 0]}><capsuleGeometry args={[0.085, 0.56, 8, 16]} /><meshStandardMaterial color="#f1c29e" /></mesh></group>
      <mesh position={[-0.14, 0.78, 0]}><cylinderGeometry args={[0.12, 0.17, 1.05, 18]} /><meshStandardMaterial color="#e8d05a" /></mesh>
      <mesh position={[0.14, 0.78, 0]}><cylinderGeometry args={[0.12, 0.17, 1.05, 18]} /><meshStandardMaterial color="#e8d05a" /></mesh>
      <mesh position={[-0.14, 0.14, 0.08]}><boxGeometry args={[0.2, 0.14, 0.34]} /><meshStandardMaterial color="#f2f6ff" /></mesh>
      <mesh position={[0.14, 0.14, 0.08]}><boxGeometry args={[0.2, 0.14, 0.34]} /><meshStandardMaterial color="#f2f6ff" /></mesh>
    </group>
  );
}

/* 4. REAL TEXTURED MIXAMO CHARACTER (character.fbx) + HIP HOP DANCE ANIMATION (avatar.fbx) */
function FBXAvatar({ url, animUrl, danceBoost }) {
  const charFbx = useLoader(FBXLoader, url);
  const animFbx = useLoader(FBXLoader, animUrl);
  const mixerRef = useRef(null);

  useEffect(() => {
    if (!charFbx) return undefined;

    // Keep ALL original embedded dress/skin/hair textures intact, brightened warmly so face & outfit pop clearly at night
    charFbx.traverse((child) => {
      if (child.isMesh || child.isSkinnedMesh) {
        child.frustumCulled = false;
        child.castShadow = true;
        child.receiveShadow = true;
        const mats = Array.isArray(child.material) ? child.material : [child.material];
        mats.forEach((m) => {
          if (!m) return;
          m.side = THREE.DoubleSide;
          if (m.transparent && m.alphaTest === 0) m.alphaTest = 0.08;
          // Brighter, warmer skin/face illumination so she looks radiant under moonlight
          if (m.color) m.color.multiplyScalar(1.22);
          if (m.emissive) {
            m.emissive.set("#3a2a24");
            m.emissiveIntensity = 0.24;
          }
          if (typeof m.roughness === "number") m.roughness = Math.min(m.roughness, 0.55);
          m.needsUpdate = true;
        });
      }
    });

    // Safe local-space normalization so her feet stand EXACTLY on the center of the glowing circle stand!
    charFbx.position.set(0, 0, 0);
    charFbx.rotation.set(0, 0, 0);
    charFbx.scale.setScalar(1);
    charFbx.updateMatrixWorld(true);

    // Measure local geometry bounds cleanly by temporarily detaching parent matrix influence
    const prevParent = charFbx.parent;
    const rawBox = new THREE.Box3().setFromObject(charFbx);
    const parentWorld = new THREE.Vector3();
    if (prevParent) prevParent.getWorldPosition(parentWorld);

    const size = new THREE.Vector3();
    rawBox.getSize(size);
    const scale = size.y > 0.001 ? 3.15 / size.y : 0.018;
    charFbx.scale.setScalar(scale);

    charFbx.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(charFbx);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);

    // Convert world-space offset back into local space of spinRef so she sits dead-center on y = 0.08
    charFbx.position.set(
      -(center.x - parentWorld.x),
      0.08 - (scaledBox.min.y - parentWorld.y),
      -(center.z - parentWorld.z)
    );

    // Apply Hip_Hop_Dancing clip from animFbx (fallback to charFbx's own clip if present)
    const sourceClip =
      (animFbx?.animations && animFbx.animations.length > 0 ? animFbx.animations[0] : null) ||
      (charFbx.animations && charFbx.animations.length > 0 ? charFbx.animations[0] : null);

    if (sourceClip) {
      const mixer = new THREE.AnimationMixer(charFbx);
      mixerRef.current = mixer;
      const clip = sourceClip.clone();
      // Remove horizontal (X/Z) root-motion drift from Hips so she dances RIGHT IN PLACE on her floor!
      clip.tracks.forEach((track) => {
        if (track.name.toLowerCase().includes("hips.position")) {
          const vals = track.values;
          const x0 = vals[0];
          const z0 = vals[2];
          for (let i = 0; i < vals.length; i += 3) {
            vals[i] = x0;
            vals[i + 2] = z0;
          }
        }
      });
      const action = mixer.clipAction(clip);
      action.reset().play();
      mixer.update(0.01);
      return () => {
        mixer.stopAllAction();
        mixer.uncacheRoot(charFbx);
        mixerRef.current = null;
      };
    }
    return undefined;
  }, [charFbx, animFbx]);

  useFrame((_, delta) => {
    if (mixerRef.current) {
      // Smooth expressive 3D dance right on the glowing stand (faster on double-tap)
      mixerRef.current.timeScale = danceBoost ? 1.25 : 0.72;
      mixerRef.current.update(delta);
    }
  });

  return <primitive object={charFbx} />;
}

/* Optional GLB avatar loader */
function GLBAvatar({ url }) {
  const { scene, animations } = useGLTF(url);
  const { actions } = useAnimations(animations, scene);
  useEffect(() => {
    const first = Object.values(actions || {})[0];
    if (first) first.reset().fadeIn(0.4).play();
  }, [actions]);
  return <primitive object={scene} scale={1.55} />;
}

/* 5. WIDE CLEAR WINDING ROAD (x: ±1.4) + PROJECT SCREENS SAFELY FAR TO THE SIDES (x: ±7.2 — ZERO clipping!) */
export const ROAD_WAYPOINTS = [
  new THREE.Vector3(1.4, -1.45, -1.4),
  new THREE.Vector3(-1.3, -1.45, -10.5),
  new THREE.Vector3(1.4, -1.45, -18.0),
  new THREE.Vector3(-1.4, -1.45, -25.5),
  new THREE.Vector3(1.3, -1.45, -33.0),
  new THREE.Vector3(-1.3, -1.45, -40.5),
  new THREE.Vector3(1.2, -1.45, -48.0),
  new THREE.Vector3(0.0, -1.45, -55.0)
];

// Each project screen stands cleanly like a gallery billboard FAR off the left/right side of the road
export const PROJECT_NODES = [
  new THREE.Vector3(-7.2, 0.95, -10.5),
  new THREE.Vector3(7.2, 1.0, -18.0),
  new THREE.Vector3(-7.2, 1.0, -25.5),
  new THREE.Vector3(7.2, 0.95, -33.0),
  new THREE.Vector3(-7.2, 1.05, -40.5),
  new THREE.Vector3(7.2, 0.95, -48.0),
  new THREE.Vector3(-6.8, 1.05, -55.0)
];

const ROAD_CURVE = new THREE.CatmullRomCurve3(ROAD_WAYPOINTS, false, "catmullrom", 0.45);

/* 6. WIREFRAME PEDESTAL + DANCER RIDING ALONG THE WINDING CURVED ROAD ON SCROLL */
function StagePedestal({ modelType, onTap, danceBoost, scrollRatio }) {
  const rootRef = useRef();
  const spinRef = useRef();
  const textRingRef = useRef();
  const ringGlowRef = useRef();
  const followLightRef = useRef();
  const dragRef = useRef({ down: false, lastX: 0, vel: 0 });
  const curvePt = useMemo(() => new THREE.Vector3(), []);
  const tangent = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    // Follow the exact same winding (tedha-medha) road curve as you scroll!
    if (rootRef.current) {
      const s = Math.min(0.999, Math.max(0, scrollRatio));
      ROAD_CURVE.getPointAt(s, curvePt);
      ROAD_CURVE.getTangentAt(s, tangent);

      // Stand sits directly on top of the winding glowing road
      rootRef.current.position.x = THREE.MathUtils.lerp(rootRef.current.position.x, curvePt.x, 0.08);
      rootRef.current.position.y = -1.62;
      rootRef.current.position.z = THREE.MathUtils.lerp(rootRef.current.position.z, curvePt.z, 0.08);

      // Gently turn to face slightly along the road curve direction
      const targetYaw = Math.atan2(tangent.x, -tangent.z) * 0.35;
      rootRef.current.rotation.y = THREE.MathUtils.lerp(rootRef.current.rotation.y, targetYaw, 0.06);

      if (followLightRef.current) {
        followLightRef.current.position.set(rootRef.current.position.x, 2.35, rootRef.current.position.z + 3.0);
      }
    }

    // Full 360° smooth 3D dance spin all the way around (front -> side -> back -> side!)
    if (spinRef.current && !dragRef.current.down) {
      const spinSpeed = danceBoost ? 1.85 : 0.72;
      spinRef.current.rotation.y += delta * spinSpeed + dragRef.current.vel;
      dragRef.current.vel *= 0.9;
    }
    if (textRingRef.current) textRingRef.current.rotation.y -= delta * (danceBoost ? 0.55 : 0.18);
  });

  return (
    <>
      <pointLight ref={followLightRef} intensity={6.2} color="#fff4ea" distance={16} />
      <group
        ref={rootRef}
        position={[2.45, -1.6, -0.8]}
        onDoubleClick={(e) => { e.stopPropagation(); onTap?.(); }}
        onPointerDown={(e) => { dragRef.current.down = true; dragRef.current.lastX = e.clientX; }}
        onPointerUp={() => { dragRef.current.down = false; }}
        onPointerLeave={() => { dragRef.current.down = false; }}
        onPointerMove={(e) => {
          if (!dragRef.current.down || !spinRef.current) return;
          const dx = e.clientX - dragRef.current.lastX;
          dragRef.current.lastX = e.clientX;
          spinRef.current.rotation.y += dx * 0.012;
          dragRef.current.vel = dx * 0.002;
        }}
      >
        <mesh position={[0, -0.05, 0]}>
          <cylinderGeometry args={[1.65, 1.95, 0.26, 36, 2, true]} />
          <meshBasicMaterial color="#7fe9d2" wireframe transparent opacity={0.55} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
          <ringGeometry args={[1.15, 1.68, 48]} />
          <meshBasicMaterial color="#7fe9d2" transparent opacity={0.38} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={ringGlowRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]}>
          <ringGeometry args={[1.82, 1.94, 64]} />
          <meshBasicMaterial color="#9fd6ff" transparent opacity={0.78} side={THREE.DoubleSide} />
        </mesh>

        <group ref={spinRef}>
          {modelType === "fbx" ? (
            <AvatarErrorBoundary fallback={<StylizedAvatar danceBoost={danceBoost} />}>
              <Suspense fallback={<StylizedAvatar danceBoost={danceBoost} />}>
                <FBXAvatar url="/models/character.fbx" animUrl="/models/avatar.fbx" danceBoost={danceBoost} />
              </Suspense>
            </AvatarErrorBoundary>
          ) : modelType === "glb" ? (
            <AvatarErrorBoundary fallback={<StylizedAvatar danceBoost={danceBoost} />}>
              <Suspense fallback={<StylizedAvatar danceBoost={danceBoost} />}>
                <GLBAvatar url="/models/avatar.glb" />
              </Suspense>
            </AvatarErrorBoundary>
          ) : (
            <StylizedAvatar danceBoost={danceBoost} />
          )}
        </group>

        <group ref={textRingRef} position={[0, 0.45, 0]}>
          {[
            { text: "<DevOps />", angle: 0, color: "#7fe9d2" },
            { text: "deploy()", angle: Math.PI * 0.5, color: "#ff7ab0" },
            { text: "kubectl", angle: Math.PI, color: "#9fd6ff" },
            { text: "CI/CD", angle: Math.PI * 1.5, color: "#ffd27a" }
          ].map((item) => (
            <Text
              key={item.text}
              position={[Math.sin(item.angle) * 2.15, 0, Math.cos(item.angle) * 2.15]}
              rotation={[0, item.angle, 0]}
              fontSize={0.21}
              color={item.color}
              anchorX="center"
              anchorY="middle"
            >
              {item.text}
            </Text>
          ))}
        </group>
      </group>
    </>
  );
}

/* 7. FLOATING 3D PROJECT SCREENS + GLOWING ROAD/THREAD */
function ProjectScreen({ project, position, index, onSelect }) {
  const tex = useTexture(project.img);
  const rotY = index % 2 === 0 ? 0.28 : -0.28;
  return (
    <group
      position={position}
      rotation={[0, rotY, 0]}
      onClick={(e) => { e.stopPropagation(); onSelect?.(index); }}
      onPointerOver={() => { document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = "auto"; }}
    >
      <mesh position={[0, 0, -0.06]}>
        <planeGeometry args={[3.75, 2.38]} />
        <meshBasicMaterial color={project.accent} transparent opacity={0.48} />
      </mesh>
      <mesh>
        <planeGeometry args={[3.55, 2.2]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
      <Text position={[0, -1.42, 0]} fontSize={0.23} color="#f2f6ff" anchorX="center" anchorY="middle">
        {`${index + 1}. ${project.title}`}
      </Text>
    </group>
  );
}

function GlowingProjectThread({ onSelectProject, scrollRatio }) {
  // 3 sleek parallel fiber-optic strands forming the clear winding road highway
  const strands = useMemo(() => {
    const offsets = [
      { dx: -0.26, dy: -0.02, r: 0.026, col: "#9fd6ff", op: 0.6 },
      { dx: 0.0, dy: 0.0, r: 0.044, col: "#7fe9d2", op: 0.86 },
      { dx: 0.26, dy: 0.02, r: 0.024, col: "#ff8596", op: 0.55 }
    ];
    return offsets.map((o) => {
      const pts = ROAD_WAYPOINTS.map((n) => new THREE.Vector3(n.x + o.dx, n.y + o.dy, n.z));
      const c = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.45);
      return { ...o, geo: new THREE.TubeGeometry(c, 200, o.r, 8, false) };
    });
  }, []);

  // Fine glowing tether threads branching from each ROAD WAYPOINT out to the 4 corners of each side-mounted project screen
  const tethers = useMemo(() => {
    const list = [];
    PROJECT_NODES.forEach((screenPos, i) => {
      const anchor = ROAD_WAYPOINTS[i + 1] || ROAD_WAYPOINTS[ROAD_WAYPOINTS.length - 1];
      const sx = screenPos.x;
      const sy = screenPos.y + 0.1;
      const sz = screenPos.z;
      const corners = [
        new THREE.Vector3(sx - 1.78, sy + 1.1, sz),
        new THREE.Vector3(sx + 1.78, sy + 1.1, sz),
        new THREE.Vector3(sx - 1.78, sy - 1.1, sz),
        new THREE.Vector3(sx + 1.78, sy - 1.1, sz)
      ];
      corners.forEach((corner) => {
        const mid = anchor.clone().lerp(corner, 0.5);
        mid.y += 0.35;
        const c = new THREE.CatmullRomCurve3([anchor, mid, corner]);
        list.push({ key: `${i}-${corner.x}-${corner.y}`, geo: new THREE.TubeGeometry(c, 20, 0.013, 6, false) });
      });
    });
    return list;
  }, []);

  const sparkRef = useRef();

  useFrame(() => {
    if (sparkRef.current) {
      const s = Math.min(0.999, Math.max(0, scrollRatio));
      sparkRef.current.position.copy(ROAD_CURVE.getPointAt(s));
    }
  });

  return (
    <group>
      {strands.map((st, idx) => (
        <mesh key={idx} geometry={st.geo}>
          <meshBasicMaterial color={st.col} transparent opacity={st.op} />
        </mesh>
      ))}
      {tethers.map((t) => (
        <mesh key={t.key} geometry={t.geo}>
          <meshBasicMaterial color="#cde8ff" transparent opacity={0.28} />
        </mesh>
      ))}
      <mesh ref={sparkRef}>
        <sphereGeometry args={[0.18, 16, 16]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {PROJECTS.map((project, i) => (
        <group key={project.id}>
          <mesh position={ROAD_WAYPOINTS[i + 1]}>
            <sphereGeometry args={[0.14, 16, 16]} />
            <meshBasicMaterial color={project.accent} />
          </mesh>
          <Suspense fallback={null}>
            <ProjectScreen
              project={project}
              position={[PROJECT_NODES[i].x, PROJECT_NODES[i].y + 0.1, PROJECT_NODES[i].z]}
              index={i}
              onSelect={onSelectProject}
            />
          </Suspense>
        </group>
      ))}
    </group>
  );
}

/* 7. RICH ANIMATED 3D CODE SYMBOLS, ASSIGNMENTS & FLOATING SNIPPETS */
function FloatingGlyphs() {
  const groupRef = useRef();
  const symbols = useMemo(
    () => [
      { t: "{ }", p: [-4.6, 2.3, -6.5], c: "#7fe9d2", s: 0.68 },
      { t: "</>", p: [5.4, 3.1, -8.2], c: "#7fd4ff", s: 0.62 },
      { t: "=>", p: [-2.8, -0.2, -5.2], c: "#ff7ab0", s: 0.6 },
      { t: "&&", p: [4.2, 0.5, -11.6], c: "#8ff0c4", s: 0.56 },
      { t: "[ ]", p: [-1.2, 3.4, -14.0], c: "#ffd27a", s: 0.65 },
      { t: ";", p: [-5.4, 0.7, -12.2], c: "#a78bfa", s: 0.8 },
      { t: "$", p: [5.0, 2.4, -16.5], c: "#7fe9d2", s: 0.72 },
      { t: "@", p: [-4.8, 2.9, -19.0], c: "#ff7ab0", s: 0.64 },
      { t: "#", p: [3.4, 3.3, -21.5], c: "#ffd27a", s: 0.62 },
      { t: "%", p: [-3.2, 0.2, -23.5], c: "#7fd4ff", s: 0.6 },
      { t: "^", p: [4.8, 1.4, -25.0], c: "#a78bfa", s: 0.72 },
      { t: "*", p: [-5.2, 1.8, -27.5], c: "#8ff0c4", s: 0.85 },
      { t: "&", p: [2.8, 3.5, -29.0], c: "#ff7ab0", s: 0.68 },
      { t: "||", p: [-1.8, 3.1, -32.0], c: "#7fe9d2", s: 0.58 },
      { t: "()", p: [4.5, 2.2, -34.5], c: "#ffd27a", s: 0.62 },
      { t: "!= ", p: [-4.4, 2.6, -37.0], c: "#7fd4ff", s: 0.54 },
      { t: "===", p: [3.2, 0.4, -39.5], c: "#ff7ab0", s: 0.48 },
      { t: "++", p: [-2.6, 3.4, -42.0], c: "#8ff0c4", s: 0.58 },
      { t: "git", p: [2.2, 3.0, -24.0], c: "#7fd4ff", s: 0.5 },
      { t: "k8s", p: [-2.5, 2.8, -30.0], c: "#7fe9d2", s: 0.5 },
      { t: "aws", p: [4.1, 3.0, -18.0], c: "#ffd27a", s: 0.48 },
      { t: "rag", p: [-4.0, 0.1, -35.5], c: "#a78bfa", s: 0.5 }
    ],
    []
  );

  const snippets = useMemo(
    () => [
      { t: "const shivangi = cloud + ai;", p: [-5.6, 1.8, -8.8], r: 0.25, c: "#7fe9d2" },
      { t: "deploy().then(() => ship())", p: [5.4, 2.1, -14.2], r: -0.28, c: "#ffd27a" },
      { t: "kubectl apply -f prod.yaml", p: [-5.2, 2.4, -22.5], r: 0.22, c: "#7fd4ff" },
      { t: "while (music) dance(beat)", p: [5.2, 1.7, -28.8], r: -0.24, c: "#ff7ab0" },
      { t: "terraform apply --auto-approve", p: [-5.0, 2.2, -36.2], r: 0.2, c: "#8ff0c4" },
      { t: "export default Engineer;", p: [4.8, 2.5, -42.5], r: -0.22, c: "#a78bfa" }
    ],
    []
  );

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.children.forEach((child, i) => {
        child.rotation.y = Math.sin(t * 0.15 + i) * 0.08;
        child.rotation.z = Math.cos(t * 0.12 + i * 0.7) * 0.03;
      });
    }
  });

  return (
    <group ref={groupRef}>
      {symbols.map((item, i) => (
        <Float key={item.t + i} speed={0.35 + (i % 3) * 0.08} rotationIntensity={0.14} floatIntensity={0.28}>
          <Text position={item.p} fontSize={item.s} color={item.c} anchorX="center" anchorY="middle">
            {item.t}
          </Text>
        </Float>
      ))}
      {snippets.map((sn, i) => (
        <Float key={sn.t} speed={0.28 + (i % 2) * 0.06} rotationIntensity={0.04} floatIntensity={0.18}>
          <Text
            position={sn.p}
            rotation={[0, sn.r, 0]}
            fontSize={0.25}
            color={sn.c}
            anchorX="center"
            anchorY="middle"
            fillOpacity={0.85}
          >
            {sn.t}
          </Text>
        </Float>
      ))}
    </group>
  );
}

/* 8. WINDING SCROLL-FOLLOW CAMERA RIG (curves smoothly left/right along the road!) */
function CameraRig({ scrollRatio }) {
  const { camera } = useThree();
  const roadPt = useMemo(() => new THREE.Vector3(), []);
  const lookAhead = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const s = Math.min(0.999, Math.max(0, scrollRatio));
    ROAD_CURVE.getPointAt(s, roadPt);
    ROAD_CURVE.getPointAt(Math.min(0.999, s + 0.09), lookAhead);

    // Camera glides along the winding curve behind the avatar at a steady comfortable distance
    const targetX = roadPt.x * 0.58;
    const targetY = 1.38;
    const targetZ = roadPt.z + 9.2;

    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, 0.08);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, 0.08);
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, 0.08);
    camera.lookAt(lookAhead.x * 0.52, 0.3, lookAhead.z - 2.2);
  });
  return null;
}

/* 9. SCROLL-DRIVEN SKY, FOG & SCENE MOOD CONTROLLER */
function MoodController({ scrollRatio }) {
  const { scene } = useThree();
  const mood = useMemo(() => ({
    sky: new THREE.Color(), seaMid: new THREE.Color(), fog: new THREE.Color(),
    accent: new THREE.Color(), moonTint: new THREE.Color()
  }), []);

  useFrame(() => {
    sampleMood(scrollRatio, mood);
    if (scene.background && scene.background.isColor) {
      scene.background.lerp(mood.sky, 0.08);
    }
    if (scene.fog && scene.fog.color) {
      scene.fog.color.lerp(mood.fog, 0.08);
    }
  });
  return null;
}

/* 10. EXPORTED 3D SCENE */
export default function MoonlitWorld({ scrollRatio, onAvatarTap, danceBoost, onSelectProject, showAbout }) {
  const [modelType, setModelType] = useState("fbx");

  useEffect(() => {
    let active = true;
    async function detect() {
      try {
        const fbxRes = await fetch("/models/avatar.fbx", { method: "HEAD" });
        if (fbxRes.ok && !(fbxRes.headers.get("content-type") || "").includes("text/html")) {
          if (active) setModelType("fbx");
          return;
        }
      } catch {}
      try {
        const glbRes = await fetch("/models/avatar.glb", { method: "HEAD" });
        if (glbRes.ok && !(glbRes.headers.get("content-type") || "").includes("text/html")) {
          if (active) setModelType("glb");
          return;
        }
      } catch {}
      if (active) setModelType("stylized");
    }
    detect();
    return () => { active = false; };
  }, []);

  return (
    <div className="world-3d" aria-hidden="true">
      <Canvas camera={{ position: [0, 1.25, 8.4], fov: 46 }} dpr={[1, 2]}>
        <color attach="background" args={["#071026"]} />
        <fogExp2 attach="fog" args={["#070c22", 0.018]} />
        <MoodController scrollRatio={scrollRatio} />
        <ambientLight intensity={1.15} color="#e2efff" />
        <directionalLight position={[-3, 10, 6]} intensity={2.3} color="#ffffff" />
        <directionalLight position={[-4, 3, -3]} intensity={1.15} color="#7fe9d2" />
        <pointLight position={[2.6, 1.5, 0.4]} intensity={3.2} color="#7fe9d2" distance={15} />
        <pointLight position={[-2.2, 4.5, -6.5]} intensity={1.9} color="#ff99aa" distance={18} />

        <Stars radius={90} depth={55} count={2800} factor={3.5} saturation={0.35} fade speed={0.5} />
        <FullMoon scrollRatio={scrollRatio} />
        <ParticleName3D showAbout={showAbout} />
        <OrigamiBirds />
        <MoonlitOcean scrollRatio={scrollRatio} />
        <FloatingGlyphs />
        <GlowingProjectThread onSelectProject={onSelectProject} scrollRatio={scrollRatio} />
        <StagePedestal modelType={modelType} onTap={onAvatarTap} danceBoost={danceBoost} scrollRatio={scrollRatio} />
        <CameraRig scrollRatio={scrollRatio} />
      </Canvas>
    </div>
  );
}
