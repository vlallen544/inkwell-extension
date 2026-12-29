<div align="center">
  <img src="icons/icon128.png" alt="Inkwell logo" width="84">

  <h1>Inkwell</h1>

  <p><strong>Write well, wherever you write.</strong></p>

  <p>A Gemini-powered writing assistant for your browser, with inline grammar corrections, writing feedback, and AI rewrites using your own API key.</p>

  <p>
    <img src="https://img.shields.io/badge/Chromium-Manifest_V3-6B55CB?style=flat-square" alt="Chromium Manifest V3">
    <img src="https://img.shields.io/badge/AI-Google_Gemini-4285F4?style=flat-square" alt="Google Gemini">
    <img src="https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript ES modules">
    <img src="https://img.shields.io/badge/Installation-Load_Unpacked-27815F?style=flat-square" alt="Load unpacked">
  </p>

  <p>
    <a href="#quick-start">Install</a> ·
    <a href="#features">Features</a> ·
    <a href="#how-it-works">How it works</a> ·
    <a href="#roadmap">Roadmap</a>
  </p>
</div>

<img src="docs/images/review.png" alt="Inkwell reviewing an email draft, with underlined spelling and grammar issues and two correction cards" width="100%">

<sub>Inkwell reviewing a sample email in Chromium. The screenshots in this README use demonstration Gemini responses.</sub>

## Overview

Inkwell brings AI-assisted editing directly into the browser. Focus a text field, review targeted suggestions, and decide which changes to accept without leaving the page. It uses the Gemini API for language understanding and keeps the writing engine independent of the browser-specific interface, so the same core can support future desktop integrations.

## Features

| Feature | What it does |
| --- | --- |
| Grammar & spelling | Identifies common grammatical errors, misspellings, and punctuation issues. |
| Clarity & style | Offers targeted improvements while preserving the author's meaning and voice. |
| Inline highlights | Marks the affected text with colored underlines in supported writing fields. |
| Review & apply | Explains each suggestion. Accept, dismiss, or apply the outstanding corrections together. |
| Tone analysis | Provides a short description of the passage's current tone. |
| AI rewriting | Preview a polished, professional, friendly, or concise version before replacing the text. |
| Automatic review | Optionally checks writing after a pause in typing. |
| Per-site controls | Pause Inkwell globally or on specific websites. |
| Bring your own key | Configure your Gemini API key and model in the extension settings. |

### Change the tone of a message

In the **Rewrite** tab, choose a writing style, generate a preview, and replace the original text when you're happy with the result.

<img src="docs/images/rewrite.png" alt="Inkwell displaying a professional rewrite of the email with a preview and Replace text button" width="100%">

## Quick start

### 1. Download the extension

Clone this repository using Git.

```bash
git clone https://github.com/vlallen544/inkwell-extension.git
cd inkwell-extension
```

You can also select **Code → Download ZIP** on GitHub and extract it.

### 2. Load Inkwell into your browser

1. Open `chrome://extensions` in Chrome or Chromium. Brave users can open `brave://extensions`.
2. Turn on **Developer mode**.
3. Select **Load unpacked**.
4. Choose the extracted or cloned `inkwell-extension` directory, which contains `manifest.json`.
5. Pin Inkwell from the browser's extensions menu and reload any webpages already open.

There is no dependency installation, build step, or separate backend.

### 3. Connect Gemini

<table>
  <tr>
    <td valign="top" width="58%">
      <ol>
        <li>Visit <a href="https://aistudio.google.com/apikey">Google AI Studio</a> and create or copy your Gemini API key.</li>
        <li>Open Inkwell from the browser toolbar.</li>
        <li>Paste your key into the API key field.</li>
        <li>Choose a Gemini model available to your key. The default is <code>gemini-3.5-flash-lite</code>.</li>
        <li>Click <strong>Save settings</strong>, then <strong>Test connection</strong>.</li>
      </ol>
      <p>Enable <strong>Check as I type</strong> to request suggestions automatically. Manual checking is enabled by default.</p>
    </td>
    <td valign="top" width="42%">
      <img src="docs/images/settings.png" alt="Inkwell settings with API key, Gemini model, connection test, and writing preferences">
    </td>
  </tr>
</table>

### 4. Start writing

- Click a supported text field or rich-text editor.
- Open the floating Inkwell button or press <kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>I</kbd>.
- Accept or dismiss the suggestions in the **Review** tab.
- Switch to **Rewrite** for a complete text preview.

## Compatibility

| Surface | Availability |
| --- | --- |
| Standard text inputs and textareas | Supported |
| Standard HTML contenteditable rich-text editors | Supported |
| Chromium-based browsers that support Manifest V3 | Supported |
| Canvas-based editors, including Google Docs | Requires a dedicated integration |
| Desktop / native applications | Planned |
| Password fields, sensitive fields, browser-internal pages | Excluded |

Inkwell currently accepts passages of up to 12,000 characters per Gemini request.

## Privacy and API usage

- Your Gemini API key is stored locally in trusted extension storage and accessed by the extension's service worker.
- Writing is sent directly to Google's Gemini API when you run a review or rewrite, or when you enable automatic checking.
- Manual checking is the default. You can pause assistance on any supported website.
- Gemini requests may count toward your API quota or incur charges according to your Google AI account and model.

Inkwell has no account system, analytics service, or separate application backend.

## How it works

```mermaid
flowchart LR
    A["Web page editor"] --> B["Inkwell content script"]
    B --> C["Extension service worker"]
    C --> D["Reusable Gemini client"]
    D --> E["Google Gemini API"]
    E --> D
    D --> F["Exact-text suggestion anchoring"]
    F --> C
    C --> B
    B --> G["Review cards and inline highlights"]
```

The model returns structured suggestions with exact source text, a replacement, a category, and a short explanation. Inkwell anchors those suggestions against the original text before displaying them. It checks that the source text still matches before applying an edit.

## Project structure

```text
inkwell-extension/
├── core/
│   ├── gemini.js          # Gemini client, prompts, and response schemas
│   └── suggestions.js    # Exact-text edit anchoring and application
├── docs/images/          # README screenshots
├── icons/                # Extension icons
├── manifest.json         # Manifest V3 configuration
├── background.js         # Service worker and API-key handling
├── editor.js             # Text field and rich-text editing adapters
├── content.js            # Floating assistant, review, and rewrite interface
├── settings.html         # Toolbar popup and options page
├── settings.css          # Settings interface styles
└── settings.js           # Gemini connection and preferences
```

### Develop locally

The extension uses JavaScript, HTML, and CSS and does not require third-party runtime packages. After cloning, load it unpacked into Chromium as described above. Run the syntax checks with Node.js and npm.

```bash
npm run check
```

Reload Inkwell from the browser's extensions page and refresh the test webpage after changing the code.

The Chromium interaction flow has been tested with simulated Gemini responses, including inline highlights, individual and bulk corrections, rich-text formatting, rewrite previews, automatic checks, and global pause. Use your own Gemini API key to verify a live connection.

## Roadmap

- [x] Chromium browser extension
- [x] Gemini API integration with configurable model and API key
- [x] Inline writing suggestions and tone-aware rewriting
- [x] Optional automatic review and site controls
- [ ] Improve compatibility with specialized editors
- [ ] Create a native desktop writing assistant using the existing Gemini core
- [ ] Explore system-wide writing assistance for Linux applications

## Reference

- [Gemini API documentation](https://ai.google.dev/gemini-api/docs)
- [Gemini models](https://ai.google.dev/gemini-api/docs/models)
- [Structured responses](https://ai.google.dev/gemini-api/docs/structured-output)

## Feedback

Found an issue or have an idea for Inkwell? [Open an issue](https://github.com/vlallen544/inkwell-extension/issues/new) describing your browser, the type of editor you were using, and the behavior you observed.
