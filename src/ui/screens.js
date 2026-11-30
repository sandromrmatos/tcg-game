// ============================================================================
// SCREENS AND MODALS
//
// Deck selection, deck preview, discard viewer, rules panel, debug launcher and
// the game-over panel. One small modal stack so Escape always closes the thing
// on top.
// ============================================================================

const Screens = {
    _stack: [],

    init() {
        // Close buttons and backdrop clicks, wired generically.
        document.querySelectorAll('[data-close-modal]').forEach(btn => {
            btn.addEventListener('click', () => {
                this.closeModal(btn.getAttribute('data-close-modal'));
            });
        });
        document.querySelectorAll('.modal').forEach(modal => {
            modal.addEventListener('click', event => {
                if (event.target === modal && modal.dataset.dismissable !== 'false') {
                    this.closeModal(modal.id);
                }
            });
        });

        const createBtn = document.getElementById('create-deck-btn');
        if (createBtn) createBtn.addEventListener('click', () => DeckBuilder.open());

        const debugBtn = document.getElementById('debug-btn');
        if (debugBtn) debugBtn.addEventListener('click', () => this.requestDebug());

        const debugStart = document.getElementById('debug-start-btn');
        if (debugStart) debugStart.addEventListener('click', () => this.startDebugGame());

        const debugBuild = document.getElementById('debug-build-btn');
        if (debugBuild) debugBuild.addEventListener('click', () => {
            this.closeModal('debug-modal');
            DeckBuilder.open(null, { qa: true });
        });

        // QA: look at either deck before starting a test battle.
        for (const [buttonId, selectId] of [['debug-preview-player', 'debug-player-deck'], ['debug-preview-ai', 'debug-ai-deck']]) {
            const btn = document.getElementById(buttonId);
            if (!btn) continue;
            btn.addEventListener('click', () => {
                const select = document.getElementById(selectId);
                const index = parseInt(select && select.value, 10);
                if (Number.isInteger(index)) this.showDeckPreview(index, { playable: false });
            });
        }

        const debugClear = document.getElementById('debug-clear-btn');
        if (debugClear) debugClear.addEventListener('click', () => {
            for (const d of DeckLibrary.loadTestDecks()) DeckLibrary.deleteTestDeck(d.name);
            this.showDebug();
        });
    },

    /** Session-only flag set by the QA password. */
    debugUnlocked: false,
    DEBUG_PASSWORD: '12345',

    // -----------------------------------------------------------------------
    // Modal stack
    // -----------------------------------------------------------------------

    openModal(id) {
        const modal = document.getElementById(id);
        if (!modal) return;
        modal.classList.add('modal-show');
        this._stack.push(id);
    },

    closeModal(id) {
        const modal = document.getElementById(id);
        if (modal) modal.classList.remove('modal-show');
        this._stack = this._stack.filter(entry => entry !== id);
    },

    closeTopModal() {
        const top = this._stack[this._stack.length - 1];
        if (top) this.closeModal(top);
    },

    // -----------------------------------------------------------------------
    // Deck selection
    // -----------------------------------------------------------------------

    showDeckSelection() {
        document.getElementById('deck-screen').classList.add('screen-show');
        document.getElementById('game-screen').classList.remove('screen-show');

        // After a raid game the player goes back to the Raid Bosses page.
        const page = this.returnPage || 'play';
        this.returnPage = null;
        if (typeof Hub !== 'undefined') Hub.showPage(page);
        else this.renderDeckList();
    },

    returnPage: null,

    /** The player's own decks (built from owned cards). Presets are the AI's. */
    renderDeckList() {
        DeckLibrary.load();
        const list = document.getElementById('deck-list');
        if (!list) return;
        list.innerHTML = '';

        const decks = DeckLibrary.playerDecks();
        if (decks.length === 0) {
            list.appendChild(this._buildNoDecksTile());
            return;
        }
        for (const deck of decks) {
            list.appendChild(this._buildDeckTile(deck, DeckLibrary.indexOf(deck)));
        }
    },

    _buildNoDecksTile() {
        const tile = document.createElement('div');
        tile.className = 'deck-tile deck-empty';

        const title = document.createElement('h3');
        title.textContent = 'No decks yet';
        tile.appendChild(title);

        const text = document.createElement('p');
        text.className = 'deck-meta';
        text.textContent = `To play against the AI you need a ${DECK_SIZE}-card deck built from cards you own: ` +
            'one main type, plus any Neutral and Item cards, at least one Stage 1 creature, and at most ' +
            `${MAX_COPIES} copies of a card. Collect cards with Draw a Card, the Store, missions and the mini-games.`;
        tile.appendChild(text);
        return tile;
    },

    _buildDeckTile(deck, index) {
        const tile = document.createElement('div');
        tile.className = 'deck-tile';
        tile.dataset.custom = deck.type === 'custom' ? 'true' : 'false';

        const title = document.createElement('h3');
        title.textContent = deck.name;
        if (deck.type === 'custom') {
            const star = document.createElement('span');
            star.className = 'deck-custom-badge';
            star.textContent = '★';
            star.title = 'Custom deck';
            title.appendChild(star);
        }
        tile.appendChild(title);

        // Type breakdown, so the tile says something useful at a glance.
        const counts = new Map();
        for (const id of deck.cards) {
            const data = getCardData(id);
            if (!data) continue;
            const type = getCardType(data);
            counts.set(type, (counts.get(type) || 0) + 1);
        }
        const types = document.createElement('div');
        types.className = 'deck-types';
        for (const [type, count] of counts) {
            const pill = document.createElement('span');
            pill.className = 'type-pill';
            pill.style.setProperty('--pill', typeColor(type));
            pill.textContent = `${type} ${count}`;
            types.appendChild(pill);
        }
        tile.appendChild(types);

        const setsUsed = new Set(deck.cards.map(id => {
            const set = setForCardId(id);
            return set ? set.name : 'Unknown';
        }));
        const meta = document.createElement('p');
        meta.className = 'deck-meta';
        meta.textContent = `${deck.cards.length} cards · ${Array.from(setsUsed).join(' + ')}`;
        tile.appendChild(meta);

        const energy = document.createElement('p');
        energy.className = 'deck-meta deck-energy';
        energy.textContent = 'Energy: ' + deckEnergyTypes(deck).map(t => `${ENERGY_ICONS[t]} ${t}`).join(' · ');
        tile.appendChild(energy);

        const problem = this._deckProblem(deck);
        if (problem) {
            const warn = document.createElement('p');
            warn.className = 'deck-problem';
            warn.textContent = problem;
            tile.appendChild(warn);
        }

        const actions = document.createElement('div');
        actions.className = 'deck-actions';

        const play = document.createElement('button');
        play.className = 'btn btn-primary';
        play.textContent = 'Play';
        play.onclick = () => this.selectDeck(index);
        actions.appendChild(play);

        const preview = document.createElement('button');
        preview.className = 'btn btn-ghost';
        preview.textContent = 'Preview';
        preview.onclick = () => this.showDeckPreview(index);
        actions.appendChild(preview);

        if (deck.type === 'custom') {
            const edit = document.createElement('button');
            edit.className = 'btn btn-ghost';
            edit.textContent = 'Edit';
            edit.onclick = () => DeckBuilder.open(deck.name);
            actions.appendChild(edit);

            const remove = document.createElement('button');
            remove.className = 'btn btn-danger';
            remove.textContent = 'Delete';
            remove.onclick = async () => {
                const confirmed = await Prompt.chooseOption({
                    title: `Delete "${deck.name}"?`,
                    subtitle: 'This cannot be undone.',
                    options: [{ label: 'Delete', value: true }],
                    cancellable: true
                });
                if (confirmed) {
                    DeckLibrary.deleteCustomDeck(deck.name);
                    this.showDeckSelection();
                }
            };
            actions.appendChild(remove);
        }

        tile.appendChild(actions);
        return tile;
    },

    /**
     * @param {number} index deck library index
     * @param {object} [opts] { playable: false } hides "Play this deck" (QA preview)
     */
    showDeckPreview(index, opts = {}) {
        const deck = DeckLibrary.get(index);
        if (!deck) return;
        const playable = opts.playable !== false;

        const tag = deck.type === 'preset'
            ? ` · AI deck (${deckPrimaryType(deck.cards)})`
            : deck.type === 'test' ? ' · QA test deck'
            : deck.type === 'raid' ? ' · Raid boss' : '';
        const energy = deckEnergyTypes(deck).map(t => `${ENERGY_ICONS[t]} ${t}`).join(' · ');
        setText('deck-preview-title', `${deck.name}${tag} · Energy: ${energy}`);

        const grid = document.getElementById('deck-preview-grid');
        grid.innerHTML = '';

        const ordered = deckEntries(deck.cards, deck.fullArt, deck.shiny).sort((a, b) => {
            const setA = setForCardId(a.id), setB = setForCardId(b.id);
            const nameA = setA ? setA.name : '', nameB = setB ? setB.name : '';
            if (nameA !== nameB) return nameA.localeCompare(nameB);
            return cardNumber(a.id) - cardNumber(b.id) || artRank(a.fullArt) - artRank(b.fullArt);
        });

        for (const entry of ordered) {
            const id = entry.id;
            const data = getCardData(id);
            if (!data) continue;

            const tile = document.createElement('div');
            tile.className = 'preview-card' + (entry.fullArt === 'shiny' ? ' shiny' : entry.fullArt ? ' full-art' : '');

            const img = document.createElement('img');
            img.src = cardArt(id, entry.fullArt);
            img.alt = data.name + (entry.fullArt ? ` (${artLabel(entry.fullArt)})` : '');
            CardZoom.bind(img, id, entry.fullArt);
            tile.appendChild(img);

            const count = document.createElement('span');
            count.className = 'preview-count';
            count.textContent = `${artMark(entry.fullArt)}×${entry.count}`;
            tile.appendChild(count);

            grid.appendChild(tile);
        }

        const warnings = deckWarnings(deck.cards).concat(energyTypeWarnings(deck.cards, deckEnergyTypes(deck)));
        const warnEl = document.getElementById('deck-preview-warnings');
        if (warnEl) {
            warnEl.innerHTML = '';
            warnEl.style.display = warnings.length ? 'block' : 'none';
            for (const text of warnings) {
                const line = document.createElement('div');
                line.textContent = text;
                warnEl.appendChild(line);
            }
        }

        const playBtn = document.getElementById('deck-preview-play');
        if (playBtn) {
            playBtn.style.display = playable ? '' : 'none';
            playBtn.onclick = () => {
                this.closeModal('deck-preview-modal');
                this.selectDeck(index);
            };
        }

        this.openModal('deck-preview-modal');
    },

    /**
     * The panel for one of the player's creatures: the card, its state, and
     * its ability with a Use button. Opening it never acts on its own.
     */
    showCreaturePanel(card, location, index) {
        const body = document.getElementById('creature-panel-body');
        if (!body) return;
        body.innerHTML = '';

        const data = card.data;
        const hp = remainingHp(card);
        const el = (tag, cls, text) => {
            const node = document.createElement(tag);
            if (cls) node.className = cls;
            if (text !== undefined) node.textContent = text;
            return node;
        };

        const img = el('img', 'creature-panel-img');
        img.src = cardArt(card.id, card.fullArt);
        img.alt = data.name;
        body.appendChild(img);

        const info = el('div', 'creature-panel-info');
        info.appendChild(el('h2', null, data.name));
        info.appendChild(el('p', 'creature-panel-meta',
            `${data.type} · ${data.stage} · ${location === 'active' ? 'Active' : 'Bench'}`));
        const energyText = card.energy
            ? ENERGY_TYPES.filter(t => card.energyUnits[t]).map(t => `${ENERGY_ICONS[t]} ${card.energyUnits[t]} ${t}`).join(', ')
            : 'no energy';
        info.appendChild(el('p', 'creature-panel-meta',
            `HP ${hp}/${maxHp(card)} · ${energyText} · Retreat ${retreatCost(card)} (any type)`));

        for (const status of Status.list(card)) {
            const c = STATUS_CONDITIONS[status];
            info.appendChild(el('p', 'creature-panel-status', `${c.icon} ${c.name}: ${c.blurb}`));
        }

        if (data.abilityEffect) {
            const box = el('div', 'creature-panel-ability');
            const passive = AbilityRegistry.isPassive(data.abilityEffect);
            const where = passive
                ? { any: 'Always on, from the active spot or the bench', active: 'Always on while in the active spot', bench: 'Always on while on the bench' }
                : { any: 'Usable from the active spot or the bench', active: 'Usable from the active spot only', bench: 'Usable from the bench only' };
            box.appendChild(el('div', 'creature-panel-ability-name',
                `✨ ${data.abilityName}${passive ? ' (always on)' : ''}`));
            const text = typeof cardText === 'function' ? cardText(card.id, 'ability') : '';
            if (text) box.appendChild(el('p', 'creature-panel-ability-text', text));
            box.appendChild(el('p', 'creature-panel-ability-where', where[data.abilityLocation || 'any'] || ''));

            if (passive) {
                // Nothing to activate: the rules apply it automatically.
                const def = AbilityRegistry.get(data.abilityEffect);
                if (def && def.summary && def.summary !== text) {
                    box.appendChild(el('p', 'creature-panel-ability-why', def.summary));
                }
                info.appendChild(box);
            } else {
            const check = gameState.busy
                ? { ok: false, reason: 'Wait for the current action to finish.' }
                : AbilityRegistry.canUse(card, 'player', location);
            if (!check.ok) box.appendChild(el('p', 'creature-panel-ability-why', check.reason));

            const use = el('button', 'btn btn-primary', `Use ${data.abilityName}`);
            use.type = 'button';
            use.disabled = !check.ok;
            use.onclick = () => {
                this.closeModal('creature-modal');
                onUseAbility(card, location, index);
            };
            box.appendChild(use);
            info.appendChild(box);
            }
        } else {
            info.appendChild(el('p', 'creature-panel-meta', 'This creature has no ability.'));
        }

        // Its accessory, with the accessory's own button where it has one.
        if (card.accessory) {
            const box = el('div', 'creature-panel-ability');
            box.appendChild(el('div', 'creature-panel-ability-name', `🧿 ${card.accessory.data.name}`));
            const accText = typeof cardText === 'function' ? cardText(card.accessory.id, 'accessory') : '';
            if (accText) box.appendChild(el('p', 'creature-panel-ability-text', accText));
            const act = AccessoryRegistry.activation(card);
            if (act) {
                const check = gameState.busy
                    ? { ok: false, reason: 'Wait for the current action to finish.' }
                    : AccessoryRegistry.canActivate(card, 'player');
                if (!check.ok) box.appendChild(el('p', 'creature-panel-ability-why', check.reason));
                const btn = el('button', 'btn btn-primary', act.label);
                btn.type = 'button';
                btn.disabled = !check.ok;
                btn.onclick = () => {
                    this.closeModal('creature-modal');
                    onUseAccessory(card);
                };
                box.appendChild(btn);
            }
            info.appendChild(box);
        }

        for (const move of movesOf(data)) {
            const text = typeof cardText === 'function' ? cardText(card.id, `move${move.number}`) : '';
            const line = el('p', 'creature-panel-move',
                `⚔️ ${move.name} · needs ${describeEnergyCost(move.cost)} · ${move.damage || '—'}${text ? ' · ' + text : ''}`);
            info.appendChild(line);
        }

        body.appendChild(info);
        this.openModal('creature-modal');
    },

    /** Why a player deck can't be played right now, or null. */
    _deckProblem(deck) {
        const check = validateDeck(deck.cards);
        if (!check.valid) return check.error;
        if ((deck.type === 'custom' || deck.type === 'auto') && typeof Profile !== 'undefined' && Profile.s) {
            const own = Profile.checkOwnership(deck.cards, deck.fullArt, deck.shiny);
            if (!own.valid) return own.error;
        }
        return null;
    },

    /**
     * Starts a real game with one of the player's decks; the AI takes a random
     * preset. The match is recorded so leaving it counts as a loss.
     */
    /**
     * The AI deck chosen on the Play page: '' (any deck), 'set:<id>' (any deck
     * of that set) or a deck name. Kept on this device.
     */
    opponentChoice() {
        try { return localStorage.getItem('tcg.opponentChoice') || ''; } catch (e) { return ''; }
    },

    setOpponentChoice(name) {
        try {
            if (name) localStorage.setItem('tcg.opponentChoice', name);
            else localStorage.removeItem('tcg.opponentChoice');
        } catch (e) { /* storage unavailable: the choice lasts for this page only */ }
    },

    /**
     * The AI deck for a game from the Play page, from the Opponent menu.
     * `random` is true when the game picked it (any deck, or any of a set).
     */
    pickAiDeck() {
        const presets = DeckLibrary.aiPresets();
        const choice = this.opponentChoice();
        const picked = presets.find(d => d.name === choice);
        if (picked) return { deck: picked, random: false };
        const setId = choice.startsWith('set:') ? choice.slice(4) : null;
        const pool = setId ? presets.filter(d => d.set === setId) : [];
        return { deck: Rng.pick(pool.length ? pool : presets), random: true };
    },

    /**
     * A short loading screen naming the AI deck a random pick landed on, with
     * its type and your record against it. Skipped in automated games.
     */
    async showOpponentReveal(deck) {
        if (!deck || typeof document === 'undefined' || (typeof Automation !== 'undefined' && Automation.active) || Log.speed <= 0) return;
        const o = typeof Profile !== 'undefined' && Profile.s ? (Profile.s.stats.byOpponent || {})[deck.name] : null;
        const set = setById(deck.set);
        const el = document.createElement('div');
        el.className = 'opponent-reveal';
        el.setAttribute('role', 'status');
        el.setAttribute('aria-live', 'polite');
        el.innerHTML = '<div class="opponent-reveal-panel"><div class="spinner"></div>' +
            '<p class="opponent-reveal-title">🎲 Finding your opponent…</p></div>';
        document.body.appendChild(el);
        const wait = ms => new Promise(r => setTimeout(r, ms));
        await wait(900);
        const panel = el.firstChild;
        panel.innerHTML = '';
        const line = (cls, text) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; panel.appendChild(p); };
        line('opponent-reveal-kicker', 'Your opponent');
        line('opponent-reveal-name', deck.name);
        line('opponent-reveal-meta', `${deckPrimaryType(deck.cards)} deck${set ? ` · ${set.name}` : ''}`);
        line('opponent-reveal-meta', o && o.played ? `You've played it ${o.played} time${o.played === 1 ? '' : 's'} · ${Math.round(100 * o.won / o.played)}% won` : 'First time against this deck');
        el.classList.add('opponent-reveal-done');
        // Tap to skip; otherwise it goes on its own.
        await Promise.race([wait(2200), new Promise(r => el.addEventListener('click', r, { once: true }))]);
        el.remove();
    },

    async selectDeck(index) {
        const deck = DeckLibrary.get(index);
        if (!deck) return;

        const problem = this._deckProblem(deck);
        if (problem) {
            Log.warn(`That deck can't be played: ${problem}`);
            return;
        }

        const hasProfile = typeof Profile !== 'undefined' && !!Profile.s;
        if (!(await this._confirmNoWinCredit())) return;

        gameState.player.selectedDeck = index;

        // Later sets' decks join the AI's pool once their set is unlocked. The
        // Play page's Opponent menu picks one, or leaves it to chance.
        const pick = this.pickAiDeck();
        const aiDeck = pick.deck || deck;
        gameState.opponent.selectedDeck = DeckLibrary.indexOf(aiDeck);

        this.closeModal('deck-preview-modal');
        if (pick.random) await this.showOpponentReveal(aiDeck);
        if (hasProfile) Profile.startMatch(deck.name, aiDeck.name);
        this.beginGame();
    },

    /**
     * Builds an auto-generated team from the player's cards (autoteam.js) and
     * shows it: Play, another one, or Cancel. Resolves to the deck now in the
     * library (DeckLibrary.autoDeck), or null.
     * @param {object} [o] { restrictions (a daily mode's rules), title, playLabel }
     */
    async chooseAutoTeam({ restrictions = [], title = '🎲 Auto team', playLabel = 'Play' } = {}) {
        for (let tries = 0; tries < 50; tries++) {
            const deck = AutoTeam.build({ restrictions });
            if (!deck) {
                await Hub.alert(title, restrictions.length
                    ? "Your cards can't make a team that follows these rules yet. Collect more cards, or build a deck yourself."
                    : "Your cards can't make a full 20-card team yet. Collect more cards with Draw a Card, the Store and missions.");
                return null;
            }
            const energy = deck.energyTypes.length === ENERGY_TYPES.length ? 'any' : deck.energyTypes.join(', ');
            const answer = await Hub.dialog({
                title,
                message: `A ${deck.mainType === 'Mixed' ? 'mixed-type' : deck.mainType} team (energy: ${energy}) from your own cards: ` +
                    AutoTeam.describe(deck) + '.',
                buttons: [{ label: 'Cancel', value: false }, { label: '🎲 Another', value: 'again' }, { label: playLabel, value: 'play', kind: 'primary' }]
            });
            if (!answer || !answer.value) return null;
            if (answer.value === 'play') return DeckLibrary.setAutoDeck(deck);
        }
        return null;
    },

    /** Play page: an auto-generated team against the AI deck picked in the Opponent menu. */
    async playAutoTeam() {
        if (typeof Profile === 'undefined' || !Profile.s) return;
        const deck = await this.chooseAutoTeam({ title: '🎲 Auto team vs the AI' });
        if (!deck) return;
        if (!(await this._confirmNoWinCredit())) return;
        const pick = this.pickAiDeck();
        const aiDeck = pick.deck;
        if (!aiDeck) return;
        if (pick.random) await this.showOpponentReveal(aiDeck);
        gameState.player.selectedDeck = DeckLibrary.indexOf(deck);
        gameState.opponent.selectedDeck = DeckLibrary.indexOf(aiDeck);
        Profile.startMatch(deck.name, aiDeck.name, { auto: true });
        this.beginGame();
    },

    /** Warns when a win can't pay a credit. Resolves false if the player backs out. */
    async _confirmNoWinCredit(extra = '') {
        if (typeof Profile === 'undefined' || !Profile.s || typeof Hub === 'undefined') return true;
        const notice = Profile.preMatchNotice();
        const lines = [];
        if (notice.creditsFull) {
            lines.push(`Your credits are full (${MAX_CREDITS}/${MAX_CREDITS}). Even if you win, you won't get a credit. Spend some credits first if you want the reward.`);
        } else if (notice.dailyLimitReached) {
            lines.push(`You've already earned your ${WIN_CREDITS_PER_DAY} win credits today, so a win won't earn a credit until tomorrow.`);
        }
        if (!lines.length) return true;
        if (extra) lines.push(extra);
        const go = await Hub.dialog({
            title: 'No credit for this game',
            message: lines.join(' '),
            buttons: [{ label: 'Cancel', value: false }, { label: 'Play anyway', value: true, kind: 'primary' }]
        });
        return !!(go && go.value);
    },

    /**
     * Starts a raid game: one of the player's decks against a freshly built
     * deck for the boss. Like any real game it is recorded at once, so leaving
     * it counts as a loss (and breaks the raid streak).
     */
    async startRaid(bossId, index) {
        if (typeof Raids === 'undefined' || typeof Profile === 'undefined' || !Profile.s) return;
        const boss = Raids.find(bossId);
        if (!boss) return;
        if (!Raids.isUnlocked(boss)) {
            Log.warn(boss.mythical
                ? `Own every ${(setById(boss.afterSet) || {}).name} card and 2 of each non-promo one to open this Mythical raid.`
                : `Own ${RAID_NORMAL_COPIES} ${boss.card.name} to challenge this boss.`);
            return;
        }
        // 'auto': an auto-generated team from the player's cards.
        const auto = index === 'auto';
        const deck = auto ? await this.chooseAutoTeam({ title: `🎲 Auto team vs ${boss.card.name}`, playLabel: 'Use this team' })
            : DeckLibrary.get(index);
        if (!deck || (deck.type !== 'custom' && deck.type !== 'auto')) return;
        const problem = this._deckProblem(deck);
        if (problem) {
            Log.warn(`That deck can't be played: ${problem}`);
            return;
        }
        if (!(await this._confirmNoWinCredit('Raid progress still counts.'))) return;

        const bossDeck = Raids.generateDeck(boss);
        if (!bossDeck) {
            Log.warn(`The ${boss.card.name} boss deck couldn't be built. Please try again.`);
            return;
        }

        const types = raidQualifyingTasks(deck.cards, boss);
        const st = Raids.status(boss);
        const streak = st.rec.cycle.streakDone ? 'done' : `${st.rec.cycle.streak}/${raidStreakTarget(boss)}`;
        const energy = bossDeck.energyTypes.length === ENERGY_TYPES.length ? 'any' : bossDeck.energyTypes.join(', ');
        const counts = types.length
            ? `"${deck.name}" counts for the ${types.map(raidTaskName).join(' and ')} task${types.length > 1 ? 's' : ''}.`
            : `"${deck.name}" doesn't meet any deck task, so a win only counts for the streak.`;
        const sets = boss.mythical
            ? ` It only uses cards up to ${(setById(boss.afterSet) || {}).name}.` : '';
        const intro = await Hub.dialog({
            title: `${boss.mythical ? '🌟 Mythical Raid' : '🐉 Raid Boss'}: ${boss.card.name}`,
            image: raidBossImage(boss),
            message: `This time the boss leads a ${bossDeck.mainType} deck (energy: ${energy}), with 2 ${boss.mythical ? '' : 'full-art '}${boss.card.name}.${sets} ` +
                `${counts} Raid tasks ${st.done}/${st.total} · streak ${streak}. Losing or leaving resets the streak.`,
            buttons: [{ label: 'Not now', value: false }, { label: 'Fight!', value: true, kind: 'primary' }]
        });
        if (!intro || !intro.value) return;

        // Indexes after the boss deck is in, since replacing it moves the auto team.
        gameState.opponent.selectedDeck = DeckLibrary.setRaidDeck(bossDeck);
        gameState.player.selectedDeck = DeckLibrary.indexOf(deck);
        Profile.startMatch(deck.name, bossDeck.name, { raid: { bossId: boss.id, types }, auto });
        this.returnPage = 'raids';
        this.beginGame();
        Log.write(`🐉 Raid boss battle: ${boss.card.name}!`, { kind: 'turn', icon: '🐉' });
    },

    /**
     * Starts a daily challenge game: one of the player's decks that follows
     * the mode's rules, against the mode's deck for today. Recorded at once,
     * so leaving it counts as a loss (which doesn't undo that mode's wins).
     */
    async startDaily(modeId, index) {
        if (typeof Daily === 'undefined' || typeof Profile === 'undefined' || !Profile.s) return;
        const mode = Daily.mode(modeId);
        const day = Daily.today();
        const st = mode && day.modes[mode.id];
        if (!st || !st.deck) return;
        if (st.done) {
            Log.warn(`You've already completed today's ${mode.name} challenge.`);
            return;
        }
        // 'auto': an auto-generated team that follows the mode's rules.
        const auto = index === 'auto';
        const deck = auto
            ? await this.chooseAutoTeam({ restrictions: st.restrictions, title: `🎲 Auto team: ${mode.name} challenge`, playLabel: 'Use this team' })
            : DeckLibrary.get(index);
        if (!deck || (deck.type !== 'custom' && deck.type !== 'auto')) return;
        const problem = this._deckProblem(deck);
        if (problem) {
            Log.warn(`That deck can't be played: ${problem}`);
            return;
        }
        const broken = Daily.violations(mode.id, deck.cards);
        if (broken.length) {
            Log.warn(`"${deck.name}" breaks today's ${mode.name} rules. ${broken[0]}`);
            return;
        }
        if (!(await this._confirmNoWinCredit('The daily challenge still counts.'))) return;

        gameState.opponent.selectedDeck = DeckLibrary.setRaidDeck(Object.assign({}, st.deck, { fullArt: {} }));
        gameState.player.selectedDeck = DeckLibrary.indexOf(deck);
        Profile.startMatch(deck.name, st.deck.name, { daily: { mode: mode.id, date: day.date }, auto });
        this.returnPage = 'daily';
        this.beginGame();
        const leader = st.deck.leader && getCardData(st.deck.leader);
        Log.write(`📅 ${mode.name} daily challenge${leader ? `: a ${st.deck.mainType} deck led by ${leader.name}` : ''}. ` +
            `Win ${mode.wins === 1 ? 'once' : `${mode.wins} times (${st.streak}/${mode.wins} so far)`}.`,
            { kind: 'turn', icon: '📅' });
    },

    /** "Leave game": a running real match counts as a loss, so confirm first. */
    async requestLeaveGame() {
        const running = gameState.phase !== 'gameOver'
            && typeof Profile !== 'undefined' && Profile.hasActiveMatch();
        if (running) {
            const answer = typeof Hub !== 'undefined'
                ? await Hub.dialog({
                    title: 'Leave this game?',
                    message: 'Leaving a game before it ends counts as a loss in your stats. (If the page reloads by accident, you can pick the game up again.)',
                    buttons: [{ label: 'Keep playing', value: false }, { label: 'Leave (counts as a loss)', value: true, kind: 'danger' }]
                })
                : { value: true };
            if (!answer || !answer.value) return;
            // Online: tell the other player first, so they get the win at once.
            if (typeof PvP !== 'undefined' && PvP.active && gameState.phase !== 'gameOver') PvP.forfeit();
            Profile.forfeitMatch(playerMatchReport(false));
        }
        gameState.phase = 'gameOver';
        Prompt.cancelAll();
        this.returnToDeckSelection();
    },

    beginGame({ pvp = false } = {}) {
        Log.clear();
        // Real games against the AI use the seeded generator, so a game resumed
        // after a reload carries on with the same rolls (battle-save.js).
        if (!pvp && typeof Profile !== 'undefined' && Profile.s && Profile.hasActiveMatch()) {
            Rng.seed(Math.floor(Math.random() * 4294967295) + 1);
        }
        gameState.track = createMatchTrack();
        gameState.firstTurnSide = null;
        gameState.setupReady = { player: false, opponent: false };
        gameState.phase = 'setup';
        buildDecks();
        drawOpeningHands();
        // Online, the other player places their own creatures (sent at Ready).
        if (!pvp) aiSetup();

        document.getElementById('deck-screen').classList.remove('screen-show');
        document.getElementById('game-screen').classList.add('screen-show');

        Log.write(pvp
            ? `Place your active creature, then press Ready. ${subject('opponent')}'s creatures stay face down until you are both ready.`
            : 'Place your active creature, then press Ready. The AI\'s creatures stay face down until then.',
            { kind: 'turn', icon: '🎬' });
        Render.all();
        if (!pvp && typeof BattleSave !== 'undefined') BattleSave.save();
    },

    returnToDeckSelection() {
        if (typeof PvP !== 'undefined') PvP.cleanup();
        resetGameState();
        Log.clear();
        this.closeModal('game-over-modal');
        this.showDeckSelection();
    },

    // -----------------------------------------------------------------------
    // Discard viewer
    // -----------------------------------------------------------------------

    /** Shows a set of cards for a few seconds (Solar Burst reveals the opponent's hand). */
    async revealHand(cards, title, ms = 3000) {
        const modal = document.getElementById('discard-modal');
        const grid = document.getElementById('discard-grid');
        if (!modal || !grid) return;
        setText('discard-title', title);
        grid.innerHTML = '';
        for (const card of cards) {
            const img = document.createElement('img');
            img.className = 'discard-card';
            img.src = cardArt(card.id, card.fullArt);
            img.alt = card.data.name;
            grid.appendChild(img);
        }
        this.openModal('discard-modal');
        await delay(ms);
        this.closeModal('discard-modal');
    },

    showDiscard(side) {
        const pile = gameState[side].discardPile;
        setText('discard-title', side === 'player' ? 'Your discard pile' : "Opponent's discard pile");

        const grid = document.getElementById('discard-grid');
        grid.innerHTML = '';

        if (pile.length === 0) {
            grid.appendChild(emptyNote('Nothing here yet.'));
        } else {
            for (const card of pile) {
                const img = document.createElement('img');
                img.className = 'discard-card';
                img.src = cardArt(card.id, card.fullArt);
                img.alt = card.data.name;
                CardZoom.bind(img, card.id, card.fullArt);
                grid.appendChild(img);
            }
        }
        this.openModal('discard-modal');
    },

    // -----------------------------------------------------------------------
    // Rules
    // -----------------------------------------------------------------------

    showInfo() {
        this.buildInfoContent();
        this.openModal('info-modal');
    },

    /**
     * The rules panel is generated from the registries, so it can never drift
     * out of date the way a hand-written list does.
     */
    buildInfoContent() {
        const host = document.getElementById('info-generated');
        if (!host || host.dataset.built === 'true') return;

        const section = (title, body) => {
            const wrap = document.createElement('section');
            const h = document.createElement('h3');
            h.textContent = title;
            wrap.appendChild(h);
            wrap.appendChild(body);
            host.appendChild(wrap);
        };

        // Status conditions
        const statusList = document.createElement('ul');
        for (const [id, condition] of Object.entries(STATUS_CONDITIONS)) {
            const li = document.createElement('li');
            li.innerHTML = `<strong>${condition.icon} ${condition.name}</strong> — ${condition.blurb}`;
            statusList.appendChild(li);
        }
        const statusNote = document.createElement('p');
        statusNote.textContent =
            'Conditions only ever sit on the active creature and clear the moment it leaves the active spot.';
        const statusWrap = document.createElement('div');
        statusWrap.appendChild(statusList);
        statusWrap.appendChild(statusNote);
        section('Status conditions', statusWrap);

        // Type chart
        const typeList = document.createElement('ul');
        for (const [attacker, defender] of Object.entries(SUPER_EFFECTIVE)) {
            const li = document.createElement('li');
            li.innerHTML = `<strong>${attacker}</strong> is super effective against <strong>${defender}</strong> (+10 damage)`;
            typeList.appendChild(li);
        }
        section('Type effectiveness', typeList);

        // Damage order, straight from the modifier table.
        const orderList = document.createElement('ol');
        orderList.className = 'info-order';
        for (const mod of DAMAGE_MODIFIERS) {
            const li = document.createElement('li');
            li.textContent = mod.label;
            orderList.appendChild(li);
        }
        const orderNote = document.createElement('p');
        orderNote.textContent =
            'Damage is calculated in this order, identically for both players.';
        const orderWrap = document.createElement('div');
        orderWrap.appendChild(orderNote);
        orderWrap.appendChild(orderList);
        section('Damage order', orderWrap);

        // Card sets
        const setList = document.createElement('ul');
        for (const set of cardSets) {
            const cards = CardIndex.inSet(set.id);
            const creatures = cards.filter(c => isCreature(c)).length;
            const items = cards.length - creatures;
            const li = document.createElement('li');
            li.innerHTML = set.special
                ? `<strong>${set.name}</strong> — ${creatures} creatures, won only in Mythical raids (1 copy each, never in the Store)`
                : `<strong>${set.name}</strong> — ${creatures} creatures, ${items} items and accessories`;
            setList.appendChild(li);
        }
        section('Card sets', setList);

        host.dataset.built = 'true';
    },

    // -----------------------------------------------------------------------
    // Game over
    // -----------------------------------------------------------------------

    showGameOver(winner, message, reason, reward) {
        setText('game-over-title', message);
        setText('game-over-reason', reason || '');
        setText('game-over-score',
            `${gameState.player.points} — ${gameState.opponent.points}`);

        const rewardEl = document.getElementById('game-over-reward');
        if (rewardEl) {
            rewardEl.textContent = reward ? reward.message : 'QA game: not counted in stats or credits.';
            rewardEl.dataset.kind = reward ? reward.type : 'qa';
        }

        // Beating a raid for the first time: show the full-art card won.
        const won = reward && reward.raid && reward.raid.fullArt;
        if (won && typeof Hub !== 'undefined') {
            const data = getCardData(won);
            setTimeout(() => Hub.dialog({
                title: `✦ Full art unlocked: ${data ? data.name : ''}`,
                message: 'Raid complete! The full-art card is in your collection. In the deck builder you can choose it instead of a normal copy, ' +
                    'and it shows in your games and the Card Dex.',
                image: fullArtImage(won),
                buttons: [{ label: 'Awesome!', value: true, kind: 'primary' }]
            }), 400);
        }

        const panel = document.getElementById('game-over-modal');
        if (panel) panel.dataset.result = winner;

        const again = document.getElementById('game-over-again');
        if (again) again.onclick = () => this.returnToDeckSelection();

        this.openModal('game-over-modal');
    },

    // -----------------------------------------------------------------------
    // Debug launcher: pick both decks, for testing specific matchups
    // -----------------------------------------------------------------------

    /** The QA launcher is password-protected; the password lasts for the session. */
    async requestDebug() {
        if (!this.debugUnlocked) {
            if (typeof Hub === 'undefined') return;
            const answer = await Hub.dialog({
                title: 'QA mode',
                message: 'Enter the QA password to choose both decks.',
                input: { type: 'password', placeholder: 'Password' },
                buttons: [{ label: 'Cancel', value: false }, { label: 'Unlock', value: true, kind: 'primary' }]
            });
            if (!answer || !answer.value) return;
            if (answer.text !== this.DEBUG_PASSWORD) {
                Log.warn('Wrong password.');
                return;
            }
            this.debugUnlocked = true;
        }
        this.showDebug();
    },

    showDebug() {
        DeckLibrary.load();
        const tag = deck => {
            if (deck.type === 'preset') {
                const set = setById(deck.set);
                return ` (AI preset · ${deckPrimaryType(deck.cards)}${set && set.id !== cardSets[0].id ? ' · ' + set.name : ''})`;
            }
            return deck.type === 'custom' ? ' ★ yours' : deck.type === 'test' ? ' 🧪 test' : '';
        };
        const fill = select => {
            select.innerHTML = '';
            DeckLibrary.all().forEach((deck, index) => {
                const option = document.createElement('option');
                option.value = index;
                option.textContent = deck.name + tag(deck);
                select.appendChild(option);
            });
        };
        const playerSelect = document.getElementById('debug-player-deck');
        const aiSelect = document.getElementById('debug-ai-deck');
        if (!playerSelect || !aiSelect) return;

        fill(playerSelect);
        fill(aiSelect);
        playerSelect.selectedIndex = 0;
        aiSelect.selectedIndex = Math.min(1, DeckLibrary.all().length - 1);

        this.openModal('debug-modal');
    },

    startDebugGame() {
        const playerIndex = parseInt(document.getElementById('debug-player-deck').value, 10);
        const aiIndex = parseInt(document.getElementById('debug-ai-deck').value, 10);

        const check = validateDeck((DeckLibrary.get(playerIndex) || {}).cards || []);
        if (!check.valid) {
            Log.warn(`Your deck is not legal: ${check.error}`);
            return;
        }

        // QA games are deliberately not recorded: no stats, no win credit.
        gameState.player.selectedDeck = playerIndex;
        gameState.opponent.selectedDeck = aiIndex;

        this.closeModal('debug-modal');
        this.beginGame();
    }
};
