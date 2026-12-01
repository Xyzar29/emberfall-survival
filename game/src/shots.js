// Emberfall: staged screenshot scenes for the maker's own captures.
// One clear job: arrange the same live game into a scene that shows it at its best.
// Every shot is the real game running — same world, same HUD, same code paths —
// with the clock, the pack and the camp set so one glance shows the whole game.

function applyShot(game, name) {
  const p = game.player;
  const w = game.world;
  // Start every shot from a clean, stocked camp so the scene reads instantly.
  game.craftOpen = false;
  game.toasts = [];
  p.slots = [null, null, null, null, null, null, null, null];
  p.health = 86;
  p.hunger = 74;
  p.warmth = 92;
  p.selected = 0;
  game.creatures = [];
  w.structures = [];

  function stockPack() {
    playerAdd(p, 'wood', 14);
    playerAdd(p, 'stone', 9);
    playerAdd(p, 'berry', 8);
    playerAdd(p, 'fiber', 6);
    playerAdd(p, 'mushroom', 3);
    playerAdd(p, 'cooked', 2);
    playerAdd(p, 'spear', 1);
    p.hasSpear = true;
  }

  function buildCamp(x, y) {
    const fire = addStructure(w, 'campfire', x, y);
    fire.fuel = 100; fire.lit = true;
    addStructure(w, 'shelter', x + 96, y + 30);
    addStructure(w, 'torch', x - 70, y - 40);
    return fire;
  }

  function placeNearby(kind, dx, dy) {
    const c = kind === 'wolf' ? createWolf(game, p.x + dx, p.y + dy)
      : kind === 'deer' ? createDeer(game, p.x + dx, p.y + dy)
      : createRabbit(game, p.x + dx, p.y + dy);
    c.state = kind === 'wolf' ? 'chase' : 'graze';
    game.creatures.push(c);
    return c;
  }

  if (name === 'day') {
    // Cover: bright morning, camp built, pack full, deer grazing, wolf far off.
    game.day = 2;
    game.timeOfDay = 0.18;
    game.rain = 0;
    stockPack();
    buildCamp(p.x + 90, p.y + 60);
    placeNearby('deer', 260, -80);
    placeNearby('rabbit', -220, 120);
    placeNearby('deer', -300, -160);
    const wolf = placeNearby('wolf', 420, 200);
    wolf.state = 'wander';
    game.toast('Day 2 — camp built, pack full, the Vale is quiet... for now.');
    game.updateCamera(true);
  } else if (name === 'night') {
    // Night: firelight, wolves closing in with glowing eyes, torches lit.
    game.day = 3;
    game.timeOfDay = 0.78;
    game.rain = 0;
    stockPack();
    p.hasTorch = true;
    p.selected = 6; // the spear
    const fire = buildCamp(p.x + 70, p.y + 40);
    fire.fuel = 100;
    // Wolves close in from ~300px: visible with glowing eyes, not yet biting.
    placeNearby('wolf', 300, -90);
    placeNearby('wolf', 330, 130);
    placeNearby('wolf', -310, 170);
    p.health = 71;
    p.hunger = 52;
    p.warmth = 68;
    game.toast('Night 3 — wolves! Stay by the fire!');
    game.updateCamera(true);
  } else if (name === 'craft') {
    // Dusk: the craft menu open over a stocked camp, wolf silhouette at the edge.
    game.day = 2;
    game.timeOfDay = 0.52;
    game.rain = 0;
    stockPack();
    buildCamp(p.x + 80, p.y + 70);
    placeNearby('deer', 300, 40);
    const wolf = placeNearby('wolf', 430, -140);
    wolf.state = 'wander';
    game.craftOpen = true;
    game.toast('Dusk — craft before dark. The campfire needs wood.');
    game.updateCamera(true);
  } else if (name === 'gather') {
    // Morning: mid-swing at a tree, chips flying, berries and stone close by.
    game.day = 1;
    game.timeOfDay = 0.28;
    game.rain = 0;
    stockPack();
    p.selected = 0;
    // Put a tree right in front of the player and start a swing at it.
    const tx = p.x + 46, ty = p.y - 8;
    w.nodes.push({ kind: 'tree', x: tx, y: ty, hp: 2, maxHp: 3, phase: 1.2 });
    w.nodes.push({ kind: 'bush', x: p.x - 120, y: p.y + 90, hp: 2, maxHp: 2, phase: 0.4 });
    w.nodes.push({ kind: 'rock', x: p.x + 150, y: p.y + 130, hp: 4, maxHp: 4, phase: 2.1 });
    p.aim = angleTo(p.x, p.y, tx, ty);
    p.swing = SWING_SECONDS * 0.7;
    p.swingCd = 0.2;
    game.burst(tx, ty - 10, '#8a5a2b', 10);
    placeNearby('rabbit', 260, -120);
    game.toast('Chop trees, mine stone, pick berries — everything becomes something.');
    game.updateCamera(true);
  } else {
    game.toast('Unknown shot: ' + name);
  }
}
