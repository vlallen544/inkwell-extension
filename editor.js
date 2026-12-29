(() => {
  const allowedInputTypes = new Set(["text", "search"]);
  const sensitive = /password|passcode|passphrase|one.?time|otp|credit.?card|card.?number|cvc|cvv|security.?code|social.?security|username|api.?key|secret|token/i;

  function findEditor(target) {
    if (!(target instanceof HTMLElement)) return null;
    if (target.matches("textarea, input")) {
      if (target instanceof HTMLInputElement && !allowedInputTypes.has(target.type)) return null;
      const descriptors = [target.name, target.id, target.autocomplete, target.placeholder, target.getAttribute("aria-label")];
      if (target.disabled || target.readOnly || target.closest("[data-inkwell-ignore]") || descriptors.some(value => sensitive.test(value || ""))) return null;
      return target;
    }
    if (!target.isContentEditable) return null;
    let editor = target;
    while (editor.parentElement?.isContentEditable) editor = editor.parentElement;
    if (editor.closest(".monaco-editor, .CodeMirror, .cm-editor, .ace_editor, [data-inkwell-ignore]")) return null;
    if (sensitive.test([editor.id, editor.getAttribute("aria-label"), editor.getAttribute("data-placeholder")].join(" "))) return null;
    return editor;
  }

  const isPlain = editor => editor instanceof HTMLTextAreaElement || editor instanceof HTMLInputElement;
  const blockTags = new Set(["DIV", "P", "LI", "UL", "OL", "BLOCKQUOTE", "PRE", "H1", "H2", "H3", "H4", "H5", "H6", "SECTION", "ARTICLE"]);

  function snapshot(editor) {
    if (isPlain(editor)) return { text: editor.value };

    const segments = [];
    let text = "";
    function newline() {
      if (text && !text.endsWith("\n")) text += "\n";
    }
    function visit(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        if (node.data) {
          segments.push({ node, start: text.length, end: text.length + node.data.length });
          text += node.data;
        }
        return;
      }
      if (!(node instanceof HTMLElement)) return;
      if (node !== editor && (node.hidden || node.getAttribute("aria-hidden") === "true" ||
          node.getAttribute("contenteditable") === "false" || getComputedStyle(node).display === "none")) return;
      if (node.tagName === "BR") {
        text += "\n";
        return;
      }
      const block = node !== editor && blockTags.has(node.tagName);
      if (block) newline();
      for (const child of node.childNodes) visit(child);
      if (block) newline();
    }
    visit(editor);
    // A final block terminator is a DOM boundary, not part of the prose.
    if (text.endsWith("\n") && editor.lastElementChild && blockTags.has(editor.lastElementChild.tagName)) {
      text = text.slice(0, -1);
    }

    function range(start, end) {
      const first = segments.find(segment => segment.start <= start && start < segment.end);
      const last = segments.findLast(segment => segment.start < end && end <= segment.end);
      if (!first || !last) return null;
      const selection = document.createRange();
      selection.setStart(first.node, start - first.start);
      selection.setEnd(last.node, end - last.start);
      for (const protectedNode of editor.querySelectorAll('[contenteditable="false"]')) {
        if (selection.intersectsNode(protectedNode)) return null;
      }
      return selection;
    }
    return { text, range };
  }

  function replace(editor, start, end, original, replacement) {
    const current = snapshot(editor);
    if (current.text.slice(start, end) !== original) throw new Error("The text has changed. Check it again.");
    if (editor instanceof HTMLInputElement && /[\r\n]/.test(replacement)) {
      throw new Error("This field accepts a single line of text.");
    }
    editor.focus({ preventScroll: true });
    if (isPlain(editor)) {
      editor.setSelectionRange(start, end);
      const previous = editor.value;
      const command = replacement ? "insertText" : "delete";
      document.execCommand(command, false, replacement);
      if (editor.value === previous) {
        const value = previous.slice(0, start) + replacement + previous.slice(end);
        const prototype = editor instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype;
        Object.getOwnPropertyDescriptor(prototype, "value").set.call(editor, value);
        editor.setSelectionRange(start + replacement.length, start + replacement.length);
        editor.dispatchEvent(new InputEvent("input", { bubbles: true, composed: true, inputType: "insertReplacementText", data: replacement }));
      }
      return;
    }

    let selection;
    if (start === 0 && end === current.text.length && !editor.querySelector('[contenteditable="false"]')) {
      selection = document.createRange();
      selection.selectNodeContents(editor);
    } else {
      selection = current.range(start, end);
    }
    if (!selection) throw new Error("This edit crosses an unsupported formatting boundary. Edit it manually.");
    const windowSelection = editor.getRootNode().getSelection?.() || window.getSelection();
    windowSelection.removeAllRanges();
    windowSelection.addRange(selection);
    const command = replacement ? "insertText" : "delete";
    if (!document.execCommand(command, false, replacement) && snapshot(editor).text === current.text) {
      throw new Error("This editor did not accept the change.");
    }
  }

  function plainRects(editor, suggestions, mirror) {
    const computed = getComputedStyle(editor);
    const bounds = editor.getBoundingClientRect();
    const scale = editor.offsetWidth ? bounds.width / editor.offsetWidth : 1;
    if (Math.abs(scale - 1) > 0.05) return [];
    const props = [
      "fontFamily", "fontSize", "fontWeight", "fontStyle", "fontStretch", "fontVariant", "lineHeight",
      "letterSpacing", "wordSpacing", "textAlign", "textIndent", "textTransform", "direction", "tabSize",
      "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "borderTopWidth", "borderRightWidth",
      "borderBottomWidth", "borderLeftWidth", "borderStyle", "overflowWrap", "wordBreak"
    ];
    mirror.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;box-sizing:border-box;overflow:hidden;border-color:transparent;";
    for (const prop of props) mirror.style[prop] = computed[prop];
    const horizontalBorder = parseFloat(computed.borderLeftWidth) + parseFloat(computed.borderRightWidth);
    const verticalBorder = parseFloat(computed.borderTopWidth) + parseFloat(computed.borderBottomWidth);
    Object.assign(mirror.style, {
      left: bounds.left + "px", top: bounds.top + "px",
      width: (editor.clientWidth + horizontalBorder) + "px",
      height: (editor.clientHeight + verticalBorder) + "px",
      whiteSpace: editor instanceof HTMLInputElement || editor.wrap === "off" ? "pre" : "pre-wrap"
    });
    mirror.textContent = editor.value + (editor.value.endsWith("\n") ? "\u200b" : "");
    mirror.scrollTop = editor.scrollTop;
    mirror.scrollLeft = editor.scrollLeft;
    return suggestions.flatMap(suggestion => {
      const range = document.createRange();
      range.setStart(mirror.firstChild, suggestion.start);
      range.setEnd(mirror.firstChild, suggestion.end);
      return [...range.getClientRects()].map(rect => ({ rect, suggestion }));
    });
  }

  function getRects(editor, suggestions, mirror) {
    if (!suggestions.length) return [];
    if (isPlain(editor)) return plainRects(editor, suggestions, mirror);
    const current = snapshot(editor);
    return suggestions.flatMap(suggestion => {
      const range = current.range(suggestion.start, suggestion.end);
      return range ? [...range.getClientRects()].map(rect => ({ rect, suggestion })) : [];
    });
  }

  globalThis.InkwellEditor = { findEditor, snapshot, replace, getRects, isPlain };
})();
