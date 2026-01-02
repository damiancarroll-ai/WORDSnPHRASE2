// script.js
// Single-page quiz engine for Vocabulary & Phrasing.
// Robust click handling for desktop/mobile, no external libs.

(function(){
  "use strict";

  // ---------- Helpers ----------
  const $ = (sel, root=document) => root.querySelector(sel);
  const app = $("#app");
  const topNav = $("#topNav");

  function go(screen, params) {
    route.screen = screen;
    route.params = params || {};
    render();
  }

  function shuffle(a) {
    const arr = a.slice();
    for (let i=arr.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [arr[i],arr[j]]=[arr[j],arr[i]];
    }
    return arr;
  }

  function sample(arr, n) {
    return shuffle(arr).slice(0, n);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }

  function byDifficulty(list, difficulty) {
    return list.filter(i => i.difficulty === difficulty);
  }
  
function bySubjectDifficulty(list, subject, difficulty) {
    return list.filter(i => i.subject === subject && i.difficulty === difficulty);
  }
  function bySubject(list, subject) {
    return list.filter(i => i.subject === subject);
  }

  function otherDistractors(pool, correctItem, k) {
    const alts = pool.filter(i => i.en !== correctItem.en).map(i=>i.en);
    const unique = Array.from(new Set(alts));
    if (unique.length >= k) return sample(unique, k);
    // Fallback: add from whole pool
    const all = Array.from(new Set(pool.map(i=>i.en)));
    return sample(all.filter(e=>e!==correctItem.en), Math.min(k, all.length-1));
  }

  // ---------- Screens ----------
  function Home() {
    const el = document.createElement("div");
    el.className = "card center";
    el.innerHTML = `
      <div class="title">Welcome! Тавтай морил!</div>
      <div class="grid cols-2" style="margin-top:12px;">
        <button type="button" class="btn" data-go="vocab">Vocabulary</button>
        <button type="button" class="btn" data-go="phrasing">Phrasing</button>
        <button type="button" class="btn" data-go="feelings">Feelings</button>
        <button type="button" class="btn" data-go="colloquial">Simple Colloquial</button>
      </div>
    `;
    el.addEventListener("click", (e)=>{
      const btn = e.target.closest("[data-go]");
      if (!btn) return;
      go(btn.dataset.go);
    });
    return el;
  }

  function SectionPicker(kind) {
    const title = (kind === "vocab") ? "Vocabulary" : "Phrasing";
    const subjects = (kind === "vocab") ? VOCAB_SUBJECTS : PHRASE_SUBJECTS;
    const el = document.createElement("div");
    el.className = "card";
    el.innerHTML = `
      <div class="title">${esc(title)}</div>
      <div class="grid cols-2" style="margin-top:12px;">
        ${subjects.map(s=>`<button type="button" class="btn" data-subject="${esc(s)}">${esc(s)}</button>`).join("")}
      </div>
    `;
    el.addEventListener("click", (e)=>{
      const btn = e.target.closest("[data-subject]");
      if (!btn) return;
      go("difficulty", { kind, subject: btn.dataset.subject });
    });
    return el;
  }

  function DifficultyPicker(kind, subject) {
    const el = document.createElement("div");
    el.className = "card";
    el.innerHTML = `
      <div class="title">${esc(subject)}</div>
      <div class="grid cols-3" style="margin-top:12px;">
        ${DIFFICULTIES.map(d=>`<button type="button" class="btn" data-d="${d}">${d}</button>`).join("")}
      </div>
    `;
    el.addEventListener("click", (e)=>{
      const btn = e.target.closest("[data-d]");
      if (!btn) return;
      go("quiz", { kind, subject, difficulty: btn.dataset.d });
    });
    return el;
  }

  function ModeDifficultyPicker(kind, label) {
    const el = document.createElement("div");
    el.className = "card";
    el.innerHTML = `
      <div class="title">${esc(label)}</div>
      <div class="grid cols-3" style="margin-top:12px;">
        ${DIFFICULTIES.map(d=>`<button type="button" class="btn" data-d="${d}">${d}</button>`).join("")}
      </div>
    `;
    el.addEventListener("click", (e)=>{
      const btn = e.target.closest("[data-d]");
      if (!btn) return;
      go("quiz", { kind, subject: "", difficulty: btn.dataset.d });
    });
    return el;
  }

  function startQuiz(kind, subject, difficulty) {
    let pool;
    if (kind === "vocab") pool = vocab;
    else if (kind === "phrasing") pool = phrasing;
    else if (kind === "feelings") pool = feelings;
    else if (kind === "colloquial") pool = colloquial;
    else pool = vocab;

    const useSubject = (subject && subject !== "__ALL__");
    const items = useSubject ? bySubjectDifficulty(pool, subject, difficulty) : byDifficulty(pool, difficulty);
    // Expect exactly 20 unique items in data.js; if more/less, adjust safely.
    let selected = items.slice(0, 20);
    if (selected.length < 20) {
      // pad from same subject any difficulty (avoiding duplicates)
      const sameSubj = useSubject ? bySubject(pool, subject) : pool;
      const seen = new Set(selected.map(i=>i.en));
      for (const it of shuffle(sameSubj)) {
        if (selected.length >= 20) break;
        if (!seen.has(it.en)) { selected.push(it); seen.add(it.en); }
      }
      // final fallback: from whole pool
      for (const it of shuffle(pool)) {
        if (selected.length >= 20) break;
        if (!seen.has(it.en)) { selected.push(it); seen.add(it.en); }
      }
    }

    const questions = selected.map(item=>{
      const subjectPool = useSubject ? bySubject(pool, subject) : pool;
      const distractors = otherDistractors(subjectPool, item, 3);
      const options = shuffle([item.en, ...distractors]);
      return { item, options, answer: item.en };
    });

    state = { kind, subject, difficulty, questions, index: 0, correct: 0 };
  }

  function Quiz() {
  const q = state.questions[state.index];
  const idx = state.index;
  const total = state.questions.length;
  const el = document.createElement("div");
  el.className = "card";

  const progressPct = total ? Math.round((idx/total)*100) : 0;

  el.innerHTML = `
    <div class="row">
      <div class="title">${esc(state.kind === "vocab" ? "Vocabulary" : state.kind === "phrasing" ? "Phrasing" : state.kind === "feelings" ? "Feelings" : "Simple Colloquial")} ${state.subject ? `&middot; ${esc(state.subject)} ` : "&middot; "}${esc(state.difficulty)}</div>
      <span class="space"></span>
      <button type="button" class="btn ghost small" data-go="home">Quit</button>
    </div>

    <div class="progress"><div style="width:${progressPct}%"></div></div>
    <div class="counter">Question ${idx+1} / ${total}</div>
    <div class="center" style="margin:8px 0 6px;">
      <div class="big mono">${esc(q.item.mn)}</div>
      <div class="phonetic">${esc(q.item.latin)} &middot; (${esc(q.item.phon)})</div>
    </div>
    <div class="grid cols-2" style="margin-top:10px;">
      ${q.options.map(opt=>`<div class="option" role="button" tabindex="0" data-opt="${esc(opt)}">${esc(opt)}</div>`).join("")}
    </div>
  `;

  let locked = false;
  el.addEventListener("click", (e)=>{
    const quit = e.target.closest('[data-go="home"]');
    if (quit) { go("home"); return; }

    if (locked) return;
    const opt = e.target.closest(".option");
    if (!opt) return;

    locked = true;
    const choice = opt.dataset.opt;
    const isCorrect = (choice === q.answer);

    const options = el.querySelectorAll(".option");
    options.forEach(o => {
      const val = o.dataset.opt;
      if (val === q.answer) o.classList.add("correct");
      if (o === opt && !isCorrect) o.classList.add("wrong");
    });
    if (isCorrect) state.correct++;

    setTimeout(()=>{
      state.index++;
      if (state.index >= state.questions.length) {
        go("result", { kind: state.kind, subject: state.subject, difficulty: state.difficulty, score: state.correct, total: state.questions.length });
      } else {
        render();
      }
    }, 700);
  });

  return el;
}



  function Result(kind, subject, difficulty, score, total) {
    const pct = Math.round((score/total)*100);
    const el = document.createElement("div");
    el.className = "card center";
    el.innerHTML = `
      <div class="title">Score: ${score} / ${total} (${pct}%)</div>
      <div class="grid cols-2" style="margin-top:12px;">
        <button type="button" class="btn" data-next="repeat">Retry</button>
        <button type="button" class="btn ghost" data-next="difficulty">Change difficulty</button>
      </div>
      <div class="grid cols-2" style="margin-top:8px;">
        <button type="button" class="btn ghost" data-next="subjects">Back to subjects</button>
        <button type="button" class="btn ghost" data-next="home">Home</button>
      </div>
    `;
    el.addEventListener("click", (e)=>{
      const btn = e.target.closest("[data-next]");
      if (!btn) return;
      const action = btn.dataset.next;
      if (action === "repeat") go("quiz", { kind, subject, difficulty });
      else if (action === "difficulty") go("difficulty", { kind, subject });
      else if (action === "subjects") go(kind);
      else go("home");
    });
    return el;
  }

  // ---------- Render ----------
  let route = { screen: "home", params: {} };
  let state = { kind: null, subject: null, difficulty: null, questions: [], index: 0, correct: 0 };

  function render() {
    app.innerHTML = "";
    const s = route.screen;
    if (s === "home") {
      app.appendChild(Home());
      return;
    }
    if (s === "vocab") {
      app.appendChild(ModeDifficultyPicker("vocab","Vocabulary"));
      return;
    }
    if (s === "phrasing") {
      app.appendChild(ModeDifficultyPicker("phrasing","Phrasing"));
      return;
    }
    if (s === "feelings") {
      app.appendChild(ModeDifficultyPicker("feelings","Feelings"));
      return;
    }
    if (s === "colloquial") {
      app.appendChild(ModeDifficultyPicker("colloquial","Simple Colloquial"));
      return;
    }

    if (s === "difficulty") {
      const { kind, subject } = route.params;
      app.appendChild(DifficultyPicker(kind, subject));
      return;
    }
    if (s === "quiz") {
      const { kind, subject, difficulty } = route.params;
      const inProgress = (
        state.kind === kind &&
        state.subject === subject &&
        state.difficulty === difficulty &&
        Array.isArray(state.questions) &&
        state.questions.length > 0 &&
        state.index < state.questions.length
      );
      if (!inProgress) {
        startQuiz(kind, subject, difficulty);
      }
      app.appendChild(Quiz());
      return;
    }
    if (s === "result") {
      const { kind, subject, difficulty, score, total } = route.params;
      app.appendChild(Result(kind, subject, difficulty, score, total));
      return;
    }
  }

  // ---------- Top navigation ----------
  topNav.addEventListener("click", (e)=>{
    const btn = e.target.closest(".nav-btn");
    if (!btn) return;
    const screen = btn.dataset.screen;
    if (screen) go(screen);
  });

  // Boot
  go("home");
})();
