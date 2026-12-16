# Castaway desktop: projects, hobbies, less repetition (design)

Approved 2026-12-13 ("ok" to: hut in ~2–3 days, progress continues while the desktop is covered).

## Intent
Every time you glance at the desktop something should be a little different: he is building something over days, and his free time is varied.

## Projects (persisted, one at a time)
Chain: **hut** (7 stages: driftwood pile, stilts and floor, frame, palm-leaf roof, walls with a doorway, door, porch and window, then a lantern) → **garden** (5: dug, seeded, sprouts, plants, ripe; regrows after harvest) → **raft** (5: logs, platform, mast, sail, ready; then he launches it and it sinks, so it gets rebuilt later) → **lookout** on the hut roof (4: ladder, platform, railing, flag). After that the raft keeps coming back.
- Pace: 3 hours of PC-on daytime work per stage (hut 21 h ≈ 2–3 days of normal use). Work time accrues from the host's 2 s stats heartbeat, so it keeps counting while the scene is paused or covered, but not while the PC is off or asleep, and not during his sleep hours.
- At most 3 stages can be owed. On boot, and when the desktop comes back after ≥ 2 min hidden, owed stages appear at once ("built while you were away"). While you watch, he builds them himself in build sessions. When nothing is owed he "tinkers" on the current project.
- Fixed spots, relative to the island centre: raft −97, hut +46, garden +76 (art px; your island's half-width is ~110). If the disk fills and the island shrinks, structures stand in the water (flooded, partly submerged) and come back when there is land again. He can't work on a flooded spot; he looks at it sadly instead.
- Hut in use: he sleeps inside at night and shelters there in storms (once it has walls and a door). The lantern glows at night.

## Hobbies
Ukulele (evenings by the fire), reading a washed-up book, kite flying when windy (CPU), juggling coconuts, yoga or jumping jacks in the morning, drawing in the sand (doodles stay a few hours), writing his own message in a bottle and throwing it out, feeding the gull, collecting shells (shown on the porch), stargazing with a telescope (and shooting stars), a tally board by the palm counting days on the island (carved each morning), a spyglass from the lookout once it's built.

## Fishing catches
Added 2026-12-13 ("various sizes and species of fish, rare fish as well (low drop rate), and cook them later").
- Every catch rolls a species and a size (length in art px, weight in kg shown in his speech bubble, e.g. "mackerel 1.2kg").
- Common (~85% combined): sardine, mackerel, sea bream, red snapper, mullet, garfish. Uncommon (~12%): tuna (fights longer, bends the rod), parrotfish, grouper, barracuda, mahi-mahi (summer), lionfish ("OUCH!", released), eel (mostly at night), pufferfish (puffs up, he throws it back), squid (ink splash), old boot and tin can (junk, more in storms). Rare: clownfish (released, too cute), reef shark (released, can bring the stalking shark). Rare (~2.5%): swordfish, moonfish (night only). Very rare (~0.5%): golden fish (sparkles). Legendary (~0.1%): sea serpent that steals the rod and then the bait.
- Conditions shift the odds: night brings the moonfish and squid, storms bring more boots, winter fewer fish overall.
- Catch log persisted: count and personal best per species. A new species or a record gets a cheer. A first or record tuna, swordfish, moonfish, barracuda, mahi-mahi or grouper becomes a trophy (up to 3): they hang head down by the tail from a stick nailed to the palm, under the leaves. Since 2026-12-16 a trophy hangs a day at most (`structures.js` `TROPHY_MAX`), and once he's asleep anything older than 3 hours is gone by morning. Saves without a hang time drop their old trophies. Now and then a fish gets away (6% for fighters, 2% otherwise; with the shark around it may take the fish instead).
- Cooking: catches go into a fish basket (max 4, persisted). At lunch and dinner he cooks from the basket on a stick over the fire (bigger fish take longer, more smoke). With an empty basket he goes fishing first (as now). Once the hut stands, a drying rack beside it shows the surplus. The golden fish is released with a wish instead of being eaten.

## Kitchen: food and drinks
Added 2026-12-13 ("let him cook various food items as well, and make drinks, all island themed").
- A pantry (persisted, max 4 of each) filled by what he gathers: fish (the basket), coconuts (palm), tomato / corn / pumpkin / pineapple (garden harvest), clams (dug at low tide), crab (he chases the crab that wanders by; half the time it gets away), seaweed (gathered on the shore), rainwater (collects in a coconut shell during storms).
- Meals (lunch, dinner) pick a recipe he can make, preferring what he hasn't eaten lately: grilled fish on a stick, fish soup or pumpkin stew in a coconut-shell pot over the fire, grilled crab, steamed clams, roasted corn, sushi (fish + seaweed, rolled on a board), island salad. With nothing in the pantry he goes fishing first.
- Drinks: coconut water, piña colada with a tiny umbrella at sunset (pineapple + coconut), leaf tea in the morning (rainwater), plain rainwater on hot afternoons.
- Different tools on screen: stick over the fire, shell pot on a tripod with steam, chopping board. The dish name appears in his speech bubble.

## Save and resume
Added 2026-12-13 ("implicit save when battery is low or desktop shut down so that he continues what he was doing, not complete reset").
- Snapshot every 20 s and when the page hides: where he stands, what he is doing and how far along (build session, cooking, catch on the pile), today's meals, beach items, fire.
- The desktop host also writes the snapshot to `%LOCALAPPDATA%\Castaway\state.json` (survives a hard power-off better than browser storage) and asks for a fresh one when the battery drops to 10% on battery power, when Windows suspends or shuts down, and on exit. On start it hands the newest copy back to the page.
- The host keeps the scene below the icons but above Explorer's wallpaper window: on Win11 24H2 Explorer can recreate that window on top of ours (Spotlight), hiding the scene; a 0.5 s check moves it back underneath.
- On start, if the snapshot is under 10 minutes old he resumes the same activity where he left off; otherwise he only keeps his position and belongings and picks something new (an urgent need like sleep still wins).

## Treasures
Added 2026-12-13 ("add possibility for rare items or so to wash ashore, so he can interact with it and keep them").
- Logic in `finds.js` (`CW.findLogic`, Node-tested): 14 items in four tiers, weights summing to ~100 so each weight is roughly its percentage. Common: sea glass 22, starfish 14, conch 14, glass float 12. Uncommon: gold coin 8, rubber duck 7, compass 5, pocket watch 5, ship in a bottle 4. Rare: ship's bell 2.5, treasure map 2.5, pearl 2, captain's hat 1.5. Legendary: sunken crown 0.4.
- Owned non-stacking items come up at 0.3× their weight; coins, sea glass and starfish stack.
- Timing: one find every 40–120 min while the scene runs; 3–10 min after a storm calms down. Only one item drifts at a time, and nothing new comes while he holds one.
- `beachcomb` (calm, prio 3, weight 40 once something has landed): walks over, digs it out, holds it up, reacts by tier (sparkles for rare, hop for legendary), wears the hat or crown the first time. The first find ever builds the sea chest (between the fire and the palm). The item goes into the chest; the three best (by tier, then rarity) are shown on and next to it, minus anything in use (the hanging bell, the worn hat).
- `keepsake` (calm, prio 2, recovery 300 min): plays with an owned item. Weight grows with the number of playable items (0.25 each, max 0.9) so a single conch doesn't get old.
- `treasure` (calm, prio 2, daytime, needs `map = 'have'` and enough beach): reads the map, paces from the palm to the open spot farthest from everything built, digs, opens a box of 5–12 coins (40% a pearl, 15% a compass). The map is then `dug`, so each map pays out once.
- Persisted with the structures save (`finds`: owned items and counts, chest built, map state, the item drifting in or lying on the beach, and when the next one is due); an item he was holding goes straight into the chest on restore.

## Salvage
Added 2026-12-13 ("he can also collect things that wash ashore, in order to build with them later or have fun with it").
- Logic in `salvage.js` (`CW.salvageLogic`, Node-tested). Building material: driftwood (weight 30, max 8), plank (22, max 6), rope (14, max 4), sailcloth (10, max 3), crate (8, max 2). Toys: barrel (6), old tire (5), fishing net (5), one of each. An item at its max is not rolled. When everything is full, nothing comes.
- Timing: every 20–50 min, 2–6 min after a storm calms down. It runs separately from treasures and uses the same drift code (`finds.newDrift`, `driftStep`, `drawDrift`), landing a little further inland so the two don't overlap.
- `gather` (calm, prio 3, weight 30 once landed): wades over, picks it up, reacts (first time, again, or a plain line), and carries it to where it is kept.
- Kept on a low pile by the hammock post: crates with the sailcloth on top, up to two logs, planks leaning on the post, the rope coiled on the post, and the net hanging off it. The tire leans on the palm and the barrel stands by the fire. Anything in use is hidden from the pile.
- Building: `fetchMaterial` takes from the pile first. Logs come from wood, then plank, then crate; cloth from sailcloth. Each piece used adds `projects.bonus` (0.5 work hours, capped by the project budget).
- Toys (calm, prio 2): `drum` on the barrel by the fire (evening 1.2, day 0.3, recovery 8 h), `floatie` in the tire on calm sunny days (1.2, 8 h), `netfish` from the shallows (0.7, 6 h; 55% 1–3 small fish, otherwise seaweed, nothing or a boot), `surf` on a plank in daytime (0.6 + wind, 8 h; waits for a wave, rides it, 35% wipeout).
- Persisted as `salvage` in the structures save (counts, the drifting item, the held item, next due). An item he was holding goes onto the pile on restore.

## Pets
Added 2026-12-13 ("ability to have a pet (turtle, fish?, bird).. but not instantly, like they come, then come back a few times, etc. then he can give them a house maybe").
- Logic in `pets.js` (`CW.petLogic`, Node-tested). Parrot (Pip): needs trust 5, comes every 100–260 min, likes corn. Turtle (Moss): 6, 130–320 min, seaweed. Little fish (Bubbles): 4, 100–240 min, clams. One visitor at a time, then 10 quiet minutes. Visits only in calm weather; the turtle also comes at dusk.
- Stages by trust: wild (0), shy, curious (half of need), friend. A visit gives trust 1 the first time, then +1 when fed, +2 with the favourite food. A visitor stays 4 minutes; if he misses it, the next visit is due in a third of the usual gap. In the 14 h and 36 h simulations, friends came after 3–5 visits: the fish within about 14 h, the parrot and turtle within 36 h.
- `petvisit` (calm, prio 3, weight 35 while a visitor is there): a wild one flees when he creeps up. Otherwise he fetches food from the kitchen (the favourite from the pantry if he has it), stops at a distance that shrinks with trust, crouches and puts the food down, and waits while it eats. A curious one lets him touch it. On becoming friends he names it. A friend without a home gets a promise, or a list of what he still needs.
- Homes, `pethouse` (calm, prio 2, daytime): birdhouse on the palm trunk (2 planks + a crate), turtle raft with a sailcloth shade off the left beach (3 wood + sailcloth + rope; moves left of his raft if it floods), rock pool past the right beach (four stone trips, no salvage). Once a pet has a home it stops visiting and lives there.
- Living pets: the parrot flies, perches, sleeps in the house at night, rides his shoulder, and repeats his short lines (30% of the time, 40 s cooldown). The turtle basks, swims, and comes ashore. The fish swims laps and jumps.
- `petplay` (calm, prio 2, weight 0.6 per pet with a home, max 1.4, recovery 6 h): whistles the parrot onto his hand and talks with it, races the turtle (it wins), or feeds the fish crumbs at the pool.
- Persisted as `pets` (trust, home, visits per kind; next visit per kind; quiet time).

## Sea life
Added 2026-12-13 ("also more fish in water visible sometimes etc (not too much)").
- In `sea.js`, one group at a time, every 2.5–7 minutes, in calm daylight (storm < 0.35, dark < 0.6). Either 1–3 dark fish shadows just under the surface close to the island (60%), or a small school of 10–17 silver fish further out that glints and splashes now and then. They cross the screen and are gone. Not saved.

## Day and night, location
Added 2026-12-13 ("day night cycle (we need setting to enable/disable) ... sun needs to follow position (based on geo location / timezone?) and set/rise accordingly").
- Location from the PC's time zone, not from Windows location: no permission prompt, no network. `geo.js` (`CW.geo`, Node-tested) maps about 200 IANA zones to a city; an unknown zone falls back to a latitude per region and a longitude from the standard UTC offset (15 degrees per hour). `config.js` `lat`/`lon` pin a place; `?tz=`, `?lat=`, `?lon=` for previews. The page reports the place to the host, which shows it in the tray menu.
- Sunrise and sunset per day (`CW.geo.sunTimes`, sun at -0.833 degrees): 10-minute scan of the local day plus bisection; none at the poles. He wakes 45 minutes before sunrise, but not before `sleepTo` (06:30) or after `sleepTo` + 1.5 h.
- The tray setting **Day and night** (host `Settings.cs`, `settings.json`; sent as a `settings` message on page-ready and on change). Off: a fixed daytime sun, the moon below the horizon, no `sleep` day part (naps still happen), the logbook after 19:00. `?daynight=0` in previews.

## Nights
- The fire is a thing in the world: `lit`, `fuel` (burns 2.5 h when burning, 9 h banked), `banked`. A heavy storm (> 0.75) puts it out. It is saved with the snapshot and burns down by the time that passed.
- `lightfire` (calm, prio 3, weight 60 when it's dark, not lit, not stormy): kindling from the salvage pile when there are 4+ pieces of wood, else twigs under the palm; a fire drill, 1–3 tries, blowing. `stoke` (prio 2) feeds it when it burns low or is banked.
- `sleep` (in `nights.js`, replaces the old one): bedtime (only right after bedtime, which `mapping.js` `bedtime(date)` picks per evening from `sleepFrom: [21, 23]` in 5-minute steps by a hash of the date: logbook if not written yet, bank the fire, good night to the pets), then lying down (hut, hammock or sand) with zzz, dream bubbles and sleep-talk, then 0–2 wake-ups at random times if at least 2.5 h of sleep are left (20% none, else 70% one), then the morning.
- Wake-ups (weights): crab 3 (torch), cantsleep 2.5 (to the fire; full-moon line), coconut 2, splash 2 (a fish jumping, or the turtle), pet 2, nightmare 1.2, stars 1.2, snack 1.2, thunder 1 (a flash on the horizon), ship 0.8 (horn, waving the torch). Each one writes a line in the logbook. `?night=<kind>` forces one 8 s after he falls asleep.

## Trees, rain and dreams
Added 2026-12-14 ("lets get rid of painting. weird on island. lets add dreams (not too many) lets add more trees, not too many ... rainy weather (very small chance)").
- Painting is gone: no easel, no frames on the hut wall. Old saves just drop the `paintings` field, and a saved `painting` activity is skipped on resume.
- Trees: `island.js` `palmTree(env, P, o)` draws any palm (height, lean and direction, frond scale, coconuts, sway phase). Only the main palm sets the crown and trunk hooks and gets trophies and Christmas lights. `world.js` puts the extras in `w.trees` from the visible half-width: from 44 a hibiscus bush on the left beach, from 66 a smaller palm there, leaning out over the water, next to the bush. They are drawn behind the structures.
- Rain: `mapping.js` `shower(date)` picks from a hash of the date whether today has a shower (about 1 day in 10) and when: starting 07:00–21:00, 20–50 minutes long, peak 0.5–0.95. `rainAt(date)` eases it in over 5 minutes and out over 6 and reports the minutes since it ended. That gives `env.rain`, `env.rainAfter` and `env.overcast`. The sky greys, the light dims (less than in a storm), drops splash on the sand and ring on the sea. A rainbow shows opposite the sun for 12 minutes after a shower when the sun is 2–40 degrees up.
- `rainy` is urgent (prio 4.5, rain > 0.25, not at night): "RAIN!", then hut, leaf, catching water or a shower, never the same one twice in a row, then the rainbow and one logbook line a day. Rain > 0.6 puts the fire out, > 0.4 fills the rainwater, the pets stay away, and he doesn't light a fire. Naps in the rain move into the hut. `?rain=0.7`, `?rainbow`.
- Dreams: `nights.js` draws a dream as a little scene in a cloud bubble (an ellipse clip with a dreamy gradient): rescue, feast, bigfish, home, flying, treasure, pet (only once a pet has a home), snow (December to February) and shark (the nightmare, shorter). Never the same one twice in a row. At night the first comes after 30–75 minutes, then one every 1.5–2.5 hours counted from the last one (also across waking up), and 30% of them are sleep-talk instead: about two or three a night. A nap dreams 45% of the time, a reading doze 40%; sometimes he wakes with "WHAT A DREAM". Some go in the logbook ("Dreamt about ..."). `?dream=<kind>` with `idle=400`.
- Fewer shooting stars (asked for the same day): about one every 25 minutes on a dark night (`sky.js`, 0.0007/s), about one every 80 seconds while stargazing (`shootRate` 0.012, two or three a session), and one in the sleepless "watched the stars" wake-up.

## Logbook
Added 2026-12-13 ("a log in which he keeps what fish he cought, species, weight.. what has washed up, his thoughts maybe").
- `journal.js`: lines and the evening thought are pure logic (`CW.journalLogic`, Node-tested); `CW.journal` writes into the save (`journal`: `since`, `entries` [{t, k, x, d}], `wrote`). At most 700 entries; species totals stay in `fishLog`. Day 1 is the first day on his tally board.
- What gets a line: notable catches (a first, a record of 2 kg or more, a trophy, anything rare); every other catch goes on one "Fishing today" line per day. Finds, salvage (counted per kind per day), pet visits, building stages (also those done while away), ships and storms (once a day), raft trips, bottles in and out, the first fire, the night's wake-ups and an occasional dream, and the evening thought.
- The evening thought (`logbook`, calm prio 2, in the evening, once a day; at bedtime if he skipped it): the most remarkable thing of the day (serpent, a rare find, a new friend, a home built, a storm, a big fish, lots of fish, no bites, lots of salvage, a bad night, a quiet day), then one thing on his mind (beard, island size, junk, pets, full moon, rain, or a general musing).
- The window: host `LogbookForm.cs` opens `https://castaway.scene/logbook.html` in a WebView2 that shares the wallpaper's environment, so both see the same localStorage. Tray **Logbook**, tray double-click or `Castaway.exe --logbook`. `logbook.html` + `logbook.css` + `js/logbook.js` draw the scene's own sprites into small canvases (grey silhouettes for things not found yet) and re-read the save on change and every 10 s. `?demo` shows sample pages, `?tab=` picks a tab.

## Swims, the shark, the football, naps and pets
Added 2026-12-16 ("he can go swim as well, but not too far from the island and not too often", "a shark can stalk him for a day or so ... chances also very slim", "shark can also be visible when he just sits on the island", "more items that can wash up ... a football ... chances very small", "daytime naps small chance but possible", "max 2 pets at once").
- Hard gates for rare things: the scheduler (about 33 picks an hour, never-done activities favoured when everything else is cooling down) makes even low weights recur, so the rare activities also check `B.since(name)` (seconds since last done) and `B.today(name, chance, fromH, toH)`: a hash of name and date decides whether today is a day for it, and a one-hour window inside the range.
- `swim` (`water.js`): about 60% of days, a window between 09:30 and 16:30, 12 h apart at least, full daylight, calm, dry, no shark. He walks to a shore, swims 12–24 px out and does float plus two of dive / lap / lap / wave (shuffled): laps between 8 and 18–26 px off the beach, dives (hidden, bubbles, "PFFAH!"), floating on his back with his hands behind his head, waving at the island. Then back and shake dry. `?swim=float.dive` picks the bits.
- The shark (`CW.sharkLogic`, Node-tested; `CW.shark` in the scene): starts only after a mishap, by chance: a fish that got away 4%, a reef shark released 15%, a raft trip ending in a shark 25%. It stays 16–30 hours and won't come back within 10 days. The fin shows for 2.5–6 minutes, then stays under for 20–60 minutes, only when it isn't dark. It patrols off the shore on his side of the island (closer when he's at the water's edge). Its first sighting and its leaving get a logbook line. Saved as `shark`.
- `glare` (prio 3, once per sighting): half the time he watches it from where he is ("IS THAT A SHARK?", "STILL THERE..."), otherwise he walks to the edge, shouts, shakes his fist, and 40% throws a shell (the fin goes under for 20–40 minutes). While it's around: no swim, floatie, surf or raft launch, and 30% of fish that get loose are taken by the shark ("HEY! THAT WAS MINE"). `?stalker` starts it now.
- Football (`salvage.js`): rare items are rolled first, the ball at 1% per wash-up, one at a time. `football` (`toys.js`, 2.5 h apart, daytime, dry): keepy-uppies with a counter (record saved as `juggle`, a logbook line at each new ten), headers, a shot at the palm (25% a coconut falls), and 12% a big kick into the sea: he swims out for it, or (35%, or always with the shark around) it floats off and is gone.
- `daynap` (prio 2): 30% of days, a one-hour window between 13:00 and 17:00, dry and calm, 8–20 minutes asleep in the sand (dreams as in a nap).
- Pets: at most 2 (`pets.js` `MAX_PETS`). With two pets the other kinds stop visiting. A save with more keeps the two with the most visits, and the others leave with a logbook line.

## Things in the sky
Added 2026-12-16 ("airplanes or other things in the sky during the day (not too often). rare").
- `flyby.js`: `CW.flyLogic` (Node-tested) counts down minutes of daylight only (dark < 0.25, no storm, no real rain, not his bedtime): the first one 30–150 minutes in, then 200–480 minutes apart, so about 1.5 a day in December and 2–3 in summer. Saved as `fly` (`left`, `seen` per kind, last banner) in the world save.
- Kinds (weights): jet 40 (high, behind the clouds, a contrail that spreads and fades over 2.5 minutes), banner plane 13 (ten texts, never the same twice in a row, each with his answer), geese 14 (×2.2 in Mar, Apr, Sep–Nov, ×0.4 in Jun, Jul, Dec, Jan), helicopter 10 (stops over the island for 4–7 s), balloon 8 (drifts with the wind, 3–5 minutes across), airship 5, UFO 0.5 (about once in a hundred days: flies in, hovers over the sea next to the island, shines a light into the water, shoots off upwards).
- His reaction `skywatch`: a pending event (prio 2.5) that interrupts only pottering about (wander, sunbathing, reading, ukulele, juggling, doodles, shells, sandcastle, gull, drinks, tinkering, keepsakes, seaweed); the UFO interrupts any prio-2 activity. Otherwise a prio-3 calm pick while it's still in sight, and 35% a shout from where he is. A line in the logbook once a day per kind; a plane only the first time and 30% after. The evening thought mentions a UFO, a helicopter, balloon or banner. `?fly=<kind>`.

## Less repetition
- Never the same activity twice in a row, and the last three calm picks are skipped while there is anything else.
- Freshness: each activity's chance drops to ~1% right after he does it and recovers over its recovery time (2–6 h for hobbies, 90 min for fishing). Last-done times are persisted, so a restart doesn't reset this.
- Cool-down: within the first quarter of its recovery time an activity is not a candidate at all. If that leaves nothing but what he just did (a run of short activities), the three most-recovered ones are the candidates.
- Rituals (sunset, jacks, yoga, tally) happen once per recovery time; they never loop.
- Pace (tuned with a 14-hour simulated day): about 45 activities an hour, including idle rests of 1–2 minutes (sitting or lying in the sand). Lunch counts as day, and dinner as day or evening depending on the light, so mealtimes keep the full mix.
- Time of day sets the mix: building and yoga in the morning, hobbies in the afternoon, ukulele, fire, reading and stars in the evening.
- Variants inside activities (what he draws in the sand, what he says, how many tries).

## Testing
Pure logic in `projects.js` (`CW.projLogic`), `sched.js` (`CW.schedLogic`), `finds.js` (`CW.findLogic`), `salvage.js` (`CW.salvageLogic`), `pets.js` (`CW.petLogic`), `geo.js` (`CW.geo`) and `journal.js` (`CW.journalLogic`) has Node tests (100; `water.js` `CW.sharkLogic` and `flyby.js` `CW.flyLogic` too). Visuals are checked with headless screenshots: `?proj=hut:5,garden:2` sets stages, `act=<hobby>` forces an activity, and `salvage=`, `pets=`, `wash=`, `visit=`, `sealife=`, `night=`, `daynight=0`, `tz=`, `rain=`, `rainbow`, `dream=`, `stalker`, `swim=` and `fly=` set up the newer features. The logbook has `logbook.html?demo&tab=catches`.
