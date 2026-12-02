// ============================================================================
// DAMAGE MODIFIER TABLE
//
// The complete, ordered list of everything that changes an attack's damage.
// Array order IS resolution order, so the whole pipeline is auditable in one
// screen, and both sides run the identical list.
//
// This replaces two hand-maintained sequences of if-blocks (one in the player
// attack path, one in the AI path) that had drifted apart: the AI path was
// missing Cotton Guard entirely and never read Amulet, Chill Recharge, Sprout
// Boost or Thunder Rush, so four of the AI's own cards did nothing.
//
// ADDING A SHIELD OR BONUS FOR A NEW SET: insert one row at the right position.
// ============================================================================

const DAMAGE_MODIFIERS = [

    // --- Attacker bonuses ---------------------------------------------------
    {
        id: 'booster',
        label: 'Booster',
        test: ctx => ctx.me.flags.booster,
        apply: (ctx, dmg) => dmg + 20,
        consume: ctx => { ctx.me.flags.booster = false; }
    },
    {
        id: 'powerUp',
        label: 'Power-Up',
        test: ctx => ctx.me.flags.powerUpAttacks > 0,
        apply: (ctx, dmg) => dmg + 10,
        consume: ctx => { ctx.me.flags.powerUpAttacks--; }
    },
    {
        id: 'hallucination',
        label: 'Hallucination',
        // Heads: +10. Tails: 20 less (the 40 self-damage comes after the attack).
        test: ctx => ctx.attacker.flags.hallucinationFlip === 'heads' || ctx.attacker.flags.hallucinationFlip === 'tails',
        apply: (ctx, dmg) => ctx.attacker.flags.hallucinationFlip === 'heads' ? dmg + 10 : dmg - 20
        // Not consumed here: the pipeline clears the flip after the attack,
        // because the tails branch also has self-damage applied later.
    },
    {
        id: 'superEffective',
        label: 'Super effective',
        // Fair Play Badge (Triumphant Echoes): no super effective bonus against it.
        test: ctx => isSuperEffective(ctx.attackerType, ctx.defenderType) && !accessoryOn(ctx.defender, 'fairPlayBadge'),
        apply: (ctx, dmg) => dmg + 10
    },
    // Always-on abilities of the attacking side (one bonus each, however many
    // copies of the creature are in play).
    {
        id: 'auraOfStrength',
        label: 'Aura of Strength',
        test: ctx => sideHasAbility(ctx.side, 'auraOfStrength') &&
                     benchCreatures(ctx.side).length >= BENCH_SIZE,
        apply: (ctx, dmg) => passiveBonus('auraOfStrength', dmg + 30)
    },
    {
        id: 'sturdyPresence',
        label: 'Sturdy Presence',
        test: ctx => sideHasAbility(ctx.side, 'sturdyPresence'),
        apply: (ctx, dmg) => passiveBonus('sturdyPresence', dmg + 20)
    },
    {
        id: 'warriorMode',
        label: 'Warrior Mode',
        test: ctx => sideHasAbility(ctx.side, 'warriorMode'),
        apply: (ctx, dmg) => passiveBonus('warriorMode', dmg + 10)
    },
    {
        id: 'amulet',
        label: 'Amulet',
        test: ctx => Timing.active(ctx.me.flags.amuletUntil) &&
                     ctx.attackerType === 'Neutral',
        apply: (ctx, dmg) => dmg + 20
    },
    {
        id: 'mysticAmulet',
        label: 'Mystic Amulet',
        test: ctx => accessoryOn(ctx.attacker, 'mysticAmulet'),
        apply: (ctx, dmg) => dmg + 10
    },
    {
        id: 'chillRecharge',
        label: 'Chill Recharge',
        test: ctx => ctx.attacker.flags.chillRecharge,
        apply: (ctx, dmg) => dmg + 20,
        consume: ctx => { ctx.attacker.flags.chillRecharge = false; }
    },
    {
        id: 'sproutBoost',
        label: 'Sprout Boost',
        test: ctx => ctx.attacker.flags.sproutBoostReady,
        apply: (ctx, dmg) => dmg + 30,
        consume: ctx => { ctx.attacker.flags.sproutBoostReady = false; }
    },
    {
        id: 'thunderRush',
        label: 'Thunder Rush',
        // "...if your opponent evolved a creature in the last turn."
        test: ctx => cardAbilityOn(ctx.attacker, 'thunderRush') &&
                     ctx.them.flags.evolvedOnTurn === gameState.turnNumber - 1,
        apply: (ctx, dmg) => passiveBonus('thunderRush', dmg * 2)
    },

    // --- Crystal Canopy attacker bonuses ---------------------------------
    {
        // Sweet Sight, Ashfall Boost: "this creature's next attack does 20 extra damage".
        id: 'nextAttackBonus',
        label: 'Charged attack',
        test: ctx => ctx.attacker.flags.nextAttackBonus > 0,
        apply: (ctx, dmg) => dmg + ctx.attacker.flags.nextAttackBonus,
        consume: ctx => { ctx.attacker.flags.nextAttackBonus = 0; }
    },
    {
        id: 'itemSurge',
        label: 'Item Surge',
        test: ctx => cardAbilityOn(ctx.attacker, 'itemSurge') && foeUsedItemLastTurn(ctx.side),
        apply: (ctx, dmg) => passiveBonus('itemSurge', dmg + 40)
    },
    {
        id: 'gearBoost',
        label: 'Gear Boost',
        // With an accessory its attacks deal 20 more; without one, 20 less.
        test: ctx => cardAbilityOn(ctx.attacker, 'gearBoost'),
        apply: (ctx, dmg) => passiveBonus('gearBoost', ctx.attacker.accessory ? dmg + 20 : Math.max(0, dmg - 20))
    },
    {
        // Heliboo: every creature of its side wearing an accessory, one bonus however many Heliboo.
        id: 'linkedArsenal',
        label: 'Linked Arsenal',
        test: ctx => !!ctx.attacker.accessory && sideHasAbility(ctx.side, 'linkedArsenal'),
        apply: (ctx, dmg) => passiveBonus('linkedArsenal', dmg + 10)
    },
    {
        // Chargorb Electro, with a Chargorb Rusty of its own side in play.
        id: 'jetstreamBoost',
        label: 'Jetstream Boost',
        test: ctx => cardAbilityOn(ctx.attacker, 'jetstreamBoost') && hasCreatureNamed(ctx.side, 'Chargorb Rusty'),
        apply: (ctx, dmg) => passiveBonus('jetstreamBoost', dmg + 20)
    },
    {
        // Last of the bonuses, so it doubles all of them.
        id: 'chillEcho',
        label: 'Chill Echo',
        test: ctx => cardAbilityOn(ctx.attacker, 'chillEcho') && ctx.them.points === POINTS_TO_WIN - 1,
        apply: (ctx, dmg) => passiveBonus('chillEcho', dmg * 2)
    },

    // --- Defender reductions ------------------------------------------------
    // Monk's Fury and Spectral Burst protect the creature that used them, not
    // whoever happens to be active when the next attack lands.
    {
        id: 'monksFury',
        label: "Monk's Fury",
        test: ctx => readShield(ctx.defender.flags.shields, 'monksFury'),
        apply: (ctx, dmg) => dmg - readShield(ctx.defender.flags.shields, 'monksFury').amount,
        consume: ctx => consumeShield(ctx.defender.flags.shields, 'monksFury')
    },
    {
        id: 'hardAsSteel',
        label: 'Hard as Steel',
        test: ctx => cardAbilityOn(ctx.defender, 'hardAsSteel') &&
                     (ctx.attackerType === 'Mechanic' || ctx.attackerType === 'Neutral'),
        apply: (ctx, dmg) => passiveBonus('hardAsSteel', dmg - 30)
    },
    {
        id: 'spectralBurst',
        label: 'Spectral Burst',
        test: ctx => readShield(ctx.defender.flags.shields, 'spectralBurst'),
        apply: (ctx, dmg) => dmg - readShield(ctx.defender.flags.shields, 'spectralBurst').amount,
        consume: ctx => consumeShield(ctx.defender.flags.shields, 'spectralBurst')
    },
    {
        id: 'defenseAura',
        label: 'Defense Aura',
        // The defender is the active creature, which is where Defense Aura works.
        test: ctx => cardAbilityOn(ctx.defender, 'defenseAura'),
        apply: (ctx, dmg) => passiveBonus('defenseAura', dmg - 10)
    },
    {
        id: 'shieldBarrier',
        label: 'Shield Barrier',
        test: ctx => readShield(ctx.them.flags.shields, 'shieldBarrier'),
        apply: (ctx, dmg) => dmg - readShield(ctx.them.flags.shields, 'shieldBarrier').amount,
        consume: ctx => consumeShield(ctx.them.flags.shields, 'shieldBarrier')
    },
    {
        id: 'galeShield',
        label: 'Gale Shield',
        test: ctx => readShield(ctx.them.flags.shields, 'galeShield') &&
                     ctx.defenderType === 'Wind',
        apply: (ctx, dmg) => dmg - readShield(ctx.them.flags.shields, 'galeShield').amount,
        consume: ctx => consumeShield(ctx.them.flags.shields, 'galeShield')
    },
    {
        id: 'mindRipple',
        label: 'Mind Ripple',
        test: ctx => readShield(ctx.defender.flags.shields, 'mindRipple'),
        apply: (ctx, dmg) => dmg - readShield(ctx.defender.flags.shields, 'mindRipple').amount,
        consume: ctx => consumeShield(ctx.defender.flags.shields, 'mindRipple')
    },
    {
        id: 'cottonGuard',
        label: 'Cotton Guard',
        test: ctx => readShield(ctx.defender.flags.shields, 'cottonGuard'),
        apply: (ctx, dmg) => dmg - readShield(ctx.defender.flags.shields, 'cottonGuard').amount,
        consume: ctx => consumeShield(ctx.defender.flags.shields, 'cottonGuard')
    },
    // Always-on abilities of the defending creature or its side.
    {
        id: 'guardianMode',
        label: 'Guardian Mode',
        test: ctx => sideHasAbility(ctx.foe, 'guardianMode'),
        apply: (ctx, dmg) => passiveBonus('guardianMode', dmg - 10)
    },
    {
        id: 'caprineGuard',
        label: 'Caprine Guard',
        test: ctx => cardAbilityOn(ctx.defender, 'caprineGuard') &&
                     (ctx.attackerType === 'Celestial' || ctx.attackerType === 'Mystic'),
        apply: (ctx, dmg) => passiveBonus('caprineGuard', dmg - 40)
    },
    {
        id: 'elementalFortitude',
        label: 'Elemental Fortitude',
        test: ctx => cardAbilityOn(ctx.defender, 'elementalFortitude') &&
                     (ctx.attackerType === 'Wind' || ctx.attackerType === 'Mechanic'),
        apply: (ctx, dmg) => passiveBonus('elementalFortitude', dmg - 20)
    },
    {
        id: 'metalicProtection',
        label: 'Metalic Protection',
        test: ctx => cardAbilityOn(ctx.defender, 'metalicProtection') &&
                     ctx.attackerType === 'Mechanic',
        apply: () => passiveBonus('metalicProtection', 0)
    },

    // --- Temporal Rift defences -------------------------------------------
    {
        id: 'oreLash',
        label: 'Ore Lash',
        test: ctx => readShield(ctx.defender.flags.shields, 'oreLash'),
        apply: (ctx, dmg) => dmg - readShield(ctx.defender.flags.shields, 'oreLash').amount,
        consume: ctx => consumeShield(ctx.defender.flags.shields, 'oreLash')
    },
    {
        id: 'coreTangle',
        label: 'Core Tangle',
        test: ctx => readShield(ctx.defender.flags.shields, 'coreTangle'),
        apply: (ctx, dmg) => dmg - readShield(ctx.defender.flags.shields, 'coreTangle').amount,
        consume: ctx => consumeShield(ctx.defender.flags.shields, 'coreTangle')
    },
    {
        id: 'searGuard',
        label: 'Sear Guard',
        test: ctx => readShield(ctx.defender.flags.shields, 'searGuard'),
        apply: (ctx, dmg) => dmg - readShield(ctx.defender.flags.shields, 'searGuard').amount,
        consume: ctx => consumeShield(ctx.defender.flags.shields, 'searGuard')
    },
    {
        // Craggit, always on, active or benched: 20 less from attacks.
        id: 'graniteGuard',
        label: 'Granite Guard',
        test: ctx => cardAbilityOn(ctx.defender, 'graniteGuard'),
        apply: (ctx, dmg) => passiveBonus('graniteGuard', dmg - 20)
    },
    {
        id: 'foxyArmor',
        label: 'Foxy Armor',
        test: ctx => sideHasAbility(ctx.foe, 'foxyArmor') && vulpettaEvolutions(ctx.foe).length > 0,
        apply: (ctx, dmg) => passiveBonus('foxyArmor', dmg - 10 * vulpettaEvolutions(ctx.foe).length)
    },
    {
        id: 'techShieldA',
        label: 'Tech Shield',
        test: ctx => sideHasAbility(ctx.foe, 'techShieldA') && nameHas(ctx.attacker, 'a'),
        apply: (ctx, dmg) => passiveBonus('techShieldA', dmg - 20)
    },
    {
        id: 'techShieldE',
        label: 'Tech Shield',
        test: ctx => sideHasAbility(ctx.foe, 'techShieldE') && nameHas(ctx.attacker, 'e'),
        apply: (ctx, dmg) => passiveBonus('techShieldE', dmg - 20)
    },
    {
        id: 'celestialArmor',
        label: 'Celestial Armor',
        test: ctx => accessoryOn(ctx.defender, 'celestialArmor'),
        apply: (ctx, dmg) => dmg - 10
    },
    {
        id: 'mechanicToolkit',
        label: 'Mechanic Toolkit',
        test: ctx => accessoryOn(ctx.defender, 'mechanicToolkit') && !!ctx.defender.data.abilityEffect,
        apply: (ctx, dmg) => dmg - 20
    },
    {
        id: 'anchoredTerrain',
        label: 'Anchored Terrain',
        test: ctx => Timing.active(ctx.defender.flags.anchoredUntil) && ctx.attackerType === 'Mechanic',
        apply: () => 0
    },
    {
        id: 'stealthMode',
        label: 'Stealth Mode',
        test: ctx => cardAbilityOn(ctx.defender, 'stealthMode') && ctx.attacker.energy < ctx.defender.energy,
        apply: (ctx, dmg) => passiveBonus('stealthMode', Math.ceil(dmg / 2))
    },
    {
        id: 'bloomshroud',
        label: 'Bloomshroud',
        test: ctx => bloomshroudSafe(ctx.defender),
        apply: () => 0
    },

    // --- Crystal Canopy defences --------------------------------------------
    {
        id: 'overchargeSlam',
        label: 'Overcharge Slam',
        test: ctx => readShield(ctx.defender.flags.shields, 'overchargeSlam'),
        apply: (ctx, dmg) => dmg - readShield(ctx.defender.flags.shields, 'overchargeSlam').amount,
        consume: ctx => consumeShield(ctx.defender.flags.shields, 'overchargeSlam')
    },
    {
        id: 'hardTackle',
        label: 'Hard Tackle',
        test: ctx => readShield(ctx.defender.flags.shields, 'hardTackle'),
        apply: (ctx, dmg) => dmg - readShield(ctx.defender.flags.shields, 'hardTackle').amount,
        consume: ctx => consumeShield(ctx.defender.flags.shields, 'hardTackle')
    },
    {
        // Sylgroth: "If your opponent's bench is full..."
        id: 'pressureWard',
        label: 'Pressure Ward',
        test: ctx => cardAbilityOn(ctx.defender, 'pressureWard') && benchCreatures(ctx.side).length >= BENCH_SIZE,
        apply: (ctx, dmg) => passiveBonus('pressureWard', dmg - 40)
    },
    {
        id: 'armorSync10',
        label: 'Armor Sync',
        test: ctx => cardAbilityOn(ctx.defender, 'armorSync10') && !!ctx.defender.accessory,
        apply: (ctx, dmg) => passiveBonus('armorSync10', dmg - 10)
    },
    {
        id: 'armorSync20',
        label: 'Armor Sync',
        test: ctx => cardAbilityOn(ctx.defender, 'armorSync20') && !!ctx.defender.accessory,
        apply: (ctx, dmg) => passiveBonus('armorSync20', dmg - 20)
    },
    {
        id: 'starMantle',
        label: 'Star Mantle',
        test: ctx => accessoryOn(ctx.defender, 'starMantle') && ctx.defender.energy >= 3,
        apply: (ctx, dmg) => dmg - 20
    },
    {
        id: 'forestFlicker',
        label: 'Forest Flicker',
        test: ctx => Timing.active(ctx.defender.flags.flickerUntil) &&
                     (ctx.attackerType === 'Celestial' || ctx.attackerType === 'Mystic'),
        apply: () => 0
    },
    {
        // Chargorb Rusty, with a Chargorb Electro of its own side in play.
        id: 'ironGuard',
        label: 'Iron Guard',
        test: ctx => cardAbilityOn(ctx.defender, 'ironGuard') && hasCreatureNamed(ctx.foe, 'Chargorb Electro'),
        apply: (ctx, dmg) => passiveBonus('ironGuard', dmg - 10)
    },
    {
        // Brasquente's Chestnut Crush: moves that cost 3 or more energy deal it nothing.
        id: 'chestnutCrush',
        label: 'Chestnut Crush',
        test: ctx => Timing.active(ctx.defender.flags.bigMoveGuardUntil) && effectiveCost(ctx.attacker, ctx.move).length >= 3,
        apply: () => 0
    },
    // --- Triumphant Echoes (victory.js) ----------------------------------
    {
        // Chouraxo, always on: each one in play adds 10 to its side's Victory Peers' attacks.
        id: 'victoryBoost',
        label: 'Victory Boost',
        test: ctx => isVictoryPeer(ctx.attacker) && sideHasAbility(ctx.side, 'victoryBoost'),
        apply: (ctx, dmg) => passiveBonus('victoryBoost', dmg + 10 * creaturesWithAbility(ctx.side, 'victoryBoost').length)
    },
    {
        // Constructan: 10 less for each Victory Peer its side has in play (itself included).
        id: 'peerPressure',
        label: 'Peer Pressure',
        test: ctx => cardAbilityOn(ctx.defender, 'peerPressure'),
        apply: (ctx, dmg) => passiveBonus('peerPressure', dmg - 10 * peersInPlay(ctx.foe).length)
    },
    {
        // Peer Sanctuary / Rival Coliseum: Victory Peers take 10 less / more from attacks.
        id: 'arena',
        label: 'Arena',
        test: ctx => arenaDamageDelta(ctx.defender) !== 0,
        apply: (ctx, dmg) => dmg + arenaDamageDelta(ctx.defender)
    },
    {
        // Waffle Whirl, Glamour Guard.
        id: 'untouchable',
        label: 'No damage',
        test: ctx => Timing.active(ctx.defender.flags.untouchableUntil),
        apply: () => 0
    },
    // Last of the defences: it reads the damage the attack would really deal.
    {
        id: 'overloadGuard',
        label: 'Overload Guard',
        test: ctx => cardAbilityOn(ctx.defender, 'overloadGuard'),
        apply: (ctx, dmg) => dmg >= 50 ? passiveBonus('overloadGuard', 0) : dmg
    },

    // --- "Deals no damage" restrictions on the attacking side -------------
    {
        id: 'tidalIllusion',
        label: 'Tidal Illusion',
        test: ctx => Timing.active(ctx.me.flags.cantDealDamageUntil),
        apply: () => 0
    },
    {
        id: 'invincibleGambit',
        label: 'Invincible Gambit',
        test: ctx => Timing.active(ctx.me.flags.invincibleLockUntil),
        apply: () => 0
    }
];

/** This side has a creature with this exact name in play (Chargorb Electro and Rusty). */
function hasCreatureNamed(side, name) {
    return creaturesInPlay(side).some(c => c.data.name === name);
}

/** Tech Shield: does this creature's name contain the letter (any case)? */
function nameHas(card, letter) {
    return !!card && !!card.data && card.data.name.toLowerCase().includes(letter);
}

/** Bloomshroud: the opponent flipped tails this turn, so nothing can touch it. */
function bloomshroudSafe(card) {
    return !!card && card.flags.bloomshroudSafeTurn === gameState.turnNumber;
}

/** Records an always-on ability firing (for test coverage) and passes the value through. */
function passiveBonus(abilityId, value) {
    if (typeof AbilityRegistry !== 'undefined') AbilityRegistry.noteTriggered(abilityId);
    return value;
}

/**
 * The same always-on rules for damage that doesn't come from the attack itself
 * (bench sweeps, Rainbow Strike, Gnawing Precision, Retaliation Stone), when a
 * creature on one side damages a creature on the other.
 *
 * @param {object} target  the creature being hit
 * @param {string} targetSide
 * @param {number} amount
 * @param {object} source  { card, side, kind: 'move' | 'ability' }
 * @returns {number} the adjusted amount, never below 0
 */
function adjustCrossDamage(target, targetSide, amount, source) {
    if (!source || !source.side || source.side === targetSide) return amount;
    const from = gameState[source.side].flags;
    // "Deals no damage" (Invincible Gambit, Tidal Illusion): everything the
    // side deals on its locked turns, not only its attack. The turns of the
    // side that cast it in between don't count.
    if (gameState.currentTurn === source.side &&
        (Timing.active(from.invincibleLockUntil) || Timing.active(from.cantDealDamageUntil))) return 0;

    const sourceType = source.card ? getCardType(source.card.data) : null;
    let dmg = amount;
    if (sideHasAbility(source.side, 'warriorMode')) dmg = passiveBonus('warriorMode', dmg + 10);
    if (sideHasAbility(targetSide, 'guardianMode')) dmg = passiveBonus('guardianMode', dmg - 10);
    if (cardAbilityOn(target, 'hardAsSteel') && (sourceType === 'Mechanic' || sourceType === 'Neutral')) {
        dmg = passiveBonus('hardAsSteel', dmg - 30);
    }
    if (cardAbilityOn(target, 'elementalFortitude') && (sourceType === 'Wind' || sourceType === 'Mechanic')) {
        dmg = passiveBonus('elementalFortitude', dmg - 20);
    }
    // These two name moves / attacks, so ability damage isn't reduced by them.
    if (source.kind === 'move' && cardAbilityOn(target, 'caprineGuard') &&
        (sourceType === 'Celestial' || sourceType === 'Mystic')) {
        dmg = passiveBonus('caprineGuard', dmg - 40);
    }
    if (source.kind === 'move' && cardAbilityOn(target, 'metalicProtection') && sourceType === 'Mechanic') {
        dmg = passiveBonus('metalicProtection', 0);
    }
    // Temporal Rift: protections for the active creature apply to any damage
    // it takes; accessories that name "attacks" only to moves.
    const isActive = gameState[targetSide] && gameState[targetSide].active === target;
    if (isActive && sideHasAbility(targetSide, 'foxyArmor')) {
        const n = vulpettaEvolutions(targetSide).length;
        if (n) dmg = passiveBonus('foxyArmor', dmg - 10 * n);
    }
    if (isActive && sideHasAbility(targetSide, 'techShieldA') && nameHas(source.card, 'a')) dmg = passiveBonus('techShieldA', dmg - 20);
    if (isActive && sideHasAbility(targetSide, 'techShieldE') && nameHas(source.card, 'e')) dmg = passiveBonus('techShieldE', dmg - 20);
    // Craggit: 20 less from attacks, benched too; ability damage isn't an attack.
    if (source.kind === 'move' && cardAbilityOn(target, 'graniteGuard')) dmg = passiveBonus('graniteGuard', dmg - 20);
    if (source.kind === 'move' && accessoryOn(target, 'celestialArmor')) dmg -= 10;
    if (source.kind === 'move' && accessoryOn(target, 'mechanicToolkit') && target.data.abilityEffect) dmg -= 20;
    if (source.kind === 'move' && Timing.active(target.flags.anchoredUntil) && sourceType === 'Mechanic') dmg = 0;
    // Crystal Canopy
    if (source.kind === 'move' && cardAbilityOn(target, 'pressureWard') && benchCreatures(source.side).length >= BENCH_SIZE) {
        dmg = passiveBonus('pressureWard', dmg - 40);
    }
    if (source.kind === 'move' && target.accessory && cardAbilityOn(target, 'armorSync10')) dmg = passiveBonus('armorSync10', dmg - 10);
    if (source.kind === 'move' && target.accessory && cardAbilityOn(target, 'armorSync20')) dmg = passiveBonus('armorSync20', dmg - 20);
    if (source.kind === 'move' && accessoryOn(target, 'starMantle') && target.energy >= 3) dmg -= 20;
    if (Timing.active(target.flags.flickerUntil) && (sourceType === 'Celestial' || sourceType === 'Mystic')) dmg = 0;
    if (source.kind === 'move' && cardAbilityOn(target, 'ironGuard') && hasCreatureNamed(targetSide, 'Chargorb Electro')) {
        dmg = passiveBonus('ironGuard', dmg - 10);
    }
    // Triumphant Echoes: the same rules for damage from moves that isn't the attack itself.
    if (source.kind === 'move' && cardAbilityOn(target, 'peerPressure')) dmg = passiveBonus('peerPressure', dmg - 10 * peersInPlay(targetSide).length);
    if (source.kind === 'move') dmg += arenaDamageDelta(target);
    if (Timing.active(target.flags.untouchableUntil)) dmg = 0;
    if (bloomshroudSafe(target)) dmg = 0;
    return Math.max(0, dmg);
}

/**
 * Runs the whole modifier list in order and logs each one that fires.
 *
 * @param {object} ctx  { side, foe, me, them, attacker, defender,
 *                        attackerType, defenderType }
 * @param {number} startingDamage
 * @returns {Promise<number>} final damage, never below 0
 */
async function applyDamageModifiers(ctx, startingDamage) {
    // A move that does no damage (a missed coin flip, a utility move) stays at
    // 0: bonuses such as super effective, Booster or Amulet only add to damage
    // that is actually being dealt. Single-use bonuses are not spent on it.
    if (!(startingDamage > 0)) return 0;

    let damage = startingDamage;

    for (const mod of DAMAGE_MODIFIERS) {
        if (!mod.test(ctx)) continue;

        const before = damage;
        damage = Math.max(0, mod.apply(ctx, damage));
        if (mod.consume) mod.consume(ctx);

        if (damage === before) continue;

        const delta = damage - before;
        const rendered = delta > 0 ? `+${delta}` : `${delta}`;
        await Log.say(
            `${mod.label}: ${rendered} damage (now ${damage}).`,
            { kind: delta > 0 ? 'damage' : 'shield', icon: delta > 0 ? '⬆️' : '🛡️', pace: 0.5 }
        );
    }

    return damage;
}
