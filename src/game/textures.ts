import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Weathered, dusty Jalgaon city road with worn patches, cracked tar,
 * thick ochre-brown Khandesh dust shoulders, and faded divider paint.
 */
export function createRoadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  // Base aged grey-charcoal asphalt (slightly dusty, not pitch black highway)
  ctx.fillStyle = '#474542';
  ctx.fillRect(0, 0, 512, 512);

  // Coarse gravel & asphalt aggregate speckle
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 56 + Math.floor(Math.random() * 34);
    const warm = Math.floor(Math.random() * 8);
    ctx.fillStyle = `rgb(${v + warm},${v + warm - 2},${v})`;
    ctx.fillRect(x, y, 2 + (i % 2), 2);
  }

  // Dark repaired bitumen/tar patches
  for (let i = 0; i < 7; i++) {
    const px = 48 + Math.random() * 360;
    const py = Math.random() * 480;
    const pw = 36 + Math.random() * 82;
    const ph = 28 + Math.random() * 76;
    ctx.fillStyle = `rgba(34, 33, 32, ${0.42 + Math.random() * 0.25})`;
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(20, 18, 16, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);
  }

  // Subtle worn tire grooves
  ctx.fillStyle = 'rgba(26, 24, 22, 0.28)';
  ctx.fillRect(102, 0, 56, 512);
  ctx.fillRect(354, 0, 56, 512);

  // Jagged hairline tar cracks
  ctx.strokeStyle = 'rgba(18, 16, 15, 0.65)';
  ctx.lineWidth = 2;
  for (let c = 0; c < 6; c++) {
    let cx = 60 + Math.random() * 390;
    let cy = Math.random() * 512;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 42;
      cy += 18 + Math.random() * 30;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  // Dusty brown-ochre road shoulders encroaching from both sides
  const leftGrad = ctx.createLinearGradient(0, 0, 82, 0);
  leftGrad.addColorStop(0, 'rgba(146, 122, 88, 0.96)');
  leftGrad.addColorStop(0.55, 'rgba(132, 110, 80, 0.52)');
  leftGrad.addColorStop(1, 'rgba(132, 110, 80, 0)');
  ctx.fillStyle = leftGrad;
  ctx.fillRect(0, 0, 82, 512);

  const rightGrad = ctx.createLinearGradient(512, 0, 430, 0);
  rightGrad.addColorStop(0, 'rgba(146, 122, 88, 0.96)');
  rightGrad.addColorStop(0.55, 'rgba(132, 110, 80, 0.52)');
  rightGrad.addColorStop(1, 'rgba(132, 110, 80, 0)');
  ctx.fillStyle = rightGrad;
  ctx.fillRect(430, 0, 82, 512);

  // Small rough potholes with dusty sandy rim
  for (let p = 0; p < 5; p++) {
    const x = 86 + Math.random() * 340;
    const y = 30 + Math.random() * 452;
    const r = 7 + Math.random() * 14;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.25, r * 0.85, Math.random() * 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(128, 108, 82, 0.6)';
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 1, r * 0.82, r * 0.56, Math.random() * 3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(28, 25, 22, 0.82)';
    ctx.fill();
  }

  // Faded, chipped center yellow divider line
  ctx.fillStyle = 'rgba(218, 179, 86, 0.62)';
  for (let y = 0; y < 512; y += 96) {
    ctx.fillRect(251, y + 14, 10, 48);
    // Scuff chips missing from paint
    ctx.fillStyle = '#474542';
    ctx.fillRect(250, y + 26 + (y % 13), 12, 8);
    ctx.fillStyle = 'rgba(218, 179, 86, 0.62)';
  }

  // Very faded broken edge lines
  ctx.fillStyle = 'rgba(220, 214, 198, 0.28)';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(46, y + 4, 6, 36);
    ctx.fillRect(460, y + 12, 6, 34);
  }

  return finalizeTexture(canvas, maxAnisotropy, 1, 1);
}

/**
 * Uneven, dusty, stained interlocking concrete pavers common in Jalgaon market plazas.
 */
export function createPaverTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#8b7b66';
  ctx.fillRect(0, 0, 256, 256);

  const colors = ['#a99882', '#9b8974', '#b1a08a', '#8d7c68', '#9f8371'];
  const tile = 32;
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const offset = row % 2 === 0 ? 0 : tile / 2;
      ctx.fillStyle = colors[(row * 5 + col * 3 + ((row + col) % 2)) % colors.length];
      ctx.fillRect((col * tile + offset) % 256, row * tile, tile - 3, tile - 3);
    }
  }

  // Grime, dust accumulation & occasional dark oil stains
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 3 === 0 ? 'rgba(60, 48, 36, 0.2)' : 'rgba(182, 160, 128, 0.2)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 5, 4);
  }
  for (let s = 0; s < 3; s++) {
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 256, 14 + Math.random() * 18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(42, 36, 30, 0.24)';
    ctx.fill();
  }

  return finalizeTexture(canvas, maxAnisotropy, 5, 5);
}

/**
 * Dry Khandesh dusty earth, loose gravel, and sparse sun-baked grass patches.
 */
export function createGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#9a8668';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const r = Math.random();
    if (r < 0.44) ctx.fillStyle = 'rgba(162, 138, 102, 0.42)';
    else if (r < 0.72) ctx.fillStyle = 'rgba(116, 100, 74, 0.36)';
    else if (r < 0.88) ctx.fillStyle = 'rgba(104, 114, 72, 0.28)'; // dry scrub grass
    else ctx.fillStyle = 'rgba(84, 72, 56, 0.32)'; // small dark gravel
    const s = 3 + Math.random() * 7;
    ctx.fillRect(x, y, s, s * 0.8);
  }
  return finalizeTexture(canvas, maxAnisotropy, 28, 28);
}

/**
 * Unfinished red-brick and grey-cement side/rear walls super common in Jalgaon.
 */
export function createUnfinishedBrickTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#7c7872'; // grey cement plaster base
  ctx.fillRect(0, 0, 256, 256);

  // Exposed burnt clay red-brown brick courses
  for (let row = 0; row < 20; row++) {
    const y = row * 13;
    const offset = row % 2 === 0 ? 0 : 12;
    for (let col = -1; col < 12; col++) {
      const x = col * 24 + offset;
      // Leave occasional grey cement patch streaks
      if (Math.sin(row * 0.6 + col * 0.4) > 0.72) continue;
      const shade = Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${132 + shade}, ${76 + Math.floor(shade * 0.55)}, ${58 + Math.floor(shade * 0.45)})`;
      ctx.fillRect(x + 1, y + 1, 22, 11);
    }
  }

  // Monsoon damp streaks near bottom & top
  const topGrime = ctx.createLinearGradient(0, 0, 0, 60);
  topGrime.addColorStop(0, 'rgba(38, 34, 30, 0.52)');
  topGrime.addColorStop(1, 'rgba(38, 34, 30, 0)');
  ctx.fillStyle = topGrime;
  ctx.fillRect(0, 0, 256, 60);

  const botGrime = ctx.createLinearGradient(0, 200, 0, 256);
  botGrime.addColorStop(0, 'rgba(56, 48, 38, 0)');
  botGrime.addColorStop(1, 'rgba(56, 48, 38, 0.6)');
  ctx.fillStyle = botGrime;
  ctx.fillRect(0, 200, 256, 56);

  return finalizeTexture(canvas, maxAnisotropy, 1, 1);
}

/**
 * Weathered corrugated blue/grey/rusted tin shed roof for Phule Market & workshops.
 */
export function createCorrugatedTinTexture(
  baseHex: string,
  rustAmount: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Corrugation ribs
  for (let x = 0; x < 256; x += 12) {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, 0, 5, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x + 5, 0, 4, 256);
  }

  // Rust splotches & dust streaks
  for (let i = 0; i < Math.floor(140 * rustAmount); i++) {
    const rx = Math.random() * 256;
    const ry = Math.random() * 256;
    const rw = 8 + Math.random() * 26;
    const rh = 6 + Math.random() * 24;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(116, 60, 28, 0.34)' : 'rgba(145, 128, 102, 0.24)';
    ctx.fillRect(rx, ry, rw, rh);
  }

  return finalizeTexture(canvas, maxAnisotropy, 2, 1);
}

/**
 * Faded blue/orange/yellow plastic tarpaulin (tadpatri) draped over market stalls.
 */
export function createTarpaulinTexture(colorHex: string, maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 128, 128);

  // Cross-hatch woven tarp grain
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i < 128; i += 8) {
    ctx.fillRect(i, 0, 2, 128);
    ctx.fillRect(0, i, 128, 2);
  }
  // Dust & creases
  for (let i = 0; i < 20; i++) {
    ctx.strokeStyle = 'rgba(0,0,0,0.14)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(Math.random() * 128, Math.random() * 128);
    ctx.lineTo(Math.random() * 128, Math.random() * 128);
    ctx.stroke();
  }
  return finalizeTexture(canvas, maxAnisotropy, 1, 1);
}

/**
 * Authentic weathered Jalgaon building facades with monsoon stains, peeling plaster,
 * rusted shutters, iron window grilles, dark concrete chhajja shadows, and AC units.
 */
export function createFacadeTexture(
  baseHex: string,
  accentHex: string,
  style: 'bazaar' | 'modern' | 'heritage' | 'concrete',
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Heavy plaster aging, peeling patches & dust mottling
  for (let i = 0; i < 1800; i++) {
    const r = Math.random();
    if (r < 0.45) ctx.fillStyle = 'rgba(255,250,238,0.05)';
    else if (r < 0.85) ctx.fillStyle = 'rgba(42,36,30,0.065)';
    else ctx.fillStyle = 'rgba(92,74,56,0.09)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 4 + (i % 8), 3 + (i % 6));
  }

  // Monsoon vertical damp streaks under roof parapet & ledges
  for (let s = 0; s < 18; s++) {
    const sx = Math.random() * 256;
    const sw = 4 + Math.random() * 14;
    const sh = 24 + Math.random() * 84;
    const g = ctx.createLinearGradient(0, 0, 0, sh);
    g.addColorStop(0, 'rgba(38, 35, 32, 0.36)');
    g.addColorStop(1, 'rgba(38, 35, 32, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(sx, 0, sw, sh);
  }

  // Bottom splash dirt & grime band
  const botGrad = ctx.createLinearGradient(0, 198, 0, 256);
  botGrad.addColorStop(0, 'rgba(68, 56, 42, 0)');
  botGrad.addColorStop(1, 'rgba(68, 56, 42, 0.48)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, 198, 256, 58);

  if (style === 'modern') {
    // Dusty glass curtain wall (like Khandesh Central Mall) + faded ACP stripes
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        ctx.fillStyle = (r + c) % 3 === 0 ? '#2b3f50' : '#334d63';
        ctx.fillRect(c * 60 + 10, r * 58 + 14, 46, 42);
        // Subtle dusty glare
        ctx.fillStyle = 'rgba(182, 206, 224, 0.16)';
        ctx.fillRect(c * 60 + 13, r * 58 + 17, 16, 28);
        // Mullion frame
        ctx.strokeStyle = '#6b7280';
        ctx.lineWidth = 2;
        ctx.strokeRect(c * 60 + 10, r * 58 + 14, 46, 42);
      }
    }
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 256, 12);
    ctx.fillStyle = 'rgba(40,36,30,0.28)';
    ctx.fillRect(0, 12, 256, 5);
  } else {
    const shutterColors = ['#4b5563', '#1e40af', '#0f766e', '#7f1d1d', '#374151', '#1e3a5f'];
    const shopSignColors = ['#b91c1c', '#facc15', '#1d4ed8', '#15803d', '#ea580c', '#6d28d9'];

    for (let floor = 0; floor < 3; floor++) {
      const y = floor * 80 + 18;
      // Floor slab ledge + dark shadow underneath
      ctx.fillStyle = accentHex;
      ctx.fillRect(0, y + 58, 256, 7);
      ctx.fillStyle = 'rgba(20, 18, 15, 0.35)';
      ctx.fillRect(0, y + 65, 256, 5);

      for (let col = 0; col < 4; col++) {
        const x = col * 62 + 8;
        if (floor === 2 && (style === 'bazaar' || style === 'concrete')) {
          // Cluttered ground-floor shop shutters (varied colors, some half-open!)
          const sc = shutterColors[(col * 3 + Math.floor(baseHex.charCodeAt(1) || 0)) % shutterColors.length];
          ctx.fillStyle = sc;
          ctx.fillRect(x, y + 10, 48, 48);
          // Dark open interior gap on alternating shops
          if ((col + Math.floor(baseHex.charCodeAt(2) || 1)) % 2 === 0) {
            ctx.fillStyle = '#181412';
            ctx.fillRect(x + 2, y + 26, 44, 32);
            // Tiny warm bulb glow inside shop
            ctx.fillStyle = 'rgba(253, 224, 71, 0.25)';
            ctx.fillRect(x + 12, y + 28, 22, 16);
          }
          // Corrugation ribs on shutter
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          for (let s = 0; s < 7; s++) {
            const ry = y + 12 + s * 4;
            if (ry < y + 26 || (col + Math.floor(baseHex.charCodeAt(2) || 1)) % 2 !== 0) {
              ctx.fillRect(x, ry, 48, 1.5);
            }
          }
          // Small colorful shop banner strip above each shutter
          ctx.fillStyle = shopSignColors[(col * 2 + baseHex.charCodeAt(1)) % shopSignColors.length];
          ctx.fillRect(x - 1, y - 4, 50, 13);
          ctx.fillStyle = 'rgba(255,255,255,0.82)';
          ctx.fillRect(x + 6, y, 36, 4);
        } else {
          // Upper floor recessed windows with iron safety grilles & concrete chhajja shadow
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(x - 4, y + 2, 46, 5); // chhajja drop shadow
          ctx.fillStyle = '#d4cbc0';
          ctx.fillRect(x - 5, y - 2, 48, 5); // concrete weather shade (chhajja)

          ctx.fillStyle = '#25211e';
          ctx.fillRect(x, y + 8, 38, 36);

          // Dim curtains / warm interior hint
          ctx.fillStyle = col % 2 === 0 ? 'rgba(245, 200, 128, 0.24)' : 'rgba(130, 152, 168, 0.18)';
          ctx.fillRect(x + 4, y + 11, 13, 28);
          ctx.fillRect(x + 21, y + 11, 13, 28);

          // Iron grille bars
          ctx.strokeStyle = 'rgba(40,42,46,0.72)';
          ctx.lineWidth = 1.5;
          for (let g = 1; g < 4; g++) {
            ctx.beginPath();
            ctx.moveTo(x + g * 9.5, y + 8);
            ctx.lineTo(x + g * 9.5, y + 44);
            ctx.stroke();
          }

          // Rust stain under window sill
          ctx.fillStyle = 'rgba(92, 62, 40, 0.3)';
          ctx.fillRect(x + 2, y + 44, 34, 9);

          // Occasional white rectangular AC outdoor unit next to window
          if ((floor + col) % 3 === 0) {
            ctx.fillStyle = '#d6d3cb';
            ctx.fillRect(x + 36, y + 26, 15, 12);
            ctx.fillStyle = '#374151';
            ctx.beginPath();
            ctx.arc(x + 42, y + 32, 4.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }

    // Weathered top parapet cornice
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 256, 12);
    ctx.fillStyle = 'rgba(30, 26, 22, 0.34)';
    ctx.fillRect(0, 12, 256, 4);
  }

  return finalizeTexture(canvas, maxAnisotropy, 1, 1);
}

export function createAwningTexture(
  stripeA: string,
  stripeB: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? stripeA : stripeB;
    ctx.fillRect(i * 32, 0, 32, 128);
  }
  // Dust & sun fading across stripes
  ctx.fillStyle = 'rgba(130, 108, 78, 0.28)';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(0, 108, 256, 20);
  return finalizeTexture(canvas, maxAnisotropy, 1, 1);
}

export function createSignboardTexture(
  marathi: string,
  english: string,
  bgColor: string,
  textColor = '#FFFBEB',
  borderColor = '#F59E0B',
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);

  // Subtle grime & dust fade on outdoor flex signboards
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  ctx.fillRect(0, 118, 512, 42);

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 46px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(marathi, 256, 62, 464);

  ctx.font = '600 28px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText(english.toUpperCase(), 256, 118, 464);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Detailed loud Marathi street flex banner / shop hoarding texture.
 */
export function createFlexBoardTexture(
  marathiLine: string,
  subLine: string,
  bg: string,
  accent: string,
  text: string,
  maxAnisotropy = 4
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 96);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 96);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 256, 14);
  ctx.fillRect(0, 82, 256, 14);

  ctx.fillStyle = text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 30px "Noto Sans Devanagari", sans-serif';
  ctx.fillText(marathiLine, 128, 42, 240);

  ctx.font = 'bold 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = accent;
  ctx.fillText(subLine, 128, 69, 240);

  // slight weathered dust edge
  ctx.fillStyle = 'rgba(70, 56, 38, 0.16)';
  ctx.fillRect(0, 0, 256, 96);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Vintage Tower Chowk clock tower dial face.
 */
export function createClockFaceTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#f3ead5';
  ctx.beginPath();
  ctx.arc(128, 128, 120, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#3f2e1f';
  ctx.stroke();

  // Hour ticks
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(128, 128);
    ctx.rotate(a);
    ctx.fillStyle = '#1f1812';
    ctx.fillRect(-4, -104, 8, i % 3 === 0 ? 22 : 14);
    ctx.restore();
  }
  // Clock hands (~10:10)
  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(84, 92);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 128);
  ctx.lineTo(182, 74);
  ctx.stroke();
  ctx.fillStyle = '#7c2d12';
  ctx.beginPath();
  ctx.arc(128, 128, 9, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rough fissured Indian tree bark (with authentic whitewash & vermilion shendur base band).
 */
export function createBarkTexture(withWhitewash: boolean, maxAnisotropy = 4): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 256);
  ctx.fillStyle = '#4e3f32';
  ctx.fillRect(0, 0, 128, 256);

  // Vertical bark fissures
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(30,22,16,0.45)' : 'rgba(116,96,74,0.28)';
    ctx.fillRect(Math.random() * 128, Math.random() * 256, 2 + (i % 4), 16 + (i % 24));
  }

  if (withWhitewash) {
    // Classic Indian roadside municipal whitewash + terracotta red stripe at bottom
    ctx.fillStyle = 'rgba(232, 226, 214, 0.85)';
    ctx.fillRect(0, 168, 128, 88);
    ctx.fillStyle = 'rgba(176, 56, 36, 0.86)';
    ctx.fillRect(0, 198, 128, 22);
    // Scuffs/dust
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = 'rgba(92,76,58,0.22)';
      ctx.fillRect(Math.random() * 128, 168 + Math.random() * 88, 5, 5);
    }
  }

  return finalizeTexture(canvas, maxAnisotropy, 1, 1);
}

/**
 * Alpha-cutout compound leaf spray texture for airy, realistic Neem, Banyan & Peepal trees.
 */
export function createLeafClusterTexture(tintHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const base = new THREE.Color(tintHex);
  const darker = base.clone().multiplyScalar(0.68);
  const lighter = base.clone().offsetHSL(0.02, 0.04, 0.12);

  // Subtle branching twig lines
  ctx.strokeStyle = '#3b2e21';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(128, 220);
  ctx.lineTo(128, 60);
  ctx.moveTo(128, 165);
  ctx.lineTo(62, 92);
  ctx.moveTo(128, 150);
  ctx.lineTo(194, 88);
  ctx.stroke();

  // Dense overlapping organic leaflets
  for (let i = 0; i < 72; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = Math.pow(Math.random(), 0.65) * 98;
    const lx = 128 + Math.cos(a) * rad;
    const ly = 124 + Math.sin(a) * rad * 0.88;
    const pick = i % 3 === 0 ? darker : i % 3 === 1 ? base : lighter;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(Math.random() * Math.PI * 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, 12 + Math.random() * 14, 7 + Math.random() * 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = `#${pick.getHexString()}`;
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.52)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export function createRangoliTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  const cx = 128;
  const cy = 128;

  const rings = [
    { r: 112, color: '#EA580C' },
    { r: 94, color: '#FACC15' },
    { r: 74, color: '#FFFFFF' },
    { r: 52, color: '#BE123C' },
    { r: 30, color: '#15803D' },
  ];
  rings.forEach((ring) => {
    ctx.beginPath();
    ctx.arc(cx, cy, ring.r, 0, Math.PI * 2);
    ctx.fillStyle = ring.color;
    ctx.fill();
  });

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.ellipse(0, -82, 11, 24, 0, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? '#FFFBEB' : '#F97316';
    ctx.fill();
    ctx.restore();
  }

  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#F59E0B';
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
