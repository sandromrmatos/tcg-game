// Preset deck lists. Card ids only; validated at startup by validate.js.
//
// `set` is the card set the player must have unlocked before the AI can pick
// the deck (default: the first set). Promo cards only appear in the "Promos"
// decks at the end of the list, each tied to the set of its newest card.
// Galactic Adventures decks mix in Elemental Awakening cards, mostly items.
const presetEA = n => `Elemental Awakening_${String(n).padStart(2, '0')}.png`;
const presetGA = n => `Galactic Adventures_${String(n).padStart(2, '0')}.png`;
const presetTR = n => `Temporal Rift_${String(n).padStart(2, '0')}.png`;
const presetCC = n => `Crystal Canopy_${String(n).padStart(2, '0')}.png`;
const presetTE = n => `Triumphant Echoes_${String(n).padStart(2, '0')}.png`;
/** Two copies of each listed card. */
const presetTwoOf = (...ids) => ids.flatMap(id => [id, id]);

const presetDeckLists = [
    {
        name: "Mystic Deck",
        type: "preset",
        cards: [
            "Elemental Awakening_04.png", "Elemental Awakening_04.png",
            "Elemental Awakening_05.png", "Elemental Awakening_05.png",
            "Elemental Awakening_06.png", "Elemental Awakening_06.png",
            "Elemental Awakening_07.png", "Elemental Awakening_07.png",
            "Elemental Awakening_08.png", "Elemental Awakening_08.png",
            "Elemental Awakening_12.png", "Elemental Awakening_12.png",
            "Elemental Awakening_13.png", "Elemental Awakening_13.png",
            "Elemental Awakening_14.png", "Elemental Awakening_14.png",
            "Elemental Awakening_65.png", "Elemental Awakening_65.png",
            "Elemental Awakening_66.png",
            "Elemental Awakening_67.png"
        ]
    },
    {
        name: "Wind Deck",
        type: "preset",
        cards: [
            "Elemental Awakening_15.png", "Elemental Awakening_15.png",
            "Elemental Awakening_17.png", "Elemental Awakening_17.png",
            "Elemental Awakening_18.png", "Elemental Awakening_18.png",
            "Elemental Awakening_28.png", "Elemental Awakening_28.png",
            "Elemental Awakening_29.png", "Elemental Awakening_29.png",
            "Elemental Awakening_34.png", "Elemental Awakening_34.png",
            "Elemental Awakening_35.png", "Elemental Awakening_35.png",
            "Elemental Awakening_36.png", "Elemental Awakening_36.png",
            "Elemental Awakening_65.png",
            "Elemental Awakening_66.png", "Elemental Awakening_66.png",
            "Elemental Awakening_67.png"
        ]
    },
    {
        name: "Celestial Deck",
        type: "preset",
        cards: [
            "Elemental Awakening_39.png",
            "Elemental Awakening_40.png", "Elemental Awakening_40.png",
            "Elemental Awakening_41.png", "Elemental Awakening_41.png",
            "Elemental Awakening_45.png", "Elemental Awakening_45.png",
            "Elemental Awakening_46.png", "Elemental Awakening_46.png",
            "Elemental Awakening_47.png", "Elemental Awakening_47.png",
            "Elemental Awakening_48.png", "Elemental Awakening_48.png",
            "Elemental Awakening_49.png", "Elemental Awakening_49.png",
            "Elemental Awakening_65.png", "Elemental Awakening_65.png",
            "Elemental Awakening_66.png",
            "Elemental Awakening_67.png", "Elemental Awakening_67.png"
        ]
    },
    {
        name: "Mechanic Deck",
        type: "preset",
        cards: [
            "Elemental Awakening_37.png",
            "Elemental Awakening_38.png",
            "Elemental Awakening_52.png", "Elemental Awakening_52.png",
            "Elemental Awakening_53.png", "Elemental Awakening_53.png",
            "Elemental Awakening_59.png", "Elemental Awakening_59.png",
            "Elemental Awakening_60.png", "Elemental Awakening_60.png",
            "Elemental Awakening_61.png", "Elemental Awakening_61.png",
            "Elemental Awakening_63.png", "Elemental Awakening_63.png",
            "Elemental Awakening_64.png", "Elemental Awakening_64.png",
            "Elemental Awakening_65.png",
            "Elemental Awakening_66.png", "Elemental Awakening_66.png",
            "Elemental Awakening_67.png"
        ]
    },
    {
        name: "Mystic Deck 2",
        type: "preset",
        cards: [
            "Elemental Awakening_01.png", "Elemental Awakening_01.png",
            "Elemental Awakening_02.png", "Elemental Awakening_02.png",
            "Elemental Awakening_03.png", "Elemental Awakening_03.png",
            "Elemental Awakening_09.png", "Elemental Awakening_09.png",
            "Elemental Awakening_10.png", "Elemental Awakening_10.png",
            "Elemental Awakening_11.png", "Elemental Awakening_11.png",
            "Elemental Awakening_30.png", "Elemental Awakening_30.png",
            "Elemental Awakening_65.png",
            "Elemental Awakening_66.png", "Elemental Awakening_66.png",
            "Elemental Awakening_67.png",
            "Elemental Awakening_68.png",
            "Elemental Awakening_69.png"
        ]
    },
    {
        name: "Wind Deck 2",
        type: "preset",
        cards: [
            "Elemental Awakening_16.png", "Elemental Awakening_16.png",
            "Elemental Awakening_19.png", "Elemental Awakening_19.png",
            "Elemental Awakening_20.png", "Elemental Awakening_20.png",
            "Elemental Awakening_21.png", "Elemental Awakening_21.png",
            "Elemental Awakening_22.png", "Elemental Awakening_22.png",
            "Elemental Awakening_23.png", "Elemental Awakening_23.png",
            "Elemental Awakening_24.png",
            "Elemental Awakening_25.png",
            "Elemental Awakening_26.png",
            "Elemental Awakening_31.png",
            "Elemental Awakening_65.png",
            "Elemental Awakening_66.png",
            "Elemental Awakening_67.png",
            "Elemental Awakening_68.png"
        ]
    },
    {
        name: "Celestial Deck 2",
        type: "preset",
        cards: [
            "Elemental Awakening_27.png", "Elemental Awakening_27.png",
            "Elemental Awakening_32.png",
            "Elemental Awakening_42.png", "Elemental Awakening_42.png",
            "Elemental Awakening_43.png", "Elemental Awakening_43.png",
            "Elemental Awakening_44.png", "Elemental Awakening_44.png",
            "Elemental Awakening_50.png", "Elemental Awakening_50.png",
            "Elemental Awakening_51.png", "Elemental Awakening_51.png",
            "Elemental Awakening_65.png",
            "Elemental Awakening_66.png", "Elemental Awakening_66.png",
            "Elemental Awakening_67.png",
            "Elemental Awakening_68.png", "Elemental Awakening_68.png",
            "Elemental Awakening_69.png"
        ]
    },
    {
        name: "Mechanic Deck 2",
        type: "preset",
        cards: [
            "Elemental Awakening_33.png",
            "Elemental Awakening_54.png", "Elemental Awakening_54.png",
            "Elemental Awakening_55.png", "Elemental Awakening_55.png",
            "Elemental Awakening_56.png", "Elemental Awakening_56.png",
            "Elemental Awakening_57.png", "Elemental Awakening_57.png",
            "Elemental Awakening_58.png", "Elemental Awakening_58.png",
            "Elemental Awakening_62.png", "Elemental Awakening_62.png",
            "Elemental Awakening_65.png", "Elemental Awakening_65.png",
            "Elemental Awakening_66.png", "Elemental Awakening_66.png",
            "Elemental Awakening_67.png",
            "Elemental Awakening_68.png",
            "Elemental Awakening_69.png"
        ]
    },

    // ---- Elemental Awakening: Neutral only ---------------------------------
    {
        name: "Neutral Deck",
        type: "preset",
        set: "EA",
        cards: [
            ...presetTwoOf(presetEA(34), presetEA(35), presetEA(36)),          // Babybara → Carmibara → Reddybara
            ...presetTwoOf(presetEA(28), presetEA(29)),                  // Baklavaff → Galaktikreme
            ...presetTwoOf(presetEA(31), presetEA(32)),                  // Antheara (70 HP), Antheara (Long Tongue Sweep)
            ...presetTwoOf(presetEA(39)),                          // Alpakina
            ...presetTwoOf(presetEA(66)),                          // Card Draw
            presetEA(65), presetEA(67)                          // Potion, Booster
        ]
    },

    // ---- Galactic Adventures --------------------------------------------
    // Rules for these lists: every card in an evolution line has 2 copies,
    // and a line is always complete (all three stages of a three-stage line).
    // Creatures that don't evolve can be single copies. Items only appear in
    // decks they work for: Energy Antenna (Mechanic creatures), Healing
    // Crystal (Celestial), Gale Shield (Wind), Mystic Scroll (Mystic Stage 1),
    // Amulet (Neutral creatures). Every deck uses its main type's energy;
    // Neutral-only decks can use any.

    // ---- Galactic Adventures: Mystic ---------------------------------------
    {
        name: "Galactic Mystic Deck",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(19), presetGA(20), presetGA(21)),   // Astralin → Aetherin → Mystaeon
            ...presetTwoOf(presetGA(3), presetGA(4)),                   // Psybella → Fuschioria
            ...presetTwoOf(presetGA(43)),                               // Mummira
            ...presetTwoOf(presetGA(64), presetGA(65)),                 // Mangost → Ectomango
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(74), presetEA(67)                                  // Mystic Scroll, Booster
        ]
    },
    {
        name: "Galactic Mystic Deck 2",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(40), presetGA(41), presetGA(42)),   // Psychea → Olympis → Oraclyon
            ...presetTwoOf(presetGA(64), presetGA(65)),                 // Mangost → Ectomango
            ...presetTwoOf(presetGA(43)),                               // Mummira
            ...presetTwoOf(presetGA(9)),                                // Meerkool (Guardian Mode)
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(74), presetGA(69), presetEA(65), presetEA(68)      // Mystic Scroll, Aura Crystal, Potion, Power-Up
        ]
    },
    {
        name: "Galactic Mystic Deck 3",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(40), presetGA(41), presetGA(42)),   // Psychea → Olympis → Oraclyon
            ...presetTwoOf(presetGA(19), presetGA(20), presetGA(21)),   // Astralin → Aetherin → Mystaeon
            ...presetTwoOf(presetGA(3), presetGA(4)),                   // Psybella → Fuschioria
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(74), presetEA(69)                                  // Mystic Scroll, Remedy
        ]
    },

    // ---- Galactic Adventures: Wind -----------------------------------------
    {
        name: "Galactic Wind Deck",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(17), presetGA(18)),                 // Skybee → Zephyrbuzz
            ...presetTwoOf(presetGA(15), presetGA(16)),                 // Airsting → Breezebuzz
            ...presetTwoOf(presetGA(47), presetGA(48), presetGA(49)),   // Cockeriel → Cockatrike → Cockarion
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetGA(73)),                               // Gale Shield
            presetEA(67), presetEA(65)                                  // Booster, Potion
        ]
    },
    {
        name: "Galactic Wind Deck 2",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(57), presetGA(58)),                 // Eclipso → Astraea
            ...presetTwoOf(presetGA(22)),                               // Hoatzion
            ...presetTwoOf(presetGA(33)),                               // Electrogriff
            ...presetTwoOf(presetGA(53)),                               // Tielzor
            ...presetTwoOf(presetGA(17), presetGA(18)),                 // Skybee → Zephyrbuzz
            ...presetTwoOf(presetGA(10)),                               // Meerkool (Warrior Mode)
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(73), presetEA(68)                                  // Gale Shield, Power-Up
        ]
    },
    {
        name: "Galactic Wind Deck 3",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(47), presetGA(48), presetGA(49)),   // Cockeriel → Cockatrike → Cockarion
            ...presetTwoOf(presetGA(57), presetGA(58)),                 // Eclipso → Astraea
            presetGA(53), presetGA(33),                                 // Tielzor, Electrogriff
            ...presetTwoOf(presetEA(22), presetEA(23)),                 // Aeroquatic → Prismarine
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(73), presetGA(67)                                  // Gale Shield, Revive Crystal
        ]
    },

    // ---- Galactic Adventures: Celestial ------------------------------------
    {
        name: "Galactic Celestial Deck",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(34), presetGA(35), presetGA(36)),   // Crocasprout → Crocablade → Crocaterra
            ...presetTwoOf(presetGA(50), presetGA(51), presetGA(52)),   // Beanling → Beanleaf → Beanknight
            ...presetTwoOf(presetGA(11)),                               // Starraffe
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(70), presetEA(67), presetEA(65), presetEA(68)      // Healing Crystal, Booster, Potion, Power-Up
        ]
    },
    {
        name: "Galactic Celestial Deck 2",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(12), presetGA(13), presetGA(14)),   // Trunket → Elefeir → Planterdon
            ...presetTwoOf(presetGA(23), presetGA(24)),                 // Lumifloris → Photosynthra
            ...presetTwoOf(presetGA(25), presetGA(26)),                 // Nebuleap → Comiscroaker
            ...presetTwoOf(presetGA(56)),                               // Astrollus
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(70), presetGA(68)                                  // Healing Crystal, Shield Barrier
        ]
    },
    {
        name: "Galactic Celestial Deck 3",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(34), presetGA(35), presetGA(36)),   // Crocasprout → Crocablade → Crocaterra
            ...presetTwoOf(presetGA(25), presetGA(26)),                 // Nebuleap → Comiscroaker
            presetGA(56), presetGA(11),                                 // Astrollus, Starraffe
            ...presetTwoOf(presetGA(37), presetGA(38), presetGA(39)),   // Pangolilly → Pangomancer → Pangodice
            ...presetTwoOf(presetEA(66))                                // Card Draw
        ]
    },

    // ---- Galactic Adventures: Mechanic -------------------------------------
    {
        name: "Galactic Mechanic Deck",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(30), presetGA(31), presetGA(32)),   // Auregear → Mechalumin → Stilflare
            ...presetTwoOf(presetGA(27), presetGA(28)),                 // Gearpup → Gearstrike
            ...presetTwoOf(presetGA(29)),                               // Steelspirit
            ...presetTwoOf(presetGA(54), presetGA(55)),                 // Steellamb → Pigmoat
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(66), presetGA(67)                                  // Energy Antenna, Revive Crystal
        ]
    },
    {
        name: "Galactic Mechanic Deck 2",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(61), presetGA(62), presetGA(63)),   // Lithogarde → Gallicore → Notreclast
            ...presetTwoOf(presetGA(1), presetGA(2)),                   // Gadgetrix → Teklash
            ...presetTwoOf(presetGA(54), presetGA(55)),                 // Steellamb → Pigmoat
            presetGA(9), presetGA(10),                                  // Meerkool (Guardian Mode), Meerkool (Warrior Mode)
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(68), presetGA(66)                                  // Shield Barrier, Energy Antenna
        ]
    },
    {
        name: "Galactic Mechanic Deck 3",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(27), presetGA(28)),                 // Gearpup → Gearstrike
            ...presetTwoOf(presetGA(61), presetGA(62), presetGA(63)),   // Lithogarde → Gallicore → Notreclast
            presetGA(29),                                               // Steelspirit
            ...presetTwoOf(presetEA(62)),                               // Metamonk
            ...presetTwoOf(presetEA(52)),                               // Voltveil
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(66), presetGA(71), presetEA(65)                    // Energy Antenna, Disruptor, Potion
        ]
    },

    // ---- Galactic Adventures: Neutral only ---------------------------------
    {
        name: "Galactic Neutral Deck",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(6), presetGA(7), presetGA(8)),      // Anter → Antoro → Antaray
            ...presetTwoOf(presetGA(44), presetGA(45), presetGA(46)),   // Mousuck → Mousuckler → Mousucklord
            presetGA(9), presetGA(10),                                  // Meerkool, Meerkool
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetGA(72)),                               // Amulet
            presetEA(67), presetEA(65)                                  // Booster, Potion
        ]
    },
    {
        name: "Galactic Neutral Deck 2",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(37), presetGA(38), presetGA(39)),   // Pangolilly → Pangomancer → Pangodice
            ...presetTwoOf(presetGA(59), presetGA(60)),                 // Platypog → Fluffbill
            ...presetTwoOf(presetEA(28), presetEA(29)),                 // Baklavaff → Galaktikreme
            presetGA(9), presetGA(10),                                  // Meerkool, Meerkool
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(72), presetEA(65)                                  // Amulet, Potion
        ]
    },

    // ---- Temporal Rift: one type each, plus two mixed-type decks --------------
    // Types mix freely since Temporal Rift; the mixed decks pick the energy
    // types their creatures' moves name.
    {
        name: "Temporal Mystic Deck",
        type: "preset",
        set: "TR",
        energyTypes: ["Mystic"],
        cards: [
            ...presetTwoOf(presetTR(21), presetTR(22), presetTR(23)),   // Toxikin → Toxighoul → Miasmant
            ...presetTwoOf(presetTR(52), presetTR(53), presetTR(54)),   // Lumimba → Solmane → Aurorion
            ...presetTwoOf(presetTR(37), presetTR(38)),                 // Echolet → Serenewt
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetTR(61))                                // Mystic Amulet
        ]
    },
    {
        name: "Temporal Wind Deck",
        type: "preset",
        set: "TR",
        energyTypes: ["Wind"],
        cards: [
            ...presetTwoOf(presetTR(31), presetTR(32), presetTR(33)),   // Loonaqua → Aqualoon → Baller
            ...presetTwoOf(presetTR(29), presetTR(30)),                 // Pebblift → Aerolithon
            ...presetTwoOf(presetTR(55), presetTR(56)),                 // Cacklair → Snickurl
            ...presetTwoOf(presetTR(34)),                               // Nimbearis
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetTR(62))                                // Wind Feather
        ]
    },
    {
        name: "Temporal Celestial Deck",
        type: "preset",
        set: "TR",
        energyTypes: ["Celestial"],
        cards: [
            ...presetTwoOf(presetTR(24), presetTR(25), presetTR(26)),   // Florinelle → Lavandread → Thornaria
            ...presetTwoOf(presetTR(45), presetTR(46), presetTR(47)),   // Funglet → Myceloroot / Glidroot
            ...presetTwoOf(presetTR(17), presetTR(18)),                 // Petitelo → Pomelune
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetTR(63))                                // Celestial Armor
        ]
    },
    {
        name: "Temporal Mechanic Deck",
        type: "preset",
        set: "TR",
        energyTypes: ["Mechanic"],
        cards: [
            ...presetTwoOf(presetTR(13), presetTR(14), presetTR(15)),   // Cogmite → Gearachnid → Dynaspanner
            ...presetTwoOf(presetTR(19), presetTR(20)),                 // Tanglett → Tangrash
            ...presetTwoOf(presetTR(57), presetTR(58)),                 // Gridlet → Granigrit
            ...presetTwoOf(presetTR(35)),                               // Ignivault
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetTR(64))                                // Mechanic Toolkit
        ]
    },
    {
        name: "Temporal Neutral Deck",
        type: "preset",
        set: "TR",
        cards: [
            ...presetTwoOf(presetTR(4), presetTR(5), presetTR(6)),      // Anukibi → Anukara → Anukalith
            ...presetTwoOf(presetTR(39), presetTR(40)),                 // Terruffian → Yawnshire
            ...presetTwoOf(presetTR(50), presetTR(51)),                 // Nibblink → Earloam
            ...presetTwoOf(presetTR(36)),                               // Harpuddle
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetTR(65))                                // Neutral Elixir
        ]
    },
    {
        name: "Temporal Sweet Fox Deck",
        type: "preset",
        set: "TR",
        energyTypes: ["Mystic", "Wind", "Celestial", "Mechanic"],
        cards: [
            ...presetTwoOf(presetTR(7), presetTR(9), presetTR(10), presetTR(11)), // Vulpetta → Zephyraun / Florvulpa / Rustarok
            ...presetTwoOf(presetTR(1), presetTR(2), presetTR(3)),      // Flakette, Canelette, Rollinette
            ...presetTwoOf(presetTR(8)),                                // Vulpetta → Noctivane
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetTR(62), presetTR(63)                                  // Wind Feather, Celestial Armor
        ]
    },
    {
        name: "Temporal Twilight Deck",
        type: "preset",
        set: "TR",
        energyTypes: ["Mystic", "Wind"],
        cards: [
            ...presetTwoOf(presetTR(27), presetTR(28)),                 // Mythloon → Wraithrift
            ...presetTwoOf(presetTR(43), presetTR(44)),                 // Orkidia → Wispetal
            ...presetTwoOf(presetTR(48), presetTR(49)),                 // Eskiddo → Cryobbit
            ...presetTwoOf(presetTR(59), presetTR(60)),                 // Faygoal (Mystic), Faygoal (Wind)
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetTR(61), presetTR(62)                                  // Mystic Amulet, Wind Feather
        ]
    },
    {
        name: "Temporal Forge Deck",
        type: "preset",
        set: "TR",
        energyTypes: ["Mechanic", "Wind"],
        cards: [
            ...presetTwoOf(presetTR(41), presetTR(42)),                 // Lemirron → Smeldern
            ...presetTwoOf(presetTR(57), presetTR(58)),                 // Gridlet → Granigrit
            ...presetTwoOf(presetTR(29), presetTR(30)),                 // Pebblift → Aerolithon
            ...presetTwoOf(presetTR(16), presetTR(35)),                 // Cycloblaze, Ignivault
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetTR(64))                                // Mechanic Toolkit
        ]
    },

    // ---- Crystal Canopy: one type each, two status decks, two mixed decks ----
    {
        name: "Canopy Mystic Deck",
        type: "preset",
        set: "CC",
        energyTypes: ["Mystic"],
        cards: [
            ...presetTwoOf(presetCC(4), presetCC(5), presetCC(6)),      // Ubruma → Tubshade → Nyamroot
            ...presetTwoOf(presetCC(18), presetCC(19)),                 // Vulphex → Neurobane
            ...presetTwoOf(presetCC(22), presetCC(23)),                 // Twignome → Sylvickie
            ...presetTwoOf(presetCC(43), presetCC(44)),                 // Gemnocus → Oculara
            ...presetTwoOf(presetCC(69))                                // Spirit Band
        ]
    },
    {
        name: "Canopy Wind Deck",
        type: "preset",
        set: "CC",
        energyTypes: ["Wind"],
        cards: [
            ...presetTwoOf(presetCC(27), presetCC(28), presetCC(29)),   // Peckaroo → Cluckster → Combino
            ...presetTwoOf(presetCC(37), presetCC(38), presetCC(39)),   // Crimorae → Soarossa → Tendrivale
            ...presetTwoOf(presetCC(45), presetCC(46)),                 // Owblush → Cryostralis
            ...presetTwoOf(presetCC(72)),                               // Storm Pendant
            ...presetTwoOf(presetCC(78))                                // Lucky Draw
        ]
    },
    {
        name: "Canopy Celestial Deck",
        type: "preset",
        set: "CC",
        energyTypes: ["Celestial"],
        cards: [
            ...presetTwoOf(presetCC(52), presetCC(53), presetCC(54)),   // Folivern → Brambleon → Sylgroth
            ...presetTwoOf(presetCC(49), presetCC(50), presetCC(51)),   // Caulibelle → Faecrisp → Caulithyme
            ...presetTwoOf(presetCC(47), presetCC(48)),                 // Coralith → Fizzelle
            ...presetTwoOf(presetCC(70)),                               // Star Mantle
            ...presetTwoOf(presetCC(77))                                // Insight Lens
        ]
    },
    {
        name: "Canopy Mechanic Deck",
        type: "preset",
        set: "CC",
        energyTypes: ["Mechanic"],
        cards: [
            ...presetTwoOf(presetCC(64), presetCC(65), presetCC(66)),   // Lavarocko → Ignistone → Ashquake
            ...presetTwoOf(presetCC(8), presetCC(9)),                   // Fructopus → Arborctton
            ...presetTwoOf(presetCC(13), presetCC(14)),                 // Avokarn → Granocado
            ...presetTwoOf(presetCC(71), presetCC(68)),                 // Reactive Plating, Core Stabilizer
            ...presetTwoOf(presetCC(75))                                // Ability Seal
        ]
    },
    {
        name: "Canopy Neutral Deck",
        type: "preset",
        set: "CC",
        cards: [
            ...presetTwoOf(presetCC(24), presetCC(25), presetCC(26)),   // Stroopa → Waflair → Syruprex
            ...presetTwoOf(presetCC(32), presetCC(33), presetCC(34)),   // Chipfin → Crispnash → Spudrake
            ...presetTwoOf(presetCC(20), presetCC(21)),                 // Lapindle → Florhind
            ...presetTwoOf(presetCC(67)),                               // Evo Guard
            ...presetTwoOf(presetCC(76))                                // Null Orb
        ]
    },
    {
        name: "Canopy Rust Deck",
        type: "preset",
        set: "CC",
        energyTypes: ["Mechanic"],
        cards: [
            ...presetTwoOf(presetCC(1), presetCC(2), presetCC(3)),      // Berlimini → Berlimacho → Berlimperador
            ...presetTwoOf(presetCC(15), presetCC(16), presetCC(17)),   // Calfluff → Bovraze → Highbrahm
            ...presetTwoOf(presetCC(55), presetCC(56)),                 // Fillwrapp → Crispisoy
            ...presetTwoOf(presetCC(74), presetCC(80))                  // Exchange, Random Purge
        ]
    },
    {
        name: "Canopy Hex Deck",
        type: "preset",
        set: "CC",
        energyTypes: ["Mystic"],
        cards: [
            ...presetTwoOf(presetCC(4), presetCC(5), presetCC(6)),      // Ubruma → Tubshade → Nyamroot
            ...presetTwoOf(presetCC(35), presetCC(36)),                 // Yamourn → Shadegeist
            ...presetTwoOf(presetCC(18), presetCC(19)),                 // Vulphex → Neurobane
            ...presetTwoOf(presetCC(22), presetCC(23)),                 // Twignome → Sylvickie
            ...presetTwoOf(presetCC(10))                                // Toxflare
        ]
    },
    {
        name: "Canopy Gear Deck",
        type: "preset",
        set: "CC",
        energyTypes: ["Wind", "Mechanic"],
        cards: [
            ...presetTwoOf(presetCC(61), presetCC(62), presetCC(63)),   // Vioflate → Ballure → Heliboo
            ...presetTwoOf(presetCC(64), presetCC(65), presetCC(66)),   // Lavarocko → Ignistone → Ashquake
            ...presetTwoOf(presetCC(58), presetCC(59)),                 // Breezeba → Twistulip
            presetCC(57), presetCC(73),                                 // Legopeck, Hand Recycle
            ...presetTwoOf(presetCC(68))                                // Core Stabilizer
        ]
    },
    {
        name: "Canopy Reef Deck",
        type: "preset",
        set: "CC",
        energyTypes: ["Celestial", "Wind"],
        cards: [
            ...presetTwoOf(presetCC(11), presetCC(12)),                 // Lithogrove → Terraflew
            ...presetTwoOf(presetCC(30), presetCC(31)),                 // Anemora → Verdemone
            ...presetTwoOf(presetCC(41), presetCC(42)),                 // Reeflet → Corleon
            ...presetTwoOf(presetCC(60), presetCC(40), presetCC(7)),    // Swiftail, Rayvora, Elaroo
            ...presetTwoOf(presetCC(79))                                // Switcheroo
        ]
    },

    // ---- Promo decks: every promo card (and Zenethra, Solyssa) in an AI deck --
    // Same rules as above: 2 of every stage, complete lines, type items only
    // with their type. `set` is the set of the deck's newest card.

    // ---- Elemental Awakening promos ----------------------------------------
    {
        name: "Mystic Promos (EA)",
        type: "preset",
        set: "EA",
        cards: [
            ...presetTwoOf(presetEA(70), presetEA(71), presetEA(72)),   // Dragomind → Mindsheer → Psydrake
            ...presetTwoOf(presetEA(76), presetEA(77), presetEA(78)),   // Minkpaw → Furstream → Lumbertail
            ...presetTwoOf(presetEA(1), presetEA(2)),                   // Meditot → Zenquaza
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetEA(67), presetEA(65)                                  // Booster, Potion
        ]
    },
    {
        name: "Wind Promos (EA)",
        type: "preset",
        set: "EA",
        cards: [
            ...presetTwoOf(presetEA(73), presetEA(74), presetEA(75)),   // Blushbat → Cerisebat → Flutterwing
            ...presetTwoOf(presetEA(19), presetEA(20), presetEA(21)),   // Dodolet → Dodrift → Dodoryphon
            ...presetTwoOf(presetEA(22), presetEA(23)),                 // Aeroquatic → Prismarine
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetEA(67), presetEA(68)                                  // Booster, Power-Up
        ]
    },
    {
        name: "Celestial Promos (EA)",
        type: "preset",
        set: "EA",
        cards: [
            ...presetTwoOf(presetEA(79), presetEA(80), presetEA(81)),   // Astromelon → Lunamelon → Orbitmelon
            ...presetTwoOf(presetEA(42), presetEA(43)),                 // Rosbud → Rosalia
            ...presetTwoOf(presetEA(45), presetEA(46)),                 // Faeclover → Sunbloss
            ...presetTwoOf(presetEA(44)),                               // Verdanthorn
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetEA(65), presetEA(69)                                  // Potion, Remedy
        ]
    },
    {
        name: "Mechanic Promos (EA)",
        type: "preset",
        set: "EA",
        cards: [
            ...presetTwoOf(presetEA(82), presetEA(83), presetEA(84)),   // Ghoulpole → Apparitron → Poltergnet
            ...presetTwoOf(presetEA(57), presetEA(58)),                 // Struto → Strutalon
            ...presetTwoOf(presetEA(54), presetEA(55)),                 // Venomgear → Toxiforge
            ...presetTwoOf(presetEA(62)),                               // Metamonk
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetEA(67), presetEA(65)                                  // Booster, Potion
        ]
    },

    // ---- Galactic Adventures promos (and Zenethra) ---------------------------
    {
        name: "Zenethra Mystic",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(5)),                                // Zenethra
            ...presetTwoOf(presetGA(85), presetGA(86)),                 // Pantheraura, Frostant
            ...presetTwoOf(presetGA(3), presetGA(4)),                   // Psybella → Fuschioria
            ...presetTwoOf(presetGA(64), presetGA(65)),                 // Mangost → Ectomango
            ...presetTwoOf(presetGA(43)),                               // Mummira
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(74), presetEA(67)                                  // Mystic Scroll, Booster
        ]
    },
    {
        name: "Galactic Gear Promos",
        type: "preset",
        set: "GA",
        cards: [
            ...presetTwoOf(presetGA(81)),                               // Metalmagma
            ...presetTwoOf(presetGA(27), presetGA(28)),                 // Gearpup → Gearstrike
            ...presetTwoOf(presetGA(78), presetGA(79), presetGA(80)),   // Sadotter → Weeweep → Melanchote
            ...presetTwoOf(presetGA(76), presetGA(77)),                 // Cloudlet → Cloudboss
            presetGA(75),                                               // Goggly
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(66)                                                // Energy Antenna
        ]
    },
    {
        name: "Galactic Bloom Promos",
        type: "preset",
        set: "GA",
        energyTypes: ["Wind", "Celestial"],
        cards: [
            ...presetTwoOf(presetGA(82), presetGA(83)),                 // Laugherry → Gigglewood
            ...presetTwoOf(presetGA(84)),                               // Quirkquack
            ...presetTwoOf(presetGA(34), presetGA(35), presetGA(36)),   // Crocasprout → Crocablade → Crocaterra
            ...presetTwoOf(presetGA(17), presetGA(18)),                 // Skybee → Zephyrbuzz
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            presetGA(70), presetGA(73)                                  // Healing Crystal, Gale Shield
        ]
    },

    // ---- Temporal Rift promos (and Solyssa) ----------------------------------
    {
        name: "Temporal Celestial Promos",
        type: "preset",
        set: "TR",
        energyTypes: ["Celestial"],
        cards: [
            ...presetTwoOf(presetTR(71), presetTR(72), presetTR(73)),   // Noonette → Anomortis → Noctonona
            ...presetTwoOf(presetTR(75), presetTR(66), presetTR(12)),   // Solflare, Craggit, Solyssa
            ...presetTwoOf(presetTR(17), presetTR(18)),                 // Petitelo → Pomelune
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetTR(63))                                // Celestial Armor
        ]
    },
    {
        name: "Temporal Mechanic Promos",
        type: "preset",
        set: "TR",
        energyTypes: ["Mechanic"],
        cards: [
            ...presetTwoOf(presetTR(67), presetTR(68)),                 // Frymite → Voltfryer
            ...presetTwoOf(presetTR(69), presetTR(76)),                 // Desklerk, Sanctuarch
            ...presetTwoOf(presetTR(70), presetTR(77)),                 // Gazorilla, Snoozoth
            ...presetTwoOf(presetTR(19), presetTR(20)),                 // Tanglett → Tangrash
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetTR(64))                                // Mechanic Toolkit
        ]
    },
    {
        name: "Temporal Dusk Promos",
        type: "preset",
        set: "TR",
        energyTypes: ["Mystic", "Wind"],
        cards: [
            ...presetTwoOf(presetTR(78), presetTR(79)),                 // Umbropplet → Parasole
            ...presetTwoOf(presetTR(74)),                               // Nyamura
            ...presetTwoOf(presetTR(80), presetTR(81)),                 // Penkit → Penseraph
            ...presetTwoOf(presetTR(37), presetTR(38)),                 // Echolet → Serenewt
            ...presetTwoOf(presetEA(66)),                               // Card Draw
            ...presetTwoOf(presetTR(61), presetTR(62))                  // Mystic Amulet, Wind Feather
        ]
    },

    // ---- Crystal Canopy promos -----------------------------------------------
    {
        name: "Canopy Mystic Promos",
        type: "preset",
        set: "CC",
        energyTypes: ["Mystic"],
        cards: [
            ...presetTwoOf(presetCC(82), presetCC(83)),                 // Cryostone → Ghoulgourd
            ...presetTwoOf(presetCC(84), presetCC(85), presetCC(86)),   // Sushimi → Tunarisu → Sushimaru
            ...presetTwoOf(presetCC(89), presetCC(90), presetCC(91)),   // Castanito → Blaminut → Brasquente
            ...presetTwoOf(presetCC(69)),                               // Spirit Band
            ...presetTwoOf(presetCC(78))                                // Lucky Draw
        ]
    },
    {
        name: "Canopy Chargorb Deck",
        type: "preset",
        set: "CC",
        energyTypes: ["Wind", "Mechanic"],
        cards: [
            ...presetTwoOf(presetCC(87), presetCC(88)),                 // Chargorb Electro, Chargorb Rusty
            ...presetTwoOf(presetCC(97), presetCC(98)),                 // Belliffel → Mechabeyle
            ...presetTwoOf(presetCC(92), presetCC(93)),                 // Capyfrio → Gelibara
            ...presetTwoOf(presetCC(45), presetCC(46)),                 // Owblush → Cryostralis
            ...presetTwoOf(presetCC(68)),                               // Core Stabilizer
            ...presetTwoOf(presetCC(78))                                // Lucky Draw
        ]
    },
    {
        name: "Canopy Fox Promos",
        type: "preset",
        set: "CC",
        energyTypes: ["Celestial"],
        cards: [
            ...presetTwoOf(presetTR(7), presetTR(10)),                  // Vulpetta → Florvulpa
            ...presetTwoOf(presetCC(81)),                               // Vulpite (needs a Vulpetta line in play)
            ...presetTwoOf(presetCC(94), presetCC(60)),                 // Tulippestus, Swiftail
            ...presetTwoOf(presetCC(95), presetCC(96)),                 // Tenyz → Barystellar
            ...presetTwoOf(presetCC(47), presetCC(48)),                 // Coralith → Fizzelle
            ...presetTwoOf(presetCC(70))                                // Star Mantle
        ]
    },

    // ---- Triumphant Echoes: Victory Peer decks -------------------------------
    // Every Triumphant Echoes card (creatures, items, Laurels and both arenas)
    // is in at least one of these. All creatures are Victory Peers.
    {
        name: "Echoes Mystic Peers",
        type: "preset",
        set: "TE",
        energyTypes: ["Mystic"],
        cards: [
            ...presetTwoOf(presetTE(6), presetTE(7), presetTE(8)),      // Vintiscent → Vinivel → Châteaurêve
            ...presetTwoOf(presetTE(3), presetTE(4), presetTE(5)),      // Ribbash → Gnashbow → Abyssjaw
            ...presetTwoOf(presetTE(20), presetTE(21)),                 // Meluffin → Harmonimp
            ...presetTwoOf(presetTE(77)),                               // Arcane Laurel
            presetTE(72), presetTE(75)                                  // Echo Spark, Summit Tonic
        ]
    },
    {
        name: "Echoes Mystic Harmony",
        type: "preset",
        set: "TE",
        energyTypes: ["Mystic"],
        cards: [
            ...presetTwoOf(presetTE(11), presetTE(12)),                 // Joybly → Miriboo
            ...presetTwoOf(presetTE(33), presetTE(34)),                 // Pantaluna → Solvrenox
            ...presetTwoOf(presetTE(41), presetTE(42)),                 // Emberique → Ignifae
            ...presetTwoOf(presetTE(52), presetTE(53)),                 // Girro → Frogruff
            ...presetTwoOf(presetTE(73)),                               // Peer Swap
            presetTE(77), presetTE(83)                                  // Arcane Laurel, Echo Battery (Miriboo)
        ]
    },
    {
        name: "Echoes Celestial Peers",
        type: "preset",
        set: "TE",
        energyTypes: ["Celestial"],
        cards: [
            ...presetTwoOf(presetTE(47), presetTE(48), presetTE(49)),   // Bulbion → Shallotrix → Leeklash
            ...presetTwoOf(presetTE(9), presetTE(10)),                  // Sproutpunk → Vandalweed
            ...presetTwoOf(presetTE(13), presetTE(14)),                 // Shrubiquist → Bramboulder
            ...presetTwoOf(presetTE(78), presetTE(75)),                 // Verdant Laurel, Summit Tonic
            presetTE(83), presetTE(70)                                  // Echo Battery, Peer Sanctuary
        ]
    },
    {
        name: "Echoes Celestial Orchard",
        type: "preset",
        set: "TE",
        energyTypes: ["Celestial"],
        cards: [
            ...presetTwoOf(presetTE(39), presetTE(40)),                 // Drakipom → Pitayern
            ...presetTwoOf(presetTE(43), presetTE(44)),                 // Ruspo → Glazipear
            ...presetTwoOf(presetTE(25)),                               // Verdibble
            ...presetTwoOf(presetTE(61), presetTE(62)),                 // Chocostella → Chocostorm
            ...presetTwoOf(presetTE(78), presetTE(74)),                 // Verdant Laurel, Fresh Start
            presetTE(80), presetEA(66)                                  // Steady Laurel, Card Draw
        ]
    },
    {
        name: "Echoes Mechanic Peers",
        type: "preset",
        set: "TE",
        energyTypes: ["Mechanic"],
        cards: [
            ...presetTwoOf(presetTE(63), presetTE(64), presetTE(65)),   // Cragglim → Crystlpebble → Craggleam
            ...presetTwoOf(presetTE(15), presetTE(16), presetTE(17)),   // Dribbiant → Tiegrance → Executherm
            ...presetTwoOf(presetTE(1), presetTE(2)),                   // Bricklett → Constructan
            ...presetTwoOf(presetTE(79), presetTE(75))                  // Iron Laurel, Summit Tonic
        ]
    },
    {
        name: "Echoes Mechanic Forge",
        type: "preset",
        set: "TE",
        energyTypes: ["Mechanic"],
        cards: [
            ...presetTwoOf(presetTE(50), presetTE(51)),                 // Trambolt → Sparcline
            ...presetTwoOf(presetTE(66), presetTE(67)),                 // Smeltuff → Ferruffin
            ...presetTwoOf(presetTE(28), presetTE(29)),                 // Twibra → Loomarok
            ...presetTwoOf(presetTE(35)),                               // Charmillow
            ...presetTwoOf(presetTE(79), presetTE(82)),                 // Iron Laurel, Fair Play Badge
            presetTE(71), presetTE(72)                                  // Rival Coliseum, Echo Spark
        ]
    },
    {
        name: "Echoes Wind Peers",
        type: "preset",
        set: "TE",
        energyTypes: ["Wind"],
        cards: [
            ...presetTwoOf(presetTE(36), presetTE(37), presetTE(38)),   // Nestluck → Clovairy → Fortweet
            ...presetTwoOf(presetTE(57), presetTE(58)),                 // Pychirp → Pyrocluck
            ...presetTwoOf(presetTE(59), presetTE(60)),                 // Toxplume → Venecrowne
            ...presetTwoOf(presetTE(81), presetEA(66)),                 // Gale Laurel, Card Draw
            presetTE(75), presetTE(76)                                  // Summit Tonic, Full House
        ]
    },
    {
        name: "Echoes Wind Parade",
        type: "preset",
        set: "TE",
        energyTypes: ["Wind"],
        cards: [
            ...presetTwoOf(presetTE(68), presetTE(69)),                 // Glimmerbrae → Beltanel
            ...presetTwoOf(presetTE(18), presetTE(19)),                 // Swirkit → Vortailyn
            ...presetTwoOf(presetTE(22), presetTE(23), presetTE(24)),   // Pompuff → Lystambulo → Beadventure
            ...presetTwoOf(presetTE(83), presetTE(76)),                 // Echo Battery (Beltanel), Full House
            presetTE(81), presetTE(80)                                  // Gale Laurel, Steady Laurel
        ]
    },
    {
        name: "Echoes Neutral Peers",
        type: "preset",
        set: "TE",
        energyTypes: ["Mystic", "Wind", "Celestial", "Mechanic"],
        cards: [
            ...presetTwoOf(presetTE(30), presetTE(31), presetTE(32)),   // Grimbit → Rattire → Mousquetyr
            ...presetTwoOf(presetTE(54), presetTE(55), presetTE(56)),   // Spido → Spidoll → Arachnush
            ...presetTwoOf(presetTE(26), presetTE(27)),                 // Franshimo → Chouraxo
            ...presetTwoOf(presetTE(80)),                               // Steady Laurel
            presetTE(76), presetTE(70)                                  // Full House, Peer Sanctuary
        ]
    },
    {
        name: "Echoes Rival Coliseum",
        type: "preset",
        set: "TE",
        energyTypes: ["Mystic", "Mechanic"],
        cards: [
            ...presetTwoOf(presetTE(15), presetTE(16), presetTE(17)),   // Dribbiant → Tiegrance → Executherm
            ...presetTwoOf(presetTE(33), presetTE(34)),                 // Pantaluna → Solvrenox
            ...presetTwoOf(presetTE(45), presetTE(46)),                 // Chromarat → Prismisqueak
            ...presetTwoOf(presetTE(73)),                               // Peer Swap
            presetTE(71), presetTE(82),                                 // Rival Coliseum, Fair Play Badge
            presetTE(79), presetTE(77)                                  // Iron Laurel, Arcane Laurel
        ]
    },
    // ---- Triumphant Echoes promos ---------------------------------------------
    {
        name: "Echoes Promo Pipes",
        type: "preset",
        set: "TE",
        energyTypes: ["Mystic"],
        cards: [
            ...presetTwoOf(presetTE(85), presetTE(86), presetTE(87)),   // Pipelo → Dreadpipe → Gallowpipe
            ...presetTwoOf(presetTE(84)),                               // Mindloch
            ...presetTwoOf(presetTE(3), presetTE(4), presetTE(5)),      // Ribbash → Gnashbow → Abyssjaw
            ...presetTwoOf(presetTE(20), presetTE(21)),                 // Meluffin → Harmonimp
            presetTE(105), presetTE(103)                                // Calm Sash, Peer Scout
        ]
    },
    {
        name: "Echoes Promo Gusts",
        type: "preset",
        set: "TE",
        energyTypes: ["Wind"],
        cards: [
            ...presetTwoOf(presetTE(91), presetTE(92), presetTE(93)),   // Chiquiloma → Regaloma → Imperialoma
            ...presetTwoOf(presetTE(88), presetTE(89)),                 // Audibolt → Tympanarch
            ...presetTwoOf(presetTE(90)),                               // Whifflen
            ...presetTwoOf(presetTE(36), presetTE(37), presetTE(38)),   // Nestluck → Clovairy → Fortweet
            presetTE(81), presetTE(106)                                 // Gale Laurel, Bloom Locket
        ]
    },
    {
        name: "Echoes Promo Salt",
        type: "preset",
        set: "TE",
        energyTypes: ["Celestial"],
        cards: [
            ...presetTwoOf(presetTE(94), presetTE(95)),                 // Chippa → Saltstormi
            ...presetTwoOf(presetTE(96)),                               // Omnifine
            ...presetTwoOf(presetTE(97), presetTE(98)),                 // Saplick → Tongroove
            presetTE(99),                                               // Florabouche
            ...presetTwoOf(presetTE(47), presetTE(48), presetTE(49)),   // Bulbion → Shallotrix → Leeklash
            presetTE(75), presetTE(105), presetTE(106)                  // Summit Tonic, Calm Sash, Bloom Locket
        ]
    },
    {
        name: "Echoes Promo Gridlock",
        type: "preset",
        set: "TE",
        energyTypes: ["Mechanic"],
        cards: [
            ...presetTwoOf(presetTE(100)),                              // Aegithor
            ...presetTwoOf(presetTE(101), presetTE(102)),               // Sprockub → Tinkursuh
            ...presetTwoOf(presetTE(63), presetTE(64), presetTE(65)),   // Cragglim → Crystlpebble → Craggleam
            ...presetTwoOf(presetTE(1), presetTE(2)),                   // Bricklett → Constructan
            ...presetTwoOf(presetTE(104)),                              // Rally Horn
            presetTE(79), presetTE(103)                                 // Iron Laurel, Peer Scout
        ]
    }
];

