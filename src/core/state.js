// ============================================================================
// GAME STATE
//
// One factory builds a side, so a new game can never inherit stale flags (the
// original resetAndStartNewGame() rebuilt sides with only a subset of their
// fields, letting auras and shields leak between games).
//
// All transient state lives under `.flags`, on both sides and creatures, so a
// full reset is one assignment rather than a hand-maintained field list.
// ============================================================================

const BENCH_SIZE = 3;
const POINTS_TO_WIN = 3;
const MAX_TURNS = 30;
const HAND_SIZE = 5;
const FIRST_EVOLUTION_TURN = 3;

/** Thrown to unwind the resolution pipeline the moment the game ends. */
class GameOverSignal extends Error {
    constructor() {
        super('game over');
        this.name = 'GameOverSignal';
    }
}

function createSide() {
    return {
        deck: [],
        hand: [],
        active: null,
        bench: new Array(BENCH_SIZE).fill(null),
        discardPile: [],
        points: 0,
        selectedDeck: null,

        // Per-turn action budget.
        energyAttachedThisTurn: false,
        hasAttacked: false,
        itemUsedThisTurn: false,
        // One accessory per turn, separate from the item limit.
        accessoryUsedThisTurn: false,
        // One Arena per turn (Triumphant Echoes).
        arenaPlayedThisTurn: false,
        // Evolutions this side made this game (Glidroot's Canopy Drift), and
        // its last attack (Snickurl's Reverie Talon).
        evolutionsMade: 0,
        lastAttack: null,           // { name, turn }
        // One voluntary retreat per turn. Forced switches (Phase Shift,
        // Heavenly Retreat, Forceful Flip, promotion after a knockout) do not
        // go through performRetreat, so they never read or set this.
        retreatedThisTurn: false,

        // The energy types this side's deck uses (set by buildDecks), and the
        // type of this turn's energy, rolled at the start of the turn so the
        // player can see it before attaching.
        energyTypes: ENERGY_TYPES.slice(),
        turnEnergyType: null,

        // Full-art copies still in the deck, by card id (set by buildDecks).
        // The deck itself only holds ids; see instanceFromDeck / returnToDeck.
        fullArtLeft: {},
        shinyLeft: {},               // the same for shiny copies

        // Everything else. Cleared wholesale between games and selectively in
        // endTurn(). See turn.js for the lifecycle.
        flags: createSideFlags()
    };
}

function createSideFlags() {
    return {
        // --- Damage bonuses -------------------------------------------------
        booster: false,             // Booster item: +20 to one attack
        powerUpAttacks: 0,          // Power-Up item: +10 to the next 3 attacks
        amuletUntil: null,          // Amulet item: +20 for Neutral attackers
        // Always-on abilities (Aura of Strength, Warrior Mode, Guardian Mode,
        // Camouflage, Mirage Shield...) keep no flags: the rules check the
        // board each time. See creaturesWithAbility() in abilities.js.

        // --- Damage reduction -----------------------------------------------
        // { amount, until } records keyed by id. See grantSideShield().
        // shieldBarrier | galeShield
        shields: {},

        // --- Restrictions on THIS side, as absolute deadlines --------------
        cantAttackUntil: null,      // Quick Reflexes
        cantDealDamageUntil: null,  // Tidal Illusion
        invincibleLockUntil: null,  // Invincible Gambit: the OTHER side deals no damage
        forcedEnergyType: null,     // Starfall Strike: next turn's energy is this type
        forcedEnergyUntil: null,
        cantEvolveUntil: null,      // Cuddle Storm
        cantUseAccessoriesUntil: null, // Cryo Roar, Alloy Clutch
        // Memento Echo: no abilities at all (always-on ones included) on this
        // side's turn with this number.
        abilitiesBlockedTurn: null,

        // --- Crystal Canopy -------------------------------------------------
        abilitiesBlockedUntil: null, // Ability Seal: no abilities on this side's turns
        movesNegatedUntil: null,    // Null Orb: this side's moves only deal printed damage
        benchSafeUntil: null,       // Moor Stomp: this side's bench can't be damaged
        forcedTailsUntil: null,     // Crinkle Crash: this side's next coin flip is tails
        pendantHeads: false,        // Storm Pendant: the next flip of this attack is heads
        lostCreatureOnTurn: null,   // turn number a creature of this side was knocked out (Arcane Pulse)
        retreatTrapUntil: null,     // Celestial Blossom: a retreat costs the new active 40 HP

        // --- Misc -----------------------------------------------------------
        phaseShift: false,          // must swap out after attacking
        guardianCard: null,         // the bench Aegiscelis soaking the next hit (Guardian)
        guardianUntil: null,
        usedItemOnTurn: null,       // turn number, read by Energy Siphon
        evolvedOnTurn: null,        // turn number, read by Thunder Rush
        // --- Triumphant Echoes (victory.js) ---------------------------------
        evolvedPeerOnTurn: null,    // a Victory Peer evolved on this turn (Punk Sprout)
        luckyCharmTurn: null,       // Lucky Charm already used on this turn
        peerFlipActive: false,      // a Victory Peer's attack or ability is flipping coins
        galeTails: false,           // Gale Laurel: this attack's first coin lands on tails
        // Triumphant Echoes promos
        cantAttachEnergyUntil: null, // Doom Toll: this side can't attach its turn energy
        handLockedUntil: null,      // Gridlock: this side can't play cards from its hand
        forcedEnergySource: null,   // the card that forced forcedEnergyType (for the message)
        rallyHornTurn: null,        // Rally Horn: Victory Peers' attacks cost one less Neutral this turn
        extraAttacks: 0,            // Salt Squall: attacks left after this one, this turn
        extraAttacksTurn: null,
        extraAttacksId: null,       // evolutionId of the creature that may attack again
        fluxCheckDone: false,
        fluxCheckPassed: false
    };
}

function createCreatureFlags() {
    return {
        // --- Restrictions, as absolute deadlines ---------------------------
        cantRetreatUntil: null,     // Ethereal Snare (1), Tempest Hold (2)
        cantAttackUntil: null,      // Wing Slap
        cooldowns: {},              // effectId -> deadline (Overdrive Smash)

        // --- Damage reduction attached to this creature --------------------
        // mindRipple | cottonGuard | monksFury | spectralBurst
        shields: {},

        // --- Queued bonuses for this creature's next attack ----------------
        chillRecharge: false,       // +20
        sproutBoostReady: false,    // +30

        // --- Temporal Rift ---------------------------------------------------
        anchoredUntil: null,        // Anchored Terrain: Mechanic attacks deal it 0
        bloomshroudTurn: null,      // Bloomshroud: the opponent flips on this turn
        bloomshroudSafeTurn: null,  // ...and on tails it is untouchable this turn

        // --- Crystal Canopy --------------------------------------------------
        nextAttackBonus: 0,         // Sweet Sight, Ashfall Boost: +N on its next attack
        untouchableUntil: null,     // Waffle Whirl, Glamour Guard: no damage at all
        flickerUntil: null,         // Forest Flicker: no damage from Celestial / Mystic creatures
        abilityLockUntil: null,     // Ability Lock: its ability doesn't work
        bigMoveGuardUntil: null,    // Chestnut Crush: moves costing 3+ energy deal it 0
        nibbleGuardDone: false,     // Chippa: Nibble Guard's first-attack protection was used

        // --- Set during an attack, consumed by the damage pipeline ---------
        hallucinationFlip: null
    };
}

// ---------------------------------------------------------------------------
// Shields. One uniform record shape so the damage pipeline can read every
// shield the same way, and a new shield in a future set is one table row.
// ---------------------------------------------------------------------------

function grantSideShield(side, key, amount) {
    gameState[side].flags.shields[key] = {
        amount,
        until: Timing.throughOpponentTurn()
    };
}

function grantCreatureShield(card, key, amount) {
    card.flags.shields[key] = {
        amount,
        until: Timing.throughOpponentTurn()
    };
}

/** Returns the live shield record, or null if absent or expired. */
function readShield(bag, key) {
    const entry = bag && bag[key];
    return entry && Timing.active(entry.until) ? entry : null;
}

function consumeShield(bag, key) {
    if (bag) delete bag[key];
}

/** The one place a playable creature/item instance is created. */
function makeCardInstance(cardId) {
    const data = getCardData(cardId);
    const card = {
        id: cardId,
        data,
        damage: 0,
        // Energy attached, per type. Change it only through addEnergyUnits /
        // takeEnergyUnits (or attachEnergyTo / discardEnergyFrom in heal.js).
        energyUnits: emptyEnergyUnits(),
        status: new Set(),
        abilityUsedThisTurn: false,
        evolutionId: newEvolutionId(),
        evolutionChain: [],
        // The art it is shown with: false (normal), true (full art) or
        // 'shiny'. Cosmetic only.
        fullArt: false,
        // The accessory card instance attached to this creature, if any.
        accessory: null,
        flags: createCreatureFlags()
    };
    // `energy` stays the total, which is what retreat costs and the
    // "N damage per energy" moves count. Setting it (test pages only) adds or
    // removes energy of the creature's owner's deck type.
    Object.defineProperty(card, 'energy', {
        enumerable: true,
        get() { return energyUnitsTotal(this.energyUnits); },
        set(n) {
            const diff = Math.max(0, Math.floor(Number(n) || 0)) - energyUnitsTotal(this.energyUnits);
            if (diff > 0) addEnergyUnits(this, defaultEnergyTypeFor(this), diff);
            else if (diff < 0) takeEnergyUnits(this, -diff);
        }
    });
    return card;
}

/**
 * An instance for a card leaving `side`'s deck (draw, opening hand, search).
 * The deck's full-art copies of that card are handed out first, then its shiny ones.
 */
function instanceFromDeck(side, cardId) {
    const card = makeCardInstance(cardId);
    const left = gameState[side] && gameState[side].fullArtLeft;
    const shiny = gameState[side] && gameState[side].shinyLeft;
    if (left && left[cardId] > 0) {
        left[cardId]--;
        card.fullArt = true;
    } else if (shiny && shiny[cardId] > 0) {
        shiny[cardId]--;
        card.fullArt = 'shiny';
    }
    return card;
}

/** Puts instances back into `side`'s deck as ids, keeping full-art and shiny counts right. */
function returnToDeck(side, cards) {
    const s = gameState[side];
    if (!s.shinyLeft) s.shinyLeft = {};
    for (const card of cards) {
        s.deck.push(card.id);
        if (card.fullArt === 'shiny') s.shinyLeft[card.id] = (s.shinyLeft[card.id] || 0) + 1;
        else if (card.fullArt) s.fullArtLeft[card.id] = (s.fullArtLeft[card.id] || 0) + 1;
    }
}

/** Adds energy of one type to a creature, with no side effects. */
function addEnergyUnits(card, type, count = 1) {
    if (!card || !ENERGY_TYPES.includes(type) || count <= 0) return;
    card.energyUnits[type] += count;
}

/**
 * Removes `count` energy and returns the types removed. Takes the energy the
 * creature's own moves need least: types its moves never name first, then
 * whichever type it holds most of.
 */
function takeEnergyUnits(card, count = 1, { random = false } = {}) {
    const removed = [];
    if (!card) return removed;
    const wanted = energyTypesUsedBy(card.data);
    for (let i = 0; i < count; i++) {
        const held = ENERGY_TYPES.filter(t => card.energyUnits[t] > 0);
        if (held.length === 0) break;
        if (random) {
            // Every attached energy is equally likely (Energy Snatch).
            const pool = [];
            for (const t of held) for (let k = 0; k < card.energyUnits[t]; k++) pool.push(t);
            const pick = Rng.pick(pool);
            card.energyUnits[pick]--;
            removed.push(pick);
            continue;
        }
        held.sort((a, b) =>
            (wanted.has(a) ? 1 : 0) - (wanted.has(b) ? 1 : 0) ||
            card.energyUnits[b] - card.energyUnits[a]);
        card.energyUnits[held[0]]--;
        removed.push(held[0]);
    }
    return removed;
}

/** The energy type a side's deck hands out, picked at random if it has several. */
function rollEnergyType(side) {
    const types = (side && gameState[side] && gameState[side].energyTypes) || ENERGY_TYPES;
    return types.length === 1 ? types[0] : Rng.pick(types);
}

/** Fallback type for a creature: its owner's deck type, else its own. */
function defaultEnergyTypeFor(card) {
    const spot = typeof locateCard === 'function' ? locateCard(card) : null;
    const types = spot && gameState[spot.side].energyTypes;
    if (types && types.length) return types[0];
    const own = card && card.data && card.data.type;
    return ENERGY_TYPES.includes(own) ? own : ENERGY_TYPES[0];
}

/** Restores an instance to pristine condition (Revive Crystal). */
function resetCardInstance(card) {
    // Elemental Shift changes `data` on the instance; a fresh card has its printed type.
    card.data = getCardData(card.id) || card.data;
    card.accessory = null;
    card.damage = 0;
    card.energyUnits = emptyEnergyUnits();
    card.status = new Set();
    card.abilityUsedThisTurn = false;
    card.flags = createCreatureFlags();
    return card;
}

const gameState = {
    player: createSide(),
    opponent: createSide(),
    currentTurn: null,          // 'player' | 'opponent'
    // The side that won the opening coin flip. On global turn 1 that side
    // skips its draw and cannot attack (see isStarterFirstTurn).
    firstTurnSide: null,
    turnNumber: 0,
    phase: 'deckSelection',     // deckSelection | setup | playing | gameOver
    setupReady: { player: false, opponent: false },
    // What each side did this match, for the per-card achievements.
    track: createMatchTrack(),
    busy: false,                // true while a resolution pipeline is running
    attackingSide: null,        // set while an attack resolves (Mind Trap)
    // The Arena in play, shared by both players: { card, side (its owner) } or null.
    arena: null
};

const turnTracker = {
    playedThisTurn: new Set(),  // evolutionIds played this turn
    evolvedThisTurn: new Set(), // evolutionIds evolved this turn

    clear() {
        this.playedThisTurn.clear();
        this.evolvedThisTurn.clear();
    }
};

function resetGameState() {
    gameState.player = createSide();
    gameState.opponent = createSide();
    gameState.currentTurn = null;
    gameState.firstTurnSide = null;
    gameState.turnNumber = 0;
    gameState.phase = 'deckSelection';
    gameState.setupReady = { player: false, opponent: false };
    gameState.track = createMatchTrack();
    gameState.busy = false;
    gameState.attackingSide = null;
    gameState.arena = null;
    turnTracker.clear();
}

// ---------------------------------------------------------------------------
// Match tracking, read by the per-card achievements at the end of a game.
// `played` holds card ids a side put into play (setup, bench, evolution, an
// item it used); `attacks` counts attacks by the id of the attacking card.
// ---------------------------------------------------------------------------

function createMatchTrack() {
    return {
        // retreats, starterId / starterKO: the Weekly Pass's win conditions.
        player: { played: new Set(), attacks: {}, retreats: 0, starterId: null, starterKO: false },
        opponent: { played: new Set(), attacks: {}, retreats: 0, starterId: null, starterKO: false }
    };
}

function trackPlayed(side, cardId) {
    const t = gameState.track && gameState.track[side];
    if (t && cardId) t.played.add(cardId);
}

function trackAttack(side, cardId) {
    const t = gameState.track && gameState.track[side];
    if (t && cardId) t.attacks[cardId] = (t.attacks[cardId] || 0) + 1;
}

/** Card ids still on a side's board, evolution chains included. */
function cardsStillInPlay(side) {
    const ids = new Set();
    for (const card of creaturesInPlay(side)) {
        ids.add(card.id);
        for (const previous of card.evolutionChain || []) ids.add(previous.id);
    }
    return ids;
}

/**
 * The first-turn rule: the side that goes first skips its turn-1 draw and
 * cannot attack on turn 1. It may still attach energy, play and evolve
 * (evolution is blocked before turn 3 anyway). Simulated across 25,600
 * AI-vs-AI games, this brought first-player wins from 63% to 54%.
 */
function isStarterFirstTurn(side) {
    return gameState.turnNumber === 1 && !!gameState.firstTurnSide &&
        gameState.firstTurnSide === side;
}

// ---------------------------------------------------------------------------
// Board accessors
// ---------------------------------------------------------------------------

function sideState(side) {
    return gameState[side];
}

/** Active + bench, excluding empty slots. */
function creaturesInPlay(side) {
    const s = gameState[side];
    const out = [];
    if (s.active) out.push(s.active);
    for (const c of s.bench) if (c) out.push(c);
    return out;
}

function benchCreatures(side) {
    return gameState[side].bench.filter(c => c !== null);
}

function benchIndexOf(side, card) {
    return gameState[side].bench.indexOf(card);
}

function emptyBenchSlots(side) {
    const out = [];
    gameState[side].bench.forEach((c, i) => { if (!c) out.push(i); });
    return out;
}

/** Locates a card on the board: { side, location, index } or null. */
function locateCard(card) {
    for (const side of SIDES) {
        if (gameState[side].active === card) {
            return { side, location: 'active', index: null };
        }
        const i = gameState[side].bench.indexOf(card);
        if (i !== -1) return { side, location: 'bench', index: i };
    }
    return null;
}

function isGameOver() {
    return gameState.phase === 'gameOver';
}

/** Aborts the current resolution pipeline if the game has ended. */
function assertRunning() {
    if (isGameOver()) throw new GameOverSignal();
}
