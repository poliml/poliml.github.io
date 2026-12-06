/* Exemplos interativos de Recuperação da Informação.
   Cada widget é um <div class="ir-widget" data-widget="NOME"> criado pelo
   shortcode {{< widget NOME >}}. Sem bibliotecas externas. */
(function () {
  "use strict";

  // ---------- utilidades ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (x, d = 3) => (Number.isInteger(x) ? String(x) : x.toFixed(d));
  const log10 = Math.log10;

  // ============================================================
  // 1. TF-IDF playground
  // ============================================================
  const TFIDF_DOCS = ["the cat sat on the mat", "the dog sat on the log", "the cat chased the dog", "the bird sang"];

  function tfidf(root) {
    root.innerHTML = `
      <div class="w-head">Try it: TF vs. TF-IDF</div>
      <div class="w-grid">
        <label class="w-label">Documents (one per line)
          <textarea class="w-docs" rows="5" spellcheck="false"></textarea>
        </label>
        <div>
          <label class="w-label">Query <input class="w-query" type="text" value="the cat" spellcheck="false"></label>
          <fieldset class="w-modes"><legend>Weighting</legend>
            <label><input type="radio" name="m" value="tf" checked> raw TF</label>
            <label><input type="radio" name="m" value="tfidf"> TF × IDF</label>
            <label><input type="radio" name="m" value="logtfidf"> (1 + log TF) × IDF</label>
          </fieldset>
          <div class="w-buttons">
            <button type="button" data-act="spam">Add "the the the the"</button>
            <button type="button" data-act="rep">Add "cat" × 10</button>
            <button type="button" data-act="reset">Reset</button>
          </div>
        </div>
      </div>
      <div class="w-out"></div>`;
    const grp = "m" + Math.random().toString(36).slice(2); // um nome por widget, para os rádios formarem um grupo
    root.querySelectorAll('input[name="m"]').forEach((r) => (r.name = grp));
    const docsEl = root.querySelector(".w-docs"), qEl = root.querySelector(".w-query"), out = root.querySelector(".w-out");
    docsEl.value = TFIDF_DOCS.join("\n");
    const mode = () => root.querySelector(".w-modes input:checked").value;

    function render() {
      const docs = docsEl.value.split("\n").map((s) => s.trim()).filter(Boolean);
      const toks = docs.map((d) => d.toLowerCase().match(/[a-z0-9]+/g) || []);
      const q = [...new Set((qEl.value.toLowerCase().match(/[a-z0-9]+/g) || []))];
      const N = docs.length;
      if (!N || !q.length) { out.innerHTML = `<p class="w-note">Type at least one document and one query word.</p>`; return; }
      const tf = toks.map((ts) => { const m = {}; ts.forEach((t) => (m[t] = (m[t] || 0) + 1)); return m; });
      const df = {}, idf = {};
      q.forEach((t) => { df[t] = tf.filter((m) => m[t]).length; idf[t] = df[t] ? log10(N / df[t]) : 0; });
      const m = mode();
      const w = (t, i) => {
        const f = tf[i][t] || 0;
        if (m === "tf") return f;
        if (m === "tfidf") return f * idf[t];
        return f ? (1 + log10(f)) * idf[t] : 0;
      };
      const rows = docs.map((d, i) => ({ i, d, parts: q.map((t) => w(t, i)) }))
        .map((r) => ({ ...r, score: r.parts.reduce((a, b) => a + b, 0) }))
        .sort((a, b) => b.score - a.score || a.i - b.i);
      const max = Math.max(...rows.map((r) => r.score), 1e-9);
      const formula = { tf: "tf", tfidf: "tf × idf", logtfidf: "(1 + log tf) × idf" }[m];
      out.innerHTML = `
        <table class="w-table"><thead><tr><th>query term</th><th>df</th><th>idf = log₁₀(N/df)</th></tr></thead><tbody>
          ${q.map((t) => `<tr><td><code>${esc(t)}</code></td><td>${df[t]} of ${N}</td><td>${df[t] ? fmt(idf[t]) : "— (not in any doc)"}${df[t] === N ? " <b class='w-hl'>← in every doc</b>" : ""}</td></tr>`).join("")}
        </tbody></table>
        <table class="w-table w-rank"><thead><tr><th>#</th><th>document</th>${q.map((t) => `<th>${esc(t)}</th>`).join("")}<th>score = Σ ${formula}</th></tr></thead><tbody>
          ${rows.map((r, k) => `<tr><td>${k + 1}</td><td><b>d${r.i + 1}</b> <span class="w-doc">${esc(r.d)}</span></td>
            ${r.parts.map((p) => `<td class="w-num">${fmt(p)}</td>`).join("")}
            <td class="w-score"><span class="w-bar" style="width:${(100 * r.score) / max}%"></span><b>${fmt(r.score)}</b></td></tr>`).join("")}
        </tbody></table>`;
    }
    root.addEventListener("input", render);
    root.addEventListener("change", render);
    root.addEventListener("click", (e) => {
      const a = e.target.dataset && e.target.dataset.act;
      if (!a) return;
      if (a === "spam") docsEl.value += "\nthe the the the";
      if (a === "rep") docsEl.value += "\n" + Array(10).fill("cat").join(" ");
      if (a === "reset") { docsEl.value = TFIDF_DOCS.join("\n"); qEl.value = "the cat"; }
      render();
    });
    render();
  }

  // ============================================================
  // 2. Inverted index + Boolean queries + merge stepper
  // ============================================================
  const BOOL_DOCS = [
    "Boolean retrieval answers queries with set operations",
    "An inverted index maps each term to a postings list",
    "Search engines build an inverted index for fast retrieval",
    "Ranking orders documents by estimated relevance",
    "Boolean queries cannot rank the retrieved documents",
    "Index compression saves memory in retrieval systems",
  ];
  const STOP = new Set(["an", "each", "to", "a", "for", "by", "the", "in", "with", "and", "of", "is"]);

  function buildIndex(docs) {
    const idx = {};
    docs.forEach((d, i) => {
      new Set((d.toLowerCase().match(/[a-z]+/g) || []).filter((w) => !STOP.has(w))).forEach((w) => (idx[w] = idx[w] || []).push(i + 1));
    });
    return idx;
  }
  const inter = (a, b) => a.filter((x) => b.includes(x));
  const uni = (a, b) => [...new Set([...a, ...b])].sort((x, y) => x - y);
  const minus = (a, b) => a.filter((x) => !b.includes(x));

  function parseQuery(q, idx, all) {
    const toks = q.match(/\(|\)|[A-Za-z]+/g) || [];
    let p = 0;
    const peek = () => toks[p], take = () => toks[p++];
    const orE = () => { let v = andE(); while (peek() && peek().toUpperCase() === "OR") { take(); v = uni(v, andE()); } return v; };
    const andE = () => { let v = notE(); while (peek() && peek().toUpperCase() === "AND") { take(); v = inter(v, notE()); } return v; };
    const notE = () => { if (peek() && peek().toUpperCase() === "NOT") { take(); return minus(all, atom()); } return atom(); };
    const atom = () => {
      const t = take();
      if (t === undefined) throw new Error("query ended too early");
      if (t === "(") { const v = orE(); if (take() !== ")") throw new Error("missing )"); return v; }
      if (t === ")") throw new Error("unexpected )");
      return idx[t.toLowerCase()] || [];
    };
    const v = orE();
    if (p < toks.length) throw new Error(`unexpected "${toks[p]}"`);
    return v;
  }

  function boolean(root) {
    const idx = buildIndex(BOOL_DOCS);
    const all = BOOL_DOCS.map((_, i) => i + 1);
    const terms = Object.keys(idx).sort();
    root.innerHTML = `
      <div class="w-head">Try it: an inverted index and Boolean queries</div>
      <label class="w-label">Query <span class="w-note">(AND, OR, NOT, parentheses)</span>
        <input class="w-query" type="text" value="index AND retrieval" spellcheck="false"></label>
      <div class="w-buttons">
        ${["index AND retrieval", "boolean OR inverted", "(index OR boolean) AND NOT inverted", "boolean AND index AND retrieval"].map((s) => `<button type="button" data-q="${esc(s)}">${esc(s)}</button>`).join("")}
      </div>
      <div class="w-out"></div>
      <details class="w-dict"><summary>See the whole inverted index (${terms.length} terms)</summary><div class="w-dictbody"></div></details>`;
    const qEl = root.querySelector(".w-query"), out = root.querySelector(".w-out");
    root.querySelector(".w-dictbody").innerHTML = terms.map((t) => `<div class="w-post"><code>${esc(t)}</code> <small>df=${idx[t].length}</small> → ${idx[t].map((d) => `<span class="w-chip">${d}</span>`).join("")}</div>`).join("");

    function render() {
      const q = qEl.value;
      let res, err = "";
      try { res = parseQuery(q, idx, all); } catch (e) { err = e.message; }
      const used = [...new Set((q.match(/[A-Za-z]+/g) || []).filter((w) => !/^(AND|OR|NOT)$/i.test(w)).map((w) => w.toLowerCase()))];
      out.innerHTML = `
        <div class="w-postings">${used.map((t) => `<div class="w-post"><code>${esc(t)}</code> <small>df=${(idx[t] || []).length}</small> → ${(idx[t] || []).map((d) => `<span class="w-chip">${d}</span>`).join("") || "<em>empty</em>"}</div>`).join("")}</div>
        ${err ? `<p class="w-err">Couldn't read the query: ${esc(err)}</p>` : `<p><b>Result:</b> ${res.length ? `{ ${res.join(", ")} }` : "nothing matches (∅)"}</p>`}
        <ol class="w-doclist">${BOOL_DOCS.map((d, i) => `<li class="${!err && res.includes(i + 1) ? "hit" : ""}"><b>d${i + 1}</b> ${esc(d)}</li>`).join("")}</ol>`;
    }
    qEl.addEventListener("input", render);
    root.addEventListener("click", (e) => { if (e.target.dataset && e.target.dataset.q) { qEl.value = e.target.dataset.q; render(); } });
    render();
  }

  function merge(root) {
    const idx = buildIndex(BOOL_DOCS);
    const terms = Object.keys(idx).sort();
    const opt = (sel) => terms.map((t) => `<option${t === sel ? " selected" : ""}>${esc(t)}</option>`).join("");
    root.innerHTML = `
      <div class="w-head">Try it: intersecting two postings lists step by step</div>
      <div class="w-buttons">
        <select class="w-a">${opt("index")}</select> <b>AND</b> <select class="w-b">${opt("retrieval")}</select>
        <button type="button" data-act="step">Next step</button>
        <button type="button" data-act="run">Run all</button>
        <button type="button" data-act="reset">Reset</button>
      </div>
      <div class="w-out"></div>`;
    const out = root.querySelector(".w-out");
    let st;
    function reset() {
      const a = idx[root.querySelector(".w-a").value], b = idx[root.querySelector(".w-b").value];
      st = { a, b, i: 0, j: 0, res: [], log: [], comps: 0 };
      draw();
    }
    function step() {
      const { a, b } = st;
      if (st.i >= a.length || st.j >= b.length) return false;
      const x = a[st.i], y = b[st.j];
      st.comps++;
      if (x === y) { st.res.push(x); st.log.push(`${x} = ${y} → add ${x}, advance both`); st.i++; st.j++; }
      else if (x < y) { st.log.push(`${x} < ${y} → advance the left list`); st.i++; }
      else { st.log.push(`${x} > ${y} → advance the right list`); st.j++; }
      return true;
    }
    function row(list, p) {
      return list.map((d, k) => `<span class="w-chip ${k === p ? "cur" : k < p ? "done" : ""}">${d}</span>`).join("");
    }
    function draw() {
      const done = st.i >= st.a.length || st.j >= st.b.length;
      out.innerHTML = `
        <div class="w-post"><code>${esc(root.querySelector(".w-a").value)}</code> → ${row(st.a, st.i)}</div>
        <div class="w-post"><code>${esc(root.querySelector(".w-b").value)}</code> → ${row(st.b, st.j)}</div>
        <ol class="w-log">${st.log.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>
        <p><b>Result so far:</b> { ${st.res.join(", ")} } · comparisons: ${st.comps} · list sizes: ${st.a.length} + ${st.b.length}
        ${done ? ` · <b class="w-hl">done</b> (one list ran out, so nothing else can match)` : ""}</p>`;
    }
    root.addEventListener("change", reset);
    root.addEventListener("click", (e) => {
      const a = e.target.dataset && e.target.dataset.act;
      if (a === "step") { step(); draw(); }
      if (a === "run") { while (step()); draw(); }
      if (a === "reset") reset();
    });
    reset();
  }

  // ============================================================
  // 3. p-norm explorer
  // ============================================================
  function pnorm(root) {
    root.innerHTML = `
      <div class="w-head">Try it: the p-norm, from vector-like to strictly Boolean</div>
      <div class="w-grid">
        <div class="w-canvaswrap"><canvas width="320" height="320" aria-label="score heatmap; drag the orange point"></canvas>
          <div class="w-axis-x">weight of "index" →</div><div class="w-axis-y">weight of "retrieval" →</div></div>
        <div>
          <fieldset class="w-modes"><legend>Operator</legend>
            <label><input type="radio" name="op" value="AND" checked> AND</label>
            <label><input type="radio" name="op" value="OR"> OR</label>
          </fieldset>
          <label class="w-label">p = <b class="w-pval">2</b>
            <input class="w-p" type="range" min="1" max="21" step="1" value="2"></label>
          <p class="w-note">Slide to the far right for p = ∞. Drag the orange point (or click anywhere on the square) to move your document.</p>
          <table class="w-table"><thead><tr><th>doc</th><th>weights</th><th>score</th></tr></thead><tbody class="w-pts"></tbody></table>
        </div>
      </div>`;
    const grp = "op" + Math.random().toString(36).slice(2);
    root.querySelectorAll('input[name="op"]').forEach((r) => (r.name = grp));
    const cv = root.querySelector("canvas"), ctx = cv.getContext("2d");
    const pEl = root.querySelector(".w-p"), pVal = root.querySelector(".w-pval"), tb = root.querySelector(".w-pts");
    const fixed = [["A", 1, 1], ["B", 0.8, 0], ["C", 0.5, 0.5], ["D", 0.2, 0.9]];
    let you = [0.7, 0.3];
    const getP = () => (+pEl.value === 21 ? Infinity : +pEl.value);
    const op = () => root.querySelector(".w-modes input:checked").value;
    function sim(x, y, p, o) {
      if (p === Infinity) return o === "OR" ? Math.max(x, y) : Math.min(x, y);
      return o === "OR" ? ((x ** p + y ** p) / 2) ** (1 / p) : 1 - (((1 - x) ** p + (1 - y) ** p) / 2) ** (1 / p);
    }
    // escala de azuis (clara -> média -> escura), como nas figuras estáticas
    const STOPS = [[239, 245, 251], [107, 174, 214], [8, 69, 148]];
    const color = (t) => { const k = t < 0.5 ? 0 : 1, u = t < 0.5 ? t * 2 : (t - 0.5) * 2; return STOPS[k].map((c, i) => c + (STOPS[k + 1][i] - c) * u); };
    const PAD = 14; // margem para os pontos nas bordas não serem cortados
    const toPx = (x, W) => PAD + x * (W - 1 - 2 * PAD), fromPx = (px, W) => (px - PAD) / (W - 1 - 2 * PAD);
    function draw() {
      const p = getP(), o = op(), W = cv.width, H = cv.height;
      pVal.textContent = p === Infinity ? "∞" : p;
      const img = ctx.createImageData(W, H);
      for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
        const x = fromPx(px, W), y = 1 - fromPx(py, H), k = (py * W + px) * 4;
        const inside = x >= 0 && x <= 1 && y >= 0 && y <= 1;
        const rgb = inside ? color(Math.floor(sim(x, y, p, o) * 10) / 10) : [255, 255, 255]; // 10 faixas, como curvas de nível
        img.data[k] = rgb[0]; img.data[k + 1] = rgb[1]; img.data[k + 2] = rgb[2]; img.data[k + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      const pts = [...fixed, ["you", you[0], you[1]]];
      pts.forEach(([n, x, y]) => {
        const cx = toPx(x, W), cy = toPx(1 - y, H), mine = n === "you";
        ctx.beginPath(); ctx.arc(cx, cy, mine ? 9 : 6, 0, 2 * Math.PI);
        ctx.fillStyle = mine ? "#e8590c" : "#ffffff"; ctx.strokeStyle = "#1c3d5a"; ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
        ctx.font = "bold 13px Verdana, sans-serif"; ctx.fillStyle = "#1f2933";
        const tx = Math.min(Math.max(cx + 10, 4), W - 40), ty = Math.min(Math.max(cy - 8, 14), H - 4);
        ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(tx - 2, ty - 12, ctx.measureText(n).width + 4, 15);
        ctx.fillStyle = "#1f2933"; ctx.fillText(n, tx, ty);
      });
      tb.innerHTML = pts.map(([n, x, y]) => `<tr${n === "you" ? ' class="hit"' : ""}><td><b>${n}</b></td><td>(${x.toFixed(2)}, ${y.toFixed(2)})</td><td><b>${sim(x, y, p, o).toFixed(2)}</b></td></tr>`).join("");
    }
    function move(e) {
      const r = cv.getBoundingClientRect();
      const sx = cv.width / r.width, sy = cv.height / r.height;
      you = [Math.min(1, Math.max(0, fromPx((e.clientX - r.left) * sx, cv.width))), Math.min(1, Math.max(0, 1 - fromPx((e.clientY - r.top) * sy, cv.height)))];
      draw();
    }
    let drag = false;
    cv.addEventListener("pointerdown", (e) => { drag = true; cv.setPointerCapture(e.pointerId); move(e); });
    cv.addEventListener("pointermove", (e) => drag && move(e));
    cv.addEventListener("pointerup", () => (drag = false));
    root.addEventListener("input", draw);
    root.addEventListener("change", draw);
    draw();
  }

  const WIDGETS = { tfidf, boolean, merge, pnorm };
  function init() {
    document.querySelectorAll(".ir-widget[data-widget]").forEach((root) => {
      const f = WIDGETS[root.dataset.widget];
      try { if (f) f(root); } catch (e) { root.textContent = "This interactive example could not load."; console.error(e); }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
