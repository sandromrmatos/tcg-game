// ============================================================================
// DAILY CHALLENGES
//
// Four challenges a day: Easy, Medium, Hard and Extreme. Each has:
//   * an AI deck built like a raid boss deck (strong cards from the sets the
//     player has unlocked), around a strong "leader" line
//   * deck-building restrictions the player's deck must follow: one for Easy,
//     two for Medium, three (harder ones) for Hard and Extreme; Extreme also
//     names one card you own that the deck must include (mustInclude)
//   * a number of wins against that mode's AI deck: 1, 2, 3 and 5. They
//     don't have to be in a row: losing doesn't take a win away.
//
// Everything for the day is made the first time the challenges are looked at
// and kept in the save, so the restrictions and the AI decks stay the same
// all day, however many times they are played. A new set is made at local
// midnight. Rewards wait in `unclaimed` until claimed, so a reward earned
// with full credits isn't lost when the day changes.
// ============================================================================

const DAILY_MODES = [
    { id: 'easy',   name: 'Easy',   icon: '🟢', wins: 1, rules: 1 },
    { id: 'medium', name: 'Medium', icon: '🟠', wins: 2, rules: 2 },
    { id: 'hard',   name: 'Hard',   icon: '🔴', wins: 3, rules: 3 },
    // Hard's rules, plus one card the deck must include, and 5 wins.
    { id: 'extreme', name: 'Extreme', icon: '🟣', wins: 5, rules: 3, mustInclude: true }
];

/** Rewards per mode. `card`: 'random' = any unlocked set, 'choose' = the player picks the set. */
const DAILY_REWARDS = {
    easy:   { credits: 1, gemChance: 0,   card: null },
    medium: { credits: 1, gemChance: 0,   card: 'random' },
    hard:   { credits: 2, gemChance: 0.5, card: 'choose' },
    // Hard's reward, but the card is Rare or Epic.
    extreme: { credits: 2, gemChance: 0.5, card: 'choose', minRarity: 3 }
};

/** Odds for a reward card, uncommon or better, in the same ratio as Draw a Card (28 / 13 / 4). */
const DAILY_CARD_ODDS = [{ rarity: 2, weight: 28 }, { rarity: 3, weight: 13 }, { rarity: 4, weight: 4 }];

const DAILY_MAX_ITEMS = 3;

// The AI decks: how often the featured creature is one of the proven strong
// lines (otherwise any creature of an unlocked set), and how much more likely
// a strong line is than any other to fill the rest of the deck.
const DAILY_STRONG_LEADER = { easy: 0.15, medium: 0.3, hard: 0.5, extreme: 0.65 };
const DAILY_VARIETY = { easy: 2, medium: 3, hard: 5, extreme: 8 };

/** A small seeded generator with the same shape as Rng, for the day's challenges. */
function dailyRng(seedText) {
    let s = 0x811c9dc5;
    for (let i = 0; i < seedText.length; i++) { s ^= seedText.charCodeAt(i); s = Math.imul(s, 0x01000193) >>> 0; }
    s = s || 1;
    const next = () => {
        s ^= s << 13; s >>>= 0;
        s ^= s >> 17;
        s ^= s << 5; s >>>= 0;
        return s / 4294967296;
    };
    return {
        float: next,
        int: n => Math.floor(next() * n),
        pick: a => (a && a.length ? a[Math.floor(next() * a.length)] : null),
        shuffle(a) {
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(next() * (i + 1));
                [a[i], a[j]] = [a[j], a[i]];
            }
            return a;
        }
    };
}

/** A creature card with two moves printed. */
function dailyTwoMoves(card) {
    return !!card && isCreature(card) && movesOf(card).length === 2;
}

/** A creature card with at least one move that has an effect. */
function dailyMoveEffect(card) {
    return !!card && isCreature(card) && movesOf(card).some(m => m.effect);
}

/** The sets an onlySet rule names (older saves have a single setId). */
function dailyRuleSets(r) {
    return Array.isArray(r.setIds) ? r.setIds : [r.setId];
}

/** "Elemental Awakening", "A and B", "A, B and C". */
function dailySetNames(r) {
    const names = dailyRuleSets(r).map(id => (setById(id) || { name: id }).name);
    return names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
}

/** Part of an evolution line (evolves, or evolves from something). */
function dailyEvolves(card) {
    return (card.prevStageIds || []).length > 0 || (card.nextStageIds || []).length > 0;
}

// ---------------------------------------------------------------------------
// Restrictions
//
// Each kind has a `group`: a challenge never has two of the same group, so
// they can't contradict or repeat each other. `allows(card)` is a per-card
// rule; `deckCheck(cardIds)` a whole-deck one. `available(ctx)` says whether
// the rule makes sense for this player (an accessory ban before accessories
// exist would be no restriction at all).
// ---------------------------------------------------------------------------

/**
 * The rules that used to ban a kind of card outright ("no creatures with an
 * ability") now allow a few: at most 2, 4 or 6 of them (`count`). A rule
 * saved before that (no count) still bans them all, so today's challenges
 * don't change under the player.
 *   test(r, card)  is the card of the limited kind
 *   all(r)         label of the old ban, more(r)  label of the limit's kind
 */
function dailyCapRule({ group, test, all, more, available, make = () => ({}) }) {
    return {
        group,
        available,
        label: r => (r.count === undefined ? all(r) : `At most ${r.count} ${more(r)}`),
        allows: (r, c) => r.count !== undefined || !test(r, c),
        deckCheck: (r, ids) => {
            if (r.count === undefined) return null;
            const n = ids.filter(id => test(r, getCardData(id))).length;
            return n > r.count ? `The deck has ${n}.` : null;
        },
        // How many cards of a kind a deck may hold, for the auto team (autoteam.js).
        cap: r => (r.count === undefined ? null : { test: c => !!c && test(r, c), max: r.count }),
        make: (ctx, rng, tier) => {
            const params = make(ctx, rng, tier);
            return params ? Object.assign(params, { count: rng.pick([2, 4, 6]) }) : null;
        }
    };
}

const DAILY_RESTRICTIONS = {
    noType: dailyCapRule({
        group: 'type',
        test: (r, c) => isCreature(c) && r.types.includes(getCardType(c)),
        all: r => `No ${r.types.join(' or ')} creatures`,
        more: r => `${r.types.join(' or ')} creature cards`,
        make: (ctx, rng, tier) => {
            const types = rng.shuffle(ctx.ownedTypes.slice());
            const n = tier === 'hard' ? 2 : 1;
            if (types.length <= n) return null;
            return { types: types.slice(0, n).sort() };
        }
    }),
    noItems: {
        group: 'items',
        label: () => 'No item cards',
        allows: (r, c) => !isItem(c)
    },
    maxItems: {
        group: 'items',
        label: () => `At most ${DAILY_MAX_ITEMS} item cards`,
        deckCheck: (r, ids) => {
            const n = ids.filter(id => isItem(getCardData(id))).length;
            return n > DAILY_MAX_ITEMS ? `The deck has ${n} item cards; at most ${DAILY_MAX_ITEMS} are allowed.` : null;
        }
    },
    noAccessories: {
        group: 'pool',
        label: () => 'No accessory cards',
        allows: (r, c) => !isAccessory(c),
        available: ctx => ctx.accessoriesOpen
    },
    // One or more of the player's unlocked sets, for every card or only for
    // one kind: "Only Elemental Awakening and Triumphant Echoes cards",
    // "Creature cards from Galactic Adventures only (items and accessories
    // can be from any set)". A rule saved before (one setId) still reads as
    // "Only <set> cards".
    onlySet: {
        group: 'pool',
        label: r => {
            const names = dailySetNames(r);
            if (r.scope === 'creatures') return `Creature cards from ${names} only (items and accessories can be from any set)`;
            if (r.scope === 'items') return `${r.arenas ? 'Items, accessories and Arenas' : 'Items and accessories'} from ${names} only (creatures can be from any set)`;
            return `Only ${names} cards`;
        },
        allows: (r, c) => {
            const sets = dailyRuleSets(r);
            if (r.scope === 'creatures') return !isCreature(c) || sets.includes(c.set);
            if (r.scope === 'items') return isCreature(c) || sets.includes(c.set);
            return sets.includes(c.set);
        },
        available: ctx => ctx.sets.length >= 2,
        make: (ctx, rng) => {
            // Up to 2 sets (3 once there are 5 or more), always fewer than all.
            const most = ctx.sets.length >= 5 ? 3 : Math.min(2, ctx.sets.length - 1);
            const count = 1 + rng.int(most);
            const setIds = rng.shuffle(ctx.sets.slice()).slice(0, count).sort((a, b) => setOrder(a) - setOrder(b));
            let scope = rng.pick(['all', 'all', 'creatures', 'creatures', 'items']);
            if (scope === 'items' && !cardDatabase.some(c => !isCreature(c) && setIds.includes(c.set))) scope = 'all';
            const params = { setIds, scope };
            if (scope === 'items') params.arenas = cardDatabase.some(c => isArena(c) && ctx.sets.includes(c.set));
            return params;
        }
    },
    evolvingOnly: dailyCapRule({
        group: 'evo',
        test: (r, c) => isCreature(c) && !dailyEvolves(c),
        all: () => 'Only creatures that evolve or evolve from another card',
        more: () => "creature cards that don't evolve"
    }),
    nonEvolvingOnly: dailyCapRule({
        group: 'evo',
        test: (r, c) => isCreature(c) && dailyEvolves(c),
        all: () => "Only creatures that don't evolve",
        more: () => 'creature cards that evolve or evolve from another card'
    }),
    noStage3: {
        group: 'evo',
        label: () => 'No Stage 3 creatures',
        allows: (r, c) => c.stage !== 'Stage 3',
        available: ctx => ctx.ownsStage3
    },
    noEpic: {
        group: 'rarity',
        label: () => 'No Epic cards',
        allows: (r, c) => c.rarity !== 4,
        available: ctx => ctx.ownsRarity[4] > 0
    },
    commonUncommon: dailyCapRule({
        group: 'rarity',
        test: (r, c) => c.rarity >= 3,
        all: () => 'Only Common and Uncommon cards',
        more: () => 'Rare or better cards',
        available: ctx => ctx.ownsRarity[3] + ctx.ownsRarity[4] > 0
    }),
    noAbilities: dailyCapRule({
        group: 'ability',
        test: (r, c) => isCreature(c) && !!c.abilityName,
        all: () => 'No creatures with an ability',
        more: () => 'creature cards with an ability'
    }),
    // The HP limit changes from day to day: 90, 100 or 110 (older saves: 100).
    noHighHp: dailyCapRule({
        group: 'hp',
        test: (r, c) => isCreature(c) && c.hp >= (r.hp || 100),
        all: r => `No creatures with ${r.hp || 100} HP or more`,
        more: r => `creature cards with ${r.hp || 100} HP or more`,
        make: (ctx, rng) => ({ hp: rng.pick([90, 100, 110]) })
    }),
    twoMovesMin: {
        group: 'moves',
        label: r => `At least ${r.count} creature cards with 2 moves`,
        deckCheck: (r, ids) => {
            const n = ids.filter(id => dailyTwoMoves(getCardData(id))).length;
            return n < r.count ? `The deck has ${n}.` : null;
        },
        make: () => ({ count: 5 })
    },
    twoMovesMax: {
        group: 'moves',
        label: r => `At most ${r.count} creature cards with 2 moves`,
        deckCheck: (r, ids) => {
            const n = ids.filter(id => dailyTwoMoves(getCardData(id))).length;
            return n > r.count ? `The deck has ${n}.` : null;
        },
        cap: r => ({ test: dailyTwoMoves, max: r.count }),
        make: () => ({ count: 5 })
    },
    noMoveEffects: dailyCapRule({
        group: 'effects',
        test: (r, c) => dailyMoveEffect(c),
        all: () => 'No creatures with a move that has an effect (only plain damage moves)',
        more: () => 'creature cards with a move that has an effect'
    }),
    minRarity: {
        group: 'rarity',
        label: r => `At least ${r.count} ${Collection.rarity(r.rarity).name} cards`,
        deckCheck: (r, ids) => {
            const n = ids.filter(id => (getCardData(id) || {}).rarity === r.rarity).length;
            return n < r.count ? `The deck has ${n}.` : null;
        },
        make: (ctx, rng, tier) => {
            // Rarer cards ask for fewer copies; Hard asks for more than Medium.
            const options = { 2: [5, 8], 3: [3, 5], 4: [2, 3] };
            const rarities = [2, 3, 4].filter(r => (ctx.copiesByRarity[r] || 0) >= options[r][0]);
            if (!rarities.length) return null;
            const rarity = rng.pick(rarities);
            const [low, high] = options[rarity];
            const count = tier === 'hard' ? high : low + rng.int(high - low);
            if ((ctx.copiesByRarity[rarity] || 0) < count) return null;
            return { rarity, count };
        }
    },
    // Extreme only: one card the player owns that the deck must include.
    // Added after the other rules, from the cards they allow (Daily._mustInclude).
    mustInclude: {
        group: 'must',
        label: r => `Include ${(getCardData(r.cardId) || { name: r.cardId }).name} in your deck`,
        deckCheck: (r, ids) => (ids.includes(r.cardId) ? null : "It isn't in the deck.")
    },
    singleton: {
        group: 'copies',
        label: () => 'Only 1 copy of each card',
        deckCheck: (r, ids) => {
            const seen = new Set(), twice = new Set();
            for (const id of ids) { if (seen.has(id)) twice.add(id); seen.add(id); }
            return twice.size ? `More than 1 copy of ${[...twice].map(id => (getCardData(id) || { name: id }).name).join(', ')}.` : null;
        }
    }
};

/** Which restrictions each mode draws from. Medium and Hard need at least `core` from their own list. */
const DAILY_POOLS = {
    easy:   { own: ['noStage3', 'noType', 'noAccessories', 'noEpic', 'maxItems', 'twoMovesMax'], core: 1 },
    medium: { own: ['noItems', 'noType', 'onlySet', 'noAbilities', 'evolvingOnly', 'nonEvolvingOnly', 'noMoveEffects', 'minRarity',
                    'noHighHp', 'singleton', 'twoMovesMin'],
              extra: ['noStage3', 'noAccessories', 'noEpic', 'maxItems', 'twoMovesMax'], core: 1 },
    hard:   { own: ['noType', 'commonUncommon', 'singleton', 'onlySet', 'noItems', 'evolvingOnly', 'nonEvolvingOnly', 'noAbilities', 'noMoveEffects', 'minRarity',
                    'noHighHp', 'twoMovesMin'],
              extra: ['noStage3', 'noAccessories', 'noEpic', 'maxItems', 'twoMovesMax'], core: 2 }
};
DAILY_POOLS.extreme = DAILY_POOLS.hard;

const Daily = {

    // -----------------------------------------------------------------------
    // The day's challenges
    // -----------------------------------------------------------------------

    /** Today's challenges, made (and saved) the first time they're asked for. */
    today() {
        const s = Profile.s;
        const today = dayKey();
        if (!s.daily || typeof s.daily !== 'object') s.daily = this.blank();
        if (s.daily.date !== today || !s.daily.modes) {
            s.daily.date = today;
            s.daily.modes = this.generate(today);
            Profile.touch('daily-new', { immediate: true });
        } else if (DAILY_MODES.some(m => !s.daily.modes[m.id])) {
            // A save from before a mode existed (Extreme): add just that one today.
            this.generate(today, s.daily.modes);
            Profile.touch('daily-new', { immediate: true });
        }
        return s.daily;
    },

    blank() {
        return { date: null, modes: null, unclaimed: [] };
    },

    mode(id) {
        return DAILY_MODES.find(m => m.id === id) || null;
    },

    /** What the player's collection allows, for choosing sensible restrictions. */
    _context() {
        const sets = Profile.unlockedSets().map(s => s.id);
        const ctx = {
            sets,
            accessoriesOpen: cardDatabase.some(c => isAccessory(c) && sets.includes(c.set)),
            ownedTypes: [],
            ownsStage3: false,
            ownsRarity: { 1: 0, 2: 0, 3: 0, 4: 0 },
            copiesByRarity: { 1: 0, 2: 0, 3: 0, 4: 0 }   // usable copies (up to 2 each) in unlocked sets
        };
        const types = new Set();
        for (const card of cardDatabase) {
            if (this._copies(card.id) <= 0) continue;
            if (sets.includes(card.set) && ctx.copiesByRarity[card.rarity] !== undefined) {
                ctx.copiesByRarity[card.rarity] += Math.min(MAX_COPIES, this._copies(card.id));
            }
            if (isCreature(card)) types.add(getCardType(card));
            if (card.stage === 'Stage 3') ctx.ownsStage3 = true;
            if (ctx.ownsRarity[card.rarity] !== undefined) ctx.ownsRarity[card.rarity]++;
        }
        ctx.ownedTypes = CREATURE_TYPES.filter(t => types.has(t));
        return ctx;
    },

    /** Normal plus full-art copies owned. */
    _copies(cardId) {
        return Profile.ownedAny(cardId);
    },

    generate(date, existing = null) {
        const ctx = this._context();
        const modes = existing || {};
        const usedLeaders = new Set(Object.values(modes).map(m => m.deck && m.deck.leader).filter(Boolean));
        for (const m of DAILY_MODES) {
            if (modes[m.id]) continue;
            const rng = dailyRng(`${date}|${m.id}|${ctx.sets.join(',')}`);
            const deck = this._makeDeck(m.id, rng, usedLeaders);
            if (deck && deck.leader) usedLeaders.add(deck.leader);
            const restrictions = this._makeRestrictions(m, ctx, rng);
            modes[m.id] = {
                restrictions,
                deck,
                streak: 0, bestStreak: 0, played: 0, won: 0,
                done: false
            };
        }
        return modes;
    },

    /**
     * Extreme's must-include card: one the player owns, from an unlocked set,
     * that the other rules allow. A creature that evolves only counts if its
     * whole line is owned and allowed, so the deck can really play it.
     */
    _mustInclude(restrictions, rng) {
        const allowed = card => restrictions.every(r => {
            const def = DAILY_RESTRICTIONS[r.id];
            return !def.allows || def.allows(r, card);
        });
        const ok = card => this._copies(card.id) > 0 && allowed(card) &&
            (Profile.isSetUnlocked(card.set) || card.set === 'MY');
        const lineOk = card => {
            for (let cur = card; cur && cur.prevStageIds && cur.prevStageIds.length;) {
                const prev = cur.prevStageIds.map(getCardData).find(ok);
                if (!prev) return false;
                cur = prev;
            }
            return true;
        };
        const creatures = cardDatabase.filter(c => isCreature(c) && ok(c) && lineOk(c));
        // An item or accessory for one type only counts if a creature of that type can join.
        const typeOk = card => {
            const needs = TYPE_SPECIFIC_ITEMS[card.itemEffect] ||
                (isAccessory(card) && card.accessoryType && card.accessoryType !== 'Any' ? card.accessoryType : null);
            if (needs && !creatures.some(c => getCardType(c) === needs)) return false;
            // Vulpite, the Victory Peer cards...: only if such creatures can join.
            return typeof raidItemFits !== 'function' || isCreature(card) || raidItemFits(card, creatures);
        };
        const pool = cardDatabase.filter(c => ok(c) && (isCreature(c) ? lineOk(c) : typeOk(c)));
        const card = rng.pick(pool);
        return card ? { id: 'mustInclude', cardId: card.id } : null;
    },

    _makeRestrictions(mode, ctx, rng) {
        const pool = DAILY_POOLS[mode.id];
        const usable = id => {
            const def = DAILY_RESTRICTIONS[id];
            return def && (!def.available || def.available(ctx));
        };
        // The rules (plus Extreme's must-include card) only count when an auto
        // team can really be built for them from the player's cards; otherwise
        // the rules are drawn again. A few tries per number of rules, as an
        // auto team takes a while to fail.
        const finish = picked => {
            const all = picked.slice();
            if (mode.mustInclude) {
                const must = this._mustInclude(all, rng);
                if (must) all.push(must);
            }
            if (typeof AutoTeam === 'undefined' || !Profile.s) return all;
            // Twice, as a build is random: a team found only by luck doesn't count.
            return AutoTeam.build({ restrictions: all, rng }) && AutoTeam.build({ restrictions: all, rng }) ? all : null;
        };
        // Try for the full number of rules the player's cards can still meet;
        // a small collection gets fewer rather than an impossible challenge.
        let fallback = null;   // the first feasible rules, if no auto team fits any
        for (let count = mode.rules; count >= 0; count--) {
            let checked = 0;
            for (let attempt = 0; attempt < 60 && checked < 12; attempt++) {
                const picked = [];
                const groups = new Set();
                const add = id => {
                    const def = DAILY_RESTRICTIONS[id];
                    if (groups.has(def.group)) return false;
                    const params = def.make ? def.make(ctx, rng, mode.id) : {};
                    if (!params) return false;
                    picked.push(Object.assign({ id }, params));
                    groups.add(def.group);
                    return true;
                };
                const own = rng.shuffle(pool.own.filter(usable));
                const any = rng.shuffle(pool.own.concat(pool.extra || []).filter(usable));
                const core = Math.min(pool.core, count);
                for (const id of own) { if (picked.length >= core) break; add(id); }
                for (const id of any) { if (picked.length >= count) break; add(id); }
                if (picked.length === count && this._feasible(picked)) {
                    checked++;
                    if (!fallback) fallback = picked;
                    const all = finish(picked);
                    if (all) return all;
                }
            }
        }
        // A collection too small for any auto team: rules the player's own
        // cards can still meet, as before.
        const none = finish([]);
        if (none) return none;
        const keep = (fallback || []).slice();
        if (mode.mustInclude) {
            const must = this._mustInclude(keep, rng);
            if (must) keep.push(must);
        }
        return keep;
    },

    /** Can the player's own cards make a legal 20-card deck under these rules? */
    _feasible(restrictions) {
        const allowed = card => restrictions.every(r => {
            const def = DAILY_RESTRICTIONS[r.id];
            return !def.allows || def.allows(r, card);
        });
        const single = restrictions.some(r => r.id === 'singleton');
        const itemCap = restrictions.some(r => r.id === 'maxItems') ? DAILY_MAX_ITEMS : Infinity;
        const need = restrictions.find(r => r.id === 'minRarity');
        const twoMin = restrictions.find(r => r.id === 'twoMovesMin');
        const twoMax = restrictions.find(r => r.id === 'twoMovesMax');
        // "At most N cards of a kind" rules: copies over the limit can't be used.
        const caps = restrictions.map(r => DAILY_RESTRICTIONS[r.id] && DAILY_RESTRICTIONS[r.id].cap && DAILY_RESTRICTIONS[r.id].cap(r))
            .filter(c => c && c.test !== dailyTwoMoves);
        const capped = caps.map(() => 0);
        let total = 0, items = 0, stage1 = false, rareCreatures = 0, rareItems = 0, twoMoves = 0;
        for (const card of cardDatabase) {
            const owned = this._copies(card.id);
            if (owned <= 0 || !Profile.isSetUnlocked(card.set) || !allowed(card)) continue;
            const n = Math.min(owned, single ? 1 : MAX_COPIES);
            if (isItem(card)) items += n;
            else total += n;
            if (card.stage === 'Stage 1') stage1 = true;
            if (dailyTwoMoves(card)) twoMoves += n;
            caps.forEach((c, i) => { if (c.test(card)) capped[i] += n; });
            if (need && card.rarity === need.rarity) {
                if (isItem(card)) rareItems += n;
                else rareCreatures += n;
            }
        }
        if (need && rareCreatures + Math.min(rareItems, itemCap) < need.count) return false;
        if (twoMin && twoMoves < twoMin.count) return false;
        // With a cap on 2-move creatures, the copies over the cap can't be used.
        if (twoMax) total -= Math.max(0, twoMoves - twoMax.count);
        caps.forEach((c, i) => { total -= Math.max(0, capped[i] - c.max); });
        return stage1 && total + Math.min(items, itemCap) >= DECK_SIZE;
    },

    /**
     * The AI deck for a mode: a raid-style deck around a featured creature.
     * Any creature of an unlocked set can be featured (promos too, not the
     * Mythicals), however little used. Harder modes more often feature one of
     * the proven strong lines (DAILY_STRONG_LEADER), and their decks lean more
     * on strong lines (DAILY_VARIETY); the rest of the deck can still be any
     * line of the open sets.
     */
    _makeDeck(modeId, rng, usedLeaders) {
        const open = setId => Profile.isSetUnlocked(setId);
        const strongIds = typeof RAID_STRONG_CARDS !== 'undefined' ? RAID_STRONG_CARDS : {};
        const strong = Object.entries(strongIds)
            .map(([id, score]) => ({ card: getCardData(id), score }))
            .filter(l => l.card && isCreature(l.card) && open(l.card.set) && !raidIsPromo(l.card))
            .sort((a, b) => b.score - a.score);
        const share = modeId === 'extreme' ? 1 / 4 : modeId === 'hard' ? 1 / 3 : modeId === 'medium' ? 2 / 3 : 1;
        const strongPool = strong.slice(0, Math.max(3, Math.ceil(strong.length * share)));
        const anyPool = cardDatabase.filter(c => isCreature(c) && c.set !== 'MY' && c.rarity < 5 && open(c.set))
            .map(card => ({ card, score: 0 }));
        const fresh = list => { const f = list.filter(l => !usedLeaders.has(l.card.id)); return f.length ? f : list; };
        const first = rng.float() < (DAILY_STRONG_LEADER[modeId] || 0) ? strongPool : anyPool;
        const second = first === strongPool ? anyPool : strongPool;
        // The chosen pool first; if no deck can be built around any of it, the other.
        const pool = rng.shuffle(fresh(first).slice()).concat(rng.shuffle(fresh(second).slice()));
        for (const leader of pool.slice(0, 80)) {
            const deck = Raids.generateDeck({ id: 'daily', card: leader.card }, { rng, isSetOpen: open, variety: DAILY_VARIETY[modeId] || 3 });
            if (!deck) continue;
            const mode = this.mode(modeId);
            return {
                name: `Daily challenge (${mode.name})`,
                cards: deck.cards,
                energyTypes: deck.energyTypes,
                mainType: deck.mainType,
                leader: leader.card.id
            };
        }
        // Nothing could be built: fall back to one of the AI's own decks.
        const presets = DeckLibrary.aiPresets();
        const preset = presets.length ? presets[rng.int(presets.length)] : null;
        if (!preset) return null;
        return {
            name: `Daily challenge (${this.mode(modeId).name})`,
            cards: preset.cards.slice(),
            energyTypes: preset.energyTypes.slice(),
            mainType: deckPrimaryType(preset.cards),
            leader: null
        };
    },

    // -----------------------------------------------------------------------
    // Checking a deck
    // -----------------------------------------------------------------------

    describe(r) {
        const def = DAILY_RESTRICTIONS[r.id];
        return def ? def.label(r) : r.id;
    },

    /** Why a deck breaks today's rules for a mode, one line per broken rule. Empty = fits. */
    violations(modeId, cardIds) {
        const st = this.today().modes[modeId];
        if (!st) return ['Unknown challenge.'];
        const out = [];
        for (const r of st.restrictions) {
            const def = DAILY_RESTRICTIONS[r.id];
            if (!def) continue;
            if (def.allows) {
                const bad = [...new Set(cardIds.filter(id => {
                    const c = getCardData(id);
                    return c && !def.allows(r, c);
                }))];
                if (bad.length) {
                    const names = bad.map(id => getCardData(id).name);
                    const list = names.length > 4 ? `${names.slice(0, 4).join(', ')} and ${names.length - 4} more` : names.join(', ');
                    out.push(`${def.label(r)}: ${list}`);
                }
            }
            if (def.deckCheck) {
                const problem = def.deckCheck(r, cardIds);
                if (problem) out.push(`${def.label(r)}: ${problem}`);
            }
        }
        return out;
    },

    // -----------------------------------------------------------------------
    // Results and rewards
    // -----------------------------------------------------------------------

    /**
     * Records a finished daily challenge game (Profile.finishMatch / forfeitMatch).
     * @param {{mode, date}} daily what Profile.startMatch stored
     * @returns {{lines: string[], completed: boolean}}
     */
    onResult(daily, result, { forfeit = false } = {}) {
        const out = { lines: [], completed: false };
        const mode = daily && this.mode(daily.mode);
        if (!mode) return out;
        const day = this.today();
        if (daily.date !== day.date) {
            out.lines.push("📅 The daily challenges changed at midnight, so this game didn't count for them.");
            return out;
        }
        const st = day.modes[mode.id];
        if (!st || st.done) return out;
        st.played++;
        // Wins count whenever they come: a loss doesn't undo them. `streak`
        // stays the wins counter (the save field's old name).
        if (result === 'win') {
            st.won++;
            st.streak = Math.max(st.streak, 0) + 1;
            st.bestStreak = Math.max(st.bestStreak, st.streak);
            if (st.streak >= mode.wins) {
                st.done = true;
                day.unclaimed.push({ mode: mode.id, date: day.date });
                out.completed = true;
                if (typeof Weekly !== 'undefined') Weekly.note('daily');
                out.lines.push(`📅 ${mode.name} daily challenge complete! Claim your reward on the Daily Challenges page.`);
            } else {
                out.lines.push(`📅 ${mode.name} challenge: ${st.streak}/${mode.wins} wins.`);
            }
        } else if (!forfeit) {
            out.lines.push(`📅 ${mode.name} challenge: still ${st.streak}/${mode.wins} wins.`);
        }
        return out;
    },

    claimableCount() {
        if (!Profile.s || !Profile.s.daily) return 0;
        return (Profile.s.daily.unclaimed || []).length;
    },

    /** Today's challenges not completed yet (that can be played), plus rewards waiting to be claimed. */
    outstandingCount() {
        if (!Profile.s) return 0;
        const day = this.today();
        const open = DAILY_MODES.filter(m => {
            const st = day.modes && day.modes[m.id];
            return st && st.deck && !st.done;
        }).length;
        return open + (day.unclaimed || []).length;
    },

    rewardText(modeId) {
        const r = DAILY_REWARDS[modeId];
        const xmas = christmasBonus();
        const parts = [`🪙 ${plural(r.credits + xmas, 'credit')}${xmas ? ' (🎄 +1 for Christmas)' : ''}`];
        if (r.gemChance >= 1) parts.push('💜 1 gem');
        else if (r.gemChance) parts.push(`${Math.round(r.gemChance * 100)}% chance of 💜 1 gem`);
        const grade = r.minRarity === 3 ? 'Rare or Epic' : 'Uncommon or better';
        if (r.card === 'random') parts.push(`a card (${grade}) from any set you have unlocked`);
        if (r.card === 'choose') parts.push(`a card (${grade}) from the set of your choice`);
        return parts.join(' + ');
    },

    /**
     * A non-promo card of `minRarity` or better from a set, at the 28 / 13 / 4
     * odds (Rare or Epic: 13 / 4).
     */
    rollCard(setId, roll = Math.random(), minRarity = 2) {
        const pool = Collection.setCards(setId).filter(c => !c.promo && c.rarity >= minRarity && c.rarity <= 4);
        if (!pool.length) return null;
        const odds = DAILY_CARD_ODDS.filter(o => o.rarity >= minRarity && pool.some(c => c.rarity === o.rarity));
        const total = odds.reduce((sum, o) => sum + o.weight, 0);
        let left = roll * total, rarity = odds[odds.length - 1].rarity;
        for (const o of odds) { if ((left -= o.weight) < 0) { rarity = o.rarity; break; } }
        const tier = pool.filter(c => c.rarity === rarity);
        return tier[randInt(tier.length)];
    },

    /**
     * Pays one waiting reward. Credits need room under the cap (like
     * missions); gems and cards never block.
     * @param {number} index position in unclaimed
     * @param {object} [opts] { setId } for a Hard reward
     */
    claim(index, { setId = null } = {}) {
        const day = this.today();
        const entry = day.unclaimed[index];
        if (!entry) return { error: 'No reward waiting.' };
        const reward = DAILY_REWARDS[entry.mode];
        if (!reward) return { error: 'Unknown reward.' };

        Profile.regen();
        // Christmas: a challenge completed from 20 to 25 December pays 1 more credit.
        const credits = reward.credits + christmasBonus(entry.date);
        if (MAX_CREDITS - Profile.s.credits < credits) {
            return { error: `Not enough room for ${plural(credits, 'credit')} (${Profile.s.credits}/${MAX_CREDITS}). Spend some credits first.` };
        }
        let cardSet = null;
        if (reward.card === 'choose') {
            if (!setId || !Profile.isSetUnlocked(setId)) return { error: 'Choose one of your unlocked sets.' };
            cardSet = setId;
        } else if (reward.card === 'random') {
            const sets = Profile.unlockedSets().map(s => s.id);
            cardSet = sets[randInt(sets.length)];
        }

        const out = { credits: Profile._addCredits(credits), gems: 0, card: null, christmas: credits > reward.credits };
        if (reward.gemChance && Math.random() < reward.gemChance) {
            Profile.s.gems += 1;
            out.gems = 1;
        }
        if (cardSet) {
            const card = this.rollCard(cardSet, Math.random(), reward.minRarity || 2);
            if (card) {
                const { isNew, quantity } = Profile._addCard(card.id);
                Object.assign(out, { card, isNew, quantity });
                Profile.checkUnlocks();
            }
        }
        day.unclaimed.splice(index, 1);
        Profile.touch('daily-claim', { immediate: true });
        return { success: true, mode: entry.mode, reward: out };
    },

    /** Cleans a saved daily block (Profile.migrate). A broken day is simply made again. */
    sanitize(raw) {
        const out = this.blank();
        if (!raw || typeof raw !== 'object') return out;
        out.unclaimed = (Array.isArray(raw.unclaimed) ? raw.unclaimed : [])
            .filter(e => e && DAILY_REWARDS[e.mode])
            .map(e => ({ mode: e.mode, date: String(e.date || '') }))
            .slice(0, 30);
        const modes = raw.modes && typeof raw.modes === 'object' ? raw.modes : null;
        const okMode = m => m && typeof m === 'object' && Array.isArray(m.restrictions) &&
            m.restrictions.every(r => r && DAILY_RESTRICTIONS[r.id]) &&
            m.deck && Array.isArray(m.deck.cards) && m.deck.cards.every(id => getCardData(id));
        // A mode missing from an older save (Extreme) is added by today().
        const present = modes ? DAILY_MODES.filter(m => modes[m.id]) : [];
        if (typeof raw.date === 'string' && present.length && present.every(m => okMode(modes[m.id]))) {
            out.date = raw.date;
            out.modes = {};
            const int = v => Math.max(0, Math.floor(Number(v) || 0));
            for (const m of present) {
                const src = modes[m.id];
                out.modes[m.id] = {
                    restrictions: src.restrictions.map(r => Object.assign({}, r, Array.isArray(r.setIds) ? { setIds: r.setIds.slice() } : {})),
                    deck: {
                        name: String(src.deck.name || `Daily challenge (${m.name})`),
                        cards: src.deck.cards.slice(),
                        energyTypes: cleanEnergyTypes(src.deck.energyTypes),
                        mainType: String(src.deck.mainType || ''),
                        leader: src.deck.leader && getCardData(src.deck.leader) ? src.deck.leader : null
                    },
                    streak: int(src.streak), bestStreak: int(src.bestStreak),
                    played: int(src.played), won: int(src.won),
                    done: !!src.done
                };
            }
        }
        return out;
    }
};
