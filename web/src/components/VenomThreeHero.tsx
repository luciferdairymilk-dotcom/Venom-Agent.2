import React, { useEffect, useRef } from "react";
import * as THREE from "three";

export const VenomThreeHero: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const width = container.clientWidth || 380;
    const height = container.clientHeight || 380;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 0.35, 5.2);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    // Metallic Octahedron Core
    const coreGeo = new THREE.OctahedronGeometry(1.35, 1);
    const coreWire = new THREE.WireframeGeometry(coreGeo);
    const coreLine = new THREE.LineSegments(
      coreWire,
      new THREE.LineBasicMaterial({ color: 0x2979ff, transparent: true, opacity: 0.55 }),
    );
    group.add(coreLine);

    // Inner Brushed Titanium Solid Core
    const innerMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.88, 0),
      new THREE.MeshStandardMaterial({
        color: 0x121b2c,
        metalness: 0.85,
        roughness: 0.25,
      }),
    );
    group.add(innerMesh);

    // Serpent Helix Curve
    const helixPoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 90; i++) {
      const t = (i / 90) * Math.PI * 3.2;
      const r = 1.65 - (i / 90) * 0.35;
      helixPoints.push(new THREE.Vector3(Math.cos(t) * r, (i / 90 - 0.5) * 2.5, Math.sin(t) * r));
    }
    const curve = new THREE.CatmullRomCurve3(helixPoints);
    const tubeGeo = new THREE.TubeGeometry(curve, 96, 0.045, 10, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x00e676,
      emissive: 0x004d28,
      metalness: 0.6,
      roughness: 0.2,
    });
    const serpentTube = new THREE.Mesh(tubeGeo, tubeMat);
    group.add(serpentTube);

    // Orbital Market Ring
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.014, 12, 96),
      new THREE.MeshBasicMaterial({ color: 0x64a5ff, transparent: true, opacity: 0.45 }),
    );
    ring.rotation.x = Math.PI / 2.4;
    group.add(ring);

    // Studio Lighting
    const keyLight = new THREE.DirectionalLight(0x64a5ff, 2.2);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00e676, 1.4);
    rimLight.position.set(-4, -3, 3);
    scene.add(rimLight);
    scene.add(new THREE.AmbientLight(0x1f2b40, 1.2));

    // Pointer interaction
    let isDragging = false;
    let prevX = 0;
    let prevY = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      group.rotation.y += dx * 0.008;
      group.rotation.x = Math.max(-0.8, Math.min(0.8, group.rotation.x + dy * 0.008));
      prevX = e.clientX;
      prevY = e.clientY;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const dom = renderer.domElement;
    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    let rafId = 0;
    const animate = () => {
      if (!prefersReducedMotion && !isDragging) {
        group.rotation.y += 0.0042;
        ring.rotation.z += 0.002;
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 380;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-label="Interactive 3D VENOM AGENT identity emblem"
      style={{
        width: "100%",
        height: "360px",
        borderRadius: "18px",
        border: "1px solid var(--border-subtle)",
        background:
          "radial-gradient(circle at 50% 45%, rgba(41, 121, 255, 0.16), rgba(14, 19, 29, 0.92) 70%)",
        cursor: "grab",
        touchAction: "none",
      }}
    />
  );
};
