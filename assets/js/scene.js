import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/* =========================================================
   Opal Cavern
   A scroll-driven Three.js scene: faceted opal gem in a cave.
   ========================================================= */

const clamp = THREE.MathUtils.clamp;

function isCoarsePointer() {
  return window.matchMedia("(pointer: coarse)").matches;
}

function buildEnvironment() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  const base = ctx.createLinearGradient(0, 0, 0, 512);
  base.addColorStop(0, "#1b2638");
  base.addColorStop(0.46, "#0b111c");
  base.addColorStop(1, "#05070b");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 1024, 512);

  const blobs = [
    [720, 140, 220, "rgba(158, 240, 208, .72)"],
    [250, 290, 250, "rgba(143, 215, 255, .48)"],
    [860, 390, 210, "rgba(199, 166, 255, .42)"],
    [480, 90, 150, "rgba(255, 227, 163, .38)"],
    [1040, 240, 130, "rgba(255, 199, 217, .32)"],
  ];

  blobs.forEach(function (blob) {
    const gradient = ctx.createRadialGradient(blob[0], blob[1], 0, blob[0], blob[1], blob[2]);
    gradient.addColorStop(0, blob[3]);
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1024, 512);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function caveNoise(x, y, z) {
  return (
    Math.sin(x * 1.15 + Math.cos(y * 0.8)) *
      Math.cos(y * 1.05 + Math.sin(z * 0.9)) *
      0.55 +
    Math.sin(z * 1.7 + x * 0.55) * 0.28 +
    Math.cos(x * 2.2 + y * 0.4 + z * 0.7) * 0.17
  );
}

function buildCave(quality) {
  const geometry = new THREE.SphereGeometry(25, quality.caveWidth, quality.caveHeight);
  const position = geometry.attributes.position;
  const colors = [];
  const color = new THREE.Color();
  const vertex = new THREE.Vector3();

  for (let i = 0; i < position.count; i += 1) {
    vertex.fromBufferAttribute(position, i);
    const n = caveNoise(vertex.x * 0.22, vertex.y * 0.22, vertex.z * 0.22);
    vertex.multiplyScalar(1 + n * 0.105);
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);

    const shade = 0.26 + (n + 1) * 0.075;
    const green = 0.84 + n * 0.06;
    color.setRGB(shade * 0.68 * green, shade * 0.82, shade * 1.12);
    colors.push(color.r, color.g, color.b);
  }

  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const material = new THREE.MeshStandardMaterial({
    color: 0x7c879c,
    vertexColors: true,
    roughness: 0.95,
    metalness: 0.02,
    flatShading: true,
    side: THREE.BackSide,
    envMapIntensity: 0.22,
  });

  const cave = new THREE.Mesh(geometry, material);
  cave.position.y = 1.2;

  const group = new THREE.Group();
  group.add(cave);

  const rockGeometry = new THREE.DodecahedronGeometry(1, 0);
  const rockMaterial = new THREE.MeshStandardMaterial({
    color: 0x1c212d,
    emissive: 0x05070a,
    roughness: 0.94,
    metalness: 0.03,
    flatShading: true,
  });
  const rockConfigs = [
    [-10.5, 1.0, -3.0, 4.2, 7.0, 3.2, 0.25, 0.2, 0.15],
    [10.8, 0.5, -2.2, 3.8, 6.6, 3.0, -0.3, -0.5, -0.2],
    [-7.0, 3.0, -10.0, 4.8, 5.6, 4.2, 0.4, 0.7, 0.1],
    [7.6, 3.4, -11.0, 4.4, 5.2, 3.8, -0.2, 0.4, 0.2],
    [-2.9, 4.2, -9.2, 2.3, 7.2, 2.2, 0.1, 0.2, 0.1],
    [2.9, 4.2, -9.2, 2.3, 7.2, 2.2, -0.1, -0.2, -0.1],
    [0.0, 9.1, -9.6, 4.6, 2.2, 2.4, 0.0, 0.3, 0.0],
    [-8.2, -3.4, 2.0, 4.2, 2.2, 4.0, 0.2, 0.4, 0.05],
    [8.4, -3.3, 1.2, 4.0, 2.0, 4.2, -0.2, -0.3, -0.05],
  ];

  rockConfigs.forEach(function (config) {
    const rock = new THREE.Mesh(rockGeometry, rockMaterial);
    rock.position.set(config[0], config[1], config[2]);
    rock.scale.set(config[3], config[4], config[5]);
    rock.rotation.set(config[6], config[7], config[8]);
    group.add(rock);
  });

  const dummy = new THREE.Object3D();

  const crystalGeometry = new THREE.IcosahedronGeometry(0.14, 0);
  const crystalMaterial = new THREE.MeshStandardMaterial({
    color: 0xbfffe7,
    emissive: 0x5fe7bb,
    emissiveIntensity: 2.2,
    roughness: 0.42,
    metalness: 0.1,
    flatShading: true,
  });
  const crystals = new THREE.InstancedMesh(crystalGeometry, crystalMaterial, quality.crystals);

  for (let i = 0; i < quality.crystals; i += 1) {
    const theta = Math.random() * Math.PI * 2;
    const y = -1.5 + Math.random() * 10;
    const radius = 10 + Math.random() * 10;
    const scale = 0.6 + Math.random() * 2.4;

    dummy.position.set(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
    dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    crystals.setMatrixAt(i, dummy.matrix);
  }
  crystals.instanceMatrix.needsUpdate = true;
  group.add(crystals);

  const floorGeometry = new THREE.CircleGeometry(30, 48);
  floorGeometry.rotateX(-Math.PI / 2);
  const floorMaterial = new THREE.MeshStandardMaterial({
    color: 0x0a0c12,
    roughness: 1,
    metalness: 0,
  });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.position.y = -4.2;
  group.add(floor);

  return { group, cave, crystals };
}

function paintOpalColors(mesh) {
  const geometry = mesh.geometry;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const position = geometry.attributes.position;
  const color = new THREE.Color();
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const x = (position.getX(i) - center.x) / (size.x || 1);
    const y = (position.getY(i) - center.y) / (size.y || 1);
    const z = (position.getZ(i) - center.z) / (size.z || 1);
    const wave = Math.sin(x * 11.0 + Math.sin(y * 7.0)) * 0.34
      + Math.sin(y * 14.0 + z * 9.0) * 0.33
      + Math.sin(z * 12.0 + x * 6.0) * 0.33;
    const hue = (0.38 + (wave + 1) * 0.28) % 1;
    const sat = 0.68 + 0.12 * Math.sin(wave * 7.0);
    const light = 0.52 + 0.12 * Math.sin(wave * 9.0 + 1.2);
    color.setHSL(hue, sat, light);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

function buildGlowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, "rgba(255, 255, 255, .95)");
  gradient.addColorStop(0.18, "rgba(158, 240, 208, .6)");
  gradient.addColorStop(0.48, "rgba(143, 215, 255, .18)");
  gradient.addColorStop(1, "rgba(143, 215, 255, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

async function buildGem(quality) {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync("/assets/models/opal-gemstone.glb");
  const model = gltf.scene;
  model.rotation.set(2.35, 0, 0.45);

  const meshes = [];
  model.traverse(function (object) {
    if (!object.isMesh) return;
    meshes.push(object);
    object.castShadow = false;
    object.receiveShadow = false;
  });

  if (!meshes.length) throw new Error("Gem model has no mesh");

  const material = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    metalness: 0,
    roughness: 0.14,
    transmission: 0.62,
    thickness: 1.3,
    ior: 1.45,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    iridescence: 1,
    iridescenceIOR: 1.6,
    iridescenceThicknessRange: [100, 900],
    envMapIntensity: 2.2,
    attenuationColor: new THREE.Color(0xffd0f0),
    attenuationDistance: 3,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.42,
    sheen: 0.5,
    sheenColor: new THREE.Color(0xffd6ee),
    sheenRoughness: 0.4,
    dispersion: 2.0,
    transparent: false,
    opacity: 1,
    flatShading: false,
  });

  material.onBeforeCompile = function (shader) {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <emissivemap_fragment>",
      "#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor;"
    );
  };

  meshes.forEach(function (object) {
    if (!object.geometry.attributes.normal) object.geometry.computeVertexNormals();
    paintOpalColors(object);
    object.material = material;
  });

  const mesh = meshes[0];

  const glowTexture = buildGlowTexture();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture,
    color: 0xffb3e6,
    transparent: true,
    opacity: 0.18,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  }));
  glow.scale.set(5.2, 5.2, 1);
  glow.position.set(0, 0.1, -0.6);

  const sparkleGeometry = new THREE.BufferGeometry();
  const sparkleCount = quality.transmission ? 90 : 45;
  const sparklePositions = new Float32Array(sparkleCount * 3);
  for (let i = 0; i < sparkleCount; i += 1) {
    const radius = 1.05 + Math.random() * 0.65;
    const theta = Math.random() * Math.PI * 2;
    const y = (Math.random() - 0.5) * 1.8;
    sparklePositions[i * 3] = Math.cos(theta) * radius;
    sparklePositions[i * 3 + 1] = y;
    sparklePositions[i * 3 + 2] = Math.sin(theta) * radius;
  }
  sparkleGeometry.setAttribute("position", new THREE.BufferAttribute(sparklePositions, 3));
  const sparkleMaterial = new THREE.PointsMaterial({
    color: 0xdffbf2,
    size: 0.035,
    transparent: true,
    opacity: 0.75,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  const sparkles = new THREE.Points(sparkleGeometry, sparkleMaterial);

  const light = new THREE.PointLight(0x9ef0d0, 30, 10, 2);
  light.position.set(0, 0.4, 1.4);

  const tintA = new THREE.PointLight(0xff9ec7, 14, 5.5, 2);
  tintA.position.set(-1.0, 0.7, 0.6);
  const tintB = new THREE.PointLight(0x8fd7ff, 14, 5.5, 2);
  tintB.position.set(1.0, -0.5, 0.4);

  const coreLight = new THREE.PointLight(0xff7ad9, 5, 3.2, 2);
  coreLight.position.set(0.1, 0.1, 0.1);
  const coreLightB = new THREE.PointLight(0x72e6ff, 4, 3.2, 2);
  coreLightB.position.set(-0.22, -0.12, 0.2);


  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0x9ef0d0,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.012, 6, 64), ringMaterial);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -1.62;

  const group = new THREE.Group();
  group.add(glow, model, sparkles, ring, light, tintA, tintB, coreLight, coreLightB);

  return { group, model, mesh, meshes, sparkles, ring, glow, light, material };
}

function buildDust(quality) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(quality.dust * 3);
  for (let i = 0; i < quality.dust; i += 1) {
    const radius = 2 + Math.random() * 16;
    const theta = Math.random() * Math.PI * 2;
    const y = -3 + Math.random() * 12;
    positions[i * 3] = Math.cos(theta) * radius;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(theta) * radius;
  }
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xcfeaff,
    size: 0.035,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  });
  return new THREE.Points(geometry, material);
}


export async function initScene(host) {
  if (!host) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: !isCoarsePointer(),
      alpha: true,
      powerPreference: "high-performance",
    });
  } catch (error) {
    return null;
  }

  const mobile = window.matchMedia("(max-width: 820px)").matches;
  const quality = {
    caveWidth: mobile ? 44 : 64,
    caveHeight: mobile ? 30 : 42,
    crystals: mobile ? 14 : 28,
    gemSegments: mobile ? 14 : 20,
    transmission: !mobile,
    dust: mobile ? 220 : 560,
  };

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x0a0d14, 0.017);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
  const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);

  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.setAttribute("aria-hidden", "true");
  host.appendChild(renderer.domElement);

  const environment = buildEnvironment();
  scene.environment = environment;
  if ("environmentIntensity" in scene) scene.environmentIntensity = 1.15;

  const cave = buildCave(quality);
  scene.add(cave.group);

  let gem;
  try {
    gem = await buildGem(quality);
  } catch (error) {
    renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
    throw error;
  }
  scene.add(gem.group);

  const dust = buildDust(quality);
  scene.add(dust);

  const ambient = new THREE.AmbientLight(0x3b4961, 0.55);
  scene.add(ambient);

  const warm = new THREE.PointLight(0xffb37a, 120, 42, 2);
  warm.position.set(-7, 5, 5);
  scene.add(warm);

  const cool = new THREE.PointLight(0x7cd8ff, 105, 42, 2);
  cool.position.set(8, -2, 6);
  scene.add(cool);

  const magenta = new THREE.PointLight(0xff8ad8, 82, 38, 2);
  magenta.position.set(1, 7, -8);
  scene.add(magenta);

  const spotlight = new THREE.SpotLight(0xfff4e0, 120, 34, Math.PI / 5.8, 1, 1.5);
  spotlight.position.set(2.4, 11, 5);
  spotlight.target.position.set(1.2, 0, 0);
  scene.add(spotlight, spotlight.target);

  const cursorLight = new THREE.PointLight(0x9ef0d0, 46, 16, 2);
  cursorLight.position.set(2, 0.6, 2);
  scene.add(cursorLight);

  const rayTargets = gem.meshes;

  const cameraPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.05, 7.6),
    new THREE.Vector3(-2.6, 1.7, 6.7),
    new THREE.Vector3(2.9, 0.8, 6.1),
    new THREE.Vector3(0.5, 2.3, 6.9),
    new THREE.Vector3(0, 0.7, 5.1),
  ]);
  const lookPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.5, 0.2, 0),
    new THREE.Vector3(0.8, 0.15, 0),
    new THREE.Vector3(0.1, 0.2, 0),
    new THREE.Vector3(0.3, 0.35, 0),
    new THREE.Vector3(0.4, 0.1, 0),
  ]);
  const gemPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.18, 0),
    new THREE.Vector3(-0.5, 0.28, -0.3),
    new THREE.Vector3(0.35, 0.35, 0.15),
    new THREE.Vector3(-0.1, 0.12, 0.5),
    new THREE.Vector3(0, 0.2, 0),
  ]);

  const layout = {
    mobile,
    baseGemX: 2.12,
    baseGemY: 0.15,
    baseScale: 1.3,
  };

  function updateLayout() {
    const mobileNow = window.matchMedia("(max-width: 820px)").matches;
    const compactNow = !mobileNow && window.innerWidth < 1200;
    layout.mobile = mobileNow;
    layout.baseGemX = mobileNow ? 0.35 : compactNow ? 2.85 : 2.12;
    layout.baseGemY = mobileNow ? -2.15 : 0.15;
    layout.baseScale = mobileNow ? 0.6 : compactNow ? 1.02 : 1.3;
  }

  updateLayout();
  gem.group.position.set(layout.baseGemX, layout.baseGemY, 0);
  gem.group.scale.setScalar(layout.baseScale);

  const pointer = new THREE.Vector2();
  const pointerSmooth = new THREE.Vector2();
  const raycaster = new THREE.Raycaster();
  const drag = {
    active: false,
    id: null,
    startX: 0,
    startY: 0,
    x: 0,
    y: 0,
    moved: 0,
  };
  const spin = { x: 0, y: 0 };
  let hovering = false;
  let targetScroll = 0;
  let smoothScroll = 0;
  let visible = !document.hidden;
  let frameId = 0;
  let time = 0;
  let destroyed = false;
  let lastFrame = 0;
  const frameInterval = mobile ? 1000 / 30 : 1000 / 60;
  const clock = new THREE.Clock();
  const bursts = [];

  function measure() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    updateLayout();
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    updateScroll();
  }

  function updateScroll() {
    const doc = document.documentElement;
    const max = doc.scrollHeight - window.innerHeight;
    targetScroll = max > 0 ? clamp(window.scrollY / max, 0, 1) : 0;
  }

  function isUiTarget(target) {
    return !!(target && target.closest && target.closest("a, button, input, textarea, select, label, [role='button']"));
  }

  function setPointer(event) {
    pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(event.clientY / window.innerHeight) * 2 + 1;
  }

  function hitGem() {
    raycaster.setFromCamera(pointer, camera);
    return raycaster.intersectObjects(rayTargets, false).length > 0;
  }

  function onPointerMove(event) {
    setPointer(event);

    if (drag.active && event.pointerId === drag.id) {
      const dx = event.clientX - drag.startX;
      const dy = event.clientY - drag.startY;
      drag.moved = Math.max(drag.moved, Math.hypot(dx, dy));
      if (event.pointerType === "mouse") {
        spin.y = drag.x + dx * 0.008;
        spin.x = drag.y + dy * 0.006;
        if (event.cancelable) event.preventDefault();
      }
      return;
    }

    if (isUiTarget(event.target)) {
      hovering = false;
      return;
    }

    hovering = !drag.active && hitGem();
    document.body.classList.toggle("gem-hover", hovering);
  }

  function onPointerDown(event) {
    if (isUiTarget(event.target)) return;
    setPointer(event);
    if (!hitGem()) return;

    drag.active = true;
    drag.id = event.pointerId;
    drag.startX = event.clientX;
    drag.startY = event.clientY;
    drag.x = spin.y;
    drag.y = spin.x;
    drag.moved = 0;
  }

  function onPointerUp(event) {
    if (!drag.active || event.pointerId !== drag.id) return;

    const wasTap = drag.moved < 7;
    drag.active = false;
    drag.id = null;
    document.body.classList.remove("gem-hover");

    if (wasTap) {
      const world = new THREE.Vector3();
      gem.group.getWorldPosition(world);
      spawnBurst(world);
    }
  }

  function onPointerCancel() {
    drag.active = false;
    drag.id = null;
  }

  function onPointerLeave() {
    hovering = false;
    document.body.classList.remove("gem-hover");
  }

  function spawnBurst(origin) {
    const count = quality.transmission ? 100 : 56;
    const positions = new Float32Array(count * 3);
    const velocities = [];

    for (let i = 0; i < count; i += 1) {
      positions[i * 3] = 0;
      positions[i * 3 + 1] = 0;
      positions[i * 3 + 2] = 0;

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 0.8 + Math.random() * 2.4;
      velocities.push(
        new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * speed,
          Math.cos(phi) * speed * 0.8,
          Math.sin(phi) * Math.sin(theta) * speed
        )
      );
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({
      color: 0xdffbf2,
      size: 0.055,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geometry, material);
    points.position.copy(origin);
    scene.add(points);

    const ringGeometry = new THREE.RingGeometry(0.35, 0.42, 48);
    const ringMaterial = new THREE.MeshBasicMaterial({
      color: 0x9ef0d0,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.position.copy(origin);
    ring.lookAt(camera.position);
    scene.add(ring);

    bursts.push({
      points: points,
      velocities: velocities,
      ring: ring,
      life: 0,
      maxLife: 1.25,
    });
  }

  function updateBursts(delta) {
    for (let i = bursts.length - 1; i >= 0; i -= 1) {
      const burst = bursts[i];
      burst.life += delta;
      const progress = burst.life / burst.maxLife;

      if (progress >= 1) {
        scene.remove(burst.points);
        burst.points.geometry.dispose();
        burst.points.material.dispose();
        scene.remove(burst.ring);
        burst.ring.geometry.dispose();
        burst.ring.material.dispose();
        bursts.splice(i, 1);
        continue;
      }

      const position = burst.points.geometry.attributes.position;
      for (let j = 0; j < burst.velocities.length; j += 1) {
        const velocity = burst.velocities[j];
        position.array[j * 3] += velocity.x * delta;
        position.array[j * 3 + 1] += velocity.y * delta;
        position.array[j * 3 + 2] += velocity.z * delta;
        velocity.multiplyScalar(0.965);
      }
      position.needsUpdate = true;
      burst.points.material.opacity = 0.95 * (1 - progress);
      burst.ring.scale.setScalar(1 + progress * 5.5);
      burst.ring.material.opacity = 0.65 * (1 - progress);
    }
  }

  function frame(now) {
    if (destroyed) return;
    frameId = window.requestAnimationFrame(frame);
    if (!visible) return;
    if (now - lastFrame < frameInterval) return;
    lastFrame = now;

    const delta = Math.min(clock.getDelta(), 0.05);
    time += delta;

    smoothScroll += (targetScroll - smoothScroll) * 0.055;
    pointerSmooth.lerp(pointer, 0.065);

    const p = clamp(smoothScroll, 0, 1);
    const motion = mobile ? 0.5 : 1;
    const camPos = cameraPath.getPoint(p);
    const look = lookPath.getPoint(p);

    camera.position.set(
      camPos.x * motion + pointerSmooth.x * 0.34,
      camPos.y + pointerSmooth.y * 0.16,
      camPos.z
    );
    camera.lookAt(
      look.x + pointerSmooth.x * 0.18,
      look.y - pointerSmooth.y * 0.12,
      look.z
    );

    const gemPos = gemPath.getPoint(p);
    const retreat = clamp((p - 0.08) / 0.42, 0, 1);
    const hoverScale = hovering ? 1.035 : 1;
    gem.group.position.set(
      layout.baseGemX + gemPos.x * motion + retreat * (layout.mobile ? 0.9 : 3.1),
      layout.baseGemY + gemPos.y + retreat * (layout.mobile ? 0.8 : 1.5),
      gemPos.z - retreat * 2.8
    );
    gem.group.scale.setScalar(layout.baseScale * (1 - retreat * 0.34) * hoverScale);

    gem.group.rotation.y += delta * (0.22 + Math.abs(pointerSmooth.x) * 0.2) + (targetScroll - smoothScroll) * 0.08;
    gem.group.rotation.y += spin.y * 0.015;
    gem.group.rotation.x = -0.04 + spin.x * 0.012 + pointerSmooth.y * 0.07;
    gem.group.rotation.z = Math.sin(time * 0.32) * 0.035;

    gem.light.intensity = 18 + (hovering ? 12 : 0) + Math.sin(time * 1.8) * 2;
    gem.sparkles.rotation.y = time * 0.08;
    gem.sparkles.rotation.z = Math.sin(time * 0.2) * 0.1;
    gem.ring.visible = !layout.mobile;
    gem.ring.rotation.z = time * 0.18;
    gem.ring.material.opacity = 0.25 + Math.sin(time * 1.3) * 0.08;
    gem.glow.material.opacity = 0.12 + Math.sin(time * 1.1) * 0.025 + (hovering ? 0.06 : 0);
    gem.material.emissiveIntensity = layout.mobile ? 0.5 : 0.35;

    cursorLight.position.set(
      layout.baseGemX + pointerSmooth.x * 2.6,
      0.8 + pointerSmooth.y * 1.6,
      1.8
    );
    cursorLight.intensity = 38 + (hovering ? 26 : 0);

    dust.rotation.y += delta * 0.012;
    dust.position.y = Math.sin(time * 0.14) * 0.15;

    cave.crystals.rotation.y = time * 0.004;

    updateBursts(delta);

    renderer.render(scene, camera);
  }

  function onVisibility() {
    visible = !document.hidden;
    if (visible) clock.getDelta();
  }

  function onResize() {
    measure();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    window.cancelAnimationFrame(frameId);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerCancel);
    window.removeEventListener("pointerleave", onPointerLeave);
    window.removeEventListener("blur", onPointerLeave);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("scroll", updateScroll);
    document.removeEventListener("visibilitychange", onVisibility);
    document.body.classList.remove("gem-hover");

    scene.traverse(function (object) {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        if (Array.isArray(object.material)) {
          object.material.forEach(function (material) { material.dispose(); });
        } else {
          object.material.dispose();
        }
      }
    });

    environment.dispose();
    if (gem.glow.material.map) gem.glow.material.map.dispose();
    renderer.dispose();
    if (renderer.domElement.parentNode) renderer.domElement.parentNode.removeChild(renderer.domElement);
  }

  window.addEventListener("pointermove", onPointerMove, { passive: false });
  window.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("pointercancel", onPointerCancel);
  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("scroll", updateScroll, { passive: true });

  measure();
  updateScroll();
  smoothScroll = targetScroll;
  frame(0);

  return { destroy: destroy };
}
