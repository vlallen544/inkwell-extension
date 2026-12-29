# Inkwell

A Chromium browser extension for AI-assisted writing powered by your own Gemini API key. Inkwell reviews writing in text fields, textareas, and standard rich-text editors.

## Install locally

1. Open `chrome://extensions` in Chromium, Chrome, Brave, or a compatible browser.
2. Enable **Developer mode** and click **Load unpacked**.
3. Select this directory, `inkwell-extension`.
4. Open Inkwell from the browser toolbar. Enter your key from [Google AI Studio](https://aistudio.google.com/apikey), save the settings, and click **Test connection**.
5. Reload any webpages that were already open when the extension was installed.

No package installation, build step, or separate server is required.

## Use

- Focus a supported writing field and click the floating Inkwell icon or press **Alt + Shift + I**.
- Review grammar, spelling, punctuation, clarity, and style. Colored underlines indicate the affected text.
- Apply individual suggestions, apply all, or dismiss a suggestion.
- Use **Rewrite** to preview a polished, professional, friendly, or concise version of the current text.
- Enable **Check as I type** for automatic reviewing after a typing pause. Manual checking is enabled by default.
- Pause assistance globally or for individual websites in the toolbar settings.

The first version supports ordinary HTML text inputs, textareas, and contenteditable elements. Editors that render their text using canvas or otherwise hide the editable DOM (such as Google Docs) require their own integration. Browser-internal pages and protected fields are excluded from writing assistance. Gemini requests support passages of up to 12,000 characters.

## Gemini and data

The API key is saved in trusted extension-local storage. The extension service worker sends text directly to Google's Gemini API when you request a check, generate a rewrite, or enable automatic checking. No additional backend is required. Text analysis and rewrites may count toward your Gemini API quota.

The default model is `gemini-3.5-flash-lite`. You can change the model ID in settings if a different Gemini text model is available to your API key.

API references: [Gemini models](https://ai.google.dev/gemini-api/docs/models), [structured responses](https://ai.google.dev/gemini-api/docs/structured-output), and [generateContent](https://ai.google.dev/api/generate-content).

## Development

- `core/gemini.js` contains the browser-independent REST client, editing prompts, and response schemas.
- `core/suggestions.js` anchors edits against exact text and provides a pure function to apply them.
- `background.js` handles extension messaging and API-key access.
- `editor.js` works with HTML editing surfaces.
- `content.js` renders the in-page assistant.
- `settings.html`, `settings.css`, and `settings.js` provide the toolbar popup and options screen.

The writing core can be imported into a future Node.js or desktop application without depending on Chromium extension APIs.

Run `npm run check` to check JavaScript syntax. Reload the extension from the browser extensions page after modifying it.
