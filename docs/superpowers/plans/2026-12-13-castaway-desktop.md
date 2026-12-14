# Castaway Desktop Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pixel-art castaway island that lives behind the Windows desktop icons and reacts to the PC (clock, free disk, Recycle Bin, CPU, uptime, idle).

**Architecture:** Static HTML/canvas scene (`scene/`, classic scripts on a global `CW` namespace so it also runs from `file://` for previews and headless screenshots) + a .NET 10 WinForms/WebView2 host (`host/`) that parents its window behind the icons, samples PC stats every 2 s and posts them to the page.

**Tech Stack:** Vanilla JS (Canvas 2D, ImageData buffer), Node 24 `node:test`, .NET 10 WinForms, Microsoft.Web.WebView2.

**Spec:** `docs/design.md`

## Global Constraints
- Primary monitor only; island centred at ~62% width (icons live on the left).
- Art space ≈ 288 px high, integer physical upscale, ≤ 20 fps; loop stops when the page is hidden.
- Wallpaper here is Windows Spotlight (BackgroundType 3): never re-set the wallpaper via SPI on exit.
- Windows build 26300: support the 24H2 "raised desktop" (WorkerW child of Progman) and the classic layout.
- No third-party installs; NuGet `Microsoft.Web.WebView2` is the only package.

## Review Focus
1. Desktop covered by a maximized/fullscreen window → page hidden (no CPU/GPU burn); Win+D → visible again.
2. Explorer restarts → wallpaper comes back (app relaunches itself).
3. Exit from tray → normal wallpaper visible again, no frozen last frame.
4. Disk/bin values jumping (bin emptied with 1000 items, disk 0 %/100 %) → clamped, no crash, junk count capped.
5. Page resumed after hours hidden → no huge `dt` jump (clamp), state machine resumes cleanly (nap → wake + wave).

---

### Task 1: Mapping logic (pure functions)
**Files:** Create `scene/js/config.js`, `scene/js/mapping.js`; Test `scene/test/mapping.test.js`
**Produces:** `CW.map.{islandRadius(diskFree)→px, beardStage(days)→0..5, junkCount(n)→0..14, weather(cpuEma)→{wind,storm}, skyPos(date,lat,lon,eclOffsetDeg)→{alt,az}, sun(date,lat,lon), moon(date,lat,lon), moonPhase(date)→0..1, tide(date)→-1..1, dayPart(date,sunAlt,cfg)→'sleep'|'morning'|'lunch'|'dinner'|'day'|'evening', season(date)→{santa,lights,fireworks,shades}}`
- [ ] Tests: radius 0.02→30, 0.05→30, 0.80→130, monotonic; beard 0.2→0, 1→1, 2→2, 3→3, 10→4, 30→5; junk 0→0, 1→1, 4→4, 1000→14; weather(0.05)={0,0}, weather(1)={1,1}; sun Brussels 2026-06-21T11:45Z alt≈62.6±1.5, 2026-12-21T11:45Z alt≈15.7±1.5, midnight < −20; moonPhase(2024-01-11T11:57Z) within 0.03 of 0/1; season Dec 13 santa, Dec 31 23:59 fireworks, Jul 15 shades.
- [ ] Run `node --test scene/test` → FAIL, implement, → PASS.

### Task 2: Scene renderer (no character)
**Files:** `scene/index.html`, `scene/js/{pixel,stats,world,sky,sea,island,main}.js`
**Consumes:** Task 1. **Produces:** `CW.gfx` (Uint32 buffer primitives), `CW.stats.current` `{cpu,diskFree,binCount,binBytes,uptimeDays,idleSec}`, `CW.world` layout (`cx, R, baseY, groundY(x), shoreL, shoreR, palm, hammock, fire, castle, junk[]`).
- Stats source: host messages via `chrome.webview`; otherwise simulated, overridable by URL params `t, cpu, disk, bin, up, idle, speed, act, seed` and `?debug=1` slider panel.
- [ ] Verify with headless Edge screenshots (2048×1152): noon calm big island; dusk; night with moon/stars; storm (cpu=1); tiny island (disk=0.03) with junk (bin=200).

### Task 3: The castaway and his day
**Files:** `scene/js/{guy,brain,fx}.js`
**Produces:** puppet rig (pose → joints → pixels, beard stages, bandana/Santa hat), activities as generators with priorities: bonfire (bin emptied) > wake+wave (back from idle) > shave (after restart) > storm shelter > night sleep / idle nap > meals > vignettes (fishing, sandcastle, bottle, ship, coconut, sunbathe, jumping jacks, sunset, fireworks) > filler.
- [ ] Verify each activity via `?act=<name>` screenshots + a time-lapse (`speed=20`) run without console errors.

### Task 4: Desktop host
**Files:** `host/{Castaway.csproj,Program.cs,WallpaperForm.cs,DesktopAttach.cs,SystemStats.cs,Coverage.cs,Native.cs,Autostart.cs}`
- Attach behind icons (both layouts), stats every 2 s → `PostWebMessageAsJson`, hide WebView when covered/locked, tray (Pause, Reload, Preview in browser, Start with Windows, Exit), single instance, relaunch on Explorer restart, HKCU Run on first start.
- [ ] `dotnet build` clean; run; desktop screenshot shows island behind icons; maximize a window → paused (log); exit → normal wallpaper.

### Task 5: Publish
- [ ] `dotnet publish` to `D:\castaway\app` (scene copied), start it, README with how to stop/uninstall.
