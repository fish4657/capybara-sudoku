/* =========================================================
   猫咪数独 · 无广告 H5 版
   核心玩法：每行/每列/每个颜色区域各一只猫，猫不能对角相邻。
   唯一解 + 演绎推理，3 条命。
   // 跨电脑协作测试：豆包电脑 已接通
   ========================================================= */
(function () {
  "use strict";

  /* ---------------- 配置 ---------------- */
  const COLORS = [
    "#d9a846", "#d978a8", "#8fd6ef", "#7a63c0", "#5fa8d8",
    "#8f6232", "#474779", "#8f4a62", "#6fa86f"
  ];
  const SKINS = Array.from({ length: 17 }, (_, i) => `assets/textures/cat_costume_${String(i).padStart(2, "0")}.png`);
  const HEART_FULL = "assets/img/heart_full.png";
  const HEART_EMPTY = "assets/img/heart_empty.png";
  const MAX_HEARTS = 3;
  const MAX_HINTS = 3;
  const MAX_LEVEL = 30;
  function totalLevels() { return orderedLevels.length || MAX_LEVEL; }
  const STORE_KEY = "cat_sudoku_progress_v1";

  /* ---------------- 工具 ---------------- */
  function randInt(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function shuffle(a) {
    const r = a.slice();
    for (let i = r.length - 1; i > 0; i--) {
      const j = randInt(0, i);
      [r[i], r[j]] = [r[j], r[i]];
    }
    return r;
  }

  /* ---------------- 谜题生成 ---------------- */

  // 生成一个合法解：排列 π，每行一只、每列一只，且相邻行不能对角相邻(|Δ列|>=2)
  function generateSolution(n) {
    const used = new Array(n).fill(false);
    const sol = new Array(n).fill(-1);
    function bt(r) {
      if (r === n) return true;
      const order = shuffle(Array.from({ length: n }, (_, i) => i));
      for (const c of order) {
        if (used[c]) continue;
        if (r > 0 && Math.abs(sol[r - 1] - c) < 2) continue; // 对角相邻
        used[c] = true; sol[r] = c;
        if (bt(r + 1)) return true;
        used[c] = false; sol[r] = -1;
      }
      return false;
    }
    return bt(0) ? sol : null;
  }

  // 从每只猫的位置做「多源生长」，切分出 n 个连通区域，每个区域恰好一只猫
  function generateRegions(n, sol) {
    const region = Array.from({ length: n }, () => new Array(n).fill(-1));
    const frontier = [];
    const push = (r, c, rid) => {
      if (r < 0 || r >= n || c < 0 || c >= n) return;
      if (region[r][c] !== -1) return;
      frontier.push([r, c, rid]);
    };
    for (let i = 0; i < n; i++) {
      const r = i, c = sol[i];
      region[r][c] = i;
      push(r - 1, c, i); push(r + 1, c, i); push(r, c - 1, i); push(r, c + 1, i);
    }
    while (frontier.length) {
      const idx = randInt(0, frontier.length - 1);
      const [r, c, rid] = frontier.splice(idx, 1)[0];
      if (region[r][c] !== -1) continue;
      region[r][c] = rid;
      push(r - 1, c, rid); push(r + 1, c, rid); push(r, c - 1, rid); push(r, c + 1, rid);
    }
    return region;
  }

  // 统计解的个数（回溯 + 剪枝），limit 到 2 即可判断是否唯一
  function countSolutions(n, region, limit) {
    let count = 0;
    const used = new Array(n).fill(false);
    const regionUsed = new Array(n).fill(false);
    const sol = new Array(n).fill(-1);
    function bt(r) {
      if (count >= limit) return;
      if (r === n) { count++; return; }
      for (let c = 0; c < n; c++) {
        if (used[c]) continue;
        if (r > 0 && Math.abs(sol[r - 1] - c) < 2) continue;
        const rid = region[r][c];
        if (regionUsed[rid]) continue;
        used[c] = true; regionUsed[rid] = true; sol[r] = c;
        bt(r + 1);
        used[c] = false; regionUsed[rid] = false; sol[r] = -1;
      }
    }
    bt(0);
    return count;
  }

  // 生成一个唯一解的谜题；重试 maxTries 次
  function generatePuzzle(n, maxTries) {
    maxTries = maxTries || 2000;
    for (let t = 0; t < maxTries; t++) {
      const sol = generateSolution(n);
      if (!sol) return null;
      const region = generateRegions(n, sol);
      if (countSolutions(n, region, 2) === 1) {
        return { n: n, sol: sol, region: region, unique: true };
      }
    }
    // 兜底：实在达不到唯一就返回最后一份（仍可玩）
    const sol = generateSolution(n);
    if (!sol) return null;
    return { n: n, sol: sol, region: generateRegions(n, sol), unique: false };
  }

  function sizeForLevel(lvl) {
    if (lvl <= 2) return 4;
    if (lvl <= 6) return 5;
    if (lvl <= 12) return 6;
    return 7;
  }

  /* ---------------- 状态 ---------------- */
  const store = {
    load() {
      try {
        const raw = localStorage.getItem(STORE_KEY);
        return raw ? JSON.parse(raw) : { currentLevel: 1, unlocked: 1, skin: 0 };
      } catch (e) { return { currentLevel: 1, unlocked: 1, skin: 0 }; }
    },
    save(s) {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) {}
    }
  };

  let progress = store.load();
  let puzzle = null;        // { n, sol, region, unique }
  let cells = null;         // n x n：0 空 / 1 猫 / 2 排除✕
  let locked = null;        // n x n：是否已锁定为正确猫
  let hearts = MAX_HEARTS;
  let hintsLeft = MAX_HINTS;
  let level = progress.currentLevel;
  let revealed = false;     // 失败后是否已显示答案
  let selectedSkin = progress.skin || 0;
  let appearing = null;     // 刚放对、正在播放 appear 动画的格子 {r,c}
  let orderedLevels = [];   // 原版关卡（按难度排序）

  /* ---------------- DOM ---------------- */
  const $ = (id) => document.getElementById(id);
  const boardEl = $("board");
  const heartsEl = $("hearts");
  const levelEl = $("level-label");
  const overlayEl = $("overlay");
  const modalBody = $("modal-body");
  const rulesEl = $("rules");

  /* ---------------- 渲染 ---------------- */
  function renderHearts() {
    let html = "";
    for (let i = 0; i < MAX_HEARTS; i++) {
      const src = i < hearts ? HEART_FULL : HEART_EMPTY;
      html += `<img class="${i < hearts ? "" : "lost"}" src="${src}" alt="">`;
    }
    heartsEl.innerHTML = html;
  }

  function renderBoard() {
    const n = puzzle.n;
    boardEl.style.gridTemplateColumns = `repeat(${n}, 1fr)`;
    boardEl.innerHTML = "";
    const BORDER = "2.5px solid #ffffff";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        const rid = puzzle.region[r][c];
        cell.style.background = COLORS[rid % COLORS.length];
        cell.dataset.r = r;
        cell.dataset.c = c;
        // 区域边界：与相邻格不同区域（或棋盘边缘）时画白边，形成连通色块
        cell.style.borderTop = (r === 0 || puzzle.region[r - 1][c] !== rid) ? BORDER : "none";
        cell.style.borderBottom = (r === n - 1 || puzzle.region[r + 1][c] !== rid) ? BORDER : "none";
        cell.style.borderLeft = (c === 0 || puzzle.region[r][c - 1] !== rid) ? BORDER : "none";
        cell.style.borderRight = (c === n - 1 || puzzle.region[r][c + 1] !== rid) ? BORDER : "none";
        const st = cells[r][c];
        if (st === 1) {
          if (selectedSkin === 0) {
            // 默认皮肤：逐帧动画（原版猫）
            const cat = document.createElement("div");
            cat.className = "cat";
            if (locked[r][c]) {
              if (appearing && appearing.r === r && appearing.c === c) {
                cat.classList.add("appear");
              } else {
                cat.classList.add("idle");
              }
              cell.classList.add("locked");
            } else {
              cat.classList.add("cry"); // 放错的猫（即将移除）
            }
            cell.appendChild(cat);
          } else {
            // 其他皮肤：静态猫图
            const img = document.createElement("img");
            img.className = "cat-img";
            img.src = SKINS[selectedSkin];
            img.draggable = false;
            cell.appendChild(img);
            if (locked[r][c]) cell.classList.add("locked");
          }
        } else if (st === 2) {
          const m = document.createElement("span");
          m.className = "mark";
          m.textContent = "✕";
          cell.appendChild(m);
        }
        boardEl.appendChild(cell);
      }
    }
  }

  function render() {
    renderHearts();
    renderBoard();
    levelEl.textContent = `第 ${level} 关`;
  }

  /* ---------------- 逻辑 ---------------- */
  // 加载原版关卡（按尺寸、难度排序成一条进度线）
  async function loadLevels() {
    try {
      const res = await fetch("assets/levels.json");
      const data = await res.json();
      const sizes = ["4x4", "5x5", "6x6", "7x7", "8x8", "9x9", "10x10", "12x12"];
      for (const size of sizes) {
        const arr = data[size] || [];
        const byTier = {};
        for (const lv of arr) { (byTier[lv.tier] = byTier[lv.tier] || []).push(lv); }
        for (const tier of [1, 2, 3, 4, 5]) {
          if (byTier[tier]) orderedLevels.push(...byTier[tier]);
        }
      }
    } catch (e) {
      console.error("加载原版关卡失败，回退到程序生成", e);
      orderedLevels = [];
    }
    newLevel(progress.currentLevel);
  }

  function newLevel(lvl) {
    level = lvl;
    progress.currentLevel = lvl;
    if (lvl > progress.unlocked) progress.unlocked = lvl;
    store.save(progress);

    if (orderedLevels.length && lvl <= orderedLevels.length) {
      // 用原版关卡
      const lv = orderedLevels[lvl - 1];
      const n = lv.size;
      puzzle = {
        n: n,
        sol: lv.solution,                       // sol[r] = 该行猫所在列
        region: Array.from({ length: n }, (_, r) => {
          const row = new Array(n);
          for (let c = 0; c < n; c++) row[c] = lv.regionMap[r * n + c];
          return row;
        }),
        unique: true,
      };
    } else {
      // 回退：程序生成
      const n = sizeForLevel(lvl);
      puzzle = generatePuzzle(n);
      if (!puzzle) {
        puzzle = { n: 4, sol: [1, 3, 0, 2], region: Array.from({ length: 4 }, (_, i) => Array.from({ length: 4 }, (__, j) => i)), unique: true };
      }
    }

    cells = Array.from({ length: puzzle.n }, () => new Array(puzzle.n).fill(0));
    locked = Array.from({ length: puzzle.n }, () => new Array(puzzle.n).fill(false));
    hearts = MAX_HEARTS;
    hintsLeft = MAX_HINTS;
    revealed = false;
    appearing = null;
    overlayEl.classList.add("hidden");
    render();
  }

  function placeCat(r, c) {
    if (locked[r][c]) return;                 // 已锁定
    if (revealed) return;                     // 已结束
    const correct = puzzle.sol[r] === c;
    if (correct) {
      cells[r][c] = 1;
      locked[r][c] = true;
      appearing = { r, c };                    // 播放 appear 动画
      autoMark(r, c);
      render();
      setTimeout(() => { if (appearing) { appearing = null; render(); } }, 1370);
      if (isWin()) onWin();
    } else {
      // 放错：播放 cry 动画后扣命移除
      cells[r][c] = 1;
      render();
      const cell = boardEl.children[r * puzzle.n + c];
      cell.classList.add("wrong");
      hearts--;
      renderHearts();
      setTimeout(() => {
        cells[r][c] = 0;
        render();
        if (hearts <= 0) onLose();
      }, 1000);
    }
  }

  // 锁定一只猫后，把它所在行/列/区域里其余空格自动标 ✕
  function autoMark(r, c) {
    const n = puzzle.n, rid = puzzle.region[r][c];
    for (let i = 0; i < n; i++) {
      if (cells[r][i] === 0) cells[r][i] = 2;
      if (cells[i][c] === 0) cells[i][c] = 2;
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++)
        if (puzzle.region[i][j] === rid && cells[i][j] === 0) cells[i][j] = 2;
  }

  function isWin() {
    const n = puzzle.n;
    for (let r = 0; r < n; r++) if (!locked[r][puzzle.sol[r]]) return false;
    return true;
  }

  function onWin() {
    // 过关立即解锁下一关并保存（防止赢了就关掉导致进度丢失）
    progress.currentLevel = level;
    if (level < totalLevels()) progress.unlocked = Math.max(progress.unlocked, level + 1);
    store.save(progress);
    showModal(`
      <div class="settle-cat win"></div>
      <h2>过关啦！</h2>
      <p>你成功给每只小猫找到了领地</p>
      <button class="primary" id="m-next">${level >= totalLevels() ? "已是最后一关" : "下一关"}</button>
      <div class="row"><button class="ghost" id="m-replay">重玩本关</button><button class="ghost" id="m-levels">关卡选择</button></div>
    `);
    const next = $("m-next");
    if (level < totalLevels()) next.onclick = () => { newLevel(level + 1); };
    else next.onclick = () => showLevels();
    $("m-replay").onclick = () => newLevel(level);
    $("m-levels").onclick = showLevels;
  }

  function onLose() {
    revealed = true;
    // 显示答案
    const n = puzzle.n;
    for (let r = 0; r < n; r++) {
      cells[r][puzzle.sol[r]] = 1;
      locked[r][puzzle.sol[r]] = true;
    }
    render();
    showModal(`
      <div class="settle-cat lose"></div>
      <h2>没命啦</h2>
      <p>正确答案已标出，看看差在哪</p>
      <button class="primary" id="m-retry">再来一次</button>
      <div class="row"><button class="ghost" id="m-levels">关卡选择</button></div>
    `);
    $("m-retry").onclick = () => newLevel(level);
    $("m-levels").onclick = showLevels;
  }

  function doHint() {
    if (revealed) return;
    if (hintsLeft <= 0) { flashHintBtn(); return; }
    const n = puzzle.n;
    const cands = [];
    for (let r = 0; r < n; r++) if (!locked[r][0]) {
      // 找该行正确位置且未锁定
      const c = puzzle.sol[r];
      if (!locked[r][c]) cands.push([r, c]);
    }
    if (!cands.length) return;
    const [r, c] = cands[randInt(0, cands.length - 1)];
    hintsLeft--;
    cells[r][c] = 1;
    locked[r][c] = true;
    autoMark(r, c);
    render();
    const cell = boardEl.children[r * n + c];
    cell.classList.add("hint");
    if (isWin()) onWin();
  }

  function flashHintBtn() {
    const b = $("btn-hint");
    b.textContent = "💡 用完了";
    setTimeout(() => { b.textContent = "💡 提示"; }, 900);
  }

  /* ---------------- 弹层 ---------------- */
  function showModal(html) {
    modalBody.innerHTML = html;
    overlayEl.classList.remove("hidden");
  }

  function selectSkin(i) {
    selectedSkin = i;
    progress.skin = i;
    store.save(progress);
    render();
  }

  function showLevels(page) {
    const PER_PAGE = 60;
    const total = totalLevels();
    const pageCount = Math.ceil(total / PER_PAGE);
    if (page === undefined) page = Math.floor((progress.currentLevel - 1) / PER_PAGE);
    page = Math.max(0, Math.min(page, pageCount - 1));
    const start = page * PER_PAGE + 1;
    const end = Math.min(start + PER_PAGE - 1, total);

    let html = `<div class="big">🐾</div><h2>选择关卡</h2>`;
    // 皮肤选择条
    html += `<div class="skin-label">猫猫皮肤</div><div class="skin-grid">`;
    for (let i = 0; i < SKINS.length; i++) {
      const sel = i === selectedSkin ? " sel" : "";
      html += `<button class="skin${sel}" data-skin="${i}"><img src="${SKINS[i]}" draggable="false"></button>`;
    }
    html += `</div>`;
    // 分页
    html += `<div class="level-page"><button class="pg-btn" data-pg="${page - 1}" ${page === 0 ? "disabled" : ""}>‹</button><span>${start}-${end} / ${total}</span><button class="pg-btn" data-pg="${page + 1}" ${page >= pageCount - 1 ? "disabled" : ""}>›</button></div>`;
    html += `<div class="level-grid">`;
    for (let i = start; i <= end; i++) {
      const done = i < progress.unlocked;
      const cur = i === progress.currentLevel;
      const cls = done ? "done" : cur ? "cur" : "";
      html += `<button class="${cls}" data-l="${i}">${i <= progress.unlocked ? i : "🔒"}</button>`;
    }
    html += `</div><button class="ghost" id="m-close">返回</button>`;
    showModal(html);
    $("m-close").onclick = () => overlayEl.classList.add("hidden");
    // 分页点击
    modalBody.querySelectorAll(".pg-btn").forEach((b) => {
      if (b.disabled) return;
      b.onclick = () => showLevels(parseInt(b.dataset.pg, 10));
    });
    // 皮肤点击
    modalBody.querySelectorAll(".skin-grid .skin").forEach((b) => {
      b.onclick = () => {
        selectSkin(parseInt(b.dataset.skin, 10));
        modalBody.querySelectorAll(".skin-grid .skin").forEach((x) => x.classList.toggle("sel", x === b));
      };
    });
    // 关卡点击
    modalBody.querySelectorAll(".level-grid button").forEach((b) => {
      b.onclick = () => {
        const l = parseInt(b.dataset.l, 10);
        if (l <= progress.unlocked) newLevel(l);
      };
    });
  }

  /* ---------------- 事件 ---------------- */
  // 单击标记 ✕，双击抓猫，滑动连续标 ✕
  let tapTimer = null;
  let lastTap = { r: -1, c: -1, time: 0 };
  let swipeActive = false;
  let swipeMoved = false;
  let swipeStartX = 0;
  let swipeStartY = 0;
  let swipeStartCell = null;
  let suppressClick = false;

  function markCell(r, c) {
    if (locked[r][c]) return;
    if (cells[r][c] === 1) return; // 猫不动
    cells[r][c] = cells[r][c] === 2 ? 0 : 2; // 空 ↔ ✕
    render();
  }

  function paintMark(r, c) {
    if (locked[r][c]) return;
    if (cells[r][c] === 1) return; // 猫不动
    if (cells[r][c] === 0) { cells[r][c] = 2; render(); } // 滑动只加 ✕
  }

  function grabCat(r, c) {
    if (locked[r][c]) return;
    if (cells[r][c] === 1) {
      cells[r][c] = 0; // 双击已放的猫 → 移除
      render();
    } else {
      placeCat(r, c); // 空或 ✕ → 抓猫
    }
  }

  boardEl.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    swipeActive = true;
    swipeMoved = false;
    swipeStartX = e.clientX;
    swipeStartY = e.clientY;
    const el0 = document.elementFromPoint(e.clientX, e.clientY);
    const cell0 = el0 && el0.closest(".cell");
    swipeStartCell = cell0 ? { r: +cell0.dataset.r, c: +cell0.dataset.c } : null;
  });

  boardEl.addEventListener("pointermove", (e) => {
    if (!swipeActive) return;
    if (!swipeMoved) {
      if (Math.abs(e.clientX - swipeStartX) + Math.abs(e.clientY - swipeStartY) < 10) return;
      swipeMoved = true;
      // 滑动开始时，先标记起始格
      if (swipeStartCell) paintMark(swipeStartCell.r, swipeStartCell.c);
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const cell = el && el.closest(".cell");
    if (!cell) return;
    paintMark(parseInt(cell.dataset.r, 10), parseInt(cell.dataset.c, 10));
  });

  boardEl.addEventListener("pointerup", () => {
    if (swipeActive && swipeMoved) suppressClick = true;
    swipeActive = false;
  });
  boardEl.addEventListener("pointercancel", () => { swipeActive = false; });

  boardEl.addEventListener("click", (e) => {
    if (suppressClick) { suppressClick = false; return; }
    const cell = e.target.closest(".cell");
    if (!cell) return;
    if (revealed) return;
    const r = parseInt(cell.dataset.r, 10);
    const c = parseInt(cell.dataset.c, 10);
    const now = Date.now();
    if (lastTap.r === r && lastTap.c === c && now - lastTap.time < 300) {
      // 双击 → 抓猫
      clearTimeout(tapTimer);
      tapTimer = null;
      lastTap.time = 0;
      grabCat(r, c);
    } else {
      // 单击 → 延迟标 ✕
      clearTimeout(tapTimer);
      lastTap = { r, c, time: now };
      tapTimer = setTimeout(() => { markCell(r, c); tapTimer = null; }, 300);
    }
  });

  $("btn-hint").addEventListener("click", doHint);
  $("btn-rules-open").addEventListener("click", () => rulesEl.classList.remove("hidden"));
  $("btn-rules-close").addEventListener("click", () => rulesEl.classList.add("hidden"));
  $("btn-back").addEventListener("click", showLevels);

  /* ---------------- 启动 ---------------- */
  // 首次进入显示规则
  if (!localStorage.getItem("cat_sudoku_seen_rules")) {
    rulesEl.classList.remove("hidden");
    localStorage.setItem("cat_sudoku_seen_rules", "1");
  }
  loadLevels();
})();
