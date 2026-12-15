Registry.add({
  id: "memory",
  title: "Memory Match",
  icon: "🧠",
  iconFox: "memory_header",
  sticker: "UI/brain.png",
  description: "Find the matching woodland pairs!",
  // How this game's high score works: fewer moves is better.
  score: { kind: "low", label: "Best", unit: "moves" },
  mount(root) {
    const SYMBOLS = ["🦊", "🍄", "🌰", "🌳", "🍃", "🐿️", "🦉", "🐝", "🐌", "🦔"];
    // Each symbol maps to an icon slot (assign art in helpers/icons.js).
    const SYMBOL_SLOT = {
      "🦊": "memory_fox", "🍄": "memory_mushroom", "🌰": "memory_acorn",
      "🌳": "memory_tree", "🍃": "memory_leaf", "🐿️": "memory_squirrel",
      "🦉": "memory_owl", "🐝": "memory_bee", "🐌": "memory_snail", "🦔": "memory_hedgehog",
    };
    // Easier to start (fewer pairs), more pairs as the fox earns stars.
    const PAIRS_BY_TIER = [6, 8, 10];
    let pairCount, deck, matched, first, lock, moves;

    const fox = foxImg("memory_header");
    root.appendChild(fox);
    const status = div("status");
    root.appendChild(status);

    const grid = div("grid mem");
    root.appendChild(grid);
    let tiles = [];

    const newBtn = btn("New game", reset);
    newBtn.style.maxWidth = "220px";
    root.appendChild(newBtn);

    function shuffle(a) {
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }

    function buildGrid(count) {
      grid.innerHTML = "";
      // 4 columns, so the board's true shape is 4 : (rows). Setting it here
      // keeps the tiles square at every tier (6/8/10 pairs) instead of the
      // grid being squashed into a fixed square.
      grid.style.aspectRatio = "4 / " + Math.ceil(count / 4);
      if (window.FoxwoodLegacy && window.FoxwoodLegacy.active) {
        grid.style.height = Math.round(grid.clientWidth * Math.ceil(count / 4) / 4) + "px";
      } else {
        grid.style.height = "";
      }
      tiles = [];
      for (let i = 0; i < count; i++) {
        const t = document.createElement("button");
        t.className = "tile";
        t.addEventListener("click", () => flip(i));
        grid.appendChild(t);
        tiles.push(t);
      }
    }

    function reset() {
      const fvId = (typeof Foxverse !== "undefined") ? Foxverse.getActiveId() : null;
      const tier = fvId ? Foxverse.difficultyFor(fvId, "memory") : 0;
      pairCount = PAIRS_BY_TIER[tier];
      const symbols = SYMBOLS.slice(0, pairCount);
      deck = shuffle(symbols.concat(symbols));
      buildGrid(deck.length);
      matched = Array(deck.length).fill(false);
      first = null;
      lock = false;
      moves = 0;
      fox.src = foxSrc("memory_header");
      const labels = (typeof Foxverse !== "undefined" && Foxverse.DIFFICULTY_LABELS) || ["Easy", "Medium", "Hard"];
      status.textContent = "Moves: 0 (" + labels[tier] + ")";
    }

    function starsFor(moveCount) {
      // Perfect game = pairCount moves. Stars scale to the board size.
      const r = moveCount / pairCount;
      if (r <= 1.3) return 5;
      if (r <= 1.7) return 4;
      if (r <= 2.2) return 3;
      if (r <= 2.9) return 2;
      return 1;
    }

    function flip(i) {
      if (lock || matched[i] || i === first) return;
      renderPiece(tiles[i], SYMBOL_SLOT[deck[i]], deck[i]);
      tiles[i].classList.add("flipped");
      if (first === null) { first = i; return; }

      moves++;
      status.textContent = "Moves: " + moves;
      if (deck[i] === deck[first]) {
        matched[i] = matched[first] = true;
        [i, first].forEach((j) => {
          tiles[j].classList.remove("flipped");
          tiles[j].classList.add("matched");
          tiles[j].disabled = true;
        });
        first = null;
        if (matched.every(Boolean)) {
          fox.src = foxSrc("memory_win");
          var stars = starsFor(moves);
          var fvId = (typeof Foxverse !== "undefined") ? Foxverse.getActiveId() : null;
          var summary = null;
          if (fvId) {
            summary = Foxverse.finishGame(fvId, "memory", {
              points: 20,
              score: moves, scoreKind: "low", saveScore: Scores.enabled(),
              stars: stars,
              achievement: "🧠 Solved Memory Match",
            });
          }
          var extra = "";
          if (summary && summary.scoreBest) extra += " New best!";
          if (summary && summary.leveledUp) extra += " ⬆️ Level up!";
          if (summary && summary.gotChest) extra += " 🎁 Found a chest!";
          status.textContent = `You won in ${moves} moves!  ${starString(stars)}${extra}`;
        }
      } else {
        lock = true;
        const a = first, b = i;
        first = null;
        setTimeout(() => {
          [a, b].forEach((j) => {
            if (!matched[j]) { tiles[j].textContent = ""; tiles[j].classList.remove("flipped"); }
          });
          lock = false;
        }, 750);
      }
    }

    reset();
  },
});
