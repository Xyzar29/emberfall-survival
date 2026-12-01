// Emberfall: the creatures — wolves that hunt at night, deer and rabbits by day.
// One clear job: how every animal moves, decides and fights.

function createWolf(game, x, y) {
  return {
    kind: 'wolf', x, y, hp: WOLF_HP, maxHp: WOLF_HP,
    state: 'wander', // wander | stalk | chase | flee
    angle: game.rng() * Math.PI * 2,
    speed: WOLF_SPEED,
    attackCd: 0, flash: 0, howled: false,
    wanderT: 0, targetX: x, targetY: y,
  };
}

function createDeer(game, x, y) {
  return { kind: 'deer', x, y, hp: 20, state: 'graze', angle: game.rng() * Math.PI * 2, wanderT: 0, targetX: x, targetY: y, flash: 0 };
}

function createRabbit(game, x, y) {
  return { kind: 'rabbit', x, y, hp: 6, state: 'graze', angle: game.rng() * Math.PI * 2, wanderT: 0, targetX: x, targetY: y, flash: 0 };
}

function nearestWolf(game, x, y, maxDist) {
  let best = null, bestD = maxDist;
  for (const c of game.creatures) {
    if (c.kind !== 'wolf') continue;
    const d = dist(x, y, c.x, c.y);
    if (d < bestD) { bestD = d; best = c; }
  }
  return best;
}

function spawnCreaturesFor(game, isNightNow) {
  const day = game.day;
  const p = game.player;
  // Ambient prey by day, wolves by night. Counts grow as the days pass.
  if (!isNightNow) {
    const wantDeer = 3 + Math.min(3, day);
    const deer = game.creatures.filter((c) => c.kind === 'deer').length;
    if (deer < wantDeer) {
      const a = game.rng() * Math.PI * 2, r = 320 + game.rng() * 260;
      const x = clamp(p.x + Math.cos(a) * r, 80, (WORLD_W - 2) * TILE);
      const y = clamp(p.y + Math.sin(a) * r, 80, (WORLD_H - 2) * TILE);
      if (isWalkable(game.world, x, y)) game.creatures.push(createDeer(game, x, y));
    }
    const wantRabbits = 4;
    const rabbits = game.creatures.filter((c) => c.kind === 'rabbit').length;
    if (rabbits < wantRabbits) {
      const a = game.rng() * Math.PI * 2, r = 200 + game.rng() * 220;
      const x = clamp(p.x + Math.cos(a) * r, 80, (WORLD_W - 2) * TILE);
      const y = clamp(p.y + Math.sin(a) * r, 80, (WORLD_H - 2) * TILE);
      if (isWalkable(game.world, x, y)) game.creatures.push(createRabbit(game, x, y));
    }
  } else {
    const wantWolves = 1 + Math.min(4, day);
    const wolves = game.creatures.filter((c) => c.kind === 'wolf').length;
    if (wolves < wantWolves) {
      const a = game.rng() * Math.PI * 2, r = 420 + game.rng() * 180;
      const x = clamp(p.x + Math.cos(a) * r, 80, (WORLD_W - 2) * TILE);
      const y = clamp(p.y + Math.sin(a) * r, 80, (WORLD_H - 2) * TILE);
      if (isWalkable(game.world, x, y)) {
        const w = createWolf(game, x, y);
        game.creatures.push(w);
        if (!w.howled) { w.howled = true; AudioSys.howl(); game.toast('A howl rolls through the dark...'); }
      }
    }
  }
}

function updateWolf(w, game, dt) {
  const p = game.player;
  const d = dist(w.x, w.y, p.x, p.y);
  const fire = nearestStructure(game.world, w.x, w.y, FIRE_WOLF_WARD, 'campfire');
  if (w.flash > 0) w.flash -= dt;
  if (w.attackCd > 0) w.attackCd -= dt;

  // A lit campfire wards wolves off unless the player is far from it.
  const playerNearFire = nearestStructure(game.world, p.x, p.y, FIRE_WOLF_WARD, 'campfire');
  if (fire && !playerNearFire && w.state !== 'flee') w.state = 'stalk';

  if (w.state === 'wander' || w.state === 'stalk') {
    if (d < WOLF_AGGRO && game.isNight()) w.state = 'chase';
    w.wanderT -= dt;
    if (w.wanderT <= 0) {
      w.wanderT = 1.5 + game.rng() * 2.5;
      const a = game.rng() * Math.PI * 2;
      w.targetX = clamp(w.x + Math.cos(a) * 120, 60, (WORLD_W - 1) * TILE);
      w.targetY = clamp(w.y + Math.sin(a) * 120, 60, (WORLD_H - 1) * TILE);
    }
    const ang = angleTo(w.x, w.y, w.targetX, w.targetY);
    const sp = w.state === 'stalk' ? w.speed * 0.45 : w.speed * 0.35;
    w.x += Math.cos(ang) * sp * dt;
    w.y += Math.sin(ang) * sp * dt;
    w.angle = ang;
  } else if (w.state === 'chase') {
    if (!game.isNight() && d > WOLF_AGGRO * 1.6) { w.state = 'wander'; }
    const ang = angleTo(w.x, w.y, p.x, p.y);
    const sp = w.speed * (d > 200 ? 1.15 : 1);
    w.x += Math.cos(ang) * sp * dt;
    w.y += Math.sin(ang) * sp * dt;
    w.angle = ang;
    if (d < WOLF_ATTACK_RANGE && w.attackCd <= 0) {
      w.attackCd = WOLF_ATTACK_COOLDOWN;
      p.health = clamp(p.health - WOLF_DAMAGE, 0, MAX_HEALTH);
      p.hurtFlash = 0.35;
      game.shake = 6;
      game.burst(p.x, p.y, '#d94f6a', 10);
      AudioSys.hurt();
      game.toast('A wolf bites you! (-' + WOLF_DAMAGE + ' health)');
    }
  }
  const fixed = collideWorld(game.world, w.x, w.y, 12);
  w.x = fixed.x; w.y = fixed.y;
}

function updatePrey(c, game, dt) {
  const p = game.player;
  const d = dist(c.x, c.y, p.x, p.y);
  if (c.flash > 0) c.flash -= dt;
  if (d < 90) {
    // Flee the player.
    const ang = angleTo(p.x, p.y, c.x, c.y);
    const sp = c.kind === 'deer' ? 150 : 190;
    c.x += Math.cos(ang) * sp * dt;
    c.y += Math.sin(ang) * sp * dt;
    c.angle = ang;
  } else {
    c.wanderT -= dt;
    if (c.wanderT <= 0) {
      c.wanderT = 2 + game.rng() * 3;
      const a = game.rng() * Math.PI * 2;
      c.targetX = clamp(c.x + Math.cos(a) * 100, 60, (WORLD_W - 1) * TILE);
      c.targetY = clamp(c.y + Math.sin(a) * 100, 60, (WORLD_H - 1) * TILE);
    }
    const ang = angleTo(c.x, c.y, c.targetX, c.targetY);
    c.x += Math.cos(ang) * 26 * dt;
    c.y += Math.sin(ang) * 26 * dt;
    c.angle = ang;
  }
  const fixed = collideWorld(game.world, c.x, c.y, 10);
  c.x = fixed.x; c.y = fixed.y;
}

function updateCreatures(game, dt) {
  for (const c of game.creatures) {
    if (c.kind === 'wolf') updateWolf(c, game, dt);
    else updatePrey(c, game, dt);
  }
}
