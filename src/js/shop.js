// The shop: what's for sale, what you own and what you have on. Money comes from goals (see goals.js)
export const SHOP = [
  ['board', 'Snowboards', [
    { id: 'b0', name: 'All-mountain', text: 'The one you started on. Good at everything', cost: 0, col: [0xd9961c, 0x1b2a33, 0x20262b], pat: 0, shape: {}, ride: null },
    { id: 'b1', name: 'Drifter powder board', text: 'Long and wide with a swallow tail. Floats through deep snow, a little loose on groomed', cost: 400, col: [0x1f7f8c, 0xf0e6cf, 0xe2674a], pat: 1, shape: { half: .85, wide: 1.13, tail: 1 }, ride: { deep: .70, grip: .95 } },
    { id: 'b2', name: 'Railway carver', text: 'Long and slim. Skids less in hard turns on groomed snow, sinks more in powder', cost: 400, col: [0xe9ecec, 0xc22a22, 0x14181c], pat: 2, shape: { half: .87, wide: .92 }, ride: { grip: 1.14, bite: 1.2, deep: 1.10 } },
    { id: 'b3', name: 'Popcorn park twin', text: 'Short and springy. Higher jumps and quicker spins', cost: 400, col: [0xf3c62f, 0xd8408c, 0x2a2f7a], pat: 3, shape: { half: .74, wide: 1 }, ride: { pop: 1.17, spin: 1.15 } },
    { id: 'b4', name: 'Black Ice race board', text: 'The fastest base on the mountain. Less spring for jumps', cost: 500, col: [0x0e1114, 0x47c7f0, 0x47c7f0], pat: 4, shape: { half: .84, wide: .96 }, ride: { drag: .88, glide: .85, pop: .90 } },
    { id: 'b5', name: 'Aurora night board', text: 'Glows along its length after dark. Quick, grippy and good in powder', cost: 1500, col: [0x12203a, 0x25e0a0, 0x7a5cff], pat: 5, shape: { half: .82, wide: 1.02 }, ride: { grip: 1.08, deep: .85, glide: .93, drag: .95 } },
    { id: 'b6', name: 'Gold leaf', text: 'The best board on the mountain, and it knows it', cost: 3000, col: [0xd9a62c, 0xf6dc8a, 0x7a5310], pat: 6, shape: { half: .83, wide: 1.03 }, ride: { grip: 1.12, bite: 1.15, deep: .78, glide: .85, drag: .90, pop: 1.08, spin: 1.08 } }]],
  ['jacket', 'Jackets', [
    { id: 'j0', name: 'Amber shell', text: 'The one you started in', cost: 0, col: [0xd9961c, 0x1f2d38, 0xffffff], pat: 0 },
    { id: 'j1', name: 'Blue chest-stripe', text: 'Navy with cream and red bands', cost: 150, col: [0x1d3f73, 0x14253d, 0xefe6d2], pat: 1 },
    { id: 'j2', name: 'Lumber plaid', text: 'Red and black flannel check', cost: 200, col: [0xb3261e, 0x17191b, 0x17191b], pat: 2 },
    { id: 'j3', name: 'Forest camo', text: 'Greens and browns', cost: 250, col: [0x56633a, 0x20261a, 0x2f3a22], pat: 3 },
    { id: 'j4', name: 'Retro one-season wonder', text: 'Pink, teal and yellow blocks', cost: 300, col: [0xe0457f, 0x2b1f56, 0x19a6a0], pat: 4 },
    { id: 'j5', name: 'Firefly', text: 'Black, with bands that light up at night', cost: 900, col: [0x15191d, 0x0c0f12, 0xff8a1f], pat: 5 },
    { id: 'j6', name: 'Sasquatch brown', text: 'Dark and shaggy. From a distance, people may run', cost: 1800, col: [0x4a2f1b, 0x2a1a10, 0x6d4a2c], pat: 6 }]],
  ['pants', 'Pants', [
    { id: 'p0', name: 'Slate', text: 'The pair you started in', cost: 0, col: [0x2b3640, 0x111111, 0xffffff], pat: 0 },
    { id: 'p1', name: 'Sand', text: 'Plain and light', cost: 75, col: [0xb59f74, 0x3b3222, 0xffffff], pat: 0 },
    { id: 'p2', name: 'Signal red', text: 'Easy to spot in the trees', cost: 100, col: [0xb3281f, 0x1b1112, 0xffffff], pat: 0 },
    { id: 'p3', name: 'Snow camo', text: 'White and grey', cost: 150, col: [0xc9d0d4, 0x2a3036, 0x6d7880], pat: 3 }]],
  ['head', 'Headwear', [
    { id: 'h0', name: 'White helmet', text: 'The one you started in', cost: 0, col: [0xd8dcdc] },
    { id: 'h1', name: 'Black helmet', text: 'Matte black', cost: 75, col: [0x15181b] },
    { id: 'h2', name: 'Bobble hat', text: 'Knitted, with a very large bobble', cost: 125, col: [0xc22f2a, 0xf1e9d8], kind: 'hat' },
    { id: 'h3', name: 'Mohawk helmet', text: 'Black with a tall pink crest', cost: 200, col: [0x15181b, 0xec3f8b], kind: 'crest' },
    { id: 'h4', name: 'Searchlight helmet', text: 'White, with a headlamp that reaches twice as far at night', cost: 600, col: [0xf2f2ee], lamp: 2.2 }]],
  ['sled', 'Snowmobile paint', [
    { id: 's0', name: 'Red', text: 'As delivered', cost: 0, col: [0xc4271f] },
    { id: 's1', name: 'Lime', text: 'Painted on every snowmobile', cost: 150, col: [0x86c41c] },
    { id: 's2', name: 'Ice blue', text: 'Painted on every snowmobile', cost: 150, col: [0x2b93d1] },
    { id: 's3', name: 'Gold', text: 'Every last one of them', cost: 1000, col: [0xd8a020] }]],
  ['cat', 'Groomer paint', [
    { id: 'c0', name: 'Red', text: 'As delivered', cost: 0, col: [0xb81f1a] },
    { id: 'c1', name: 'Digger yellow', text: 'Painted on every groomer', cost: 200, col: [0xeba70f] },
    { id: 'c2', name: 'Midnight purple', text: 'Painted on every groomer', cost: 250, col: [0x46278c] },
    { id: 'c3', name: 'Hot pink', text: 'You can see it from the valley', cost: 1000, col: [0xe0357f] }]],
];
export const ITEMS = SHOP.flatMap(([slot, , list]) => list.map(i => ({ slot, ...i })));
const BY = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export class Wardrobe {
  constructor(load, save, purse) { let d = {}; try { d = JSON.parse(load() || '{}') || {}; } catch {} this.save = save; this.purse = purse;
    this.owned = new Set([...ITEMS.filter(i => !i.cost).map(i => i.id), ...(Array.isArray(d.owned) ? d.owned : []).filter(id => BY[id])]); this.on = {}; for (const [slot, , list] of SHOP) { const id = d.on?.[slot]; this.on[slot] = BY[id]?.slot === slot && this.owned.has(id) ? id : list[0].id; } }
  // What each slot looks like, with one item swapped in to try
  look(tryId) { const o = {}; for (const s in this.on) o[s] = BY[this.on[s]]; if (BY[tryId]) o[BY[tryId].slot] = BY[tryId]; return o; }
  store() { this.save(JSON.stringify({ owned: [...this.owned], on: this.on })); }
  // Buy it if you don't have it, then put it on. Returns 'bought', 'on' or null if you can't afford it
  take(id) { const i = BY[id]; if (!i) return null; let out = 'on'; if (!this.owned.has(id)) { if (!this.purse.spend(i.cost)) return null; this.owned.add(id); out = 'bought'; } this.on[i.slot] = id; this.store(); return out; }
}
