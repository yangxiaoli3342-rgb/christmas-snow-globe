/**
 * Curated Christmas Blind Box Cards (6 Cozy Regular + 2 Sparkling SECRET)
 * and starter wish stars.
 */

export const BLIND_BOX_CARDS = [
  {
    id: 'warm-hearth',
    number: 'NO.01',
    name: '壁炉暖光签',
    enName: 'Warm Hearth',
    rarity: 'regular',
    tag: '治愈日常',
    accent: '#ff9e5e',
    icon: 'fireplace',
    blessing: '愿你所有的奔波，最后都有一盏为你亮着的暖灯和一屋松木香。',
    luckyTip: '今日小确幸：给自己泡一杯热可可，什么也不想地发呆十分钟。',
  },
  {
    id: 'snowfall-letter',
    number: 'NO.02',
    name: '初雪来信签',
    enName: 'First Snow Letter',
    rarity: 'regular',
    tag: '温柔期待',
    accent: '#9bd4ff',
    icon: 'snowflake',
    blessing: '冬天最浪漫的事，是还没说出口的心愿，已经悄悄在雪夜里发芽。',
    luckyTip: '今日小确幸：把脑海里闪过的第一个好点子记下来，它会带来惊喜。',
  },
  {
    id: 'pine-bell',
    number: 'NO.03',
    name: '松枝铃铛签',
    enName: 'Pine & Bell',
    rarity: 'regular',
    tag: '灵感加满',
    accent: '#6ee7b7',
    icon: 'bell',
    blessing: '叮咚！你的创造力正在悄悄蓄能，下一个让你眼睛发亮的作品已在路上。',
    luckyTip: '今日小确幸：大胆动手做一件「小而美」的事，完成比完美更快乐。',
  },
  {
    id: 'cinnamon-cocoa',
    number: 'NO.04',
    name: '肉桂热可可签',
    enName: 'Cinnamon Cocoa',
    rarity: 'regular',
    tag: '松弛感',
    accent: '#f6ad7b',
    icon: 'mug',
    blessing: '不用每件事都赶在别人前面，按自己的节奏慢慢发光，也一样很迷人。',
    luckyTip: '今日小确幸：今晚早睡半小时，把焦虑留在水晶球外面。',
  },
  {
    id: 'ginger-cookie',
    number: 'NO.05',
    name: '姜饼星语签',
    enName: 'Gingerbread Star',
    rarity: 'regular',
    tag: '好运连连',
    accent: '#fbbf24',
    icon: 'cookie',
    blessing: '所有认真生活、认真好奇的日子，都会在某个转角变成甜滋滋的回响。',
    luckyTip: '今日小确幸：给在意的人发一句「提前圣诞快乐」，好运会加倍回流。',
  },
  {
    id: 'midnight-carol',
    number: 'NO.06',
    name: '午夜八音盒签',
    enName: 'Midnight Music Box',
    rarity: 'regular',
    tag: '内心丰盈',
    accent: '#c4b5fd',
    icon: 'music',
    blessing: '世界再吵，你心里总有一座安静的小木屋，装得下热爱，也守得住柔软。',
    luckyTip: '今日小确幸：戴上耳机听一首你循环过很多次的冬日歌单。',
  },
  {
    id: 'secret-aurora-deer',
    number: 'SECRET 01',
    name: '极光星鹿 · 隐藏款',
    enName: 'Aurora Starlight Deer',
    rarity: 'secret',
    tag: '隐藏款 · 1/12 概率',
    accent: '#ffd86b',
    icon: 'aurora',
    blessing: '你抽中了雪夜最稀有的极光祝福——新的一年，愿你所想皆成真，所行皆坦途，与同频的人在山顶相见！',
    luckyTip: '隐藏特权：此刻立刻在圣诞树上挂一颗最想实现的心愿星吧 ✨',
  },
  {
    id: 'secret-golden-crown',
    number: 'SECRET 02',
    name: '流金奇迹树 · 隐藏款',
    enName: 'Golden Miracle Tree',
    rarity: 'secret',
    tag: '隐藏款 · 1/12 概率',
    accent: '#ffe082',
    icon: 'crown',
    blessing: '万千星尘为你点亮整棵圣诞树！你亲手种下的每一颗种子，明年都会开出超乎想象的花。',
    luckyTip: '隐藏特权：把此刻的心情截图存进相册，明年圣诞翻出来验收奇迹 ✨',
  },
];

export const DEFAULT_WISHES = [
  {
    id: 'starter-1',
    text: '愿这个冬天平安顺遂，做出让自己眼睛发亮的好作品 ✨',
    author: '雪夜小木屋',
    createdAt: '2026-12-11',
  },
  {
    id: 'starter-2',
    text: '愿热爱的事情都有回响，新的一年自由、丰盛、闪闪发光 🎄',
    author: '星尘圣诞树',
    createdAt: '2026-12-11',
  },
];

export function drawBlindBoxCard(collectedIds = []) {
  // Slightly boost uncollected discovery while keeping secret cards genuinely exciting (~18% chance)
  const isSecretRoll = Math.random() < 0.2;
  const pool = BLIND_BOX_CARDS.filter((c) => (isSecretRoll ? c.rarity === 'secret' : c.rarity === 'regular'));
  const uncollected = pool.filter((c) => !collectedIds.includes(c.id));
  const pickFrom = uncollected.length > 0 && Math.random() < 0.72 ? uncollected : pool;
  return pickFrom[Math.floor(Math.random() * pickFrom.length)];
}

export function getCardIconSVG(type) {
  const icons = {
    fireplace: `<svg viewBox="0 0 64 64" fill="none"><path d="M12 52h40M16 52V22h32v30" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M24 52V35a8 8 0 0 1 16 0v17" stroke="currentColor" stroke-width="2.2"/><path d="M32 48c4.5 0 6.5-3.2 6.5-6.8 0-4.2-4.2-7.8-6.5-10.2-2.3 2.4-6.5 6-6.5 10.2 0 3.6 2 6.8 6.5 6.8Z" fill="currentColor" opacity=".85"/><path d="M12 22h40" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`,
    snowflake: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 8v48M11.2 20l41.6 24M52.8 20L11.2 44" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M26 14l6 6 6-6M26 50l6-6 6 6M15 28l7-2-2-7M49 36l-7 2 2 7M49 28l-7-2 2-7M15 36l7 2-2 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    bell: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 12v4m-14 26c0-10 5-18 14-18s14 8 14 18l4 6H14l4-6Z" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/><path d="M27 48a5 5 0 0 0 10 0" stroke="currentColor" stroke-width="2.5"/><circle cx="32" cy="11" r="3" fill="currentColor"/></svg>`,
    mug: `<svg viewBox="0 0 64 64" fill="none"><path d="M16 26h26v18a10 10 0 0 1-10 10h-6a10 10 0 0 1-10-10V26Z" stroke="currentColor" stroke-width="2.5"/><path d="M42 30h5a6 6 0 0 1 0 12h-5" stroke="currentColor" stroke-width="2.5"/><path d="M23 19c0-3 3-3 3-6M31 19c0-3 3-3 3-6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
    cookie: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 10l6.2 12.6L52 24.6l-10 9.7 2.4 13.8L32 41.6 19.6 48.1 22 34.3l-10-9.7 13.8-2L32 10Z" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" fill="currentColor" fill-opacity=".18"/><circle cx="28" cy="30" r="1.8" fill="currentColor"/><circle cx="36" cy="30" r="1.8" fill="currentColor"/><path d="M29 35c1.8 1.8 4.2 1.8 6 0" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    music: `<svg viewBox="0 0 64 64" fill="none"><path d="M25 44V18l22-5v26" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="20" cy="45" r="5" stroke="currentColor" stroke-width="2.5"/><circle cx="42" cy="40" r="5" stroke="currentColor" stroke-width="2.5"/><path d="M25 25l22-5" stroke="currentColor" stroke-width="2"/></svg>`,
    aurora: `<svg viewBox="0 0 64 64" fill="none"><path d="M10 40c8-16 14-18 22-8s14 8 22-12" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M12 48c9-12 15-14 23-6s13 6 19-9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".65"/><path d="M32 10l2.5 6.5L41 19l-6.5 2.5L32 28l-2.5-6.5L23 19l6.5-2.5L32 10Z" fill="currentColor"/><circle cx="17" cy="18" r="2" fill="currentColor"/><circle cx="48" cy="14" r="2.2" fill="currentColor"/></svg>`,
    crown: `<svg viewBox="0 0 64 64" fill="none"><path d="M32 10l3.5 8 8.5 1-6.5 5.8 1.8 8.4L32 29l-7.3 4.2 1.8-8.4L20 19l8.5-1L32 10Z" fill="currentColor"/><path d="M16 50l16-24 16 24H16Z" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" fill="currentColor" fill-opacity=".14"/><path d="M22 50h20M32 50v6" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>`,
  };
  return icons[type] || icons.snowflake;
}
