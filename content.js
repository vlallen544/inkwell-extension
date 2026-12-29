(() => {
  const { findEditor, snapshot, replace, getRects } = globalThis.InkwellEditor;
  const topHost = (() => {
    try {
      const ancestors = location.ancestorOrigins;
      return ancestors.length ? new URL(ancestors[ancestors.length - 1]).hostname : location.hostname;
    } catch { return location.hostname; }
  })();
  const labels = { grammar: "Grammar", spelling: "Spelling", punctuation: "Punctuation", clarity: "Clarity", style: "Style" };
  const modes = { polish: "Polish", professional: "Professional", friendly: "Friendly", concise: "Concise" };
  let settings = { enabled: false, autoCheck: false, configured: false };
  let editor = null;
  let current = null;
  let open = false;
  let tab = "review";
  let mode = "polish";
  let timer;
  let generation = 0;
  let applying = false;
  let composing = false;
  let positionFrame;

  const host = document.createElement("div");
  host.setAttribute("data-inkwell", "");
  // Isolate the assistant from page styles and normal document layout.
  host.style.cssText = "all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;display:block!important;";
  const shadow = host.attachShadow({ mode: "closed" });
  shadow.innerHTML = `
    <style>
      :host{color-scheme:light;font-family:Inter,system-ui,-apple-system,sans-serif;font-size:13px}
      *,*::before,*::after{box-sizing:border-box}
      button{font:inherit;cursor:pointer;border:0}
      button:focus-visible{outline:2px solid #8c7cff;outline-offset:3px}
      button:disabled{opacity:.55;cursor:default}
      [hidden]{display:none!important}
      .badge{position:fixed;pointer-events:auto;display:flex;align-items:center;gap:5px;justify-content:center;min-width:35px;height:32px;font-family:Inter,system-ui,-apple-system,sans-serif;padding:0 8px;border:1px solid #ddd9f2;border-radius:10px;background:#fff;color:#5c48b9;box-shadow:0 2px 8px #29223a24;font-weight:750;transition:background .15s}
      .badge:hover{background:#f0ebff}
      .brand{font-family:Georgia,serif;font-weight:bold;font-style:italic;font-size:25px;line-height:1;display:grid;place-items:center}
      .badge .brand{font-size:23px}
      .badge.busy .brand{animation:pulse 1s ease-in-out infinite}
      .badge .count{font-size:11px;min-width:12px;text-align:center;color:#fff;background:#7158d8;border-radius:8px;padding:2px 4px}
      .panel{position:fixed;width:min(360px,calc(100vw - 16px));pointer-events:auto;display:flex;flex-direction:column;background:#fff;color:#242135;border:1px solid #e6e2ee;border-radius:16px;box-shadow:0 14px 44px #29213b35;overflow:hidden;max-height:min(590px,calc(100vh - 16px));font-family:Inter,system-ui,-apple-system,sans-serif;font-size:13px;line-height:1.45}
      .head{display:flex;align-items:center;gap:9px;padding:15px 15px 9px}
      .logo{width:35px;height:35px;background:#6b55cb;color:#fff;border-radius:11px}
      .head-title{flex:1;font-size:16px;font-weight:750;letter-spacing:-.35px}
      .head-title small{display:block;color:#858092;font-size:10px;font-weight:550;letter-spacing:.15px}
      .icon{display:grid;place-items:center;background:transparent;color:#777184;border-radius:7px;width:29px;height:29px;font-size:18px}
      .icon:hover{background:#f1eef6;color:#493b83}
      .tabs{display:flex;padding:5px 14px 0;gap:3px;border-bottom:1px solid #ece9f1}
      .tab{background:transparent;color:#827d91;padding:10px 13px;border-bottom:2px solid transparent;font-weight:650}
      .tab.active{color:#6046bf;border-color:#7158d8}
      .body{padding:13px;overflow:auto;min-height:80px;overscroll-behavior:contain}
      .bar{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}
      .bar strong{font-size:14px}
      .primary,.secondary{border-radius:8px;padding:8px 11px;font-size:12px;font-weight:650;white-space:nowrap}
      .primary{background:#6b55cb;color:#fff}
      .primary:hover{background:#5741b5}
      .secondary{color:#6652bb;background:#f1edff}
      .secondary:hover{background:#e8e0ff}
      .muted{color:#797486;font-size:12px}
      .tone{display:flex;align-items:center;gap:6px;padding:8px 10px;background:#f6f4fb;color:#625584;border-radius:8px;margin-bottom:12px;font-size:12px}
      .card{padding:12px;border:1px solid #e8e4ee;border-radius:10px;margin-bottom:9px;overflow-wrap:anywhere}
      .card-top{display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:750;text-transform:uppercase;letter-spacing:.7px}
      .card-top .icon{width:23px;height:23px;font-size:16px}
      .grammar,.spelling,.punctuation{color:#bb415a}
      .clarity{color:#2469b2}
      .style{color:#8c58bd}
      .change{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin:8px 0;font-size:14px;font-weight:650;white-space:pre-wrap}
      .old{color:#ad5360;text-decoration:line-through}
      .new{color:#27815f;background:#e9f7ef;border-radius:4px;padding:1px 4px}
      .arrow{color:#aaa1b8;font-weight:400}
      .explanation{color:#696478;font-size:12px;margin:8px 0 11px}
      .empty{display:flex;flex-direction:column;align-items:center;text-align:center;padding:20px 8px 17px;gap:9px}
      .empty-symbol{font-size:25px;color:#7059d3;background:#f0ebff;border-radius:14px;width:46px;height:46px;display:grid;place-items:center}
      .empty strong{font-size:15px;letter-spacing:-.2px}
      .empty .muted{max-width:240px}
      .error{padding:11px;border-radius:9px;color:#a23c50;background:#fff1f3;margin-bottom:10px;font-size:12px}
      .segmented{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:11px 0}
      .mode{padding:9px;background:#f7f6fa;color:#5d566c;border:1px solid #e8e5ed;border-radius:8px;font-weight:600}
      .mode.active{border-color:#8b75df;color:#6046bf;background:#f1edff}
      .preview{white-space:pre-wrap;overflow-wrap:anywhere;background:#f7f6fa;padding:12px;border:1px solid #ece8f2;border-radius:9px;margin:12px 0}
      .footer{border-top:1px solid #eeeaf3;font-size:10px;color:#92899f;padding:8px 14px;display:flex;justify-content:space-between;gap:8px}
      .marks{position:fixed;inset:0;pointer-events:none;overflow:hidden}
      .mark{position:fixed;height:3px;border-radius:2px;opacity:.88}
      @keyframes pulse{50%{opacity:.3}}
    </style>
    <div class="marks"></div>
    <div class="mirror" aria-hidden="true"></div>
    <button class="badge" type="button" aria-label="Open Inkwell writing assistant" hidden><span class="brand">i</span><span class="count" hidden></span></button>
    <section class="panel" aria-label="Inkwell writing assistant" hidden>
      <div class="head"><span class="logo brand">i</span><div class="head-title">Inkwell<small>Writing assistant</small></div><button class="icon settings" aria-label="Settings" title="Settings">⚙︎</button><button class="icon close" aria-label="Close" title="Close">×</button></div>
      <div class="tabs"><button class="tab active" data-tab="review">Review</button><button class="tab" data-tab="rewrite">Rewrite</button></div>
      <div class="body" aria-live="polite"></div>
      <div class="footer"><span>Powered by Gemini</span><span>Alt + Shift + I</span></div>
    </section>`;

  const badge = shadow.querySelector(".badge");
  const count = shadow.querySelector(".count");
  const panel = shadow.querySelector(".panel");
  const body = shadow.querySelector(".body");
  const marks = shadow.querySelector(".marks");
  const mirror = shadow.querySelector(".mirror");
  function mount() {
    if (!host.isConnected) document.documentElement.append(host);
  }

  async function send(type, extra = {}) {
    const response = await chrome.runtime.sendMessage({ type, topHost, ...extra });
    if (!response?.ok) throw new Error(response?.error || "Inkwell could not complete the request.");
    return response;
  }

  async function refreshSettings() {
    try {
      const updated = await send("settings");
      const changed = updated.enabled !== settings.enabled || updated.configured !== settings.configured;
      settings = updated;
      if (changed) {
        reset();
        if (settings.enabled) activate(findEditor(document.activeElement));
      }
      if (!settings.autoCheck) clearTimeout(timer);
      render();
    } catch {
      hide();
    }
  }

  function blank(text) {
    return { text, suggestions: [], checked: false, tone: "", busy: "", error: "", rewrite: null };
  }

  function reset() {
    generation++;
    clearTimeout(timer);
    current = editor ? blank(snapshot(editor).text) : null;
  }

  function hide() {
    generation++;
    clearTimeout(timer);
    editor = null;
    current = null;
    open = false;
    badge.hidden = true;
    panel.hidden = true;
    marks.replaceChildren();
  }

  function activate(target) {
    if (!target || !settings.enabled) return;
    if (target !== editor) {
      editor = target;
      open = false;
      tab = "review";
      reset();
    }
    mount();
    render();
  }

  function onInput(event) {
    if (applying) return;
    const target = findEditor(event.composedPath()[0]);
    if (!target || !settings.enabled) return;
    activate(target);
    const text = snapshot(editor).text;
    if (text === current.text) return;
    reset();
    render();
    if (settings.autoCheck && settings.configured && event.isTrusted && !composing && !event.isComposing && text.trim().length >= 3) {
      timer = setTimeout(() => runReview(), 1600);
    }
  }

  function syncText() {
    const text = snapshot(editor).text;
    if (current.text !== text) reset();
    return text;
  }

  async function runReview() {
    if (!editor || !settings.enabled || !settings.configured) return;
    clearTimeout(timer);
    const text = syncText();
    if (!text.trim() || current.busy) return;
    if (text.length > 12000) {
      current.error = "Check a passage of up to 12,000 characters.";
      render();
      return;
    }
    const request = ++generation;
    current.busy = "review";
    current.error = "";
    render();
    try {
      const result = await send("review", { text });
      if (request !== generation || !editor || snapshot(editor).text !== text) return;
      Object.assign(current, { suggestions: result.suggestions, tone: result.tone, checked: true });
    } catch (error) {
      if (request === generation) current.error = error.message;
    } finally {
      if (request === generation && current) {
        current.busy = "";
        render();
      }
    }
  }

  async function runRewrite() {
    if (!editor || !settings.enabled || !settings.configured) return;
    const text = syncText();
    if (!text.trim() || current.busy) return;
    clearTimeout(timer);
    const request = ++generation;
    current.busy = "rewrite";
    current.error = "";
    current.rewrite = null;
    render();
    try {
      const result = await send("rewrite", { text, mode });
      if (request !== generation || !editor || snapshot(editor).text !== text) return;
      current.rewrite = result.text;
    } catch (error) {
      if (request === generation) current.error = error.message;
    } finally {
      if (request === generation && current) {
        current.busy = "";
        render();
      }
    }
  }

  function apply(edits, isRewrite = false) {
    if (!editor || !current || current.busy) return;
    const source = current.text;
    if (snapshot(editor).text !== source) {
      reset();
      current.error = "Your writing changed. Check it again before applying suggestions.";
      render();
      return;
    }
    const sorted = [...edits].sort((a, b) => b.start - a.start);
    let expected = source;
    applying = true;
    try {
      for (const edit of sorted) {
        replace(editor, edit.start, edit.end, edit.original, edit.replacement);
        expected = expected.slice(0, edit.start) + edit.replacement + expected.slice(edit.end);
        if (snapshot(editor).text !== expected) throw new Error("The editor changed the text. Review it and check again.");
      }
      const remaining = current.suggestions.filter(suggestion => !edits.includes(suggestion));
      const checked = current.checked && !isRewrite;
      const tone = isRewrite ? "" : current.tone;
      reset();
      current.checked = checked;
      current.tone = tone;
      current.suggestions = remaining.flatMap(suggestion => {
        if (edits.some(edit => edit.start < suggestion.end && edit.end > suggestion.start)) return [];
        const shift = edits.reduce((sum, edit) => sum + (edit.end <= suggestion.start ? edit.replacement.length - edit.original.length : 0), 0);
        return [{ ...suggestion, start: suggestion.start + shift, end: suggestion.end + shift }];
      });
    } catch (error) {
      reset();
      current.error = error.message;
    } finally {
      applying = false;
      render();
    }
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(label, className, action, disabled = false) {
    const node = element("button", className, label);
    node.type = "button";
    node.disabled = disabled;
    node.addEventListener("click", event => { if (event.isTrusted) action(); });
    return node;
  }

  function empty(symbol, title, detail, action) {
    const node = element("div", "empty");
    node.append(element("div", "empty-symbol", symbol), element("strong", "", title), element("div", "muted", detail));
    if (action) node.append(action);
    body.append(node);
  }

  function renderReview() {
    const total = current.suggestions.length;
    const bar = element("div", "bar");
    bar.append(element("strong", "", current.busy === "review" ? "Checking your writing…" : current.checked ? `${total} suggestion${total === 1 ? "" : "s"}` : "Review your writing"));
    bar.append(button(current.checked ? "Check again" : "Check text", "secondary", runReview, Boolean(current.busy)));
    body.append(bar);
    if (current.tone) body.append(element("div", "tone", "✦  Tone · " + current.tone));
    if (total > 1) {
      const all = button("Apply all suggestions", "primary", () => apply(current.suggestions), Boolean(current.busy));
      all.style.width = "100%";
      all.style.marginBottom = "12px";
      body.append(all);
    }
    for (const suggestion of current.suggestions) {
      const card = element("article", "card");
      const top = element("div", "card-top");
      const dismiss = button("×", "icon", () => {
        current.suggestions = current.suggestions.filter(item => item !== suggestion);
        render();
      }, Boolean(current.busy));
      dismiss.setAttribute("aria-label", "Dismiss suggestion");
      top.append(element("span", suggestion.category, labels[suggestion.category]), dismiss);
      const change = element("div", "change");
      change.append(element("span", "old", suggestion.original), element("span", "arrow", "→"), element("span", "new", suggestion.replacement || "Remove"));
      card.append(top, change, element("p", "explanation", suggestion.explanation), button("Apply", "primary", () => apply([suggestion]), Boolean(current.busy)));
      body.append(card);
    }
    if (!total) {
      if (current.busy === "review") empty("✦", "Looking for improvements", "Gemini is reviewing grammar, spelling and clarity.");
      else if (current.checked) empty("✓", "You're all set", "No outstanding suggestions for this passage.");
      else empty("✦", "Write with confidence", "Get precise grammar, spelling and clarity suggestions for this field.");
    }
  }

  function renderRewrite() {
    body.append(element("strong", "", "Choose a writing style"));
    const choices = element("div", "segmented");
    for (const [key, label] of Object.entries(modes)) {
      choices.append(button(label, "mode" + (key === mode ? " active" : ""), () => {
        mode = key;
        current.rewrite = null;
        render();
      }, Boolean(current.busy)));
    }
    body.append(choices);
    const generate = button(current.busy === "rewrite" ? "Rewriting…" : "Generate rewrite", "primary", runRewrite, Boolean(current.busy));
    generate.style.width = "100%";
    body.append(generate);
    if (current.rewrite !== null) {
      body.append(element("div", "preview", current.rewrite));
      const applyButton = button("Replace text", "primary", () => apply([{ start: 0, end: current.text.length, original: current.text, replacement: current.rewrite }], true), current.rewrite === current.text);
      applyButton.style.width = "100%";
      body.append(applyButton);
    } else {
      const hint = element("p", "muted", "Preview a version of your text in the selected tone before replacing it.");
      hint.style.marginBottom = "0";
      body.append(hint);
    }
  }

  function render() {
    if (!editor?.isConnected || !settings.enabled) {
      hide();
      return;
    }
    badge.hidden = false;
    badge.classList.toggle("busy", Boolean(current.busy));
    count.hidden = !current.checked && !current.busy;
    count.textContent = current.busy ? "…" : current.suggestions.length || "✓";
    badge.setAttribute("aria-label", current.checked ? `Inkwell, ${current.suggestions.length} suggestions` : "Open Inkwell writing assistant");
    panel.hidden = !open;
    if (open) {
      for (const tabButton of shadow.querySelectorAll(".tab")) tabButton.classList.toggle("active", tabButton.dataset.tab === tab);
      const scroll = body.scrollTop;
      body.replaceChildren();
      if (!settings.configured) {
        empty("⚙", "Connect Gemini", "Add your Gemini API key to get writing suggestions.", button("Open settings", "primary", () => send("openSettings")));
      } else if (!current.text.trim()) {
        empty("i", "Start writing", "Enter some text in this field to get suggestions.");
      } else {
        if (current.error) body.append(element("div", "error", current.error));
        if (tab === "review") renderReview();
        else renderRewrite();
      }
      body.scrollTop = scroll;
    }
    schedulePosition();
  }

  function togglePanel() {
    if (!editor) return;
    syncText();
    open = !open;
    render();
    if (open && settings.configured && !current.checked && !current.busy && current.text.trim()) runReview();
  }

  function position() {
    positionFrame = undefined;
    if (!editor?.isConnected || !settings.enabled) {
      hide();
      return;
    }
    if (snapshot(editor).text !== current.text) {
      reset();
      render();
      return;
    }
    const rect = editor.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom <= 0 || rect.top >= innerHeight || rect.right <= 0 || rect.left >= innerWidth) {
      badge.hidden = true;
      panel.hidden = true;
      marks.replaceChildren();
      return;
    }
    badge.hidden = false;
    panel.hidden = !open;
    const bx = Math.max(4, Math.min(innerWidth - badge.offsetWidth - 4, rect.right - badge.offsetWidth - 4));
    const by = Math.max(4, Math.min(innerHeight - 36, rect.bottom - 36));
    badge.style.left = bx + "px";
    badge.style.top = by + "px";
    if (open) {
      panel.style.maxHeight = "min(590px, calc(100vh - 16px))";
      const { width, height } = panel.getBoundingClientRect();
      const rightSpace = innerWidth - rect.right - 16;
      const leftSpace = rect.left - 16;
      const belowSpace = innerHeight - rect.bottom - 16;
      const aboveSpace = rect.top - 16;
      const aligned = Math.max(8, Math.min(innerWidth - width - 8, bx + badge.offsetWidth - width));
      let left = aligned;
      let top = 8;
      if (rightSpace >= width || leftSpace >= width) {
        left = rightSpace >= width ? rect.right + 8 : rect.left - width - 8;
        top = Math.max(8, Math.min(innerHeight - height - 8, rect.top));
      } else if (Math.max(belowSpace, aboveSpace) >= Math.min(320, height)) {
        const below = belowSpace >= Math.min(320, height);
        const available = below ? belowSpace : aboveSpace;
        const panelHeight = Math.min(height, available);
        panel.style.maxHeight = panelHeight + "px";
        top = below ? rect.bottom + 8 : rect.top - panelHeight - 8;
      } else {
        top = Math.max(8, Math.min(innerHeight - height - 8, rect.top));
      }
      panel.style.left = left + "px";
      panel.style.top = top + "px";
    }
    marks.replaceChildren();
    if (!current.suggestions.length) return;
    const colors = { grammar: "#db5571", spelling: "#db5571", punctuation: "#db5571", clarity: "#4389e0", style: "#a46ad7" };
    for (const mark of getRects(editor, current.suggestions, mirror)) {
      const left = Math.max(rect.left, mark.rect.left, 0);
      const right = Math.min(rect.right, mark.rect.right, innerWidth);
      const y = mark.rect.bottom - 1;
      if (right <= left || y < rect.top || y > rect.bottom || y < 0 || y > innerHeight) continue;
      const line = element("div", "mark");
      Object.assign(line.style, { left: left + "px", top: y + "px", width: (right - left) + "px", background: colors[mark.suggestion.category] });
      marks.append(line);
    }
  }

  function schedulePosition() {
    if (editor && positionFrame === undefined) positionFrame = requestAnimationFrame(position);
  }

  badge.addEventListener("click", event => { if (event.isTrusted) togglePanel(); });
  shadow.querySelector(".close").addEventListener("click", () => { open = false; render(); });
  shadow.querySelector(".settings").addEventListener("click", () => send("openSettings").catch(() => {}));
  for (const tabButton of shadow.querySelectorAll(".tab")) {
    tabButton.addEventListener("click", () => { tab = tabButton.dataset.tab; render(); });
  }
  document.addEventListener("focusin", event => {
    if (event.target === host) return;
    const target = findEditor(event.composedPath()[0]);
    if (target) activate(target);
    else if (!applying) hide();
  }, true);
  document.addEventListener("pointerdown", event => {
    if (event.target === host) return;
    const target = findEditor(event.composedPath()[0]);
    if (target) activate(target);
    else if (!editor?.contains(event.target)) hide();
  }, true);
  document.addEventListener("input", onInput, true);
  document.addEventListener("compositionstart", () => { composing = true; clearTimeout(timer); }, true);
  document.addEventListener("compositionend", event => {
    composing = false;
    onInput(event);
    if (event.isTrusted && editor && findEditor(event.composedPath()[0]) === editor && settings.autoCheck && settings.configured && current?.text.trim().length >= 3) {
      clearTimeout(timer);
      timer = setTimeout(runReview, 1600);
    }
  }, true);
  document.addEventListener("keydown", event => {
    if (event.altKey && event.shiftKey && event.code === "KeyI" && editor) {
      event.preventDefault();
      togglePanel();
    } else if (event.key === "Escape" && open) {
      open = false;
      render();
      editor?.focus({ preventScroll: true });
    }
  }, true);
  document.addEventListener("scroll", schedulePosition, true);
  window.addEventListener("resize", schedulePosition);
  new ResizeObserver(schedulePosition).observe(document.documentElement);
  chrome.runtime.onMessage.addListener(message => {
    if (message?.type === "refreshSettings") refreshSettings();
  });
  refreshSettings();
})();
