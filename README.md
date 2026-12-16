# Castaway desktop

A pixel-art castaway on a tiny island, living on your Windows desktop behind the icons.

## Install

1. Download `CastawayDesktop-Setup-<version>.exe` from the [Releases](../../releases) page.
2. Run it. Windows will probably say it protected your PC, because the app isn't code-signed: click **More info**, then **Run anyway**.
3. Click **Install**. It installs just for you (no admin rights) in `%LOCALAPPDATA%\Programs\Castaway Desktop`, adds Castaway Desktop to the Start menu, and starts with Windows unless you untick that.

He moves in right away: show the desktop (Win+D) to see him. Right-click the palm tree in the system tray for his logbook and the settings.

To update, run the setup of the new version: it closes the running island, installs over it and keeps your save. What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

- Needs 64-bit Windows 10 or 11 and the Microsoft Edge WebView2 Runtime, which is part of Windows 11 (the setup links to it if it's missing). No .NET install needed. Made and tested on Windows 11; Windows 10 should work but hasn't been tried.
- To update, run a newer setup. His island stays as it is.
- To remove it: **Settings › Apps › Installed apps › Castaway Desktop › Uninstall**. His island (`%LOCALAPPDATA%\Castaway`) is kept, unless you tick the box to delete it too.
- The app doesn't use the internet. Everything it knows about your PC stays on your PC.

## What he does

The island reacts to your PC:

| Your PC | On the island |
|---|---|
| Clock and date | Real sunrise, sunset, moon phase and stars where you are (worked out from the PC's time zone). He goes to bed somewhere between 21:00 and 23:00 (a different time each night) and gets up a little before sunrise (06:30 at the earliest, 08:00 at the latest), does jumping jacks in the morning, fishes and cooks at lunch (12:00) and dinner (18:00), and lights a fire when it gets dark. Santa hat and palm-tree lights in December, fireworks at midnight on New Year's Eve. Day and night can be switched off in the tray menu. |
| Free space on C: | Switched off for now: the island is always full size. (With `islandFromDisk: true` in `config.js` the island follows the free space on C: again: room for everything from 10% free, the sea creeping in below that, a speck under 3%.) |
| Recycle Bin | Junk washes ashore. Empty the bin and he burns the junk in a bonfire. |
| CPU load (smoothed over ~20 s) | Weather: calm when idle, wind and waves when busy, a storm with rain and lightning when the CPU is maxed out. A shark circles when it's rough. |
| Days since last restart | Beard length. After a restart he shaves it off. |
| No keyboard or mouse for 5 minutes | He naps in the hammock. When you're back he wakes up and waves. (On some afternoons he also takes a short nap of his own, now and then.) |

### Desktop icons

Your icons are part of his world: where you drop one, relative to him and the island, matters.

| You drop an icon... | He... |
|---|---|
| on him | gets bonked, staggers out from under it and shakes his fist: "OI!" |
| on the island | walks over, crouches, "?", pats it |
| in the sea near the island | thinks it's a boat, runs to the shore and waves "HEY! OVER HERE!" |
| (Sort by / auto-arrange: lots move at once) | earthquake: the island shakes, a coconut drops, he falls over "WHOA!" |
| anywhere else, or a new file appears | turns toward it: "?" / "!" |

He also avoids wandering under icons, so he doesn't get hidden. Positions are read once a second through the Shell's own folder view, and only while the desktop is visible.

### His projects

He builds things over days, in this order, then starts on the raft again:

1. **A hut** (7 stages: driftwood pile, stilts, frame, thatch roof, woven walls, door and window, lantern). Done in about 2–3 days. Once it stands he sleeps inside and shelters there in storms.
2. **A garden** (tomatoes, corn, pumpkins, a pineapple). He waters it, and harvests when it's ripe; it grows back.
3. **A raft.** He launches it, and it never ends well: it sinks, a shark chases him back, a wave takes it, or he turns round because he'd miss home. Then he builds another.
4. **A lookout** on the hut roof, with a ladder and a flag. He watches for ships from up there.

Work time builds up while your PC is on, even when the desktop is covered (3 h per stage, at most 3 stages saved up). It stops while the PC is off and during his sleep hours. Stages finished while you weren't looking are there when you come back. A nearly full disk (under 10% free) floods the island's edge: he can't build on a spot that is under water, and a flooded hut or garden makes him sad until the sea goes back.

### Fishing

Sardine, mackerel, sea bream, snapper, mullet and garfish most of the time; tuna, parrotfish, grouper, barracuda, mahi-mahi, an eel (mostly at night, "SLIPPERY"), pufferfish (thrown back, puffed up), lionfish ("OUCH!", let go carefully), squid (squirts ink at him) and the odd old boot or tin can now and then. Rare: a swordfish, a glowing moonfish that only bites at night, a tiny clownfish (far too cute to keep) and a reef shark ("SHARK!", let go quickly). Very rare: a golden fish, which he lets go with a wish. Legendary: a sea serpent that takes his rod. Every catch has a size and weight, and now and then a big one gets away. He keeps a log of his personal bests ("RECORD!"), hangs a first or record tuna, swordfish, moonfish, barracuda, mahi-mahi or grouper as a trophy from a stick on the palm (for a day: he takes it down at night), and keeps up to 4 fish in a basket (a drying rack once the hut has walls).

### Kitchen

A pantry fills up as he goes: fish, coconuts from the palm, vegetables from the garden, clams dug at low tide, a crab if he catches it (half the time it gets away), seaweed, rainwater after storms. At lunch and dinner he cooks something he can make and hasn't had lately: grilled fish on a stick, fish soup, sushi, pumpkin stew, grilled crab, steamed clams, roast corn, a veggie skewer, an island salad. If there's no fish, he goes fishing first. Drinks fit the time of day: leaf tea in the morning, coconut water or rainwater in the heat, a piña colada with an umbrella at sunset.

### Free time

Ukulele by the fire, reading (sometimes he dozes off), flying a kite when it's windy, juggling coconuts, morning yoga or jumping jacks, drawing in the sand, writing a message in a bottle and throwing it out, feeding the gull, collecting shells, stargazing with a telescope (shooting stars!), the spyglass on the lookout, a day count on a tally board. Plus the old ones: sandcastles, a bottle washing up, a ship that never stops, a coconut on the head, sunbathing.

He doesn't repeat himself: what he did recently waits its turn, the last three things are never picked again straight away, and rituals like the sunset happen once.

### Treasures

Now and then something drifts in on the waves: roughly every 40 minutes to 2 hours, and within minutes after a storm. He spots it ("!"), digs it out of the sand, holds it up and reacts, then keeps it. The first time he knocks together a sea chest by the fire; from then on his three best finds sit on and around the chest.

| How rare | What washes up | What he does with it later |
|---|---|---|
| Common (~60%) | sea glass, starfish, conch, glass float | holds the sea glass up to the sun, blows the conch ("TOOOOOT!", sometimes a gull answers) |
| Uncommon (~30%) | gold coin, rubber duck, compass, pocket watch, ship in a bottle | flips the coin ("HEADS!"), floats the duck in the shallows, checks the compass, winds the watch ("STILL 3:15"), admires the ship |
| Rare (~8%) | ship's bell, treasure map, pearl, captain's hat | hangs the bell under the hut eave and rings it, marches the shore in the captain's hat |
| Legendary (~0.4%) | sunken crown | wears it and sits on the beach: "KING OF THE ISLAND" |

Something he already owns turns up less often (coins, sea glass and starfish stack). The treasure map leads to a dig: he reads it, paces out from the palm to an open patch of sand, digs, "CLUNK!", and opens a box of gold coins (sometimes with a pearl or a compass). Each map is dug up once.

### Salvage

Plain flotsam washes up more often than treasure: every 20 to 50 minutes, and within a few minutes after a storm. He wades out, drags it up the beach ("MORE WOOD!", "A BARREL?!") and keeps it on a small pile next to the hammock post.

| What | Kept | Used for |
|---|---|---|
| driftwood, planks, crates | up to 8 / 6 / 2 | building: when a project needs wood he takes it from the pile instead of cutting it, and the work goes faster. Planks also make a surfboard |
| rope, sailcloth | up to 4 / 3 | building (the turtle's raft) |
| barrel | 1 | a drum by the fire, mostly in the evening |
| old tire | 1 | leans against the palm; on calm sunny days he floats in it just off the beach |
| fishing net | 1 | hangs on the post; he throws it from the shallows (a few sardines, seaweed, nothing, or a boot) |
| football | 1 | very rare (about 1 wash-up in 100). Lies on the sand by the fire. He does keepy-uppies (and remembers his record), headers, and shots at the palm trunk that sometimes bring a coconut down. Now and then a big kick lands it in the sea: mostly he swims out for it, sometimes it floats off, and then one day another may wash up |

Once a type hits its limit it stops turning up.

### Pets

Three kinds of visitors come by in daylight, every few hours: a parrot that lands on the palm, a turtle that crawls up the beach, a little fish in the shallows. They don't trust him at first. The first time he tries to get close, it flies, crawls or swims off ("COME BACK!"). After that he brings food from the kitchen (corn for the parrot, seaweed for the turtle, clams for the fish), crouches, and leaves it for them. Their favourite food counts double. Once it's curious, it lets him pat it. If he's too busy and misses one, it leaves and comes back sooner.

It takes 3 to 5 visits, so a day or a few of desktop time, before one becomes a friend: "I WILL CALL YOU PIP" (or MOSS, or BUBBLES). Then he builds it a home from his pile:

- **Pip the parrot:** a birdhouse on the palm (2 planks and a crate). Pip flies laps, sleeps in the house at night, sits on his shoulder, and repeats things he says.
- **Moss the turtle:** a little raft with a sailcloth shade off the left beach (3 driftwood, sailcloth, rope). Moss basks on it, swims, and comes ashore when called. Sometimes they race, and Moss wins.
- **Bubbles the fish:** a rock pool by the right beach. No materials, he carries four stones. Bubbles swims laps and jumps for crumbs.

Once a pet has a home it stops visiting. Instead he plays with it now and then. He keeps two pets at most: with two friends, the third kind stays away.

### Sea life

Now and then a few dark fish shadows glide past the island just under the surface, or a small school of silver fish swirls through open water. One group at a time, every few minutes, in daylight and calm weather.

### Things in the sky

Once every few hours of daylight (about one or two a day in winter, two or three in summer) something crosses the sky: mostly a jet high up that leaves a white contrail, sometimes a small plane towing a banner ("EAT MORE FISH", "MARRY ME SUE", ...), geese in a V (mostly spring and autumn), a helicopter that stops over the sea for a moment, a hot-air balloon drifting with the wind, or an airship. Very rarely, something that isn't from around here. If he's just pottering about he stops to look: he points, waves and jumps, reads the banner out loud and answers it, honks back at the geese, or runs under the helicopter shouting. If he's busy, he looks when he's done (or just shouts "A PLANE!"). The logbook gets a line for the special ones.

### Swimming and the shark

On about half the days, in calm dry weather, he goes for a swim: never far from the beach. He swims a few lengths, floats on his back with his hands behind his head, dives under and comes up with a "PFFAH!", or waves at the island, then shakes himself dry.

Very rarely, after something goes wrong at sea (a fish that got away, a reef shark he let go, a raft trip that ended with a shark), a shark hangs around for the best part of a day. Its fin shows off the shore on his side of the island for a few minutes, goes under, and comes back half an hour or an hour later, while he fishes, plays or just sits. He keeps an eye on it from where he sits, or goes to the water's edge to shout at it ("FIND YOUR OWN FISH") and sometimes throws a shell so it goes under. It may take a fish right off his line. While it's around he doesn't swim, float or surf, and the raft stays on the beach. It won't come back for at least ten days after.

### Rain

A few days a year (about one in ten) a short shower passes over in the daytime: 20 to 50 minutes of grey sky and rain on the sea. He shouts "RAIN!" and then hides in the hut (if it has a roof), stands under the palm with a big leaf on his head, catches rainwater in a coconut shell, or takes a free shower. If the sun is out afterwards a rainbow shows up opposite it. Rain puts out the fire, tops up the rainwater, and the pets stay away until it stops.

### Day and night

The sun and moon follow your real sky. Where "your sky" is comes from the PC's time zone: about 200 time zones map to a city (Europe/Brussels is Brussels, America/New_York is New York), and anything else falls back to a spot worked out from the UTC offset. No location permission, no network. To pin a place, put `lat` and `lon` in `config.js`. The tray menu shows the place it uses (**Sun and moon over Brussels**).

**Day and night** in the tray menu switches it off: the island stays in daylight around the clock, he never goes to bed, and he writes in his logbook after 19:00 instead of by the evening fire. The setting is kept in `%LOCALAPPDATA%\Castaway\settings.json`.

### Nights

- **Fire.** When it gets dark he lights the fire: kindling from the salvage pile (or twigs from under the palm), a fire drill, some blowing, and sometimes a few tries when the wood is damp. He feeds it during the evening. At bedtime he banks it so embers glow through the night; by morning it's out. A heavy storm puts it out.
- **Bedtime.** He writes in his logbook if he hasn't yet, banks the fire, says good night to his pets and yawns his way into the hut, the hammock or the sand.
- **In his sleep.** Zzz, some sleep-talk, and two or three dreams a night in a thought bubble: a ship that stops for him, a feast, the fish of his life, home, flying with the gulls, treasure, one of his pets, snow in winter. Now and then a shark chases his raft and he wakes up with a start. He sometimes dreams when he dozes off in the hammock or over his book too ("WHAT A DREAM"), and some mornings a dream goes in the logbook.
- **Waking up at night.** Most nights something wakes him once or twice: a crab clicking on the beach (he goes to look with a torch), a coconut falling, a splash, a ship's horn (he runs out waving the torch), far-off thunder, a nightmare, the parrot squawking, a sleepless hour by the fire, a shooting star, or a midnight snack. Then back to bed.
- **Morning.** He gets up about 45 minutes before sunrise, stretches, and says good morning to his pets.

### Logbook

He keeps a logbook. Open it from the tray menu (**Logbook**), by double-clicking the tray icon, or with `Castaway.exe --logbook`. It has four tabs:

- **Diary.** A page per day, newest first: notable catches (a first, a record, a trophy, anything rare) and one running line with the day's other fish ("Fishing today: 25 sardines, 3 mackerel and a squid. About 4 kg in all."), what washed up, pet visits, building work, ships, storms, rain and rainbows, dreams, raft trips, bottles, what woke him at night, and an evening thought.
- **Catches.** Every species he has caught with how many and the biggest; the ones he hasn't caught yet are grey silhouettes. Below it, the catches worth writing down.
- **Washed ashore.** His treasures (unknown ones as silhouettes), the salvage pile and the messages in bottles.
- **Friends.** The parrot, the turtle and the little fish: trust hearts, visits, favourite food, whether they have a home or what it would take.

The day numbers match the tally marks on his board. The window reads the same save as the island and updates on its own. Open `scene\logbook.html?demo` in a browser to see sample pages.

### Saved as he goes

Everything he built, caught, cooked, found and is doing right now is saved every 20 seconds, and when the desktop is covered. The app also asks for a save when the battery drops to 10%, before sleep or hibernate, at shutdown or sign-out, and when it exits. After a restart he picks up where he left off (the same task, if that was less than 10 minutes ago). The save lives in the WebView's own storage, with a copy in `%LOCALAPPDATA%\Castaway\state.json`; the newer one wins.

## Running it

- Installed, it lives in `%LOCALAPPDATA%\Programs\Castaway Desktop`; a development build runs from `app\` (see Building). Look for the palm icon in the system tray.
- Tray menu: **Logbook**, **Day and night**, **Pause**, **Reload scene**, **Preview with test controls**, **Start with Windows**, **Exit**. Double-click the tray icon to open the logbook.
- It pauses when a maximized or fullscreen window covers the desktop, and while the PC is locked.
- `Castaway.exe --exit` stops it from a script. `Castaway.exe --logbook` opens the logbook (and starts the app if it isn't running). `Castaway.exe --uninstall` removes the installed app (what Settings › Apps runs; add `--silent` to skip the question and keep the island); on a development build it only removes it from startup.
- Log: `%LOCALAPPDATA%\Castaway\castaway.log` (what he's doing, what got built while you were away, saves and restores).

## Tweaking

- `scene\js\config.js` in the app folder (installed: `%LOCALAPPDATA%\Programs\Castaway Desktop`, overwritten by an update) holds the location (empty means: from the time zone), sleep and meal hours, nap delay, frame rate and where the island sits. Change it, then choose **Reload scene** in the tray menu.
- Open `scene\index.html?debug=1` in a browser to get sliders for every reading, plus a time-of-day slider and buttons that trigger each scene.
  URL parameters work too, for example `?t=2026-12-31T23:58&cpu=1&disk=0.05&bin=200&up=20&speed=10`.
- More preview parameters:

  | Parameter | Effect |
  |---|---|
  | `fresh` | ignore the saved state (start a new island) |
  | `act=ukulele` | start with this activity (any name on the debug buttons) |
  | `warp=30` | fast-forward 30 scene seconds before the first frame |
  | `proj=hut:5,garden:3,raft:5,lookout:0,budget:9` | set the project stages; `budget` is banked work hours, so he builds on screen. Also `basket:3`, `shells:12`, `marks:9` (tally), `tries:2` (raft launches), `trophy:tuna.swordfish`, `doodle:SOS.heart` |
  | `pantry=tomato:2,clams:2,seaweed:1` | stock the pantry (`fish` comes from `basket`, coconuts from the palm) |
  | `fish=golden` | the next bite is this species (`sardine`, `mackerel`, `bream`, `snapper`, `mullet`, `garfish`, `parrot`, `grouper`, `barracuda`, `mahi`, `lionfish`, `eel`, `tuna`, `puffer`, `squid`, `boot`, `can`, `swordfish`, `moonfish`, `clown`, `reefshark`, `golden`, `serpent`) |
  | `raft=shark` | how the next raft trip ends (`sink`, `shark`, `wave`, `home`) |
  | `finds=coin:5.duck.bell.map` | start with the sea chest and these treasures in it (`id:count`, separated by dots) |
  | `find=crown` | the next thing to wash ashore, a few seconds after start (`seaglass`, `starfish`, `conch`, `float`, `coin`, `duck`, `compass`, `watch`, `shipbottle`, `bell`, `map`, `pearl`, `hat`, `crown`) |
  | `salvage=wood:3,plank:2,barrel,tire,net` | start with this on the salvage pile (`wood`, `plank`, `rope`, `cloth`, `crate`, `barrel`, `tire`, `net`, `ball`) |
  | `wash=barrel` | the next salvage to wash ashore, a few seconds after start |
  | `pets=bird:home,turtle:3,fish:friend` | pet progress: a trust number, `friend` (no home yet) or `home` (`bird`, `turtle`, `fish`) |
  | `visit=turtle` | this visitor comes by right away |
  | `sealife=shadows` | fish under the water right away (`shadows` or `school`) |
  | `stalker` | the shark is around for the day and shows its fin a few seconds in |
  | `fly=banner` | something flies over a few seconds in (`jet`, `banner`, `heli`, `balloon`, `blimp`, `geese`, `ufo`; `fly` alone picks one) |
  | `swim=float.dive` | what he does on a swim (`act=swim`): `float`, `dive`, `lap`, `wave` |
  | `disk=0.2&islanddisk` | island size by free disk space (here 20%), as with `islandFromDisk` on |
  | `daynight=0` | day and night off: always daytime |
  | `tz=Australia/Sydney` | sun and moon for this time zone's city (`lat=-33.9&lon=151.2` for an exact spot) |
  | `rain=0.7` | rain right now, at this strength (0 to 1) |
  | `rainbow=1` | a rainbow right now (daytime) |
  | `dream=feast` | what he dreams when he naps (`rescue`, `feast`, `bigfish`, `home`, `flying`, `treasure`, `pet`, `snow`, `shark`); add `idle=400` so he naps |
  | `night=crab` | this wakes him 8 s after he falls asleep (`crab`, `coconut`, `splash`, `ship`, `thunder`, `cantsleep`, `nightmare`, `pet`, `stars`, `snack`); add `t=` at night and `warp=` |

  With `proj`, `pantry`, `finds`, `salvage` or `pets` set, nothing is saved, so a preview never touches the real island.

## Building

```powershell
node --test "scene/test/*.test.js" # logic tests
dotnet publish host -c Release -o app
app\Castaway.exe --install         # start now and at every login
```

To make the setup for other people, set `<Version>` in `host\Castaway.csproj` and run:

```powershell
powershell -ExecutionPolicy Bypass -File build-installer.ps1
```

That gives `dist\CastawayDesktop-Setup-<version>.exe` (about 47 MB): one self-contained exe with .NET, the scene and the WebView2 loader inside. Run from anywhere but its install folder, it is the setup (`host\Setup.cs`); `--silent` installs without asking, `--no-autostart` leaves startup off. Add the version's lines to the top of `CHANGELOG.md`, then make a release on GitHub: pick the version's tag, paste that version's changelog section into the description and attach the exe.

## How it gets behind the icons

The host is a .NET 10 WinForms app with WebView2. It asks Explorer for the desktop "WorkerW" window and places its own window between the wallpaper and the icons.
It handles both the classic layout and the Windows 11 24H2+ layout, where the icons and the wallpaper window are both children of `Progman`.
Explorer sometimes recreates its wallpaper window on top of ours (Spotlight, slideshow or theme changes), which hides the scene; the app checks the order twice a second and moves the wallpaper window back underneath.
If Explorer restarts, the app relaunches itself. On exit Explorer repaints its own wallpaper, so Spotlight and slideshows keep working.
