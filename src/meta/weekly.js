// ============================================================================
// WEEKLY PASS
//
// Ten levels a week (Monday to Sunday, local time), done in order: only the
// current level's task counts, and the next one opens when it is done.
//
// Each level's task is a goal ("win N games", "win N in a row", "draw N
// cards"...), a count, and for battle goals up to three twists: deck rules
// ("no Epic cards", "no creatures of 60 HP") and win conditions ("win 3-0").
// Every goal and twist has difficulty points. A twist that limits cards is
// scored from the player's own collection (how much of it the rule takes
// away), and each level has a fixed band of points, so a level is about as
// hard every week while its task keeps changing. Deck rules are only kept when
// the player's own cards can make a legal deck under them (AutoTeam).
//
// Variety: no twist family twice in a week, and a level avoids the families it
// had in the last two weeks.
//
// The pass is made the first time it's looked at in a week, for this player
// (their unlocked sets and cards), and saved. Rewards wait to be claimed and
// need room under the credit cap; an unclaimed reward survives the week.
//
// Streaks: a loss with a deck that follows the rules breaks it, a draw keeps
// it, and a game with a deck that doesn't follow them doesn't count at all.
// Every game counts: AI, raids, daily challenges, online and auto teams.
// ============================================================================

const WEEKLY_LEVELS = 10;

/** Fixed rewards per level (index 0 = level 1). card: 'rare' | 'promo' | 'epic'. */
const WEEKLY_REWARDS = [
    { credits: 1, gems: 0 },
    { credits: 1, gems: 0 },
    { credits: 2, gems: 0 },
    { credits: 2, gems: 0 },
    { credits: 2, gems: 1 },
    { credits: 3, gems: 0 },
    { credits: 3, gems: 1 },
    { credits: 3, gems: 1, card: 'rare' },
    { credits: 3, gems: 1, card: 'promo' },
    { credits: 5, gems: 2, card: 'epic' }
];

/** Difficulty points band per level, and how many twists a battle task may have. */
const WEEKLY_BANDS = [
    { min: 2, max: 3, twists: [0, 0] },
    { min: 3, max: 4, twists: [0, 0] },
    { min: 4, max: 6, twists: [0, 1] },
    { min: 6, max: 8, twists: [1, 1] },
    { min: 8, max: 10, twists: [1, 2] },
    { min: 10, max: 12, twists: [1, 2] },
    { min: 12, max: 14, twists: [1, 3] },
    { min: 14, max: 17, twists: [1, 3] },
    { min: 17, max: 20, twists: [1, 3] },
    { min: 20, max: 24, twists: [2, 3] }
];

/** The Monday that starts the week of `d`, as a day key. */
function weekKey(d = new Date()) {
    const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
    return dayKey(m);
}

/** "3 days, 04:12 left" until next Monday 00:00. */
function weeklyTimeLeft(now = new Date()) {
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    next.setDate(next.getDate() + (7 - ((next.getDay() + 6) % 7)));
    const mins = Math.max(0, Math.floor((next - now) / 60000));
    const days = Math.floor(mins / 1440), hh = Math.floor((mins % 1440) / 60), mm = mins % 60;
    return `${days} day${days === 1 ? '' : 's'}, ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} left`;
}

// ---------------------------------------------------------------------------
// Card tags, read from the card texts
// ---------------------------------------------------------------------------

function weeklyTexts(card) {
    const parts = isCreature(card) ? ['move1', 'move2', 'ability'] : ['item', 'accessory', 'arena'];
    if (typeof cardText !== 'function') return '';   // pages without the card texts (test-ui.html)
    return parts.map(p => cardText(card.id, p)).join(' ');
}

const WEEKLY_TAG_TESTS = {
    chance: t => /\b(flip|coin|coins|dice|die|roll)\b/i.test(t),
    heal: t => /\bheal/i.test(t),
    // Makes you draw extra cards (not a move that takes a card from the deck or discard pile).
    // Sentences where your opponent is the one drawing (Disruptor) don't count.
    // ("Each time you draw a card, ..." reacts to drawing, it doesn't draw: Verdant Laurel.)
    draw: t => t.split(/(?<=\.)\s+/).some(s => /\bdraws?\b/i.test(s) && !/opponent/i.test(s) && !/each time you draw/i.test(s)),
    // Anything to do with your discard pile: cards from it, counts of it, or discarding cards into it.
    // Gives extra energy beyond the turn's one: attaches, gains or adds energy.
    // Not moving energy around, not reacting to an attachment, not limits.
    energy: t => t.split(/(?<=\.)\s+/).some(s =>
        /remove an energy attached to your opponent.*attach it to/i.test(s) ||   // takes one (Thornaria)
        (/\b(attach|attaches|gains?|adds?)\b[^.]*\benergy\b|attach \d+ more/i.test(s) &&
            !/\bmove|can't|cannot|next energy|every time you attach|each time energy is attached|for (each|any)[^.]*energy attached|discard (\d+ |all |any |a |a random )?(random )?energy/i.test(s))),
    // Your own discard pile only: not the opponent's, and not discarding energy
    // or an accessory discarding itself.
    discard: t => t.split(/(?<=\.)\s+/).some(s =>
        /your discard pile|both discard piles/i.test(s) || (/discard pile/i.test(s) && !/opponent/i.test(s)) ||
        // Discarding cards (from the hand, the bench, the top of the deck) into it.
        (/\bdiscard(s|ed)?\b/i.test(s) && !/energy|opponent/i.test(s) && !/discard this card|then discard it/i.test(s) &&
            /hand|bench|cards?\b|Victory Peer|the rest|creature/i.test(s))),
    status: t => /\b(Hallucination|Flux|Lock|Hex|Rust)\b/.test(t),
    recoil: t => /this creature (takes|is left|loses|deals \d+ damage to itself)|damage to itself|to each of your benched|damages all your benched|your benched creatures by|self-damage/i.test(t)
};

const WeeklyTags = {
    _cache: new Map(),
    of(card) {
        if (!card) return {};
        let t = this._cache.get(card.id);
        if (!t) {
            const text = weeklyTexts(card);
            t = {};
            for (const [k, test] of Object.entries(WEEKLY_TAG_TESTS)) t[k] = test(text);
            this._cache.set(card.id, t);
        }
        return t;
    },
    has(card, tag) { return !!this.of(card)[tag]; }
};

// ---------------------------------------------------------------------------
// Twists. kind 'card' = a per-card rule (allows), 'deck' = a whole-deck rule
// (deckCheck), 'win' = how the game must be won. `family` keeps a week from
// repeating itself; `group` stops two twists that fight each other.
// Weights: 'card' twists are scored from the collection (weeklyCardWeight).
// ---------------------------------------------------------------------------

const creaturesOf = ids => ids.map(getCardData).filter(c => c && isCreature(c));
const setName = id => (setById(id) || { name: id }).name;
const setsLabel = ids => (ids.length > 1 ? `${ids.slice(0, -1).map(setName).join(', ')} and ${setName(ids[ids.length - 1])}` : setName(ids[0]));
const pickN = (rng, list, n) => rng.shuffle(list.slice()).slice(0, n);

const WEEKLY_TWISTS = {
    // --- sets -------------------------------------------------------------
    setCreatures: { kind: 'card', family: 'set', group: 'set',
        available: ctx => ctx.sets.length >= 2,
        make: (ctx, rng) => ({ sets: pickN(rng, ctx.sets, 1 + rng.int(Math.min(2, ctx.sets.length - 1))).sort((a, b) => setOrder(a) - setOrder(b)) }),
        label: r => `Creature cards only from ${setsLabel(r.sets)}`,
        allows: (r, c) => !isCreature(c) || r.sets.includes(c.set) },
    noSetItems: { kind: 'card', family: 'setItems', group: 'setItems',
        available: ctx => ctx.itemSets.length >= 2,
        make: (ctx, rng) => ({ set: rng.pick(ctx.itemSets) }),
        label: r => `No items or accessories from ${setName(r.set)}`,
        allows: (r, c) => isCreature(c) || c.set !== r.set },
    minFromSet: { kind: 'deck', family: 'setMin', group: 'set', weight: r => 0.15 + r.count * 0.03,
        available: ctx => ctx.sets.length >= 2,
        make: (ctx, rng) => ({ set: rng.pick(ctx.sets), count: rng.pick([8, 10, 12]) }),
        label: r => `At least ${r.count} cards from ${setName(r.set)}`,
        prefer: (r, c) => c.set === r.set,
        deckCheck: (r, ids) => (ids.filter(id => getCardData(id).set === r.set).length < r.count ? 'not enough cards from the set' : null) },
    threeSets: { kind: 'deck', family: 'setSpread', group: 'set', weight: () => 0.3,
        available: ctx => ctx.sets.length >= 3,
        make: () => ({}),
        label: () => 'Cards from at least 3 different sets',
        deckCheck: (r, ids) => (new Set(ids.map(id => getCardData(id).set)).size < 3 ? 'cards from fewer than 3 sets' : null) },
    // --- types and energy -------------------------------------------------
    majorityType: { kind: 'deck', family: 'type', group: 'type', weight: () => 0.45,
        make: (ctx, rng) => ({ type: rng.pick(ctx.types) }),
        label: r => `Most creature cards (at least 60%) are ${r.type}`,
        mainType: r => r.type,
        prefer: (r, c) => isCreature(c) && getCardType(c) === r.type,
        deckCheck: (r, ids) => { const cr = creaturesOf(ids); return cr.filter(c => getCardType(c) === r.type).length < Math.ceil(cr.length * 0.6) ? `fewer than 60% ${r.type}` : null; } },
    energyAtLeast: { kind: 'deck', family: 'energy', group: 'energy', weight: r => (r.count === 2 ? 0.25 : 0.55),
        make: (ctx, rng) => ({ count: rng.pick([2, 2, 3]) }),
        label: r => `Your creatures' moves need at least ${r.count} different energy types`,
        deckCheck: (r, ids) => (new Set(creaturesOf(ids).flatMap(c => [...energyTypesUsedBy(c)])).size < r.count ? 'too few energy types' : null) },
    energyOne: { kind: 'deck', family: 'energy', group: 'energy', weight: () => 0.2,
        make: () => ({}),
        label: () => "Your creatures' moves need only 1 energy type (plus Neutral)",
        deckCheck: (r, ids) => (new Set(creaturesOf(ids).flatMap(c => [...energyTypesUsedBy(c)])).size > 1 ? 'more than 1 energy type' : null) },
    threeTypes: { kind: 'deck', family: 'typeSpread', group: 'type', weight: () => 0.4,
        available: ctx => ctx.types.length >= 3,
        make: () => ({}),
        label: () => 'Creatures of at least 3 different types',
        deckCheck: (r, ids) => (new Set(creaturesOf(ids).map(getCardType)).size < 3 ? 'fewer than 3 types' : null) },
    noTypeCreatures: { kind: 'card', family: 'banType', group: 'type',
        available: ctx => ctx.types.length >= 3,
        make: (ctx, rng) => ({ type: rng.pick(ctx.types) }),
        label: r => `No ${r.type} creatures`,
        allows: (r, c) => !isCreature(c) || getCardType(c) !== r.type },
    // --- HP ---------------------------------------------------------------
    hpCap: { kind: 'card', family: 'hp', group: 'hp',
        make: (ctx, rng) => ({ hp: rng.pick([80, 90, 100, 110, 120]) }),
        label: r => `No creatures with ${r.hp} HP or more`,
        allows: (r, c) => !isCreature(c) || c.hp < r.hp },
    hpBanned: { kind: 'card', family: 'hpBan', group: 'hp',
        make: (ctx, rng) => ({ hps: pickN(rng, ctx.hpValues, rng.float() < 0.35 ? 2 : 1).sort((a, b) => a - b) }),
        label: r => `No creatures with exactly ${r.hps.join(' or ')} HP`,
        allows: (r, c) => !isCreature(c) || !r.hps.includes(c.hp) },
    bigCreatures: { kind: 'deck', family: 'hpMin', group: 'hp', weight: r => 0.2 + r.count * 0.08,
        make: (ctx, rng) => ({ count: rng.pick([3, 4]) }),
        label: r => `At least ${r.count} creature cards with 120 HP or more`,
        prefer: (r, c) => isCreature(c) && c.hp >= 120,
        deckCheck: (r, ids) => (creaturesOf(ids).filter(c => c.hp >= 120).length < r.count ? 'not enough 120+ HP creatures' : null) },
    // --- rarity -----------------------------------------------------------
    noEpic: { kind: 'card', family: 'rarity', group: 'rarity',
        make: () => ({}), label: () => 'No Epic cards', allows: (r, c) => c.rarity !== 4 },
    maxRare: { kind: 'deck', family: 'rarity', group: 'rarity', weight: r => (r.count <= 2 ? 0.45 : 0.3),
        make: (ctx, rng) => ({ count: rng.pick([2, 4]) }),
        label: r => `At most ${r.count} Rare or better cards`,
        cap: r => ({ test: c => !!c && c.rarity >= 3, max: r.count }),
        deckCheck: (r, ids) => (ids.filter(id => getCardData(id).rarity >= 3).length > r.count ? 'too many Rare cards' : null) },
    minCommon: { kind: 'deck', family: 'rarity', group: 'rarity', weight: r => 0.1 + r.count * 0.025,
        make: (ctx, rng) => ({ count: rng.pick([8, 10]) }),
        label: r => `At least ${r.count} Common cards`,
        prefer: (r, c) => c.rarity === 1,
        deckCheck: (r, ids) => (ids.filter(id => getCardData(id).rarity === 1).length < r.count ? 'not enough Commons' : null) },
    commonUncommon: { kind: 'card', family: 'rarity', group: 'rarity',
        make: () => ({}), label: () => 'Only Common and Uncommon cards', allows: (r, c) => c.rarity <= 2 },
    // --- mechanics --------------------------------------------------------
    noChance: { kind: 'card', family: 'chance', group: 'chance',
        make: () => ({}), label: () => 'No cards with coin flips or dice rolls (creatures, items or accessories)',
        allows: (r, c) => !WeeklyTags.has(c, 'chance') },
    noHealItems: { kind: 'card', family: 'heal', group: 'heal',
        make: () => ({}), label: () => 'No items or accessories that heal',
        allows: (r, c) => isCreature(c) || !WeeklyTags.has(c, 'heal') },
    noHealing: { kind: 'card', family: 'heal', group: 'heal',
        make: () => ({}), label: () => 'No healing at all: no items, accessories, moves or abilities that heal',
        allows: (r, c) => !WeeklyTags.has(c, 'heal') },
    noStatus: { kind: 'card', family: 'status', group: 'status',
        make: () => ({}), label: () => 'No creatures with moves or abilities that cause status conditions',
        allows: (r, c) => !isCreature(c) || !WeeklyTags.has(c, 'status') },
    noDraw: { kind: 'card', family: 'draw', group: 'draw',
        make: () => ({}), label: () => 'No creatures, items or accessories that make you draw extra cards',
        allows: (r, c) => !WeeklyTags.has(c, 'draw') },
    noExtraEnergy: { kind: 'card', family: 'energyExtra', group: 'energyExtra',
        make: () => ({}), label: () => 'No creatures, items or accessories that give extra energy (beyond your 1 a turn)',
        allows: (r, c) => !WeeklyTags.has(c, 'energy') },
    noDiscard: { kind: 'card', family: 'discard', group: 'discard',
        make: () => ({}), label: () => 'No creatures, items or accessories that relate to your discard pile',
        allows: (r, c) => !WeeklyTags.has(c, 'discard') },
    noAbilities: { kind: 'card', family: 'ability', group: 'ability',
        make: () => ({}), label: () => 'No creatures with an ability', allows: (r, c) => !isCreature(c) || !c.abilityName },
    minAbilities: { kind: 'deck', family: 'ability', group: 'ability', weight: r => 0.15 + r.count * 0.06,
        make: (ctx, rng) => ({ count: rng.pick([4, 6]) }),
        label: r => `At least ${r.count} creature cards with an ability`,
        prefer: (r, c) => isCreature(c) && !!c.abilityName,
        deckCheck: (r, ids) => (creaturesOf(ids).filter(c => c.abilityName).length < r.count ? 'not enough abilities' : null) },
    noAccessories: { kind: 'card', family: 'gear', group: 'gear',
        available: ctx => ctx.accessories,
        make: () => ({}), label: () => 'No accessory cards', allows: (r, c) => !isAccessory(c) },
    noItems: { kind: 'card', family: 'gear', group: 'gear',
        make: () => ({}), label: () => 'No item cards', allows: (r, c) => !isItem(c) },
    maxItems: { kind: 'deck', family: 'gear', group: 'gear', weight: () => 0.25,
        make: (ctx, rng) => ({ count: rng.pick([2, 3]) }),
        label: r => `At most ${r.count} item and accessory cards`,
        cap: r => ({ test: c => !!c && !isCreature(c), max: r.count }),
        deckCheck: (r, ids) => (ids.filter(id => !isCreature(getCardData(id))).length > r.count ? 'too many items' : null) },
    noTypeItems: { kind: 'card', family: 'gearType', group: 'gear',
        make: () => ({}), label: () => 'No items or accessories that only work with one type',
        allows: (r, c) => isCreature(c) || (!TYPE_SPECIFIC_ITEMS[c.itemEffect] && !(isAccessory(c) && c.accessoryType !== 'Any')) },
    noStage3: { kind: 'card', family: 'evo', group: 'evo',
        make: () => ({}), label: () => 'No Stage 3 creatures', allows: (r, c) => c.stage !== 'Stage 3' },
    onlyBasic: { kind: 'card', family: 'evo', group: 'evo',
        make: () => ({}), label: () => "Only creatures that don't evolve",
        allows: (r, c) => !isCreature(c) || !((c.prevStageIds || []).length || (c.nextStageIds || []).length) },
    onlyEvolving: { kind: 'card', family: 'evo', group: 'evo',
        make: () => ({}), label: () => 'Only creatures that evolve or evolve from another card',
        allows: (r, c) => !isCreature(c) || !!((c.prevStageIds || []).length || (c.nextStageIds || []).length) },
    lowRetreat: { kind: 'card', family: 'retreat', group: 'retreat',
        make: (ctx, rng) => ({ max: rng.pick([1, 1, 2]) }),
        label: r => `Every creature has a retreat cost of ${r.max} or less`,
        allows: (r, c) => !isCreature(c) || (c.retreat || 0) <= r.max },
    oneMove: { kind: 'card', family: 'moves', group: 'moves',
        make: () => ({}), label: () => 'No creatures with 2 moves', allows: (r, c) => !isCreature(c) || movesOf(c).length < 2 },
    cheapMoves: { kind: 'card', family: 'moveCost', group: 'moves',
        make: (ctx, rng) => ({ max: rng.pick([2, 3]) }),
        label: r => `Only creatures whose moves all cost ${r.max} energy or less`,
        allows: (r, c) => !isCreature(c) || movesOf(c).every(m => (m.cost || '').length <= r.max) },
    noPeers: { kind: 'card', family: 'peers', group: 'peers',
        available: ctx => ctx.sets.includes('TE'),
        make: () => ({}), label: () => 'No Victory Peers', allows: (r, c) => !c.victoryPeer },
    singleton: { kind: 'deck', family: 'copies', group: 'copies', weight: () => 0.5,
        make: () => ({}), label: () => 'Only 1 copy of each card',
        deckCheck: (r, ids) => (new Set(ids).size !== ids.length ? 'more than 1 copy of a card' : null) },
    noRecoil: { kind: 'card', family: 'recoil', group: 'recoil',
        make: () => ({}), label: () => 'No creatures whose moves damage your own creatures',
        allows: (r, c) => !isCreature(c) || !WeeklyTags.has(c, 'recoil') },
    // --- named cards ------------------------------------------------------
    includeCards: { kind: 'deck', family: 'include', group: 'include', weight: r => 0.2 * r.cards.length,
        available: ctx => ctx.namedPool.length >= 2,
        make: (ctx, rng) => ({ cards: pickN(rng, ctx.namedPool, rng.float() < 0.6 ? 2 : 1).map(c => c.id) }),
        label: r => `Include ${r.cards.map(id => getCardData(id).name).join(' and ')} in your deck`,
        must: r => r.cards[0],
        prefer: (r, c) => r.cards.includes(c.id),
        deckCheck: (r, ids) => (r.cards.every(id => ids.includes(id)) ? null : 'a named card is missing') },
    includeItem: { kind: 'deck', family: 'includeItem', group: 'include', weight: () => 0.2,
        available: ctx => ctx.itemPool.length > 0,
        make: (ctx, rng) => ({ card: rng.pick(ctx.itemPool).id }),
        label: r => `Include ${getCardData(r.card).name} in your deck`,
        must: r => r.card,
        deckCheck: (r, ids) => (ids.includes(r.card) ? null : 'the named item is missing') },
    // --- how to win -------------------------------------------------------
    shutout: { kind: 'win', family: 'score', group: 'score', weight: () => 0.6,
        make: () => ({}), label: () => 'Win 3–0: your opponent scores no points', win: (r, g) => g.conceded === 0 },
    concedeOne: { kind: 'win', family: 'score', group: 'score', weight: () => 0.2,
        make: () => ({}), label: () => 'Win with your opponent scoring at most 1 point', win: (r, g) => g.conceded <= 1 },
    fastWin: { kind: 'win', family: 'speed', group: 'speed', weight: r => ({ 16: 0.6, 18: 0.4, 20: 0.25 }[r.turns]),
        make: (ctx, rng) => ({ turns: rng.pick([16, 18, 20]) }),
        label: r => `Win within ${r.turns} turns`, win: (r, g) => g.turns <= r.turns },
    survivors: { kind: 'win', family: 'survivors', group: 'survivors', weight: r => (r.count >= 4 ? 0.6 : 0.3),
        make: (ctx, rng) => ({ count: rng.pick([3, 4]) }),
        label: r => `Win with at least ${r.count} of your creatures still in play`, win: (r, g) => g.survivors >= r.count },
    starterSafe: { kind: 'win', family: 'starter', group: 'starter', weight: () => 0.5,
        make: () => ({}), label: () => 'Win without your starting active creature being knocked out', win: (r, g) => !g.starterKO },
    noRetreat: { kind: 'win', family: 'retreatWin', group: 'retreatWin', weight: () => 0.3,
        make: () => ({}), label: () => 'Win without retreating', win: (r, g) => g.retreats === 0 },
    noItemsPlayed: { kind: 'win', family: 'gearPlayed', group: 'gearPlayed', weight: () => 0.3,
        make: () => ({}), label: () => 'Win without playing an item or accessory card', win: (r, g) => !g.gearPlayed },
    goingSecond: { kind: 'win', family: 'second', group: 'second', weight: () => 0.25,
        make: () => ({}), label: () => 'Win a game where you went second (other games are ignored)', win: (r, g) => g.wentFirst === false, onlyWhen: g => g.wentFirst === false }
};

// The deck rules work with the daily-challenge tools (AutoTeam, feasibility):
// they are registered with them under "wk_" ids. No daily pool names them.
for (const [id, t] of Object.entries(WEEKLY_TWISTS)) {
    if (t.kind === 'win' || typeof DAILY_RESTRICTIONS === 'undefined') continue;
    DAILY_RESTRICTIONS['wk_' + id] = {
        group: 'wk_' + t.group,
        label: r => t.label(r),
        allows: t.allows ? (r, c) => t.allows(r, c) : undefined,
        deckCheck: t.deckCheck ? (r, ids) => t.deckCheck(r, ids) : undefined,
        cap: t.cap ? r => t.cap(r) : undefined,
        weeklyPrefer: t.prefer ? (r, c) => t.prefer(r, c) : undefined,
        weeklyMust: t.must ? r => t.must(r) : undefined,
        weeklyType: t.mainType ? r => t.mainType(r) : undefined
    };
}

// ---------------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------------

const WEEKLY_GOALS = {
    win:       { battle: true, counts: [2, 3, 4, 5, 6, 8, 10, 12], pts: n => 0.8 * n, label: n => `Win ${n} games` },
    streak:    { battle: true, streak: true, counts: [2, 3, 4, 5], pts: n => 2.2 * n, label: n => `Win ${n} games in a row` },
    play:      { battle: true, counts: [3, 5], pts: n => 0.5 * n, maxLevel: 3, label: n => `Play ${n} games` },
    decks:     { battle: true, counts: [3, 4, 5, 6], pts: n => 1.0 * n, label: n => `Win against ${n} different opponent decks` },
    vsType:    { battle: true, counts: [2, 3, 4], pts: n => 1.3 * n, label: (n, g) => `Win ${n} games against ${g.type} decks` },
    raid:      { battle: true, counts: [2, 3, 4], pts: n => 1.2 * n, available: ctx => ctx.raids, label: n => `Win ${n} raid boss games` },
    dailyWins: { battle: true, counts: [2, 3, 4], pts: n => 1.2 * n, label: n => `Win ${n} Daily Challenge games` },
    draw:      { counts: [10, 15, 20], pts: n => n / 6, maxLevel: 4, label: n => `Use credits to draw ${n} cards` },
    dailies:   { counts: [2, 3, 4], pts: n => 1.2 * n, maxLevel: 4, label: n => `Complete ${n} daily challenges` },
    // Each mini-game is once a day, so the count never asks for more than can be played today.
    minigames: { counts: [3, 4, 5], pts: n => 0.7 * n, maxLevel: 4, fits: (n, ctx) => n <= ctx.minigames, label: n => `Finish ${n} mini-games` }
};

const Weekly = {

    // -----------------------------------------------------------------------
    // The week's pass
    // -----------------------------------------------------------------------

    blank() {
        return { week: null, levels: [], current: 0, progress: null, unclaimed: [], history: {} };
    },

    /** This week's pass, made (and saved) the first time it's asked for. */
    current() {
        const s = Profile.s;
        if (!s.weekly || typeof s.weekly !== 'object') s.weekly = this.blank();
        const w = s.weekly;
        const week = weekKey();
        if (w.week !== week || !w.levels.length) {
            // Last week's twist families, per level, steer this week away from them.
            if (w.levels.length) {
                w.levels.forEach((lv, i) => {
                    const hist = w.history[i] || [];
                    w.history[i] = [lv.twists.map(t => WEEKLY_TWISTS[t.id] && WEEKLY_TWISTS[t.id].family).filter(Boolean)].concat(hist).slice(0, 2);
                });
            }
            w.week = week;
            w.levels = this.generate(week, w.history);
            w.current = 0;
            w.progress = this.freshProgress();
            Profile.touch('weekly-new', { immediate: true });
        }
        return w;
    },

    freshProgress() {
        return { count: 0, streak: 0, best: 0, decks: [], days: [] };
    },

    /** What the player's collection allows. */
    _context() {
        const sets = Profile.unlockedSets().map(s => s.id);
        const usable = cardDatabase.filter(c => (sets.includes(c.set) || c.set === 'MY') && Profile.ownedAny(c.id) > 0);
        const creatures = usable.filter(isCreature);
        const presets = DeckLibrary.aiPresets();
        const ownLine = c => { for (let cur = c; cur; cur = cur.prevStageIds && cur.prevStageIds[0] ? getCardData(cur.prevStageIds[0]) : null) if (Profile.ownedAny(cur.id) < 1) return false; return true; };
        return {
            sets,
            usable,
            copies: usable.reduce((n, c) => n + Math.min(MAX_COPIES, Profile.ownedAny(c.id)), 0),
            types: CREATURE_TYPES.filter(t => creatures.some(c => getCardType(c) === t)),
            hpValues: [...new Set(creatures.map(c => c.hp))].filter(hp => creatures.filter(c => c.hp === hp).length >= 2).sort((a, b) => a - b),
            itemSets: [...new Set(usable.filter(c => !isCreature(c)).map(c => c.set))].filter(id => sets.includes(id)),
            accessories: usable.some(isAccessory),
            raids: typeof Raids !== 'undefined' && Raids.bosses().some(b => Raids.isUnlocked(b)),
            // Spin the Wheel, Guess the Number and Memory, plus the unlocked arcade games.
            minigames: 3 + ARCADE_GAMES.filter(key => Profile.arcadeUnlocked(key)).length,
            aiTypes: [...new Set(presets.map(d => deckPrimaryType(d.cards)))].filter(t => CREATURE_TYPES.includes(t)),
            namedPool: creatures.filter(c => sets.includes(c.set) && c.rarity < 5 && ownLine(c)),
            itemPool: usable.filter(c => !isCreature(c) && sets.includes(c.set) && (!TYPE_SPECIFIC_ITEMS[c.itemEffect]))
        };
    },

    /** A per-card twist's weight: how much of the player's usable cards it takes away. */
    _cardWeight(t, r, ctx) {
        let allowed = 0;
        for (const c of ctx.usable) if (t.allows(r, c)) allowed += Math.min(MAX_COPIES, Profile.ownedAny(c.id));
        const cut = ctx.copies ? 1 - allowed / ctx.copies : 1;
        return Math.min(1.2, Math.max(0.1, 0.1 + 1.6 * cut));
    },

    _weight(t, r, ctx) {
        return t.kind === 'card' ? this._cardWeight(t, r, ctx) : t.weight(r);
    },

    /** The ten levels for a week. Seeded by the week, so a re-make is the same. */
    generate(week, history = {}) {
        const ctx = this._context();
        const rng = dailyRng(`weekly|${week}|${ctx.sets.join(',')}|${ctx.copies}`);
        const usedFamilies = new Set(), usedGoals = new Set();
        const levels = [];
        for (let i = 0; i < WEEKLY_LEVELS; i++) {
            const lv = this._makeLevel(i, ctx, rng, usedFamilies, usedGoals, new Set((history[i] || []).flat()));
            for (const t of lv.twists) usedFamilies.add(WEEKLY_TWISTS[t.id].family);
            if (lv.goal !== 'win') usedGoals.add(lv.goal);
            levels.push(lv);
        }
        return levels;
    },

    _makeLevel(i, ctx, rng, usedFamilies, usedGoals, recent) {
        const band = WEEKLY_BANDS[i];
        const goals = Object.entries(WEEKLY_GOALS).filter(([id, g]) =>
            (!g.maxLevel || i + 1 <= g.maxLevel) && (!g.available || g.available(ctx)) && !usedGoals.has(id) &&
            (id !== 'vsType' || ctx.aiTypes.length));
        let best = null, checks = 0;
        for (let attempt = 0; attempt < 400; attempt++) {
            const [goalId, goal] = rng.pick(goals);
            const counts = goal.counts.filter(n => !goal.fits || goal.fits(n, ctx));
            if (!counts.length) continue;
            const count = rng.pick(counts);
            const lv = { goal: goalId, count, twists: [] };
            if (goalId === 'vsType') lv.type = rng.pick(ctx.aiTypes);
            let total = goal.pts(count);
            if (goal.battle) {
                const [lo, hi] = band.twists;
                const n = lo + rng.int(hi - lo + 1);
                const groups = new Set();
                const pool = rng.shuffle(Object.entries(WEEKLY_TWISTS).filter(([id, t]) =>
                    !usedFamilies.has(t.family) && !(attempt < 300 && recent.has(t.family)) && (!t.available || t.available(ctx))));
                let sum = 0;
                for (const [id, t] of pool) {
                    if (lv.twists.length >= n) break;
                    if (groups.has(t.group)) continue;
                    // A streak with a "games where you went second" twist would stall; keep them apart.
                    if (t.onlyWhen && goal.streak) continue;
                    const r = Object.assign({ id }, t.make(ctx, rng));
                    const w = this._weight(t, r, ctx);
                    lv.twists.push(r);
                    groups.add(t.group);
                    sum += w;
                }
                if (lv.twists.length < lo) continue;
                total *= 1 + sum;
            }
            lv.points = Math.round(total * 10) / 10;
            const inBand = total >= band.min && total <= band.max;
            const miss = inBand ? 0 : Math.min(Math.abs(total - band.min), Math.abs(total - band.max));
            if (!inBand && best && best.miss <= miss) continue;
            // Each feasibility check builds auto teams, so only so many per level.
            if (!this._feasible(lv)) { if (++checks > (i >= 7 ? 30 : 15)) break; continue; }
            if (inBand) return lv;
            best = { lv, miss };
        }
        if (best) return best.lv;
        // A tiny collection: a plain goal.
        const count = WEEKLY_GOALS.win.counts.find(n => WEEKLY_GOALS.win.pts(n) >= band.min) || 3;
        return { goal: 'win', count, twists: [], points: WEEKLY_GOALS.win.pts(count) };
    },

    /** Deck rules the player's own cards can follow (two auto teams). */
    _feasible(lv) {
        const rules = this.deckRules(lv);
        if (!rules.length) return true;
        if (typeof AutoTeam === 'undefined') return true;
        return !!AutoTeam.build({ restrictions: rules }) && !!AutoTeam.build({ restrictions: rules });
    },

    /** A level's deck rules, as daily-style restrictions. */
    deckRules(lv) {
        return (lv.twists || []).filter(t => WEEKLY_TWISTS[t.id] && WEEKLY_TWISTS[t.id].kind !== 'win')
            .map(t => Object.assign({}, t, { id: 'wk_' + t.id }));
    },

    // -----------------------------------------------------------------------
    // Text
    // -----------------------------------------------------------------------

    goalLabel(lv) {
        const g = WEEKLY_GOALS[lv.goal];
        return g ? g.label(lv.count, lv) : lv.goal;
    },

    twistLabels(lv) {
        return (lv.twists || []).map(t => (WEEKLY_TWISTS[t.id] ? WEEKLY_TWISTS[t.id].label(t) : t.id));
    },

    rewardText(i) {
        const r = WEEKLY_REWARDS[i];
        const parts = [`🪙 ${r.credits}`];
        if (r.gems) parts.push(`💜 ${r.gems}`);
        if (r.card === 'rare') parts.push('a random ⭐ Rare card');
        if (r.card === 'promo') parts.push('a random Promo card');
        if (r.card === 'epic') parts.push('a random 💎 Epic card');
        return parts.join(' + ');
    },

    /** A longer explanation of a level's goal, for the level's information box. */
    goalHelp(lv) {
        const n = lv.count;
        switch (lv.goal) {
            case 'win': return `Win ${n} games. Losses and draws don't undo wins already counted.`;
            case 'streak': return `Win ${n} games in a row. A loss breaks the streak (back to 0), a draw keeps it where it was, and a game with a deck that doesn't follow the rules below is ignored.`;
            case 'play': return `Play ${n} games, won or not. Leaving a game counts as a loss, which still counts as a game played.`;
            case 'decks': return `Win against ${n} different opponent decks: each AI deck, raid boss deck, daily challenge deck or online opponent counts once.`;
            case 'vsType': return `Win ${n} games against decks whose main creature type is ${lv.type}. The type is shown when the opponent is revealed.`;
            case 'raid': return `Win ${n} games against raid bosses (the Raid Bosses page). Any boss counts.`;
            case 'dailyWins': return `Win ${n} games of the Daily Challenges, any mode. The challenge itself doesn't need to be completed.`;
            case 'draw': return `Draw ${n} cards with credits on the Draw a Card page.`;
            case 'dailies': return `Complete ${n} daily challenges (all the wins a mode asks for). There are 4 modes each day.`;
            case 'minigames': return `Finish ${n} mini-games: Spin the Wheel, Guess the Number, Memory and the arcade games all count, once each per day.`;
            default: return '';
        }
    },

    /** What a twist means, and the player's own cards it rules out, for the information box. */
    twistHelp(t) {
        const def = WEEKLY_TWISTS[t.id];
        if (!def) return null;
        const kind = def.kind === 'win' ? 'How you must win' : def.kind === 'deck' ? 'Your whole deck' : 'Cards not allowed';
        let banned = [];
        if (def.allows && Profile.s) {
            const sets = Profile.unlockedSets().map(s => s.id).concat('MY');
            banned = cardDatabase.filter(c => sets.includes(c.set) && Profile.ownedAny(c.id) > 0 && !def.allows(t, c))
                .sort((a, b) => setOrder(a.set) - setOrder(b.set) || a.name.localeCompare(b.name));
        }
        const note = def.kind === 'win'
            ? 'A won game only counts if it was won this way. In a streak, a win that misses it breaks the streak.'
            : def.kind === 'deck' ? 'Checked on the whole 20-card deck when the game starts.'
            : 'None of these cards can be in your deck. The ones you own are listed below.';
        return { label: def.label(t), kind, note, banned };
    },

    /** How far the current level is, as { have, need, text }. */
    progressOf(w = this.current()) {
        const lv = w.levels[w.current];
        if (!lv) return null;
        const p = w.progress || this.freshProgress();
        const have = WEEKLY_GOALS[lv.goal].streak ? p.streak : lv.goal === 'decks' ? p.decks.length : p.count;
        return { have: Math.min(have, lv.count), need: lv.count };
    },

    // -----------------------------------------------------------------------
    // Does a deck follow the current level's rules?
    // -----------------------------------------------------------------------

    /** Why a deck breaks the current level's deck rules (empty = it follows them). */
    deckProblems(cardIds, lv = null) {
        const w = this.current();
        lv = lv || w.levels[w.current];
        if (!lv) return [];
        const out = [];
        for (const t of lv.twists || []) {
            const def = WEEKLY_TWISTS[t.id];
            if (!def || def.kind === 'win') continue;
            if (def.allows) {
                const bad = [...new Set(cardIds.filter(id => { const c = getCardData(id); return c && !def.allows(t, c); }))];
                if (bad.length) out.push(`${def.label(t)}: ${bad.slice(0, 3).map(id => getCardData(id).name).join(', ')}${bad.length > 3 ? '…' : ''}`);
            }
            if (def.deckCheck) {
                const why = def.deckCheck(t, cardIds);
                if (why) out.push(`${def.label(t)}: ${why}`);
            }
        }
        return out;
    },

    /** The current level, if it is a battle task (its games are tracked). */
    _battleLevel() {
        if (!Profile.s) return null;
        const w = this.current();
        const lv = w.levels[w.current];
        return lv && WEEKLY_GOALS[lv.goal].battle ? lv : null;
    },

    // -----------------------------------------------------------------------
    // Games
    // -----------------------------------------------------------------------

    /** Remembers the deck as a match starts, and says whether it counts. */
    onMatchStart(match) {
        if (!Profile.s || !match) return;
        const w = this.current();
        const lv = this._battleLevel();
        const deck = typeof DeckLibrary !== 'undefined' && gameState && DeckLibrary.get(gameState.player.selectedDeck);
        const opp = typeof DeckLibrary !== 'undefined' && gameState && DeckLibrary.get(gameState.opponent.selectedDeck);
        const cards = deck ? deck.cards.slice() : [];
        const problems = lv ? this.deckProblems(cards, lv) : [];
        match.weekly = {
            week: w.week, level: w.current,
            eligible: !!lv && !problems.length && cards.length > 0,
            oppType: opp ? deckPrimaryType(opp.cards) : null
        };
        if (lv && typeof Hub !== 'undefined' && Hub.toast && !(typeof Automation !== 'undefined' && Automation.active)) {
            Hub.toast(problems.length ? `🎟️ This deck doesn't count for Weekly Pass level ${w.current + 1}: ${problems[0]}`
                : `🎟️ This deck counts for Weekly Pass level ${w.current + 1}.`, problems.length ? 'warn' : 'gold');
        }
    },

    /**
     * A finished match (or a forfeit, as a loss).
     * @param {object} g { result, score '3-1', turns, survivors, starterKO, retreats, gearPlayed, wentFirst }
     * @returns {string[]} lines for the game-over panel
     */
    onMatchEnd(match, g) {
        if (!Profile.s || !match || !match.weekly) return [];
        const w = this.current();
        const lv = w.levels[w.current];
        const mw = match.weekly;
        // A game that started last week, or under another level, doesn't count.
        if (!lv || mw.week !== w.week || mw.level !== w.current || !mw.eligible || !WEEKLY_GOALS[lv.goal].battle) return [];
        const goal = WEEKLY_GOALS[lv.goal];
        const p = w.progress;
        const winTwists = lv.twists.filter(t => WEEKLY_TWISTS[t.id] && WEEKLY_TWISTS[t.id].kind === 'win');
        // "Games where you went second": other games don't count at all.
        if (winTwists.some(t => WEEKLY_TWISTS[t.id].onlyWhen && !WEEKLY_TWISTS[t.id].onlyWhen(g))) return [];
        const kindOk = lv.goal === 'raid' ? !!match.raid : lv.goal === 'dailyWins' ? !!match.daily
            : lv.goal === 'vsType' ? mw.oppType === lv.type : true;
        if (!kindOk) return [];
        const before = this.progressOf(w).have;
        const won = g.result === 'win' && winTwists.every(t => WEEKLY_TWISTS[t.id].win(t, g));
        if (lv.goal === 'play') p.count++;
        else if (goal.streak) {
            if (won) p.streak++;
            else if (g.result === 'loss' || g.result === 'win') p.streak = 0;   // a draw keeps it
            p.best = Math.max(p.best, p.streak);
        } else if (won) {
            if (lv.goal === 'decks') { if (!p.decks.includes(match.opponent)) p.decks.push(match.opponent); }
            else p.count++;
        }
        const now = this.progressOf(w).have;
        const lines = [];
        if (now !== before || goal.streak) lines.push(`🎟️ Weekly Pass level ${w.current + 1}: ${now}/${lv.count}${goal.streak && now < before ? ' (streak broken)' : ''}.`);
        lines.push(...this._checkDone(w));
        Profile.touch('weekly');
        return lines;
    },

    /** Non-battle progress: 'draw', 'daily', 'minigame'. */
    note(kind, amount = 1) {
        if (!Profile.s) return;
        const w = this.current();
        const lv = w.levels[w.current];
        if (!lv) return;
        const map = { draw: 'draw', daily: 'dailies', minigame: 'minigames' };
        if (map[kind] !== lv.goal) return;
        w.progress.count += amount;
        const lines = this._checkDone(w);
        if (lines.length && typeof Hub !== 'undefined' && Hub.toast) Hub.toast(lines[0], 'gold');
        Profile.touch('weekly');
    },

    _checkDone(w) {
        const lv = w.levels[w.current];
        const pr = this.progressOf(w);
        if (!lv || pr.have < pr.need) return [];
        w.unclaimed.push({ week: w.week, level: w.current });
        const line = `🎟️ Weekly Pass level ${w.current + 1} complete! Claim ${this.rewardText(w.current)} on the Weekly Pass page.`;
        w.current++;
        w.progress = this.freshProgress();
        return [line];
    },

    // -----------------------------------------------------------------------
    // Rewards
    // -----------------------------------------------------------------------

    claimableCount() {
        return Profile.s && Profile.s.weekly ? (Profile.s.weekly.unclaimed || []).length : 0;
    },

    /** Pays a waiting reward. Credits need room under the cap; gems and cards never block. */
    claim(index) {
        const w = this.current();
        const entry = w.unclaimed[index];
        if (!entry) return { error: 'No reward waiting.' };
        const r = WEEKLY_REWARDS[entry.level];
        Profile.regen();
        if (MAX_CREDITS - Profile.s.credits < r.credits) {
            return { error: `Not enough room for ${r.credits} credit${r.credits === 1 ? '' : 's'} (${Profile.s.credits}/${MAX_CREDITS}). Spend some credits first.` };
        }
        const out = { credits: Profile._addCredits(r.credits), gems: r.gems, card: null, level: entry.level };
        Profile.s.gems += r.gems;
        const card = r.card ? this.rollCard(r.card) : null;
        if (card) {
            const { isNew, quantity } = Profile._addCard(card.id);
            Object.assign(out, { card, isNew, quantity });
            Profile.checkUnlocks();
        }
        w.unclaimed.splice(index, 1);
        Profile.touch('weekly-claim', { immediate: true });
        return { success: true, reward: out };
    },

    /** 'rare' / 'epic': a non-promo card of that rarity; 'promo': any promo of the unlocked sets. */
    rollCard(kind, rand = Math.random) {
        const sets = Profile.unlockedSets().map(s => s.id);
        const all = sets.flatMap(id => Collection.setCards(id));
        if (kind === 'promo') {
            const pool = all.filter(c => c.promo);
            return pool.length ? pool[Math.floor(rand() * pool.length)] : null;
        }
        const rarity = kind === 'epic' ? 4 : 3;
        const pool = all.filter(c => !c.promo && c.rarity === rarity);
        return pool.length ? pool[Math.floor(rand() * pool.length)] : null;
    },

    /** Cleans a saved weekly block (Profile.migrate). A broken week is simply made again. */
    sanitize(raw) {
        const out = this.blank();
        if (!raw || typeof raw !== 'object') return out;
        const int = v => Math.max(0, Math.floor(Number(v) || 0));
        out.unclaimed = (Array.isArray(raw.unclaimed) ? raw.unclaimed : [])
            .filter(e => e && Number.isInteger(e.level) && WEEKLY_REWARDS[e.level]).map(e => ({ week: String(e.week || ''), level: e.level })).slice(0, 30);
        if (raw.history && typeof raw.history === 'object') {
            for (const [k, v] of Object.entries(raw.history)) if (Array.isArray(v)) out.history[k] = v.slice(0, 2).map(x => (Array.isArray(x) ? x.map(String) : []));
        }
        const okLevel = lv => lv && WEEKLY_GOALS[lv.goal] && Array.isArray(lv.twists) && lv.twists.every(t => t && WEEKLY_TWISTS[t.id]);
        if (typeof raw.week === 'string' && Array.isArray(raw.levels) && raw.levels.length === WEEKLY_LEVELS && raw.levels.every(okLevel)) {
            out.week = raw.week;
            out.levels = raw.levels.map(lv => JSON.parse(JSON.stringify(lv)));
            out.current = Math.min(WEEKLY_LEVELS, int(raw.current));
            const p = raw.progress && typeof raw.progress === 'object' ? raw.progress : {};
            out.progress = {
                count: int(p.count), streak: int(p.streak), best: int(p.best),
                decks: Array.isArray(p.decks) ? p.decks.map(String) : [],
                days: Array.isArray(p.days) ? p.days.map(String) : []
            };
        }
        return out;
    }
};
