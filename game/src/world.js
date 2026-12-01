// Emberfall: the valley itself — terrain, resource nodes, built structures.
// One clear job: build a seeded world and answer "what is here, can I walk here".

// Terrain kinds: 0 grass, 1 meadow, 2 forest floor, 3 dirt path, 4 sand, 5 water.
function generateWorld(seed) {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const shade = new Float32Array(WORLD_W * WORLD_H);
  const nodes = []; // {kind:'tree'|'rock'|'bush'|'mushroom'|'flower', x, y, hp, maxHp, phase}
  const structures = []; // {kind:'campfire'|'shelter'|'torch', x, y, lit, fuel}

  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const i = y * WORLD_W + x;
      const moist = fbm(x * 0.045, y * 0.045, seed + 7, 3);
      const rough = fbm(x * 0.11, y * 0.11, seed + 31, 2);
      const lake = fbm(x * 0.03 + 40, y * 0.03 + 40, seed + 77, 3);
      let t = 0;
      if (lake < 0.34) t = 5; // the lake, south-west
      else if (lake < 0.38) t = 4; // sandy shore
      else if (moist > 0.62) t = 2; // deep forest floor
      else if (moist > 0.52 && rough > 0.55) t = 1; // sunny meadow
      else t = 0;
      tiles[i] = t;
      shade[i] = rough;
    }
  }
  // A dirt path winds from the spawn clearing to the lake.
  const spawnTile = pickSpawnTile(tiles);
  for (let s = 0; s <= 60; s++) {
    const px = Math.floor(spawnTile.x + Math.sin(s * 0.16) * 8 - s * 0.42);
    const py = Math.floor(spawnTile.y + s * 0.28);
    if (px >= 1 && px < WORLD_W - 1 && py >= 1 && py < WORLD_H - 1) {
      tiles[py * WORLD_W + px] = 3;
      tiles[py * WORLD_W + px + 1] = 3;
    }
  }

  function nodeOk(x, y) {
    if (x < 2 || y < 2 || x >= WORLD_W - 2 || y >= WORLD_H - 2) return false;
    const t = tiles[y * WORLD_W + x];
    if (t === 5 || t === 4) return false;
    for (const n of nodes) if (dist(n.x, n.y, x * TILE + 16, y * TILE + 16) < 46) return false;
    return true;
  }

  // Scatter resource nodes by terrain.
  for (let y = 2; y < WORLD_H - 2; y++) {
    for (let x = 2; x < WORLD_W - 2; x++) {
      const t = tiles[y * WORLD_W + x];
      if (t === 5 || t === 4) continue;
      const r = rng();
      const cx = x * TILE + 16, cy = y * TILE + 16;
      if (t === 2 && r < 0.16 && nodeOk(x, y)) nodes.push({ kind: 'tree', x: cx, y: cy, hp: 3, maxHp: 3, phase: rng() * 6.28 });
      else if (t === 0 && r < 0.055 && nodeOk(x, y)) nodes.push({ kind: 'tree', x: cx, y: cy, hp: 3, maxHp: 3, phase: rng() * 6.28 });
      else if (r < 0.028 && nodeOk(x, y)) nodes.push({ kind: 'rock', x: cx, y: cy, hp: 4, maxHp: 4, phase: rng() * 6.28 });
      else if (t !== 2 && r < 0.045 && nodeOk(x, y)) nodes.push({ kind: 'bush', x: cx, y: cy, hp: 2, maxHp: 2, phase: rng() * 6.28 });
      else if (t === 2 && r < 0.05 && nodeOk(x, y)) nodes.push({ kind: 'mushroom', x: cx, y: cy, hp: 1, maxHp: 1, phase: rng() * 6.28 });
      else if (t === 1 && r < 0.06 && nodeOk(x, y)) nodes.push({ kind: 'flower', x: cx, y: cy, hp: 1, maxHp: 1, phase: rng() * 6.28 });
    }
  }

  const spawn = { x: spawnTile.x * TILE + 16, y: spawnTile.y * TILE + 16 };
  return { seed, tiles, shade, nodes, structures, spawn, rng };
}

// Spawn in a forest clearing near the middle of the map, not on the lakeshore:
// a forest-floor tile with walkable neighbours, else plain grass.
function pickSpawnTile(tiles) {
  let best = { x: 32, y: 28 }, bestScore = -1;
  for (let y = 14; y < 44; y++) {
    for (let x = 14; x < 50; x++) {
      const t = tiles[y * WORLD_W + x];
      if (t !== 2 && t !== 0) continue;
      let open = 0;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const tt = tiles[(y + dy) * WORLD_W + (x + dx)];
          if (tt !== 5) open++;
        }
      }
      const score = open * 2 + (t === 2 ? 6 : 0) - (Math.abs(x - 32) + Math.abs(y - 28)) * 0.3;
      if (score > bestScore) { bestScore = score; best = { x, y }; }
    }
  }
  return best;
}

function tileAt(world, px, py) {
  const tx = Math.floor(px / TILE), ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return 5;
  return world.tiles[ty * WORLD_W + tx];
}

function isWalkable(world, px, py) {
  return tileAt(world, px, py) !== 5;
}

// Circle vs water + world edge: returns a corrected position.
function collideWorld(world, x, y, radius) {
  const nx = clamp(x, TILE + radius, (WORLD_W - 1) * TILE - radius);
  const ny = clamp(y, TILE + radius, (WORLD_H - 1) * TILE - radius);
  if (isWalkable(world, nx, ny)) return { x: nx, y: ny };
  if (isWalkable(world, x, ny)) return { x, y: ny };
  if (isWalkable(world, nx, y)) return { x: nx, y };
  return { x, y };
}

function nearestNode(world, x, y, maxDist, kinds) {
  let best = null, bestD = maxDist;
  for (const n of world.nodes) {
    if (kinds && !kinds.includes(n.kind)) continue;
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) { bestD = d; best = n; }
  }
  return best;
}

function nearestStructure(world, x, y, maxDist, kind) {
  let best = null, bestD = maxDist;
  for (const s of world.structures) {
    if (kind && s.kind !== kind) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) { bestD = d; best = s; }
  }
  return best;
}

function nodeYield(kind) {
  if (kind === 'tree') return { item: 'wood', n: 2 };
  if (kind === 'rock') return { item: 'stone', n: 2 };
  if (kind === 'bush') return { item: 'berry', n: 3 };
  if (kind === 'mushroom') return { item: 'mushroom', n: 2 };
  if (kind === 'flower') return { item: 'fiber', n: 2 };
  return { item: 'wood', n: 1 };
}

function addStructure(world, kind, x, y) {
  const s = { kind, x, y, lit: kind !== 'shelter', fuel: 100 };
  world.structures.push(s);
  return s;
}
