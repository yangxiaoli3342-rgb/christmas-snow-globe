import * as THREE from 'three';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { GLTFLoader } from '../vendor/loaders/GLTFLoader.js';
import { EffectComposer } from '../vendor/postprocessing/EffectComposer.js';
import { RenderPass } from '../vendor/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../vendor/postprocessing/UnrealBloomPass.js';
import { OutputPass } from '../vendor/postprocessing/OutputPass.js';
import {
  createGlowTexture,
  createSnowflakeTexture,
  createWoodTextures,
  createFlockBumpTexture,
  createSnowStuccoTextures,
  createKnittedScarfTextures,
  createGlassEnvMap,
} from './textures.js';

/**
 * V3 Blender-Powered Interactive Snow Globe
 * Loads the handcrafted Blender 5.2 Cycles diorama GLB (flocked teddy bears,
 * multi-branch snow-flocked pine forest, storybook cottage, vintage streetlamp,
 * stone campfire, muted satin gifts, turned pine wood base, snow cap)
 * and pairs it with real-time crystal glass, 3D swirling snowflakes,
 * interactive raycasting, and flying 3D Wish Stars.
 */

const GLOBE_RADIUS = 2.42;
const GLOBE_CENTER_Y = 1.92;
const GROUND_Y = 0.62;
const HERO_TREE_POS = new THREE.Vector3(0.76, GROUND_Y, -0.20);
const HERO_TREE_HEIGHT = 2.22;

function createStarShape(outerR = 0.088, innerR = 0.042) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const angle = (i * Math.PI) / 5 - Math.PI / 2;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

export class SnowGlobeScene {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.pointerDownPos = { x: 0, y: 0 };
    this.activePointers = new Set();
    this.wasMultiTouch = false;
    this._lastAspect = null;

    this.giftBoxes = [];
    this.bears = [];
    this.wishStars = [];
    this.flyingStars = [];
    this.bearBounce = new Map();
    this.flames = [];
    this.emissiveMats = [];
    this.hoveredInteractive = null;

    this.shakeEnergy = 0;
    this.warmLightsOn = true;
    this.warmLightBoost = 1.0;
    this.mood = 'night';
    this.pendingWishes = null;

    this._initRendererAndPost();
    this._initTextures();
    this._initLights();
    this._buildBackdropStars();
    this._buildWishStarContainer();
    this._buildSnowfall();
    this._buildWishParticleSystems();
    this._buildGlassDome();
    this._loadBlenderDiorama();
    this._bindEvents();

    this._animate();
  }

  _initRendererAndPost() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Math.min(w, h) < 520 ? 1.75 : 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 100);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.055;
    this.controls.enablePan = false;
    this.controls.minPolarAngle = Math.PI * 0.15;
    this.controls.maxPolarAngle = Math.PI * 0.55;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 0.32;

    this._applyResponsiveCamera(w, h, true);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.30, 0.58, 0.90);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());
  }

  _applyResponsiveCamera(w, h, forceInitial = false) {
    const aspect = w / Math.max(h, 1);
    const isPortrait = aspect < 0.92;
    const baseDist = 9.91;
    // Keep full snow globe (radius 2.42) framed inside ~85% of portrait viewport width
    const desiredDist = isPortrait
      ? Math.max(baseDist, Math.min(20.5, 8.65 / Math.max(aspect, 0.38)))
      : baseDist;
    const targetY = isPortrait ? 1.96 : 2.12;

    this.controls.minDistance = Math.max(5.2, desiredDist * 0.52);
    this.controls.maxDistance = Math.max(13.5, desiredDist * 1.38);

    if (forceInitial) {
      this.controls.target.set(0, targetY, 0);
      const dir = new THREE.Vector3(0.22, 3.22 - 2.12, 9.85).normalize();
      this.camera.position.copy(this.controls.target).addScaledVector(dir, desiredDist);
      this.controls.update();
      this._lastAspect = aspect;
      return;
    }

    if (this._lastAspect === null || Math.abs(aspect - this._lastAspect) > 0.08) {
      const offset = this.camera.position.clone().sub(this.controls.target);
      if (offset.lengthSq() < 0.0001) offset.set(0.22, 1.1, 9.85);
      offset.normalize().multiplyScalar(desiredDist);
      this.controls.target.y = targetY;
      this.camera.position.copy(this.controls.target).add(offset);
      this.controls.update();
      this._lastAspect = aspect;
    }
  }

  _initTextures() {
    this.tex = {
      wood: createWoodTextures(),
      flockBump: createFlockBumpTexture(),
      stucco: createSnowStuccoTextures(),
      scarf: createKnittedScarfTextures(),
      snowflake: createSnowflakeTexture(),
      glowWarm: createGlowTexture('rgba(255,244,205,1)', 'rgba(255,186,92,0.42)'),
      glowSoft: createGlowTexture('rgba(255,255,255,1)', 'rgba(220,236,255,0.35)'),
    };
  }

  _initLights() {
    this.globeRoot = new THREE.Group();
    this.scene.add(this.globeRoot);

    this.envMaps = {
      night: createGlassEnvMap(this.renderer, 'night'),
      warm: createGlassEnvMap(this.renderer, 'window'),
    };
    this.scene.environment = this.envMaps.night;

    this.hemiLight = new THREE.HemisphereLight(0xc2d8ff, 0x3b2c22, 0.78);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xe4f0ff, 1.25);
    this.keyLight.position.set(-4.8, 7.6, 5.4);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 22;
    const d = 3.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xffd2a0, 0.85);
    this.rimLight.position.set(4.8, 3.4, -4.4);
    this.scene.add(this.rimLight);

    // Practical warm diorama lights matching the Blender setup!
    this.practicalLights = [];
    const addPractical = (color, intensity, dist, pos) => {
      const pl = new THREE.PointLight(color, intensity, dist, 1.65);
      pl.position.set(...pos);
      this.globeRoot.add(pl);
      this.practicalLights.push({ light: pl, base: intensity });
      return pl;
    };

    // Hearth doorway glow, vintage streetlamp, campfire, and 4 rim fairy-light washes (balanced for crisp contrast)
    addPractical(0xff9c42, 1.45, 3.6, [-0.40, 0.98, 0.35]);
    addPractical(0xffc266, 1.35, 3.4, [0.12, 1.88, 0.02]);
    this.campfireLight = addPractical(0xff7426, 2.2, 3.0, [-0.04, 0.90, 0.94]);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      addPractical(0xffb85c, 0.72, 2.8, [Math.cos(a) * 1.65, 0.82, Math.sin(a) * 1.65]);
    }
  }

  _buildBackdropStars() {
    const count = 380;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 20 + Math.random() * 28;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.85 - 2;
      pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.starfield = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        size: 0.20,
        map: this.tex.glowWarm,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.scene.add(this.starfield);
  }

  _buildWishStarContainer() {
    this.wishStarGroup = new THREE.Group();
    this.wishStarGroup.position.copy(HERO_TREE_POS);
    this.globeRoot.add(this.wishStarGroup);
  }

  _loadBlenderDiorama() {
    if (this._isLoadingDiorama || this.dioramaModel) return;
    this._isLoadingDiorama = true;
    const loader = new GLTFLoader();
    const fallbackTotalBytes = 1620000;
    this.callbacks.onLoadProgress?.(4);
    loader.load(
      './assets/cozy_snow_globe_diorama.glb?v=opt2',
      (gltf) => {
        this._isLoadingDiorama = false;
        const model = gltf.scene;
        this.dioramaModel = model;
        this.globeRoot.add(model);

        const giftLabels = {
          Gift_Blue: '雾霾蓝礼盒',
          Gift_Mauve: '烟紫缎带盒',
          Gift_Mini: '雪夜迷你盲盒',
          Gift_Gold: '流金隐藏礼盒',
        };
        const bearLabels = {
          Bear_CocoaRose: '可可绒绒熊',
          Bear_CreamSnow: '奶油围巾熊',
        };

        // Enhance imported Blender meshes with tactile PBR textures & interactive bindings
        model.traverse((node) => {
          if (giftLabels[node.name]) {
            node.userData.interactiveType = 'gift';
            node.userData.label = giftLabels[node.name];
            node.userData.baseY = node.position.y;
            node.userData.bounceOffset = this.giftBoxes.length * 1.4;
            node.traverse((ch) => {
              if (ch.isMesh) ch.userData.interactiveRoot = node;
            });
            this.giftBoxes.push(node);
          }
          if (bearLabels[node.name]) {
            node.userData.interactiveType = 'bear';
            node.userData.label = bearLabels[node.name];
            node.userData.baseY = node.position.y;
            node.traverse((ch) => {
              if (ch.isMesh) ch.userData.interactiveRoot = node;
            });
            this.bears.push(node);
          }

          if (!node.isMesh) return;
          node.castShadow = true;
          node.receiveShadow = true;

          const name = node.name || '';
          const matName = node.material?.name || '';

          if (name.startsWith('Wood_Base')) {
            // Generate clean cylindrical UVs on Blender-lathed wood base so horizontal pine woodgrain shows crisply!
            const geo = node.geometry;
            const pos = geo.attributes.position;
            const uvs = new Float32Array(pos.count * 2);
            for (let i = 0; i < pos.count; i++) {
              const x = pos.getX(i);
              const y = pos.getY(i);
              const z = pos.getZ(i);
              const u = Math.atan2(z, x) / (Math.PI * 2) + 0.5;
              const v = y * 1.95;
              uvs[i * 2] = u;
              uvs[i * 2 + 1] = v;
            }
            geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
            node.material = new THREE.MeshStandardMaterial({
              color: 0xd4bea0,
              map: this.tex.wood.map,
              bumpMap: this.tex.wood.bumpMap,
              bumpScale: 0.05,
              roughness: 0.50,
              metalness: 0.04,
            });
          } else if (matName === 'M_FrostedPine' || name.startsWith('Pine_')) {
            // Compute real Normal.Y + noise snow-dusted evergreen vertex colors directly in Three.js!
            const geo = node.geometry;
            if (!geo.attributes.normal) geo.computeVertexNormals();
            const pos = geo.attributes.position;
            const norm = geo.attributes.normal;
            const colors = new Float32Array(pos.count * 3);
            for (let i = 0; i < pos.count; i++) {
              const ny = norm.getY(i);
              const px = pos.getX(i);
              const py = pos.getY(i);
              const pz = pos.getZ(i);
              const n = 0.5 + 0.5 * Math.sin(px * 21.3 + py * 17.9 + pz * 23.7);
              const fac = ny + n * 0.45;
              if (fac > 0.68) {
                // Thick frosted snow resting on top of pine boughs
                colors[i * 3] = 0.92;
                colors[i * 3 + 1] = 0.94;
                colors[i * 3 + 2] = 0.96;
              } else if (fac < 0.46) {
                // Rich deep winter spruce evergreen needles underneath!
                colors[i * 3] = 0.05;
                colors[i * 3 + 1] = 0.16;
                colors[i * 3 + 2] = 0.09;
              } else {
                const t = (fac - 0.46) / 0.22;
                colors[i * 3] = 0.05 + t * 0.87;
                colors[i * 3 + 1] = 0.16 + t * 0.78;
                colors[i * 3 + 2] = 0.09 + t * 0.87;
              }
            }
            geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
            node.material = new THREE.MeshPhysicalMaterial({
              color: 0xffffff,
              vertexColors: true,
              bumpMap: this.tex.flockBump,
              bumpScale: 0.04,
              roughness: 0.90,
              sheen: 0.30,
              sheenColor: new THREE.Color(0xffffff),
            });
          } else if (matName === 'M_FluffySnow' || matName === 'M_FrostedStucco') {
            node.material = new THREE.MeshPhysicalMaterial({
              color: matName === 'M_FrostedStucco' ? 0xf3eee6 : 0xf7f8fb,
              map: this.tex.stucco.map,
              bumpMap: this.tex.stucco.bumpMap,
              bumpScale: matName === 'M_FrostedStucco' ? 0.065 : 0.045,
              roughness: 0.86,
              sheen: 0.55,
              sheenColor: new THREE.Color(0xffffff),
            });
            if (name === 'Dome_Top_SnowCap') {
              node.material.side = THREE.DoubleSide;
              node.castShadow = false;
              node.renderOrder = 12;
            }
          } else if (matName === 'M_BearCocoa' || matName === 'M_BearCream' || matName === 'M_SantaRed' || matName === 'M_BearPink') {
            const colMap = {
              M_BearCocoa: 0xd4a49a,
              M_BearCream: 0xf7f1e6,
              M_SantaRed: 0xb82936,
              M_BearPink: 0xf4b2bc,
            };
            node.material = new THREE.MeshPhysicalMaterial({
              color: colMap[matName],
              bumpMap: this.tex.flockBump,
              bumpScale: 0.028,
              roughness: 0.94,
              sheen: 1.0,
              sheenColor: new THREE.Color(0xfff6ee),
              sheenRoughness: 0.65,
            });
          } else if (matName === 'M_KnittedScarf') {
            node.material = new THREE.MeshPhysicalMaterial({
              map: this.tex.scarf.map,
              bumpMap: this.tex.scarf.bumpMap,
              bumpScale: 0.032,
              roughness: 0.92,
              sheen: 0.85,
              sheenColor: new THREE.Color(0xffeae8),
            });
          } else if (matName === 'M_WarmTimber') {
            node.material = new THREE.MeshStandardMaterial({
              color: 0x7b5234,
              map: this.tex.wood.map,
              bumpMap: this.tex.wood.bumpMap,
              bumpScale: 0.025,
              roughness: 0.72,
            });
          } else if (matName === 'M_FairyGlow' || matName === 'M_LampGlow' || matName === 'M_WindowGlow' || matName === 'M_FlameOuter' || matName === 'M_FlameInner') {
            const specs = {
              M_FairyGlow:  { c: 0xfff0c4, e: 0xffb347, i: 2.2 },
              M_LampGlow:   { c: 0xfff3cc, e: 0xffba4d, i: 2.6 },
              M_WindowGlow: { c: 0xffe4ad, e: 0xffa03c, i: 1.9 },
              M_FlameOuter: { c: 0xff6a24, e: 0xff4810, i: 2.6 },
              M_FlameInner: { c: 0xffd25a, e: 0xffaa22, i: 3.0 },
            }[matName];
            const emMat = new THREE.MeshStandardMaterial({
              color: specs.c,
              emissive: specs.e,
              emissiveIntensity: specs.i,
              roughness: 0.15,
            });
            node.material = emMat;
            node.castShadow = false;
            this.emissiveMats.push({ mat: emMat, base: specs.i });
            if (name.startsWith('Flame_')) {
              node.userData.phase = this.flames.length * 1.9;
              this.flames.push(node);
            }
          }
        });

        if (this.pendingWishes) {
          this.syncWishes(this.pendingWishes.wishes, this.pendingWishes.latestId);
          this.pendingWishes = null;
        }
        this.callbacks.onReady?.();
        this.callbacks.onLoadProgress?.(100);
        this.callbacks.onLoadReady?.();
      },
      (xhr) => {
        const total = xhr.lengthComputable && xhr.total > 0 ? xhr.total : fallbackTotalBytes;
        const pct = Math.min(96, Math.max(6, Math.round((xhr.loaded / total) * 100)));
        this.callbacks.onLoadProgress?.(pct);
      },
      (err) => {
        this._isLoadingDiorama = false;
        console.error('Failed to load Blender GLB:', err);
        this.callbacks.onLoadError?.(err);
      }
    );
  }

  retryLoadDiorama() {
    if (this.dioramaModel) return;
    this._loadBlenderDiorama();
  }

  _buildSnowfall() {
    const safeR = GLOBE_RADIUS - 0.16;
    const fillInSphere = (arr, vel, count, speedScale) => {
      for (let i = 0; i < count; i++) {
        let x, y, z;
        do {
          x = (Math.random() * 2 - 1) * safeR;
          y = (Math.random() * 2 - 1) * safeR;
          z = (Math.random() * 2 - 1) * safeR;
        } while (x * x + y * y + z * z > safeR * safeR || GLOBE_CENTER_Y + y < GROUND_Y + 0.12);
        arr[i * 3] = x;
        arr[i * 3 + 1] = GLOBE_CENTER_Y + y;
        arr[i * 3 + 2] = z;
        vel[i * 3] = (Math.random() - 0.5) * 0.12;
        vel[i * 3 + 1] = -(0.14 + Math.random() * 0.22) * speedScale;
        vel[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
      }
    };

    const flakeCount = 220;
    const fPos = new Float32Array(flakeCount * 3);
    const fVel = new Float32Array(flakeCount * 3);
    fillInSphere(fPos, fVel, flakeCount, 0.85);
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    this.crystalFlakes = new THREE.Points(
      fGeo,
      new THREE.PointsMaterial({
        size: 0.11,
        map: this.tex.snowflake,
        transparent: true,
        opacity: 0.86,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.crystalVel = fVel;
    this.globeRoot.add(this.crystalFlakes);

    const dustCount = 720;
    const dPos = new Float32Array(dustCount * 3);
    const dVel = new Float32Array(dustCount * 3);
    fillInSphere(dPos, dVel, dustCount, 1.1);
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    this.snowDust = new THREE.Points(
      dGeo,
      new THREE.PointsMaterial({
        size: 0.048,
        map: this.tex.glowSoft,
        color: 0xfffaf0,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.dustVel = dVel;
    this.globeRoot.add(this.snowDust);
  }

  _buildWishParticleSystems() {
    // 1. Persistent floating golden Wish Stardust inside the snow globe (grows with each wish & swirls on shake!)
    const maxWishDust = 320;
    const wdPos = new Float32Array(maxWishDust * 3);
    const wdVel = new Float32Array(maxWishDust * 3);
    const safeR = GLOBE_RADIUS - 0.22;
    for (let i = 0; i < maxWishDust; i++) {
      let x, y, z;
      do {
        x = (Math.random() * 2 - 1) * safeR;
        y = (Math.random() * 2 - 1) * safeR;
        z = (Math.random() * 2 - 1) * safeR;
      } while (x * x + y * y + z * z > safeR * safeR || GLOBE_CENTER_Y + y < GROUND_Y + 0.18);
      wdPos[i * 3] = x;
      wdPos[i * 3 + 1] = GLOBE_CENTER_Y + y;
      wdPos[i * 3 + 2] = z;
      wdVel[i * 3] = (Math.random() - 0.5) * 0.12;
      wdVel[i * 3 + 1] = -0.08 - Math.random() * 0.14;
      wdVel[i * 3 + 2] = (Math.random() - 0.5) * 0.12;
    }
    const wdGeo = new THREE.BufferGeometry();
    wdGeo.setAttribute('position', new THREE.BufferAttribute(wdPos, 3));
    wdGeo.setDrawRange(0, 32); // scales up as user writes more wishes!
    this.wishDust = new THREE.Points(
      wdGeo,
      new THREE.PointsMaterial({
        size: 0.095,
        map: this.tex.glowWarm,
        color: 0xffe494,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.wishDustVel = wdVel;
    this.wishDustMax = maxWishDust;
    this.globeRoot.add(this.wishDust);

    // 2. Comet Sparkle Trail Pool for newly written Wish Stars flying into the snow globe!
    const trailMax = 220;
    const trPos = new Float32Array(trailMax * 3);
    const trLife = new Float32Array(trailMax);
    const trVel = new Float32Array(trailMax * 3);
    for (let i = 0; i < trailMax; i++) {
      trPos[i * 3 + 1] = -99; // hidden until spawned
      trLife[i] = 0;
    }
    const trGeo = new THREE.BufferGeometry();
    trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3));
    this.trailPoints = new THREE.Points(
      trGeo,
      new THREE.PointsMaterial({
        size: 0.13,
        map: this.tex.glowWarm,
        color: 0xfff0b5,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.trailLife = trLife;
    this.trailVel = trVel;
    this.trailCursor = 0;
    this.trailMax = trailMax;
    this.globeRoot.add(this.trailPoints);
  }

  _spawnTrailSpark(worldLocalPos, speed = 0.25) {
    const idx = this.trailCursor % this.trailMax;
    this.trailCursor++;
    const arr = this.trailPoints.geometry.attributes.position.array;
    arr[idx * 3] = worldLocalPos.x + (Math.random() - 0.5) * 0.06;
    arr[idx * 3 + 1] = worldLocalPos.y + (Math.random() - 0.5) * 0.06;
    arr[idx * 3 + 2] = worldLocalPos.z + (Math.random() - 0.5) * 0.06;
    this.trailVel[idx * 3] = (Math.random() - 0.5) * speed;
    this.trailVel[idx * 3 + 1] = (Math.random() - 0.3) * speed;
    this.trailVel[idx * 3 + 2] = (Math.random() - 0.5) * speed;
    this.trailLife[idx] = 0.7 + Math.random() * 0.45;
  }

  _buildGlassDome() {
    // Crystal-clear Fresnel glass dome (NO opaque white disc in daylight!)
    const rimMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uRimColor: { value: new THREE.Color('#dceaff') },
        uWarmRim: { value: new THREE.Color('#ffd498') },
        uOpacityScale: { value: 1.0 },
      },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vV;
        varying vec3 vP;
        void main() {
          vP = position;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vN = normalize(mat3(modelMatrix) * normal);
          vV = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uRimColor;
        uniform vec3 uWarmRim;
        uniform float uOpacityScale;
        varying vec3 vN;
        varying vec3 vV;
        varying vec3 vP;
        void main() {
          // Clip bottom cleanly at wooden base rim
          if (vP.y < -1.42) discard;
          float ndv = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);
          float fresnel = pow(1.0 - ndv, 3.6);
          float warmZone = smoothstep(0.1, -1.5, vP.y);
          vec3 col = mix(uRimColor, uWarmRim, warmZone * 0.52);

          // Crisp subtle pearl specular gleam on upper-left (no oversized white orb!)
          vec3 l1 = normalize(vec3(-0.62, 0.56, 0.55));
          vec3 h1 = normalize(l1 + normalize(vV));
          float s1 = pow(max(dot(normalize(vN), h1), 0.0), 260.0) * 0.58;

          float a = clamp((fresnel * 0.38 + s1) * uOpacityScale, 0.0, 0.62);
          gl_FragColor = vec4(col + vec3(s1), a);
        }
      `,
    });
    this.glassRimMat = rimMat;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS, 72, 54), rimMat);
    dome.position.y = GLOBE_CENTER_Y;
    dome.renderOrder = 10;
    this.globeRoot.add(dome);
  }

  // --- PUBLIC CONTROLS ---

  setMood(mood) {
    this.mood = mood === 'warm' ? 'warm' : 'night';
    const isWarm = this.mood === 'warm';
    this.scene.environment = this.envMaps[this.mood];

    // Match 3D lighting color temperature to P4/P5 Warm Golden Afterglow vs P6/P7 Snowy Night!
    this.hemiLight.intensity = isWarm ? 0.92 : 0.76;
    this.hemiLight.color.setHex(isWarm ? 0xffe4bd : 0xc2d8ff);
    this.hemiLight.groundColor.setHex(isWarm ? 0x6b4326 : 0x3b2c22);
    this.keyLight.intensity = isWarm ? 1.42 : 1.22;
    this.keyLight.color.setHex(isWarm ? 0xffdfb0 : 0xe4f0ff);
    this.rimLight.intensity = isWarm ? 1.05 : 0.85;
    this.rimLight.color.setHex(isWarm ? 0xffb866 : 0xffd2a0);

    this.starfield.visible = !isWarm;
    this.bloomPass.strength = isWarm ? 0.12 : 0.22;
    this.renderer.toneMappingExposure = isWarm ? 0.92 : 0.98;
    this.glassRimMat.uniforms.uRimColor.value.set(isWarm ? '#ffe4ba' : '#dceaff');
    this.glassRimMat.uniforms.uWarmRim.value.set(isWarm ? '#ffbe70' : '#ffd498');
    this.glassRimMat.uniforms.uOpacityScale.value = isWarm ? 0.86 : 1.0;
    return this.mood;
  }

  triggerShake() {
    this.shakeEnergy = 1.0;
    for (const vel of [this.crystalVel, this.dustVel, this.wishDustVel]) {
      if (!vel) continue;
      for (let i = 0; i < vel.length / 3; i++) {
        vel[i * 3] = (Math.random() - 0.5) * 2.2;
        vel[i * 3 + 1] = 0.7 + Math.random() * 1.9;
        vel[i * 3 + 2] = (Math.random() - 0.5) * 2.2;
      }
    }
    // Lift all perched Wish Stars off the tree so they dance & swirl inside the crystal globe with the snow!
    this.wishStars.forEach((star) => {
      if (star.userData.isFlyingIn) return;
      star.userData.swirlTimer = 2.6 + Math.random() * 1.1;
      star.userData.vel.set(
        (Math.random() - 0.5) * 1.9,
        0.75 + Math.random() * 1.15,
        (Math.random() - 0.5) * 1.9
      );
      // Burst of golden sparks on lift-off
      const gPos = star.position.clone().add(HERO_TREE_POS);
      for (let k = 0; k < 5; k++) this._spawnTrailSpark(gPos, 0.55);
    });
  }

  toggleWarmLights() {
    this.warmLightsOn = !this.warmLightsOn;
    return this.warmLightsOn;
  }

  setAutoRotate(enabled) {
    this.controls.autoRotate = enabled;
  }

  _getTreeSlotPosition(index) {
    const idx = index % 16;
    const t = 0.22 + (idx / 16) * 0.64;
    const y = HERO_TREE_HEIGHT * (0.14 + t * 0.82);
    const r = 0.70 * Math.pow(1 - t, 0.88) * 1.06 + 0.06;
    const angle = idx * 2.39996 + 0.45;
    return new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);
  }

  syncWishes(wishes, animateLatestId = null) {
    while (this.wishStarGroup.children.length > 0) {
      this.wishStarGroup.remove(this.wishStarGroup.children[0]);
    }
    this.wishStars = [];
    this.flyingStars = [];

    const starGeo = new THREE.ExtrudeGeometry(createStarShape(0.088, 0.042), {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 2,
    });
    starGeo.center();

    // Scale persistent golden Wish Stardust inside the globe with number of wishes!
    if (this.wishDust) {
      const activeDust = Math.min(this.wishDustMax, Math.max(24, wishes.length * 18));
      this.wishDust.geometry.setDrawRange(0, activeDust);
    }

    wishes.forEach((wish, index) => {
      const targetPos = this._getTreeSlotPosition(index);
      const starMat = new THREE.MeshStandardMaterial({
        color: 0xfff0aa,
        emissive: 0xffc14a,
        emissiveIntensity: 2.25,
        roughness: 0.16,
        metalness: 0.6,
      });
      const star = new THREE.Mesh(starGeo, starMat);
      star.userData = {
        interactiveType: 'wish',
        wish,
        phase: index * 0.9,
        homePos: targetPos.clone(),
        vel: new THREE.Vector3(),
        swirlTimer: 0,
        isFlyingIn: false,
        arrivalPop: 0,
        interactiveRoot: null,
      };
      star.userData.interactiveRoot = star;

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.tex.glowWarm,
          transparent: true,
          opacity: 0.86,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      glow.scale.set(0.40, 0.40, 1);
      star.add(glow);

      if (animateLatestId && wish.id === animateLatestId) {
        // Start outside the lower-front of the snow globe and spiral gracefully inside onto the pine tree!
        const startPos = new THREE.Vector3(-0.76, 0.12, 3.25);
        star.position.copy(startPos);
        star.userData.isFlyingIn = true;
        this.flyingStars.push({
          mesh: star,
          start: startPos,
          end: targetPos.clone(),
          t: 0,
          duration: 1.85,
        });
      } else {
        star.position.copy(targetPos);
      }
      this.wishStarGroup.add(star);
      this.wishStars.push(star);
    });
  }

  // --- EVENTS ---

  _bindEvents() {
    const dom = this.renderer.domElement;

    const handleResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / Math.max(h, 1);
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, Math.min(w, h) < 520 ? 1.75 : 2));
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      this._applyResponsiveCamera(w, h, false);
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', () => setTimeout(handleResize, 120));

    dom.addEventListener('pointerdown', (e) => {
      this.activePointers.add(e.pointerId);
      if (this.activePointers.size > 1) {
        this.wasMultiTouch = true;
      } else {
        this.wasMultiTouch = false;
        this.pointerDownPos = { x: e.clientX, y: e.clientY };
      }
    });

    dom.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this._updateHover();
    });

    dom.addEventListener('pointercancel', (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 0) this.wasMultiTouch = false;
    });

    dom.addEventListener('pointerup', (e) => {
      this.activePointers.delete(e.pointerId);
      if (this.wasMultiTouch) {
        if (this.activePointers.size === 0) this.wasMultiTouch = false;
        return;
      }
      const maxMove = e.pointerType === 'touch' ? 12 : 6;
      if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > maxMove) return;
      const rect = dom.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      const hit = this._pickInteractive();
      if (!hit) return;

      const type = hit.userData.interactiveType;
      if (type === 'gift') {
        this.callbacks.onGiftClick?.(hit.userData.label);
      } else if (type === 'wish') {
        this.callbacks.onWishClick?.(hit.userData.wish);
      } else if (type === 'bear') {
        this.bearBounce.set(hit, 1.0);
        this.callbacks.onBearClick?.(hit.userData.label);
      }
    });
  }

  _pickInteractive() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const candidates = [...this.wishStars, ...this.giftBoxes, ...this.bears];
    const hits = this.raycaster.intersectObjects(candidates, true);
    for (const h of hits) {
      if (h.object.userData.interactiveRoot) return h.object.userData.interactiveRoot;
    }
    return null;
  }

  _updateHover() {
    const hit = this._pickInteractive();
    this.hoveredInteractive = hit;
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    if (!this.callbacks.onHoverChange) return;
    if (!hit) {
      this.callbacks.onHoverChange(null);
    } else if (hit.userData.interactiveType === 'gift') {
      this.callbacks.onHoverChange(`拆开「${hit.userData.label}」`);
    } else if (hit.userData.interactiveType === 'wish') {
      this.callbacks.onHoverChange('轻触阅读这颗心愿星');
    } else if (hit.userData.interactiveType === 'bear') {
      this.callbacks.onHoverChange(`轻抚「${hit.userData.label}」`);
    }
  }

  _stepSnowLayer(points, vel, dt, t, speedBias) {
    const posAttr = points.geometry.attributes.position;
    const arr = posAttr.array;
    const safeR = GLOBE_RADIUS - 0.16;
    const safeR2 = safeR * safeR;
    const swirl = this.shakeEnergy * 3.6;

    for (let i = 0; i < arr.length / 3; i++) {
      const ix = i * 3;
      const iy = ix + 1;
      const iz = ix + 2;

      if (swirl > 0.02) {
        vel[ix] += (-arr[iz] * swirl - vel[ix] * 1.4) * dt;
        vel[iz] += (arr[ix] * swirl - vel[iz] * 1.4) * dt;
        vel[iy] += (-0.6 - vel[iy] * 1.1) * dt;
      } else {
        vel[ix] += (Math.sin(t * 0.65 + i) * 0.07 - vel[ix]) * dt * 1.7;
        vel[iz] += (Math.cos(t * 0.6 + i * 0.7) * 0.07 - vel[iz]) * dt * 1.7;
        const fall = -(0.14 + (i % 7) * 0.026) * speedBias;
        vel[iy] += (fall - vel[iy]) * dt * 1.7;
      }

      arr[ix] += vel[ix] * dt;
      arr[iy] += vel[iy] * dt;
      arr[iz] += vel[iz] * dt;

      const dy = arr[iy] - GLOBE_CENTER_Y;
      const dist2 = arr[ix] * arr[ix] + dy * dy + arr[iz] * arr[iz];
      if (dist2 > safeR2) {
        const inv = safeR / Math.sqrt(dist2);
        arr[ix] *= inv;
        arr[iy] = GLOBE_CENTER_Y + dy * inv;
        arr[iz] *= inv;
        vel[ix] *= -0.3;
        vel[iz] *= -0.3;
      }

      if (arr[iy] < GROUND_Y + 0.08) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * (safeR * 0.72);
        arr[ix] = Math.cos(a) * r;
        arr[iz] = Math.sin(a) * r;
        const maxTop = Math.sqrt(Math.max(0.1, safeR2 - r * r));
        arr[iy] = GLOBE_CENTER_Y + maxTop * (0.4 + Math.random() * 0.45);
        vel[iy] = -(0.14 + Math.random() * 0.18) * speedBias;
      }
    }
    posAttr.needsUpdate = true;
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;

    this.controls.update();

    if (this.shakeEnergy > 0.001) {
      this.shakeEnergy *= Math.pow(0.24, dt);
      this.globeRoot.position.x = Math.sin(t * 36) * 0.075 * this.shakeEnergy;
      this.globeRoot.rotation.z = Math.cos(t * 30) * 0.04 * this.shakeEnergy;
    } else {
      this.globeRoot.position.x = 0;
      this.globeRoot.rotation.z = 0;
    }

    if (this.starfield.visible) {
      this.starfield.rotation.y = t * 0.009;
    }

    // Warm lights & campfire breathing
    const targetBoost = this.warmLightsOn ? 1.0 : 0.12;
    this.warmLightBoost += (targetBoost - this.warmLightBoost) * Math.min(1, dt * 4);
    const flicker = 1.0 + Math.sin(t * 7.5) * 0.06 + Math.sin(t * 13) * 0.035;

    this.practicalLights.forEach((p) => {
      p.light.intensity = p.base * this.warmLightBoost * (p.light === this.campfireLight ? flicker : 1.0);
    });
    this.emissiveMats.forEach((em) => {
      em.mat.emissiveIntensity = em.base * this.warmLightBoost * flicker;
    });

    this.flames.forEach((fm) => {
      const s = 0.88 + Math.sin(t * 9.5 + fm.userData.phase) * 0.14;
      fm.scale.y = s * this.warmLightBoost + 0.12;
    });

    // Bears happy hop
    this.bears.forEach((b) => {
      let hop = 0;
      if (this.bearBounce.has(b)) {
        const val = this.bearBounce.get(b) - dt * 2.2;
        if (val <= 0) this.bearBounce.delete(b);
        else {
          this.bearBounce.set(b, val);
          hop = Math.sin(val * Math.PI) * 0.14;
        }
      }
      const hoverBoost = this.hoveredInteractive === b ? 0.03 : 0;
      b.position.y = b.userData.baseY + hop + hoverBoost;
    });

    // Gift boxes gentle lift on hover
    this.giftBoxes.forEach((g) => {
      const hov = this.hoveredInteractive === g;
      const targetY = g.userData.baseY + (hov ? 0.065 : 0);
      g.position.y += (targetY - g.position.y) * Math.min(1, dt * 8);
      const ts = hov ? 1.1 : 1.0;
      g.scale.lerp(new THREE.Vector3(ts, ts, ts), Math.min(1, dt * 8));
    });

    // Flying Wish Stars: graceful spiral comet floating from outside into the crystal globe onto the tree!
    for (let i = this.flyingStars.length - 1; i >= 0; i--) {
      const fs = this.flyingStars[i];
      fs.t = Math.min(1, fs.t + dt / fs.duration);
      const ease = 1 - Math.pow(1 - fs.t, 3);
      // Graceful spiral curl as it enters through the glass dome
      const spiralAmp = Math.sin(fs.t * Math.PI) * 0.95;
      const spiralAng = fs.t * Math.PI * 2.2;
      fs.mesh.position.lerpVectors(fs.start, fs.end, ease);
      fs.mesh.position.x += Math.cos(spiralAng) * spiralAmp * 0.65;
      fs.mesh.position.y += Math.sin(fs.t * Math.PI) * 0.92;
      fs.mesh.position.z += Math.sin(spiralAng) * spiralAmp * 0.45;
      fs.mesh.rotation.y += dt * 8.5;
      fs.mesh.rotation.z = Math.sin(fs.t * Math.PI * 3) * 0.35;

      // Emit sparkling golden comet tail motes in globeRoot coordinates
      const gPos = fs.mesh.position.clone().add(HERO_TREE_POS);
      for (let k = 0; k < 2; k++) this._spawnTrailSpark(gPos, 0.28);

      if (fs.t >= 1) {
        fs.mesh.position.copy(fs.end);
        fs.mesh.rotation.z = 0;
        fs.mesh.userData.isFlyingIn = false;
        fs.mesh.userData.arrivalPop = 1.0;
        // Arrival burst of golden sparkles on the branch!
        const endG = fs.end.clone().add(HERO_TREE_POS);
        for (let k = 0; k < 22; k++) this._spawnTrailSpark(endG, 0.95);
        this.flyingStars.splice(i, 1);
      }
    }

    // Update perched & shake-swirling Wish Stars!
    const safeR = GLOBE_RADIUS - 0.24;
    this.wishStars.forEach((star) => {
      const ud = star.userData;
      const hov = this.hoveredInteractive === star;

      if (!ud.isFlyingIn) {
        if (ud.swirlTimer > 0) {
          ud.swirlTimer = Math.max(0, ud.swirlTimer - dt);
          // Convert to globeRoot coordinates for spherical vortex physics around globe center
          const gx = star.position.x + HERO_TREE_POS.x;
          const gy = star.position.y + HERO_TREE_POS.y;
          const gz = star.position.z + HERO_TREE_POS.z;
          const swirlPower = 2.6 * Math.min(1, ud.swirlTimer / 1.4);

          ud.vel.x += (-gz * swirlPower - ud.vel.x * 1.35) * dt;
          ud.vel.z += (gx * swirlPower - ud.vel.z * 1.35) * dt;
          ud.vel.y += (-0.42 + Math.sin(t * 3.2 + ud.phase) * 0.35 - ud.vel.y * 1.15) * dt;

          let nx = gx + ud.vel.x * dt;
          let ny = gy + ud.vel.y * dt;
          let nz = gz + ud.vel.z * dt;

          // Keep strictly inside the crystal glass sphere above snow floor
          const dy = ny - GLOBE_CENTER_Y;
          const d = Math.hypot(nx, dy, nz);
          if (d > safeR) {
            const inv = safeR / d;
            nx *= inv;
            ny = GLOBE_CENTER_Y + dy * inv;
            nz *= inv;
            ud.vel.multiplyScalar(-0.35);
          }
          if (ny < GROUND_Y + 0.25) {
            ny = GROUND_Y + 0.25;
            ud.vel.y = Math.abs(ud.vel.y) * 0.45 + 0.2;
          }
          star.position.set(nx - HERO_TREE_POS.x, ny - HERO_TREE_POS.y, nz - HERO_TREE_POS.z);
          star.rotation.y += dt * 4.2;
          if (Math.random() < 0.28) this._spawnTrailSpark(new THREE.Vector3(nx, ny, nz), 0.2);
        } else {
          // Gently float & settle back onto its tree branch homePos!
          star.position.lerp(ud.homePos, Math.min(1, dt * 2.8));
          star.rotation.y += dt * (hov ? 2.4 : 0.72);
        }
      }

      if (ud.arrivalPop > 0) {
        ud.arrivalPop = Math.max(0, ud.arrivalPop - dt * 2.2);
      }
      const popBoost = Math.sin(ud.arrivalPop * Math.PI) * 0.55;
      const ts = (hov ? 1.4 : 1.0 + Math.sin(t * 2.6 + ud.phase) * 0.09) + popBoost;
      star.scale.lerp(new THREE.Vector3(ts, ts, ts), Math.min(1, dt * 10));
    });

    // Update comet trail sparkle particles
    if (this.trailPoints) {
      const trArr = this.trailPoints.geometry.attributes.position.array;
      for (let i = 0; i < this.trailMax; i++) {
        if (this.trailLife[i] > 0) {
          this.trailLife[i] -= dt;
          trArr[i * 3] += this.trailVel[i * 3] * dt;
          trArr[i * 3 + 1] += this.trailVel[i * 3 + 1] * dt;
          trArr[i * 3 + 2] += this.trailVel[i * 3 + 2] * dt;
          this.trailVel[i * 3 + 1] -= 0.18 * dt;
          if (this.trailLife[i] <= 0) {
            trArr[i * 3 + 1] = -99;
          }
        }
      }
      this.trailPoints.geometry.attributes.position.needsUpdate = true;
    }

    this._stepSnowLayer(this.crystalFlakes, this.crystalVel, dt, t, 0.85);
    this._stepSnowLayer(this.snowDust, this.dustVel, dt, t, 1.15);
    if (this.wishDust) {
      this._stepSnowLayer(this.wishDust, this.wishDustVel, dt, t, 0.62);
    }

    this.composer.render();
  }
}
