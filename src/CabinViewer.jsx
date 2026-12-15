import { useEffect, useRef } from 'react';
import * as THREE from 'three';

/*
 * 3D cabin built from BYD's real interior photos.
 * Every photo is rebuilt as a 3D surface from its depth map (scripts/depth_maps.py) and the
 * surfaces are arranged around you in walk-through order, front to back. One scroll moves you
 * one stop along, on a spring, so the motion is smooth and always sequential. Nothing moves on
 * its own: the pointer moves your head, so near things shift against far ones.
 */
const LENS = THREE.MathUtils.degToRad(100); // horizontal field of view of BYD's wide cabin shots
const FOV = 52; // viewer's vertical field of view, narrower than the lens so there is room to look around
const NEAR = 0.5, FAR = 5; // closest seat bolster ... windscreen and beyond
const SEG = 220; // mesh resolution across the photo
const STEP = THREE.MathUtils.degToRad(78); // the stops sit around you; one stop turns you this far
const FEATHER = 0.13; // soft side edges where neighbouring stops meet
const SPRING = 5.2; // critically damped: about one second per stop, no overshoot
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const depthUrl = (src) => src.replace(/\/(int-[^/]+)\.webp$/, '/depth/$1.png');

function loadDepth(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, c.width, c.height).data;
      const d = new Float32Array(c.width * c.height);
      for (let i = 0; i < d.length; i++) d[i] = px[i * 4] / 255;
      resolve({ d, w: c.width, h: c.height });
    };
    img.onerror = () => resolve(null); // no depth: the photo stays flat
    img.src = url;
  });
}

// Lift every vertex of a grid along its camera ray to the depth the model estimated.
function cabinSurface(aspect, depth) {
  const W = 2 * Math.tan(LENS / 2), H = W * aspect;
  const geo = new THREE.PlaneGeometry(1, 1, SEG, Math.round(SEG * aspect));
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  const rgba = new Float32Array(pos.count * 4).fill(1);
  const sample = (u, v) => {
    if (!depth) return 0.35;
    const x = u * (depth.w - 1), y = (1 - v) * (depth.h - 1);
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, depth.w - 1), y1 = Math.min(y0 + 1, depth.h - 1);
    const fx = x - x0, fy = y - y0, at = (a, b) => depth.d[b * depth.w + a];
    return (at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy;
  };
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const z = 1 / (1 / FAR + sample(u, v) * (1 / NEAR - 1 / FAR)); // depth map is inverse depth (white = near)
    pos.setXYZ(i, (u - 0.5) * W * z, (v - 0.5) * H * z, -z);
    rgba[i * 4 + 3] = THREE.MathUtils.smoothstep(u, 0, FEATHER) * (1 - THREE.MathUtils.smoothstep(u, 1 - FEATHER, 1));
  }
  geo.setAttribute('color', new THREE.BufferAttribute(rgba, 4)); // alpha feathers the side edges
  geo.computeBoundingSphere();
  return geo;
}

export default function CabinViewer({ stops, go, onIndex }) {
  const host = useRef(null);
  const live = useRef({ p: go.i, to: go.i, v: 0, lx: 0, ly: 0, hx: 0, hy: 0 });
  const report = useRef(onIndex);
  report.current = onIndex;

  // dots, arrows and keys: travel there through every stop on the way, in order
  useEffect(() => {
    const s = live.current;
    s.to = clamp(go.i, 0, Math.max(0, stops.length - 1));
  }, [go.n]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = host.current;
    const s = live.current;
    const n = stops.length;
    s.p = s.to = clamp(go.i, 0, n - 1);
    s.v = 0;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.autoClear = false;
    renderer.setClearColor('#1d2328');
    el.appendChild(renderer.domElement);

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.02, 40);
    camera.rotation.order = 'YXZ';
    const scenes = stops.map(() => new THREE.Scene());
    const meshes = [];
    let alive = true;
    const textures = new THREE.TextureLoader();
    stops.forEach((stop, i) => {
      Promise.all([textures.loadAsync(stop.src), loadDepth(depthUrl(stop.src))]).then(([tex, depth]) => {
        if (!alive) { tex.dispose(); return; }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, vertexColors: true });
        meshes[i] = new THREE.Mesh(cabinSurface(tex.image.height / tex.image.width, depth), mat);
        meshes[i].rotation.y = -i * STEP; // its place along the walk
        scenes[i].add(meshes[i]);
      }).catch(() => {});
    });

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // scroll: one gesture = one stop. A gesture ends when the wheel has been quiet for a moment.
    let gesture = false, quiet, acc = 0;
    const wheel = (e) => {
      const dir = Math.sign(e.deltaY);
      if (!dir) return;
      // still part of the last flick, or the last move has barely started: stay in sequence, skip nothing
      if (gesture || Math.abs(s.to - s.p) > 0.35) { e.preventDefault(); clearTimeout(quiet); quiet = setTimeout(() => { gesture = false; }, 260); return; }
      if ((dir > 0 && s.to >= n - 1) || (dir < 0 && s.to <= 0)) return; // at the first or last stop the page scrolls on
      e.preventDefault();
      acc += e.deltaY * (e.deltaMode === 1 ? 33 : 1);
      if (Math.abs(acc) < 24) return; // ignore a stray nudge of the trackpad
      s.to = clamp(Math.round(s.to) + Math.sign(acc), 0, n - 1);
      acc = 0;
      gesture = true;
      clearTimeout(quiet);
      quiet = setTimeout(() => { gesture = false; }, 240);
    };

    // drag or swipe sideways: move along by hand; on release it carries on to the next stop that way
    let drag = null;
    const down = (e) => { drag = { x: e.clientX, from: Math.round(s.p), p: s.p, last: e.clientX, t: performance.now() }; el.setPointerCapture?.(e.pointerId); };
    const move = (e) => {
      if (e.pointerType === 'mouse') { // the pointer is your head
        const r = el.getBoundingClientRect();
        s.lx = clamp(((e.clientX - r.left) / r.width - 0.5) * 2, -1, 1);
        s.ly = clamp(((e.clientY - r.top) / r.height - 0.5) * 2, -1, 1);
      }
      if (!drag) return;
      const now = performance.now();
      s.p = clamp(drag.p - (e.clientX - drag.x) * 0.0042, 0, n - 1);
      s.v = clamp((-(e.clientX - drag.last) * 0.0042) / Math.max((now - drag.t) / 1000, 0.008), -4, 4);
      s.to = s.p;
      drag.last = e.clientX; drag.t = now;
    };
    const up = () => {
      if (!drag) return;
      const moved = s.p - drag.from;
      s.to = Math.abs(moved) < 0.12 ? drag.from : clamp(drag.from + Math.sign(moved), 0, n - 1);
      drag = null;
    };
    const leave = (e) => { if (e.pointerType === 'mouse' && !drag) { s.lx = 0; s.ly = 0; } };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', leave);

    let frame, shown = Math.round(s.p);
    const clock = new THREE.Clock();
    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!drag) {
        if (still) { s.p = s.to; s.v = 0; }
        else {
          s.v = clamp(s.v + (SPRING * SPRING * (s.to - s.p) - 2 * SPRING * s.v) * dt, -4, 4);
          s.p += s.v * dt;
          if (Math.abs(s.to - s.p) < 0.0005 && Math.abs(s.v) < 0.002) { s.p = s.to; s.v = 0; }
        }
      }
      const follow = still ? 1 : 0.06;
      s.hx += (s.lx - s.hx) * follow;
      s.hy += (s.ly - s.hy) * follow;
      if (Math.round(s.p) !== shown) { shown = Math.round(s.p); report.current?.(shown); }

      // camera: turn along the walk, look toward the pointer, lean with the motion (reveals depth)
      const yaw = -s.p * STEP - s.hx * 0.16;
      const side = clamp(s.v, -1.5, 1.5) * 0.06 + s.hx * 0.06;
      camera.rotation.set(-s.hy * 0.09, yaw, 0);
      camera.position.set(Math.cos(yaw) * side, -s.hy * 0.03, -Math.sin(yaw) * side);

      // draw the stops around you, farthest first, each weighted by how much it faces you
      renderer.clear();
      const base = Math.floor(s.p);
      [base - 1, base, base + 1, base + 2]
        .filter((i) => meshes[i] && Math.abs(i - s.p) < 1.25)
        .sort((a, b) => Math.abs(b - s.p) - Math.abs(a - s.p))
        .forEach((i) => {
          meshes[i].material.opacity = THREE.MathUtils.smoothstep(1.25 - Math.abs(i - s.p), 0, 0.5);
          renderer.render(scenes[i], camera);
          renderer.clearDepth();
        });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      clearTimeout(quiet);
      ro.disconnect();
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('pointerleave', leave);
      meshes.forEach((m) => { if (!m) return; m.geometry.dispose(); m.material.map?.dispose(); m.material.dispose(); });
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, [stops.map((x) => x.src).join('|')]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={host} className="cabin3d" />;
}
