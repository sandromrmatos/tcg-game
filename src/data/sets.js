// ============================================================================
// CARD SET REGISTRY
//
// This is the ONLY place a card set is declared. Adding a new set means adding
// one entry here and appending its cards to data/cards.js — the deck builder,
// card browser, image paths and validator all read from this list.
//
// `prefix` must match the leading portion of every card id in the set, and no
// prefix may be a prefix of another (validate.js enforces both).
// ============================================================================

const cardSets = [
    {
        id: 'EA',
        name: 'Elemental Awakening',
        prefix: 'Elemental Awakening_',
        accent: '#f0a63c'
    },
    {
        id: 'GA',
        name: 'Galactic Adventures',
        prefix: 'Galactic Adventures_',
        accent: '#7fd4ff'
    },
    {
        id: 'TR',
        name: 'Temporal Rift',
        prefix: 'Temporal Rift_',
        accent: '#c792ff'
    },
    {
        id: 'CC',
        name: 'Crystal Canopy',
        prefix: 'Crystal Canopy_',
        accent: '#5fe0b0'
    },
    {
        id: 'TE',
        name: 'Triumphant Echoes',
        prefix: 'Triumphant Echoes_',
        accent: '#ffcf5a'
    },
    // Not a set you collect through draws or the Store: Mythical cards (rarity
    // 5) only come from the Mythical raids (raids.js), one copy each. `special`
    // sets are always open for decks, and stay out of drawing, buying, set
    // unlocks and set missions (regularSets()).
    {
        id: 'MY',
        name: 'Mythical',
        prefix: 'mythical_',
        accent: '#ff5ec8',
        special: true
    }
];

/** The sets you collect: drawn, bought, unlocked in order. */
function regularSets() {
    return cardSets.filter(s => !s.special);
}

// Folder holding every card image, keyed by the card id (which is a filename).
const CARDS_IMAGE_DIR = 'cards/';

// Image files named differently from their card id. The ids stay as they are
// (they are in players' saves); only the file looked up changes:
//   Triumphant Echoes: the art tool numbers the set 001-106, three digits.
//   The fourth and fifth Mythicals were uploaded as Mythicals_4 / _5.
const CARD_IMAGE_FILES = { 'mythical_04.png': 'Mythicals_4.png', 'mythical_05.png': 'Mythicals_5.png' };

/** The image file name for a card id. */
function cardImageFile(cardId) {
    if (CARD_IMAGE_FILES[cardId]) return CARD_IMAGE_FILES[cardId];
    const te = /^Triumphant Echoes_(\d+)\.png$/.exec(cardId);
    return te ? `Triumphant Echoes_${te[1].padStart(3, '0')}.png` : cardId;
}

/** The card id for an image file name (the reverse of cardImageFile). */
function cardIdFromImageFile(file) {
    const named = Object.keys(CARD_IMAGE_FILES).find(id => CARD_IMAGE_FILES[id] === file);
    if (named) return named;
    const te = /^Triumphant Echoes_(\d+)\.png$/.exec(file);
    return te ? `Triumphant Echoes_${String(Number(te[1])).padStart(2, '0')}.png` : file;
}

/** The single place card image URLs are built. */
function cardImage(cardId) {
    return CARDS_IMAGE_DIR + cardImageFile(cardId);
}

/** Returns the set descriptor a card id belongs to, or null. */
function setForCardId(cardId) {
    return cardSets.find(s => cardId.startsWith(s.prefix)) || null;
}

function setById(setId) {
    return cardSets.find(s => s.id === setId) || null;
}

/** A set's place in release order (unknown sets last), for sorting. */
function setOrder(setId) {
    const i = cardSets.findIndex(s => s.id === setId);
    return i < 0 ? cardSets.length : i;
}

/**
 * Extracts the printed collector number from a card id.
 * "Galactic Adventures_07.png" -> 7
 */
function cardNumber(cardId) {
    const set = setForCardId(cardId);
    const rest = set ? cardId.slice(set.prefix.length) : cardId;
    const match = rest.match(/\d+/);
    return match ? parseInt(match[0], 10) : 0;
}
