// ============================================================================
// TRIUMPHANT ECHOES — Victory Peers and Arenas
//
// Victory Peers are creatures tagged `victoryPeer` (isVictoryPeer in util.js).
// Most of the set's cards count them, so the counting helpers live here, with
// the set's moves, abilities, items, accessories and the new Arena card type.
//
// Arenas: one shared slot on the board (gameState.arena = { card, side }).
// Playing one puts it in the slot for both players; the one it replaces goes
// to its owner's discard pile. One Arena per turn, and not the same Arena as
// the one in play. Its rule is read where it applies (damage.js).
//
// Hooks elsewhere call into this file:
//   actions.js  playCreatureToBench -> onVictoryPeerBenched (Wild Regrowth, Looming Shadow)
//               evolveCreature      -> flags.evolvedPeerOnTurn (Punk Sprout, Graffiti Lash)
//               drawCards           -> verdantLaurelOnDraw
//   turn.js     beginTurn           -> leekTonic
//   heal.js     attachEnergyTo      -> echoBatteryBonus
//   knockout.js partingGift (a "when knocked out" ability)
//   items.js    ItemRegistry.use    -> Lucky Rind; accessoryFits -> Victory Peer only
//   combat.js   resolveAttack       -> Gale Laurel / Lucky Charm coins, Steady and Iron Laurel
//   effects.js  coinOverride        -> Lucky Charm, Gale Laurel
//   damage.js   modifiers           -> Victory Boost, Peer Pressure, the Arenas, Fair Play Badge
// ============================================================================

// ---------------------------------------------------------------------------
// Counting Victory Peers
// ---------------------------------------------------------------------------

/** A side's Victory Peers in play (active + bench). */
function peersInPlay(side) {
    return creaturesInPlay(side).filter(isVictoryPeer);
}

/** A side's benched Victory Peers. */
function benchedPeers(side) {
    return benchCreatures(side).filter(isVictoryPeer);
}

/** A bench with all 3 spots taken by Victory Peers. */
function benchFullOfPeers(side) {
    return benchedPeers(side).length >= BENCH_SIZE;
}

/** Victory Peer cards in a side's discard pile (each card of an evolution line counts). */
function peersInDiscard(side) {
    return gameState[side].discardPile.filter(c => isVictoryPeer(c.data)).length;
}

function energyOnPeers(side) {
    return peersInPlay(side).reduce((sum, c) => sum + c.energy, 0);
}

// ---------------------------------------------------------------------------
// Arenas
// ---------------------------------------------------------------------------

const ArenaRegistry = {
    arenas: new Map(),
    used: new Map(),            // coverage for the test page

    register(id, def) { this.arenas.set(id, Object.assign({ id }, def)); },
    get(id) { return id ? this.arenas.get(id) || null : null; },
    has(id) { return this.arenas.has(id); },
    ids() { return Array.from(this.arenas.keys()); },
    note(id) { this.used.set(id, (this.used.get(id) || 0) + 1); },

    canPlay(card, side) {
        if (!card || !isArena(card.data)) return { ok: false, reason: 'Not an Arena.' };
        if (gameState.phase !== 'playing' || gameState.currentTurn !== side) return { ok: false, reason: 'Not your turn.' };
        const s = gameState[side];
        if (s.hasAttacked) return { ok: false, reason: 'You have already attacked.' };
        if (handLocked(side)) return { ok: false, reason: HAND_LOCK_REASON };
        if (s.arenaPlayedThisTurn) return { ok: false, reason: 'Only one Arena card per turn.' };
        if (!this.get(card.data.arenaEffect)) return { ok: false, reason: `Arena "${card.data.arenaEffect}" is not implemented.` };
        const now = gameState.arena;
        if (now && now.card.data.arenaEffect === card.data.arenaEffect) return { ok: false, reason: `${card.data.name} is already in play.` };
        return { ok: true };
    },

    /** Puts an Arena from hand into the shared slot. */
    async play(card, side) {
        const check = this.canPlay(card, side);
        if (!check.ok) { Log.warn(check.reason); return false; }
        const s = gameState[side];
        await showcaseCard(side, card.id, { label: `${subject(side)} ${verb(side, 'plays', 'play')} ${card.data.name}` });
        const index = s.hand.indexOf(card);
        if (index !== -1) s.hand.splice(index, 1);
        const old = gameState.arena;
        if (old) gameState[old.side].discardPile.push(old.card);
        gameState.arena = { card, side };
        s.arenaPlayedThisTurn = true;
        trackPlayed(side, card.id);
        this.note(card.data.arenaEffect);
        Render.all();
        await Log.say(`${subject(side)} ${verb(side, 'plays', 'play')} the Arena ${card.data.name}` +
            (old ? `, replacing ${old.card.data.name}.` : '.') + ` ${cardText(card.id, 'arena')}`,
            { kind: 'item', icon: '🏟️', side });
        return true;
    },

    /** Would the AI play this Arena now? */
    aiWants(card, side) {
        if (!this.canPlay(card, side).ok) return false;
        const def = this.get(card.data.arenaEffect);
        return def && def.aiWants ? def.aiWants(side) : true;
    }
};

/** The Arena in play has this effect id. */
function arenaIs(effectId) {
    return !!gameState.arena && gameState.arena.card.data.arenaEffect === effectId;
}

// Victory Peers take 10 less damage from attacks (both players): helps the side with more of them.
ArenaRegistry.register('peerSanctuary', {
    aiWants: side => peersInPlay(side).length >= peersInPlay(foeOf(side)).length && peersInPlay(side).length > 0
});
// Victory Peers take 10 more damage from attacks (both players): helps the side with fewer of them.
ArenaRegistry.register('rivalColiseum', {
    aiWants: side => peersInPlay(foeOf(side)).length > peersInPlay(side).length
});

/** Damage change the Arena makes to an attack on `target` (damage.js). */
function arenaDamageDelta(target) {
    if (!isVictoryPeer(target)) return 0;
    if (arenaIs('peerSanctuary')) return -10;
    if (arenaIs('rivalColiseum')) return 10;
    return 0;
}

// ---------------------------------------------------------------------------
// Hooks from the rest of the engine
// ---------------------------------------------------------------------------

/** A Victory Peer was played from hand onto the bench. */
async function onVictoryPeerBenched(side, card) {
    if (!isVictoryPeer(card)) return;
    const s = gameState[side];
    const active = s.active;
    if (!active) return;
    // Wild Regrowth (Vandalweed, while active): heal 20.
    if (hasAbilityAt(active, 'wildRegrowth', 'active') && active.damage > 0) {
        AbilityRegistry.noteTriggered('wildRegrowth');
        await Log.say(`${creatureName(active, side)}'s Wild Regrowth!`, { kind: 'ability', icon: '🌿', pace: 0.5 });
        await healCreature(active, 20, { side });
    }
    // Looming Shadow (Loomarok, while active): 30 damage to the opponent's active creature.
    const foe = foeOf(side);
    const target = gameState[foe].active;
    if (hasAbilityAt(active, 'loomingShadow', 'active') && target) {
        AbilityRegistry.noteTriggered('loomingShadow');
        await Log.say(`${creatureName(active, side)}'s Looming Shadow strikes!`, { kind: 'ability', icon: '🌑', pace: 0.5 });
        await damageCreature(target, 30, { side: foe, location: 'active', source: { card: active, side, kind: 'ability' }, reason: 'Looming Shadow' });
        await resolveKnockouts();
    }
}

/** Leek Tonic (Leeklash): at the start of its owner's turn, heal 10 from each of their Victory Peers. */
async function leekTonic(side) {
    const tonics = creaturesWithAbility(side, 'leekTonic');
    if (!tonics.length) return;
    for (const tonic of tonics) {
        const hurt = peersInPlay(side).filter(c => c.damage > 0);
        if (!hurt.length) continue;
        AbilityRegistry.noteTriggered('leekTonic');
        await Log.say(`${creatureName(tonic, side)}'s Leek Tonic heals the Victory Peers.`, { kind: 'ability', icon: '🥬', pace: 0.5 });
        for (const c of hurt) await healCreature(c, 10, { side });
    }
}

/** Verdant Laurel: each card drawn heals 20 from the creature wearing it. Synchronous, as drawCards is. */
function verdantLaurelOnDraw(side, drawn) {
    if (!drawn) return;
    for (const c of creaturesInPlay(side)) {
        if (!accessoryOn(c, 'verdantLaurel') || c.damage <= 0 || healBlockedBy(c, side)) continue;
        const before = c.damage;
        c.damage = Math.max(0, c.damage - 20 * drawn);
        AccessoryRegistry.note('verdantLaurel');
        Log.write(`${creatureName(c, side)}'s Verdant Laurel: healed ${before - c.damage} HP.`, { kind: 'heal', icon: '🌱' });
    }
}

/** Echo Battery: each time energy is attached to its creature, a coin for 1 more. */
async function echoBatteryBonus(card, opts) {
    if (opts.noEcho || !accessoryOn(card, 'echoBattery')) return;
    AccessoryRegistry.note('echoBattery');
    // The owner's own coin, whoever's turn it is: nothing can force it.
    const flip = Rng.rawFlip();
    await Log.coin(flip, `${creatureName(card, opts.side)}'s Echo Battery`);
    if (flip === 'heads') await attachEnergyTo(card, 1, Object.assign({}, opts, { noEcho: true }));
}

/** Parting Gift (Miriboo), when knocked out: its energy moves to a random benched Victory Peer. */
async function partingGift(card, side) {
    const to = Rng.pick(benchedPeers(side));
    const total = energyUnitsTotal(card.energyUnits);
    if (!to || !total) {
        await Log.say(to ? 'It had no energy to pass on.' : 'No benched Victory Peer to receive its energy.', { kind: 'info', pace: 0.5 });
        return;
    }
    for (const t of ENERGY_TYPES) addEnergyUnits(to, t, card.energyUnits[t]);
    card.energyUnits = emptyEnergyUnits();
    Render.board();
    await Log.say(`${total} energy moves to ${creatureName(to, side)}.`, { kind: 'ability', icon: '🎁', pace: 0.6 });
}

/**
 * Lucky Rind (Pitayern, always on): when an item heals one of its owner's
 * Victory Peers, flip a coin; heads puts that item back in the hand.
 * `before` maps the side's Victory Peers to their damage before the item.
 */
async function luckyRindAfterItem(card, side, before) {
    const rind = creaturesWithAbility(side, 'luckyRind')[0];
    if (!rind) return;
    const healed = [...before].some(([c, dmg]) => c.damage < dmg);
    if (!healed) return;
    AbilityRegistry.noteTriggered('luckyRind');
    const flip = Rng.rawFlip();
    await Log.coin(flip, `${creatureName(rind, side)}'s Lucky Rind`);
    if (flip !== 'heads') return;
    const s = gameState[side];
    const i = s.discardPile.lastIndexOf(card);
    if (i !== -1) s.discardPile.splice(i, 1);
    s.hand.push(card);
    Render.all();
    await Log.say(`${card.data.name} goes back to ${possessive(side).toLowerCase()} hand.`, { kind: 'ability', icon: '🐉', pace: 0.6 });
}

/**
 * Who forces the next coin, for coinOverride (effects.js). The side whose turn
 * it is: Lucky Charm (Beltanel) makes the first coin of a Victory Peer's attack
 * or ability heads, once a turn; Gale Laurel makes the first coin of an attack
 * against its creature tails. A guarantee of heads from the flipping side's own
 * card wins over Gale Laurel.
 */
function peerCoinOverride(f) {
    const turn = gameState.turnNumber;
    if (f.peerFlipActive && f.luckyCharmTurn !== turn && sideHasAbility(gameState.currentTurn, 'luckyCharm')) {
        f.luckyCharmTurn = turn;
        f.galeTails = false;
        AbilityRegistry.noteTriggered('luckyCharm');
        Log.write('Lucky Charm: the first coin lands on heads.', { kind: 'ability', icon: '🍀' });
        return 'heads';
    }
    if (f.galeTails) {
        f.galeTails = false;
        AccessoryRegistry.note('galeLaurel');
        Log.write('Gale Laurel: the first coin lands on tails.', { kind: 'item', icon: '🍃' });
        return 'tails';
    }
    return null;
}

/** Steady Laurel: the defender flips 4 coins, 10 less damage for each heads. */
async function steadyLaurelReduction(ctx) {
    if (!(ctx.damage > 0) || !accessoryOn(ctx.defender, 'steadyLaurel')) return ctx.damage;
    AccessoryRegistry.note('steadyLaurel');
    const results = [0, 1, 2, 3].map(() => Rng.rawFlip());
    await Log.coins(results, `${creatureName(ctx.defender, ctx.foe)}'s Steady Laurel (4 coins)`);
    const heads = results.filter(r => r === 'heads').length;
    if (!heads) return ctx.damage;
    const dmg = Math.max(0, ctx.damage - 10 * heads);
    await Log.say(`Steady Laurel: -${ctx.damage - dmg} damage (now ${dmg}).`, { kind: 'shield', icon: '🛡️', pace: 0.5 });
    return dmg;
}

/** Iron Laurel: an attack that would knock its creature out flips a coin first; heads, no damage. Then it's discarded. */
async function ironLaurelSaves(ctx) {
    const d = ctx.defender;
    if (!(ctx.damage > 0) || !accessoryOn(d, 'ironLaurel') || d.damage + ctx.damage < maxHp(d)) return false;
    AccessoryRegistry.note('ironLaurel');
    const flip = Rng.rawFlip();
    await Log.coin(flip, `${creatureName(d, ctx.foe)}'s Iron Laurel`);
    const acc = d.accessory;
    d.accessory = null;
    gameState[ctx.foe].discardPile.push(acc);
    Render.board();
    await Log.say(flip === 'heads' ? 'Iron Laurel holds: no damage! Then it breaks.' : 'Iron Laurel breaks.',
        { kind: flip === 'heads' ? 'shield' : 'info', icon: '🛡️', pace: 0.6 });
    return flip === 'heads';
}

// ---------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------

const perCount = (per, count, what) => ({
    async onDamageCalc(ctx) {
        const n = count(ctx);
        await ctx.say(`${n} ${what(n)}: ${per * n} damage.`, { kind: 'damage', pace: 0.5 });
        return per * n;
    }
});
const plusPerCount = (per, count, what) => ({
    async onDamageCalc(ctx) {
        const n = count(ctx);
        if (n) await ctx.say(`${n} ${what(n)}: +${per * n} damage.`, { kind: 'damage', pace: 0.5 });
        return ctx.damage + per * n;
    }
});
const flipsFor = (per, count, label, plus) => ({
    async onDamageCalc(ctx) {
        const n = count(ctx);
        if (!n) {
            await ctx.say('No coins to flip.', { kind: 'info', pace: 0.5 });
            return plus ? ctx.damage : 0;
        }
        const { heads } = await ctx.flipMany(n, ctx.move.name);
        if (heads) await ctx.say(`${heads} heads: ${plus ? '+' : ''}${per * heads} damage.`, { kind: 'damage', pace: 0.5 });
        return (plus ? ctx.damage : 0) + per * heads;
    }
});
const s_ = n => (n === 1 ? '' : 's');
const peerWord = n => `Victory Peer${s_(n)}`;

EffectRegistry.register('blueprintBash', perCount(10,
    ctx => SIDES.reduce((sum, sd) => sum + peersInPlay(sd).filter(c => !!c.data.abilityEffect).length, 0),
    n => `${peerWord(n)} with an ability in play`));

EffectRegistry.register('luckyNibble', {
    async onResolve(ctx) {
        if (await ctx.flip(ctx.move.name) !== 'heads') return;
        const n = drawCards(ctx.side, 1);
        Render.all();
        await ctx.say(n ? `${subject(ctx.side)} ${verb(ctx.side, 'draws', 'draw')} a card.` : 'The deck is empty.', { kind: 'info', pace: 0.5 });
    }
});

EffectRegistry.register('abyssalMaw', {
    async onResolve(ctx) {
        const n = benchedPeers(ctx.side).length;
        if (!n) { await ctx.say('No benched Victory Peers: no coins to flip.', { kind: 'info', pace: 0.5 }); return; }
        const { heads } = await ctx.flipMany(n, ctx.move.name);
        const hand = ctx.them.hand;
        const back = Math.min(heads, hand.length);
        if (!back) { if (heads) await ctx.say(`${subject(ctx.foe)} ${verb(ctx.foe, 'has', 'have')} no cards in hand.`, { kind: 'info', pace: 0.5 }); return; }
        for (let i = 0; i < back; i++) {
            const card = hand.splice(Rng.int(hand.length), 1)[0];
            returnToDeck(ctx.foe, [card]);
        }
        ctx.them.deck = Rng.shuffle(ctx.them.deck);
        Render.all();
        await ctx.say(`${back} card${s_(back)} from ${possessive(ctx.foe).toLowerCase()} hand go${back === 1 ? 'es' : ''} back into the deck.`, { kind: 'info', icon: '🌊', pace: 0.6 });
    }
});

EffectRegistry.register('vintageSpritz', {
    async onDamageCalc(ctx) {
        if (benchFullOfPeers(ctx.side)) return ctx.damage;
        await ctx.say('The bench is not full of Victory Peers: no damage.', { kind: 'info', pace: 0.5 });
        return 0;
    }
});

EffectRegistry.register('cellarStrike', {
    async onResolve(ctx) {
        if (benchFullOfPeers(ctx.side)) return;
        await ctx.say('The bench is not full of Victory Peers: 30 recoil.', { kind: 'damage', pace: 0.5 });
        await damageCreature(ctx.attacker, 30, { side: ctx.side, reason: ctx.move.name });
    }
});

EffectRegistry.register('grandCru', {
    async onResolveIfTargetAlive(ctx) {
        if (!benchFullOfPeers(ctx.side)) return;
        await ctx.status(ctx.defender, 'rust');
        await ctx.status(ctx.defender, 'hallucination');
    }
});
EffectRegistry.register('reserveBurst', bonusIf(60, ctx => benchFullOfPeers(ctx.side), () => 'A bench full of Victory Peers'));

const evolvedPeerThisTurn = ctx => ctx.me.flags.evolvedPeerOnTurn === gameState.turnNumber;
EffectRegistry.register('punkSprout', bonusIf(30, evolvedPeerThisTurn, () => 'A Victory Peer evolved this turn'));
EffectRegistry.register('graffitiLash', bonusIf(50, evolvedPeerThisTurn, () => 'A Victory Peer evolved this turn'));

EffectRegistry.register('noDamageVsPeer', {
    async onDamageCalc(ctx) {
        if (!isVictoryPeer(ctx.defender)) return ctx.damage;
        await ctx.say(`${ctx.defender.data.name} is a Victory Peer: no damage.`, { kind: 'info', pace: 0.5 });
        return 0;
    }
});

const allHeads = amount => ({
    async onDamageCalc(ctx) {
        const { heads } = await ctx.flipMany(3, ctx.move.name, { need: 'all' });
        if (heads === 3) { await ctx.say(`All heads: ${amount} damage!`, { kind: 'damage', pace: 0.5 }); return amount; }
        await ctx.say('Not all heads: no damage.', { kind: 'info', pace: 0.5 });
        return 0;
    }
});
EffectRegistry.register('brambleToss', allHeads(20));
EffectRegistry.register('boulderRoll', allHeads(60));

EffectRegistry.register('thermalVerdict', {
    async onResolve(ctx) {
        const n = peersInPlay(ctx.side).length;
        if (!n) return;
        const { heads } = await ctx.flipMany(n, ctx.move.name, { need: 'count' });
        if (heads < 2) { await ctx.say('Fewer than 2 heads: no protection.', { kind: 'info', pace: 0.5 }); return; }
        ctx.attacker.flags.untouchableUntil = Timing.throughOpponentTurn();
        await ctx.say(`${creatureName(ctx.attacker, ctx.side)} can't be damaged during the opponent's next turn!`, { kind: 'ability', icon: '🔥' });
    }
});

EffectRegistry.register('peerfallPower10', plusPerCount(10, ctx => peersInDiscard(ctx.side), n => `${peerWord(n)} in the discard pile`));
EffectRegistry.register('peerfallPower20', plusPerCount(20, ctx => peersInDiscard(ctx.side), n => `${peerWord(n)} in the discard pile`));

EffectRegistry.register('discordNote', {
    async onResolveIfTargetAlive(ctx) {
        if (peersInPlay(ctx.side).length <= peersInPlay(ctx.foe).length) return;
        await ctx.status(ctx.defender, 'flux');
        await ctx.status(ctx.defender, 'hex');
    }
});
EffectRegistry.register('perfectHarmony', bonusIf(70,
    ctx => peersInPlay(ctx.side).length > 0 && peersInPlay(ctx.side).every(c => c.damage === 0), () => 'No Victory Peer has damage'));

EffectRegistry.register('grandExpedition', {
    async onResolve(ctx) {
        for (const c of benchCreatures(ctx.side).filter(c => !isVictoryPeer(c))) {
            await damageCreature(c, 100, { side: ctx.side, location: 'bench', reason: ctx.move.name });
        }
    }
});

EffectRegistry.register('peerlessDrive', {
    async onResolve(ctx) {
        const n = benchedPeers(ctx.side).length;
        if (!n) return;
        const drawn = drawCards(ctx.side, n);
        Render.all();
        await ctx.say(`${subject(ctx.side)} ${verb(ctx.side, 'draws', 'draw')} ${drawn} card${s_(drawn)}.`, { kind: 'info', pace: 0.5 });
    }
});

EffectRegistry.register('twinLash', {
    async onResolve(ctx) { await ctx.unenergy(ctx.attacker, 1, ctx.side); }
});

EffectRegistry.register('friendlyGamble', flipsFor(10, ctx => benchedPeers(ctx.side).length, 'Friendly Gamble', false));
EffectRegistry.register('allianceImpact', flipsFor(30, ctx => benchedPeers(ctx.side).length, 'Alliance Impact', true));
EffectRegistry.register('smeltFlip', flipsFor(10, () => peersInPlay('player').length + peersInPlay('opponent').length, 'Smelt Flip', false));
EffectRegistry.register('forgeFlurry', flipsFor(30, () => peersInPlay('player').length + peersInPlay('opponent').length, 'Forge Flurry', false));

/** Discards a benched creature without a knockout: no point for anyone. */
async function sacrificeBenched(side, card) {
    const s = gameState[side];
    const i = s.bench.indexOf(card);
    if (i === -1) return;
    await Status.clear(card, { silent: true });
    discardCreature(side, card);
    s.bench[i] = null;
    Render.all();
    await Log.say(`${creatureName(card, side)} is discarded.`, { kind: 'info', icon: '🕊️', pace: 0.5 });
}

/** Victorious Sacrifice: up to `max` benched Victory Peers, +`per` damage for each. */
const sacrifice = (per, max) => ({
    async onDamageCalc(ctx) {
        let n = 0;
        while (n < max && benchedPeers(ctx.side).length) {
            const pick = await ctx.chooseMyCreature({
                title: `${ctx.move.name}: discard a benched Victory Peer for +${per} damage?`,
                filter: c => c.location === 'bench' && isVictoryPeer(c.card),
                cancellable: true,
                // The AI gives up its weakest Victory Peers while the attack still needs damage.
                aiPick: cands => {
                    const need = remainingHp(ctx.defender) - ctx.damage - per * n;
                    if (need <= 0) return null;
                    return cands.slice().sort((a, b) => remainingHp(a.card) - remainingHp(b.card))[0];
                }
            });
            if (!pick) break;
            await sacrificeBenched(ctx.side, pick.card);
            n++;
        }
        if (n) await ctx.say(`${n} Victory Peer${s_(n)} discarded: +${per * n} damage.`, { kind: 'damage', pace: 0.5 });
        return ctx.damage + per * n;
    }
});
EffectRegistry.register('victoriousSacrifice1', sacrifice(50, 1));
EffectRegistry.register('victoriousSacrificeMany', sacrifice(30, BENCH_SIZE));

EffectRegistry.register('revealBarrage', {
    async onDamageCalc(ctx) {
        const top = [];
        for (let i = 0; i < 3 && ctx.me.deck.length; i++) top.push(instanceFromDeck(ctx.side, ctx.me.deck.pop()));
        if (!top.length) { await ctx.say('The deck is empty.', { kind: 'info', pace: 0.5 }); return 0; }
        const peers = top.filter(c => isVictoryPeer(c));
        for (const c of top) (isVictoryPeer(c) ? ctx.me.hand : ctx.me.discardPile).push(c);
        Render.all();
        await ctx.say(`Revealed ${top.map(c => c.data.name).join(', ')}: ${peers.length} Victory Peer${s_(peers.length)} to the hand, ` +
            `${top.length - peers.length} discarded. ${50 * peers.length} damage.`, { kind: 'damage', pace: 0.7 });
        return 50 * peers.length;
    }
});

for (const per of [10, 20, 30]) {
    EffectRegistry.register(`victoryCascade${per}`, perCount(per, ctx => peersInPlay(ctx.side).length, n => `${peerWord(n)} in play`));
}
EffectRegistry.register('synergyStrike10', perCount(10, ctx => energyOnPeers(ctx.side), n => `energy on the Victory Peers`));
EffectRegistry.register('synergyStrike20', perCount(20, ctx => energyOnPeers(ctx.side), n => `energy on the Victory Peers`));

EffectRegistry.register('spikedRind', bonusIf(40,
    ctx => peersInPlay(ctx.side).length > 0 && peersInPlay(ctx.side).every(c => !!c.accessory), () => 'Every Victory Peer has an accessory'));

EffectRegistry.register('silkCharge', {
    async onResolve(ctx) {
        const n = benchedPeers(ctx.side).length;
        if (!n) { await ctx.say('No benched Victory Peers: no coins to flip.', { kind: 'info', pace: 0.5 }); return; }
        const { heads } = await ctx.flipMany(n, ctx.move.name);
        if (heads) await ctx.energy(ctx.attacker, heads, ctx.side);
    }
});

EffectRegistry.register('threadLink', {
    async onResolve(ctx) {
        const pick = await ctx.chooseMyCreature({
            title: 'Thread Link: attach an energy to which benched Victory Peer?',
            filter: c => c.location === 'bench' && isVictoryPeer(c.card),
            aiPick: cands => cands.slice().sort((a, b) => a.card.energy - b.card.energy)[0]
        });
        if (pick) await ctx.energy(pick.card, 1, ctx.side);
    }
});

EffectRegistry.register('firestormVolley', {
    async onResolve(ctx) {
        const n = peersInPlay(ctx.side).length;
        for (let i = 0; i < n; i++) {
            const target = Rng.pick(creaturesInPlay(ctx.foe).filter(c => !isFainted(c)));
            if (!target) break;
            await ctx.hit(target, 40, { side: ctx.foe });
        }
    }
});

EffectRegistry.register('chocoStorm', bonusIf(70,
    ctx => new Set(peersInPlay(ctx.side).map(c => getCardType(c.data))).size >= 3, () => 'Victory Peers of 3 types'));

EffectRegistry.register('shardHurl', {
    async onResolve(ctx) {
        const withEnergy = peersInPlay(ctx.side).filter(c => c.energy > 0);
        const from = Rng.pick(withEnergy);
        if (from) await ctx.unenergy(from, 1, ctx.side, null, true);
    }
});

EffectRegistry.register('gemOverload', {
    async onDamageCalc(ctx) {
        const pool = peersInPlay(ctx.side).filter(c => c.energy > 0);
        const total = pool.reduce((s, c) => s + c.energy, 0);
        if (!total) return ctx.damage;
        const options = [];
        for (let i = 0; i <= total; i++) options.push({ label: i === 0 ? 'None' : `${i} (+${50 * i})`, value: i });
        const n = await chooseOptionOf(ctx.side, {
            title: 'Gem Overload: how many energy to discard from your Victory Peers?',
            subtitle: 'Each one adds 50 damage. Benched Victory Peers lose theirs first.',
            options,
            // The AI discards just enough to knock the defender out, if it can.
            aiPick: () => {
                const need = Math.ceil(Math.max(0, remainingHp(ctx.defender) - ctx.damage) / 50);
                return need <= total ? need : 0;
            }
        }) || 0;
        let left = n;
        // Benched ones first, most energy first; the attacker last.
        const order = pool.filter(c => c !== ctx.attacker).sort((a, b) => b.energy - a.energy).concat(pool.filter(c => c === ctx.attacker));
        for (const c of order) {
            if (!left) break;
            const take = Math.min(left, c.energy);
            await ctx.unenergy(c, take, ctx.side);
            left -= take;
        }
        if (n) await ctx.say(`${n} energy discarded: +${50 * n} damage.`, { kind: 'damage', pace: 0.5 });
        return ctx.damage + 50 * n;
    }
});

EffectRegistry.register('glimmerMend', { async onResolve(ctx) { await ctx.heal(ctx.attacker, 10, { side: ctx.side }); } });
EffectRegistry.register('beltaneBreeze', { async onResolve(ctx) { await ctx.heal(ctx.attacker, 20, { side: ctx.side }); } });
EffectRegistry.register('blazeDive', {
    async onResolve(ctx) { await damageCreature(ctx.attacker, 20, { side: ctx.side, reason: ctx.move.name }); }
});

// What the AI expects each move to deal (effects.js EXPECTED_DAMAGE).
Object.assign(EXPECTED_DAMAGE, {
    blueprintBash: (m, v) => 10 * SIDES.reduce((s, sd) => s + peersInPlay(sd).filter(c => !!c.data.abilityEffect).length, 0),
    vintageSpritz: (m, v) => (benchFullOfPeers(v.side) ? m.damage : 0),
    reserveBurst: (m, v) => m.damage + (benchFullOfPeers(v.side) ? 60 : 0),
    punkSprout: (m, v) => m.damage + (gameState[v.side].flags.evolvedPeerOnTurn === gameState.turnNumber ? 30 : 0),
    graffitiLash: (m, v) => m.damage + (gameState[v.side].flags.evolvedPeerOnTurn === gameState.turnNumber ? 50 : 0),
    noDamageVsPeer: (m, v) => (isVictoryPeer(v.defender) ? 0 : m.damage),
    brambleToss: () => 3, boulderRoll: () => 8,
    peerfallPower10: (m, v) => m.damage + 10 * peersInDiscard(v.side),
    peerfallPower20: (m, v) => m.damage + 20 * peersInDiscard(v.side),
    perfectHarmony: (m, v) => m.damage + (peersInPlay(v.side).every(c => c.damage === 0) ? 70 : 0),
    friendlyGamble: (m, v) => 5 * benchedPeers(v.side).length,
    allianceImpact: (m, v) => m.damage + 15 * benchedPeers(v.side).length,
    smeltFlip: () => 5 * (peersInPlay('player').length + peersInPlay('opponent').length),
    forgeFlurry: () => 15 * (peersInPlay('player').length + peersInPlay('opponent').length),
    victoriousSacrifice1: (m, v) => m.damage + (benchedPeers(v.side).length ? 50 : 0),
    victoriousSacrificeMany: (m, v) => m.damage + 30 * benchedPeers(v.side).length,
    revealBarrage: () => 40,
    victoryCascade10: (m, v) => 10 * peersInPlay(v.side).length,
    victoryCascade20: (m, v) => 20 * peersInPlay(v.side).length,
    victoryCascade30: (m, v) => 30 * peersInPlay(v.side).length,
    synergyStrike10: (m, v) => 10 * energyOnPeers(v.side),
    synergyStrike20: (m, v) => 20 * energyOnPeers(v.side),
    spikedRind: (m, v) => m.damage + (peersInPlay(v.side).every(c => !!c.accessory) ? 40 : 0),
    chocoStorm: (m, v) => m.damage + (new Set(peersInPlay(v.side).map(c => getCardType(c.data))).size >= 3 ? 70 : 0),
    gemOverload: (m, v) => m.damage + 50 * Math.min(2, energyOnPeers(v.side)),
    firestormVolley: (m, v) => 20 * peersInPlay(v.side).length
});

// ---------------------------------------------------------------------------
// Abilities
// ---------------------------------------------------------------------------

AbilityRegistry.register('peerPressure', passiveAbility('This creature takes 10 less damage for each Victory Peer you have in play.'));
AbilityRegistry.register('wildRegrowth', passiveAbility('While active, it heals 20 HP each time you put a Victory Peer on your bench.'));
AbilityRegistry.register('partingGift', passiveAbility('When knocked out, all its energy moves to a random benched Victory Peer.'));
AbilityRegistry.register('victoryBoost', passiveAbility("Your Victory Peers' attacks do 10 more damage."));
AbilityRegistry.register('loomingShadow', passiveAbility("While active, each time you bench a Victory Peer it does 30 damage to the opponent's active creature."));
AbilityRegistry.register('luckyRind', passiveAbility('When an item heals one of your Victory Peers, flip a coin: heads, the item goes back to your hand.'));
AbilityRegistry.register('leekTonic', passiveAbility('At the start of your turn, your Victory Peers heal 10 HP.'));
AbilityRegistry.register('luckyCharm', passiveAbility("The first coin you flip each turn for a Victory Peer's attack or ability is heads."));

/** Peer Mulch / Grove Mulch: discard a Stage 1 Victory Peer from hand to fully heal one / all Victory Peers. */
const mulch = all => ({
    requires(ctx) {
        if (!ctx.me.hand.some(c => isVictoryPeer(c) && c.data.stage === 'Stage 1')) return { ok: false, reason: 'No Stage 1 Victory Peer in your hand.' };
        if (!peersInPlay(ctx.side).some(c => c.damage > 0)) return { ok: false, reason: 'No damaged Victory Peer.' };
        return { ok: true };
    },
    async use(ctx) {
        const hand = ctx.me.hand.filter(c => isVictoryPeer(c) && c.data.stage === 'Stage 1');
        const i = await ctx.chooseCard({ cards: hand, title: 'Discard which Stage 1 Victory Peer?',
            aiPick: cards => cards.reduce((w, c, k) => (handCardKeepScore(c) < handCardKeepScore(cards[w]) ? k : w), 0) });
        const card = hand[typeof i === 'number' ? i : 0];
        ctx.me.hand.splice(ctx.me.hand.indexOf(card), 1);
        ctx.me.discardPile.push(card);
        Render.all();
        await ctx.say(`${card.data.name} is discarded.`, { kind: 'info', pace: 0.4 });
        if (all) {
            for (const c of peersInPlay(ctx.side)) if (c.damage > 0) await ctx.heal(c, c.damage, { side: ctx.side });
            return;
        }
        const pick = await ctx.chooseMyCreature({
            title: 'Fully heal which Victory Peer?',
            filter: c => isVictoryPeer(c.card) && c.card.damage > 0,
            aiPick: cands => cands.slice().sort((a, b) => b.card.damage - a.card.damage)[0]
        });
        if (pick) await ctx.heal(pick.card, pick.card.damage, { side: ctx.side });
    },
    aiWants: ctx => peersInPlay(ctx.side).some(c => c.damage >= 40)
});
AbilityRegistry.register('peerMulch', mulch(false));
AbilityRegistry.register('groveMulch', mulch(true));

AbilityRegistry.register('webTransfer', {
    requires(ctx) {
        if (!ctx.card.energy) return { ok: false, reason: 'It has no energy.' };
        if (!ctx.me.active || ctx.me.active === ctx.card || !isVictoryPeer(ctx.me.active)) return { ok: false, reason: 'Your active creature is not a Victory Peer.' };
        return { ok: true };
    },
    async use(ctx) {
        const to = ctx.me.active, from = ctx.card;
        const n = from.energy;
        for (const t of ENERGY_TYPES) addEnergyUnits(to, t, from.energyUnits[t]);
        from.energyUnits = emptyEnergyUnits();
        Render.board();
        await ctx.say(`${n} energy moves to ${creatureName(to, ctx.side)}.`, { kind: 'ability', icon: '🕸️', pace: 0.6 });
    },
    // The AI moves the energy when the active creature can't attack yet.
    aiWants: ctx => !usableMoves(ctx.side).length
});

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------

const needPeer = (test, reason) => ctx => (test(ctx) ? { ok: true } : { ok: false, reason });

ItemRegistry.register('echoSpark', {
    requires: needPeer(ctx => peersInDiscard(ctx.side) > 0 && isVictoryPeer(ctx.me.active),
        'Needs a Victory Peer in your discard pile and one in the active spot.'),
    async use(ctx) { await ctx.energy(ctx.me.active, 1, ctx.side); }
});

ItemRegistry.register('peerSwap', {
    requires: needPeer(ctx => isVictoryPeer(ctx.me.active) && benchedPeers(ctx.side).length > 0,
        'Needs a Victory Peer in the active spot and one on the bench.'),
    async use(ctx) {
        const pick = await ctx.chooseMyCreature({
            title: 'Switch with which benched Victory Peer?',
            filter: c => c.location === 'bench' && isVictoryPeer(c.card),
            cancellable: ctx.side === 'player',
            aiPick: cands => healthiestAttacker(cands)
        });
        if (!pick) return false;
        await swapActiveWithBench(ctx.side, pick.index, { free: true });
    },
    aiWants: ctx => { const a = ctx.me.active; return !!a && (remainingHp(a) <= 30 || !usableMoves(ctx.side).length); }
});

ItemRegistry.register('freshStart', {
    requires: needPeer(ctx => peersInPlay(ctx.side).some(c => c.damage > 0 && c.energy > 0 && !healBlockedBy(c, ctx.side)),
        'Needs a damaged Victory Peer with energy.'),
    async use(ctx) {
        const pick = await ctx.chooseMyCreature({
            title: 'Fresh Start: which Victory Peer?',
            filter: c => isVictoryPeer(c.card) && c.card.damage > 0 && c.card.energy > 0,
            cancellable: ctx.side === 'player',
            aiPick: cands => cands.slice().sort((a, b) => b.card.damage - a.card.damage)[0]
        });
        if (!pick) return false;
        await ctx.unenergy(pick.card, pick.card.energy, ctx.side);
        await ctx.heal(pick.card, pick.card.damage, { side: ctx.side });
    },
    aiWants: ctx => peersInPlay(ctx.side).some(c => c.damage >= 60 && c.energy <= 2)
});

ItemRegistry.register('summitTonic', {
    requires: needPeer(ctx => peersInPlay(ctx.side).some(c => c.data.stage === 'Stage 3' && c.damage > 0),
        'Needs a damaged Stage 3 Victory Peer.'),
    async use(ctx) {
        const pick = await ctx.chooseMyCreature({
            title: 'Summit Tonic: heal which Stage 3 Victory Peer?',
            filter: c => isVictoryPeer(c.card) && c.card.data.stage === 'Stage 3' && c.card.damage > 0,
            cancellable: ctx.side === 'player',
            aiPick: cands => cands.slice().sort((a, b) => b.card.damage - a.card.damage)[0]
        });
        if (!pick) return false;
        await ctx.heal(pick.card, 50, { side: ctx.side });
    },
    aiWants: ctx => peersInPlay(ctx.side).some(c => c.data.stage === 'Stage 3' && c.damage >= 40)
});

ItemRegistry.register('fullHouse', {
    requires: needPeer(ctx => benchFullOfPeers(ctx.side) && ctx.me.deck.length > 0, 'Needs a bench full of Victory Peers.'),
    async use(ctx) {
        const n = drawCards(ctx.side, 3);
        Render.all();
        await ctx.say(`${subject(ctx.side)} ${verb(ctx.side, 'draws', 'draw')} ${n} card${s_(n)}.`, { kind: 'item', pace: 0.5 });
    }
});

// ---------------------------------------------------------------------------
// Accessories (Victory Peers only: accessoryFits in items.js)
// ---------------------------------------------------------------------------

AccessoryRegistry.register('arcaneLaurel', { hpBonus: 30 });
AccessoryRegistry.register('verdantLaurel', {});
AccessoryRegistry.register('ironLaurel', {});
AccessoryRegistry.register('steadyLaurel', {});
AccessoryRegistry.register('galeLaurel', {});
AccessoryRegistry.register('fairPlayBadge', {});
AccessoryRegistry.register('echoBattery', {});

/** Extra rules for the Triumphant Echoes accessories (accessoryFits). */
function peerAccessoryFits(acc, creature) {
    if (!acc.victoryPeerOnly) return true;
    if (!isVictoryPeer(creature)) return false;
    if (acc.accessoryEffect === 'echoBattery') return !!(creature.data || creature).abilityEffect;
    return true;
}

// ===========================================================================
// TRIUMPHANT ECHOES PROMOS (Victory Peer promos, Peer Scout, Rally Horn,
// Calm Sash, Bloom Locket)
// ===========================================================================

/** Rolls `n` dice at once and logs them on one line. */
async function rollDice(n, label) {
    const rolls = [];
    for (let i = 0; i < n; i++) rolls.push(Rng.roll());
    await Log.say(`${label}: rolled ${rolls.join(', ')}.`, { kind: 'info', icon: '🎲', pace: 0.6 });
    return rolls;
}

/** Accessories on Victory Peers in play, both players (Salt Squall). */
function peerAccessoryCount() {
    return SIDES.reduce((sum, sd) => sum + peersInPlay(sd).filter(c => !!c.accessory).length, 0);
}

/** HP left on this side's Victory Peers in play (Gridlock). */
function peerHpLeft(side) {
    return peersInPlay(side).reduce((sum, c) => sum + Math.max(0, remainingHp(c)), 0);
}

/** Rally Horn is on for this creature's side, this turn (util.js effectiveCost). */
function rallyHornActive(card) {
    if (!isVictoryPeer(card)) return false;
    const spot = locateCard(card);
    return !!spot && gameState.currentTurn === spot.side &&
        gameState[spot.side].flags.rallyHornTurn === gameState.turnNumber;
}

/** Chance of at least `k` heads in `n` coins (AI estimates). */
function chanceAtLeast(n, k) {
    if (k <= 0) return 1;
    if (n < k) return 0;
    let p = 0, c = 1;
    for (let i = 0; i <= n; i++) {
        if (i > 0) c = c * (n - i + 1) / i;
        if (i >= k) p += c;
    }
    return p / Math.pow(2, n);
}

/**
 * Pipe Call (Pipelo): benched with 4 Victory Peers in play (counting it), it
 * may evolve at once into a borrowed Dreadpipe, like Vulpite's Vulpetta: not
 * from the deck, and not put in the discard pile when knocked out.
 */
async function pipeCall(side, card) {
    if (!card || card.data.abilityEffect !== 'pipeCall') return;
    const s = gameState[side];
    const at = s.bench.indexOf(card);
    if (at === -1 || peersInPlay(side).length < 4) return;
    if (abilitiesBlocked(side) || Timing.active(card.flags.abilityLockUntil)) return;
    const next = (card.data.nextStageIds || []).map(getCardData).find(d => d && isCreature(d));
    if (!next) return;
    const yes = await chooseOptionOf(side, {
        title: `Pipe Call: evolve ${card.data.name} into a borrowed ${next.name}?`,
        subtitle: "The borrowed card isn't from your deck, and it isn't put in your discard pile when knocked out.",
        options: [{ label: `Evolve into ${next.name}`, value: true }],
        cancellable: true,
        aiPick: () => true
    });
    if (!yes || s.bench[at] !== card) return;
    AbilityRegistry.noteTriggered('pipeCall');
    const evo = makeCardInstance(next.id);
    evo.borrowed = true;
    s.hand.push(evo);
    await Log.say(`${creatureName(card, side)}'s Pipe Call!`, { kind: 'ability', icon: '🎺', pace: 0.5 });
    await evolveCreature(side, s.hand.length - 1, 'bench', at, { borrowed: true });
}

// --- Moves -------------------------------------------------------------------

EffectRegistry.register('doomToll', {
    async onResolve(ctx) {
        const n = peersInPlay(ctx.side).length + peersInDiscard(ctx.side);
        if (!n) return;
        const rolls = await rollDice(n, ctx.move.name);
        const sixes = rolls.filter(r => r === 6).length;
        if (sixes < 2) {
            await ctx.say(`${sixes === 1 ? 'Only one 6' : 'No 6s'}: the bell stays quiet.`, { kind: 'info', pace: 0.5 });
            return;
        }
        ctx.them.flags.cantAttachEnergyUntil = Timing.opponentTurns(1);
        await ctx.say(`${sixes} sixes: ${subject(ctx.foe)} can't attach energy next turn!`, { kind: 'status', icon: '🔔' });
    }
});

EffectRegistry.register('pipeToot', {
    async onResolve(ctx) {
        const n = drawCards(ctx.side, 1);
        Render.all();
        await ctx.say(n ? `${subject(ctx.side)} ${verb(ctx.side, 'draws', 'draw')} a card.` : 'The deck is empty.', { kind: 'info', pace: 0.5 });
    }
});

EffectRegistry.register('gallowsDirge', statusOnDefender('hallucination'));

/** Victory Peer accessories (Laurels, badges, promos) left in this side's deck, one of each. */
function peerAccessoriesInDeck(side) {
    return [...new Set(gameState[side].deck.filter(id => { const d = getCardData(id); return d && isAccessory(d) && d.victoryPeerOnly; }))];
}

EffectRegistry.register('soundSearch', {
    async onResolve(ctx) {
        const ids = peerAccessoriesInDeck(ctx.side);
        if (!ids.length) { await ctx.say('No Victory Peer accessory left in the deck.', { kind: 'info', pace: 0.5 }); return; }
        const options = ids.map(id => makeCardInstance(id));
        const i = await ctx.chooseCard({
            cards: options,
            title: 'Sound Search: take which accessory?',
            subtitle: 'It goes into your hand.',
            // The AI takes one it can attach.
            aiPick: cards => Math.max(0, cards.findIndex(c => AccessoryRegistry.targets(c, ctx.side).length > 0))
        });
        const pick = options[typeof i === 'number' ? i : 0];
        if (!pick) return;
        ctx.me.deck.splice(ctx.me.deck.indexOf(pick.id), 1);
        ctx.me.hand.push(instanceFromDeck(ctx.side, pick.id));
        ctx.me.deck = Rng.shuffle(ctx.me.deck);
        Render.all();
        await ctx.say(`${subject(ctx.side)} ${verb(ctx.side, 'takes', 'take')} ${ctx.side === 'player' ? pick.data.name : 'an accessory'} from the deck.`,
            { kind: 'item', icon: '🎵', pace: 0.6 });
    }
});

EffectRegistry.register('hopBack', {
    async onResolve(ctx) {
        if (ctx.me.active !== ctx.attacker || isFainted(ctx.attacker) || !benchCreatures(ctx.side).length) return;
        const pick = await ctx.chooseMyCreature({
            title: 'Hop Back: switch with a benched creature? (no retreat cost)',
            filter: c => c.location === 'bench',
            cancellable: true,
            // The AI hops back when it's about to be knocked out.
            aiPick: cands => (remainingHp(ctx.attacker) <= 40 ? healthiestAttacker(cands) : null)
        });
        if (pick) await swapActiveWithBench(ctx.side, pick.index, { free: true });
    }
});

const stage3PeersInPlay = side => peersInPlay(side).filter(c => c.data.stage === 'Stage 3').length;
EffectRegistry.register('imperialDecree', perCount(30, ctx => stage3PeersInPlay(ctx.side), n => `Stage 3 ${peerWord(n)} in play`));

EffectRegistry.register('nibbleGuard', {
    async onResolve(ctx) {
        if (ctx.attacker.flags.nibbleGuardDone) return;
        ctx.attacker.flags.nibbleGuardDone = true;
        if (isFainted(ctx.attacker)) return;
        ctx.attacker.flags.untouchableUntil = Timing.throughOpponentTurn();
        await ctx.say(`First attack: ${creatureName(ctx.attacker, ctx.side)} can't be damaged during the opponent's next turn!`, { kind: 'ability', icon: '🛡️' });
    }
});

EffectRegistry.register('omniBurst', {
    async onResolve(ctx) {
        const n = benchedPeers(ctx.side).length;
        if (!n) { await ctx.say('No benched Victory Peers: no dice to roll.', { kind: 'info', pace: 0.5 }); return; }
        const rolls = await rollDice(n, ctx.move.name);
        const odd = rolls.filter(r => r % 2 === 1).length;
        if (!odd) { await ctx.say('No odd rolls.', { kind: 'info', pace: 0.5 }); return; }
        for (let i = 0; i < odd; i++) {
            const target = Rng.pick(benchCreatures(ctx.foe).filter(c => !isFainted(c)));
            if (!target) { await ctx.say(`${subject(ctx.foe)} ${verb(ctx.foe, 'has', 'have')} no benched creature to hit.`, { kind: 'info', pace: 0.5 }); break; }
            await ctx.hit(target, 10, { side: ctx.foe, location: 'bench' });
        }
    }
});

EffectRegistry.register('grooveRescue', {
    async onResolve(ctx) {
        if (await ctx.flip(ctx.move.name) !== 'heads') return;
        const pool = ctx.me.discardPile.filter(c => c.data.itemEffect === 'summitTonic' || c.data.itemEffect === 'fullHouse');
        if (!pool.length) { await ctx.say('No Summit Tonic or Full House in the discard pile.', { kind: 'info', pace: 0.5 }); return; }
        const i = await ctx.chooseCard({
            cards: pool,
            title: 'Groove Rescue: put which item into your hand?',
            // The AI takes the one it could use soonest.
            aiPick: cards => Math.max(0, cards.findIndex(c => c.data.itemEffect === (
                peersInPlay(ctx.side).some(p => p.data.stage === 'Stage 3' && p.damage >= 40) ? 'summitTonic' : 'fullHouse')))
        });
        const card = pool[typeof i === 'number' ? i : 0];
        if (!card) return;
        ctx.me.discardPile.splice(ctx.me.discardPile.indexOf(card), 1);
        ctx.me.hand.push(card);
        Render.all();
        await ctx.say(`${card.data.name} goes back into ${possessive(ctx.side).toLowerCase()} hand.`, { kind: 'item', icon: '🎶', pace: 0.6 });
    }
});

EffectRegistry.register('bloomRevival', {
    async onResolve(ctx) {
        if (isFainted(ctx.attacker)) return;
        const n = peersInDiscard(ctx.side);
        if (!n) { await ctx.say('No Victory Peers in the discard pile: no dice to roll.', { kind: 'info', pace: 0.5 }); return; }
        const rolls = await rollDice(n, ctx.move.name);
        if (!rolls.includes(3)) { await ctx.say('No 3: no revival.', { kind: 'info', pace: 0.5 }); return; }
        if (ctx.attacker.damage > 0) await ctx.heal(ctx.attacker, ctx.attacker.damage, { side: ctx.side });
    }
});

/** Retreat cost points of this side's Victory Peers in play (Aegis Crash). */
const peerRetreatPoints = side => peersInPlay(side).reduce((sum, c) => sum + retreatCost(c), 0);
EffectRegistry.register('aegisCrash', {
    async onDamageCalc(ctx) {
        const n = peerRetreatPoints(ctx.side);
        if (!n) { await ctx.say('No retreat costs to flip for.', { kind: 'info', pace: 0.5 }); return ctx.damage; }
        const { heads } = await ctx.flipMany(n, ctx.move.name, { need: 'count' });
        if (heads >= 5) { await ctx.say(`${heads} heads: +70 damage!`, { kind: 'damage', pace: 0.5 }); return ctx.damage + 70; }
        await ctx.say(`${heads} heads: not enough for the bonus.`, { kind: 'info', pace: 0.5 });
        return ctx.damage;
    }
});

EffectRegistry.register('gridlock', {
    async onResolve(ctx) {
        const hp = peerHpLeft(ctx.side);
        if (hp <= 250) { await ctx.say(`Victory Peers in play have ${hp} HP left: not enough for Gridlock.`, { kind: 'info', pace: 0.5 }); return; }
        ctx.them.flags.handLockedUntil = Timing.opponentTurns(1);
        await ctx.say(`${hp} HP of Victory Peers: ${subject(ctx.foe)} can't play cards from the hand next turn!`, { kind: 'status', icon: '⚙️' });
    }
});

Object.assign(EXPECTED_DAMAGE, {
    imperialDecree: (m, v) => 30 * stage3PeersInPlay(v.side),
    aegisCrash: (m, v) => m.damage + 70 * chanceAtLeast(peerRetreatPoints(v.side), 5)
});
// effects.js hooks the table up to the effects before this file loads, so the
// Triumphant Echoes entries (above and earlier in this file) are hooked up here.
for (const [id, estimator] of Object.entries(EXPECTED_DAMAGE)) {
    const def = EffectRegistry.get(id);
    if (def && !def.expectedDamage) def.expectedDamage = estimator;
}

// --- Abilities -----------------------------------------------------------------

AbilityRegistry.register('pipeCall', passiveAbility('When you bench it with 4 Victory Peers in play (counting it), you may evolve it into a borrowed Dreadpipe.'));

AbilityRegistry.register('gustOmen', {
    requires(ctx) {
        if (energyOnPeers(ctx.side) < 3) return { ok: false, reason: 'Needs at least 3 energy on your Victory Peers.' };
        return { ok: true };
    },
    async use(ctx) {
        const rolls = await rollDice(energyOnPeers(ctx.side), 'Gust Omen');
        const total = rolls.reduce((a, b) => a + b, 0);
        if (total < 13) { await ctx.say(`Total ${total}: the wind stays calm.`, { kind: 'info', pace: 0.5 }); return; }
        ctx.them.flags.forcedEnergyType = 'Wind';
        ctx.them.flags.forcedEnergyUntil = Timing.opponentTurns(1);
        ctx.them.flags.forcedEnergySource = 'Gust Omen';
        await ctx.say(`Total ${total}: ${possessive(ctx.foe).toLowerCase()} next energy is Wind!`, { kind: 'ability', icon: '🌬️' });
    },
    // Only worth it when Wind energy is no use to the opponent.
    aiWants: ctx => !(ctx.them.energyTypes || []).includes('Wind') && !Timing.active(ctx.them.flags.forcedEnergyUntil)
});

AbilityRegistry.register('saltSquall', {
    requires(ctx) {
        if (ctx.me.active !== ctx.card) return { ok: false, reason: 'It must be your active creature.' };
        if (!peerAccessoryCount()) return { ok: false, reason: 'No accessories on Victory Peers in play.' };
        return { ok: true };
    },
    async use(ctx) {
        const { heads } = await ctx.flipMany(peerAccessoryCount(), 'Salt Squall');
        if (!heads) {
            ctx.card.flags.cantAttackUntil = Timing.thisTurn();
            await ctx.say(`No heads: ${creatureName(ctx.card, ctx.side)} can't attack this turn.`, { kind: 'status', icon: '🧂' });
            return;
        }
        ctx.me.flags.extraAttacks = heads - 1;
        ctx.me.flags.extraAttacksTurn = gameState.turnNumber;
        ctx.me.flags.extraAttacksId = ctx.card.evolutionId;
        await ctx.say(`${heads} heads: ${creatureName(ctx.card, ctx.side)} can attack ${heads === 1 ? 'once' : `${heads} times`} this turn.`, { kind: 'ability', icon: '🧂' });
    },
    // With 3+ accessories the odds favour more than one attack.
    aiWants: ctx => peerAccessoryCount() >= 3 && usableMoves(ctx.side).length > 0
});

// --- Items ---------------------------------------------------------------------

ItemRegistry.register('peerScout', {
    requires: needPeer(ctx => ctx.me.deck.length > 0, 'Your deck is empty.'),
    async use(ctx) {
        let drawn = 0, found = null;
        while (ctx.me.deck.length) {
            drawCards(ctx.side, 1);
            drawn++;
            const card = ctx.me.hand[ctx.me.hand.length - 1];
            if (card && isVictoryPeer(card)) { found = card; break; }
        }
        Render.all();
        await ctx.say(`${subject(ctx.side)} ${verb(ctx.side, 'draws', 'draw')} ${drawn} card${s_(drawn)}` +
            (found ? `, stopping at ${ctx.side === 'player' ? found.data.name : 'a Victory Peer'}.` : ': no Victory Peer in the deck.'),
            { kind: 'item', icon: '🔭', pace: 0.6 });
        for (let k = 1; k <= 2; k++) {
            const cards = otherHandCards(ctx);
            if (!cards.length) break;
            const i = await ctx.chooseCard({ cards, title: `Peer Scout: discard a card (${k} of 2)`, aiPick: worstHandCard });
            const card = cards[typeof i === 'number' ? i : 0];
            discardFromHand(ctx.side, card);
            Render.all();
            await ctx.say(`${subject(ctx.side)} ${verb(ctx.side, 'discards', 'discard')} ${card.data.name}.`, { kind: 'item', pace: 0.4 });
        }
    },
    // When the hand has no Victory Peer to bench and the deck still does.
    aiWants: ctx => emptyBenchSlots(ctx.side).length > 0 &&
        !ctx.me.hand.some(c => isVictoryPeer(c) && c.data.stage === 'Stage 1') &&
        ctx.me.deck.some(id => isVictoryPeer(getCardData(id)))
});

ItemRegistry.register('rallyHorn', {
    requires: needPeer(ctx => peersInPlay(ctx.side).length > 0 && ctx.me.flags.rallyHornTurn !== gameState.turnNumber,
        'Needs a Victory Peer in play (and only one Rally Horn a turn counts).'),
    async use(ctx) {
        ctx.me.flags.rallyHornTurn = gameState.turnNumber;
        Render.all();
        await ctx.say(`Rally Horn: ${possessive(ctx.side).toLowerCase()} Victory Peers' attacks cost one less Neutral this turn.`, { kind: 'item', icon: '📯' });
    },
    // When it lets the active Victory Peer use a move it can't pay for yet.
    aiWants(ctx) {
        const a = ctx.me.active;
        if (!a || !isVictoryPeer(a)) return false;
        const payable = () => movesOf(a.data).filter(m => canPayMove(a, m)).length;
        const before = payable();
        const saved = ctx.me.flags.rallyHornTurn;
        ctx.me.flags.rallyHornTurn = gameState.turnNumber;
        const after = gameState.currentTurn === ctx.side ? payable() : before;
        ctx.me.flags.rallyHornTurn = saved;
        return after > before;
    }
});

// --- Accessories ---------------------------------------------------------------

AccessoryRegistry.register('calmSash', {});      // status.js Status.apply
AccessoryRegistry.register('bloomLocket', {});   // heal.js healCreature
