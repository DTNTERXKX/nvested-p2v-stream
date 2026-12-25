"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

interface RunwayStage3DProps {
  /** Incremented whenever the user manually triggers a camera strobe flash */
  flashPulse?: number;
  /** Called whenever a natural paparazzi strobe fires on the catwalk */
  onStrobe?: () => void;
  /** Which look index (0..3) is highlighted */
  activeLookIndex?: number;
}

const LOOK_TEXTURES = [
  "/showcase/b2b-crosswalk-stride.jpg",
  "/showcase/b2b-studio-strobe.jpg",
  "/showcase/b2b-macro-texture.jpg",
  "/showcase/b2b-3hook-matrix.jpg"
];

/**
 * Live-action Three.js Paris Fashion Week catwalk & upscale photo studio stage.
 * - Mirrored obsidian catwalk with recessed champagne-gold LED strip rails
 * - Overhead architectural lighting trusses with sweeping volumetric spotlight cones
 * - Centerpiece live-action VideoTexture monolith playing /media/hero-sizzle.mp4
 * - 4 floating editorial 3D lookbook frames gliding down the runway flanks
 * - Real front-row paparazzi strobe flashes (PointLights + radial flare sprites)
 * - Smooth front-row mouse parallax & subtle breathing camera motion
 */
export default function RunwayStage3D({
  flashPulse = 0,
  onStrobe,
  activeLookIndex = 0
}: RunwayStage3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const flashTriggerRef = useRef<() => void>(() => {});
  const activeLookRef = useRef(activeLookIndex);
  const onStrobeRef = useRef(onStrobe);

  useEffect(() => {
    activeLookRef.current = activeLookIndex;
  }, [activeLookIndex]);

  useEffect(() => {
    onStrobeRef.current = onStrobe;
  }, [onStrobe]);

  useEffect(() => {
    if (flashPulse > 0) {
      flashTriggerRef.current();
    }
  }, [flashPulse]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance"
      });
    } catch {
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || 700;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050507);
    scene.fog = new THREE.FogExp2(0x050507, 0.042);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 2.25, 10.6);
    camera.lookAt(0, 2.2, -2.4);

    // Ambient + editorial studio key/rim lights
    scene.add(new THREE.AmbientLight(0xf6ede0, 0.42));

    const overheadKey = new THREE.SpotLight(0xffe6bd, 38, 35, Math.PI / 5, 0.65, 1.3);
    overheadKey.position.set(0, 11.5, 4);
    overheadKey.target.position.set(0, 0, -2);
    scene.add(overheadKey);
    scene.add(overheadKey.target);

    const rimLeft = new THREE.PointLight(0xd8b46c, 16, 22);
    rimLeft.position.set(-5.5, 4.5, -2);
    scene.add(rimLeft);

    const rimRight = new THREE.PointLight(0xc8d8f8, 12, 22);
    rimRight.position.set(5.5, 4.5, -2);
    scene.add(rimRight);

    // 1. Glossy obsidian mirrored catwalk deck
    const runwayGeo = new THREE.BoxGeometry(4.4, 0.24, 34);
    const runwayMat = new THREE.MeshStandardMaterial({
      color: 0x0b0b0f,
      metalness: 0.88,
      roughness: 0.14
    });
    const runway = new THREE.Mesh(runwayGeo, runwayMat);
    runway.position.set(0, -0.12, -5);
    scene.add(runway);

    // Surround audience pit floor (matte charcoal)
    const floorGeo = new THREE.PlaneGeometry(60, 60);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x040406,
      metalness: 0.2,
      roughness: 0.9
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.25;
    scene.add(floor);

    // Recessed champagne-gold LED runway edge strips
    const railGeo = new THREE.BoxGeometry(0.045, 0.02, 34);
    const railMat = new THREE.MeshBasicMaterial({ color: 0xd8b46c });
    const leftRail = new THREE.Mesh(railGeo, railMat);
    leftRail.position.set(-2.18, 0.01, -5);
    scene.add(leftRail);
    const rightRail = new THREE.Mesh(railGeo, railMat);
    rightRail.position.set(2.18, 0.01, -5);
    scene.add(rightRail);

    // Subtle transverse catwalk seam lines for speed & architectural perspective
    const seamMat = new THREE.MeshBasicMaterial({
      color: 0xd8b46c,
      transparent: true,
      opacity: 0.16
    });
    for (let z = 9; z >= -19; z -= 2.8) {
      const seam = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.02), seamMat);
      seam.rotation.x = -Math.PI / 2;
      seam.position.set(0, 0.005, z);
      scene.add(seam);
    }

    // 2. Architectural overhead lighting trusses + sweeping volumetric spotlight cones
    const trussMat = new THREE.MeshStandardMaterial({
      color: 0x16161c,
      metalness: 0.8,
      roughness: 0.35
    });
    const spotCones: THREE.Mesh[] = [];
    const coneGeo = new THREE.ConeGeometry(2.6, 10.5, 24, 1, true);
    coneGeo.translate(0, -5.25, 0);

    for (let i = 0; i < 4; i += 1) {
      const zPos = 4.5 - i * 5.2;
      // Overhead beam
      const beam = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.14, 0.14), trussMat);
      beam.position.set(0, 7.6, zPos);
      scene.add(beam);

      // Left & right vertical truss columns
      const colL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 8.2, 0.12), trussMat);
      colL.position.set(-5.2, 3.6, zPos);
      scene.add(colL);
      const colR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 8.2, 0.12), trussMat);
      colR.position.set(5.2, 3.6, zPos);
      scene.add(colR);

      // Volumetric spotlight beam hanging from the truss
      const coneMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xf5d696 : 0xffffff,
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(i % 2 === 0 ? -1.4 : 1.4, 7.5, zPos);
      cone.rotation.z = i % 2 === 0 ? 0.18 : -0.18;
      scene.add(cone);
      spotCones.push(cone);
    }

    // 3. Centerpiece Live-Action Runway Video Monolith (/media/hero-sizzle.mp4)
    const videoEl = document.createElement("video");
    videoEl.src = "/media/hero-sizzle.mp4";
    videoEl.crossOrigin = "anonymous";
    videoEl.loop = true;
    videoEl.muted = true;
    videoEl.playsInline = true;
    videoEl.autoplay = true;
    void videoEl.play().catch(() => {});

    const videoTex = new THREE.VideoTexture(videoEl);
    videoTex.colorSpace = THREE.SRGBColorSpace;
    videoTex.minFilter = THREE.LinearFilter;
    videoTex.magFilter = THREE.LinearFilter;

    const monolithGroup = new THREE.Group();
    monolithGroup.position.set(0, 2.55, -2.6);

    // True 16:9 widescreen runway cinema screen matching 1920x1080 hero-sizzle.mp4 (zero stretching!)
    const screenW = 6.4;
    const screenH = 3.6;
    const screenGeo = new THREE.PlaneGeometry(screenW, screenH);
    const screenMat = new THREE.MeshBasicMaterial({ map: videoTex });
    const screenMesh = new THREE.Mesh(screenGeo, screenMat);
    monolithGroup.add(screenMesh);

    // Brushed champagne-gold architectural frame around the widescreen runway backdrop
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xd8b46c,
      metalness: 0.92,
      roughness: 0.22
    });
    const frameBorderTop = new THREE.Mesh(new THREE.BoxGeometry(screenW + 0.16, 0.06, 0.1), frameMat);
    frameBorderTop.position.y = screenH / 2 + 0.03;
    const frameBorderBot = new THREE.Mesh(new THREE.BoxGeometry(screenW + 0.16, 0.06, 0.1), frameMat);
    frameBorderBot.position.y = -(screenH / 2 + 0.03);
    const frameBorderL = new THREE.Mesh(new THREE.BoxGeometry(0.06, screenH + 0.12, 0.1), frameMat);
    frameBorderL.position.x = -(screenW / 2 + 0.03);
    const frameBorderR = new THREE.Mesh(new THREE.BoxGeometry(0.06, screenH + 0.12, 0.1), frameMat);
    frameBorderR.position.x = screenW / 2 + 0.03;
    monolithGroup.add(frameBorderTop, frameBorderBot, frameBorderL, frameBorderR);

    // Subtle mirrored reflection of the widescreen runway screen on the obsidian deck
    const reflectMat = new THREE.MeshBasicMaterial({
      map: videoTex,
      transparent: true,
      opacity: 0.18
    });
    const reflectMesh = new THREE.Mesh(new THREE.PlaneGeometry(screenW * 0.72, 2.4), reflectMat);
    reflectMesh.rotation.x = -Math.PI / 2;
    reflectMesh.scale.y = -1;
    reflectMesh.position.set(0, 0.012, -0.8);
    scene.add(reflectMesh);
    scene.add(monolithGroup);

    // 4. Flanking 3D Floating Editorial Lookbook Frames (exact natural aspect ratio per image!)
    const texLoader = new THREE.TextureLoader();
    const lookFrames: Array<{
      group: THREE.Group;
      baseX: number;
      baseY: number;
      baseZ: number;
      baseRotY: number;
      phase: number;
    }> = [];
    const frameSpecs = [
      { x: -4.4, y: 1.95, z: 2.0, rotY: 0.36, w: 1.48, h: 2.62 }, // b2b-crosswalk-stride (756x1344 portrait)
      { x: 4.5, y: 1.95, z: 1.5, rotY: -0.36, w: 2.66, h: 1.50 }, // b2b-studio-strobe (1344x756 16:9)
      { x: -5.0, y: 1.95, z: -5.8, rotY: 0.24, w: 2.66, h: 1.50 }, // b2b-macro-texture (1344x756 16:9)
      { x: 5.0, y: 1.95, z: -6.2, rotY: -0.24, w: 2.66, h: 1.50 }  // b2b-3hook-matrix (1344x756 16:9)
    ];

    LOOK_TEXTURES.forEach((url, idx) => {
      const tex = texLoader.load(url);
      tex.colorSpace = THREE.SRGBColorSpace;
      const spec = frameSpecs[idx];
      const g = new THREE.Group();
      const card = new THREE.Mesh(
        new THREE.PlaneGeometry(spec.w, spec.h),
        new THREE.MeshBasicMaterial({ map: tex })
      );
      const border = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w + 0.08, spec.h + 0.08, 0.04),
        new THREE.MeshStandardMaterial({
          color: 0xd8b46c,
          metalness: 0.85,
          roughness: 0.25
        })
      );
      border.position.z = -0.025;
      g.add(card, border);
      g.position.set(spec.x, spec.y, spec.z);
      g.rotation.y = spec.rotY;
      scene.add(g);
      lookFrames.push({
        group: g,
        baseX: spec.x,
        baseY: spec.y,
        baseZ: spec.z,
        baseRotY: spec.rotY,
        phase: idx * 1.4
      });
    });

    // 5. Paparazzi Strobe Flash Pit (radial flare texture + point lights)
    const flareCanvas = document.createElement("canvas");
    flareCanvas.width = 128;
    flareCanvas.height = 128;
    const fctx = flareCanvas.getContext("2d");
    if (fctx) {
      const grad = fctx.createRadialGradient(64, 64, 2, 64, 64, 64);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.2, "rgba(255,244,220,0.85)");
      grad.addColorStop(0.55, "rgba(216,180,108,0.22)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      fctx.fillStyle = grad;
      fctx.fillRect(0, 0, 128, 128);
    }
    const flareTex = new THREE.CanvasTexture(flareCanvas);

    const flashLight = new THREE.PointLight(0xffffff, 0, 26);
    scene.add(flashLight);

    const flashSprites: Array<{ sprite: THREE.Sprite; life: number }> = [];
    for (let i = 0; i < 6; i += 1) {
      const mat = new THREE.SpriteMaterial({
        map: flareTex,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const sp = new THREE.Sprite(mat);
      sp.scale.set(2.4, 2.4, 1);
      scene.add(sp);
      flashSprites.push({ sprite: sp, life: 0 });
    }

    const triggerFlash = (notify = false) => {
      const side = Math.random() > 0.5 ? 1 : -1;
      const fx = side * (2.6 + Math.random() * 2.4);
      const fy = 0.7 + Math.random() * 2.1;
      const fz = -4 + Math.random() * 11;
      flashLight.position.set(fx, fy + 0.5, fz);
      flashLight.intensity = 55;

      const slot = flashSprites.find((s) => s.life <= 0) || flashSprites[0];
      slot.sprite.position.set(fx, fy, fz);
      slot.life = 1.0;
      if (notify && onStrobeRef.current) {
        onStrobeRef.current();
      }
    };
    flashTriggerRef.current = () => triggerFlash(false);

    // Subtle atmospheric studio dust motes catching the spotlights
    const particleCount = 140;
    const pPositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      pPositions[i * 3] = (Math.random() - 0.5) * 14;
      pPositions[i * 3 + 1] = 0.2 + Math.random() * 7;
      pPositions[i * 3 + 2] = -14 + Math.random() * 24;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xf5d696,
      size: 0.045,
      transparent: true,
      opacity: 0.45
    });
    const dust = new THREE.Points(pGeo, pMat);
    scene.add(dust);

    // Mouse parallax (front-row seat A1 perspective)
    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      targetMouseX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      targetMouseY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });

    const resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || 700;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    const clock = new THREE.Clock();
    let nextFlashAt = 1.4;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      smoothMouseX += (targetMouseX - smoothMouseX) * 0.05;
      smoothMouseY += (targetMouseY - smoothMouseY) * 0.05;

      // Subtle front-row breathing & parallax camera
      camera.position.x = smoothMouseX * 1.45 + Math.sin(t * 0.35) * 0.18;
      camera.position.y = 2.25 - smoothMouseY * 0.38 + Math.cos(t * 0.5) * 0.06;
      camera.lookAt(smoothMouseX * 0.25, 2.2, -2.4);

      // Gentle levitation on centerpiece runway screen
      monolithGroup.position.y = 2.35 + Math.sin(t * 0.9) * 0.04;
      monolithGroup.rotation.y = smoothMouseX * 0.05;

      // Sweeping overhead volumetric spotlights
      spotCones.forEach((cone, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        cone.rotation.z = dir * (0.16 + Math.sin(t * 0.55 + idx * 1.3) * 0.14);
        cone.rotation.x = Math.cos(t * 0.4 + idx) * 0.08;
      });

      // Floating 3D editorial lookbook frames: selected look glides cinematically to center forefront!
      const ease = 1 - Math.pow(0.015, dt);
      const hasFeaturedLook = activeLookRef.current >= 0;

      // Gently pull the background cinema screen slightly further back when a Look takes center forefront
      const targetScreenZ = hasFeaturedLook ? -4.4 : -2.6;
      monolithGroup.position.z += (targetScreenZ - monolithGroup.position.z) * ease;

      lookFrames.forEach((lf, idx) => {
        const isFeatured = activeLookRef.current === idx;
        const targetX = isFeatured ? 0 : lf.baseX;
        const targetY = isFeatured
          ? 2.25 + Math.sin(t * 0.9) * 0.04
          : lf.baseY + Math.sin(t * 0.8 + lf.phase) * 0.09;
        const targetZ = isFeatured ? 4.6 : lf.baseZ;
        const targetRotY = isFeatured ? smoothMouseX * 0.12 : lf.baseRotY;
        const targetScale = isFeatured ? 1.25 : 0.92;

        lf.group.position.x += (targetX - lf.group.position.x) * ease;
        lf.group.position.y += (targetY - lf.group.position.y) * ease;
        lf.group.position.z += (targetZ - lf.group.position.z) * ease;
        lf.group.rotation.y += (targetRotY - lf.group.rotation.y) * ease;
        lf.group.scale.x += (targetScale - lf.group.scale.x) * ease;
        lf.group.scale.y += (targetScale - lf.group.scale.y) * ease;
        lf.group.scale.z += (targetScale - lf.group.scale.z) * ease;
      });

      // Atmospheric dust drift
      dust.rotation.y = t * 0.025;

      // Paparazzi camera flashes
      if (t >= nextFlashAt) {
        triggerFlash(true);
        nextFlashAt = t + 1.6 + Math.random() * 2.8;
      }
      if (flashLight.intensity > 0.2) {
        flashLight.intensity *= Math.pow(0.02, dt * 3.8);
      } else {
        flashLight.intensity = 0;
      }
      flashSprites.forEach((slot) => {
        if (slot.life > 0) {
          slot.life = Math.max(0, slot.life - dt * 5.2);
          (slot.sprite.material as THREE.SpriteMaterial).opacity = slot.life * 0.95;
          const sc = 1.6 + (1 - slot.life) * 2.2;
          slot.sprite.scale.set(sc, sc, 1);
        }
      });

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      videoEl.pause();
      videoEl.src = "";
      videoTex.dispose();
      flareTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        overflow: "hidden"
      }}
      aria-label="Interactive 3D Paris Fashion Week Runway Stage"
    />
  );
}
