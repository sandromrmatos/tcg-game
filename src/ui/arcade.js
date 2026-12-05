// ============================================================================
// TEMPORAL RIFT MINI-GAMES
//
// Creature Sorting, Puzzle and Tetris, the hard modes of the arcade versions,
// as pages of the Mini-games tab. They open with the Temporal Rift set;
// rules and rewards live in Profile (startArcade / finishArcade), this file
// is only the boards.
//
// Sorting and Puzzle rebuild their board from the saved seed, so coming back
// to a game in progress shows the same board with the clock still running.
// ============================================================================

/** A small seeded generator (mulberry32), so a saved seed rebuilds the same board. */
function arcadeRng(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6D2B79F5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function arcadeClock(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const SORTING_SHELVES = 14;     // hard mode: 13 creatures, 3 of each, one shelf spare
const SORTING_CREATURES = 13;
const SORTING_IMAGES = 18;
const PUZZLE_SIZE = 7;          // hard mode: 7 × 7 pieces

Object.assign(Hub, {
    arcade: { timer: null, sorting: null, puzzle: null, tetris: null, candy: null, snake: null, dots: null, result: null },

    /** Rules and rewards for the game pages and the Mini-games list. */
    arcadeInfo: {
        sorting: { icon: '🗄️', name: 'Creature Sorting', page: 'sorting',
            about: 'Sort 13 creatures onto 14 shelves, three of a kind each. The faster you finish, the bigger the reward.',
            rules: 'Tap a creature, then an empty slot to move it. Finish in under 0:40 for 5 credits and a gem, 1:00 for 3 credits and maybe a gem, 1:15 for 2 credits, or slower for 1.' },
        puzzle: { icon: '🧩', name: 'Puzzle', page: 'puzzle',
            about: 'Rebuild a full-art card from 49 pieces. The faster you finish, the bigger the reward.',
            rules: 'Tap a piece, then the spot where it belongs. Finish in 3:00 for 5 credits and a gem, 5:00 for 3 credits and maybe a gem, 8:00 for 2 credits, or slower for 1.' },
        tetris: { icon: '🧱', name: 'Tetris', page: 'tetris',
            about: 'Hard mode: clear lines as the blocks speed up. 28 lines or more guarantees a gem.',
            rules: 'Each cleared line is 1 point. 28+ points: 5 credits and a gem. 20+: 3 credits and maybe a gem. 13+: 2 credits. 12 or less: 1 credit.' },
        // Crystal Canopy
        candy: { icon: '🍬', name: 'Candy Crush', page: 'candy', exactSunday: true,
            about: 'Level 3: swap candies to match 3 or more in 3 minutes on a 9×9 board, around blocked corners and cracked rocks.',
            rules: 'Tap a candy, then a neighbour to swap them. 5,500+ points: 5 credits and a 50% chance of a gem (a sure gem on Sundays). 5,000-5,499: 3 credits. 4,500-4,999: 2 credits. Less: 1 credit.' },
        snake: { icon: '🐍', name: 'Snake', page: 'snake', exactSunday: true,
            about: 'The small board: eat to grow, and don\'t bite yourself. The edges wrap around.',
            rules: 'Swipe or use the arrows. Length 22+: 5 credits and a 50% chance of a gem (a sure gem on Sundays). 18-21: 3 credits. 12-17: 2 credits. Less: 1 credit.' },
        // Triumphant Echoes
        dots: { icon: '🔵', name: 'Two Dots', page: 'dots', exactSunday: true,
            about: 'Hard mode: join same-colour neighbours on a 6×6 board of 5 colours, in 2 minutes.',
            rules: 'Drag across neighbouring dots of one colour (up, down, left, right), then let go. 2 dots: 1 point, 3: 2, 4: 4, 5: 7, 6: 10, 7: 13, 8: 16, then +3 a dot. 210+: 5 credits and a 50% chance of a gem (a sure gem on Sundays). 160-209: 3 credits. 130-159: 2 credits. Less: 1 credit.' }
    },

    arcadeListEntries() {
        return ARCADE_GAMES.map(key => {
            const info = this.arcadeInfo[key];
            return { id: info.page, key, icon: info.icon, name: info.name, about: info.about, status: Profile.arcadeStatus(key) };
        });
    },

    stopArcadeTimer() {
        if (this.arcade.timer) clearInterval(this.arcade.timer);
        this.arcade.timer = null;
    },

    /** The top of each game page: back link, title, and why it can't be played. */
    arcadeHeader(host, key, st) {
        const info = this.arcadeInfo[key];
        host.appendChild(this.backToMinigames());
        host.appendChild(this.pageTitle(`${info.icon} ${info.name}`, info.rules +
            (info.exactSunday ? '' : ' Sundays: at least 1 gem, and 2 for the best result.')));
        if (st.locked) {
            host.appendChild(this.notice(st.lockText, 'locked'));
            return false;
        }
        const scored = ARCADE_SCORE_GAMES.includes(key);
        const unit = key === 'snake' ? 'Length' : 'Score';   // Two Dots: points
        const r = this.arcade.result;
        if (r && r.key === key) {
            host.appendChild(h('div', { class: 'result-banner win' },
                h('p', { text: scored ? `🏁 Game over: ${unit.toLowerCase()} ${r.value.toLocaleString()}` : `🎉 Done in ${arcadeClock(r.value * 1000)}!` }),
                h('p', { text: r.creditsWon || r.gemsWon ? `💰 You won ${fmtWon(r.creditsWon, r.gemsWon)}!` : 'No prize this time.' })));
        }
        if (st.best !== null && st.best !== undefined && st.best !== 0) {
            host.appendChild(h('p', { class: 'page-sub', text: scored ? `Best ${unit.toLowerCase()}: ${st.best.toLocaleString()}` : `Best time: ${arcadeClock(st.best * 1000)}` }));
        }
        if (!st.active && !st.canPlay) {
            host.appendChild(this.notice(
                st.busyElsewhere ? '⏳ You have another mini-game in progress. Finish it first.'
                    : st.alreadyToday ? '🕐 You already played today. Come back tomorrow!'
                    : `⚠️ You have ${st.credits}/${MAX_CREDITS} credits. You need ${minigameMaxCredits()} or fewer to play, since you could win up to ${5 + christmasBonus()} more (max is ${MAX_CREDITS}).`,
                'warn'));
            return false;
        }
        return true;
    },

    arcadeStartButton(key, onStart) {
        return h('button', {
            class: 'btn btn-primary btn-lg big-btn', type: 'button', text: 'Start game',
            on: { click: () => {
                const res = Profile.startArcade(key);
                if (res.error) { this.toast(res.error, 'warn'); return; }
                this.arcade.result = null;
                onStart();
            } }
        });
    },

    finishArcadeGame(key, result) {
        this.stopArcadeTimer();
        const res = Profile.finishArcade(key, result);
        this.setNavLocked(false);
        if (res.error) { this.toast(res.error, 'warn'); return; }
        this.arcade.result = Object.assign({ key }, res);
        this.arcade[key] = null;
        this.renderPage();
    },

    // -----------------------------------------------------------------------
    // Creature Sorting
    // -----------------------------------------------------------------------

    /** The shuffled shelves for a seed: solved shelves scrambled by legal moves, so always solvable. */
    sortingBoard(seed) {
        const rand = arcadeRng(seed);
        const pool = Array.from({ length: SORTING_IMAGES }, (_, i) => i + 1);
        const chosen = [];
        for (let i = 0; i < SORTING_CREATURES; i++) chosen.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
        const shelves = chosen.map(n => [n, n, n]);
        shelves.push([null, null, null]);
        for (let i = 0; i < Math.max(50, SORTING_SHELVES * 10); i++) {
            const full = [], empty = [];
            shelves.forEach((shelf, s) => shelf.forEach((v, k) => (v === null ? empty : full).push([s, k])));
            const [fs, fk] = full[Math.floor(rand() * full.length)];
            const [es, ek] = empty[Math.floor(rand() * empty.length)];
            shelves[es][ek] = shelves[fs][fk];
            shelves[fs][fk] = null;
        }
        return shelves;
    },

    sortingSolved(shelves) {
        let empty = 0;
        for (const shelf of shelves) {
            const items = shelf.filter(v => v !== null);
            if (items.length === 0) empty++;
            else if (items.length !== 3 || items[0] !== items[1] || items[1] !== items[2]) return false;
        }
        return empty === 1;
    },

    renderSorting() {
        const host = this.pageHost('sorting');
        const st = Profile.arcadeStatus('sorting');
        this.stopArcadeTimer();
        this.setNavLocked(st.active);
        if (!this.arcadeHeader(host, 'sorting', st)) return;

        if (!st.active) {
            host.appendChild(this.arcadeStartButton('sorting', () => this.renderSorting()));
            return;
        }
        const g = st.game;
        if (!this.arcade.sorting || this.arcade.sorting.seed !== g.seed) {
            this.arcade.sorting = { seed: g.seed, shelves: this.sortingBoard(g.seed), selected: null };
        }
        const game = this.arcade.sorting;
        const clock = h('div', { class: 'arcade-clock', text: arcadeClock(Date.now() - g.startedAt) });
        host.appendChild(clock);
        this.arcade.timer = setInterval(() => { clock.textContent = arcadeClock(Date.now() - g.startedAt); }, 250);

        const wrap = h('div', { class: 'sorting-shelves' });
        game.shelves.forEach((shelf, s) => {
            const row = h('div', { class: 'sorting-shelf' });
            shelf.forEach((item, k) => {
                const selected = game.selected && game.selected[0] === s && game.selected[1] === k;
                const slot = h('button', {
                    class: `sorting-slot${item === null ? ' empty' : ''}${selected ? ' selected' : ''}`, type: 'button',
                    'aria-label': item === null ? 'Empty slot' : `Creature ${item}`,
                    on: { click: () => this.sortingTap(s, k) }
                });
                if (item !== null) slot.appendChild(h('img', { src: `assets/sorting/${String(item).padStart(2, '0')}.png`, alt: '' }));
                row.appendChild(slot);
            });
            wrap.appendChild(row);
        });
        host.appendChild(wrap);
    },

    sortingTap(s, k) {
        const game = this.arcade.sorting;
        if (!game) return;
        const item = game.shelves[s][k];
        if (!game.selected) {
            if (item !== null) game.selected = [s, k];
        } else if (game.selected[0] === s && game.selected[1] === k) {
            game.selected = null;
        } else if (item === null) {
            const [fs, fk] = game.selected;
            game.shelves[s][k] = game.shelves[fs][fk];
            game.shelves[fs][fk] = null;
            game.selected = null;
            if (this.sortingSolved(game.shelves)) {
                this.finishArcadeGame('sorting', {});
                return;
            }
        } else {
            game.selected = [s, k];
        }
        this.renderSorting();
    },

    // -----------------------------------------------------------------------
    // Puzzle
    // -----------------------------------------------------------------------

    renderPuzzle() {
        // Measured while the page still has its content.
        const pageEl = document.getElementById('page-puzzle');
        if (pageEl && pageEl.clientWidth) this._puzzleWidth = pageEl.clientWidth - 8;
        const host = this.pageHost('puzzle');
        const st = Profile.arcadeStatus('puzzle');
        this.stopArcadeTimer();
        this.setNavLocked(st.active);
        if (!this.arcadeHeader(host, 'puzzle', st)) return;

        if (!st.active) {
            host.appendChild(this.arcadeStartButton('puzzle', () => this.renderPuzzle()));
            return;
        }
        const g = st.game;
        if (!this.arcade.puzzle || this.arcade.puzzle.seed !== g.seed) {
            const rand = arcadeRng(g.seed);
            const images = RAID_BOSSES.map(b => fullArtImage(b.cardId));
            const order = Array.from({ length: PUZZLE_SIZE * PUZZLE_SIZE }, (_, i) => i);
            for (let i = order.length - 1; i > 0; i--) {
                const j = Math.floor(rand() * (i + 1));
                [order[i], order[j]] = [order[j], order[i]];
            }
            this.arcade.puzzle = { seed: g.seed, image: images[Math.floor(rand() * images.length)], order, placed: new Set(), selected: null };
        }
        const game = this.arcade.puzzle;
        const clock = h('div', { class: 'arcade-clock', text: arcadeClock(Date.now() - g.startedAt) });
        host.appendChild(clock);
        this.arcade.timer = setInterval(() => { clock.textContent = arcadeClock(Date.now() - g.startedAt); }, 250);

        // The board and the pieces sit side by side, each half the page
        // width, so a phone shows both at once. Tiles keep the card's 2:3 shape.
        // The width is measured before anything is redrawn (pageHost empties
        // the page, and measuring an empty page made it jump to the top).
        if (!game.tw) {
            const avail = Math.min(720, this._puzzleWidth || 340);
            game.tw = Math.max(18, Math.floor((avail - 14) / 2 / PUZZLE_SIZE));
            game.th = Math.floor(game.tw * 1.5);
        }
        const tw = game.tw, th = game.th;
        const url = `url("${encodeURI(game.image)}")`;
        const paint = (el, index) => Object.assign(el.style, {
            backgroundImage: url,
            backgroundSize: `${tw * PUZZLE_SIZE}px ${th * PUZZLE_SIZE}px`,
            backgroundPosition: `-${(index % PUZZLE_SIZE) * tw}px -${Math.floor(index / PUZZLE_SIZE) * th}px`
        });
        const size = { width: `${tw}px`, height: `${th}px` };
        const gridStyle = { gridTemplateColumns: `repeat(${PUZZLE_SIZE}, ${tw}px)` };

        game.cells = [];
        game.pieces = new Map();
        const board = h('div', { class: 'puzzle-grid puzzle-board', style: gridStyle });
        for (let i = 0; i < PUZZLE_SIZE * PUZZLE_SIZE; i++) {
            const cell = h('button', {
                class: 'puzzle-cell', type: 'button', 'aria-label': `Spot ${i + 1}`, style: size,
                on: { click: () => this.puzzleTapCell(i) }
            });
            if (game.placed.has(i)) { cell.classList.add('placed'); paint(cell, i); }
            game.cells[i] = cell;
            board.appendChild(cell);
        }
        const tray = h('div', { class: 'puzzle-grid puzzle-tray', style: gridStyle });
        for (const index of game.order) {
            const piece = h('button', {
                class: 'puzzle-piece', type: 'button', 'aria-label': 'Puzzle piece', style: size,
                on: { click: () => this.puzzleTapPiece(index) }
            });
            paint(piece, index);
            if (game.placed.has(index)) { piece.classList.add('used'); piece.disabled = true; }
            if (game.selected === index) piece.classList.add('selected');
            game.pieces.set(index, piece);
            tray.appendChild(piece);
        }
        game.paint = paint;
        game.counter = h('p', { class: 'page-sub puzzle-count' });
        this.puzzleCount();

        const preview = h('div', { class: 'puzzle-preview', style: { backgroundImage: url }, title: 'The finished picture' });
        host.appendChild(h('div', { class: 'puzzle-top' }, preview, game.counter));
        host.appendChild(h('div', { class: 'puzzle-layout' },
            h('div', { class: 'puzzle-col' }, h('p', { class: 'page-sub', text: 'Board' }), board),
            h('div', { class: 'puzzle-col' }, h('p', { class: 'page-sub', text: 'Pieces' }), tray)));
    },

    puzzleCount() {
        const game = this.arcade.puzzle;
        if (game && game.counter) {
            game.counter.textContent = `${game.placed.size} of ${PUZZLE_SIZE * PUZZLE_SIZE} placed. Tap a piece, then its spot on the board.`;
        }
    },

    /** Taps change only the tiles involved, so the page never redraws or scrolls. */
    puzzleSelect(index) {
        const game = this.arcade.puzzle;
        if (game.selected !== null && game.pieces.has(game.selected)) game.pieces.get(game.selected).classList.remove('selected');
        game.selected = index;
        if (index !== null && game.pieces.has(index)) game.pieces.get(index).classList.add('selected');
    },

    puzzleTapPiece(index) {
        const game = this.arcade.puzzle;
        if (!game || game.placed.has(index)) return;
        this.puzzleSelect(game.selected === index ? null : index);
    },

    puzzleTapCell(cell) {
        const game = this.arcade.puzzle;
        if (!game || game.selected === null || game.placed.has(cell)) return;
        // Only the right piece fits; a wrong spot just drops the selection.
        if (game.selected === cell) {
            game.placed.add(cell);
            const el = game.cells[cell];
            el.classList.add('placed');
            game.paint(el, cell);
            const piece = game.pieces.get(cell);
            piece.classList.add('used');
            piece.disabled = true;
        } else {
            game.cells[cell].classList.add('wrong');
            setTimeout(() => game.cells[cell] && game.cells[cell].classList.remove('wrong'), 350);
        }
        this.puzzleSelect(null);
        this.puzzleCount();
        if (game.placed.size === PUZZLE_SIZE * PUZZLE_SIZE) this.finishArcadeGame('puzzle', {});
    },
    // -----------------------------------------------------------------------
    // Tetris (hard: starts at 500 ms a step, 20 ms faster per line, down to 100)
    // -----------------------------------------------------------------------

    renderTetris() {
        const host = this.pageHost('tetris');
        const st = Profile.arcadeStatus('tetris');
        this.stopArcadeTimer();
        // A game saved as running but not running here was left: it ends on
        // the score it had reached.
        if (st.active && !this.arcade.tetris) {
            this.finishArcadeGame('tetris', { score: st.game.score });
            return;
        }
        this.setNavLocked(st.active);
        if (!this.arcadeHeader(host, 'tetris', st) && !st.active) return;

        if (!st.active) {
            host.appendChild(this.arcadeStartButton('tetris', () => {
                this.arcade.tetris = this.newTetris();
                this.renderTetris();
            }));
            return;
        }
        const t = this.arcade.tetris;
        const score = h('div', { class: 'arcade-clock', text: `Score: ${t.score}` });
        const canvas = h('canvas', { class: 'tetris-canvas', width: 200, height: 400 });
        const next = h('canvas', { class: 'tetris-next', width: 80, height: 80 });
        const btn = (label, fn, cls = '') => h('button', {
            class: `btn tetris-btn ${cls}`, type: 'button', text: label,
            on: { pointerdown: e => { e.preventDefault(); fn(); } }
        });
        host.appendChild(h('div', { class: 'tetris-layout' },
            h('div', {}, score, canvas),
            h('div', { class: 'tetris-side' }, h('p', { class: 'page-sub', text: 'Next' }), next)));
        host.appendChild(h('div', { class: 'tetris-controls' },
            h('div', {}, btn('↻', () => t.rotate())),
            h('div', {}, btn('←', () => t.move(-1)), btn('↓', () => t.drop()), btn('→', () => t.move(1))),
            h('div', {}, btn('DROP', () => t.hardDrop(), 'wide'))));
        t.attach(canvas, next, score);
    },

    newTetris() {
        const COLS = 10, ROWS = 20, BLOCK = 20;
        const colors = [null, '#FF0D72', '#0DC2FF', '#0DFF72', '#F538FF', '#FF8E0D', '#FFE138', '#3877FF'];
        const shapes = {
            T: [[0, 0, 0], [1, 1, 1], [0, 1, 0]], I: [[0, 2, 0, 0], [0, 2, 0, 0], [0, 2, 0, 0], [0, 2, 0, 0]],
            S: [[0, 3, 3], [3, 3, 0], [0, 0, 0]], Z: [[4, 4, 0], [0, 4, 4], [0, 0, 0]],
            L: [[0, 5, 0], [0, 5, 0], [0, 5, 5]], O: [[6, 6], [6, 6]], J: [[0, 7, 0], [0, 7, 0], [7, 7, 0]]
        };
        const types = 'TISZLOJ';
        const randomType = () => types[Math.floor(Math.random() * types.length)];
        const piece = type => shapes[type].map(row => row.slice());
        const t = {
            board: Array.from({ length: ROWS }, () => new Array(COLS).fill(0)),
            score: 0, over: false, interval: 500, counter: 0, last: 0,
            nextType: randomType(), player: { x: 0, y: 0, m: null },
            canvas: null, ctx: null, nctx: null, scoreEl: null, raf: null
        };
        const collide = () => t.player.m.some((row, y) => row.some((v, x) =>
            v && (t.board[y + t.player.y] === undefined || t.board[y + t.player.y][x + t.player.x] !== 0)));
        const merge = () => t.player.m.forEach((row, y) => row.forEach((v, x) => { if (v) t.board[y + t.player.y][x + t.player.x] = v; }));
        const draw = () => {
            if (!t.ctx) return;
            t.ctx.fillStyle = '#16131f';
            t.ctx.fillRect(0, 0, COLS * BLOCK, ROWS * BLOCK);
            const paint = (m, ox, oy) => m.forEach((row, y) => row.forEach((v, x) => {
                if (!v) return;
                t.ctx.fillStyle = colors[v];
                t.ctx.fillRect((x + ox) * BLOCK, (y + oy) * BLOCK, BLOCK - 1, BLOCK - 1);
            }));
            paint(t.board, 0, 0);
            if (!t.over) paint(t.player.m, t.player.x, t.player.y);
        };
        const drawNext = () => {
            if (!t.nctx) return;
            t.nctx.fillStyle = '#16131f';
            t.nctx.fillRect(0, 0, 80, 80);
            piece(t.nextType).forEach((row, y) => row.forEach((v, x) => {
                if (!v) return;
                t.nctx.fillStyle = colors[v];
                t.nctx.fillRect(x * 20, y * 20, 19, 19);
            }));
        };
        const reset = () => {
            t.player.m = piece(t.nextType);
            t.nextType = randomType();
            drawNext();
            t.player.y = 0;
            t.player.x = (COLS / 2 | 0) - (t.player.m[0].length / 2 | 0);
            if (collide()) {
                t.over = true;
                draw();
                setTimeout(() => Hub.finishArcadeGame('tetris', { score: t.score }), 900);
            }
        };
        const sweep = () => {
            for (let y = ROWS - 1; y >= 0; y--) {
                if (t.board[y].every(v => v !== 0)) {
                    t.board.splice(y, 1);
                    t.board.unshift(new Array(COLS).fill(0));
                    t.score++;
                    t.interval = Math.max(100, t.interval - 20);
                    y++;
                }
            }
            if (t.scoreEl) t.scoreEl.textContent = `Score: ${t.score}`;
            Profile.arcadeProgress('tetris', t.score);
        };
        const land = () => { merge(); sweep(); reset(); t.counter = 0; };
        t.drop = () => {
            if (t.over) return;
            t.player.y++;
            if (collide()) { t.player.y--; land(); }
            t.counter = 0;
            draw();
        };
        t.hardDrop = () => {
            if (t.over) return;
            while (!collide()) t.player.y++;
            t.player.y--;
            land();
            draw();
        };
        t.move = dir => {
            if (t.over) return;
            t.player.x += dir;
            if (collide()) t.player.x -= dir;
            draw();
        };
        t.rotate = () => {
            if (t.over) return;
            const m = t.player.m;
            const turn = matrix => {
                for (let y = 0; y < matrix.length; y++) for (let x = 0; x < y; x++) [matrix[x][y], matrix[y][x]] = [matrix[y][x], matrix[x][y]];
                matrix.forEach(row => row.reverse());
            };
            const unturn = matrix => { turn(matrix); turn(matrix); turn(matrix); };
            const pos = t.player.x;
            let offset = 1;
            turn(m);
            while (collide()) {
                t.player.x += offset;
                offset = -(offset + (offset > 0 ? 1 : -1));
                if (offset > m[0].length) { unturn(m); t.player.x = pos; return; }
            }
            draw();
        };
        const loop = time => {
            if (t.over || !t.canvas || !document.body.contains(t.canvas)) { t.raf = null; return; }
            const delta = time - (t.last || time);
            t.last = time;
            t.counter += Math.min(delta, 1000);
            if (t.counter > t.interval) t.drop();
            draw();
            t.raf = requestAnimationFrame(loop);
        };
        t.attach = (canvas, next, scoreEl) => {
            t.canvas = canvas; t.ctx = canvas.getContext('2d');
            t.nctx = next.getContext('2d'); t.scoreEl = scoreEl;
            if (!t.player.m) reset();
            drawNext();
            draw();
            if (!t.raf) { t.last = 0; t.raf = requestAnimationFrame(loop); }
        };
        if (!Hub._tetrisKeys) {
            Hub._tetrisKeys = true;
            document.addEventListener('keydown', e => {
                const g = Hub.arcade.tetris;
                if (!g || g.over || Hub.page !== 'tetris') return;
                const keys = { ArrowLeft: () => g.move(-1), ArrowRight: () => g.move(1), ArrowDown: () => g.drop(), ArrowUp: () => g.rotate(), ' ': () => g.hardDrop() };
                if (keys[e.key]) { e.preventDefault(); keys[e.key](); }
            });
        }
        return t;
    }
});

// ============================================================================
// CRYSTAL CANOPY MINI-GAMES: Candy Crush (level 3) and Snake (small)
//
// Both from the arcade (sandromrmatos/arcade-game). Like Tetris, the score is
// saved as it goes, and a game left half-way ends on the score it had reached.
// ============================================================================

// 9 × 9 with only the 2 × 2 corners blocked, and fewer rocks: the old 8 × 8
// board with a blocked centre had about 3 possible moves at a time and often
// none (it reshuffled); this one has about 9 and practically never runs dry.
const CANDY_SIZE = 9;
const CANDY_SECONDS = 180;
const CANDY_BROKEN_CHANCE = 0.10;
const CANDY_BLOCKED = (() => {
    const s = new Set(), S = CANDY_SIZE;
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) {
        s.add(y * S + x); s.add(y * S + S - 1 - x); s.add((S - 1 - y) * S + x); s.add((S - 1 - y) * S + S - 1 - x);
    }
    return s;
})();
const CANDY_FACES = ['🍓', '🍊', '🍋', '🍏', '🫐', '🍇'];
const BROKEN = -1, BLOCKED = -2;

const SNAKE_TILES = 15;

const DOTS_SIZE = 6;            // hard mode: 6 × 6, 5 colours, 2 minutes
const DOTS_COLORS = 5;
const DOTS_SECONDS = 120;
const DOTS_LINE_COLOURS = ['#F8C630', '#3DDC97', '#EE5A6F', '#357ABD', '#9B59B6'];

Object.assign(Hub, {
    // -----------------------------------------------------------------------
    // Candy Crush
    // -----------------------------------------------------------------------

    renderCandy() {
        const host = this.pageHost('candy');
        const st = Profile.arcadeStatus('candy');
        this.stopArcadeTimer();
        if (st.active && !this.arcade.candy) {
            this.finishArcadeGame('candy', { score: st.game.score });
            return;
        }
        this.setNavLocked(st.active);
        if (!this.arcadeHeader(host, 'candy', st) && !st.active) return;
        if (!st.active) {
            host.appendChild(this.arcadeStartButton('candy', () => {
                this.arcade.candy = this.newCandy();
                this.renderCandy();
            }));
            return;
        }
        const c = this.arcade.candy;
        const clock = h('div', { class: 'arcade-clock' });
        const score = h('div', { class: 'arcade-clock', text: `Score: ${c.score.toLocaleString()}` });
        const grid = h('div', { class: 'candy-board' });
        c.tiles = [];
        for (let i = 0; i < CANDY_SIZE * CANDY_SIZE; i++) {
            const tile = h('button', { class: 'candy-tile', type: 'button', on: { click: () => this.candyTap(i) } });
            c.tiles.push(tile);
            grid.appendChild(tile);
        }
        c.scoreEl = score;
        host.appendChild(h('div', { class: 'arcade-head-row' }, clock, score));
        host.appendChild(grid);
        this.candyDraw();
        const tick = () => {
            const left = CANDY_SECONDS * 1000 - (Date.now() - Profile.s.arcadeGame.startedAt);
            clock.textContent = `⏱ ${arcadeClock(left)}`;
            if (left <= 0 && !c.over) {
                c.over = true;
                this.stopArcadeTimer();
                setTimeout(() => this.finishArcadeGame('candy', { score: c.score }), c.busy ? 600 : 0);
            }
        };
        tick();
        this.arcade.timer = setInterval(tick, 250);
    },

    newCandy() {
        const N = CANDY_SIZE * CANDY_SIZE;
        const c = { board: new Array(N), score: 0, selected: null, busy: false, over: false, tiles: [], scoreEl: null };
        const fresh = () => (Math.random() < CANDY_BROKEN_CHANCE ? BROKEN : Math.floor(Math.random() * CANDY_FACES.length));
        for (let i = 0; i < N; i++) c.board[i] = CANDY_BLOCKED.has(i) ? BLOCKED : fresh();
        // No matches on the starting board, and at least one move.
        for (let tries = 0; tries < 200; tries++) {
            const m = this.candyMatches(c.board);
            if (!m.size && this.candyHasMove(c.board)) break;
            for (const i of m) c.board[i] = Math.floor(Math.random() * CANDY_FACES.length);
            if (!m.size) this.candyShuffle(c.board);
        }
        c.fresh = fresh;
        return c;
    },

    /** Indices in a row or column of 3+ of the same candy. */
    candyMatches(board) {
        const out = new Set();
        const S = CANDY_SIZE;
        const same = (a, b) => board[a] >= 0 && board[a] === board[b];
        for (let y = 0; y < S; y++) {
            for (let x = 0; x < S;) {
                let e = x + 1;
                while (e < S && same(y * S + x, y * S + e)) e++;
                if (e - x >= 3) for (let k = x; k < e; k++) out.add(y * S + k);
                x = e;
            }
        }
        for (let x = 0; x < S; x++) {
            for (let y = 0; y < S;) {
                let e = y + 1;
                while (e < S && same(y * S + x, e * S + x)) e++;
                if (e - y >= 3) for (let k = y; k < e; k++) out.add(k * S + x);
                y = e;
            }
        }
        return out;
    },

    /** The groups of a match, for the score: 10 per candy, +10 for 4, +25 for 5+. */
    candyGroupScore(board) {
        const S = CANDY_SIZE;
        let pts = 0;
        const runs = (get) => {
            for (let a = 0; a < S; a++) {
                for (let b = 0; b < S;) {
                    let e = b + 1;
                    while (e < S && get(a, b) >= 0 && get(a, e) === get(a, b)) e++;
                    const len = e - b;
                    if (len >= 3) pts += len * 10 + (len === 4 ? 10 : len >= 5 ? 25 : 0);
                    b = e;
                }
            }
        };
        runs((y, x) => board[y * S + x]);
        runs((x, y) => board[y * S + x]);
        return pts;
    },

    candyNeighbours(i) {
        const S = CANDY_SIZE, x = i % S, y = Math.floor(i / S), out = [];
        if (x > 0) out.push(i - 1);
        if (x < S - 1) out.push(i + 1);
        if (y > 0) out.push(i - S);
        if (y < S - 1) out.push(i + S);
        return out;
    },

    candyHasMove(board) {
        for (let i = 0; i < board.length; i++) {
            if (board[i] < 0) continue;
            for (const n of this.candyNeighbours(i)) {
                if (board[n] < 0) continue;
                [board[i], board[n]] = [board[n], board[i]];
                const ok = this.candyMatches(board).size > 0;
                [board[i], board[n]] = [board[n], board[i]];
                if (ok) return true;
            }
        }
        return false;
    },

    /**
     * Shuffles the candies (not rocks or blocked cells) until a move exists and
     * nothing matches. If shuffling the same candies can't do it, new candies
     * are dealt, so the board is never left without a move.
     */
    candyShuffle(board) {
        const spots = [];
        board.forEach((v, i) => { if (v >= 0) spots.push(i); });
        for (let tries = 0; tries < 200; tries++) {
            const vals = tries < 40 ? spots.map(i => board[i]) : spots.map(() => Math.floor(Math.random() * CANDY_FACES.length));
            for (let k = vals.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [vals[k], vals[j]] = [vals[j], vals[k]]; }
            spots.forEach((i, k) => { board[i] = vals[k]; });
            if (this.candyHasMove(board) && !this.candyMatches(board).size) return;
        }
    },

    candyDraw() {
        const c = this.arcade.candy;
        if (!c) return;
        c.tiles.forEach((tile, i) => {
            const v = c.board[i];
            tile.className = 'candy-tile' + (v === BLOCKED ? ' blocked' : v === BROKEN ? ' broken' : '') + (c.selected === i ? ' selected' : '');
            tile.textContent = v === BLOCKED ? '' : v === BROKEN ? '🪨' : v === null ? '' : CANDY_FACES[v];
            tile.disabled = v === BLOCKED;
        });
        if (c.scoreEl) c.scoreEl.textContent = `Score: ${c.score.toLocaleString()}`;
    },

    candyTap(i) {
        const c = this.arcade.candy;
        if (!c || c.busy || c.over || c.board[i] < 0) return;
        if (c.selected === null || c.selected === i || !this.candyNeighbours(c.selected).includes(i)) {
            c.selected = c.selected === i ? null : i;
            this.candyDraw();
            return;
        }
        const a = c.selected;
        c.selected = null;
        [c.board[a], c.board[i]] = [c.board[i], c.board[a]];
        if (!this.candyMatches(c.board).size) {
            [c.board[a], c.board[i]] = [c.board[i], c.board[a]];
            this.candyDraw();
            return;
        }
        this.candyResolve();
    },

    /** Clears matches (and rocks next to them), drops, refills, and chains. */
    candyResolve() {
        const c = this.arcade.candy;
        const matched = this.candyMatches(c.board);
        if (!matched.size) {
            c.busy = false;
            if (!this.candyHasMove(c.board)) this.candyShuffle(c.board);
            this.candyDraw();
            return;
        }
        c.busy = true;
        c.score += this.candyGroupScore(c.board);
        const clear = new Set(matched);
        for (const i of matched) for (const n of this.candyNeighbours(i)) {
            if (c.board[n] === BROKEN && !clear.has(n)) { clear.add(n); c.score += 20; }
        }
        Profile.arcadeProgress('candy', c.score);
        for (const i of clear) if (c.tiles[i]) c.tiles[i].classList.add('pop');
        this.candyDraw();
        for (const i of clear) if (c.tiles[i]) c.tiles[i].classList.add('pop');
        setTimeout(() => {
            if (this.arcade.candy !== c) return;
            for (const i of clear) c.board[i] = null;
            // Each column falls past the blocked cells, which stay where they are.
            const S = CANDY_SIZE;
            for (let x = 0; x < S; x++) {
                const cells = [];
                for (let y = 0; y < S; y++) if (c.board[y * S + x] !== BLOCKED) cells.push(y * S + x);
                const vals = cells.map(i => c.board[i]).filter(v => v !== null);
                for (let k = cells.length - 1; k >= 0; k--) c.board[cells[k]] = vals.length ? vals.pop() : c.fresh();
            }
            this.candyDraw();
            setTimeout(() => { if (this.arcade.candy === c) this.candyResolve(); }, 120);
        }, 320);
    },

    // -----------------------------------------------------------------------
    // Two Dots (hard: 6 × 6, 5 colours, 2 minutes; from the arcade)
    // -----------------------------------------------------------------------

    renderDots() {
        const host = this.pageHost('dots');
        const st = Profile.arcadeStatus('dots');
        this.stopArcadeTimer();
        if (st.active && !this.arcade.dots) {
            this.finishArcadeGame('dots', { score: st.game.score });
            return;
        }
        this.setNavLocked(st.active);
        if (!this.arcadeHeader(host, 'dots', st) && !st.active) return;
        if (!st.active) {
            host.appendChild(this.arcadeStartButton('dots', () => {
                this.arcade.dots = this.newDots();
                this.renderDots();
            }));
            return;
        }
        const d = this.arcade.dots;
        const clock = h('div', { class: 'arcade-clock' });
        const score = h('div', { class: 'arcade-clock', text: `Score: ${d.score}` });
        const board = h('div', { class: 'dots-board' });
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        line.setAttribute('class', 'dots-line');
        const wrap = h('div', { class: 'dots-wrap' }, board, line);
        d.cells = [];
        for (let i = 0; i < DOTS_SIZE * DOTS_SIZE; i++) {
            const cell = h('button', { class: 'dot-cell', type: 'button', 'data-i': String(i), 'aria-label': 'Dot' });
            d.cells.push(cell);
            board.appendChild(cell);
        }
        d.scoreEl = score;
        d.line = line;
        d.wrap = wrap;
        host.appendChild(h('div', { class: 'arcade-head-row' }, clock, score));
        host.appendChild(wrap);
        host.appendChild(h('p', { class: 'page-sub', text: 'Drag across neighbouring dots of the same colour, then let go.' }));
        // One pointer drag: down on a dot starts the chain, moving over dots extends it.
        const at = e => {
            const el = document.elementFromPoint(e.clientX, e.clientY);
            const cell = el && el.closest && el.closest('.dot-cell');
            return cell && d.cells.includes(cell) ? Number(cell.dataset.i) : null;
        };
        board.addEventListener('pointerdown', e => {
            const i = at(e);
            if (i === null) return;
            e.preventDefault();
            this.dotsStart(i);
        });
        board.addEventListener('pointermove', e => {
            if (!d.drawing) return;
            e.preventDefault();
            const i = at(e);
            if (i !== null) this.dotsExtend(i);
        });
        const end = () => this.dotsEnd();
        board.addEventListener('pointerup', end);
        board.addEventListener('pointercancel', end);
        if (!Hub._dotsUp) {
            Hub._dotsUp = true;
            document.addEventListener('pointerup', () => { if (Hub.arcade.dots) Hub.dotsEnd(); });
        }
        this.dotsDraw();
        const tick = () => {
            const left = DOTS_SECONDS * 1000 - (Date.now() - Profile.s.arcadeGame.startedAt);
            clock.textContent = `⏱ ${arcadeClock(left)}`;
            if (left <= 0 && !d.over) {
                d.over = true;
                d.drawing = false;
                this.stopArcadeTimer();
                setTimeout(() => this.finishArcadeGame('dots', { score: d.score }), d.busy ? 400 : 0);
            }
        };
        tick();
        this.arcade.timer = setInterval(tick, 250);
    },

    newDots() {
        const d = { grid: [], score: 0, chain: [], drawing: false, busy: false, over: false, cells: [], scoreEl: null, line: null };
        for (let i = 0; i < DOTS_SIZE * DOTS_SIZE; i++) d.grid.push(Math.floor(Math.random() * DOTS_COLORS));
        Profile.arcadeProgress('dots', 0);
        return d;
    },

    /** Points for a chain: 2 → 1, 3 → 2, 4 → 4, 5 → 7, 6 → 10, 7 → 13, 8 → 16, then +3 a dot. */
    dotsPoints(n) {
        const table = { 2: 1, 3: 2, 4: 4, 5: 7, 6: 10, 7: 13, 8: 16 };
        return n < 2 ? 0 : n <= 8 ? table[n] : table[8] + (n - 8) * 3;
    },

    dotsAdjacent(a, b) {
        const S = DOTS_SIZE, ax = a % S, ay = Math.floor(a / S), bx = b % S, by = Math.floor(b / S);
        return Math.abs(ax - bx) + Math.abs(ay - by) === 1;
    },

    dotsStart(i) {
        const d = this.arcade.dots;
        if (!d || d.over || d.busy) return;
        d.drawing = true;
        d.chain = [i];
        this.dotsDraw();
    },

    dotsExtend(i) {
        const d = this.arcade.dots;
        if (!d || !d.drawing || d.over) return;
        const chain = d.chain;
        const last = chain[chain.length - 1];
        if (i === last) return;
        // Back over the previous dot undoes the last step.
        if (chain.length >= 2 && i === chain[chain.length - 2]) { chain.pop(); this.dotsDraw(); return; }
        if (chain.includes(i) || !this.dotsAdjacent(last, i) || d.grid[i] !== d.grid[chain[0]]) return;
        chain.push(i);
        this.dotsDraw();
    },

    dotsEnd() {
        const d = this.arcade.dots;
        if (!d || !d.drawing) return;
        d.drawing = false;
        const chain = d.chain;
        d.chain = [];
        if (chain.length < 2 || d.over) { this.dotsDraw(); return; }
        d.score += this.dotsPoints(chain.length);
        Profile.arcadeProgress('dots', d.score);
        d.busy = true;
        for (const i of chain) if (d.cells[i]) d.cells[i].classList.add('pop');
        this.dotsDraw(chain);
        setTimeout(() => {
            if (this.arcade.dots !== d) return;
            this.dotsDrop(d.grid, chain);
            d.busy = false;
            this.dotsDraw();
        }, 250);
    },

    /** Removes the chain; each column falls and new dots fill the top. */
    dotsDrop(grid, chain, rand = Math.random) {
        const S = DOTS_SIZE, gone = new Set(chain);
        for (let x = 0; x < S; x++) {
            const keep = [];
            for (let y = S - 1; y >= 0; y--) if (!gone.has(y * S + x)) keep.push(grid[y * S + x]);
            for (let y = S - 1, k = 0; y >= 0; y--, k++) grid[y * S + x] = k < keep.length ? keep[k] : Math.floor(rand() * DOTS_COLORS);
        }
    },

    dotsDraw(popping = null) {
        const d = this.arcade.dots;
        if (!d) return;
        d.cells.forEach((cell, i) => {
            const pop = popping && popping.includes(i);
            cell.className = `dot-cell dot-c${d.grid[i]}` + (d.chain.includes(i) ? ' selected' : '') + (pop ? ' pop' : '');
        });
        if (d.scoreEl) d.scoreEl.textContent = `Score: ${d.score}`;
        // The line through the chain, in the chain's colour.
        if (!d.line || !d.wrap) return;
        while (d.line.firstChild) d.line.removeChild(d.line.firstChild);
        if (d.chain.length < 2) return;
        const box = d.wrap.getBoundingClientRect();
        const pts = d.chain.map(i => {
            const r = d.cells[i].getBoundingClientRect();
            return `${r.left - box.left + r.width / 2},${r.top - box.top + r.height / 2}`;
        }).join(' ');
        const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
        poly.setAttribute('points', pts);
        poly.setAttribute('fill', 'none');
        poly.setAttribute('stroke', DOTS_LINE_COLOURS[d.grid[d.chain[0]]]);
        poly.setAttribute('stroke-width', '8');
        poly.setAttribute('stroke-linecap', 'round');
        poly.setAttribute('stroke-linejoin', 'round');
        d.line.appendChild(poly);
    },

    // -----------------------------------------------------------------------
    // Snake (small: 15 × 15, the edges wrap around)
    // -----------------------------------------------------------------------

    renderSnake() {
        const host = this.pageHost('snake');
        const st = Profile.arcadeStatus('snake');
        this.stopArcadeTimer();
        if (st.active && !this.arcade.snake) {
            this.finishArcadeGame('snake', { score: st.game.score || 1 });
            return;
        }
        this.setNavLocked(st.active);
        if (!this.arcadeHeader(host, 'snake', st) && !st.active) return;
        if (!st.active) {
            host.appendChild(this.arcadeStartButton('snake', () => {
                this.arcade.snake = this.newSnake();
                this.renderSnake();
            }));
            return;
        }
        const s = this.arcade.snake;
        const length = h('div', { class: 'arcade-clock', text: `Length: ${s.body.length}` });
        const canvas = h('canvas', { class: 'snake-canvas', width: 300, height: 300 });
        const btn = (label, dx, dy) => h('button', {
            class: 'btn tetris-btn', type: 'button', text: label, 'aria-label': `Move ${label}`,
            on: { pointerdown: e => { e.preventDefault(); s.turn(dx, dy); } }
        });
        host.appendChild(length);
        host.appendChild(canvas);
        host.appendChild(h('p', { class: 'page-sub', text: s.started ? '' : 'Swipe or press an arrow to start.' }));
        host.appendChild(h('div', { class: 'tetris-controls' },
            h('div', {}, btn('▲', 0, -1)),
            h('div', {}, btn('◀', -1, 0), btn('▼', 0, 1), btn('▶', 1, 0))));
        // Swipes on the board steer too, without scrolling the page.
        let start = null;
        canvas.addEventListener('touchstart', e => { const t = e.touches[0]; start = { x: t.clientX, y: t.clientY }; e.preventDefault(); }, { passive: false });
        canvas.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
        canvas.addEventListener('touchend', e => {
            if (!start) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - start.x, dy = t.clientY - start.y;
            start = null;
            if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
            if (Math.abs(dx) > Math.abs(dy)) s.turn(Math.sign(dx), 0); else s.turn(0, Math.sign(dy));
        });
        s.attach(canvas, length);
    },

    newSnake() {
        const N = SNAKE_TILES, G = 20;
        const mid = Math.floor(N / 2);
        const s = { body: [{ x: mid, y: mid }], dir: { x: 0, y: 0 }, next: { x: 0, y: 0 }, food: null,
            speed: 150, over: false, started: false, ctx: null, lenEl: null, timer: null };
        const spawn = () => {
            const free = [];
            for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) if (!s.body.some(p => p.x === x && p.y === y)) free.push({ x, y });
            s.food = free[Math.floor(Math.random() * free.length)];
        };
        const draw = () => {
            if (!s.ctx) return;
            const ctx = s.ctx;
            ctx.fillStyle = '#16131f';
            ctx.fillRect(0, 0, N * G, N * G);
            ctx.fillStyle = '#ff4d6d';
            ctx.fillRect(s.food.x * G + 2, s.food.y * G + 2, G - 4, G - 4);
            s.body.forEach((p, i) => {
                ctx.fillStyle = i === 0 ? '#7CFC9A' : '#4CAF50';
                ctx.fillRect(p.x * G + 1, p.y * G + 1, G - 2, G - 2);
            });
        };
        const step = () => {
            if (s.over || Hub.arcade.snake !== s) return;
            s.dir = s.next;
            if (s.dir.x || s.dir.y) {
                const head = { x: (s.body[0].x + s.dir.x + N) % N, y: (s.body[0].y + s.dir.y + N) % N };
                if (s.body.some(p => p.x === head.x && p.y === head.y)) {
                    s.over = true;
                    draw();
                    setTimeout(() => Hub.finishArcadeGame('snake', { score: s.body.length }), 800);
                    return;
                }
                s.body.unshift(head);
                if (head.x === s.food.x && head.y === s.food.y) {
                    spawn();
                    s.speed = Math.max(40, s.speed - 5);
                    Profile.arcadeProgress('snake', s.body.length);
                } else {
                    s.body.pop();
                }
                if (s.lenEl) s.lenEl.textContent = `Length: ${s.body.length}`;
            }
            draw();
            s.timer = setTimeout(step, s.speed);
        };
        s.turn = (dx, dy) => {
            if (s.over) return;
            // No turning straight back into itself.
            if (s.body.length > 1 && dx === -s.dir.x && dy === -s.dir.y) return;
            s.next = { x: dx, y: dy };
            s.started = true;
        };
        s.attach = (canvas, lenEl) => {
            s.ctx = canvas.getContext('2d');
            s.lenEl = lenEl;
            draw();
            clearTimeout(s.timer);
            s.timer = setTimeout(step, s.speed);
        };
        spawn();
        Profile.arcadeProgress('snake', 1);
        if (!Hub._snakeKeys) {
            Hub._snakeKeys = true;
            document.addEventListener('keydown', e => {
                const g = Hub.arcade.snake;
                if (!g || g.over || Hub.page !== 'snake') return;
                const keys = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
                if (keys[e.key]) { e.preventDefault(); g.turn(...keys[e.key]); }
            });
        }
        return s;
    }
});
