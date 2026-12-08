/* ALTI, 3D robot that follows the cursor.
   Modeled on the robot in the ALTI logo. Three.js is bundled locally in assets/vendor. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const stage = document.getElementById('robot-stage');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function webglOK() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch (e) { return false; }
}

if (stage && webglOK()) start();

function start() {
  const PURPLE = 0x43008a, DEEP = 0x22004a, LAV = 0xcdbbff, WHITE = 0xffffff;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  stage.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 0.2, 10.5);

  // Lights: soft key, lavender rim from behind
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2a0059, 0.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 4, 6); scene.add(key);
  const rim = new THREE.PointLight(LAV, 40, 20); rim.position.set(-3, 2, -3); scene.add(rim);
  const rim2 = new THREE.PointLight(0x9c7bf0, 25, 20); rim2.position.set(3.5, -1, -2.5); scene.add(rim2);

  // Materials
  const shell = new THREE.MeshPhysicalMaterial({ color: WHITE, roughness: 0.32, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const screenMat = new THREE.MeshPhysicalMaterial({ color: DEEP, roughness: 0.15, metalness: 0.1, clearcoat: 1, emissive: 0x1a0040, emissiveIntensity: 0.6 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: WHITE, emissive: WHITE, emissiveIntensity: 0.9, roughness: 0.4 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: DEEP, roughness: 0.5 });
  const glowMat = new THREE.MeshStandardMaterial({ color: LAV, emissive: LAV, emissiveIntensity: 1.2, roughness: 0.3 });

  const robot = new THREE.Group();
  const headPivot = new THREE.Group();      // rotates to look at the cursor
  robot.add(headPivot);
  scene.add(robot);

  // Head
  const head = new THREE.Mesh(new RoundedBoxGeometry(2.7, 1.95, 1.55, 6, 0.46), shell);
  headPivot.add(head);

  // Face screen
  const screen = new THREE.Mesh(new RoundedBoxGeometry(2.05, 1.08, 0.2, 4, 0.14), screenMat);
  screen.position.set(0, -0.02, 0.71);
  headPivot.add(screen);

  // Eyes: white discs with a pupil that tracks the cursor
  const eyes = [];
  [-0.48, 0.48].forEach((x) => {
    const eye = new THREE.Group();
    eye.position.set(x, 0, 0.83);
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 16), eyeMat);
    white.scale.set(1, 1, 0.32);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 12), pupilMat);
    pupil.scale.set(1, 1, 0.35);
    pupil.position.z = 0.06;
    eye.add(white, pupil);
    headPivot.add(eye);
    eyes.push({ group: eye, pupil });
  });

  // Antennae
  const antennae = [];
  [-1, 1].forEach((side) => {
    const a = new THREE.Group();
    a.position.set(side * 0.55, 0.9, 0);
    a.rotation.z = -side * 0.28;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.75, 16), shell);
    stem.position.y = 0.38;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.19, 32, 16), glowMat);
    ball.position.y = 0.82;
    a.add(stem, ball);
    headPivot.add(a);
    antennae.push({ group: a, base: -side * 0.28, v: 0, side });
  });

  // Neck and light, like the bulb under the head in the logo
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.32, 0.28, 32), shell);
  neck.position.y = -1.1;
  headPivot.add(neck);
  const bulb = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.2, 0.62, 3, 0.08), glowMat);
  bulb.position.y = -1.36;
  headPivot.add(bulb);

  // Neural particles orbiting the robot
  const nodeCount = window.innerWidth < 700 ? 70 : 120;
  const nodeGeo = new THREE.SphereGeometry(0.045, 8, 6);
  const nodeMat = new THREE.MeshBasicMaterial({ color: LAV, transparent: true, opacity: 0.9 });
  const nodes = new THREE.InstancedMesh(nodeGeo, nodeMat, nodeCount);
  const positions = [];
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < nodeCount; i++) {
    const r = 2.6 + Math.random() * 2.2;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    const p = new THREE.Vector3(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.75, r * Math.sin(ph) * Math.sin(th) - 0.5);
    positions.push(p);
    const s = 0.6 + Math.random() * 1.2;
    m4.compose(p, new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    nodes.setMatrixAt(i, m4);
  }
  // Link near neighbours
  const linkPts = [];
  for (let i = 0; i < nodeCount; i++) {
    for (let j = i + 1; j < nodeCount; j++) {
      if (positions[i].distanceTo(positions[j]) < 1.05) linkPts.push(positions[i], positions[j]);
    }
  }
  const links = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(linkPts),
    new THREE.LineBasicMaterial({ color: LAV, transparent: true, opacity: 0.22 })
  );
  const cloud = new THREE.Group();
  cloud.add(nodes, links);
  scene.add(cloud);

  // Soft shadow under the robot
  const sh = document.createElement('canvas'); sh.width = sh.height = 128;
  const g = sh.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(10,0,30,0.55)'); grad.addColorStop(1, 'rgba(10,0,30,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sh), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -2.15;
  scene.add(shadow);

  // ---------- Sizing ----------
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // keep the robot fully in frame on narrow stages
    camera.position.z = w / h < 0.9 ? 13 : 10.5;
    camera.updateProjectionMatrix();
    if (reduceMotion) renderer.render(scene, camera);
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // ---------- Input ----------
  const target = { x: 0, y: 0 };
  const look = { x: 0, y: 0 };
  let lastMove = -1e9;
  function onPoint(e) {
    const r = stage.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.45;
    target.x = Math.max(-1, Math.min(1, (e.clientX - cx) / (window.innerWidth * 0.5)));
    target.y = Math.max(-1, Math.min(1, (e.clientY - cy) / (window.innerHeight * 0.5)));
    lastMove = performance.now();
  }
  window.addEventListener('pointermove', onPoint, { passive: true });
  window.addEventListener('pointerdown', onPoint, { passive: true });

  // Click or tap the robot: a happy hop and a spin
  let hop = 0, spin = 0;
  stage.addEventListener('click', () => { hop = 1; spin = 1; antennae.forEach((a) => (a.v += a.side * 0.25)); });

  // ---------- Animation ----------
  let visible = true;
  new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible && !reduceMotion) loop(); }, { threshold: 0 }).observe(stage);

  const clock = new THREE.Clock();
  let nextBlink = 1.5, blinkT = -1;
  let running = false;

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    // idle look-around when the cursor is still
    const idle = performance.now() - lastMove > 3500;
    const tx = idle ? Math.sin(t * 0.5) * 0.45 : target.x;
    const ty = idle ? Math.sin(t * 0.7) * 0.2 : target.y;
    const k = 1 - Math.pow(0.0015, dt);
    look.x += (tx - look.x) * k;
    look.y += (ty - look.y) * k;

    headPivot.rotation.y = look.x * 0.62 + spin * Math.PI * 2 * easeOut(1 - spin);
    headPivot.rotation.x = look.y * 0.32;
    headPivot.rotation.z = -look.x * 0.06;

    eyes.forEach(({ pupil }) => { pupil.position.x = look.x * 0.09; pupil.position.y = -look.y * 0.08; });

    // blink
    if (t > nextBlink && blinkT < 0) blinkT = 0;
    if (blinkT >= 0) {
      blinkT += dt;
      const s = blinkT < 0.07 ? 1 - blinkT / 0.07 : Math.min(1, (blinkT - 0.07) / 0.08);
      eyes.forEach(({ group }) => (group.scale.y = Math.max(0.08, s)));
      if (blinkT > 0.15) { blinkT = -1; nextBlink = t + 2.2 + Math.random() * 3.5; eyes.forEach(({ group }) => (group.scale.y = 1)); }
    }

    // antennae spring, pushed by head motion
    antennae.forEach((a) => {
      const force = (a.base - look.x * 0.25 - a.group.rotation.z) * 60;
      a.v += force * dt; a.v *= Math.pow(0.02, dt);
      a.group.rotation.z += a.v * dt * 6;
    });

    // float, hop
    if (hop > 0) hop = Math.max(0, hop - dt * 1.6);
    if (spin > 0) spin = Math.max(0, spin - dt * 1.1);
    const hopY = Math.sin((1 - hop) * Math.PI) * 0.6 * (hop > 0 ? 1 : 0);
    robot.position.y = Math.sin(t * 1.4) * 0.1 + hopY;
    shadow.scale.setScalar(1 - (robot.position.y + 0.1) * 0.25);
    shadow.material.opacity = 0.8 - robot.position.y * 0.4;

    glowMat.emissiveIntensity = 1.0 + Math.sin(t * 2.4) * 0.25 + hop * 1.5;

    cloud.rotation.y = t * 0.06 + look.x * 0.35;
    cloud.rotation.x = look.y * 0.2;

    renderer.render(scene, camera);
  }
  function easeOut(x) { return 1 - Math.pow(1 - x, 3); }

  function loop() {
    if (running) return;
    running = true;
    const tick = () => {
      if (!visible || document.hidden) { running = false; return; }
      frame();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  if (reduceMotion) {
    // one still frame, facing slightly to the side; no tracking or idle motion
    look.x = -0.25; look.y = 0.05;
    headPivot.rotation.y = look.x * 0.62; headPivot.rotation.x = look.y * 0.32;
    renderer.render(scene, camera);
    window.removeEventListener('pointermove', onPoint);
  } else {
    loop();
    document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
  }
  stage.classList.add('is-3d');
}
