// Emberfall: crafting — recipes, the craft menu, and what a build places.
// One clear job: turn gathered resources into tools, shelter and fire.

function recipeAvailable(game, recipe) {
  if (!playerCanAfford(game.player, recipe.cost)) return false;
  if (recipe.needsFire) {
    const fire = nearestStructure(game.world, game.player.x, game.player.y, 170, 'campfire');
    if (!fire) return false;
  }
  return true;
}

function craftRecipe(game, recipe) {
  if (!recipeAvailable(game, recipe)) {
    if (recipe.needsFire) game.toast('You need to stand by a campfire to cook.');
    else game.toast('Not enough resources for ' + recipe.name + '.');
    return false;
  }
  playerPay(game.player, recipe.cost);
  const p = game.player;
  if (recipe.id === 'campfire') {
    const a = p.aim;
    const x = p.x + Math.cos(a) * 52, y = p.y + Math.sin(a) * 52;
    addStructure(game.world, 'campfire', clamp(x, 60, (WORLD_W - 1) * TILE), clamp(y, 60, (WORLD_H - 1) * TILE));
    game.toast('Campfire built! Warmth, light and cooking.');
    AudioSys.fire();
  } else if (recipe.id === 'shelter') {
    const a = p.aim;
    const x = p.x + Math.cos(a) * 64, y = p.y + Math.sin(a) * 64;
    addStructure(game.world, 'shelter', clamp(x, 70, (WORLD_W - 1) * TILE), clamp(y, 70, (WORLD_H - 1) * TILE));
    game.toast('Shelter built! Rest here at dawn to heal.');
  } else if (recipe.id === 'torch') {
    playerAdd(p, 'torch', 1);
    p.hasTorch = true;
    game.toast('Torch crafted. The night feels a little smaller.');
  } else if (recipe.id === 'spear') {
    playerAdd(p, 'spear', 1);
    p.hasSpear = true;
    game.toast('Spear crafted. Longer reach, harder hits.');
  } else if (recipe.id === 'bandage') {
    playerAdd(p, 'bandage', 1);
    game.toast('Bandage crafted. Press Q on it... no — click it in your pack to use.');
  } else if (recipe.id === 'cooked') {
    playerAdd(p, 'cooked', 1);
    game.toast('Roast meat, hot off the fire. (+34 hunger)');
  }
  AudioSys.craft();
  game.burst(p.x, p.y - 14, '#ffd27a', 12);
  return true;
}

// Click handling for the craft menu overlay. Returns true when a click landed on it.
function craftMenuClick(game, mx, my) {
  if (!game.craftOpen) return false;
  const panel = craftPanelRect();
  if (mx < panel.x || mx > panel.x + panel.w || my < panel.y || my > panel.y + panel.h) return false;
  const rowH = 62;
  for (let i = 0; i < RECIPES.length; i++) {
    const ry = panel.y + 52 + i * rowH;
    if (my >= ry && my <= ry + rowH - 8) {
      craftRecipe(game, RECIPES[i]);
      return true;
    }
  }
  return true; // clicked inside the panel but not on a row: swallow it
}

function craftPanelRect() {
  const w = 460, h = 52 + RECIPES.length * 62 + 16;
  return { x: (VIEW_W - w) / 2, y: 92, w, h };
}

function recipeCostText(recipe) {
  return Object.keys(recipe.cost).map((id) => costCount(recipe, id) + ' ' + ITEMS[id].name).join(' + ');
}

function costCount(recipe, id) { return recipe.cost[id]; }
