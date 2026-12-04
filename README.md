# Website Checker

A small Manifest V3 browser extension that keeps reloading a page until something changes, then alerts you with a sound and a desktop notification.

Originally built to catch cancelled visa appointments at the Brazilian consulate in Lisbon. Version 2 works on any site and is configured from the popup.

## Features

- **Wait for text to appear or disappear** — the original use case was waiting for a “no slots available” message to disappear, but the opposite works too.
- **Configurable interval** with optional random jitter so reloads do not hit the site at a fixed rhythm.
- **Session-expiry detection** — if the configured “please log in” text shows up, reloading stops and you are alerted instead.
- **Loud alert sound** with a 0–300% volume control. Audio plays through an offscreen document, so it still works when the tab is in the background.
- **Desktop notification** when the condition is met.
- **On-page countdown** with a stop button, so you can see what is happening without opening the popup.
- **Per-site permission** requested only when you start watching, instead of access to every site at install time.
- No jQuery, no build step, no external requests.

## Install

Requires Chrome (or a Chromium browser) 116+.

1. Clone or download this repository.
2. Open `chrome://extensions` in Chrome, Edge or Brave.
3. Enable **Developer mode**.
4. Click **Load unpacked** and select this folder.

## Usage

1. Open the page you want to monitor and keep the tab open.
2. Click the Website Checker icon.
3. Press **Current tab** to fill in the site, or type it manually (`example.com` is normalized to `https://example.com`).
4. Choose whether the watch stops when the text **appears** or **disappears**, and paste the text to watch.
5. Set the reload interval and press **Start watching**.
6. Approve the site access prompt. The page reloads on schedule until the condition is met.

When the condition is met the watcher stops, plays the sound, shows a notification and leaves a “Condition met” pill on the page. Press **Stop** in the popup to end a run early.

### Sample: Lisbon consulate

The old hardcoded sample is now a preset in the popup (**Load the Lisbon consulate sample**):

| Setting | Value |
| --- | --- |
| Site | `https://ec-lisboa.itamaraty.gov.br` |
| Stop when the text… | disappears |
| Watched text | `Não há horários disponíveis no momento. Tente novamente mais tarde!` |
| Session-expired text | `Senha` |
| Interval | 30 seconds |

In other words: reload the consulate page every 30 seconds until the “no slots available” message is gone, and stop early if the session expires.

## Options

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

## Permissions

| Permission | Why |
| --- | --- |
| `storage` | Saves the watcher settings and last status. |
| `scripting` | Registers the content script for the site you configure. |
| `notifications` | Shows the desktop alert. |
| `offscreen` | Plays the alert sound reliably when the tab is in the background. |
| Optional host access | Requested per site when you press **Start watching**. |

## How it works

- `common.js` holds the defaults and URL helpers shared by the popup, background worker and content script.
- `background.js` registers a content script only for the granted origin, handles notifications, and manages the offscreen audio document.
- `content.js` checks the page, schedules reloads, writes status to `storage.local`, and renders the countdown pill in a closed shadow root.
- `popup.html` / `popup.js` / `popup.css` are the configuration UI.
- `offscreen.html` / `offscreen.js` play the alert sound outside the page.
- `assets/cash1.wav` is the original alert sound.

## Notes and limitations

- One watcher is active at a time. Starting on a new site replaces the previous configuration.
- The watched tab must stay open; reloading is done by the page itself.
- Text matching is case-sensitive and uses the page’s visible text.
- A blank or failed page load is not treated as “text disappeared”, to avoid false positives on error pages.

## Upgrading from 1.x

Version 1 was a Manifest V2 extension with a hardcoded consulate URL, jQuery and a 10× audio gain. Version 2 removes `jquery.min.js` and `refresher.js`, moves to Manifest V3, and makes everything configurable. Load the unpacked extension again after updating.
