/**
 * Sistem Layout Photostrip (5x15 cm / 2x6 inci @ 3 Foto per Strip) pada Kertas 4R (10x15 cm = 2 Strip / 6 Foto Berbeda)
 * Resolusi Cetak 300 DPI (1 Strip = 600x1800 px, 1 Lembar 4R = 1200x1800 px)
 */

window.STRIP_SINGLE_GEOMETRY = {
  width: 600,
  height: 1800,
  isStrip: true,
  slots: [
    { x: 62, y: 155, w: 476, h: 415, radius: 4 },
    { x: 62, y: 635, w: 476, h: 415, radius: 4 },
    { x: 62, y: 1115, w: 476, h: 415, radius: 4 }
  ],
  footerY: 1625
};

window.PHOTOBOX_LAYOUTS = [
  {
    id: 'strip-3',
    name: '2 Kertas Photostrip 5×15 cm (Cetak di 4R) • 6 Foto Berbeda (1 Strip = 3 Foto)',
    shortName: '2 Strip (5×15 cm) • 6 Foto Berbeda',
    posesCount: 6,
    posesPerStrip: 3,
    stripsPer4R: 2,
    distinctStrips: true,
    width: 1200,
    height: 1800,
    stripWidth: 600,
    stripHeight: 1800,
    isStrip: true,
    slots: window.STRIP_SINGLE_GEOMETRY.slots,
    footerY: 1625
  },
  {
    id: 'strip-3-dup',
    name: '2 Kertas Photostrip 5×15 cm (Cetak di 4R) • 3 Foto (Strip Kiri & Kanan Sama)',
    shortName: '2 Strip (5×15 cm) • 3 Foto Kembar',
    posesCount: 3,
    posesPerStrip: 3,
    stripsPer4R: 2,
    distinctStrips: false,
    width: 1200,
    height: 1800,
    stripWidth: 600,
    stripHeight: 1800,
    isStrip: true,
    slots: window.STRIP_SINGLE_GEOMETRY.slots,
    footerY: 1625
  }
];

window.BUILTIN_TEMPLATES = [
  {
    id: 'spotify-player',
    name: 'Music Player Aesthetic',
    category: 'Korean Aesthetic',
    bgStyle: 'gradient',
    bgGradient: ['#18181b', '#27272a', '#09090b'],
    accentColor: '#10b981',
    textColor: '#f8fafc',
    borderColor: '#3f3f46',
    decor: 'music-player',
    footerStyle: 'music-player'
  },
  {
    id: 'cinema-ticket',
    name: 'VIP Ticket & Barcode',
    category: 'Korean Aesthetic',
    bgStyle: 'solid',
    bgColor: '#f8f5f0',
    accentColor: '#1c1917',
    textColor: '#1c1917',
    borderColor: '#d6d3d1',
    decor: 'ticket-notches',
    footerStyle: 'barcode-ticket'
  },
  {
    id: 'royal-gold',
    name: 'Royal Wedding Gold',
    category: 'Wedding & Elegant',
    bgStyle: 'gradient',
    bgGradient: ['#1c1917', '#292524', '#0c0a09'],
    accentColor: '#eab308',
    textColor: '#fef08a',
    borderColor: '#ca8a04',
    decor: 'double-gold',
    footerStyle: 'classic'
  },
  {
    id: 'ivory-romance',
    name: 'Ivory Floral Romance',
    category: 'Wedding & Elegant',
    bgStyle: 'solid',
    bgColor: '#fffbeb',
    accentColor: '#b45309',
    textColor: '#78350f',
    borderColor: '#fde68a',
    decor: 'corner-flora',
    footerStyle: 'classic'
  },
  {
    id: 'coquette-ribbon',
    name: 'Coquette Pink Ribbon',
    category: 'Cute & Pastel',
    bgStyle: 'gradient',
    bgGradient: ['#fff1f2', '#ffe4e6', '#fce7f3'],
    accentColor: '#e11d48',
    textColor: '#881337',
    borderColor: '#fda4af',
    decor: 'coquette-bows',
    footerStyle: 'classic'
  },
  {
    id: 'analog-film',
    name: '35mm Analog Film Strip',
    category: 'Retro & Film',
    bgStyle: 'solid',
    bgColor: '#0c0c0c',
    accentColor: '#f59e0b',
    textColor: '#fbbf24',
    borderColor: '#262626',
    decor: 'film-sprockets',
    footerStyle: 'classic'
  },
  {
    id: 'classic-white',
    name: 'Minimalist Studio White',
    category: 'Korean Aesthetic',
    bgStyle: 'solid',
    bgColor: '#ffffff',
    accentColor: '#0f172a',
    textColor: '#0f172a',
    borderColor: '#e2e8f0',
    decor: 'minimal-line',
    footerStyle: 'barcode-ticket'
  },
  {
    id: 'midnight-noir',
    name: 'Midnight Obsidian',
    category: 'Korean Aesthetic',
    bgStyle: 'solid',
    bgColor: '#0f172a',
    accentColor: '#38bdf8',
    textColor: '#f8fafc',
    borderColor: '#334155',
    decor: 'minimal-line',
    footerStyle: 'music-player'
  },
  {
    id: 'retro-os-98',
    name: 'Retro Windows 98 Pop',
    category: 'Artistic & Expressive',
    bgStyle: 'solid',
    bgColor: '#c0c0c0',
    accentColor: '#000080',
    textColor: '#111111',
    borderColor: '#ffffff',
    decor: 'retro-window',
    footerStyle: 'classic'
  },
  {
    id: 'pastel-sweet',
    name: 'Pastel Cotton Clouds',
    category: 'Cute & Pastel',
    bgStyle: 'gradient',
    bgGradient: ['#fce7f3', '#e0e7ff', '#dcfce7'],
    accentColor: '#ec4899',
    textColor: '#831843',
    borderColor: '#f9a8d4',
    decor: 'sparkles-hearts',
    footerStyle: 'classic'
  },
  {
    id: 'groovy-checker',
    name: 'Groovy 70s Checker',
    category: 'Artistic & Expressive',
    bgStyle: 'checker',
    bgColor: '#fef3c7',
    checkerColor: '#f97316',
    accentColor: '#ea580c',
    textColor: '#7c2d12',
    borderColor: '#fdba74',
    decor: 'polaroid-tape',
    footerStyle: 'classic'
  },
  {
    id: 'botanical-sage',
    name: 'Botanical Sage Leaf',
    category: 'Korean Aesthetic',
    bgStyle: 'solid',
    bgColor: '#ecfdf5',
    accentColor: '#059669',
    textColor: '#064e3b',
    borderColor: '#6ee7b7',
    decor: 'corner-flora',
    footerStyle: 'classic'
  },
  {
    id: 'coffee-mocha',
    name: 'Scrapbook Kraft & Tape',
    category: 'Retro & Film',
    bgStyle: 'gradient',
    bgGradient: ['#f5ebe6', '#e6d5c3', '#d5bdaf'],
    accentColor: '#78350f',
    textColor: '#451a03',
    borderColor: '#b08968',
    decor: 'polaroid-tape',
    footerStyle: 'barcode-ticket'
  },
  {
    id: 'crimson-velvet',
    name: 'Crimson Velvet Gala',
    category: 'Wedding & Elegant',
    bgStyle: 'gradient',
    bgGradient: ['#450a0a', '#7f1d1d', '#2a0404'],
    accentColor: '#fbbf24',
    textColor: '#fde68a',
    borderColor: '#f59e0b',
    decor: 'double-gold',
    footerStyle: 'classic'
  }
];

window.STICKER_OPTIONS = [
  { id: 'none', label: 'Tanpa Paket Sudut', emojis: [] },
  { id: 'coquette', label: '🎀 Coquette Bows', emojis: ['🎀', '🦢', '🩰', '✨'] },
  { id: 'hearts', label: '💖 Love & Hearts', emojis: ['💖', '✨', '💕', '🥰'] },
  { id: 'party', label: '🎉 Party Confetti', emojis: ['🎉', '🥳', '🎂', '🎈'] },
  { id: 'cool', label: '😎 Street Vibes', emojis: ['😎', '🔥', '⚡', '👑'] },
  { id: 'wedding', label: '💍 Wedding Bliss', emojis: ['💍', '🥂', '🤍', '✨'] },
  { id: 'cute', label: '🐰 Kawaii Cute', emojis: ['🐰', '🌸', '🍓', '⭐'] },
  { id: 'retro', label: '🎞️ Retro Analog', emojis: ['📸', '🎞️', '💿', '🎵'] }
];

window.INTERACTIVE_STICKER_PALETTE = [
  { label: '🎀 Pita', text: '🎀', scale: 1.0 },
  { label: '💖 Hati', text: '💖', scale: 1.0 },
  { label: '✨ Sparkle', text: '✨', scale: 1.0 },
  { label: '👑 Mahkota', text: '👑', scale: 1.0 },
  { label: '🕶️ Kacamata', text: '🕶️', scale: 1.0 },
  { label: '🌸 Bunga', text: '🌸', scale: 1.0 },
  { label: '🍒 Ceri', text: '🍒', scale: 1.0 },
  { label: '🦋 Kupu-kupu', text: '🦋', scale: 1.0 },
  { label: '🔥 Api', text: '🔥', scale: 1.0 },
  { label: '🎂 Kue', text: '🎂', scale: 1.0 },
  { label: '🎓 Toga', text: '🎓', scale: 1.0 },
  { label: '🎵 Musik', text: '🎵', scale: 1.0 },
  { label: '💌 Surat', text: '💌', scale: 1.0 },
  { label: '⭐ Bintang', text: '⭐', scale: 1.0 },
  { label: 'BESTIES', text: 'BESTIES ✨', isBadge: true, bg: '#f97316', fg: '#ffffff', scale: 1.0 },
  { label: 'LOVE', text: 'SO MUCH LOVE 💕', isBadge: true, bg: '#e11d48', fg: '#ffffff', scale: 1.0 },
  { label: 'HBD!', text: 'HAPPY BIRTHDAY 🎂', isBadge: true, bg: '#eab308', fg: '#1c1917', scale: 1.0 },
  { label: 'GOOD VIBES', text: 'GOOD VIBES ONLY', isBadge: true, bg: '#14b8a6', fg: '#0f172a', scale: 1.0 }
];

function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBowOrnament(ctx, cx, cy, size, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(-size, -size * 0.8, -size * 1.2, size * 0.6, 0, size * 0.15);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(size, -size * 0.8, size * 1.2, size * 0.6, 0, size * 0.15);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-4, size * 0.1);
  ctx.quadraticCurveTo(-size * 0.5, size * 0.9, -size * 0.7, size * 1.1);
  ctx.moveTo(4, size * 0.1);
  ctx.quadraticCurveTo(size * 0.5, size * 0.9, size * 0.7, size * 1.1);
  ctx.lineWidth = Math.max(4, size * 0.22);
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, size * 0.05, size * 0.22, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

// Render Single Photo with Grayscale, Color Presets, Brightness, Contrast, Saturation, Warmth, Soft Glow, Vignette
function drawAdjustedPhoto(ctx, img, slot, editState) {
  const radius = editState.customCornerRadius !== null && editState.customCornerRadius !== undefined
    ? Number(editState.customCornerRadius)
    : (slot.radius || 6);

  ctx.save();
  roundedRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius);
  ctx.clip();

  let b = 100 + Number(editState.brightness || 0);
  let c = 100 + Number(editState.contrast || 0);
  let s = 100 + Number(editState.saturation || 0);
  let sepia = Number(editState.sepia || 0);
  let gray = Number(editState.grayscale || 0);
  let hue = 0;
  let colorTint = null;

  switch (editState.presetFilter) {
    case 'bw':
      gray = 100;
      c += 10;
      break;
    case 'noir':
      gray = 100;
      c += 32;
      b -= 4;
      break;
    case 'soft-bw':
      gray = 100;
      b += 8;
      c -= 8;
      break;
    case 'sepia':
      gray = 30;
      sepia = Math.max(sepia, 75);
      c += 6;
      break;
    case 'beauty':
      b += 9;
      c -= 4;
      s += 8;
      break;
    case 'vintage':
      sepia = Math.max(sepia, 42);
      c -= 6;
      b += 4;
      s -= 12;
      break;
    case 'warm':
      sepia = Math.max(sepia, 22);
      s += 18;
      colorTint = 'rgba(251, 146, 60, 0.16)';
      break;
    case 'cool':
      hue = -12;
      s -= 6;
      c += 8;
      colorTint = 'rgba(56, 189, 248, 0.16)';
      break;
    case 'vivid':
      s += 38;
      c += 14;
      b += 3;
      break;
    case 'pastel':
      b += 10;
      c -= 12;
      s -= 18;
      break;
    case 'emerald':
      s -= 10;
      c += 12;
      colorTint = 'rgba(16, 185, 129, 0.16)';
      break;
    case 'drama':
      c += 28;
      s += 12;
      b -= 4;
      break;
  }

  ctx.filter = `brightness(${b}%) contrast(${c}%) saturate(${s}%) sepia(${sepia}%) grayscale(${gray}%) hue-rotate(${hue}deg)`;

  const imgW = img.naturalWidth || img.width || 800;
  const imgH = img.naturalHeight || img.height || 600;
  const slotRatio = slot.w / slot.h;
  const imgRatio = imgW / imgH;

  let sx = 0, sy = 0, sw = imgW, sh = imgH;
  if (imgRatio > slotRatio) {
    sw = imgH * slotRatio;
    sx = (imgW - sw) / 2;
  } else {
    sh = imgW / slotRatio;
    sy = (imgH - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, slot.x, slot.y, slot.w, slot.h);
  ctx.filter = 'none';

  // Soft Glow / Skin Smoothness
  const glow = Number(editState.softGlow || 0);
  if (glow > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.45, glow / 180);
    ctx.filter = `blur(${Math.max(2, Math.round(glow / 8))}px) brightness(108%)`;
    ctx.drawImage(img, sx, sy, sw, sh, slot.x, slot.y, slot.w, slot.h);
    ctx.restore();
  }

  // Preset Color Tint
  if (colorTint) {
    ctx.save();
    ctx.fillStyle = colorTint;
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    ctx.restore();
  }

  // Manual Warmth / Temperature Color Tint
  const warmth = Number(editState.warmth || 0);
  if (warmth !== 0) {
    ctx.save();
    ctx.fillStyle = warmth > 0
      ? `rgba(251, 146, 60, ${Math.min(0.28, Math.abs(warmth) / 220)})`
      : `rgba(56, 189, 248, ${Math.min(0.28, Math.abs(warmth) / 220)})`;
    ctx.globalCompositeOperation = 'soft-light';
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
    ctx.restore();
  }

  // Vignette
  const vignette = Number(editState.vignette || 0);
  if (vignette > 0) {
    const cx = slot.x + slot.w / 2;
    const cy = slot.y + slot.h / 2;
    const rad = Math.max(slot.w, slot.h) * 0.65;
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.35, cx, cy, rad);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, `rgba(0,0,0,${Math.min(0.75, vignette / 120)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
  }

  ctx.restore();
}

function drawTemplateBackground(ctx, stripGeo, template, editState) {
  const W = stripGeo.width;
  const H = stripGeo.height;

  if (editState && editState.customBgColor) {
    ctx.fillStyle = editState.customBgColor;
    ctx.fillRect(0, 0, W, H);
  } else if (template.bgStyle === 'gradient' && Array.isArray(template.bgGradient)) {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    template.bgGradient.forEach((col, idx) => {
      grad.addColorStop(idx / (template.bgGradient.length - 1), col);
    });
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  } else if (template.bgStyle === 'checker') {
    ctx.fillStyle = template.bgColor || '#fef3c7';
    ctx.fillRect(0, 0, W, H);
    const size = 60;
    ctx.fillStyle = template.checkerColor || '#f97316';
    ctx.save();
    ctx.globalAlpha = 0.18;
    for (let y = 0; y < H; y += size) {
      for (let x = 0; x < W; x += size) {
        if (((x / size) + (y / size)) % 2 === 0) {
          ctx.fillRect(x, y, size, size);
        }
      }
    }
    ctx.restore();
  } else {
    ctx.fillStyle = template.bgColor || '#ffffff';
    ctx.fillRect(0, 0, W, H);
  }

  if (template.decor === 'film-sprockets') {
    ctx.fillStyle = '#f8fafc';
    const holeW = 24;
    const holeH = 34;
    for (let y = 40; y < H - 40; y += 64) {
      roundedRectPath(ctx, 16, y, holeW, holeH, 5);
      ctx.fill();
      roundedRectPath(ctx, W - 16 - holeW, y, holeW, holeH, 5);
      ctx.fill();
    }
  } else if (template.decor === 'double-gold') {
    ctx.strokeStyle = template.borderColor || '#eab308';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.lineWidth = 2;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    const corners = [[36, 36], [W - 36, 36], [36, H - 36], [W - 36, H - 36]];
    ctx.fillStyle = template.borderColor || '#eab308';
    corners.forEach(([cx, cy]) => {
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (template.decor === 'retro-window') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.strokeStyle = '#404040';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, W - 28, H - 28);

    const barGrad = ctx.createLinearGradient(24, 24, W - 24, 24);
    barGrad.addColorStop(0, '#000080');
    barGrad.addColorStop(1, '#1084d0');
    ctx.fillStyle = barGrad;
    ctx.fillRect(24, 24, W - 48, 56);

    const btnSize = 36;
    const btnY = 34;
    ['_', '□', '×'].forEach((sym, i) => {
      const bx = W - 36 - (3 - i) * (btnSize + 6);
      ctx.fillStyle = '#d4d0c8';
      ctx.fillRect(bx, btnY, btnSize, btnSize);
      ctx.strokeStyle = '#404040';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx, btnY, btnSize, btnSize);
      ctx.fillStyle = '#000000';
      ctx.font = 'bold 22px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(sym, bx + btnSize / 2, btnY + btnSize - 9);
    });
  } else if (template.decor === 'ticket-notches') {
    ctx.save();
    ctx.strokeStyle = '#a8a29e';
    ctx.setLineDash([14, 10]);
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, W - 52, H - 52);
    ctx.restore();
  } else if (template.decor === 'minimal-line') {
    ctx.strokeStyle = template.borderColor || '#e2e8f0';
    ctx.lineWidth = 3;
    ctx.strokeRect(22, 22, W - 44, H - 44);
  }
}

function drawSpecialFooter(ctx, stripGeo, template, editState, studioConfig) {
  const W = stripGeo.width;
  const footerStyle = (editState && editState.footerStyle && editState.footerStyle !== 'auto')
    ? editState.footerStyle
    : (template.footerStyle || 'classic');

  const textColor = (editState && editState.customTextColor) || template.textColor || '#0f172a';
  const accentColor = template.accentColor || textColor;
  const caption = editState.customCaption !== undefined && editState.customCaption !== ''
    ? editState.customCaption
    : (studioConfig.eventSubtitle || 'Capture Your Best Moments');
  const dateStr = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });

  ctx.save();
  ctx.fillStyle = textColor;
  ctx.strokeStyle = textColor;
  ctx.textAlign = 'center';

  if (footerStyle === 'music-player') {
    const baseY = stripGeo.footerY - 28;
    const barW = W - 130;
    const barX = (W - barW) / 2;

    ctx.font = '800 26px "Segoe UI", sans-serif';
    ctx.fillText(caption, W / 2, baseY);

    ctx.globalAlpha = 0.72;
    ctx.font = '600 18px "Segoe UI", sans-serif';
    ctx.fillText(`${studioConfig.footerWatermark || 'Photobox Studio'} • ${dateStr}`, W / 2, baseY + 28);

    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(barX, baseY + 54);
    ctx.lineTo(barX + barW, baseY + 54);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.strokeStyle = accentColor;
    ctx.beginPath();
    ctx.moveTo(barX, baseY + 54);
    ctx.lineTo(barX + barW * 0.62, baseY + 54);
    ctx.stroke();

    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(barX + barW * 0.62, baseY + 54, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = textColor;
    ctx.font = '600 15px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('01:42', barX, baseY + 78);
    ctx.textAlign = 'right';
    ctx.fillText('03:18', barX + barW, baseY + 78);

    ctx.textAlign = 'center';
    ctx.font = '700 26px "Segoe UI Symbol", sans-serif';
    ctx.fillText('⇄    ⏮    ⏸    ⏭    ♡', W / 2, baseY + 110);
  } else if (footerStyle === 'barcode-ticket') {
    const baseY = stripGeo.footerY - 20;
    ctx.font = '800 28px "Segoe UI", sans-serif';
    ctx.fillText(caption.toUpperCase(), W / 2, baseY);

    const bcW = 360;
    const bcH = 50;
    const bcX = (W - bcW) / 2;
    const bcY = baseY + 18;
    const pattern = [4, 2, 6, 2, 3, 5, 2, 2, 6, 3, 2, 4, 2, 6, 2, 3, 4, 2, 5, 3, 2, 4, 6, 2, 3, 2, 5, 4];
    const totalUnits = pattern.reduce((a, b) => a + b, 0);
    const unitPx = bcW / totalUnits;
    let curX = bcX;
    pattern.forEach((u, idx) => {
      if (idx % 2 === 0) {
        ctx.fillRect(curX, bcY, u * unitPx, bcH);
      }
      curX += u * unitPx;
    });

    if (editState.showDate !== false) {
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`STRIP 5x15CM • ${dateStr.toUpperCase()}`, W / 2, bcY + bcH + 24);
    }
  } else {
    ctx.font = '800 32px "Segoe UI", sans-serif';
    ctx.fillText(caption, W / 2, stripGeo.footerY);

    if (editState.showDate !== false) {
      ctx.globalAlpha = 0.78;
      ctx.font = '600 20px "Segoe UI", sans-serif';
      ctx.fillText(`${dateStr} • ${studioConfig.footerWatermark || 'Photobox Studio'}`, W / 2, stripGeo.footerY + 40);
    }
  }

  ctx.restore();
}

function drawTemplateForeground(ctx, stripGeo, template, editState, studioConfig) {
  const W = stripGeo.width;
  const radius = editState.customCornerRadius !== null && editState.customCornerRadius !== undefined
    ? Number(editState.customCornerRadius)
    : null;

  stripGeo.slots.forEach((slot, idx) => {
    const r = radius !== null ? radius : (slot.radius || 6);
    ctx.save();
    roundedRectPath(ctx, slot.x, slot.y, slot.w, slot.h, r);
    ctx.lineWidth = 5;
    ctx.strokeStyle = template.borderColor || '#e2e8f0';
    ctx.stroke();

    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = template.accentColor || template.borderColor || '#e2e8f0';
    roundedRectPath(ctx, slot.x + 10, slot.y + 10, slot.w - 20, slot.h - 20, Math.max(0, r - 3));
    ctx.stroke();
    roundedRectPath(ctx, slot.x - 8, slot.y - 8, slot.w + 16, slot.h + 16, r + 3);
    ctx.stroke();
    ctx.globalAlpha = 1.0;

    if (template.decor === 'polaroid-tape') {
      ctx.fillStyle = 'rgba(255, 251, 235, 0.78)';
      ctx.strokeStyle = 'rgba(180, 83, 9, 0.25)';
      ctx.lineWidth = 1.5;
      ctx.translate(slot.x + slot.w / 2, slot.y);
      ctx.rotate(idx % 2 === 0 ? -0.05 : 0.05);
      ctx.fillRect(-62, -15, 124, 30);
      ctx.strokeRect(-62, -15, 124, 30);
    }
    ctx.restore();

    if (template.decor === 'coquette-bows') {
      const bowX = idx % 2 === 0 ? slot.x + 16 : slot.x + slot.w - 16;
      drawBowOrnament(ctx, bowX, slot.y + 8, 28, '#e11d48');
    }

    if (template.decor === 'film-sprockets') {
      ctx.save();
      ctx.fillStyle = '#f59e0b';
      ctx.font = 'bold 18px monospace';
      ctx.fillText(`PORTRA 400 • ${idx + 1}A`, slot.x + 8, slot.y - 10);
      ctx.restore();
    }
  });

  if (stripGeo.slots.length >= 2) {
    const sTarget = stripGeo.slots[1];
    ctx.save();
    ctx.translate(sTarget.x + sTarget.w - 85, sTarget.y + sTarget.h + 12);
    ctx.rotate(-0.22);
    ctx.fillStyle = (editState && editState.customTextColor) || template.textColor || '#0f172a';
    ctx.font = 'italic bold 26px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Memories', 0, 0);
    ctx.restore();
  }

  ctx.save();
  const textColor = (editState && editState.customTextColor) || template.textColor || '#0f172a';
  ctx.fillStyle = template.decor === 'retro-window' ? '#ffffff' : textColor;
  ctx.textAlign = template.decor === 'retro-window' ? 'left' : 'center';
  const topTitle = (editState.customHeader || studioConfig.studioName || 'PHOTOBOX STUDIO').toUpperCase();
  ctx.font = '800 24px "Segoe UI", sans-serif';
  const headerX = template.decor === 'retro-window' ? 40 : W / 2;
  const headerY = template.decor === 'retro-window' ? 60 : 80;
  ctx.fillText(topTitle, headerX, headerY);
  ctx.restore();

  drawSpecialFooter(ctx, stripGeo, template, editState, studioConfig);

  const stickerPack = window.STICKER_OPTIONS.find((s) => s.id === editState.stickerId);
  if (stickerPack && stickerPack.emojis.length > 0) {
    ctx.save();
    ctx.font = '76px "Segoe UI Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    stripGeo.slots.forEach((slot, i) => {
      const emoji = stickerPack.emojis[i % stickerPack.emojis.length];
      const cornerX = i % 2 === 0 ? slot.x + 36 : slot.x + slot.w - 36;
      const cornerY = slot.y + 36;
      ctx.fillText(emoji, cornerX, cornerY);
    });
    ctx.restore();
  }
}

// Render 1 Individual Photostrip (5 cm x 15 cm / 2 x 6 inci = 600 x 1800 px) with 3 Photos
function renderSingleStripCanvas(template, threePhotos, poseStartNumber, editState, studioConfig, overlayImgCache) {
  const stripGeo = window.STRIP_SINGLE_GEOMETRY;
  const off = document.createElement('canvas');
  off.width = stripGeo.width;
  off.height = stripGeo.height;
  const ctx = off.getContext('2d');

  // 1. Background
  drawTemplateBackground(ctx, stripGeo, template, editState);

  // 2. 3 Photos in this Photostrip
  stripGeo.slots.forEach((slot, idx) => {
    const img = threePhotos[idx];
    const radius = editState.customCornerRadius !== null && editState.customCornerRadius !== undefined
      ? Number(editState.customCornerRadius)
      : (slot.radius || 6);

    if (img) {
      drawAdjustedPhoto(ctx, img, slot, editState);
    } else {
      ctx.save();
      roundedRectPath(ctx, slot.x, slot.y, slot.w, slot.h, radius);
      ctx.clip();

      const palettes = [
        ['#0f766e', '#14b8a6'],
        ['#b45309', '#f59e0b'],
        ['#9a3412', '#f97316'],
        ['#1e3a8a', '#3b82f6'],
        ['#065f46', '#10b981'],
        ['#831843', '#ec4899']
      ];
      const pal = palettes[(poseStartNumber - 1 + idx) % palettes.length];
      const g = ctx.createLinearGradient(slot.x, slot.y, slot.x + slot.w, slot.y + slot.h);
      g.addColorStop(0, pal[0]);
      g.addColorStop(1, pal[1]);
      ctx.fillStyle = g;
      ctx.fillRect(slot.x, slot.y, slot.w, slot.h);

      const cx = slot.x + slot.w / 2;
      const cy = slot.y + slot.h * 0.44;
      const headR = Math.min(slot.w, slot.h) * 0.14;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(cx, cy, headR, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy + headR * 2.5, headR * 1.9, Math.PI, 0, false);
      ctx.fill();

      ctx.fillStyle = 'rgba(28, 25, 23, 0.72)';
      roundedRectPath(ctx, slot.x + 14, slot.y + 14, 120, 36, 8);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 17px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`FOTO ${poseStartNumber + idx}`, slot.x + 74, slot.y + 38);
      ctx.restore();
    }
  });

  // 3. Custom PNG Overlay or Procedural Foreground
  const usePngOverlay = template.overlayUrl && overlayImgCache && overlayImgCache[template.overlayUrl] && !editState.customBgColor;
  if (usePngOverlay) {
    ctx.drawImage(overlayImgCache[template.overlayUrl], 0, 0, stripGeo.width, stripGeo.height);
    drawSpecialFooter(ctx, stripGeo, template, editState, studioConfig);

    const stickerPack = window.STICKER_OPTIONS.find((s) => s.id === editState.stickerId);
    if (stickerPack && stickerPack.emojis.length > 0) {
      ctx.save();
      ctx.font = '76px "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      stripGeo.slots.forEach((slot, i) => {
        const emoji = stickerPack.emojis[i % stickerPack.emojis.length];
        const cornerX = i % 2 === 0 ? slot.x + 36 : slot.x + slot.w - 36;
        const cornerY = slot.y + 36;
        ctx.fillText(emoji, cornerX, cornerY);
      });
      ctx.restore();
    }
  } else {
    drawTemplateForeground(ctx, stripGeo, template, editState, studioConfig);
  }

  return off;
}

function drawPlacedInteractiveStickers(ctx, canvasW, canvasH, editState, showActiveSelection = true) {
  if (!editState || !Array.isArray(editState.placedStickers)) return;
  editState.placedStickers.forEach((item) => {
    const px = item.x * canvasW;
    const py = item.y * canvasH;
    const scale = item.scale || 1.0;
    const rot = ((item.rotation || 0) * Math.PI) / 180;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    if (item.isBadge) {
      ctx.font = '800 28px "Segoe UI", sans-serif';
      const metrics = ctx.measureText(item.text);
      const bw = metrics.width + 36;
      const bh = 50;
      ctx.fillStyle = item.bg || '#f97316';
      roundedRectPath(ctx, -bw / 2, -bh / 2, bw, bh, 999);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      ctx.fillStyle = item.fg || '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.text, 0, 2);
    } else {
      ctx.font = '76px "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.text, 0, 0);
    }

    if (showActiveSelection && editState.activeStickerId === item.id) {
      ctx.strokeStyle = '#14b8a6';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(-58, -58, 116, 116);
    }
    ctx.restore();
  });
}

/**
 * Render Full 4R Composite Canvas (1200 x 1800 px = 2 Kertas Photostrip 5x15 cm @ 3 Foto per Strip = 6 Foto Berbeda)
 * If previewSingleStrip is true (e.g. for compact template card thumbnails), renders 1 strip (600x1800).
 */
window.renderPhotoboxComposite = function (canvas, layout, template, poseImages, editState, studioConfig, overlayImgCache, isExport = false, previewSingleStrip = false) {
  if (!canvas || !layout || !template) return;

  const strip1Photos = [poseImages[0] || null, poseImages[1] || null, poseImages[2] || null];
  const strip2Photos = layout.distinctStrips !== false
    ? [poseImages[3] || null, poseImages[4] || null, poseImages[5] || null]
    : strip1Photos;

  if (previewSingleStrip) {
    const s1 = renderSingleStripCanvas(template, strip1Photos, 1, editState, studioConfig, overlayImgCache);
    canvas.width = 600;
    canvas.height = 1800;
    canvas.getContext('2d').drawImage(s1, 0, 0);
    return;
  }

  // Full 4R Sheet (10 cm x 15 cm = 1200 x 1800 px @ 300 DPI) containing 2 Photostrips (5 cm x 15 cm = 600 x 1800 px each)
  canvas.width = 1200;
  canvas.height = 1800;
  const ctx = canvas.getContext('2d');

  const strip1Canvas = renderSingleStripCanvas(template, strip1Photos, 1, editState, studioConfig, overlayImgCache);
  const strip2Canvas = renderSingleStripCanvas(
    template,
    strip2Photos,
    layout.distinctStrips !== false ? 4 : 1,
    editState,
    studioConfig,
    overlayImgCache
  );

  ctx.drawImage(strip1Canvas, 0, 0, 600, 1800);
  ctx.drawImage(strip2Canvas, 600, 0, 600, 1800);

  // Center Cut Line between Strip 1 (5x15 cm) and Strip 2 (5x15 cm) on 4R Paper
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
  ctx.setLineDash([14, 14]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(600, 0);
  ctx.lineTo(600, 1800);
  ctx.stroke();
  ctx.restore();

  // Interactive Draggable Stickers across the 4R Dual-Strip Canvas
  drawPlacedInteractiveStickers(ctx, canvas.width, canvas.height, editState, !isExport);
};

/**
 * Build 4R Print Sheet DataURL (compositeCanvas is already 1200x1800 4R with 2 strips of 5x15 cm)
 */
window.buildPrintSheetDataUrl = function (compositeCanvas) {
  return compositeCanvas.toDataURL('image/png');
};
