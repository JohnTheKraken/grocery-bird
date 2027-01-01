import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export interface StoreTextures {
  floorTile: THREE.CanvasTexture;
  backroomConcrete: THREE.CanvasTexture;
  gardenPaver: THREE.CanvasTexture;
  shelfProducts: THREE.CanvasTexture;
  shelfSnacks: THREE.CanvasTexture;
  shelfToys: THREE.CanvasTexture;
  shelfPets: THREE.CanvasTexture;
  bakeryBrick: THREE.CanvasTexture;
  deliCheck: THREE.CanvasTexture;
  freezerGlass: THREE.CanvasTexture;
  tvScreen: THREE.CanvasTexture;
  wantedPoster: THREE.CanvasTexture;
  snowGround: THREE.CanvasTexture;
  ceilingPanel: THREE.CanvasTexture;
  woodCrate: THREE.CanvasTexture;
  makeSignTexture: (title: string, subtitle: string, bg: string, accent: string) => THREE.CanvasTexture;
}

export function createStoreTextures(): StoreTextures {
  // 1. Warm Supercenter terrazzo floor tiles
  const [floorCanvas, fctx] = makeCanvas(256, 256);
  fctx.fillStyle = '#e7dfd0';
  fctx.fillRect(0, 0, 256, 256);
  const tile = 64;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      fctx.fillStyle = (x + y) % 2 === 0 ? '#ebe3d4' : '#dfd6c5';
      fctx.fillRect(x * tile + 1, y * tile + 1, tile - 2, tile - 2);
      for (let i = 0; i < 10; i++) {
        fctx.fillStyle = i % 2 === 0 ? 'rgba(180,165,140,0.28)' : 'rgba(255,255,255,0.35)';
        const sx = x * tile + ((i * 29 + x * 13) % (tile - 6)) + 3;
        const sy = y * tile + ((i * 19 + y * 17) % (tile - 6)) + 3;
        fctx.fillRect(sx, sy, 3, 2);
      }
    }
  }
  const floorTile = new THREE.CanvasTexture(floorCanvas);
  floorTile.wrapS = floorTile.wrapT = THREE.RepeatWrapping;
  floorTile.repeat.set(44, 28);
  floorTile.colorSpace = THREE.SRGBColorSpace;

  // 2. Backroom warehouse concrete floor with safety yellow striping
  const [concC, cctx2] = makeCanvas(256, 256);
  cctx2.fillStyle = '#8b9196';
  cctx2.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    cctx2.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)';
    cctx2.fillRect((i * 47) % 250, (i * 83) % 250, 12, 8);
  }
  cctx2.strokeStyle = '#6f757a';
  cctx2.lineWidth = 3;
  cctx2.strokeRect(2, 2, 252, 252);
  const backroomConcrete = new THREE.CanvasTexture(concC);
  backroomConcrete.wrapS = backroomConcrete.wrapT = THREE.RepeatWrapping;
  backroomConcrete.repeat.set(22, 5);
  backroomConcrete.colorSpace = THREE.SRGBColorSpace;

  // 3. Garden center warm stone pavers
  const [garC, gctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#697265';
  gctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const shade = 128 + ((x * 13 + y * 29) % 22);
      gctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade - 8})`;
      gctx.fillRect(x * 64 + 3, y * 64 + 3, 58, 58);
    }
  }
  const gardenPaver = new THREE.CanvasTexture(garC);
  gardenPaver.wrapS = gardenPaver.wrapT = THREE.RepeatWrapping;
  gardenPaver.repeat.set(8, 12);
  gardenPaver.colorSpace = THREE.SRGBColorSpace;

  // 4. Stocked grocery shelves (multiple vibrant department palettes!)
  const makeShelfTex = (palette: string[]): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(512, 512);
    ctx.fillStyle = '#2d3138';
    ctx.fillRect(0, 0, 512, 512);
    const rows = 5;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const baseY = r * rowH;
      ctx.fillStyle = '#3c4049';
      ctx.fillRect(0, baseY + 6, 512, rowH - 18);
      let px = 6;
      let idx = r * 7;
      while (px < 500) {
        const w = 22 + ((idx * 17) % 28);
        const h = rowH - 28 - ((idx * 11) % 22);
        ctx.fillStyle = palette[idx % palette.length];
        ctx.fillRect(px, baseY + rowH - 14 - h, w, h);
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.fillRect(px + 3, baseY + rowH - 14 - h * 0.65, w - 6, Math.max(8, h * 0.28));
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fillRect(px, baseY + rowH - 14 - h, w, 4);
        px += w + 5;
        idx++;
      }
      ctx.fillStyle = '#e8e4dc';
      ctx.fillRect(0, baseY + rowH - 14, 512, 14);
      ctx.fillStyle = '#f2c94c';
      for (let tx = 14; tx < 490; tx += 62) {
        ctx.fillRect(tx, baseY + rowH - 11, 24, 8);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const shelfProducts = makeShelfTex(['#d9483b', '#2f80ed', '#f2b705', '#27ae60', '#eb7824', '#f0ede6', '#b83256']);
  const shelfSnacks = makeShelfTex(['#e85d04', '#ffba08', '#0077b6', '#9d0208', '#2a9d8f', '#e76f51', '#f4a261']);
  const shelfToys = makeShelfTex(['#ef476f', '#ffd166', '#06d6a0', '#118ab2', '#ff7b00', '#f72585', '#4cc9f0']);
  const shelfPets = makeShelfTex(['#4d908e', '#f9c74f', '#90be6d', '#f8961e', '#577590', '#e9c46a', '#43aa8b']);

  // 5. Bakery Brick
  const [brickC, bctx] = makeCanvas(256, 256);
  bctx.fillStyle = '#c8b8a2';
  bctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++) {
    const off = (row % 2) * 32;
    for (let col = -1; col < 5; col++) {
      const shade = 145 + ((row * 17 + col * 29) % 30);
      bctx.fillStyle = `rgb(${shade + 22}, ${Math.floor(shade * 0.54)}, ${Math.floor(shade * 0.38)})`;
      bctx.fillRect(col * 64 + off + 3, row * 32 + 3, 58, 26);
    }
  }
  const bakeryBrick = new THREE.CanvasTexture(brickC);
  bakeryBrick.wrapS = bakeryBrick.wrapT = THREE.RepeatWrapping;
  bakeryBrick.repeat.set(5, 2);
  bakeryBrick.colorSpace = THREE.SRGBColorSpace;

  // 6. Deli Check
  const [deliC, dctx] = makeCanvas(128, 128);
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      dctx.fillStyle = (x + y) % 2 === 0 ? '#b7372f' : '#f7efe3';
      dctx.fillRect(x * 32, y * 32, 32, 32);
    }
  }
  const deliCheck = new THREE.CanvasTexture(deliC);
  deliCheck.wrapS = deliCheck.wrapT = THREE.RepeatWrapping;
  deliCheck.repeat.set(8, 1);
  deliCheck.colorSpace = THREE.SRGBColorSpace;

  // 7. Frosted glass freezer doors
  const [frzC, frctx] = makeCanvas(256, 256);
  const grad = frctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#c8f1ff');
  grad.addColorStop(0.5, '#9edcf5');
  grad.addColorStop(1, '#79c2e3');
  frctx.fillStyle = grad;
  frctx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 4; r++) {
    frctx.fillStyle = 'rgba(255,255,255,0.45)';
    frctx.fillRect(14, 20 + r * 58, 228, 8);
    for (let k = 0; k < 4; k++) {
      frctx.fillStyle = k % 2 === 0 ? 'rgba(40,95,145,0.42)' : 'rgba(235,90,70,0.36)';
      frctx.fillRect(22 + k * 54, 34 + r * 58, 42, 38);
    }
  }
  frctx.strokeStyle = '#d8e3ea';
  frctx.lineWidth = 10;
  frctx.strokeRect(5, 5, 246, 246);
  frctx.fillStyle = '#5c7280';
  frctx.fillRect(226, 94, 10, 68);
  const freezerGlass = new THREE.CanvasTexture(frzC);
  freezerGlass.wrapS = freezerGlass.wrapT = THREE.RepeatWrapping;
  freezerGlass.repeat.set(5, 1);
  freezerGlass.colorSpace = THREE.SRGBColorSpace;

  // 8. Electronics glowing demo TV screen
  const [tvC, tctx] = makeCanvas(256, 160);
  const tvGrad = tctx.createLinearGradient(0, 0, 256, 160);
  tvGrad.addColorStop(0, '#0c4a6e');
  tvGrad.addColorStop(0.5, '#0284c7');
  tvGrad.addColorStop(1, '#f59e0b');
  tctx.fillStyle = tvGrad;
  tctx.fillRect(0, 0, 256, 160);
  tctx.fillStyle = 'rgba(255,255,255,0.22)';
  tctx.fillRect(16, 16, 224, 128);
  tctx.fillStyle = '#fff';
  tctx.font = 'bold 34px system-ui, sans-serif';
  tctx.textAlign = 'center';
  tctx.fillText('4K SUPER TV', 128, 72);
  tctx.fillStyle = '#fde047';
  tctx.font = 'bold 20px system-ui, sans-serif';
  tctx.fillText('MEGA WINTER SALE!', 128, 110);
  const tvScreen = new THREE.CanvasTexture(tvC);
  tvScreen.colorSpace = THREE.SRGBColorSpace;

  // 9. Hilarious "WANTED: MENACE BIRD" poster
  const [wpC, wpctx] = makeCanvas(256, 320);
  wpctx.fillStyle = '#f8f0dc';
  wpctx.fillRect(0, 0, 256, 320);
  wpctx.strokeStyle = '#991b1b';
  wpctx.lineWidth = 10;
  wpctx.strokeRect(10, 10, 236, 300);
  wpctx.fillStyle = '#b91c1c';
  wpctx.fillRect(16, 16, 224, 54);
  wpctx.fillStyle = '#fffbeb';
  wpctx.font = 'bold 34px system-ui, sans-serif';
  wpctx.textAlign = 'center';
  wpctx.fillText('WANTED!', 128, 54);
  // Stylized cheeky bird silhouette
  wpctx.fillStyle = '#5c3a21';
  wpctx.beginPath();
  wpctx.arc(128, 152, 48, 0, Math.PI * 2);
  wpctx.fill();
  wpctx.fillStyle = '#f59e0b';
  wpctx.beginPath();
  wpctx.moveTo(168, 142);
  wpctx.lineTo(202, 154);
  wpctx.lineTo(168, 164);
  wpctx.closePath();
  wpctx.fill();
  wpctx.fillStyle = '#fff';
  wpctx.beginPath();
  wpctx.arc(146, 138, 9, 0, Math.PI * 2);
  wpctx.fill();
  wpctx.fillStyle = '#111';
  wpctx.beginPath();
  wpctx.arc(148, 138, 5, 0, Math.PI * 2);
  wpctx.fill();
  wpctx.fillStyle = '#7f1d1d';
  wpctx.font = 'bold 22px system-ui, sans-serif';
  wpctx.fillText('CROISSANT BANDIT', 128, 240);
  wpctx.fillStyle = '#1f2937';
  wpctx.font = 'bold 18px system-ui, sans-serif';
  wpctx.fillText('DO NOT FEED!', 128, 272);
  wpctx.font = '14px system-ui, sans-serif';
  wpctx.fillText('CALL SECURITY IMMEDIATELY', 128, 296);
  const wantedPoster = new THREE.CanvasTexture(wpC);
  wantedPoster.colorSpace = THREE.SRGBColorSpace;

  // 10. Winter snow ground
  const [snowC, sctx] = makeCanvas(256, 256);
  sctx.fillStyle = '#dbe8f5';
  sctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const r = 4 + (i % 14);
    sctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.5)' : 'rgba(175,205,232,0.3)';
    sctx.beginPath();
    sctx.arc(x, y, r, 0, Math.PI * 2);
    sctx.fill();
  }
  const snowGround = new THREE.CanvasTexture(snowC);
  snowGround.wrapS = snowGround.wrapT = THREE.RepeatWrapping;
  snowGround.repeat.set(22, 10);
  snowGround.colorSpace = THREE.SRGBColorSpace;

  // 11. Ceiling panel
  const [ceilC, cctx] = makeCanvas(256, 256);
  cctx.fillStyle = '#383d45';
  cctx.fillRect(0, 0, 256, 256);
  cctx.strokeStyle = '#2b2f36';
  cctx.lineWidth = 4;
  for (let x = 0; x <= 256; x += 32) {
    cctx.beginPath();
    cctx.moveTo(x, 0);
    cctx.lineTo(x, 256);
    cctx.stroke();
  }
  const ceilingPanel = new THREE.CanvasTexture(ceilC);
  ceilingPanel.wrapS = ceilingPanel.wrapT = THREE.RepeatWrapping;
  ceilingPanel.repeat.set(28, 20);
  ceilingPanel.colorSpace = THREE.SRGBColorSpace;

  // 12. Produce wood crate
  const [woodC, wctx] = makeCanvas(128, 128);
  wctx.fillStyle = '#9c6e44';
  wctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 26) {
    wctx.fillStyle = y % 52 === 0 ? '#a8784b' : '#8e6239';
    wctx.fillRect(0, y, 128, 22);
    wctx.fillStyle = '#5a3b20';
    wctx.fillRect(0, y + 22, 128, 4);
  }
  const woodCrate = new THREE.CanvasTexture(woodC);
  woodCrate.colorSpace = THREE.SRGBColorSpace;

  const makeSignTexture = (
    title: string,
    subtitle: string,
    bg: string,
    accent: string
  ): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(512, 160);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = accent;
    ctx.fillRect(8, 8, 496, 22);
    ctx.fillStyle = '#fffdf7';
    ctx.font = 'bold 52px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 76);
    if (subtitle) {
      ctx.fillStyle = accent;
      ctx.font = '600 24px system-ui, -apple-system, sans-serif';
      ctx.fillText(subtitle, 256, 126);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    floorTile,
    backroomConcrete,
    gardenPaver,
    shelfProducts,
    shelfSnacks,
    shelfToys,
    shelfPets,
    bakeryBrick,
    deliCheck,
    freezerGlass,
    tvScreen,
    wantedPoster,
    snowGround,
    ceilingPanel,
    woodCrate,
    makeSignTexture,
  };
}
