import { SnowGlobeScene } from './scene.js';
import { BLIND_BOX_CARDS, DEFAULT_WISHES, drawBlindBoxCard, getCardIconSVG } from './data.js';
import { soundEngine } from './audio.js';
import { SecretCelebrationFX } from './secretFx.js';

const STORAGE_KEYS = {
  collected: 'cozy_snow_globe_collected_v1',
  wishes: 'cozy_snow_globe_wishes_v1',
};

function loadCollected() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.collected);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveCollected(ids) {
  try {
    localStorage.setItem(STORAGE_KEYS.collected, JSON.stringify(ids));
  } catch {}
}

function loadWishes() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.wishes);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {}
  return [...DEFAULT_WISHES];
}

function saveWishes(wishes) {
  try {
    localStorage.setItem(STORAGE_KEYS.wishes, JSON.stringify(wishes));
  } catch {}
}

let collectedIds = loadCollected();
let wishes = loadWishes();
let autoRotateOn = true;
let wallpaperMode = false;
let currentMood = 'night';
let toastTimer = null;

// DOM refs
const stageEl = document.getElementById('canvas-stage');
const hudLayer = document.getElementById('hud-layer');
const introOverlay = document.getElementById('intro-overlay');
const introVideo = document.getElementById('intro-video');
const introHint = document.getElementById('intro-hint');
const globeLoader = document.getElementById('globe-loader');
const globeLoaderText = document.getElementById('globe-loader-text');
const globeLoaderBar = document.getElementById('globe-loader-bar');
const btnRetryLoad = document.getElementById('btn-retry-load');
const bgNight = document.getElementById('bg-night');
const bgNightFx = document.getElementById('bg-night-fx');
const bgWarm = document.getElementById('bg-warm');
let dioramaReady = false;
let dioramaFailed = false;
let introVideoAttached = false;
const tableShadow = document.getElementById('table-shadow');
const hoverPill = document.getElementById('hover-pill');
const toastEl = document.getElementById('toast');
const exitWallpaperBtn = document.getElementById('btn-exit-wallpaper');
const secretFx = new SecretCelebrationFX(
  document.getElementById('secret-fx-canvas'),
  document.getElementById('secret-banner'),
  document.getElementById('secret-banner-title')
);
const btnReplaySecret = document.getElementById('btn-replay-secret');
let activeCard = null;

const collectionCountEl = document.getElementById('collection-count');
const wishCountEl = document.getElementById('wish-count');

const modalBlindbox = document.getElementById('modal-blindbox');
const blindboxCardEl = document.getElementById('blindbox-card');
const modalCollection = document.getElementById('modal-collection');
const collectionGrid = document.getElementById('collection-grid');
const modalWishCompose = document.getElementById('modal-wish-compose');
const modalWishRead = document.getElementById('modal-wish-read');

const wishForm = document.getElementById('wish-form');
const wishInput = document.getElementById('wish-input');
const wishAuthor = document.getElementById('wish-author');
const wishCharCount = document.getElementById('wish-char-count');

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2400);
}

function openModal(el) {
  el.classList.remove('hidden');
}

function closeModal(el) {
  el.classList.add('hidden');
}

function closeAllModals() {
  [modalBlindbox, modalCollection, modalWishCompose, modalWishRead].forEach(closeModal);
}

function updateCounters() {
  collectionCountEl.textContent = `${collectedIds.length}/${BLIND_BOX_CARDS.length}`;
  wishCountEl.textContent = String(wishes.length);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Blind Box Reveal
function showBlindBoxCard(card, isNew = false) {
  activeCard = card;
  const isSecret = card.rarity === 'secret';
  blindboxCardEl.classList.toggle('is-secret', isSecret);
  document.getElementById('card-number').textContent = card.number;
  document.getElementById('card-rarity-badge').textContent = card.tag;
  document.getElementById('card-emblem').innerHTML = getCardIconSVG(card.icon);
  document.getElementById('card-title').textContent = card.name;
  document.getElementById('card-en').textContent = card.enName;
  document.getElementById('card-blessing').textContent = card.blessing;
  document.getElementById('card-tip').textContent = card.luckyTip;

  document.getElementById('card-new-tag').classList.toggle('hidden', !isNew);
  btnReplaySecret.classList.toggle('hidden', !isSecret);

  blindboxCardEl.style.animation = 'none';
  void blindboxCardEl.offsetWidth;
  blindboxCardEl.style.animation = '';
  openModal(modalBlindbox);
}

function triggerSecretCeremonyFor(card, isNew = false) {
  closeAllModals();
  globe.triggerShake();
  soundEngine.playSecretCeremony();
  secretFx.play({
    cardTitle: card.name,
    onRevealCard: () => {
      showBlindBoxCard(card, isNew);
    },
  });
}

function handleOpenBlindBox(sourceLabel = '圣诞盲盒') {
  const card = drawBlindBoxCard(collectedIds);
  const isNew = !collectedIds.includes(card.id);
  if (isNew) {
    collectedIds.push(card.id);
    saveCollected(collectedIds);
    updateCounters();
  }
  if (card.rarity === 'secret') {
    triggerSecretCeremonyFor(card, isNew);
  } else {
    soundEngine.playBlindBoxOpen(false);
    showBlindBoxCard(card, isNew);
  }
}

function renderCollectionAlbum() {
  collectionGrid.innerHTML = '';
  BLIND_BOX_CARDS.forEach((card) => {
    const unlocked = collectedIds.includes(card.id);
    const item = document.createElement('div');
    item.className = `album-item ${unlocked ? 'unlocked' : 'locked'} ${card.rarity === 'secret' ? 'secret' : ''}`;
    item.innerHTML = `
      <div class="album-icon">
        ${unlocked ? getCardIconSVG(card.icon) : '<span style="font-family:Georgia,serif;font-size:20px;opacity:.45;">?</span>'}
      </div>
      <div class="album-num">${card.number}</div>
      <div class="album-name">${unlocked ? card.name : (card.rarity === 'secret' ? '流金隐藏款' : '未拆封')}</div>
    `;
    if (unlocked) {
      item.addEventListener('click', () => {
        closeModal(modalCollection);
        soundEngine.playStarClick();
        showBlindBoxCard(card, false);
      });
    }
    collectionGrid.appendChild(item);
  });
}

// Wish Stars
function showSingleWish(wish) {
  soundEngine.playStarClick();
  const idx = wishes.findIndex((w) => w.id === wish.id) + 1;
  document.getElementById('wish-read-heading').textContent = `松枝上的第 ${idx} 枚心愿签`;
  document.getElementById('wish-read-sub').textContent = '雪夜里轻轻发光的一句祈愿';
  document.getElementById('wish-read-body').innerHTML = `
    <div class="wish-card highlight">
      <div class="wish-text">${escapeHtml(wish.text)}</div>
      <div class="wish-meta">
        <span>— ${escapeHtml(wish.author || '晓晓')}</span>
        <span>${escapeHtml(wish.createdAt || '')}</span>
      </div>
    </div>
  `;
  openModal(modalWishRead);
}

function showAllWishes() {
  document.getElementById('wish-read-heading').textContent = `松枝上的心愿签（${wishes.length}）`;
  document.getElementById('wish-read-sub').textContent = '点按圣诞树上任意发光金星也可翻阅';
  document.getElementById('wish-read-body').innerHTML = wishes
    .slice()
    .reverse()
    .map(
      (w, idx) => `
      <div class="wish-card ${idx === 0 ? 'highlight' : ''}">
        <div class="wish-text">${escapeHtml(w.text)}</div>
        <div class="wish-meta">
          <span>— ${escapeHtml(w.author || '晓晓')}</span>
          <span>${escapeHtml(w.createdAt || '')}</span>
        </div>
      </div>
    `
    )
    .join('');
  openModal(modalWishRead);
}

function setWallpaperMode(enabled) {
  wallpaperMode = enabled;
  hudLayer.classList.toggle('wallpaper-hidden', enabled);
  exitWallpaperBtn.classList.toggle('hidden', !enabled);
  if (enabled) {
    closeAllModals();
    hoverPill.classList.add('hidden');
  }
}

// Init 3D Blender-powered scene
const globe = new SnowGlobeScene(stageEl, {
  onGiftClick(label) {
    if (!wallpaperMode) handleOpenBlindBox(label);
  },
  onWishClick(wish) {
    if (!wallpaperMode) showSingleWish(wish);
  },
  onBearClick(label) {
    if (wallpaperMode) return;
    soundEngine.playStarClick();
    const lines = [
      `${label}蹭了蹭你的掌心：冬日安暖`,
      `${label}轻轻蹦了一下，抖落几片雪花`,
      `${label}守在篝火边，祝你今晚好梦`,
    ];
    showToast(lines[Math.floor(Math.random() * lines.length)]);
  },
  onHoverChange(text) {
    if (wallpaperMode || !text) {
      hoverPill.classList.add('hidden');
      return;
    }
    hoverPill.textContent = text;
    hoverPill.classList.remove('hidden');
  },
  onLoadProgress(pct) {
    dioramaFailed = false;
    if (globeLoaderBar) globeLoaderBar.style.width = `${pct}%`;
    if (globeLoaderText) globeLoaderText.textContent = `正在点亮冬夜水晶球 · ${pct}%`;
    if (btnRetryLoad) btnRetryLoad.classList.add('hidden');
    if (introHint && !dioramaReady) {
      introHint.textContent = pct >= 96 ? '冬夜小屋即将点亮……' : `正在唤醒雪夜小屋 · ${pct}%`;
    }
  },
  onLoadReady() {
    dioramaReady = true;
    dioramaFailed = false;
    if (globeLoader) globeLoader.classList.add('hidden');
    if (introHint) introHint.textContent = '轻触屏幕或按回车进入 3D 互动世界';
    // Only stream the 3.5MB intro video on desktop after 3D model is safely cached,
    // so mobile cellular connections never stall fighting video vs 3D model!
    if (!introDismissed && !isCoarsePointer() && window.innerWidth > 768) {
      attachIntroVideo();
    }
  },
  onLoadError() {
    dioramaFailed = true;
    if (globeLoaderText) globeLoaderText.textContent = '网络有点慢，小屋暂时没连上';
    if (btnRetryLoad) btnRetryLoad.classList.remove('hidden');
    if (introHint) introHint.textContent = '网络波动，点此进入后可轻触重试';
    if (introDismissed && globeLoader) globeLoader.classList.remove('hidden');
  },
});

if (btnRetryLoad) {
  btnRetryLoad.addEventListener('click', () => {
    btnRetryLoad.classList.add('hidden');
    if (globeLoaderText) globeLoaderText.textContent = '正在重新唤醒冬夜水晶球……';
    if (globeLoaderBar) globeLoaderBar.style.width = '12%';
    globe.retryLoadDiorama();
  });
}

globe.syncWishes(wishes);
updateCounters();

// Bind Controls
document.getElementById('btn-shake').addEventListener('click', () => {
  globe.triggerShake();
  soundEngine.playShake();
  showToast('细雪与心愿金星在水晶球里一起起舞了');
});

document.getElementById('btn-blindbox').addEventListener('click', () => handleOpenBlindBox('圣诞盲盒'));
document.getElementById('btn-draw-again').addEventListener('click', () => handleOpenBlindBox('圣诞盲盒'));
btnReplaySecret.addEventListener('click', () => {
  if (activeCard && activeCard.rarity === 'secret') {
    triggerSecretCeremonyFor(activeCard, false);
  }
});

document.getElementById('btn-collection').addEventListener('click', () => {
  renderCollectionAlbum();
  openModal(modalCollection);
});

const isCoarsePointer = () => window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

document.getElementById('btn-wish').addEventListener('click', () => {
  wishInput.value = '';
  wishCharCount.textContent = '0 / 120';
  openModal(modalWishCompose);
  if (!isCoarsePointer()) setTimeout(() => wishInput.focus(), 80);
});

document.getElementById('btn-wishes-list').addEventListener('click', showAllWishes);

document.getElementById('btn-open-compose-from-list').addEventListener('click', () => {
  closeModal(modalWishRead);
  wishInput.value = '';
  wishCharCount.textContent = '0 / 120';
  openModal(modalWishCompose);
  if (!isCoarsePointer()) setTimeout(() => wishInput.focus(), 80);
});

wishInput.addEventListener('input', () => {
  wishCharCount.textContent = `${wishInput.value.length} / 120`;
});

wishForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = wishInput.value.trim();
  if (!text) return;
  const author = wishAuthor.value.trim() || '晓晓';
  const today = new Date().toISOString().slice(0, 10);
  const newWish = { id: `wish-${Date.now()}`, text, author, createdAt: today };
  wishes.push(newWish);
  saveWishes(wishes);
  updateCounters();
  closeModal(modalWishCompose);

  soundEngine.playWishHang();
  globe.syncWishes(wishes, newWish.id);
  showToast('心愿化作金星飘入水晶球，摇一摇它会随雪起舞');
});

// Cinematic Video Intro -> Interactive 3D Globe Transition
const INTRO_PLAYBACK_RATE = 1.0; // Native 24fps, 300-frame (12.5s) silky ultra-slow 360° loop
function applyIntroSpeed() {
  if (!introVideo) return;
  introVideo.defaultPlaybackRate = INTRO_PLAYBACK_RATE;
  introVideo.playbackRate = INTRO_PLAYBACK_RATE;
}
function attachIntroVideo() {
  if (!introVideo || introVideoAttached) return;
  const src = introVideo.getAttribute('data-src');
  if (!src) return;
  introVideoAttached = true;
  introVideo.setAttribute('src', src);
  introVideo.load();
  applyIntroSpeed();
  introVideo.play().catch(() => {});
}
function releaseIntroVideo() {
  if (!introVideo || !introVideoAttached) return;
  introVideo.pause();
  introVideo.removeAttribute('src');
  introVideo.load();
  introVideoAttached = false;
}
if (introVideo) {
  applyIntroSpeed();
  introVideo.addEventListener('loadedmetadata', applyIntroSpeed);
  introVideo.addEventListener('play', applyIntroSpeed);
}

let introDismissed = false;
function enterInteractiveGlobe() {
  if (introDismissed) return;
  introDismissed = true;
  soundEngine.playStarClick();
  introOverlay.classList.add('is-leaving');
  hudLayer.classList.remove('hud-pre-intro');
  // Immediately release any background video fetch so mobile bandwidth goes 100% to 3D globe
  releaseIntroVideo();
  if (!dioramaReady && globeLoader) {
    globeLoader.classList.remove('hidden');
    if (dioramaFailed && btnRetryLoad) btnRetryLoad.classList.remove('hidden');
  }
  globe.triggerShake();
  setTimeout(() => {
    introOverlay.classList.add('is-gone');
  }, 1050);
}

function replayIntro() {
  closeAllModals();
  setWallpaperMode(false);
  introDismissed = false;
  if (globeLoader) globeLoader.classList.add('hidden');
  introOverlay.classList.remove('is-gone');
  void introOverlay.offsetWidth;
  introOverlay.classList.remove('is-leaving');
  hudLayer.classList.add('hud-pre-intro');
  attachIntroVideo();
}

document.getElementById('btn-enter-globe').addEventListener('click', (e) => {
  e.stopPropagation();
  enterInteractiveGlobe();
});
introOverlay.addEventListener('click', enterInteractiveGlobe);
document.getElementById('btn-replay-intro').addEventListener('click', replayIntro);

const themeColorMeta = document.querySelector('meta[name="theme-color"]');
const btnMood = document.getElementById('btn-mood');
const moodLabel = document.getElementById('mood-label');
const moodIconNight = document.getElementById('mood-icon-night');
const moodIconWarm = document.getElementById('mood-icon-warm');
btnMood.addEventListener('click', () => {
  currentMood = currentMood === 'night' ? 'warm' : 'night';
  const isWarm = currentMood === 'warm';
  if (isWarm && !bgWarm.classList.contains('is-loaded')) {
    bgWarm.classList.add('is-loaded');
  }
  globe.setMood(currentMood);
  document.body.classList.toggle('mood-warm', isWarm);
  bgNight.classList.toggle('active', !isWarm);
  bgWarm.classList.toggle('active', isWarm);
  moodIconNight.classList.toggle('hidden', isWarm);
  moodIconWarm.classList.toggle('hidden', !isWarm);
  moodLabel.textContent = isWarm ? '午后暖阳' : '落雪黑夜';
  if (themeColorMeta) themeColorMeta.setAttribute('content', isWarm ? '#2c1b10' : '#070b14');
  soundEngine.playStarClick();
  showToast(isWarm ? '已切至「午后暖阳」窗景' : '已切至「落雪黑夜」窗景');
});

const btnBgm = document.getElementById('btn-bgm');
btnBgm.addEventListener('click', () => {
  const playing = soundEngine.toggleBgm();
  btnBgm.classList.toggle('active', playing);
  showToast(playing ? '八音盒旋律已响起' : '八音盒已暂停');
});

const btnLights = document.getElementById('btn-lights');
btnLights.addEventListener('click', () => {
  const on = globe.toggleWarmLights();
  btnLights.classList.toggle('active', on);
  soundEngine.playStarClick();
  showToast(on ? '灯串与壁炉已点亮' : '已熄灯，留一球静谧雪光');
});

const btnAutoRotate = document.getElementById('btn-autorotate');
btnAutoRotate.addEventListener('click', () => {
  autoRotateOn = !autoRotateOn;
  globe.setAutoRotate(autoRotateOn);
  btnAutoRotate.classList.toggle('active', autoRotateOn);
});

document.getElementById('btn-wallpaper').addEventListener('click', () => setWallpaperMode(true));
exitWallpaperBtn.addEventListener('click', () => setWallpaperMode(false));

document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const el = document.getElementById(btn.getAttribute('data-close'));
    if (el) closeModal(el);
  });
});

[modalBlindbox, modalCollection, modalWishCompose, modalWishRead].forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) closeModal(backdrop);
  });
});

window.addEventListener('keydown', (e) => {
  if (!introDismissed && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    enterInteractiveGlobe();
    return;
  }
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.key === 'h' || e.key === 'H') setWallpaperMode(!wallpaperMode);
  else if (e.key === 'Escape') {
    if (wallpaperMode) setWallpaperMode(false);
    else closeAllModals();
  }
});

// ==========================================================================
// Living Night Window Background Motion (drifting snow outside windowpanes
// + gentle breathing warmth on the oil lamp & distant snowy cottages)
// ==========================================================================
(function initNightWindowFx() {
  if (!bgNightFx) return;
  const ctx = bgNightFx.getContext('2d');
  let w = 0;
  let h = 0;

  const flakes = Array.from({ length: 82 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.72,
    r: 1.2 + Math.random() * 4.4,
    vy: 0.012 + Math.random() * 0.026,
    vx: -0.006 + Math.random() * 0.012,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.22 + Math.random() * 0.56,
  }));

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = bgNightFx.clientWidth || window.innerWidth;
    h = bgNightFx.clientHeight || window.innerHeight;
    bgNightFx.width = Math.floor(w * dpr);
    bgNightFx.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  let last = performance.now();
  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = now * 0.001;
    const isWarm = currentMood === 'warm';

    ctx.clearRect(0, 0, w, h);

    // 1. Clip gentle snowfall cleanly to the glass window region above the wooden tabletop
    const sillY = h * 0.725;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, sillY);
    ctx.clip();

    for (const f of flakes) {
      f.y += f.vy * dt * (isWarm ? 0.78 : 1.0);
      f.x += (f.vx + Math.sin(t * 0.9 + f.phase) * 0.006) * dt;
      if (f.y > 0.74) {
        f.y = -0.02;
        f.x = Math.random();
      }
      if (f.x < -0.02) f.x = 1.02;
      if (f.x > 1.02) f.x = -0.02;

      const px = f.x * w;
      const py = f.y * h;
      const grad = ctx.createRadialGradient(px, py, 0, px, py, f.r * 1.9);
      if (isWarm) {
        // Golden sunlit snowflakes & warm afternoon dust motes
        grad.addColorStop(0, `rgba(255, 246, 224, ${(f.alpha * 0.9).toFixed(2)})`);
        grad.addColorStop(0.55, `rgba(255, 214, 148, ${(f.alpha * 0.34).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(255, 214, 148, 0)');
      } else {
        grad.addColorStop(0, `rgba(240, 247, 255, ${f.alpha.toFixed(2)})`);
        grad.addColorStop(0.55, `rgba(215, 232, 255, ${(f.alpha * 0.35).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(215, 232, 255, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, f.r * 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 2. Subtle atmospheric glow: breathing oil lamp/cottage windows at night, gentle sunbeam shimmer in afternoon
    const flicker = 0.86 + Math.sin(t * 3.8) * 0.08 + Math.sin(t * 8.4) * 0.06;
    const glows = isWarm
      ? [
          { x: 0.66, y: 0.24, r: 0.32, a: 0.14 * flicker }, // soft upper-right afternoon winter sun glow
          { x: 0.78, y: 0.76, r: 0.18, a: 0.10 * flicker }, // warm sunlit shimmer across right tabletop
        ]
      : [
          { x: 0.018, y: 0.62, r: 0.11, a: 0.22 * flicker }, // left vintage oil lamp
          { x: 0.405, y: 0.51, r: 0.06, a: 0.12 * flicker }, // distant left snow cottage window
          { x: 0.675, y: 0.52, r: 0.07, a: 0.14 * flicker }, // distant right snow cottage window
        ];
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const g of glows) {
      const gx = g.x * w;
      const gy = g.y * h;
      const gr = g.r * Math.min(w, h);
      const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      grad.addColorStop(0, `rgba(255, 205, 118, ${g.a.toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(255, 165, 72, ${(g.a * 0.42).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 145, 52, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  requestAnimationFrame(tick);
})();
