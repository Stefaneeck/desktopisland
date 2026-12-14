# Castaway desktop: he reacts when you move desktop icons (design)

Approved 2026-12-13 ("ok").

## Intent
Make the desktop itself part of his world: where you drop an icon, relative to him and the island, matters.

## Reactions (agreed)
| You do | He does |
|---|---|
| Drop an icon on him | Bonked: dizzy stars, staggers out from under it (icons are drawn on top of the scene), shakes his fist: "OI!" |
| Drop an icon on the island | Walks over, crouches, "?", pats it |
| Drop an icon in the sea near the island | Thinks it's a boat: runs to that shore, jumps and waves "HEY!" / "OVER HERE!", then slumps "..." |
| Sort / auto-arrange (many icons move at once) | Earthquake: island shakes, a coconut drops, he falls on his back "WHOA!", gets up dizzy |
| Any other move, or a new file appears on the desktop | Turns toward it: "?" / "!" |
Deleted files already wash up as junk via the Recycle Bin.

## How
- Host (`IconWatcher.cs`): Shell `IShellWindows.FindWindowSW(SWC_DESKTOP)` → `IShellBrowser` → `IFolderView` + `IShellFolder`; every 1 s while the desktop is visible, read name + position + cell size (spike: 75 icons in ~70 ms), map list-view client → screen → primary-screen-relative physical px, post `{type:'icons', items:[{n,x,y,w,h}]}` only when something changed. Re-acquire the COM objects after Explorer restarts. No cross-process memory access (would look like injection to endpoint security).
- Page (`js/icons.js`): converts to art px (÷ `gfx.P`), first list = baseline (no reaction), diffs by name (+occurrence index for duplicates). Pure, tested functions: `diff(prev,next)` and `classify(rect, scene)`.
  Mass move = ≥ max(5, 30% of icons) moved in one update. Bonk = icon cell overlaps his body box. Island = overlaps the island band. Sea = below the horizon, within ~120 art px of the island. Else glance.
- Brain: bonk and quake priority 10 (wake him even at night), boat/inspect 5 (ignored while sleeping, in a storm or burning junk), glance interrupts only vignettes/wandering, otherwise just a "?" bubble when awake. Wandering avoids standing under icons.
- Preview: debug buttons + `?iconsim=bonk|island|sea|quake|glance&iconsimAt=3` synthesize icon updates.

## Non-goals
Animating the icons themselves (Explorer draws them), reacting during a drag (positions only change on drop).
