export const categories = ["grammar", "spelling", "punctuation", "clarity", "style"];
export const maxLength = 12000;

/** Anchor each model suggestion to the exact source text before it can be applied. */
export function resolveSuggestions(text, suggestions) {
  if (!Array.isArray(suggestions)) throw new Error("Gemini returned an invalid suggestion list.");
  const resolved = [];
  for (const suggestion of suggestions.slice(0, 50)) {
    if (!suggestion || typeof suggestion !== "object") continue;
    const { original, replacement, occurrence, category, explanation } = suggestion;
    if (
      typeof original !== "string" || !original || typeof replacement !== "string" ||
      original === replacement || !Number.isInteger(occurrence) || occurrence < 0 ||
      occurrence > 100 || !categories.includes(category) || typeof explanation !== "string"
    ) continue;

    let start = -1;
    let from = 0;
    for (let index = 0; index <= occurrence; index++) {
      start = text.indexOf(original, from);
      if (start === -1) break;
      from = start + original.length;
    }
    if (start === -1) continue;
    resolved.push({ original, replacement, category, explanation, start, end: start + original.length });
  }

  resolved.sort((a, b) => a.start - b.start || a.end - b.end);
  const result = [];
  for (const suggestion of resolved) {
    if (result.length && suggestion.start < result.at(-1).end) continue;
    result.push(suggestion);
  }
  return result;
}

export function applySuggestions(text, suggestions) {
  let result = text;
  const sorted = [...suggestions].sort((a, b) => b.start - a.start);
  let boundary = text.length;
  for (const suggestion of sorted) {
    const { start, end, original, replacement } = suggestion;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 ||
        end > boundary || end <= start || text.slice(start, end) !== original) {
      throw new Error("The writing has changed. Check it again before applying edits.");
    }
    result = result.slice(0, start) + replacement + result.slice(end);
    boundary = start;
  }
  return result;
}
