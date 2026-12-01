// SortSense — app logic.
// Pure functions (pickQuizItems, scoreAnswer, searchItems) are testable in Node;
// all DOM work is guarded so the file can be loaded headlessly.

const QUIZ_LENGTH = 10;
const QUIZ_OPTIONS = ["recycle", "compost", "trash", "hazardous"];

/** Case-insensitive search over name + tags. Empty query returns all items. */
function searchItems(query, items) {
  const q = (query || "").trim().toLowerCase();
  if (!q) return items.slice();
  return items.filter((it) =>
    (it.name + " " + (it.tags || "")).toLowerCase().includes(q)
  );
}

/** Filter by category ("all" = no filter) and optionally only check-local items. */
function filterItems(items, category, checkOnly) {
  return items.filter((it) => {
    if (category && category !== "all" && it.cat !== category) return false;
    if (checkOnly && !it.check) return false;
    return true;
  });
}

/** Pick n distinct random items for a quiz round. */
function pickQuizItems(items, n, randomFn) {
  const rand = randomFn || Math.random;
  const pool = items.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(n, pool.length));
}

/** True when the chosen category matches the item. */
function scoreAnswer(item, choice) {
  return !!item && item.cat === choice;
}

/** Keep the most recent `max` entries, newest first, de-duplicated by name. */
function pushRecent(list, name, max) {
  const out = [name].concat(list.filter((x) => x !== name));
  return out.slice(0, max || 8);
}

/* ---------------- Browser UI ---------------- */
if (typeof document !== "undefined") {
  const $ = (sel) => document.querySelector(sel);
  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
    },
  };

  const BEST_KEY = "sortsense.bestScore";
  const RECENT_KEY = "sortsense.recent";

  let state = { query: "", category: "all", checkOnly: false };
  let quiz = null; // { items, index, score, answered, picked }

  function catBadge(it) {
    const c = CATEGORIES[it.cat];
    return `<span class="badge" style="color:${c.color};background:${c.bg}">${c.icon} ${c.label}</span>`;
  }

  function renderStats() {
    const counts = { recycle: 0, compost: 0, trash: 0, hazardous: 0 };
    ITEMS.forEach((it) => counts[it.cat]++);
    $("#stat-total").textContent = ITEMS.length;
    Object.keys(counts).forEach((k) => {
      $("#stat-" + k).textContent = counts[k];
    });
    const checkCount = ITEMS.filter((it) => it.check).length;
    $("#stat-check").textContent = checkCount;
  }

  function renderGrid() {
    let list = searchItems(state.query, ITEMS);
    list = filterItems(list, state.category, state.checkOnly);
    const grid = $("#grid");
    $("#result-count").textContent = list.length + " item" + (list.length === 1 ? "" : "s");
    if (!list.length) {
      grid.innerHTML = `<div class="empty">No matches. Try a simpler word — e.g. "bottle", "box", or "battery".</div>`;
      return;
    }
    grid.innerHTML = list.map((it) => {
      const c = CATEGORIES[it.cat];
      return `<article class="card" data-name="${it.name.replace(/"/g, "&quot;")}" tabindex="0" role="button" aria-label="${it.name}">
        <div class="card-top">${catBadge(it)}${it.check ? `<span class="check-flag" title="Rules vary by city">⚠ check local rules</span>` : ""}</div>
        <h3>${it.name}</h3>
        <p>${it.why}</p>
      </article>`;
    }).join("");
    grid.querySelectorAll(".card").forEach((el) => {
      const open = () => openDetail(el.getAttribute("data-name"));
      el.addEventListener("click", open);
      el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
  }

  function renderRecent() {
    const recent = store.get(RECENT_KEY, []);
    const box = $("#recent-list");
    if (!recent.length) {
      box.innerHTML = `<span class="muted">Items you open will show up here.</span>`;
      return;
    }
    box.innerHTML = recent.map((n) => `<button class="chip recent-chip" data-name="${n.replace(/"/g, "&quot;")}">${n}</button>`).join("");
    box.querySelectorAll(".recent-chip").forEach((el) =>
      el.addEventListener("click", () => openDetail(el.getAttribute("data-name"))));
  }

  function openDetail(name) {
    const it = ITEMS.find((x) => x.name === name);
    if (!it) return;
    store.set(RECENT_KEY, pushRecent(store.get(RECENT_KEY, []), name, 8));
    renderRecent();
    const c = CATEGORIES[it.cat];
    $("#modal-title").textContent = it.name;
    $("#modal-body").innerHTML = `
      <div class="modal-badges">${catBadge(it)}${it.check ? `<span class="check-flag">⚠ Check local rules — this one varies by city</span>` : ""}</div>
      <p class="modal-why">${it.why}</p>
      ${it.tip ? `<p class="modal-tip"><strong>Better option:</strong> ${it.tip}</p>` : ""}
      <p class="modal-note">General guide only — your city's rules decide. When in doubt, check your local waste authority.</p>`;
    $("#modal").classList.add("open");
    $("#modal").setAttribute("aria-hidden", "false");
  }

  function closeDetail() {
    $("#modal").classList.remove("open");
    $("#modal").setAttribute("aria-hidden", "true");
  }

  /* ---- Quiz ---- */
  function startQuiz() {
    quiz = { items: pickQuizItems(ITEMS, QUIZ_LENGTH), index: 0, score: 0, answered: false, picked: null };
    $("#quiz-intro").hidden = true;
    $("#quiz-result").hidden = true;
    $("#quiz-play").hidden = false;
    renderQuestion();
  }

  function renderQuestion() {
    const it = quiz.items[quiz.index];
    quiz.answered = false;
    quiz.picked = null;
    $("#quiz-progress").textContent = `Question ${quiz.index + 1} of ${quiz.items.length} · Score ${quiz.score}`;
    $("#quiz-item").textContent = it.name;
    $("#quiz-feedback").textContent = "";
    $("#quiz-feedback").className = "quiz-feedback";
    const box = $("#quiz-options");
    box.innerHTML = QUIZ_OPTIONS.map((k) => {
      const c = CATEGORIES[k];
      return `<button class="quiz-opt" data-cat="${k}" style="--opt-color:${c.color};--opt-bg:${c.bg}">${c.icon} ${c.label}</button>`;
    }).join("");
    box.querySelectorAll(".quiz-opt").forEach((btn) =>
      btn.addEventListener("click", () => answerQuiz(btn.getAttribute("data-cat"))));
    $("#quiz-next").hidden = true;
  }

  function answerQuiz(choice) {
    if (quiz.answered) return;
    quiz.answered = true;
    quiz.picked = choice;
    const it = quiz.items[quiz.index];
    const ok = scoreAnswer(it, choice);
    if (ok) quiz.score++;
    const fb = $("#quiz-feedback");
    fb.textContent = ok
      ? `✓ Correct — ${it.cat === "recycle" ? "recyclable" : it.cat}. ${it.why}`
      : `✗ Not ${CATEGORIES[choice].label.toLowerCase()} — it's ${CATEGORIES[it.cat].label}. ${it.why}`;
    fb.className = "quiz-feedback " + (ok ? "good" : "bad");
    document.querySelectorAll(".quiz-opt").forEach((btn) => {
      btn.disabled = true;
      if (btn.getAttribute("data-cat") === it.cat) btn.classList.add("correct");
      else if (btn.getAttribute("data-cat") === choice) btn.classList.add("wrong");
    });
    const last = quiz.index === quiz.items.length - 1;
    const next = $("#quiz-next");
    next.textContent = last ? "See my score →" : "Next →";
    next.hidden = false;
  }

  function endQuiz() {
    $("#quiz-play").hidden = true;
    const res = $("#quiz-result");
    res.hidden = false;
    const best = store.get(BEST_KEY, 0);
    const isBest = quiz.score > best;
    if (isBest) store.set(BEST_KEY, quiz.score);
    $("#quiz-score").textContent = `${quiz.score} / ${quiz.items.length}`;
    $("#quiz-best").textContent = `Best score: ${Math.max(best, quiz.score)} / ${quiz.items.length}${isBest ? " — new best! 🎉" : ""}`;
    $("#quiz-summary").textContent =
      quiz.score === quiz.items.length ? "Perfect run — you sort like a pro." :
      quiz.score >= 7 ? "Solid! A few tricky ones in there — check the guide for the ones you missed." :
      "Good start. Browse the guide below — the tricky items are the ones that matter most.";
  }

  function init() {
    renderStats();
    renderGrid();
    renderRecent();
    $("#best-score").textContent = `Best quiz score: ${store.get(BEST_KEY, 0)} / ${QUIZ_LENGTH}`;

    $("#search").addEventListener("input", (e) => { state.query = e.target.value; renderGrid(); });
    $("#check-only").addEventListener("change", (e) => { state.checkOnly = e.target.checked; renderGrid(); });
    document.querySelectorAll("#filters .chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#filters .chip").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.category = btn.getAttribute("data-cat");
        renderGrid();
      });
    });

    $("#modal-close").addEventListener("click", closeDetail);
    $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeDetail(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeDetail(); });

    $("#quiz-start").addEventListener("click", startQuiz);
    $("#quiz-restart").addEventListener("click", startQuiz);
    $("#quiz-next").addEventListener("click", () => {
      if (quiz.index === quiz.items.length - 1) endQuiz();
      else { quiz.index++; renderQuestion(); }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
}

if (typeof module !== "undefined") module.exports = { searchItems, filterItems, pickQuizItems, scoreAnswer, pushRecent, QUIZ_LENGTH };
