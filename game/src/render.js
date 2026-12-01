// Emberfall: all drawing — the valley, its creatures, the light, and the HUD.
// One clear job: turn the game state into one readable 1280x800 picture.

const Render = {
  lightCanvas: null,

  init() {
    Render.lightCanvas = document.createElement('canvas');
    Render.lightCanvas.width = VIEW_W;
    Render.lightCanvas.height = VIEW_H;
  },

  // 0 = full daylight, 1 = deep night.
  darkness(game) {
    const t = game.timeOfDay;
    if (t < 0.48) return 0;
    if (t < 0.58) return (t - 0.48) / 0.10 * 0.55; // dusk settles in
    if (t < 0.90) return 0.55 + (t - 0.58) / 0.32 * 0.40; // night deepens
    if (t < 0.97) return 0.95 - (t - 0.90) / 0.07 * 0.95; // dawn breaks
    return 0;
  },

  draw(game) {
    const ctx = game.ctx;
    const cam = game.camera;
    ctx.save();
    if (game.shake > 0) {
      ctx.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);
      game.shake *= 0.86;
      if (game.shake < 0.3) game.shake = 0;
    }
    ctx.clearRect(-20, -20, VIEW_W + 40, VIEW_H + 40);
    Render.drawSkyTint(ctx, game);
    ctx.save();
    ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
    Render.drawTerrain(ctx, game);
    Render.drawStructures(ctx, game);
    Render.drawNodes(ctx, game);
    Render.drawCreatures(ctx, game);
    Render.drawPlayer(ctx, game);
    Render.drawParticles(ctx, game);
    Render.drawWeather(ctx, game);
    ctx.restore();
    Render.drawNight(ctx, game);
    Render.drawHud(ctx, game);
    ctx.restore();
  },

  drawSkyTint(ctx, game) {
    const t = game.timeOfDay;
    let top = '#8fc3e8', bot = '#cfe8f5';
    if (t >= 0.48 && t < 0.60) { top = '#e8a06a'; bot = '#f5d0a0'; } // dusk amber
    if (t >= 0.60 && t < 0.92) { top = '#0c1430'; bot = '#1c2a52'; } // night
    if (t >= 0.92) { top = '#f0b070'; bot = '#f8dcb0'; } // dawn
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, top); g.addColorStop(1, bot);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  },

  drawTerrain(ctx, game) {
    const cam = game.camera;
    const x0 = Math.max(0, Math.floor(cam.x / TILE)), x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE));
    const y0 = Math.max(0, Math.floor(cam.y / TILE)), y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE));
    const t = game.animTime;
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const i = ty * WORLD_W + tx;
        const kind = game.world.tiles[i];
        const px = tx * TILE, py = ty * TILE;
        const v = hash2(tx, ty, game.world.seed);
        if (kind === 5) {
          ctx.fillStyle = (Math.floor(t * 2 + v * 4) % 2 === 0) ? PALETTE.water : PALETTE.waterDeep;
          ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(255,255,255,0.10)';
          ctx.fillRect(px + 4 + v * 10, py + 8 + ((t * 6 + v * 20) % 18), 10, 2);
        } else if (kind === 4) {
          ctx.fillStyle = PALETTE.sand; ctx.fillRect(px, py, TILE, TILE);
        } else if (kind === 3) {
          ctx.fillStyle = PALETTE.dirt; ctx.fillRect(px, py, TILE, TILE);
          ctx.fillStyle = 'rgba(0,0,0,0.12)';
          ctx.fillRect(px + 6, py + 20, 8, 4); ctx.fillRect(px + 18, py + 8, 7, 4);
        } else {
          const set = kind === 1 ? PALETTE.meadow : kind === 2 ? PALETTE.forestFloor : PALETTE.grass;
          ctx.fillStyle = set[Math.floor(v * set.length) % set.length];
          ctx.fillRect(px, py, TILE, TILE);
          // grass tufts and specks, placed deterministically per tile
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth = 1;
          const gx = px + 6 + v * 18, gy = py + 8 + hash2(tx, ty, 99) * 16;
          ctx.beginPath();
          ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 5);
          ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 4, gy - 6);
          ctx.moveTo(gx + 6, gy); ctx.lineTo(gx + 8, gy - 4);
          ctx.stroke();
        }
      }
    }
  },

  drawNodes(ctx, game) {
    for (const n of game.world.nodes) {
      if (!game.onScreen(n.x, n.y, 60)) continue;
      if (n.kind === 'tree') {
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(n.x - 4, n.y - 6, 8, 18);
        const sway = Math.sin(game.animTime * 0.9 + n.phase) * 2;
        ctx.fillStyle = '#2f6b24';
        ctx.beginPath(); ctx.arc(n.x + sway, n.y - 22, 17, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#3f8a2e';
        ctx.beginPath(); ctx.arc(n.x - 8 + sway, n.y - 14, 11, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(n.x + 9 + sway, n.y - 15, 10, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#57a83e';
        ctx.beginPath(); ctx.arc(n.x - 3 + sway, n.y - 28, 7, 0, 6.29); ctx.fill();
      } else if (n.kind === 'rock') {
        ctx.fillStyle = '#7c7c84';
        ctx.beginPath();
        ctx.moveTo(n.x - 14, n.y + 8); ctx.lineTo(n.x - 10, n.y - 10);
        ctx.lineTo(n.x + 2, n.y - 14); ctx.lineTo(n.x + 13, n.y - 4);
        ctx.lineTo(n.x + 11, n.y + 8); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#a9a9b0';
        ctx.beginPath();
        ctx.moveTo(n.x - 10, n.y - 10); ctx.lineTo(n.x + 2, n.y - 14);
        ctx.lineTo(n.x + 6, n.y - 6); ctx.lineTo(n.x - 4, n.y - 2);
        ctx.closePath(); ctx.fill();
      } else if (n.kind === 'bush') {
        ctx.fillStyle = '#2c5c22';
        ctx.beginPath(); ctx.arc(n.x - 7, n.y, 10, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(n.x + 7, n.y - 2, 10, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(n.x, n.y - 8, 10, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#d94f6a';
        for (let b = 0; b < 5; b++) {
          ctx.beginPath();
          ctx.arc(n.x - 10 + b * 5, n.y - 4 + (b % 2) * 5, 2.5, 0, 6.29);
          ctx.fill();
        }
      } else if (n.kind === 'mushroom') {
        ctx.fillStyle = '#e8dcc0';
        ctx.fillRect(n.x - 2, n.y - 4, 4, 8);
        ctx.fillStyle = '#c65a3c';
        ctx.beginPath(); ctx.arc(n.x, n.y - 4, 8, Math.PI, 0); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(n.x - 3, n.y - 8, 1.6, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(n.x + 3, n.y - 6, 1.6, 0, 6.29); ctx.fill();
      } else if (n.kind === 'flower') {
        ctx.strokeStyle = '#3f7a2e'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(n.x, n.y + 6); ctx.lineTo(n.x, n.y - 6); ctx.stroke();
        ctx.fillStyle = '#f2d54b';
        for (let p = 0; p < 5; p++) {
          const a = p / 5 * 6.283;
          ctx.beginPath(); ctx.arc(n.x + Math.cos(a) * 5, n.y - 8 + Math.sin(a) * 5, 3, 0, 6.29); ctx.fill();
        }
        ctx.fillStyle = '#e88a2a';
        ctx.beginPath(); ctx.arc(n.x, n.y - 8, 2.6, 0, 6.29); ctx.fill();
      }
      // damage cracks on a half-harvested node
      if (n.hp < n.maxHp) {
        ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(n.x - 8, n.y - 18); ctx.lineTo(n.x + 6, n.y - 10); ctx.stroke();
      }
    }
  },

  drawStructures(ctx, game) {
    for (const s of game.world.structures) {
      if (!game.onScreen(s.x, s.y, 90)) continue;
      if (s.kind === 'campfire') {
        ctx.fillStyle = '#7c7c84';
        for (let i = 0; i < 7; i++) {
          const a = i / 7 * 6.283;
          ctx.beginPath(); ctx.arc(s.x + Math.cos(a) * 15, s.y + Math.sin(a) * 10, 4.5, 0, 6.29); ctx.fill();
        }
        ctx.fillStyle = '#5d3a1a';
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(0.6);
        ctx.fillRect(-12, -3, 24, 5); ctx.restore();
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(-0.6);
        ctx.fillRect(-12, -3, 24, 5); ctx.restore();
        Render.drawFlame(ctx, s.x, s.y - 6, 1.1, game.animTime);
      } else if (s.kind === 'shelter') {
        ctx.fillStyle = '#6b4a26';
        ctx.beginPath();
        ctx.moveTo(s.x - 30, s.y + 12); ctx.lineTo(s.x, s.y - 26); ctx.lineTo(s.x + 30, s.y + 12);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#8a6234';
        ctx.beginPath();
        ctx.moveTo(s.x - 30, s.y + 12); ctx.lineTo(s.x, s.y - 26); ctx.lineTo(s.x - 2, s.y + 12);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#4a3016'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(s.x - 30, s.y + 12); ctx.lineTo(s.x, s.y - 26); ctx.lineTo(s.x + 30, s.y + 12); ctx.stroke();
        ctx.fillStyle = '#2c1e0e';
        ctx.beginPath(); ctx.moveTo(s.x - 10, s.y + 12); ctx.lineTo(s.x, s.y - 8); ctx.lineTo(s.x + 10, s.y + 12); ctx.closePath(); ctx.fill();
      } else if (s.kind === 'torch') {
        ctx.fillStyle = '#5d3a1a';
        ctx.fillRect(s.x - 2, s.y - 4, 4, 16);
        Render.drawFlame(ctx, s.x, s.y - 8, 0.55, game.animTime);
      }
    }
  },

  drawFlame(ctx, x, y, scale, t) {
    const f = 1 + Math.sin(t * 11 + x) * 0.12 + Math.sin(t * 23 + y) * 0.08;
    ctx.fillStyle = 'rgba(255,170,40,0.85)';
    ctx.beginPath();
    ctx.ellipse(x, y - 8 * scale * f, 7 * scale, 12 * scale * f, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.ellipse(x, y - 5 * scale * f, 4 * scale, 8 * scale * f, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#fff3b0';
    ctx.beginPath();
    ctx.ellipse(x, y - 3 * scale, 2.2 * scale, 4.5 * scale * f, 0, 0, 6.29);
    ctx.fill();
  },

  drawCreatures(ctx, game) {
    for (const c of game.creatures) {
      if (!game.onScreen(c.x, c.y, 70)) continue;
      const bob = Math.sin(game.animTime * 8 + c.x) * 1.5;
      if (c.kind === 'wolf') {
        const dir = Math.cos(c.angle) >= 0 ? 1 : -1;
        ctx.save(); ctx.translate(c.x, c.y + bob * 0.4); ctx.scale(dir, 1);
        ctx.fillStyle = c.flash > 0 ? '#e8e8e8' : '#5a5f6b';
        ctx.beginPath(); ctx.ellipse(0, 0, 20, 10, 0, 0, 6.29); ctx.fill(); // body
        ctx.beginPath(); ctx.ellipse(-16, 2, 9, 6, 0.5, 0, 6.29); ctx.fill(); // tail
        ctx.beginPath(); ctx.arc(18, -6, 9, 0, 6.29); ctx.fill(); // head
        ctx.beginPath(); ctx.moveTo(13, -13); ctx.lineTo(16, -20); ctx.lineTo(19, -13); ctx.closePath(); ctx.fill(); // ears
        ctx.beginPath(); ctx.moveTo(20, -13); ctx.lineTo(23, -20); ctx.lineTo(26, -13); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#3a3f4a';
        ctx.beginPath(); ctx.ellipse(27, -4, 4, 3, 0, 0, 6.29); ctx.fill(); // snout
        ctx.fillStyle = game.isNight() ? '#ff3b30' : '#ffd94d';
        ctx.beginPath(); ctx.arc(20, -8, 2.2, 0, 6.29); ctx.fill(); // glowing eye
        ctx.restore();
        if (c.hp < c.maxHp) Render.drawMiniBar(ctx, c.x, c.y - 24, 30, c.hp / c.maxHp, '#d94f6a');
      } else if (c.kind === 'deer') {
        const dir = Math.cos(c.angle) >= 0 ? 1 : -1;
        ctx.save(); ctx.translate(c.x, c.y + bob * 0.4); ctx.scale(dir, 1);
        ctx.fillStyle = '#9a6b3f';
        ctx.beginPath(); ctx.ellipse(0, 0, 18, 10, 0, 0, 6.29); ctx.fill();
        ctx.fillRect(-14, 6, 4, 12); ctx.fillRect(10, 6, 4, 12);
        ctx.beginPath(); ctx.arc(17, -12, 7, 0, 6.29); ctx.fill();
        ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(14, -18); ctx.lineTo(10, -28); ctx.moveTo(18, -18); ctx.lineTo(20, -29); ctx.stroke();
        ctx.fillStyle = '#1a1a1a';
        ctx.beginPath(); ctx.arc(20, -13, 1.8, 0, 6.29); ctx.fill();
        ctx.restore();
      } else if (c.kind === 'rabbit') {
        ctx.save(); ctx.translate(c.x, c.y + bob);
        ctx.fillStyle = '#c9b8a3';
        ctx.beginPath(); ctx.ellipse(0, 0, 9, 7, 0, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.arc(8, -4, 5, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.ellipse(5, -13, 2, 6, -0.2, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.ellipse(9, -13, 2, 6, 0.2, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#1a1a1a';
        ctx.beginPath(); ctx.arc(10, -5, 1.4, 0, 6.29); ctx.fill();
        ctx.restore();
      }
    }
  },

  drawPlayer(ctx, game) {
    const p = game.player;
    const bob = p.moving ? Math.sin(game.animTime * 11) * 2 : Math.sin(game.animTime * 2) * 0.8;
    const flash = p.hurtFlash > 0;
    ctx.save();
    ctx.translate(p.x, p.y + bob * 0.3);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(0, 12, 13, 5, 0, 0, 6.29); ctx.fill();
    // cloak
    ctx.fillStyle = flash ? '#ff6a5a' : '#3d6b4f';
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.quadraticCurveTo(13, -8, 12, 10);
    ctx.quadraticCurveTo(0, 14, -12, 10);
    ctx.quadraticCurveTo(-13, -8, 0, -20);
    ctx.fill();
    // belt + satchel
    ctx.fillStyle = '#6b4a26';
    ctx.fillRect(-11, 0, 22, 4);
    ctx.fillStyle = '#8a6234';
    ctx.fillRect(6, 2, 8, 9);
    // hood + face
    ctx.fillStyle = flash ? '#ff6a5a' : '#2c5238';
    ctx.beginPath(); ctx.arc(0, -16, 10, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(p.facing * 2.5, -15, 5.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(p.facing * 4, -16, 1.4, 0, 6.29); ctx.fill();
    // scarf
    ctx.fillStyle = '#d94f3d';
    ctx.fillRect(-8, -7, 16, 4);
    // weapon in hand, swung with the swing timer
    const swingArc = p.swing > 0 ? Math.sin((1 - p.swing / SWING_SECONDS) * Math.PI) * 1.1 : 0;
    const armAngle = p.aim + (p.facing >= 0 ? -swingArc : swingArc);
    const hx = Math.cos(armAngle) * 14, hy = Math.sin(armAngle) * 10 - 4;
    if (p.hasSpear) {
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(armAngle + 0.5);
      ctx.strokeStyle = '#8a6b45'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-16, 0); ctx.lineTo(18, 0); ctx.stroke();
      ctx.fillStyle = '#c9c9c9';
      ctx.beginPath(); ctx.moveTo(18, -4); ctx.lineTo(27, 0); ctx.lineTo(18, 4); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (p.hasTorch) {
      ctx.save(); ctx.translate(hx, hy);
      ctx.fillStyle = '#5d3a1a'; ctx.fillRect(-2, -4, 4, 12);
      Render.drawFlame(ctx, 0, -6, 0.45, game.animTime);
      ctx.restore();
    } else {
      // bare hand / hatchet hint
      ctx.fillStyle = '#c9b8a3';
      ctx.beginPath(); ctx.arc(hx, hy, 3.5, 0, 6.29); ctx.fill();
    }
    ctx.restore();
    // swing arc slash
    if (p.swing > 0) {
      const k = 1 - p.swing / SWING_SECONDS;
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.8 * (1 - k)) + ')';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 44, p.aim - 1.1 + k * 1.6, p.aim - 0.5 + k * 1.6);
      ctx.stroke();
    }
    // name + health pip above the player
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - 26, p.y - 44, 52, 14);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WREN', p.x, p.y - 34);
    Render.drawMiniBar(ctx, p.x, p.y - 30, 40, p.health / MAX_HEALTH, '#e84a3f');
  },

  drawMiniBar(ctx, x, y, w, frac, color) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
    ctx.fillStyle = color;
    ctx.fillRect(x - w / 2, y, Math.max(0, w * clamp(frac, 0, 1)), 4);
  },

  drawParticles(ctx, game) {
    for (const pt of game.particles) {
      const a = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  },

  drawWeather(ctx, game) {
    if (game.rain > 0.05) {
      ctx.strokeStyle = 'rgba(180,200,255,' + (0.35 * game.rain) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 60; i++) {
        const rx = (hash2(i, 7, 3) * VIEW_W + game.animTime * 90) % VIEW_W;
        const ry = (hash2(i, 11, 5) * VIEW_H + game.animTime * 420) % VIEW_H;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 14);
      }
      ctx.stroke();
    }
    // drifting clouds by day
    if (!game.isNight()) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 4; i++) {
        const cx = ((i * 397 + game.animTime * 6) % (VIEW_W + 320)) - 160;
        const cy = 40 + i * 46;
        ctx.beginPath(); ctx.ellipse(cx, cy, 70, 16, 0, 0, 6.29); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 40, cy + 6, 50, 12, 0, 0, 6.29); ctx.fill();
      }
    }
  },

  drawNight(ctx, game) {
    const dark = Render.darkness(game);
    if (dark <= 0.01) return;
    const lc = Render.lightCanvas;
    const lctx = lc.getContext('2d');
    lctx.clearRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = 'rgba(7,10,34,' + (dark * 0.88) + ')';
    lctx.fillRect(0, 0, VIEW_W, VIEW_H);
    lctx.globalCompositeOperation = 'destination-out';
    const cam = game.camera;
    function hole(wx, wy, r, strength) {
      const sx = wx - cam.x, sy = wy - cam.y;
      const g = lctx.createRadialGradient(sx, sy, 8, sx, sy, r);
      g.addColorStop(0, 'rgba(0,0,0,' + strength + ')');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g;
      lctx.beginPath(); lctx.arc(sx, sy, r, 0, 6.29); lctx.fill();
    }
    const p = game.player;
    hole(p.x, p.y, p.hasTorch ? 210 : 150, 0.95);
    for (const s of game.world.structures) {
      if (s.kind === 'campfire' && s.lit) hole(s.x, s.y, 260, 0.98);
      if (s.kind === 'torch') hole(s.x, s.y, 120, 0.9);
    }
    // fireflies: tiny lights drifting at night
    lctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 14; i++) {
      const fx = (hash2(i, 3, 8) * VIEW_W + Math.sin(game.animTime * 0.7 + i * 2) * 30 + VIEW_W) % VIEW_W;
      const fy = 120 + hash2(i, 5, 9) * 420 + Math.cos(game.animTime * 0.5 + i) * 20;
      lctx.fillStyle = 'rgba(220,255,140,' + (0.5 + 0.4 * Math.sin(game.animTime * 3 + i)) + ')';
      lctx.beginPath(); lctx.arc(fx, fy, 2, 0, 6.29); lctx.fill();
    }
    ctx.drawImage(lc, 0, 0);
  },

  drawHud(ctx, game) {
    const p = game.player;
    // ---- top bar ----
    ctx.fillStyle = 'rgba(12,18,10,0.62)';
    ctx.fillRect(0, 0, VIEW_W, 52);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('EMBERFALL', 18, 33);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#ffd27a';
    ctx.fillText('Day ' + game.day + ' of 5 — survive to dawn of Day 6', 180, 32);
    // clock dial
    const cx = 640, cy = 26;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath(); ctx.arc(cx, cy, 18, 0, 6.29); ctx.fill();
    const ang = game.timeOfDay * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = game.isNight() ? '#cdd7ff' : '#ffd94d';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 12, 6, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(game.clockLabel(), 668, 32);
    // weather + threat line, top right
    ctx.textAlign = 'right';
    ctx.font = '15px sans-serif';
    ctx.fillStyle = game.wolvesNear() ? '#ff8a7a' : '#cfe8c9';
    ctx.fillText(game.rain > 0.4 ? 'Rain — fires burn low' : game.wolvesNear() ? 'WOLVES NEARBY — stay by the fire!' : game.isNight() ? 'Night — wolves hunt' : 'Daylight — gather while you can', VIEW_W - 18, 32);
    ctx.textAlign = 'left';

    // ---- vitals, bottom left ----
    const bx = 18, by = VIEW_H - 118;
    ctx.fillStyle = 'rgba(12,18,10,0.62)';
    ctx.fillRect(bx - 8, by - 10, 300, 108);
    Render.drawVital(ctx, bx, by, 'HEALTH', p.health, MAX_HEALTH, '#e84a3f');
    Render.drawVital(ctx, bx, by + 32, 'HUNGER', p.hunger, MAX_HUNGER, '#f08a2a');
    Render.drawVital(ctx, bx, by + 64, 'WARMTH', p.warmth, MAX_WARMTH, '#4da6ff');
    ctx.fillStyle = '#fff';
    ctx.font = '13px sans-serif';
    ctx.fillText('Stamina ' + Math.round(p.stamina), bx + 232, by + 84);

    // ---- hotbar, bottom center ----
    const slot = 58, gap = 6;
    const totalW = INVENTORY_SLOTS * slot + (INVENTORY_SLOTS - 1) * gap;
    const hx = (VIEW_W - totalW) / 2, hy = VIEW_H - 70;
    for (let i = 0; i < INVENTORY_SLOTS; i++) {
      const sx = hx + i * (slot + gap);
      ctx.fillStyle = i === p.selected ? 'rgba(255,210,122,0.95)' : 'rgba(12,18,10,0.72)';
      ctx.fillRect(sx - 2, hy - 2, slot + 4, slot + 4);
      ctx.fillStyle = 'rgba(30,40,26,0.9)';
      ctx.fillRect(sx, hy, slot, slot);
      const s = p.slots[i];
      if (s) {
        ctx.fillStyle = ITEMS[s.id].color;
        ctx.beginPath(); ctx.arc(sx + slot / 2, hy + 24, 13, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(String(s.n), sx + slot / 2, hy + 50);
        ctx.font = '9px sans-serif';
        ctx.fillText(ITEMS[s.id].name, sx + slot / 2, hy + 13);
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = i === p.selected ? '#7a4a00' : 'rgba(255,255,255,0.55)';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(String(i + 1), sx + 4, hy + 12);
    }
    ctx.fillStyle = '#fff';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'center';
    const sel = selectedItem(p);
    ctx.fillText(sel ? ITEMS[sel.id].name + ' — Q to eat/use, E to gather, B to craft' : 'Empty hands — E gathers, click swings, B crafts', VIEW_W / 2, hy - 10);
    ctx.textAlign = 'left';

    // ---- toasts ----
    ctx.textAlign = 'center';
    let ty = 66;
    for (const t of game.toasts) {
      ctx.globalAlpha = clamp(t.life / 1.2, 0, 1);
      ctx.fillStyle = 'rgba(12,18,10,0.75)';
      const w = ctx.measureText(t.text).width + 24;
      ctx.fillRect(VIEW_W / 2 - w / 2, ty - 15, w, 22);
      ctx.fillStyle = '#ffe9b0';
      ctx.font = '14px sans-serif';
      ctx.fillText(t.text, VIEW_W / 2, ty + 1);
      ty += 26;
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // ---- controls hint, bottom right ----
    ctx.fillStyle = 'rgba(12,18,10,0.55)';
    ctx.fillRect(VIEW_W - 268, VIEW_H - 46, 250, 32);
    ctx.fillStyle = '#d8e8d0';
    ctx.font = '12px sans-serif';
    ctx.fillText('WASD move · Click swing · E gather', VIEW_W - 258, VIEW_H - 28);
    ctx.fillText('B craft · Q eat · Shift sprint · M mute', VIEW_W - 258, VIEW_H - 14);

    if (game.craftOpen) Render.drawCraftMenu(ctx, game);
    if (game.state === 'title') Render.drawTitle(ctx, game);
    if (game.state === 'dead') Render.drawEnd(ctx, game, false);
    if (game.state === 'won') Render.drawEnd(ctx, game, true);
  },

  drawVital(ctx, x, y, label, value, max, color) {
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(label, x, y + 4);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(x + 72, y - 8, 150, 14);
    ctx.fillStyle = color;
    ctx.fillRect(x + 72, y - 8, 150 * clamp(value / max, 0, 1), 14);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(String(Math.round(value)), x + 228, y + 4);
  },

  drawCraftMenu(ctx, game) {
    const panel = craftPanelRect();
    ctx.fillStyle = 'rgba(8,12,8,0.88)';
    ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 2;
    ctx.strokeRect(panel.x, panel.y, panel.w, panel.h);
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('CRAFT — click a recipe  (B to close)', panel.x + 16, panel.y + 32);
    const rowH = 62;
    for (let i = 0; i < RECIPES.length; i++) {
      const r = RECIPES[i];
      const ry = panel.y + 52 + i * rowH;
      const ok = recipeAvailable(game, r);
      ctx.fillStyle = ok ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.04)';
      ctx.fillRect(panel.x + 10, ry, panel.w - 20, rowH - 8);
      ctx.fillStyle = ok ? '#fff' : '#9aa89a';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(r.name, panel.x + 22, ry + 20);
      ctx.font = '13px sans-serif';
      ctx.fillStyle = ok ? '#d8e8d0' : '#7a8a7a';
      ctx.fillText(r.desc, panel.x + 22, ry + 40);
      ctx.textAlign = 'right';
      ctx.fillStyle = ok ? '#ffd27a' : '#ff8a7a';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(recipeCostText(r) + (r.needsFire ? ' · needs fire' : ''), panel.x + panel.w - 22, ry + 20);
      ctx.textAlign = 'left';
    }
  },

  drawTitle(ctx, game) {
    ctx.fillStyle = 'rgba(6,10,20,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText('EMBERFALL', VIEW_W / 2, 220);
    ctx.fillStyle = '#fff';
    ctx.font = '26px sans-serif';
    ctx.fillText('Survive the Hollow Vale', VIEW_W / 2, 262);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = '#d8e8d0';
    ctx.fillText('Gather wood, stone and berries by day. Build a campfire and shelter before dark.', VIEW_W / 2, 320);
    ctx.fillText('At night the wolves come out — and the cold with them. Survive 5 days to win.', VIEW_W / 2, 346);
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('Click or press Enter to begin', VIEW_W / 2, 420);
    ctx.fillStyle = '#cfe8c9';
    ctx.font = '15px sans-serif';
    ctx.fillText('WASD / arrows move · Mouse aims · Click swings · E gathers · B crafts · Q eats', VIEW_W / 2, 470);
    ctx.fillText('Shift sprints · 1–8 pick a pack slot · M mutes sound', VIEW_W / 2, 494);
    ctx.textAlign = 'left';
  },

  drawEnd(ctx, game, won) {
    ctx.fillStyle = won ? 'rgba(20,40,16,0.78)' : 'rgba(30,8,8,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = won ? '#ffd27a' : '#ff8a7a';
    ctx.font = 'bold 52px sans-serif';
    ctx.fillText(won ? 'YOU SURVIVED THE VALE' : 'THE VALE CLAIMS ANOTHER', VIEW_W / 2, 300);
    ctx.fillStyle = '#fff';
    ctx.font = '20px sans-serif';
    ctx.fillText(won
      ? 'Five nights by the fire, and dawn on Day 6 is yours. Wren walks out alive.'
      : 'Wren lasted ' + (game.day - 1) + ' day' + (game.day - 1 === 1 ? '' : 's') + ' and gathered ' + game.gatheredCount + ' things from the Vale.',
      VIEW_W / 2, 350);
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('Press R to try again', VIEW_W / 2, 420);
    ctx.textAlign = 'left';
  },
};
