// ============================================================================
// DECK BUILDER
//
// Set navigation is generated from the cardSets registry, so a third set shows
// up as another tab with no code change. The original hard-coded a two-value
// toggle (`x === 'Elemental Awakening' ? 'Galactic Adventures' : ...`) that a
// third set could not express.
//
// Also adds what the original lacked: a name search, type and stage filters,
// live validation and warnings about missing pre-evolutions.
// ============================================================================

const DeckBuilder = {
    cards: [],           // card ids, with duplicates
    editingName: null,
    // Multi-select filters: each is a Set of chosen values, and an empty Set
    // means "all". Sets, types, stages and rarities match any chosen value;
    // features must all hold (e.g. "Has an ability" and "2 moves").
    setFilter: new Set(),
    typeFilter: new Set(),
    stageFilter: new Set(),
    rarityFilter: new Set(),
    traitFilter: new Set(),
    filterOpen: null,    // the filter whose options are showing
    search: '',

    /** Card features to filter by, each with its opposite. */
    TRAITS: [
        { id: 'evolves',    label: 'Evolves / evolved',      test: c => isCreature(c) && ((c.prevStageIds || []).length > 0 || (c.nextStageIds || []).length > 0) },
        { id: 'noEvolve',   label: "Doesn't evolve",         test: c => isCreature(c) && !(c.prevStageIds || []).length && !(c.nextStageIds || []).length },
        { id: 'ability',    label: 'Has an ability',         test: c => isCreature(c) && !!c.abilityName },
        { id: 'noAbility',  label: 'No ability',             test: c => isCreature(c) && !c.abilityName },
        { id: 'effects',    label: 'Move with an effect',    test: c => isCreature(c) && movesOf(c).some(m => m.effect) },
        { id: 'plain',      label: 'Only plain-damage moves', test: c => isCreature(c) && !movesOf(c).some(m => m.effect) },
        { id: 'twoMoves',   label: '2 moves',                test: c => isCreature(c) && movesOf(c).length === 2 },
        { id: 'oneMove',    label: '1 move',                 test: c => isCreature(c) && movesOf(c).length === 1 },
        { id: 'victoryPeer', label: '🏆 Victory Peer',       test: c => isVictoryPeer(c) }
    ],

    /**
     * @param {string} [existingName] deck to edit
     * @param {object} [opts] { qa: true } builds a QA test deck from any card,
     *   ignoring the collection. QA decks are kept apart from the player's.
     */
    open(existingName, opts = {}) {
        this.cards = [];
        this.qa = !!opts.qa;
        this.editingName = existingName || null;
        this.setFilter = new Set();
        this.typeFilter = new Set();
        this.stageFilter = new Set();
        this.rarityFilter = new Set();
        this.traitFilter = new Set();
        this.filterOpen = null;
        this.search = '';
        // Energy types: a new deck follows its main type until the player
        // picks types themselves.
        this.energyTypes = [];
        this.energyAuto = true;
        // Full-art and shiny copies in the deck, by card id. Each one is also in `cards`.
        this.fullArt = {};
        this.shiny = {};

        if (existingName) {
            const saved = this.qa ? DeckLibrary.findTest(existingName) : DeckLibrary.findCustom(existingName);
            if (saved) {
                this.cards = saved.cards.slice();
                this.energyTypes = deckEnergyTypes(saved);
                this.energyAuto = false;
                this.fullArt = cleanFullArt(saved.fullArt, this.cards);
                this.shiny = cleanShiny(saved.shiny, this.cards, this.fullArt);
            }
        }

        setText('builder-title', this.qa ? 'QA test deck builder (any card)' : 'Deck builder');
        setText('builder-hint', this.qa
            ? 'QA mode: every card is available. Test decks only appear in the QA launcher and never count towards stats or credits.'
            : 'Only cards you own are shown. You can use as many copies as you own, up to ' + MAX_COPIES + ' of each card.');

        const nameInput = document.getElementById('builder-name');
        if (nameInput) nameInput.value = existingName || '';

        // Every opening starts with the info text and both menus closed, so
        // the cards get the space.
        this.bindMenus();
        this.showInfo(false);
        this.openMenu(null);

        this.buildControls();
        // The controls are built once and keep their DOM value between
        // openings, so they have to be put back to match the reset filters.
        // Otherwise the dropdown still said "Mechanic" while every card showed.
        this.syncControls();
        this.renderPool();
        this.renderDeck();

        Screens.openModal('builder-modal');
    },

    close() {
        Screens.closeModal('builder-modal');
        CardZoom.hide();
        this.cards = [];
    },

    /** Makes the filter controls show the filters actually in use. */
    syncControls() {
        this.renderMultiFilters();
        const searchInput = document.getElementById('builder-search');
        if (searchInput) searchInput.value = this.search;
    },

    /** The options of each multi-select filter: [value, label]. */
    filterOptions() {
        const rarity = r => {
            const info = typeof Collection !== 'undefined' ? Collection.rarity(r) : { icon: '', name: `Rarity ${r}` };
            return [String(r), `${info.icon} ${info.name}`.trim()];
        };
        return {
            type: { label: 'Types', key: 'typeFilter',
                options: Array.from(new Set(cardDatabase.map(c => getCardType(c)))).sort().map(t => [t, t]) },
            stage: { label: 'Stages', key: 'stageFilter',
                options: Array.from(new Set(cardDatabase.map(c => c.stage))).map(s => [s, s]) },
            rarity: { label: 'Rarities', key: 'rarityFilter',
                options: [1, 2, 3, 4, 5].filter(r => cardDatabase.some(c => c.rarity === r)).map(rarity) },
            trait: { label: 'Features', key: 'traitFilter', all: true,
                options: this.TRAITS.map(t => [t.id, t.label]) }
        };
    },

    /**
     * Each filter is a button ("Types: Mystic, Wind ▾") that opens a list of
     * toggles; any number can be on. Tapping the button again closes it.
     */
    renderMultiFilters() {
        const defs = this.filterOptions();
        for (const [id, def] of Object.entries(defs)) {
            const host = document.getElementById(`builder-${id}-filter`);
            if (!host) continue;
            host.innerHTML = '';
            const chosen = this[def.key];
            const names = def.options.filter(([v]) => chosen.has(v)).map(([, label]) => label);
            const open = this.filterOpen === id;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'multi-filter-btn' + (chosen.size ? ' multi-filter-on' : '') + (open ? ' multi-filter-open' : '');
            btn.setAttribute('aria-expanded', open ? 'true' : 'false');
            btn.setAttribute('aria-controls', `builder-${id}-options`);
            btn.textContent = `${def.label}: ${names.length ? (names.length > 2 ? `${names.length} chosen` : names.join(', ')) : 'All'} ▾`;
            btn.title = names.length ? names.join(', ') : `All ${def.label.toLowerCase()}`;
            btn.onclick = () => { this.filterOpen = open ? null : id; this.renderMultiFilters(); };
            host.appendChild(btn);
            if (!open) continue;
            const panel = document.createElement('div');
            panel.className = 'multi-filter-panel';
            panel.id = `builder-${id}-options`;
            panel.setAttribute('role', 'group');
            panel.setAttribute('aria-label', def.label);
            for (const [value, label] of def.options) {
                const on = chosen.has(value);
                const opt = document.createElement('button');
                opt.type = 'button';
                opt.className = 'multi-filter-opt' + (on ? ' multi-filter-opt-on' : '');
                opt.setAttribute('aria-pressed', on ? 'true' : 'false');
                opt.textContent = (on ? '✓ ' : '') + label;
                opt.onclick = () => {
                    if (on) chosen.delete(value); else chosen.add(value);
                    this.renderMultiFilters();
                    this.renderPool();
                };
                panel.appendChild(opt);
            }
            if (def.all) {
                const note = document.createElement('span');
                note.className = 'multi-filter-note';
                note.textContent = 'Cards must have every feature chosen.';
                panel.appendChild(note);
            }
            host.appendChild(panel);
        }
        const clear = document.getElementById('builder-filters-clear');
        const any = ['setFilter', 'typeFilter', 'stageFilter', 'rarityFilter', 'traitFilter'].some(k => this[k].size);
        if (clear) {
            clear.hidden = !any;
            clear.onclick = () => {
                for (const k of ['setFilter', 'typeFilter', 'stageFilter', 'rarityFilter', 'traitFilter']) this[k].clear();
                this.filterOpen = null;
                this.buildControls();
                this.renderMultiFilters();
                this.renderPool();
            };
        }
    },

    // -----------------------------------------------------------------------
    // Info text and the Energy / Sets menus
    // -----------------------------------------------------------------------

    /** The ⓘ button and the two menu buttons. Wired once. */
    bindMenus() {
        if (this.menusBound) return;
        this.menusBound = true;
        const info = document.getElementById('builder-info-btn');
        if (info) info.onclick = () => this.showInfo(document.getElementById('builder-hint').hidden);
        const energy = document.getElementById('builder-energy-btn');
        if (energy) energy.onclick = () => this.openMenu(this.menuOpen === 'energy' ? null : 'energy');
        const sets = document.getElementById('builder-sets-btn');
        if (sets) sets.onclick = () => this.openMenu(this.menuOpen === 'sets' ? null : 'sets');
    },

    showInfo(show) {
        const hint = document.getElementById('builder-hint');
        const btn = document.getElementById('builder-info-btn');
        if (hint) hint.hidden = !show;
        if (btn) {
            btn.setAttribute('aria-expanded', show ? 'true' : 'false');
            btn.classList.toggle('builder-info-btn-on', !!show);
        }
    },

    /** Opens one menu ('energy' or 'sets'), closing the other; null closes both. */
    openMenu(which) {
        this.menuOpen = which;
        const menus = { energy: ['builder-energy-btn', 'builder-energy'], sets: ['builder-sets-btn', 'builder-set-tabs'] };
        for (const [id, [btnId, panelId]] of Object.entries(menus)) {
            const open = which === id;
            const btn = document.getElementById(btnId);
            const panel = document.getElementById(panelId);
            if (panel) panel.hidden = !open;
            if (btn) {
                btn.setAttribute('aria-expanded', open ? 'true' : 'false');
                btn.classList.toggle('builder-menu-btn-open', open);
            }
        }
    },

    /** The short "what's chosen" text on each closed menu. */
    renderMenuSummaries() {
        const types = this.currentEnergyTypes();
        setText('builder-energy-summary', types.length === ENERGY_TYPES.length
            ? 'All'
            : types.map(t => ENERGY_ICONS[t]).join(' '));
        const sets = cardSets.filter(s => this.setFilter.has(s.id));
        setText('builder-sets-summary', !sets.length ? 'All sets'
            : sets.length > 2 ? `${sets.length} sets` : sets.map(s => s.name).join(', '));
    },

    // -----------------------------------------------------------------------
    // Controls
    // -----------------------------------------------------------------------

    buildControls() {
        // Set tabs, generated from the registry.
        const tabs = document.getElementById('builder-set-tabs');
        if (tabs) {
            tabs.innerHTML = '';
            const sets = this.qa ? cardSets : cardSets.filter(s => this.setOpen(s.id));
            const entries = [{ id: 'all', name: 'All sets' }].concat(
                sets.map(s => ({ id: s.id, name: s.name })));

            // Any number of sets can be on; "All sets" clears them. The menu
            // stays open so several can be picked.
            for (const entry of entries) {
                const tab = document.createElement('button');
                tab.className = 'set-tab';
                tab.type = 'button';
                const active = entry.id === 'all' ? this.setFilter.size === 0 : this.setFilter.has(entry.id);
                tab.textContent = (active && entry.id !== 'all' ? '✓ ' : '') + entry.name;
                tab.classList.toggle('set-tab-active', active);
                tab.setAttribute('aria-pressed', active ? 'true' : 'false');
                tab.onclick = () => {
                    if (entry.id === 'all') this.setFilter.clear();
                    else if (this.setFilter.has(entry.id)) this.setFilter.delete(entry.id);
                    else this.setFilter.add(entry.id);
                    this.buildControls();
                    this.renderMultiFilters();
                    this.renderPool();
                };
                tabs.appendChild(tab);
            }
        }
        this.renderMenuSummaries();

        // Types, stages, rarities and features: multi-select (renderMultiFilters).

        const searchInput = document.getElementById('builder-search');
        if (searchInput && !searchInput.dataset.bound) {
            searchInput.dataset.bound = 'true';
            searchInput.addEventListener('input', () => {
                this.search = searchInput.value.trim().toLowerCase();
                this.renderPool();
            });
        }

        const saveBtn = document.getElementById('builder-save');
        if (saveBtn && !saveBtn.dataset.bound) {
            saveBtn.dataset.bound = 'true';
            saveBtn.addEventListener('click', () => this.save());
        }

        const clearBtn = document.getElementById('builder-clear');
        if (clearBtn && !clearBtn.dataset.bound) {
            clearBtn.dataset.bound = 'true';
            clearBtn.addEventListener('click', () => {
                this.cards = [];
                this.fullArt = {};
                this.shiny = {};
                this.renderPool();
                this.renderDeck();
            });
        }
    },

    // -----------------------------------------------------------------------
    // Card pool
    // -----------------------------------------------------------------------

    hasProfile() {
        return typeof Profile !== 'undefined' && !!Profile.s;
    },

    setOpen(setId) {
        return !this.hasProfile() || Profile.isSetUnlocked(setId);
    },

    /**
     * How many copies of a card this deck may hold: owned (normal, full art
     * and shiny together), capped at MAX_COPIES.
     */
    limit(cardId) {
        if (this.qa || !this.hasProfile()) return MAX_COPIES;
        return Math.min(MAX_COPIES, Profile.ownedAny(cardId));
    },

    copiesOf(cardId) {
        return this.cards.filter(id => id === cardId).length;
    },

    fullArtIn(cardId) {
        return this.fullArt[cardId] || 0;
    },

    shinyIn(cardId) {
        return (this.shiny && this.shiny[cardId]) || 0;
    },

    /** Another normal copy of this card is available to add. */
    canAddNormal(cardId) {
        if (this.qa || !this.hasProfile()) return true;
        return this.copiesOf(cardId) - this.fullArtIn(cardId) - this.shinyIn(cardId) < Profile.owned(cardId);
    },

    /** Another shiny copy of this card is available to add. */
    canAddShiny(cardId) {
        if (typeof hasShiny !== 'function' || !hasShiny(cardId)) return false;
        const have = this.qa || !this.hasProfile() ? MAX_COPIES : Profile.ownedShiny(cardId);
        return this.shinyIn(cardId) < have;
    },

    /** Another full-art copy of this card is available to add. */
    canAddFullArt(cardId) {
        if (typeof hasFullArt !== 'function' || !hasFullArt(cardId)) return false;
        const have = this.qa || !this.hasProfile() ? MAX_COPIES : Profile.ownedFullArt(cardId);
        return this.fullArtIn(cardId) < have;
    },

    filteredPool() {
        return cardDatabase.filter(card => {
            if (!this.qa && this.hasProfile()) {
                if (Profile.ownedAny(card.id) <= 0) return false;
                if (!Profile.isSetUnlocked(card.set)) return false;
            }
            if (this.setFilter.size && !this.setFilter.has(card.set)) return false;
            if (this.typeFilter.size && !this.typeFilter.has(getCardType(card))) return false;
            if (this.stageFilter.size && !this.stageFilter.has(card.stage)) return false;
            if (this.rarityFilter.size && !this.rarityFilter.has(String(card.rarity))) return false;
            for (const id of this.traitFilter) {
                const trait = this.TRAITS.find(t => t.id === id);
                if (trait && !trait.test(card)) return false;
            }
            if (this.search) {
                const haystack = [
                    card.name,
                    card.move1Name || '',
                    card.move2Name || '',
                    card.abilityName || ''
                ].join(' ').toLowerCase();
                if (!haystack.includes(this.search)) return false;
            }
            return true;
        }).sort((a, b) => {
            // Sets in release order (Elemental Awakening first, Mythical last), then card number.
            if (a.set !== b.set) return setOrder(a.set) - setOrder(b.set);
            return a.number - b.number;
        });
    },

    renderPool() {
        const host = document.getElementById('builder-pool');
        if (!host) return;
        host.innerHTML = '';

        const pool = this.filteredPool();
        setText('builder-pool-count', pool.length);

        if (pool.length === 0) {
            const ownsNothing = !this.qa && this.hasProfile() && Object.keys(Profile.s.cards).length === 0;
            host.appendChild(emptyNote(ownsNothing
                ? "You don't own any cards yet. Draw cards, buy them in the Store, or earn credits from missions and mini-games."
                : 'No cards match those filters.'));
            return;
        }

        for (const card of pool) {
            const copies = this.cards.filter(id => id === card.id).length;
            const limit = this.limit(card.id);

            const tile = document.createElement('button');
            tile.className = 'pool-card';
            tile.type = 'button';
            tile.dataset.type = getCardType(card);
            tile.disabled = copies >= limit;
            tile.title = copies >= limit
                ? (limit < MAX_COPIES
                    ? `${card.name}: you own ${limit}, all in the deck`
                    : `${card.name}: already at ${MAX_COPIES} copies`)
                : `Add ${card.name}`;

            const img = document.createElement('img');
            img.src = cardImage(card.id);
            img.alt = card.name;
            img.loading = 'lazy';
            tile.appendChild(img);

            if (copies > 0) {
                const badge = document.createElement('span');
                badge.className = 'pool-count';
                badge.textContent = `${copies}/${limit}`;
                tile.appendChild(badge);
            }
            if (!this.qa && this.hasProfile()) {
                const own = document.createElement('span');
                own.className = 'pool-owned';
                const fa = Profile.ownedFullArt(card.id);
                const sh = Profile.ownedShiny(card.id);
                own.textContent = `own ${Profile.owned(card.id)}${fa ? ` + ${fa} ✦` : ''}${sh ? ` + ${sh} ✨` : ''}`;
                tile.appendChild(own);
            }
            const showShiny = this.qa ? hasShiny(card.id) : this.hasProfile() && Profile.ownedShiny(card.id) > 0;
            if (showShiny) {
                tile.classList.add('pool-has-shiny');
                const mark = document.createElement('span');
                mark.className = 'shiny-mark';
                mark.textContent = '✨';
                mark.title = 'Shiny available';
                tile.appendChild(mark);
            }
            const showFullArt = this.qa ? hasFullArt(card.id) : this.hasProfile() && Profile.ownedFullArt(card.id) > 0;
            if (showFullArt) {
                tile.classList.add('pool-has-full-art');
                const mark = document.createElement('span');
                mark.className = 'full-art-mark';
                mark.textContent = '✦';
                mark.title = 'Full art available';
                tile.appendChild(mark);
            }

            CardZoom.bind(tile, card.id);
            tile.addEventListener('click', () => this.add(card.id));

            host.appendChild(tile);
        }
    },

    // -----------------------------------------------------------------------
    // Deck contents
    // -----------------------------------------------------------------------

    /**
     * Adds a copy. When more than one version (normal, full art, shiny)
     * could go in, the player is asked which one. Every version counts
     * towards the same limit of MAX_COPIES copies of the card.
     */
    async add(cardId) {
        if (this.copiesOf(cardId) >= this.limit(cardId)) return;
        if (this.cards.length >= DECK_SIZE) {
            Log.warn(`A deck holds ${DECK_SIZE} cards.`);
            return;
        }
        const can = {
            normal: () => this.canAddNormal(cardId),
            full: () => this.canAddFullArt(cardId),
            shiny: () => this.canAddShiny(cardId)
        };
        const options = Object.keys(can).filter(k => can[k]());
        if (!options.length) return;

        let choice = options[0];
        if (options.length > 1) {
            choice = await this.askVersion(cardId, options);
            if (choice === null) return;
            // The deck may have changed while the question was open.
            if (this.copiesOf(cardId) >= this.limit(cardId) || this.cards.length >= DECK_SIZE) return;
            if (!can[choice] || !can[choice]()) return;
        }
        this.cards.push(cardId);
        if (choice === 'full') this.fullArt[cardId] = this.fullArtIn(cardId) + 1;
        if (choice === 'shiny') this.shiny = Object.assign({}, this.shiny, { [cardId]: this.shinyIn(cardId) + 1 });
        this.redrawInPlace();
    },

    /**
     * Redraws the card list and the deck without moving the screen. Both are
     * rebuilt from scratch, and the deck list growing or shrinking (or the
     * card list briefly emptying) made the page jump on every tap. The card
     * list is pinned where it was on screen, and every scroll box keeps its place.
     */
    redrawInPlace() {
        const pool = document.getElementById('builder-pool');
        const boxes = [];
        for (let el = pool; el; el = el.parentElement) {
            if (el.scrollHeight > el.clientHeight) boxes.push([el, el.scrollTop]);
        }
        const page = document.scrollingElement || document.documentElement;
        const pageTop = page.scrollTop;
        const before = pool ? pool.getBoundingClientRect().top : 0;
        this.renderPool();
        this.renderDeck();
        for (const [el, top] of boxes) el.scrollTop = top;
        page.scrollTop = pageTop;
        if (!pool) return;
        const drift = pool.getBoundingClientRect().top - before;
        if (Math.abs(drift) < 1) return;
        // Pin the card list: scroll whichever box holds it by the drift.
        const box = boxes.find(([el]) => el !== pool);
        if (box) box[0].scrollTop += drift;
        else page.scrollTop += drift;
    },

    /**
     * Which version to add, out of `options` ('normal', 'full', 'shiny').
     * Resolves one of them, or null when cancelled.
     */
    async askVersion(cardId, options = ['normal', 'full']) {
        const data = getCardData(cardId);
        const name = data ? data.name : cardId;
        const labels = { normal: 'Normal', full: '✦ Full art', shiny: '✨ Shiny' };
        const owns = options.filter(o => o !== 'normal').map(o => (o === 'full' ? 'full-art' : 'shiny'));
        CardZoom.hide();
        if (typeof Hub !== 'undefined' && document.getElementById('hub-dialog')) {
            const answer = await Hub.dialog({
                title: `Add which ${name}?`,
                message: `You own the ${owns.join(' and ')} version${owns.length > 1 ? 's' : ''} of this card. ` +
                    `Every version plays exactly like the normal one and counts towards the ${MAX_COPIES}-copy limit.`,
                image: options.includes('shiny') && !options.includes('full') ? shinyImage(cardId) : options.includes('full') ? fullArtImage(cardId) : cardImage(cardId),
                buttons: [{ label: 'Cancel', value: null }].concat(options.map((o, i) =>
                    ({ label: labels[o], value: o, kind: i === options.length - 1 ? 'primary' : undefined })))
            });
            return answer && options.includes(answer.value) ? answer.value : null;
        }
        const value = await Prompt.chooseOption({
            title: `Add which ${name}?`,
            options: options.map(o => ({ label: labels[o], value: o })),
            cancellable: true
        });
        return options.includes(value) ? value : null;
    },

    /** Removes one copy; `variant` picks the full-art (true) or 'shiny' copy. */
    remove(cardId, variant = false) {
        const index = this.cards.indexOf(cardId);
        if (index === -1) return;
        if (variant === 'shiny') {
            if (!this.shinyIn(cardId)) return;
            this.shiny[cardId]--;
            if (!this.shiny[cardId]) delete this.shiny[cardId];
        } else if (variant) {
            if (!this.fullArtIn(cardId)) return;
            this.fullArt[cardId]--;
            if (!this.fullArt[cardId]) delete this.fullArt[cardId];
        }
        this.cards.splice(index, 1);
        this.fullArt = cleanFullArt(this.fullArt, this.cards);
        this.shiny = cleanShiny(this.shiny, this.cards, this.fullArt);
        this.redrawInPlace();
    },

    /** The deck's energy types, following its main type while still automatic. */
    currentEnergyTypes() {
        if (this.energyAuto) this.energyTypes = defaultDeckEnergyTypes(this.cards);
        return this.energyTypes;
    },

    toggleEnergyType(type) {
        const current = new Set(this.currentEnergyTypes());
        if (current.has(type)) {
            if (current.size === 1) {
                Log.warn('A deck needs at least one energy type.');
                return;
            }
            current.delete(type);
        } else {
            current.add(type);
        }
        this.energyTypes = cleanEnergyTypes([...current]);
        this.energyAuto = false;
        this.renderDeck();
    },

    renderEnergyPicker() {
        const host = document.getElementById('builder-energy');
        if (!host) return;
        host.innerHTML = '';
        const chosen = new Set(this.currentEnergyTypes());
        this.renderMenuSummaries();

        for (const type of ENERGY_TYPES) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'energy-toggle' + (chosen.has(type) ? ' energy-toggle-on' : '');
            btn.style.setProperty('--pill', typeColor(type));
            btn.textContent = `${ENERGY_ICONS[type]} ${type}`;
            btn.setAttribute('aria-pressed', chosen.has(type) ? 'true' : 'false');
            btn.title = chosen.has(type) ? `Stop using ${type} energy` : `Also use ${type} energy`;
            btn.onclick = () => this.toggleEnergyType(type);
            host.appendChild(btn);
        }

        const hint = document.createElement('span');
        hint.className = 'builder-energy-hint';
        hint.textContent = chosen.size > 1
            ? 'Each turn your energy is one of these, at random. You see which before attaching it.'
            : (this.energyAuto ? 'Set from the deck\'s main type. Tap to change.' : 'Every energy you get is this type.');
        host.appendChild(hint);
    },

    renderDeck() {
        setText('builder-deck-count', this.cards.length);
        setText('builder-deck-target', DECK_SIZE);
        this.renderEnergyPicker();

        const host = document.getElementById('builder-deck');
        if (host) {
            host.innerHTML = '';

            const ordered = deckEntries(this.cards, this.fullArt, this.shiny).sort((a, b) => {
                const da = getCardData(a.id), db = getCardData(b.id);
                if (da.stage !== db.stage) return String(da.stage).localeCompare(String(db.stage));
                return da.name.localeCompare(db.name) || artRank(a.fullArt) - artRank(b.fullArt);
            });

            if (ordered.length === 0) {
                host.appendChild(emptyNote('Click cards on the left to add them.'));
            }

            for (const entry of ordered) {
                const id = entry.id;
                const data = getCardData(id);
                const row = document.createElement('div');
                const v = entry.fullArt;   // false, true (full art) or 'shiny'
                row.className = 'deck-row' + (v === 'shiny' ? ' deck-row-shiny' : v ? ' deck-row-full-art' : '');

                const img = document.createElement('img');
                img.src = cardArt(id, v);
                img.alt = data.name + (v ? ` (${artLabel(v)})` : '');
                CardZoom.bind(img, id, v);
                row.appendChild(img);

                const label = document.createElement('span');
                label.className = 'deck-row-name';
                label.textContent = artMark(v) + data.name;
                if (v) label.title = v === 'shiny' ? 'Shiny' : 'Full art';
                row.appendChild(label);

                const stage = document.createElement('span');
                stage.className = 'deck-row-stage';
                stage.textContent = v ? `${data.stage} · ${v === 'shiny' ? 'Shiny' : 'Full art'}` : data.stage;
                row.appendChild(stage);

                const count = document.createElement('span');
                count.className = 'deck-row-count';
                count.textContent = `×${entry.count}`;
                row.appendChild(count);

                const remove = document.createElement('button');
                remove.className = 'deck-row-remove';
                remove.type = 'button';
                remove.textContent = '−';
                remove.title = `Remove one ${v === 'shiny' ? 'shiny ' : v ? 'full-art ' : ''}${data.name}`;
                remove.onclick = () => this.remove(id, v);
                row.appendChild(remove);

                host.appendChild(row);
            }
        }

        this.renderValidation();
    },

    renderValidation() {
        const host = document.getElementById('builder-validation');
        if (!host) return;
        host.innerHTML = '';

        const result = this.check();
        const line = document.createElement('div');
        line.className = result.valid ? 'validation-ok' : 'validation-error';
        line.textContent = result.valid ? 'This deck is legal.' : result.error;
        host.appendChild(line);

        for (const warning of deckWarnings(this.cards).concat(energyTypeWarnings(this.cards, this.currentEnergyTypes()))) {
            const warn = document.createElement('div');
            warn.className = 'validation-warn';
            warn.textContent = warning;
            host.appendChild(warn);
        }

        const saveBtn = document.getElementById('builder-save');
        if (saveBtn) saveBtn.disabled = !result.valid;
    },

    // -----------------------------------------------------------------------
    // Saving
    // -----------------------------------------------------------------------

    /** Deck rules plus, outside QA mode, the cards must be owned. */
    check() {
        const result = validateDeck(this.cards);
        if (!result.valid || this.qa || !this.hasProfile()) return result;
        return Profile.checkOwnership(this.cards, this.fullArt, this.shiny);
    },

    save() {
        const nameInput = document.getElementById('builder-name');
        const name = (nameInput ? nameInput.value : '').trim();

        if (!name) {
            Log.warn('Give the deck a name first.');
            return;
        }
        const result = this.check();
        if (!result.valid) {
            Log.warn(result.error);
            return;
        }

        const existing = this.qa ? DeckLibrary.findTest(name) : DeckLibrary.findCustom(name);
        if (existing && name !== this.editingName) {
            Log.warn(`You already have a deck called "${name}". Pick another name.`);
            return;
        }

        const energyTypes = this.currentEnergyTypes().slice();
        const fullArt = cleanFullArt(this.fullArt, this.cards);
        const shiny = cleanShiny(this.shiny, this.cards, fullArt);
        if (this.qa) {
            DeckLibrary.saveTestDeck(name, this.cards, this.editingName, energyTypes, fullArt, shiny);
            this.close();
            Screens.showDebug();
            return;
        }

        // Saving under a new name replaces the edited deck in place.
        DeckLibrary.saveCustomDeck(name, this.cards, this.editingName, energyTypes, fullArt, shiny);
        this.close();
        Screens.showDeckSelection();
    }
};
