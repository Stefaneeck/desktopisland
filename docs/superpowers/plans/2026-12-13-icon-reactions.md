# Icon Reactions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** He reacts when desktop icons are moved: bonk, inspect, boat, earthquake, glance.

**Architecture:** Host polls icon positions through the Shell `IFolderView` and posts changed lists; the page diffs and classifies against the scene and queues a brain event.

**Tech Stack:** C# COM interop (.NET 10), vanilla JS, `node:test`.

**Spec:** `docs/design-icons.md`

## Global Constraints
- Poll only while the desktop is visible; 1 s interval; no cross-process memory access.
- Coordinates: host sends physical px relative to the primary screen; page divides by `CW.gfx.P`.
- First icon list after (re)load is the baseline: no reaction.

## Review Focus
1. Explorer restarts → COM objects stale → watcher re-acquires, no crash, no fake "everything moved" quake (baseline resets).
2. Two icons with the same name → keyed by name + occurrence, no false moves.
3. Icon dropped on him while he sleeps → bonk still wakes him; island/sea drops ignored while asleep.
4. Many icons added at once (e.g. unzip to desktop) → counts as mass change only for moves, adds just glance once.
5. Page reload (tray "Reload") → host resends list, page treats it as baseline.

---

### Task 1: Icon logic (pure)
**Files:** Create `scene/js/icons.js`; Test `scene/test/icons.test.js`; Modify `scene/test/load.js` (load icons.js).
**Produces:** `CW.iconLogic.diff(prev: Map, next: Map) → {moved:[{key,from,to}], added:[{key,to}], removed:[key], mass:boolean}`, `CW.iconLogic.toMap(items, P) → Map<key,{n,x,y,w,h}>`, `CW.iconLogic.classify(rect, scene) → 'bonk'|'island'|'sea'|'glance'` where `scene = {guy:{x0,x1,y0,y1}, island:{x0,x1,y0,y1}, horizonY, seaReach}`.
- [ ] Tests: duplicate names keep separate keys; 6 of 10 moved → mass; 4 of 75 moved → not mass; 10 added + 0 moved → not mass; rect overlapping guy box → bonk (even if also on island); on island band → island; below horizon within reach → sea; sky / far away → glance.
- [ ] `node --test "scene/test/*.test.js"` FAIL → implement → PASS.

### Task 2: Scene reactions
**Files:** Modify `scene/js/{icons.js,brain.js,world.js,guy.js,stats.js}`.
- `CW.icons.update(items)` (called from the stats bridge), `CW.icons.covers(x, y0, y1)`, `CW.brain.iconEvent(kind, rect)`; activities `bonk`, `inspect`, `boat`, `quake`, `glance`; `world.quakeT` shakes `cx`.
- [ ] Headless screenshots for `?iconsim=bonk|island|sea|quake` show the reaction mid-way, no console errors.

### Task 3: Host watcher
**Files:** Create `host/IconWatcher.cs`; Modify `host/WallpaperForm.cs`.
- [ ] Build clean; run; log shows icon count; moving one icon (then restoring it) produces a reaction screenshot.
- [ ] Republish to `app/`, update README.
