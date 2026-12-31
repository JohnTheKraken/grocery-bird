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

  // Screen overlays
  private titleOverlay!: HTMLElement;
  private pauseOverlay!: HTMLElement;
  private gameOverOverlay!: HTMLElement;
  private hudRoot!: HTMLElement;
  private frostVignette!: HTMLElement;

  // HUD elements
  private healthBar!: HTMLElement;
  private hungerBar!: HTMLElement;
  private warmthBar!: HTMLElement;
  private staminaBar!: HTMLElement;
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
  private muteBtn!: HTMLButtonElement;
  private radarCanvas!: HTMLCanvasElement;
  private radarCtx!: CanvasRenderingContext2D;

  // Game over summary elements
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
          </div>

          <div id="alert-wrap" class="alert-card hidden">
            <div class="alert-head"><span>SECURITY ALERT</span><span class="alert-dot"></span></div>
            <div class="bar-track"><div id="bar-alert" class="bar-fill bar-alert"></div></div>
          </div>
        </div>

        <div class="hud-top-center">
          <div class="zone-pill">
            <div id="zone-label" class="zone-title">Warm Bakery Ovens • 24°C</div>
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
            <span>Warmth dropping fast! Dart back in when a shopper opens the sliding doors, or fly through the golden vent on the upper-left glass wall!</span>
          </div>
        </div>

        <div class="hud-top-right">
          <div class="radar-card">
            <canvas id="radar-canvas" width="164" height="148"></canvas>
            <div class="radar-legend">
              <span><i class="dot dot-guard"></i>Guard</span>
              <span><i class="dot dot-nice"></i>Nice</span>
              <span><i class="dot dot-mean"></i>Mean</span>
              <span><i class="dot dot-nest"></i>Nest</span>
            </div>
          </div>
          <button id="mute-btn" class="mini-btn" title="Toggle Audio (M)">SFX ON</button>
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
            <span><b>Mouse</b> Look</span>
            <span><b>E</b> Eat/Grab/Build</span>
            <span><b>R</b> Carry/Snack</span>
            <span><b>Q</b> Chirp/Caw</span>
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
              <div class="studio-tag">MEGA MART SURVIVAL</div>
              <h1>GROCERY BIRD</h1>
              <p>
                It’s <strong>-12°C</strong> outside in the winter blizzard. Slip inside Mega Mart, soar up into the warm rafters,
                scavenge bakery croissants, charm nice shoppers for crumbs, weave a hidden sanctuary nest, and dodge
                security guards trying to net you and shoo you back out into the cold world.
              </p>
            </div>
          </div>

          <div class="species-heading">Choose Your Bird</div>
          <div id="species-grid" class="species-grid"></div>

          <div class="title-actions">
            <button id="start-btn" class="primary-btn">FLY INTO MEGA MART</button>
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
            <div><b>Shift</b><span>Tuck wings & Dive / Swoop fast</span></div>
            <div><b>Mouse / Arrows</b><span>Look & bank camera</span></div>
            <div><b>E</b><span>Eat food / Grab nest material / Build nest</span></div>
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
    this.muteBtn = this.root.querySelector('#mute-btn')!;
    this.radarCanvas = this.root.querySelector('#radar-canvas')!;
    this.radarCtx = this.radarCanvas.getContext('2d')!;
    this.goReason = this.root.querySelector('#go-reason')!;
    this.goStats = this.root.querySelector('#go-stats')!;

    this.buildSpeciesCards(handlers);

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

      const speedPct = Math.round(((sp.maxSpeed - 10) / 6) * 100);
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
          <div><span>Speed</span><i style="width:${clampPct(speedPct)}%"></i></div>
          <div><span>Stealth</span><i style="width:${clampPct(stealthPct)}%"></i></div>
          <div><span>Carry</span><i style="width:${clampPct(carryPct)}%"></i></div>
          <div><span>Warmth</span><i style="width:${clampPct(warmPct)}%"></i></div>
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
        <div class="stat-tile"><span>Shinies Stashed</span><strong>${survival.shiniesStashed}</strong></div>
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

    // Frosty screen border when cold or outside in blizzard!
    const frostIntensity = s.isOutside
      ? Math.max(0.45, (100 - s.warmth) / 100)
      : s.warmth < 40
        ? (40 - s.warmth) / 50
        : 0;
    this.frostVignette.style.opacity = frostIntensity.toFixed(2);

    // Store Alert bar
    this.alertWrap.classList.toggle('hidden', s.alert < 3);
    this.alertBar.style.width = `${clampPct(s.alert)}%`;

    // Top-center zone & clock
    const tempStr = s.ambientTempC >= 0 ? `+${s.ambientTempC}°C` : `${s.ambientTempC}°C`;
    this.zoneLabel.textContent = `${s.zoneName} • ${tempStr}`;
    this.zoneLabel.classList.toggle('zone-cold', s.isOutside || s.ambientTempC <= 6);

    const hours = Math.floor(s.timeOfDay);
    const mins = Math.floor((s.timeOfDay - hours) * 60);
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 === 0 ? 12 : hours % 12;
    const isNight = s.timeOfDay >= 21 || s.timeOfDay < 6.5;
    this.clockLabel.textContent = `Day ${s.day} • ${h12}:${mins.toString().padStart(2, '0')} ${ampm} • ${isNight ? 'NIGHT SHIFT' : 'OPEN'}`;
    this.scoreLabel.textContent = `Score ${s.score}`;
    this.flightBadge.textContent = `${snap.flightMode.toUpperCase()} • ${snap.altitude.toFixed(1)}m`;

    // Shoo-out blizzard banner
    this.shooBanner.classList.toggle('hidden', snap.shooBannerTimer <= 0 && !s.isOutside);

    // Mute button
    this.muteBtn.textContent = snap.muted ? 'SFX OFF' : 'SFX ON';

    // Inventory slots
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

    // Context action prompts
    if (snap.contextPrompt || snap.secondaryPrompt) {
      this.promptBox.classList.remove('hidden');
      this.promptPrimary.textContent = snap.contextPrompt;
      this.promptSecondary.textContent = snap.secondaryPrompt;
    } else {
      this.promptBox.classList.add('hidden');
    }

    // Speech toast
    if (snap.activeSpeech) {
      this.speechBox.classList.remove('hidden');
      this.speechBox.className = `speech-toast tone-${snap.activeSpeech.tone}`;
      this.speechSpeaker.textContent = snap.activeSpeech.speaker;
      this.speechText.textContent = snap.activeSpeech.text;
    } else {
      this.speechBox.classList.add('hidden');
    }

    // Draw Store Radar Minimap
    this.drawRadar(snap);
  }

  private drawRadar(snap: HudSnapshot): void {
    const ctx = this.radarCtx;
    const w = this.radarCanvas.width;
    const h = this.radarCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Map world X [-40..40] -> [6..w-6], Z [-32..46] -> [6..h-6]
    const mapX = (wx: number) => ((wx + 40) / 80) * (w - 12) + 6;
    const mapZ = (wz: number) => ((wz + 32) / 78) * (h - 12) + 6;

    // Warm interior store floor vs icy exterior lot
    const doorY = mapZ(24);
    ctx.fillStyle = 'rgba(34, 48, 42, 0.9)';
    ctx.fillRect(4, 4, w - 8, doorY - 4);
    ctx.fillStyle = 'rgba(26, 52, 78, 0.85)';
    ctx.fillRect(4, doorY, w - 8, h - doorY - 4);

    // Storefront line
    ctx.strokeStyle = '#93c5fd';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, doorY);
    ctx.lineTo(w - 6, doorY);
    ctx.stroke();

    // Aisle rectangles
    ctx.fillStyle = 'rgba(255, 240, 200, 0.16)';
    for (const ax of [-12, -3, 6, 15]) {
      const rx = mapX(ax - 1.1);
      const rw = mapX(ax + 1.1) - rx;
      ctx.fillRect(rx, mapZ(-17), rw, mapZ(-6.5) - mapZ(-17));
      ctx.fillRect(rx, mapZ(-1.5), rw, mapZ(9) - mapZ(-1.5));
    }

    // Blips
    for (const b of snap.blips) {
      const bx = mapX(b.x);
      const by = mapZ(b.z);
      if (b.kind === 'door') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(bx - 3, by - 2, 6, 4);
      } else if (b.kind === 'nest') {
        ctx.fillStyle = b.alert ? '#fbbf24' : 'rgba(251, 191, 36, 0.55)';
        ctx.beginPath();
        ctx.arc(bx, by, b.alert ? 4 : 2.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'guard') {
        ctx.fillStyle = b.alert ? '#ef4444' : '#f87171';
        ctx.beginPath();
        ctx.arc(bx, by, b.alert ? 4.3 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (b.kind === 'nice') {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(bx - 1.8, by - 1.8, 3.6, 3.6);
      } else if (b.kind === 'mean') {
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(bx - 1.8, by - 1.8, 3.6, 3.6);
      } else if (b.kind === 'food') {
        ctx.fillStyle = 'rgba(253, 224, 71, 0.7)';
        ctx.fillRect(bx - 1.2, by - 1.2, 2.4, 2.4);
      } else if (b.kind === 'material') {
        ctx.fillStyle = 'rgba(110, 231, 183, 0.75)';
        ctx.fillRect(bx - 1.2, by - 1.2, 2.4, 2.4);
      } else if (b.kind === 'shiny') {
        ctx.fillStyle = '#7dd3fc';
        ctx.fillRect(bx - 1.5, by - 1.5, 3, 3);
      }
    }

    // Player Bird directional triangle
    const px = mapX(snap.birdX);
    const py = mapZ(snap.birdZ);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(-snap.birdYaw + Math.PI);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -5.5);
    ctx.lineTo(4, 4);
    ctx.lineTo(-4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function clampPct(v: number): number {
  return Math.max(0, Math.min(100, v));
}
