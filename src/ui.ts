import { BIRD_SPECIES, BirdSpeciesId, HudSnapshot, ITEM_SPECS, NEST_TIERS, SurvivalState } from './types';
import { GamePhase } from './game';

export interface UiHandlers {
  onSelectSpecies: (id: BirdSpeciesId) => void;
  onStart: (id: BirdSpeciesId) => void;
  onResume: () => void;
  onReturnToTitle: () => void;
  onToggleMute: () => void;
}

export class GroceryBirdUI {
  private root: HTMLElement;
  private selectedSpecies: BirdSpeciesId = 'sparrow';
  private bucketExpanded = true;

  private titleOverlay!: HTMLElement;
  private pauseOverlay!: HTMLElement;
  private gameOverOverlay!: HTMLElement;
  private hudRoot!: HTMLElement;
  private frostVignette!: HTMLElement;

  private healthBar!: HTMLElement;
  private hungerBar!: HTMLElement;
  private warmthBar!: HTMLElement;
  private staminaBar!: HTMLElement;
  private dropPips!: HTMLElement;
  private wantedBadge!: HTMLElement;
  private alertWrap!: HTMLElement;
  private alertBar!: HTMLElement;
  private zoneLabel!: HTMLElement;
  private clockLabel!: HTMLElement;
  private scoreLabel!: HTMLElement;
  private flightBadge!: HTMLElement;
  private invSlots!: HTMLElement;
  private invHeader!: HTMLElement;
  private promptBox!: HTMLElement;
  private promptPrimary!: HTMLElement;
  private promptSecondary!: HTMLElement;
  private speechBox!: HTMLElement;
  private speechSpeaker!: HTMLElement;
  private speechText!: HTMLElement;
  private shooBanner!: HTMLElement;
  private bucketHeader!: HTMLElement;
  private bucketListEl!: HTMLElement;
  private bucketToggleBtn!: HTMLButtonElement;
  private muteBtn!: HTMLButtonElement;
  private radarCanvas!: HTMLCanvasElement;
  private radarCtx!: CanvasRenderingContext2D;

  private goReason!: HTMLElement;
  private goStats!: HTMLElement;

  constructor(root: HTMLElement, handlers: UiHandlers) {
    this.root = root;
    this.renderShell(handlers);
  }

  private renderShell(handlers: UiHandlers): void {
    this.root.innerHTML = `
      <div id="frost-vignette" class="frost-vignette"></div>

      <!-- IN-GAME HUD -->
      <div id="hud-root" class="hud hidden">
        <div class="hud-top-left">
          <div class="vitals-card">
            <div class="vital-row">
              <span class="vital-label">FEATHERS</span>
              <div class="bar-track"><div id="bar-health" class="bar-fill bar-health"></div></div>
            </div>
            <div class="vital-row">
              <span class="vital-label">HUNGER</span>
              <div class="bar-track"><div id="bar-hunger" class="bar-fill bar-hunger"></div></div>
            </div>
            <div class="vital-row">
              <span class="vital-label">WARMTH</span>
              <div class="bar-track"><div id="bar-warmth" class="bar-fill bar-warmth"></div></div>
            </div>
            <div class="vital-row">
              <span class="vital-label">STAMINA</span>
              <div class="bar-track"><div id="bar-stamina" class="bar-fill bar-stamina"></div></div>
            </div>
            <div class="drop-row">
              <span class="vital-label">DROP [G]</span>
              <div id="drop-pips" class="drop-pips"></div>
              <span id="wanted-badge" class="wanted-badge hidden">WANTED ★1</span>
            </div>
          </div>

          <div id="alert-wrap" class="alert-card hidden">
            <div class="alert-head"><span>SECURITY ALERT</span><span class="alert-dot"></span></div>
            <div class="bar-track"><div id="bar-alert" class="bar-fill bar-alert"></div></div>
          </div>
        </div>

        <div class="hud-top-center">
          <div class="zone-pill">
            <div id="zone-label" class="zone-title">Warm Bakery & Hearth • +27°C</div>
            <div class="zone-sub">
              <span id="clock-label">Day 1 • 09:00 AM • OPEN</span>
              <span class="sep">•</span>
              <span id="score-label">Score 0</span>
              <span class="sep">•</span>
              <span id="flight-badge">PERCHED</span>
            </div>
          </div>
          <div id="shoo-banner" class="shoo-banner hidden">
            <strong>SHOOED OUT INTO THE WINTER BLIZZARD!</strong>
            <span>Warmth dropping fast! Dart back in via Main or Garden Sliding Doors, or fly through the golden Louver Vent on the upper-left glass wall!</span>
          </div>
        </div>

        <div class="hud-top-right">
          <div class="radar-card">
            <canvas id="radar-canvas" width="188" height="148"></canvas>
            <div class="radar-legend">
              <span><i class="dot dot-guard"></i>Guard</span>
              <span><i class="dot dot-nice"></i>Nice</span>
              <span><i class="dot dot-nest"></i>Nest</span>
              <span><i class="dot dot-zam"></i>Zamboni</span>
            </div>
          </div>
          <div class="right-controls">
            <button id="bucket-toggle-btn" class="mini-btn" title="Toggle Bucket List">LIST</button>
            <button id="mute-btn" class="mini-btn" title="Toggle Audio (M)">SFX ON</button>
          </div>
          <div id="bucket-card" class="bucket-card">
            <div id="bucket-header" class="bucket-header">BIRD BUCKET LIST (0/8)</div>
            <ul id="bucket-list" class="bucket-list"></ul>
          </div>
        </div>

        <div class="hud-bottom-center">
          <div id="speech-box" class="speech-toast hidden">
            <div id="speech-speaker" class="speech-speaker"></div>
            <div id="speech-text" class="speech-text"></div>
          </div>
          <div id="prompt-box" class="prompt-box hidden">
            <div id="prompt-primary" class="prompt-primary"></div>
            <div id="prompt-secondary" class="prompt-secondary"></div>
          </div>
        </div>

        <div class="hud-bottom-left">
          <div class="beak-card">
            <div id="inv-header" class="beak-header">BEAK POUCH (0 / 3)</div>
            <div id="inv-slots" class="beak-slots"></div>
          </div>
          <div class="controls-strip">
            <span><b>WASD</b> Fly/Hop</span>
            <span><b>Space</b> Flap</span>
            <span><b>Shift</b> Dive</span>
            <span><b>E</b> Eat/Grab/Build</span>
            <span><b>G</b> Aerial Drop</span>
            <span><b>Q</b> Chirp/Caw</span>
            <span><b>R</b> Carry/Snack</span>
            <span><b>ESC</b> Pause</span>
          </div>
        </div>
      </div>

      <!-- TITLE & SPECIES SELECT OVERLAY -->
      <div id="title-overlay" class="overlay title-overlay">
        <div class="title-panel">
          <div class="title-hero">
            <img src="./grocery-bird.jpg" alt="Grocery Bird key art" class="title-art" />
            <div class="title-copy">
              <div class="studio-tag">SUPERCENTER EDITION • v0.2.0</div>
              <h1>GROCERY BIRD</h1>
              <p>
                It’s <strong>-12°C</strong> outside in the winter blizzard. Slip inside the colossal <strong>Mega Supercenter</strong>—ride
                warm Bakery updrafts up to the rafters, raid the Pet Aisle &amp; Garden Center, hitch a ride on the Floor Zamboni,
                blast the 4K TV wall, dive-bomb guards with <strong>[G] Aerial Drops</strong>, and build your hidden rafter sanctuary!
              </p>
            </div>
          </div>

          <div class="species-heading">Choose Your Bird</div>
          <div id="species-grid" class="species-grid"></div>

          <div class="title-actions">
            <button id="start-btn" class="primary-btn">FLY INTO MEGA SUPERCENTER</button>
          </div>
        </div>
      </div>

      <!-- PAUSE OVERLAY -->
      <div id="pause-overlay" class="overlay hidden">
        <div class="modal-card">
          <h2>PERCHED & PAUSED</h2>
          <div class="controls-grid">
            <div><b>W A S D</b><span>Hop on shelves / Steer flight</span></div>
            <div><b>Space</b><span>Take off / Flap wings upward</span></div>
            <div><b>Shift</b><span>Tuck wings & Dive / Smash displays</span></div>
            <div><b>Mouse / Arrows</b><span>Look & bank third-person camera</span></div>
            <div><b>E</b><span>Eat / Grab / Build Nest / Blast TV Wall / Tip Displays</span></div>
            <div><b>G</b><span>Aerial Drop Splat (stuns guards & mean shoppers!)</span></div>
            <div><b>R</b><span>Carry food in beak / Eat carried food</span></div>
            <div><b>Q / Right-Click</b><span>Chirp (charm nice shoppers) or Caw (lure guards)</span></div>
            <div><b>T / F (at Nest)</b><span>Sleep until morning / Eat from nest stash</span></div>
          </div>
          <div class="modal-actions">
            <button id="resume-btn" class="primary-btn">RESUME FLIGHT</button>
            <button id="title-btn" class="secondary-btn">CHANGE BIRD</button>
          </div>
        </div>
      </div>

      <!-- GAME OVER OVERLAY -->
      <div id="gameover-overlay" class="overlay hidden">
        <div class="modal-card">
          <h2>WINTER CLAIMED THE ROOST</h2>
          <p id="go-reason" class="go-reason"></p>
          <div id="go-stats" class="go-stats"></div>
          <div class="modal-actions">
            <button id="retry-btn" class="primary-btn">FLY BACK INSIDE</button>
            <button id="go-title-btn" class="secondary-btn">CHOOSE ANOTHER BIRD</button>
          </div>
        </div>
      </div>
    `;

    this.frostVignette = this.root.querySelector('#frost-vignette')!;
    this.hudRoot = this.root.querySelector('#hud-root')!;
    this.titleOverlay = this.root.querySelector('#title-overlay')!;
    this.pauseOverlay = this.root.querySelector('#pause-overlay')!;
    this.gameOverOverlay = this.root.querySelector('#gameover-overlay')!;

    this.healthBar = this.root.querySelector('#bar-health')!;
    this.hungerBar = this.root.querySelector('#bar-hunger')!;
    this.warmthBar = this.root.querySelector('#bar-warmth')!;
    this.staminaBar = this.root.querySelector('#bar-stamina')!;
    this.dropPips = this.root.querySelector('#drop-pips')!;
    this.wantedBadge = this.root.querySelector('#wanted-badge')!;
    this.alertWrap = this.root.querySelector('#alert-wrap')!;
    this.alertBar = this.root.querySelector('#bar-alert')!;
    this.zoneLabel = this.root.querySelector('#zone-label')!;
    this.clockLabel = this.root.querySelector('#clock-label')!;
    this.scoreLabel = this.root.querySelector('#score-label')!;
    this.flightBadge = this.root.querySelector('#flight-badge')!;
    this.invHeader = this.root.querySelector('#inv-header')!;
    this.invSlots = this.root.querySelector('#inv-slots')!;
    this.promptBox = this.root.querySelector('#prompt-box')!;
    this.promptPrimary = this.root.querySelector('#prompt-primary')!;
    this.promptSecondary = this.root.querySelector('#prompt-secondary')!;
    this.speechBox = this.root.querySelector('#speech-box')!;
    this.speechSpeaker = this.root.querySelector('#speech-speaker')!;
    this.speechText = this.root.querySelector('#speech-text')!;
    this.shooBanner = this.root.querySelector('#shoo-banner')!;
    this.bucketHeader = this.root.querySelector('#bucket-header')!;
    this.bucketListEl = this.root.querySelector('#bucket-list')!;
    this.bucketToggleBtn = this.root.querySelector('#bucket-toggle-btn')!;
    this.muteBtn = this.root.querySelector('#mute-btn')!;
    this.radarCanvas = this.root.querySelector('#radar-canvas')!;
    this.radarCtx = this.radarCanvas.getContext('2d')!;
    this.goReason = this.root.querySelector('#go-reason')!;
    this.goStats = this.root.querySelector('#go-stats')!;

    this.buildSpeciesCards(handlers);

    const bucketCard = this.root.querySelector('#bucket-card')!;
    this.bucketToggleBtn.addEventListener('click', () => {
      this.bucketExpanded = !this.bucketExpanded;
      bucketCard.classList.toggle('hidden', !this.bucketExpanded);
    });

    this.root.querySelector('#start-btn')!.addEventListener('click', () => handlers.onStart(this.selectedSpecies));
    this.root.querySelector('#resume-btn')!.addEventListener('click', () => handlers.onResume());
    this.root.querySelector('#title-btn')!.addEventListener('click', () => handlers.onReturnToTitle());
    this.root.querySelector('#retry-btn')!.addEventListener('click', () => handlers.onStart(this.selectedSpecies));
    this.root.querySelector('#go-title-btn')!.addEventListener('click', () => handlers.onReturnToTitle());
    this.muteBtn.addEventListener('click', () => handlers.onToggleMute());
  }

  private buildSpeciesCards(handlers: UiHandlers): void {
    const grid = this.root.querySelector('#species-grid')!;
    const ids: BirdSpeciesId[] = ['sparrow', 'pigeon', 'crow', 'seagull'];
    grid.innerHTML = '';

    for (const id of ids) {
      const sp = BIRD_SPECIES[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `species-card ${id === this.selectedSpecies ? 'selected' : ''}`;
      card.dataset.species = id;

      const speedPct = Math.round(((sp.maxSpeed - 11) / 6) * 100);
      const stealthPct = Math.round((sp.stealthRating / 1.45) * 100);
      const carryPct = Math.round((sp.carryCapacity / 6) * 100);
      const warmPct = Math.round(((1.3 - sp.warmthInsulation) / 0.7) * 100);

      card.innerHTML = `
        <div class="sp-head">
          <span class="sp-swatch" style="background:#${sp.colors.body.toString(16).padStart(6, '0')}; border-color:#${sp.colors.accent.toString(16).padStart(6, '0')}"></span>
          <div>
            <div class="sp-name">${sp.name}</div>
            <div class="sp-title">${sp.title}</div>
          </div>
        </div>
        <p class="sp-tag">${sp.tagline}</p>
        <div class="sp-bars">
          <div><span>Speed</span><div class="sp-track"><i style="width:${clampPct(speedPct)}%"></i></div></div>
          <div><span>Stealth</span><div class="sp-track"><i style="width:${clampPct(stealthPct)}%"></i></div></div>
          <div><span>Carry</span><div class="sp-track"><i style="width:${clampPct(carryPct)}%"></i></div></div>
          <div><span>Warmth</span><div class="sp-track"><i style="width:${clampPct(warmPct)}%"></i></div></div>
        </div>
      `;

      card.addEventListener('click', () => {
        this.selectedSpecies = id;
        grid.querySelectorAll('.species-card').forEach((el) => el.classList.remove('selected'));
        card.classList.add('selected');
        handlers.onSelectSpecies(id);
      });

      grid.appendChild(card);
    }
  }

  public setPhase(phase: GamePhase, survival: SurvivalState): void {
    this.titleOverlay.classList.toggle('hidden', phase !== 'title');
    this.pauseOverlay.classList.toggle('hidden', phase !== 'paused');
    this.gameOverOverlay.classList.toggle('hidden', phase !== 'gameover');
    this.hudRoot.classList.toggle('hidden', phase === 'title');

    if (phase === 'gameover') {
      this.goReason.textContent = survival.gameOverReason;
      this.goStats.innerHTML = `
        <div class="stat-tile"><span>Days Survived</span><strong>${survival.day}</strong></div>
        <div class="stat-tile"><span>Total Score</span><strong>${survival.score}</strong></div>
        <div class="stat-tile"><span>Food Eaten</span><strong>${survival.foodEaten}</strong></div>
        <div class="stat-tile"><span>Best Nest</span><strong>${NEST_TIERS[survival.highestNestTier].name}</strong></div>
        <div class="stat-tile"><span>Splats / Crashes</span><strong>${survival.splatsLanded} / ${survival.displaysKnocked}</strong></div>
        <div class="stat-tile"><span>Times Shooed Out</span><strong>${survival.timesShooed}</strong></div>
      `;
    }
  }

  public updateHud(snap: HudSnapshot): void {
    const s = snap.survival;
    this.healthBar.style.width = `${clampPct(s.health)}%`;
    this.hungerBar.style.width = `${clampPct((s.hunger / s.maxHunger) * 100)}%`;
    this.warmthBar.style.width = `${clampPct(s.warmth)}%`;
    this.staminaBar.style.width = `${clampPct((s.stamina / s.maxStamina) * 100)}%`;

    // Aerial Drop Charge Pips
    let pipsHtml = '';
    for (let i = 0; i < s.maxDropCharges; i++) {
      pipsHtml += `<span class="drop-pip ${i < s.dropCharges ? 'ready' : ''}"></span>`;
    }
    this.dropPips.innerHTML = pipsHtml;

    // Wanted Level Badge
    this.wantedBadge.classList.toggle('hidden', s.wantedLevel <= 0);
    if (s.wantedLevel > 0) {
      this.wantedBadge.textContent = `WANTED ${'★'.repeat(s.wantedLevel)}`;
    }

    const frostIntensity = s.isOutside
      ? Math.max(0.45, (100 - s.warmth) / 100)
      : s.warmth < 40
        ? (40 - s.warmth) / 50
        : 0;
    this.frostVignette.style.opacity = frostIntensity.toFixed(2);

    this.alertWrap.classList.toggle('hidden', s.alert < 3);
    this.alertBar.style.width = `${clampPct(s.alert)}%`;

    const tempStr = s.ambientTempC >= 0 ? `+${s.ambientTempC}°C` : `${s.ambientTempC}°C`;
    this.zoneLabel.textContent = `${s.zoneName} • ${tempStr}`;
    this.zoneLabel.classList.toggle('zone-cold', s.isOutside || s.ambientTempC <= 4);

    const hours = Math.floor(s.timeOfDay);
    const mins = Math.floor((s.timeOfDay - hours) * 60);
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    const isNight = s.timeOfDay >= 21 || s.timeOfDay < 6.5;
    this.clockLabel.textContent = `Day ${s.day} • ${h12}:${mins.toString().padStart(2, '0')} ${ampm} • ${isNight ? 'NIGHT SHIFT' : 'OPEN'}`;
    this.scoreLabel.textContent = `Score ${s.score}`;
    const modeTag = s.ridingZamboni ? 'ZAMBONI' : s.inThermal ? 'THERMAL' : snap.flightMode.toUpperCase();
    this.flightBadge.textContent = `${modeTag} • ${snap.altitude.toFixed(1)}m`;

    this.shooBanner.classList.toggle('hidden', snap.shooBannerTimer <= 0 && !s.isOutside);
    this.muteBtn.textContent = snap.muted ? 'SFX OFF' : 'SFX ON';

    // Bird Bucket List tracker
    const doneCount = snap.bucketList.filter((t) => t.done).length;
    this.bucketHeader.textContent = `BIRD BUCKET LIST (${doneCount}/${snap.bucketList.length})`;
    this.bucketListEl.innerHTML = snap.bucketList
      .map((t) => `<li class="${t.done ? 'done' : ''}"><span>${t.done ? '✓' : '○'}</span>${t.label}</li>`)
      .join('');

    // Beak Pouch
    this.invHeader.textContent = `BEAK POUCH (${snap.inventory.length} / ${snap.carryCap})`;
    let slotsHtml = '';
    for (let i = 0; i < snap.carryCap; i++) {
      const item = snap.inventory[i];
      if (item) {
        const spec = ITEM_SPECS[item.kind];
        slotsHtml += `<span class="inv-pill inv-${spec.category}">${spec.name}</span>`;
      } else {
        slotsHtml += `<span class="inv-pill inv-empty">Empty</span>`;
      }
    }
    this.invSlots.innerHTML = slotsHtml;

    if (snap.contextPrompt || snap.secondaryPrompt) {
      this.promptBox.classList.remove('hidden');
      this.promptPrimary.textContent = snap.contextPrompt;
      this.promptSecondary.textContent = snap.secondaryPrompt;
    } else {
      this.promptBox.classList.add('hidden');
    }

    if (snap.activeSpeech) {
      this.speechBox.classList.remove('hidden');
      this.speechBox.className = `speech-toast tone-${snap.activeSpeech.tone}`;
      this.speechSpeaker.textContent = snap.activeSpeech.speaker;
      this.speechText.textContent = snap.activeSpeech.text;
    } else {
      this.speechBox.classList.add('hidden');
    }

    this.drawRadar(snap);
  }

  private drawRadar(snap: HudSnapshot): void {
    const ctx = this.radarCtx;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Map Supercenter X [-88..88] -> [6..w-6], Z [-66..78] -> [6..h-6]
    const mapX = (wx: number) => ((wx + 88) / 176) * (w - 12) + 6;
    const mapZ = (wz: number) => ((wz + 66) / 144) * (h - 12) + 6;

    const backY = mapZ(-42);
    const doorY = mapZ(44);
    const gardenX = mapX(56);

    // Backroom Warehouse (North)
    ctx.fillStyle = 'rgba(54, 58, 66, 0.9)';
    ctx.fillRect(4, 4, w - 8, backY - 4);
    // Main Supercenter Floor
    ctx.fillStyle = 'rgba(30, 44, 38, 0.9)';
    ctx.fillRect(4, backY, gardenX - 4, doorY - backY);
    // Garden Center Annex (East)
    ctx.fillStyle = 'rgba(26, 62, 42, 0.9)';
    ctx.fillRect(gardenX, backY, w - 4 - gardenX, doorY - backY);
    // Freezing Parking Lot (South)
    ctx.fillStyle = 'rgba(24, 50, 76, 0.85)';
    ctx.fillRect(4, doorY, w - 8, h - doorY - 4);

    // Backroom divider & Storefront glass line
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(6, backY);
    ctx.lineTo(w - 6, backY);
    ctx.stroke();

    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, doorY);
    ctx.lineTo(w - 6, doorY);
    ctx.stroke();

    // 6 Center Grocery Aisles
    ctx.fillStyle = 'rgba(255, 240, 200, 0.16)';
    for (const ax of [-32, -20, -8, 4, 16, 28]) {
      const rx = mapX(ax - 1.3);
      const rw = Math.max(2, mapX(ax + 1.3) - rx);
      ctx.fillRect(rx, mapZ(-28), rw, mapZ(-10) - mapZ(-28));
      ctx.fillRect(rx, mapZ(2), rw, mapZ(20) - mapZ(2));
    }

    // Blips
    for (const b of snap.blips) {
      const bx = mapX(b.x);
      const by = mapZ(b.z);
      if (b.kind === 'door') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx - 3, by - 1.5, 6, 3);
      } else if (b.kind === 'thermal') {
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (b.kind === 'tv') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(bx - 2.5, by - 2.5, 5, 5);
      } else if (b.kind === 'zamboni') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
      } else if (b.kind === 'nest') {
        ctx.fillStyle = b.alert ? '#fbbf24' : 'rgba(251, 191, 36, 0.55)';
        ctx.beginPath();
        ctx.arc(bx, by, b.alert ? 3.5 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'guard') {
        ctx.fillStyle = b.alert ? '#ef4444' : '#f87171';
        ctx.beginPath();
        ctx.arc(bx, by, b.alert ? 3.8 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'nice') {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(bx - 1.3, by - 1.3, 2.6, 2.6);
      } else if (b.kind === 'mean') {
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(bx - 1.3, by - 1.3, 2.6, 2.6);
      } else if (b.kind === 'food') {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.65)';
        ctx.fillRect(bx - 1, by - 1, 2, 2);
      } else if (b.kind === 'material') {
        ctx.fillStyle = 'rgba(110, 231, 183, 0.7)';
        ctx.fillRect(bx - 1, by - 1, 2, 2);
      } else if (b.kind === 'shiny') {
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(bx - 1.3, by - 1.3, 2.6, 2.6);
      }
    }

    // Player Bird triangle
    const px = mapX(snap.birdX);
    const py = mapZ(snap.birdZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-snap.birdYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(3.6, 3.6);
    ctx.lineTo(-3.6, 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function clampPct(v: number): number {
  return Math.max(0, Math.min(100, v));
}
