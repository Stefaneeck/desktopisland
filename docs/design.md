# Castaway desktop — design

Approved 2026-12-13 ("lets go").

## Intent
A living wallpaper on the real Windows desktop, behind the icons (not a screensaver).
A little castaway on a tiny island, in the spirit of the old early-90s castaway
screensavers, but the scene *means something about this PC*: what you see when you
glance at the desktop tells you about the clock, the disk, the Recycle Bin, the load,
and how long the machine has been up. Original character and art — not a copy of
Sierra's Johnny Castaway.

## Goals
| PC signal | What the island does |
|---|---|
| Clock + date | Real day/night: sky, sun, moon (real phase), stars, tide. He sleeps at night (bedtime 21:00–23:00, different each night), cooks around dinner. Seasonal touches (December: Santa hat + lights on the palm; New Year's Eve: fireworks at midnight). |
| Free space on C: | Island size. 10%+ free = room for everything (growing a little up to 50%); below 10% the sea creeps in (garden and raft spot first), under 3% a speck; clean up → beach grows back. Switched off 2026-12-16 (`config.js` `islandFromDisk: false`): the island is always full size for now. |
| Recycle Bin | Junk washes ashore (more items → more junk). Emptied → he burns it in a bonfire. |
| CPU load | Weather. Idle = calm; busy = wind and waves; maxed out = storm with rain and lightning. |
| Days since last restart | Beard length. Restart → clean-shaven. |
| User idle (no keyboard/mouse) | He naps in a hammock; when you're back he wakes up and waves at you. |
| Otherwise | Random vignettes: fishing, sandcastle, message in a bottle, waving at a ship that never stops, coconut on the head, watching the sunset, crab, seagull. |

## Non-goals (v1)
- Battery level, music/radio (offered, not chosen — easy add-ons later).
- Spanning multiple monitors: draws on the primary monitor; others keep their wallpaper.
- Real tide tables / real weather data.

## Anti-goals
- Eating battery or CPU when nobody can see it. Must pause when the desktop is covered
  (maximized/fullscreen window) and render at a low frame rate (pixel art doesn't need 60 fps).
- Leaving the desktop broken: on exit the normal wallpaper must come back.
- Third-party installs.

## Constraints
- Laptop, Windows 11 build 26300 (24H2+ desktop window layout: WorkerW is a child of Progman,
  not a top-level sibling — the "behind the icons" trick has to handle both layouts).
- One screen today (2048×1152 logical). Desktop icons sit in the left columns → keep the
  island center-right.
- Available: .NET 10 SDK, WebView2 runtime. No Lively / Wallpaper Engine.

## Approaches considered
1. **Own host app (.NET + WebView2) + HTML canvas scene — chosen.** Full access to disk space,
   Recycle Bin, idle time, uptime, CPU; no third-party install; we control pausing.
2. Lively Wallpaper + HTML scene — no host to write, but its JS API only exposes CPU/RAM/audio:
   no disk space, Recycle Bin or idle time. Third-party install.
3. Pre-rendered video wallpaper — not dynamic. Rejected.

## Design
- **`scene/`** — static web page, chunky pixel art drawn in code on a low-res canvas
  (integer upscale, `image-rendering: pixelated`), ~15–20 fps. No image assets.
  Character is a pixel "puppet" (joint angles, keyframed poses) so many activities are cheap.
  Receives stats from the host via `chrome.webview` messages. Opened in a normal browser it
  runs on simulated stats, and `?debug=1` shows sliders for every signal plus a time-of-day
  scrubber (preview + testing).
- **`host/`** — WinForms app (.NET 10, WebView2): borderless window parented behind the
  desktop icons (WorkerW/Progman, both layouts), re-attaches if Explorer restarts, restores
  the wallpaper on exit. Every ~2 s posts `{cpu, diskFree, binCount, binBytes, uptimeDays,
  idleSec}`. Pauses the page when the desktop is covered. Tray icon: Pause, Start with
  Windows, Reload, Exit. Start with Windows = HKCU Run key (on by default, toggle in tray).
- Location: a standalone repo. The development build is published to `app\`; the release setup is built into `dist\` (build-installer.ps1).

## Left to the builder
Exact thresholds and curves (e.g. what disk % = smallest island, beard length per day,
idle minutes before napping), the vignette scheduling, palette and art details.
