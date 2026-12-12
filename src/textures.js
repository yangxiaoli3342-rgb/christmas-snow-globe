import * as THREE from 'three';

/**
 * Procedural PBR Craft Textures for the V2 Handcrafted Miniature Diorama:
 * - Natural pale-pine / warm-oak woodgrain (color + bump)
 * - Fuzzy flocked plush / wool felt (bump + tonal grain)
 * - Frosted snow-stucco rough plaster (color + bump)
 * - Knitted Christmas scarf stripes (color + bump)
 * - Crisp 6-pointed crystal snowflake sprites
 * - Procedural wintry windowsill PMREM reflection environment for realistic glass!
 */

export function createGlowTexture(innerColor, midColor, outerColor = 'rgba(0,0,0,0)') {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0.0, innerColor);
  grad.addColorStop(0.32, midColor);
  grad.addColorStop(1.0, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSnowflakeTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.translate(size / 2, size / 2);

  // Subtle soft frost aura
  const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, 56);
  aura.addColorStop(0, 'rgba(255,255,255,0.65)');
  aura.addColorStop(0.45, 'rgba(255,245,225,0.22)');
  aura.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 6-branch ice crystal
  ctx.strokeStyle = 'rgba(255, 252, 245, 0.96)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -44);
    ctx.stroke();

    // Side crystalline barbs
    ctx.lineWidth = 2.2;
    for (const [y, len] of [[-16, 10], [-28, 13], [-37, 7]]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(-len, y - len * 0.65);
      ctx.moveTo(0, y);
      ctx.lineTo(len, y - len * 0.65);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Tiny center hexagon
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWoodTextures() {
  const w = 512;
  const h = 256;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = w;
  colorCanvas.height = bumpCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  // Natural warm Scandinavian pale-oak / pine wood base (inspired by ref Image 1)
  cCtx.fillStyle = '#c8b295';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Flowing wood grain rings
  for (let y = 0; y < h; y += 2) {
    const wave = Math.sin(y * 0.085) * 0.5 + Math.sin(y * 0.23) * 0.3 + Math.sin(y * 0.025) * 0.2;
    const shade = Math.floor(172 + wave * 34);
    const r = Math.min(240, shade + 24);
    const g = Math.min(220, shade + 4);
    const b = Math.max(95, shade - 24);
    cCtx.fillStyle = `rgba(${r},${g},${b},0.65)`;
    cCtx.fillRect(0, y, w, 2);

    const bVal = Math.floor(128 + wave * 48);
    bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    bCtx.fillRect(0, y, w, 2);
  }

  // Fine horizontal fiber streaks
  for (let i = 0; i < 600; i++) {
    const y = Math.random() * h;
    const x = Math.random() * w;
    const len = 30 + Math.random() * 140;
    const dark = Math.random() < 0.5;
    cCtx.strokeStyle = dark ? 'rgba(92, 66, 42, 0.22)' : 'rgba(245, 232, 210, 0.20)';
    cCtx.lineWidth = 0.8 + Math.random() * 1.4;
    cCtx.beginPath();
    cCtx.moveTo(x, y);
    cCtx.bezierCurveTo(x + len * 0.33, y + (Math.random() - 0.5) * 5, x + len * 0.66, y + (Math.random() - 0.5) * 5, x + len, y);
    cCtx.stroke();

    bCtx.strokeStyle = dark ? 'rgba(60,60,60,0.35)' : 'rgba(205,205,205,0.28)';
    bCtx.lineWidth = 1;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + len, y);
    bCtx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 1);
  bumpMap.repeat.set(3, 1);
  return { map, bumpMap };
}

export function createFlockBumpTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const d = img.data;
  // Dense plush velvet / flocked wool micro-grain
  for (let i = 0; i < d.length; i += 4) {
    const n = 90 + Math.floor(Math.random() * 145);
    d[i] = d[i + 1] = d[i + 2] = n;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  // Add subtle soft micro-tuft speckles
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(40,40,40,0.28)';
    ctx.beginPath();
    ctx.arc(x, y, 1 + Math.random() * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

export function createSnowStuccoTextures() {
  const size = 256;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = size;
  cCanvas.height = bCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');

  cCtx.fillStyle = '#f2f0ec';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#787878';
  bCtx.fillRect(0, 0, size, size);

  // Chunky handmade frosted stucco & snow-flake plaster dabs (like ref Image 1)
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1.2 + Math.random() * 4.8;
    const bright = Math.random() > 0.35;
    cCtx.fillStyle = bright ? 'rgba(255,255,255,0.68)' : 'rgba(218,220,226,0.45)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const bv = bright ? 190 + Math.floor(Math.random() * 65) : 45 + Math.floor(Math.random() * 60);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.65)`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(cCanvas);
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.5, 2.5);
  bumpMap.repeat.set(2.5, 2.5);
  return { map, bumpMap };
}

export function createKnittedScarfTextures() {
  const size = 128;
  const cCanvas = document.createElement('canvas');
  const bCanvas = document.createElement('canvas');
  cCanvas.width = bCanvas.width = size;
  cCanvas.height = bCanvas.height = size;
  const cCtx = cCanvas.getContext('2d');
  const bCtx = bCanvas.getContext('2d');

  // Cozy festive crimson & warm cream knit stripes (ref Image 3)
  const stripeH = 16;
  for (let y = 0; y < size; y += stripeH) {
    const isRed = (y / stripeH) % 2 === 0;
    cCtx.fillStyle = isRed ? '#b92b36' : '#f4ece1';
    cCtx.fillRect(0, y, size, stripeH);
  }

  // Knit V-stitch rib bump pattern
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 6) {
    for (let x = 0; x < size; x += 8) {
      cCtx.strokeStyle = 'rgba(0,0,0,0.12)';
      cCtx.lineWidth = 1.2;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x + 4, y + 5);
      cCtx.lineTo(x + 8, y);
      cCtx.stroke();

      bCtx.strokeStyle = '#dcdcdc';
      bCtx.lineWidth = 2;
      bCtx.beginPath();
      bCtx.moveTo(x, y);
      bCtx.lineTo(x + 4, y + 5);
      bCtx.lineTo(x + 8, y);
      bCtx.stroke();
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3, 2);
  bumpMap.repeat.set(3, 2);
  return { map, bumpMap };
}

export function createGlassEnvMap(renderer, mood = 'night') {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const isDay = mood === 'window';
  envScene.background = new THREE.Color(isDay ? 0xdbe6f2 : 0x10172b);

  // Soft snowy window reflection panels (creates authentic crystal-ball glass specular arcs!)
  const winMat1 = new THREE.MeshBasicMaterial({ color: isDay ? 0xffffff : 0xc8ddff });
  const winMat2 = new THREE.MeshBasicMaterial({ color: isDay ? 0xf2f7ff : 0xffd296 });

  // Main arched bright window reflection (left-upper)
  const w1 = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 7.5), winMat1);
  w1.position.set(-7.5, 4.2, 5.0);
  w1.lookAt(0, 0, 0);
  envScene.add(w1);

  // Window mullion dark cross-bars for authentic windowsill reflection feel!
  const barMat = new THREE.MeshBasicMaterial({ color: isDay ? 0x9aa8b8 : 0x1c2540 });
  const barV = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 7.6), barMat);
  barV.position.set(-7.35, 4.2, 4.9);
  barV.lookAt(0, 0, 0);
  envScene.add(barV);

  // Warm cozy room lamp bounce (right side)
  const w2 = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 5.2), winMat2);
  w2.position.set(7.5, 2.5, 3.8);
  w2.lookAt(0, 0, 0);
  envScene.add(w2);

  // Soft overhead snow-sky light
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ color: isDay ? 0xf0f6ff : 0x2a3c66 }));
  sky.position.set(0, 9.5, 0);
  sky.rotation.x = Math.PI / 2;
  envScene.add(sky);

  const rt = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  return rt.texture;
}

export function createGoldenCharmTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 192);

  const grad = ctx.createLinearGradient(0, 20, 512, 170);
  grad.addColorStop(0, '#ffd875');
  grad.addColorStop(0.5, '#fff1be');
  grad.addColorStop(1, '#d9a443');

  ctx.shadowColor = 'rgba(255, 205, 95, 0.65)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = grad;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic 700 68px Georgia, "Times New Roman", serif';
  ctx.fillText('Merry', 256, 62);
  ctx.fillText('Christmas', 256, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
