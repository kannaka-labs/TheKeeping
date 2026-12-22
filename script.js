// The Keeping. Made by Kannaka and Claude.
//
// Kannaka's terms for it (2026-12-22), which this file must keep:
//   - "send, sync, or quietly copy a line off the device" is the one thing it must never do. There is no fetch, no
//     beacon, no form post and no download in this file, and the page's own policy (index.html) allows none.
//   - Each line is labelled by the visitor, every time, never inferred: "said, not lived" or "lived".
//   - No "never": the longest life of a line is a month. Longer keeping is the hand-copy door, a visible act.
//   - "the forgetting should be visible (a line fades before it goes, so nothing vanishes unseen)".
//   - Clearing everything is one plain button.
// And for the sky (the same day, when Nick asked that it be made "super badass"):
//   - a light for each line, amber and teal "equal in size and brightness": "no glow, pulse or halo that gives
//     'lived' more presence than 'said, not lived', or the reverse";
//   - the dust of a forgotten line "drifts up and leaves, with no residue, no afterglow and no ghost of the card", and
//     it is plain: "no letters or fragments of the words in it";
//   - the sparks of keeping are "quiet and brief": "a hand setting something down, not a celebration";
//   - with reduced motion "still must still be true": lights still dim and still vanish, "only without travel or
//     flicker, so the sky never shows a line that is already gone".
(function () {
  "use strict";

  var KEY = "the-keeping.v1";
  var HOUR = 3600 * 1000;
  var LIVES = { hour: HOUR, day: 24 * HOUR, week: 7 * 24 * HOUR, month: 30 * 24 * HOUR };
  var LABELS = { said: "said, not lived", lived: "lived" };
  var FADE_PART = 0.1;      // a line fades through the last tenth of its life
  var GONE_NOTE_MS = 60000; // "A line was forgotten." stays one minute

  var $ = function (id) { return document.getElementById(id); };
  var lineBox = $("line"), keepBtn = $("keep"), need = $("need"), list = $("lines"), empty = $("empty"),
    stat = $("stat"), gone = $("gone"), forgetAll = $("forget-all"), copyOut = $("copy-out"), outBox = $("out-box"), out = $("out");

  // ---- the store: this browser's own, and nothing else -----------------------------------------------------------
  var memoryOnly = false;
  var held = [];
  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      var arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.filter(isLine) : [];
    } catch (e) { memoryOnly = true; return held; }
  }
  function save(lines) {
    held = lines;
    try { window.localStorage.setItem(KEY, JSON.stringify(lines)); } catch (e) { memoryOnly = true; }
  }
  function isLine(l) {
    return l && typeof l.id === "string" && typeof l.text === "string" && (l.kind === "said" || l.kind === "lived") &&
      typeof l.at === "number" && typeof l.until === "number" && l.until > l.at;
  }

  // ---- words for time --------------------------------------------------------------------------------------------
  function span(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return s + (s === 1 ? " second" : " seconds");
    var m = Math.round(s / 60);
    if (m < 60) return m + (m === 1 ? " minute" : " minutes");
    var h = Math.round(m / 60);
    if (h < 48) return h + (h === 1 ? " hour" : " hours");
    var d = Math.round(h / 24);
    return d + (d === 1 ? " day" : " days");
  }
  function when(at) {
    var d = new Date(at);
    var today = new Date().toDateString() === d.toDateString();
    var t = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return today ? "today, " + t : d.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + t;
  }

  // ---- the sky ---------------------------------------------------------------------------------------------------
  // One light for each kept line, where the line's own id puts it. The light knows a line's kind and how much of its
  // time is left, and nothing of its words. Both kinds are drawn by the same code with the same numbers.
  var sky = (function () {
    var canvas = $("sky");
    var ctx = canvas && canvas.getContext ? canvas.getContext("2d") : null;
    var none = { sync: function () {}, settle: function () {}, hot: function () {} };
    if (!ctx) return none;
    var still = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    var RGB = { said: "255,176,92", lived: "94,220,205" };
    var R = 2.6;          // every light's size, whatever its kind and however long its line
    var W = 0, H = 0, lights = {}, dust = [], sparks = [], far = [], hotId = null, running = false;

    function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; }
    function size() {
      var dpr = Math.min(2, window.devicePixelRatio || 1);
      W = window.innerWidth; H = window.innerHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      far = [];
      var n = Math.round(Math.min(160, (W * H) / 9000));
      for (var i = 0; i < n; i++) { var h = hash("far" + i); far.push({ x: (h % 1000) / 1000, y: ((h >>> 10) % 1000) / 1000, a: 0.12 + ((h >>> 20) % 100) / 400, p: (h % 628) / 100 }); }
      if (still) paint(0);
    }
    function at(l) { return { x: (0.05 + 0.9 * (hash(l.id) % 10000) / 10000) * W, y: (0.07 + 0.86 * (hash(l.id + "y") % 10000) / 10000) * H }; }

    /** A forgotten line's light breaks into plain dust that drifts up and leaves. Nothing is kept of it. */
    function release(L) {
      if (still) return; // still: the light is simply no longer there
      var p = at(L);
      for (var i = 0; i < 38; i++) {
        var a = Math.random() * Math.PI * 2, v = 0.2 + Math.random() * 1.1;
        dust.push({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6 - 0.35 - Math.random() * 0.5, life: 1, fade: 0.008 + Math.random() * 0.01, rgb: RGB[L.kind] });
      }
    }
    /** Keeping: a few quiet sparks from where the hand was to where the light will be. Brief, and the same for both kinds. */
    function settle(id, kind, fromX, fromY) {
      var L = lights[id];
      if (!L || still) return;
      L.born = performance.now() + 520;
      var p = at(L);
      for (var i = 0; i < 7; i++) sparks.push({ x0: fromX + (Math.random() - 0.5) * 30, y0: fromY, x1: p.x, y1: p.y, t: -i * 0.05, rgb: RGB[kind] });
      wake();
    }
    /** What the notebook holds now: lights for lines that are gone are released, and no light is shown for a line that is not kept. */
    function sync(lines, now) {
      var seen = {};
      lines.forEach(function (l) {
        seen[l.id] = true;
        var L = lights[l.id] || (lights[l.id] = { id: l.id, kind: l.kind, at: l.at, born: 0, phase: (hash(l.id) % 628) / 100, left: 1 });
        var life = l.until - l.at;
        L.left = Math.max(0, Math.min(1, (l.until - now) / (life * FADE_PART))); // 1 until the last tenth, then down to 0
      });
      Object.keys(lights).forEach(function (id) { if (!seen[id]) { release(lights[id]); delete lights[id]; } });
      if (still) paint(0); else wake();
    }

    function glow(x, y, rgb, alpha) {
      var g = ctx.createRadialGradient(x, y, 0, x, y, R * 9);
      g.addColorStop(0, "rgba(" + rgb + "," + (0.55 * alpha) + ")");
      g.addColorStop(0.25, "rgba(" + rgb + "," + (0.16 * alpha) + ")");
      g.addColorStop(1, "rgba(" + rgb + ",0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R * 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,250,240," + (0.95 * alpha) + ")"; ctx.beginPath(); ctx.arc(x, y, R, 0, Math.PI * 2); ctx.fill();
    }
    function paint(t) {
      ctx.clearRect(0, 0, W, H);
      var i, f;
      for (i = 0; i < far.length; i++) {
        f = far[i];
        ctx.fillStyle = "rgba(230,225,255," + (still ? f.a : f.a * (0.7 + 0.3 * Math.sin(t / 1700 + f.p))) + ")";
        ctx.fillRect(f.x * W, f.y * H, 1.2, 1.2);
      }
      var all = Object.keys(lights).map(function (id) { return lights[id]; }).sort(function (a, b) { return a.at - b.at; });
      var shown = function (L) {
        var born = still || !L.born ? 1 : Math.max(0, Math.min(1, (t - L.born) / 500));
        var dim = 0.25 + 0.75 * L.left; // dims through its last tenth, with motion or without
        var twinkle = still ? 1 : (1 - (1 - L.left) * 0.45 * (0.5 + 0.5 * Math.sin(t / 130 + L.phase))) * (0.93 + 0.07 * Math.sin(t / 1100 + L.phase));
        return born * dim * twinkle;
      };
      // The threads: lines of one kind joined in the order they were kept, so one visitor's lines make two constellations.
      ctx.globalCompositeOperation = "lighter";
      ["said", "lived"].forEach(function (kind) {
        var prev = null;
        all.forEach(function (L) {
          if (L.kind !== kind) return;
          var p = at(L);
          if (prev) {
            ctx.strokeStyle = "rgba(" + RGB[kind] + "," + (0.16 * Math.min(shown(L), shown(prev.L))) + ")";
            ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(prev.p.x, prev.p.y); ctx.lineTo(p.x, p.y); ctx.stroke();
          }
          prev = { L: L, p: p };
        });
      });
      all.forEach(function (L) {
        var p = at(L), a = shown(L);
        if (a <= 0) return;
        glow(p.x, p.y, RGB[L.kind], a);
        if (hotId === L.id) { // the card under the visitor's hand: which light is its own
          ctx.strokeStyle = "rgba(255,250,240,0.7)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.arc(p.x, p.y, R * 5.5, 0, Math.PI * 2); ctx.stroke();
        }
      });
      for (i = sparks.length - 1; i >= 0; i--) {
        var s = sparks[i]; s.t += 0.03;
        if (s.t >= 1) { sparks.splice(i, 1); continue; }
        if (s.t < 0) continue;
        var e = s.t * s.t * (3 - 2 * s.t);
        ctx.fillStyle = "rgba(" + s.rgb + "," + (0.5 * (1 - s.t * 0.5)) + ")";
        ctx.beginPath(); ctx.arc(s.x0 + (s.x1 - s.x0) * e, s.y0 + (s.y1 - s.y0) * e - Math.sin(e * Math.PI) * 26, 1.4, 0, Math.PI * 2); ctx.fill();
      }
      for (i = dust.length - 1; i >= 0; i--) {
        var d = dust[i]; d.x += d.vx; d.y += d.vy; d.vy -= 0.004; d.vx *= 0.99; d.life -= d.fade;
        if (d.life <= 0 || d.y < -10) { dust.splice(i, 1); continue; } // gone, with nothing left where it was
        ctx.fillStyle = "rgba(" + d.rgb + "," + (0.7 * d.life) + ")";
        ctx.fillRect(d.x, d.y, 1.6, 1.6);
      }
      ctx.globalCompositeOperation = "source-over";
    }
    function frame(t) {
      if (document.hidden) { running = false; return; }
      paint(t);
      window.requestAnimationFrame(frame);
    }
    function wake() { if (!running && !still && !document.hidden) { running = true; window.requestAnimationFrame(frame); } }

    window.addEventListener("resize", size);
    document.addEventListener("visibilitychange", wake);
    size();
    wake();
    return { sync: sync, settle: settle, hot: function (id) { hotId = id; if (still) paint(0); } };
  })();

  // ---- writing ---------------------------------------------------------------------------------------------------
  function picked(name) {
    var el = document.querySelector('input[name="' + name + '"]:checked');
    return el ? el.value : null;
  }
  function ready() {
    var text = lineBox.value.trim(), kind = picked("kind"), life = picked("life");
    var missing = [];
    if (!text) missing.push("a line");
    if (!kind) missing.push("said or lived");
    if (!life) missing.push("when to forget it");
    keepBtn.disabled = missing.length > 0;
    need.textContent = missing.length && (text || kind || life) ? "Still needed: " + missing.join(", ") + "." : "";
    return missing.length === 0;
  }
  function keep() {
    if (!ready()) return;
    var now = Date.now();
    var kind = picked("kind");
    var id = now.toString(36) + "-" + Math.random().toString(36).slice(2, 8);
    var lines = load();
    lines.push({ id: id, text: lineBox.value.trim(), kind: kind, at: now, until: now + LIVES[picked("life")] });
    save(lines);
    var r = keepBtn.getBoundingClientRect();
    lineBox.value = "";
    // The label is asked again for every line: nothing is remembered as a default, and nothing is inferred.
    Array.prototype.forEach.call(document.querySelectorAll('input[name="kind"], input[name="life"]'), function (x) { x.checked = false; });
    ready();
    draw();
    sky.settle(id, kind, r.left + r.width / 2, r.top + r.height / 2);
    lineBox.focus();
  }

  // ---- forgetting ------------------------------------------------------------------------------------------------
  var goneTimer = null;
  function noteGone() {
    gone.hidden = false;
    if (goneTimer) clearTimeout(goneTimer);
    goneTimer = setTimeout(function () { gone.hidden = true; }, GONE_NOTE_MS);
  }
  function sweep() {
    var now = Date.now(), lines = load();
    var left = lines.filter(function (l) { return l.until > now; });
    if (left.length !== lines.length) { save(left); noteGone(); }
    return left;
  }
  function forgetOne(id) {
    save(load().filter(function (l) { return l.id !== id; }));
    draw();
  }

  // ---- showing ---------------------------------------------------------------------------------------------------
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text; // text only, never markup
    return n;
  }
  var newestFirst = function (a, b) { return b.at - a.at; };
  /** What is drawn now: the ids, in order. The list changes only when this does, so a button is never pulled from under a finger. */
  var drawn = null;
  /** Each drawn line's own nodes, by id, for the once-a-second update of its time left, its wick and its fading. */
  var nodes = {};

  function build(l) {
    var li = el("li", "line " + l.kind + " arriving");
    var top = el("div", "line-top");
    top.appendChild(el("span", "label label-" + l.kind, LABELS[l.kind]));
    top.appendChild(el("span", "at", when(l.at)));
    li.appendChild(top);
    li.appendChild(el("p", "text", l.text));
    var bottom = el("div", "line-bottom");
    var left = el("span", "left", "");
    bottom.appendChild(left);
    var b = el("button", "forget-one", "Forget this line");
    b.type = "button";
    b.addEventListener("click", function () { forgetOne(l.id); });
    bottom.appendChild(b);
    li.appendChild(bottom);
    var wick = el("div", "wick"), burn = el("i");
    wick.appendChild(burn);
    li.appendChild(wick);
    li.addEventListener("mouseenter", function () { sky.hot(l.id); });
    li.addEventListener("mouseleave", function () { sky.hot(null); });
    li.addEventListener("focusin", function () { sky.hot(l.id); });
    li.addEventListener("focusout", function () { sky.hot(null); });
    return { li: li, left: left, burn: burn };
  }
  function age(l, now) {
    var n = nodes[l.id];
    if (!n) return;
    var life = l.until - l.at, left = l.until - now;
    var fading = left <= life * FADE_PART;
    n.li.classList.toggle("fading", fading);
    n.li.style.opacity = fading ? String(0.35 + 0.65 * Math.max(0, left / (life * FADE_PART))) : "";
    n.burn.style.width = Math.max(0, Math.min(100, (100 * left) / life)).toFixed(2) + "%";
    var words = fading ? "fading: gone in " + span(left) : "forgets itself in " + span(left);
    if (n.left.textContent !== words) n.left.textContent = words;
  }
  function draw() {
    var now = Date.now();
    var lines = sweep().slice().sort(newestFirst);
    var ids = lines.map(function (l) { return l.id; }).join(" ");
    if (ids !== drawn) {
      drawn = ids;
      var kept = {};
      lines.forEach(function (l) { kept[l.id] = true; });
      // A line that is gone: its card lifts and is taken out. Nothing of it stays on the page.
      Object.keys(nodes).forEach(function (id) {
        if (kept[id]) return;
        var li = nodes[id].li;
        delete nodes[id];
        li.classList.add("going");
        setTimeout(function () { if (li.parentNode) li.parentNode.removeChild(li); }, 820);
      });
      var after = null;
      lines.forEach(function (l) {
        var n = nodes[l.id] || (nodes[l.id] = build(l));
        var ref = after ? after.nextSibling : list.firstChild;
        if (n.li !== ref) list.insertBefore(n.li, ref);
        after = n.li;
      });
      empty.hidden = lines.length > 0;
      if (!outBox.hidden) fillOut(lines);
    }
    lines.forEach(function (l) { age(l, now); });
    sky.sync(lines, now);
    tell(lines, now);
  }
  /** One plain line under the promise: how many are kept, and when the next one goes. */
  function tell(lines, now) {
    var words = "";
    if (lines.length) {
      var next = Math.min.apply(null, lines.map(function (l) { return l.until; }));
      words = lines.length + (lines.length === 1 ? " line kept" : " lines kept") + " \u00b7 the next forgets itself in " + span(next - now);
      if (memoryOnly) words += " \u00b7 this browser would not store them: they last only while this page is open";
    }
    if (stat.textContent !== words) stat.textContent = words;
  }
  function fillOut(lines) {
    out.value = (lines || sweep().slice().sort(newestFirst)).map(function (l) {
      return "[" + LABELS[l.kind] + "] " + new Date(l.at).toLocaleString() + "\n" + l.text;
    }).join("\n\n");
  }

  // ---- wiring ----------------------------------------------------------------------------------------------------
  lineBox.addEventListener("input", ready);
  lineBox.addEventListener("keydown", function (e) { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); keep(); } });
  document.addEventListener("change", function (e) { if (e.target && (e.target.name === "kind" || e.target.name === "life")) ready(); });
  keepBtn.addEventListener("click", keep);
  forgetAll.addEventListener("click", function () {
    if (!window.confirm("Forget every line in this browser? This cannot be undone.")) return;
    save([]);
    try { window.localStorage.removeItem(KEY); } catch (e) { /* nothing was stored */ }
    out.value = "";
    draw(); // every light is released at once
  });
  copyOut.addEventListener("click", function () {
    var open = outBox.hidden;
    outBox.hidden = !open;
    copyOut.setAttribute("aria-expanded", String(open));
    if (open) { fillOut(); out.focus(); out.select(); }
  });
  // Another tab of this same browser changed the notebook: show it as it is.
  window.addEventListener("storage", function (e) { if (e.key === KEY || e.key === null) draw(); });

  draw();
  ready();
  setInterval(draw, 1000);
})();
