import React, { useEffect, useRef } from "react";
import * as THREE from "three";

interface Props {
  height?: number;
}

export const VenomThreeHero: React.FC<Props> = ({ height = 240 }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const width = container.clientWidth || 320;
    const h = container.clientHeight || height;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / h, 0.1, 100);
    camera.position.set(0, 0.25, 4.9);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(width, h);
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    const coreGeo = new THREE.OctahedronGeometry(1.25, 1);
    const coreLine = new THREE.LineSegments(
      new THREE.WireframeGeometry(coreGeo),
      new THREE.LineBasicMaterial({ color: 0x2979ff, transparent: true, opacity: 0.45 }),
    );
    group.add(coreLine);

    const innerMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.84, 0),
      new THREE.MeshStandardMaterial({
        color: 0x101827,
        metalness: 0.88,
        roughness: 0.22,
      }),
    );
    group.add(innerMesh);

    const helixPoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * Math.PI * 3.1;
      const r = 1.56 - (i / 72) * 0.32;
      helixPoints.push(new THREE.Vector3(Math.cos(t) * r, (i / 72 - 0.5) * 2.3, Math.sin(t) * r));
    }
    const curve = new THREE.CatmullRomCurve3(helixPoints);
    const serpentTube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 72, 0.04, 8, false),
      new THREE.MeshStandardMaterial({
        color: 0x00e676,
        emissive: 0x003c1f,
        metalness: 0.6,
        roughness: 0.2,
      }),
    );
    group.add(serpentTube);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.9, 0.012, 10, 72),
      new THREE.MeshBasicMaterial({ color: 0x69a7ff, transparent: true, opacity: 0.4 }),
    );
    ring.rotation.x = Math.PI / 2.4;
    group.add(ring);

    const keyLight = new THREE.DirectionalLight(0x69a7ff, 2.2);
    keyLight.position.set(4, 5, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00e676, 1.3);
    rimLight.position.set(-4, -3, 3);
    scene.add(rimLight);
    scene.add(new THREE.AmbientLight(0x1f2b40, 1.2));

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
      group.rotation.y += (e.clientX - prevX) * 0.008;
      group.rotation.x = Math.max(-0.8, Math.min(0.8, group.rotation.x + (e.clientY - prevY) * 0.008));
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
        group.rotation.y += 0.0036;
        ring.rotation.z += 0.0018;
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(animate);
    };
    animate();

    const ro = new ResizeObserver(() => {
      if (!container) return;
      const w = container.clientWidth || 320;
      const nextH = container.clientHeight || height;
      camera.aspect = w / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(w, nextH);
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
  }, [height]);

  return (
    <div
      ref={containerRef}
      aria-label="Interactive 3D VENOM AGENT identity emblem"
      style={{
        width: "100%",
        height: `${height}px`,
        borderRadius: "12px",
        border: "1px solid var(--border-subtle)",
        background:
          "radial-gradient(circle at 50% 45%, rgba(41, 121, 255, 0.14), rgba(9, 13, 20, 0.96) 72%)",
        cursor: "grab",
        touchAction: "none",
      }}
    />
  );
};

export default VenomThreeHero;
