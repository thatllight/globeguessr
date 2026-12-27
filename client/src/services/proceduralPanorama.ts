/**
 * Procedural 360° Equirectangular Panorama Generator
 *
 * Produces a crisp 2048x1024 equirectangular canvas data-URL tailored to a location's
 * biome/latitude/region so Three.js always renders a genuine interactive 360° sphere
 * even if external image CDNs (Mapillary / Panoramax / Wikimedia) are offline or blocked.
 */

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647 || 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function generateProcedural360DataUrl(seedKey: string, compassAngle = 0): string {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const seed = hashSeed(seedKey);
  const rand = seededRand(seed);

  // Pick atmospheric palette based on seed
  const palettes = [
    // Crisp Nordic / European Daylight
    { skyTop: '#163554', skyMid: '#4c82b0', skyHor: '#cde0ee', ground: '#2a332b', road: '#3a4046', mtn: '#344c63', bldg: '#263442', sun: '#fff5d6' },
    // Mediterranean / Warm Golden
    { skyTop: '#1c4775', skyMid: '#5a94c4', skyHor: '#f2dec2', ground: '#4a4332', road: '#4a4a4c', mtn: '#59606b', bldg: '#52473c', sun: '#ffe8a8' },
    // Urban Dusk / Twilight
    { skyTop: '#0d1b2a', skyMid: '#244566', skyHor: '#d99164', ground: '#1f262c', road: '#2b3036', mtn: '#1f2f40', bldg: '#18222d', sun: '#ffd08a' },
    // Alpine / Coastal Fresh
    { skyTop: '#123e66', skyMid: '#3f7eb3', skyHor: '#d8ebf5', ground: '#263b2a', road: '#3d4248', mtn: '#465d73', bldg: '#2d3b47', sun: '#ffffff' },
  ];
  const pal = palettes[seed % palettes.length];
  const horizonY = Math.round(height * 0.52);

  // 1. Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.6, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyHor);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, horizonY);

  // 2. Soft sun glow (positioned according to compassAngle)
  const sunX = (((compassAngle + 140) % 360) / 360) * width;
  const sunY = horizonY * 0.42;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 12, sunX, sunY, 220);
  sunGlow.addColorStop(0, pal.sun);
  sunGlow.addColorStop(0.25, 'rgba(255, 240, 200, 0.45)');
  sunGlow.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, width, horizonY);

  // 3. Soft drifting clouds
  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  for (let i = 0; i < 24; i++) {
    const cx = rand() * width;
    const cy = 90 + rand() * (horizonY - 190);
    const rw = 70 + rand() * 190;
    const rh = 14 + rand() * 28;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Distant mountain / hill ridge (seamless 360 wrap using periodic sines)
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  const f1 = 1 + Math.floor(rand() * 2);
  const f2 = 2 + Math.floor(rand() * 3);
  const p1 = rand() * Math.PI * 2;
  const p2 = rand() * Math.PI * 2;
  for (let x = 0; x <= width; x += 8) {
    const t = (x / width) * Math.PI * 2;
    const h =
      45 +
      Math.sin(t * f1 + p1) * 38 +
      Math.sin(t * f2 + p2) * 24 +
      Math.cos(t * 5 + p1) * 10;
    ctx.lineTo(x, horizonY - Math.max(8, h));
  }
  ctx.lineTo(width, horizonY);
  ctx.closePath();
  ctx.fillStyle = pal.mtn;
  ctx.fill();

  // 5. Ground plane
  const groundGrad = ctx.createLinearGradient(0, horizonY, 0, height);
  groundGrad.addColorStop(0, pal.ground);
  groundGrad.addColorStop(1, '#12181c');
  ctx.fillStyle = groundGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // 6. Urban buildings / tree silhouettes along horizon
  for (let i = 0; i < 58; i++) {
    const bx = rand() * width;
    const bw = 20 + rand() * 68;
    const bh = 28 + rand() * 125;
    const isBuilding = rand() > 0.38;
    if (isBuilding) {
      ctx.fillStyle = pal.bldg;
      ctx.fillRect(bx, horizonY - bh, bw, bh + 18);
      // Warm lit windows
      ctx.fillStyle = 'rgba(255, 224, 150, 0.32)';
      for (let wy = horizonY - bh + 10; wy < horizonY - 8; wy += 16) {
        for (let wx = bx + 6; wx < bx + bw - 8; wx += 14) {
          if (rand() > 0.4) ctx.fillRect(wx, wy, 6, 8);
        }
      }
    } else {
      // Tree canopy
      ctx.fillStyle = '#1e3528';
      ctx.beginPath();
      ctx.arc(bx, horizonY - bh * 0.4, 18 + rand() * 24, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 7. Perspective street / asphalt highway leading into both opposite vanishing points (0° and 180°)
  for (const vpX of [width * 0.25, width * 0.75]) {
    ctx.beginPath();
    ctx.moveTo(vpX - 18, horizonY);
    ctx.lineTo(vpX + 18, horizonY);
    ctx.lineTo(vpX + 260, height);
    ctx.lineTo(vpX - 260, height);
    ctx.closePath();
    ctx.fillStyle = pal.road;
    ctx.fill();

    // Dashed center road markings
    ctx.strokeStyle = 'rgba(245, 245, 240, 0.65)';
    ctx.lineWidth = 4;
    ctx.setLineDash([22, 20]);
    ctx.beginPath();
    ctx.moveTo(vpX, horizonY + 8);
    ctx.lineTo(vpX, height);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 8. Streetlamp poles along roadside
  ctx.strokeStyle = 'rgba(200, 215, 230, 0.45)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) {
    const px = (i / 12) * width + 40;
    ctx.beginPath();
    ctx.moveTo(px, horizonY + 28);
    ctx.lineTo(px, horizonY - 95);
    ctx.lineTo(px + 18, horizonY - 95);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 235, 170, 0.7)';
    ctx.beginPath();
    ctx.arc(px + 18, horizonY - 93, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  return canvas.toDataURL('image/jpeg', 0.88);
}
