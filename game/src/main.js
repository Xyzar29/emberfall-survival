// Emberfall: the game itself — loop, clock, day/night, win/lose, camera, toasts.
// One clear job: own the state and drive every other module once a frame.

const Game = {
  canvas: null,
  ctx: null,
  world: null,
  player: null,
  creatures: [],
  particles: [],
  toasts: [],
  state: 'title', // title | play | dead | won
  day: 1,
  timeOfDay: 0.08, // 0 = dawn, 0.25 = noon, 0.5 = dusk, 0.75 = midnight
  animTime: 0,
  rain: 0,
  rainTarget: 0,
  rainTimer: 20,
  camera: { x: 0, y: 0 },
  shake: 0,
  craftOpen: false,
  gatheredCount: 0,
  rng: null,
  seed: 20261130,
  spawnTimer: 0,
  shotTimer: 0,
  lastTime: 0,
  shotMode: null,

  start() {
    Game.canvas = document.getElementById('game');
    Game.ctx = Game.canvas.getContext('2d');
    Render.init();
    Input.init(Game.canvas);
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    const seedParam = params.get('seed');
    if (seedParam) Game.seed = parseInt(seedParam, 10) || Game.seed;
    Game.reset();
    if (shot) {
      Game.shotMode = shot;
      Game.state = 'play';
      const note = document.getElementById('note');
      if (note) note.style.display = 'none'; // screenshots show the game alone
      applyShot(Game, shot);
    }
    Game.lastTime = performance.now();
    requestAnimationFrame(Game.frame);
  },

  reset() {
    Game.rng = mulberry32(Game.seed);
    Game.world = generateWorld(Game.seed);
    Game.player = createPlayer(Game.world);
    Game.creatures = [];
    Game.particles = [];
    Game.toasts = [];
    Game.state = 'title';
    Game.day = 1;
    Game.timeOfDay = 0.08;
    Game.animTime = 0;
    Game.rain = 0;
    Game.rainTarget = 0;
    Game.rainTimer = 20;
    Game.craftOpen = false;
    Game.gatheredCount = 0;
    Game.spawnTimer = 0;
    Game.shotTimer = 0;
    Game.updateCamera(true);
  },

  frame(now) {
    const dt = Math.min(0.05, (now - Game.lastTime) / 1000 || 0.016);
    Game.lastTime = now;
    Game.update(dt);
    Render.draw(Game);
    requestAnimationFrame(Game.frame);
  },

  update(dt) {
    Game.animTime += dt;
    if (Game.state === 'title') {
      if (Input.anyKey || Input.consumeClick()) {
        Input.anyKey = false;
        Game.state = 'play';
        AudioSys.unlock();
        AudioSys.dawn();
        Game.toast('Day 1 — gather wood, stone and food before dark.');
      }
      Game.updateCamera(true);
      return;
    }
    if (Game.state === 'dead' || Game.state === 'won') {
      if (Input.pressed('KeyR') || Input.consumeClick()) {
        Game.reset();
        Game.state = 'play';
      }
      return;
    }

    // Clock: one full day per DAY_SECONDS.
    const prevTime = Game.timeOfDay;
    Game.timeOfDay += dt / DAY_SECONDS;
    if (Game.timeOfDay >= 1) {
      Game.timeOfDay -= 1;
      Game.day += 1;
      Game.onDawn();
    }
    if (prevTime < 0.58 && Game.timeOfDay >= 0.58) {
      Game.toast('Night falls. The wolves are waking...');
      AudioSys.howl();
    }

    // Weather: rain comes and goes in slow waves.
    Game.rainTimer -= dt;
    if (Game.rainTimer <= 0) {
      Game.rainTimer = 18 + Game.rng() * 22;
      Game.rainTarget = Game.rng() < 0.35 ? 0.5 + Game.rng() * 0.5 : 0;
    }
    Game.rain += (Game.rainTarget - Game.rain) * dt * 0.5;

    // Campfire fuel: rain shortens it, a fire that burns out must be rebuilt.
    for (const s of Game.world.structures) {
      if (s.kind === 'campfire' && s.lit) {
        s.fuel -= dt * (Game.rain > 0.4 ? 0.5 : 0.22);
        if (s.fuel <= 0) {
          s.lit = false;
          Game.toast('Your campfire burned out! Build another before night.');
        }
      }
    }

    // Craft menu clicks (mouse only, while open) come before movement input,
    // so clicking a recipe never also swings the weapon.
    if (Game.craftOpen && Input.consumeClick()) {
      craftMenuClick(Game, Input.mouseX, Input.mouseY);
    }

    updatePlayer(Game.player, Game, dt);
    updateCreatures(Game, dt);
    Game.spawnTimer -= dt;
    if (Game.spawnTimer <= 0) {
      Game.spawnTimer = 1.5;
      spawnCreaturesFor(Game, Game.isNight());
    }

    // Particles.
    for (let i = Game.particles.length - 1; i >= 0; i--) {
      const pt = Game.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += (pt.grav || 0) * dt;
      if (pt.life <= 0) Game.particles.splice(i, 1);
    }
    // Toasts.
    for (let i = Game.toasts.length - 1; i >= 0; i--) {
      Game.toasts[i].life -= dt;
      if (Game.toasts[i].life <= 0) Game.toasts.splice(i, 1);
    }

    // Staged-shot demo driver: in the gather scene Wren keeps chopping the
    // tree in front of her, so the shot always catches a fresh swing.
    if (Game.shotMode === 'gather') {
      Game.shotTimer -= dt;
      if (Game.shotTimer <= 0) {
        Game.shotTimer = 0.7;
        const tree = nearestNode(Game.world, Game.player.x, Game.player.y, 110, ['tree']);
        if (tree && Game.player.swingCd <= 0) {
          Game.player.aim = angleTo(Game.player.x, Game.player.y, tree.x, tree.y);
          playerSwing(Game.player, Game);
        }
      }
    }

    // Death / win.
    if (Game.player.health <= 0) {
      Game.state = 'dead';
      AudioSys.wolfDie();
    }
    Game.updateCamera(false);
  },

  onDawn() {
    AudioSys.dawn();
    if (Game.day >= WIN_DAY) {
      Game.state = 'won';
      AudioSys.win();
      return;
    }
    Game.toast('Dawn of Day ' + Game.day + '. You survived the night.');
    // The Vale regrows a little each dawn.
    const w = Game.world;
    let added = 0;
    for (let i = 0; i < 14 && added < 6; i++) {
      const x = 2 + Math.floor(Game.rng() * (WORLD_W - 4));
      const y = 2 + Math.floor(Game.rng() * (WORLD_H - 4));
      const t = w.tiles[y * WORLD_W + x];
      if (t === 5 || t === 4) continue;
      let clash = false;
      for (const n of w.nodes) if (dist(n.x, n.y, x * TILE + 16, y * TILE + 16) < 50) { clash = true; break; }
      if (clash) continue;
      const kinds = t === 2 ? ['tree', 'mushroom', 'tree'] : ['bush', 'tree', 'flower', 'rock'];
      const kind = pick(Game.rng, kinds);
      w.nodes.push({ kind, x: x * TILE + 16, y: y * TILE + 16, hp: kind === 'tree' ? 3 : kind === 'rock' ? 4 : kind === 'bush' ? 2 : 1, maxHp: 3, phase: Game.rng() * 6.28 });
      added++;
    }
  },

  isNight() {
    return Game.timeOfDay >= 0.58 && Game.timeOfDay < 0.96;
  },

  isDawn() {
    return Game.timeOfDay >= 0.95 || Game.timeOfDay < 0.08;
  },

  wolvesNear() {
    const p = Game.player;
    for (const c of Game.creatures) {
      if (c.kind === 'wolf' && dist(c.x, c.y, p.x, p.y) < 300) return true;
    }
    return false;
  },

  clockLabel() {
    const total = Game.timeOfDay * 24;
    const h = Math.floor(total);
    const m = Math.floor((total - h) * 60);
    const hh = String(h).padStart(2, '0'), mm = String(m).padStart(2, '0');
    const part = Game.isNight() ? 'Night' : Game.timeOfDay < 0.12 ? 'Dawn' : Game.timeOfDay < 0.48 ? 'Day' : 'Dusk';
    return part + ' ' + hh + ':' + mm;
  },

  updateCamera(snap) {
    const p = Game.player;
    const tx = clamp(p.x - VIEW_W / 2, 0, WORLD_W * TILE - VIEW_W);
    const ty = clamp(p.y - VIEW_H / 2, 0, WORLD_H * TILE - VIEW_H);
    if (snap) { Game.camera.x = tx; Game.camera.y = ty; }
    else {
      Game.camera.x += (tx - Game.camera.x) * 0.12;
      Game.camera.y += (ty - Game.camera.y) * 0.12;
    }
  },

  onScreen(wx, wy, margin) {
    const cam = Game.camera;
    return wx > cam.x - margin && wx < cam.x + VIEW_W + margin && wy > cam.y - margin && wy < cam.y + VIEW_H + margin;
  },

  toast(text) {
    Game.toasts.push({ text, life: 5 });
    if (Game.toasts.length > 3) Game.toasts.shift();
  },

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Game.rng() * Math.PI * 2;
      const sp = 40 + Game.rng() * 90;
      Game.particles.push({
        x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        life: 0.4 + Game.rng() * 0.4, maxLife: 0.8,
        color, size: 3 + Game.rng() * 3, grav: 160,
      });
    }
  },

  killWolf(wolf) {
    const idx = Game.creatures.indexOf(wolf);
    if (idx >= 0) Game.creatures.splice(idx, 1);
    playerAdd(Game.player, 'meat', 2);
    playerAdd(Game.player, 'hide', 1);
    Game.toast('Wolf down! +2 Raw Meat, +1 Hide. Cook the meat at a fire.');
    AudioSys.wolfDie();
    Game.burst(wolf.x, wolf.y, '#c96a5a', 14);
  },
};

window.addEventListener('load', () => Game.start());
