<div align="center">

<img src="icons/icon128.png" alt="" width="72" height="72" />

<h1>Website Checker</h1>

<p>
  <strong>Reload until the page changes. Then you'll hear it.</strong><br />
  A tiny Manifest V3 extension that watches any page, reloads on your schedule, and alerts you the moment the text you're waiting for appears — or disappears.
</p>

<p>
  <a href="#-install-in-1-minute"><b>▸ Install</b></a> ·
  <a href="#-how-to-use-it">How to use</a> ·
  <a href="#-options">Options</a> ·
  <a href="#-permissions">Permissions</a> ·
  <a href="#-how-it-works">How it works</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Chrome%20·%20Brave%20·%20Edge-116%2B-4285F4?logo=googlechrome&logoColor=white" alt="Chrome, Brave and Edge 116+" />
  <img src="https://img.shields.io/badge/Manifest-V3-8b5cf6" alt="Manifest V3" />
  <img src="https://img.shields.io/badge/build%20step-none-2ea44f" alt="No build step" />
  <img src="https://img.shields.io/badge/external%20requests-none-2ea44f" alt="No external requests" />
</p>

<p>
  <img src="assets/readme-popup.png" alt="Website Checker popup configured to watch the Lisbon consulate page every 30 seconds" width="420" />
  <br />
  <sub><i>Configure once, close the popup, get on with your day.</i></sub>
</p>

</div>

---

## ⏳ Built for the page that never changes

Originally written to catch cancelled visa appointments at the Brazilian consulate in Lisbon — the kind of page where slots appear for a few minutes and vanish again.

Doing that by hand means refreshing 400 times a day. Doing it with a generic monitor means granting a third-party service access to the page, or getting an email twelve hours late.

**This does one thing:** reload, check the text, alert you. Locally, with no server in the middle.

## ✅ What it does

| | |
|---|---|
| **Wait for text to appear or disappear** | The original case: stop when “no slots available” is gone. The opposite works too. |
| **Configurable interval** | 3 seconds to 24 hours, with optional random jitter so reloads don't hit the site at a fixed rhythm. |
| **Session-expiry detection** | If the “please log in” text shows up, reloading stops and you are alerted instead. |
| **Loud alert sound** | Bundled cash sound with a 0–300% volume control, played through an offscreen document so it works in a background tab. |
| **Desktop notification** | The system tells you even when the browser is behind everything else. |
| **On-page countdown** | A floating pill shows the next reload and a stop button — no need to open the popup. |
| **Per-site permission** | Access is requested only for the site you watch, when you press start. Nothing at install time. |

## 🚀 Install in 1 minute

Requires Chrome (or a Chromium browser) 116+.

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome, Edge or Brave.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select this folder.

## 🎯 How to use it

1. Open the page you want to monitor and keep the tab open.
2. Click the Website Checker icon.
3. Press **Current tab** to fill in the site, or type it manually (`example.com` is normalized to `https://example.com`).
4. Choose whether the watch stops when the text **appears** or **disappears**, and paste the text to watch.
5. Set the reload interval and press **Start watching**.
6. Approve the site access prompt. The page reloads on schedule until the condition is met.

When the condition is met the watcher stops, plays the sound, shows a notification and leaves a “Condition met” pill on the page. Press **Stop** in the popup to end a run early.

### Sample: Lisbon consulate

The original hardcoded case is now a preset in the popup (**Load the Lisbon consulate sample**):

| Setting | Value |
| --- | --- |
| Site | `https://ec-lisboa.itamaraty.gov.br` |
| Stop when the text… | disappears |
| Watched text | `Não há horários disponíveis no momento. Tente novamente mais tarde!` |
| Session-expired text | `Senha` |
| Interval | 30 seconds |

In other words: reload the consulate page every 30 seconds until the “no slots available” message is gone, and stop early if the session expires.

## ⚙️ Options

| Option | Description |
| --- | --- |
| Site to watch | Origin of the page. Only that origin gets access. |
| Stop when the text… | `disappears` or `appears`. |
| Reload every | Interval in seconds (3–86400). |
| Watched text | Text used to decide whether the page changed. |
| Session-expired text | Optional. If found, stop and alert instead of reloading. |
| Random delay | Optional jitter in seconds added to each reload. |
| Alert sound / volume | Bundled `assets/cash1.wav`, 0–300%. **Test** plays it immediately. |
| Desktop notification | Toggles the system notification. |
| On-page countdown | Toggles the floating status pill. |

## 🔐 Permissions

| Permission | Why |
| --- | --- |
| `storage` | Saves the watcher settings and last status. |
| `scripting` | Registers the content script for the site you configure. |
| `notifications` | Shows the desktop alert. |
| `offscreen` | Plays the alert sound reliably when the tab is in the background. |
| Optional host access | Requested per site when you press **Start watching**. |

## 🔧 How it works

- `common.js` holds the defaults and URL helpers shared by the popup, background worker and content script.
- `background.js` registers a content script only for the granted origin, handles notifications, and manages the offscreen audio document.
- `content.js` checks the page, schedules reloads, writes status to `storage.local`, and renders the countdown pill in a closed shadow root.
- `popup.html` / `popup.js` / `popup.css` are the configuration UI.
- `offscreen.html` / `offscreen.js` play the alert sound outside the page.
- `assets/cash1.wav` is the original alert sound.

## ⚠️ Notes and limitations

- One watcher is active at a time. Starting on a new site replaces the previous configuration.
- The watched tab must stay open; reloading is done by the page itself.
- Text matching is case-sensitive and uses the page's visible text.
- A blank or failed page load is not treated as “text disappeared”, to avoid false positives on error pages.

## ⬆️ Upgrading from 1.x

Version 1 was a Manifest V2 extension with a hardcoded consulate URL, jQuery and a 10× audio gain. Version 2 removes `jquery.min.js` and `refresher.js`, moves to Manifest V3, and makes everything configurable. Load the unpacked extension again after updating.
