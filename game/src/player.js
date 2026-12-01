// Emberfall: the survivor — movement, needs, inventory, gathering, fighting.
// One clear job: everything about Wren, the character the player controls.

function createPlayer(world) {
  return {
    x: world.spawn.x, y: world.spawn.y,
    vx: 0, vy: 0,
    facing: 1, // -1 left, 1 right; aim angle stored separately
    aim: 0,
    health: MAX_HEALTH,
    hunger: MAX_HUNGER,
    warmth: MAX_WARMTH,
    stamina: 100,
    swing: 0, swingCd: 0,
    hurtFlash: 0,
    moving: false,
    sprinting: false,
    hasTorch: false,
    hasSpear: false,
    selected: 0,
    // 8 hotbar slots, each {id, n} or null
    slots: [null, null, null, null, null, null, null, null],
    steps: 0,
  };
}

function playerCount(p, id) {
  let n = 0;
  for (const s of p.slots) if (s && s.id === id) n += s.n;
  return n;
}

function playerAdd(p, id, n) {
  n = n || 1;
  for (const s of p.slots) {
    if (s && s.id === id && s.n < STACK_MAX) {
      const room = STACK_MAX - s.n;
      const take = Math.min(room, n);
      s.n += take; n -= take;
      if (n <= 0) return true;
    }
  }
  for (let i = 0; i < p.slots.length; i++) {
    if (!p.slots[i]) {
      const take = Math.min(STACK_MAX, n);
      p.slots[i] = { id, n: take };
      n -= take;
      if (n <= 0) return true;
    }
  }
  return n <= 0; // false when the pack was full
}

function playerTake(p, id, n) {
  let need = n;
  for (let i = 0; i < p.slots.length && need > 0; i++) {
    const s = p.slots[i];
    if (s && s.id === id) {
      const take = Math.min(s.n, need);
      s.n -= take; need -= take;
      if (s.n <= 0) p.slots[i] = null;
    }
  }
  return need <= 0;
}

function playerCanAfford(p, cost) {
  for (const id in cost) if (playerCount(p, id) < cost[id]) return false;
  return true;
}

function playerPay(p, cost) {
  for (const id in cost) playerTake(p, id, cost[id]);
}

function selectedItem(p) {
  return p.slots[p.selected];
}

function playerEatSelected(p, game) {
  const s = selectedItem(p);
  if (!s) return;
  const def = ITEMS[s.id];
  if (!def || !def.edible) { game.toast(def ? def.name + ' is not food.' : 'Nothing to eat.'); return; }
  playerTake(p, s.id, 1);
  p.hunger = clamp(p.hunger + def.food, 0, MAX_HUNGER);
  if (def.risky && game.rng() < 0.25) {
    p.health = clamp(p.health - 6, 0, MAX_HEALTH);
    game.toast('That raw meat did not agree with you. Cook it next time.');
    AudioSys.hurt();
  } else {
    game.toast('Ate ' + def.name + ' (+' + def.food + ' hunger).');
    AudioSys.eat();
  }
}

function playerUseBandage(p, game) {
  if (playerCount(p, 'bandage') <= 0) return false;
  if (p.health >= MAX_HEALTH) { game.toast('Already at full health.'); return false; }
  playerTake(p, 'bandage', 1);
  p.health = clamp(p.health + 25, 0, MAX_HEALTH);
  game.toast('Bandaged up. (+25 health)');
  AudioSys.eat();
  return true;
}

// One swing: chop / mine / gather the nearest node, or strike the nearest wolf.
function playerSwing(p, game) {
  if (p.swingCd > 0) return;
  p.swingCd = SWING_COOLDOWN;
  p.swing = SWING_SECONDS;
  const ax = p.x + Math.cos(p.aim) * (PLAYER_RADIUS + 18);
  const ay = p.y + Math.sin(p.aim) * (PLAYER_RADIUS + 18);

  const wolf = nearestWolf(game, ax, ay, REACH + 26);
  if (wolf) {
    const dmg = p.hasSpear ? 22 : 10;
    wolf.hp -= dmg;
    wolf.flash = 0.15;
    wolf.x += Math.cos(p.aim) * 26;
    wolf.y += Math.sin(p.aim) * 26;
    game.burst(wolf.x, wolf.y, '#e8e0cc', 8);
    AudioSys.wolfHit();
    if (wolf.hp <= 0) {
      game.killWolf(wolf);
    } else {
      wolf.state = 'chase'; // poking a wolf makes it angry
    }
    return;
  }

  const node = nearestNode(game.world, ax, ay, REACH + 20);
  if (!node) {
    AudioSys.noise(0.05, 0.06, 800); // whoosh, hit nothing
    return;
  }
  node.hp -= 1;
  const y = nodeYield(node.kind);
  game.burst(node.x, node.y - 10, y.item === 'wood' ? '#8a5a2b' : y.item === 'stone' ? '#9a9a9a' : '#d94f6a', 7);
  AudioSys.chop();
  if (node.hp <= 0) {
    playerAdd(p, y.item, y.n);
    game.gatheredCount += y.n;
    game.toast('Gathered ' + y.n + ' ' + ITEMS[y.item].name + '.');
    AudioSys.pickup();
    const idx = game.world.nodes.indexOf(node);
    if (idx >= 0) game.world.nodes.splice(idx, 1);
  }
}

function updatePlayer(p, game, dt) {
  const mv = Input.moveVector();
  p.sprinting = (Input.down('ShiftLeft') || Input.down('ShiftRight')) && p.stamina > 2 && (mv.x !== 0 || mv.y !== 0);
  const speed = PLAYER_SPEED * (p.sprinting ? 1.45 : 1);
  p.moving = mv.x !== 0 || mv.y !== 0;
  if (p.moving) {
    p.x += mv.x * speed * dt;
    p.y += mv.y * speed * dt;
    const fixed = collideWorld(game.world, p.x, p.y, PLAYER_RADIUS);
    p.x = fixed.x; p.y = fixed.y;
    p.steps += dt * speed * 0.02;
    p.stamina = clamp(p.stamina - (p.sprinting ? 14 : 2) * dt, 0, 100);
  } else {
    p.stamina = clamp(p.stamina + 12 * dt, 0, 100);
  }

  // Aim follows the mouse.
  const cam = game.camera;
  const wx = Input.mouseX + cam.x, wy = Input.mouseY + cam.y;
  p.aim = angleTo(p.x, p.y, wx, wy);
  p.facing = Math.cos(p.aim) >= 0 ? 1 : -1;

  if (p.swing > 0) p.swing -= dt;
  if (p.swingCd > 0) p.swingCd -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;

  // Needs tick.
  const drain = p.sprinting ? HUNGER_SPRINT_DRAIN : HUNGER_DRAIN;
  p.hunger = clamp(p.hunger - drain * dt, 0, MAX_HUNGER);
  if (p.hunger <= 0) p.health = clamp(p.health - STARVE_DAMAGE * dt, 0, MAX_HEALTH);

  const nearFire = nearestStructure(game.world, p.x, p.y, 150, 'campfire');
  const night = game.isNight();
  if (night && !nearFire) p.warmth = clamp(p.warmth - WARMTH_NIGHT_DRAIN * dt, 0, MAX_WARMTH);
  else if (nearFire) p.warmth = clamp(p.warmth + WARMTH_FIRE_RECOVER * dt, 0, MAX_WARMTH);
  else p.warmth = clamp(p.warmth + 1.2 * dt, 0, MAX_WARMTH);
  if (p.warmth <= 0) p.health = clamp(p.health - WARMTH_COLD_DAMAGE * dt, 0, MAX_HEALTH);

  // Slot switching.
  const wheel = Input.consumeWheel();
  if (wheel !== 0) {
    p.selected = (p.selected + (wheel > 0 ? 1 : INVENTORY_SLOTS - 1)) % INVENTORY_SLOTS;
    AudioSys.click();
  }
  for (let i = 0; i < INVENTORY_SLOTS; i++) {
    if (Input.pressed('Digit' + (i + 1))) { p.selected = i; AudioSys.click(); }
  }

  // Click = swing. E = gather by hand / interact. Q = eat selected. B = craft menu.
  if (Input.consumeClick()) playerSwing(p, game);
  if (Input.pressed('KeyE')) {
    const node = nearestNode(game.world, p.x, p.y, REACH + 26, ['bush', 'mushroom', 'flower']);
    if (node) {
      const y = nodeYield(node.kind);
      playerAdd(p, y.item, y.n);
      game.gatheredCount += y.n;
      game.burst(node.x, node.y - 8, '#d94f6a', 8);
      game.toast('Picked ' + y.n + ' ' + ITEMS[y.item].name + '.');
      AudioSys.pickup();
      const idx = game.world.nodes.indexOf(node);
      if (idx >= 0) game.world.nodes.splice(idx, 1);
    } else {
      const shelter = nearestStructure(game.world, p.x, p.y, 70, 'shelter');
      if (shelter && game.isDawn()) {
        p.health = clamp(p.health + 40, 0, MAX_HEALTH);
        game.toast('You slept in your shelter. (+40 health)');
        AudioSys.dawn();
      } else {
        playerSwing(p, game);
      }
    }
  }
  if (Input.pressed('KeyQ')) playerEatSelected(p, game);
  if (Input.pressed('KeyB') || Input.pressed('KeyC')) {
    game.craftOpen = !game.craftOpen;
    AudioSys.click();
  }
  if (Input.pressed('KeyM')) { AudioSys.muted = !AudioSys.muted; game.toast(AudioSys.muted ? 'Sound off.' : 'Sound on.'); }
}
