# Castaway desktop

A pixel-art castaway on a tiny island, living on your Windows desktop behind the icons.

## Install

1. Download `CastawayDesktop-Setup-<version>.exe` from the [Releases](../../releases) page.
2. Run it. Windows will probably say it protected your PC, because the app isn't code-signed: click **More info**, then **Run anyway**.
3. Click **Install**. It installs just for you (no admin rights) in `%LOCALAPPDATA%\Programs\Castaway Desktop`, adds Castaway Desktop to the Start menu, and starts with Windows unless you untick that.

He moves in right away: show the desktop (Win+D) to see him. Right-click the palm tree in the system tray for his logbook and the settings.

To update, run the setup of the new version: it closes the running island, installs over it and keeps your save (his island stays as it is). What changed in each version is in [CHANGELOG.md](CHANGELOG.md).

- Needs 64-bit Windows 10 or 11 and the Microsoft Edge WebView2 Runtime, which is part of Windows 11 (the setup links to it if it's missing). No .NET install needed. Made and tested on Windows 11; Windows 10 should work but hasn't been tried.
- To remove it: **Settings › Apps › Installed apps › Castaway Desktop › Uninstall**. His island (`%LOCALAPPDATA%\Castaway`) is kept, unless you tick the box to delete it too.
- The app doesn't use the internet. Everything it knows about your PC stays on your PC.

## What he does

He can be a she: **Castaway › Man / Woman** in the tray menu. She looks like him with a pink headband, a coral tank top and a ponytail instead of a beard; the ponytail grows a little over the days, and after a restart she cuts it (where he shaves). **Castaway › Give a name...** names your castaway: it heads the logbook ("Robin's logbook"), turns up now and then in what they say to themselves ("GOOD MORNING ROBIN"), and they answer to it straight away ("CALL ME ROBIN!"). The rest of this page says "he"; read "she" if you like.

The island reacts to your PC (the weather is its own, see Weather):

| Your PC | On the island |
|---|---|
| Clock and date | Real sunrise, sunset, moon phase and stars where you are (worked out from the PC's time zone). He goes to bed somewhere between 21:00 and 23:00 (a different time each night) and gets up a little before sunrise (06:30 at the earliest, 08:00 at the latest), does jumping jacks in the morning, fishes and cooks at lunch (12:00) and dinner (18:00), and lights a fire when it gets dark. Santa hat and palm-tree lights in December, fireworks at midnight on New Year's Eve, sunglasses in July and August, a coconut lantern at Halloween and an egg hunt at Easter (see below). Day and night can be switched off in the tray menu. |
| Free space on C: | Not used: each island gets its own size once, somewhere between 82% and full size (82% is the smallest where everything he builds still fits). (With `islandFromDisk: true` in `config.js` the island follows the free space on C: instead.) |
| Recycle Bin | Junk washes ashore. Empty the bin and he burns the junk in a bonfire. |
| Days since last restart | Beard length (ponytail length for a woman). After a restart he shaves it off (she cuts it). |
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

There are 44 kinds to catch, from butterflyfish, goatfish and emperors on the reef to wahoo, giant trevally, cobia, tarpon, sailfish, dogtooth tuna and, very rarely, a blue marlin.

Heavy fighters (8 kg and up) are a battle: two to five and a half minutes. He jumps up and leans back, the fish takes line and drags him to the water's edge, he pumps it back, they both rest ("MY ARMS..."), and jumpers like marlin, sailfish and tarpon leap out of the water on the line. The heavier the fish, the likelier it gets away in the end: from about 1 in 6 for a 10 kg tuna to more than half for a big marlin. Win or lose, it goes in the logbook.

### Talking to himself

Every 15 to 35 minutes, while he's doing something easy, he says something to nobody in particular: "I MISS SOCKS", "NOTE TO SELF: BUY BOAT", "AT LEAST NO EMAILS". Now and then it fits the moment, the season or what he's wearing: "GOOD MORNING ME", "NICE DAY FOR A DUCK", "I HOPE SANTA HAS A BOAT", "TRICK OR TREAT? ANYONE?", "IMPORTANT MEETING AT 3".

### Kitchen

A pantry fills up as he goes: fish, coconuts from the palm, vegetables from the garden, clams dug at low tide, a crab if he catches it (half the time it gets away), seaweed, rainwater after storms. At lunch and dinner he cooks something he can make and hasn't had lately: grilled fish on a stick, fish soup, sushi, pumpkin stew, grilled crab, steamed clams, roast corn, a veggie skewer, an island salad. If there's no fish, he goes fishing first. Drinks fit the time of day: leaf tea in the morning, coconut water or rainwater in the heat, a piña colada with an umbrella at sunset.

### Free time

Ukulele by the fire, reading (sometimes he dozes off), flying a kite when it's windy, juggling coconuts, morning yoga or jumping jacks, drawing in the sand, writing a message in a bottle and throwing it out, feeding the gull, collecting shells, stargazing with a telescope (shooting stars!), the spyglass on the lookout, a day count on a tally board, the radio (if one washed up) and changing outfits (once he has clothes). Plus the old ones: sandcastles, a bottle washing up, a ship that never stops, a coconut on the head, sunbathing.

He doesn't repeat himself: what he did recently waits its turn, the last three things are never picked again straight away, and rituals like the sunset happen once.

### Treasures

Now and then something drifts in on the waves: roughly every 40 minutes to 2 hours, and within minutes after a storm. He spots it ("!"), digs it out of the sand, holds it up and reacts, then keeps it. The first time he knocks together a sea chest by the fire; from then on his three best finds sit on and around the chest.

| How rare | What washes up | What he does with it later |
|---|---|---|
| Common (~60%) | sea glass, starfish, conch, glass float | holds the sea glass up to the sun, blows the conch ("TOOOOOT!", sometimes a gull answers) |
| Uncommon (~30%) | gold coin, rubber duck, compass, pocket watch, ship in a bottle | flips the coin ("HEADS!"), floats the duck in the shallows, checks the compass, winds the watch ("STILL 3:15"), admires the ship |
| Rare (~8%) | ship's bell, treasure map, pearl, captain's hat | hangs the bell under the hut eave and rings it, marches the shore in the captain's hat |
| Legendary (~0.4%) | sunken crown | wears it and sits on the beach: "KING OF THE ISLAND" |
| Oddity (each under 1% a day) | toy brick, flip-flop, teddy bear, toy dinosaur, cassette tape, snow globe, puzzle cube, coffee mug | lost-container junk with a remark of its own ("OUCH! STEPPED ON IT", "NOW I NEED THE OTHER ONE"); he admires the teddy, dino, globe, cube and mug now and then |

Something he already owns turns up less often (coins, sea glass and starfish stack). The treasure map leads to a dig: he reads it, paces out from the palm to an open patch of sand, digs, "CLUNK!", and opens a box of gold coins (sometimes with a pearl or a compass). Each map is dug up once.

### Clothes and the wardrobe

Very rarely (each under 1% a day) clothes wash up: a white T-shirt, a Hawaiian shirt, a striped shirt, a baseball cap, a straw hat, a woolly hat, heart-shaped sunglasses and a necktie. He puts them on straight away ("HOW DO I LOOK?"). Once he owns two or more, he hammers a peg rail onto the hut wall: his wardrobe, with whatever he isn't wearing hanging on it.

He picks an outfit each day and changes when the weather asks for it: sunglasses off after dark or in the rain, a hat on in the rain or the midday sun, the woolly hat in the evening and off again in the heat. Now and then he changes just because ("TIME FOR A CHANGE"). Some outfits change what he says to himself ("IMPORTANT MEETING AT 3" in the tie).

### The radio

Just as rare (under 1% a day): a transistor radio. It is mostly static out here. A signal comes through only about three times a day, for one to three minutes, and when it does he drops what he is doing and listens. What's on varies wildly: football ("GOAL!!!"), a pop song he dances to, the shipping forecast, the news, a foreign language, a quiz he shouts the answer to, a numbers station ("7... 3... 9..."), adverts, weather up north, opera he sings along with, his horoscope ("A LONG TRIP BY SEA"), the time signal, a phone-in show he shouts back at, a radio drama that cuts out at the best bit, jazz, a kids' song, a message "for the man on the..." and then static, a cooking show. Each one gets its own diary line. Between signals he tries now and then and gets static.

### Halloween and Easter

In the last week of October he carves a coconut into a lantern (no pumpkins here) that flickers by the hut at night, and bats flutter around the palm. Over the Easter weekend he paints pebbles as eggs, hides them around the island, forgets where, and goes on an egg hunt ("NOW WHERE DID I PUT THEM?"). On Easter Sunday he wears bunny ears folded from palm leaves. Both come with lines of their own ("TRICK OR TREAT? ANYONE?", "I HOPE THE BUNNY CAN SWIM").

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

### Wildlife passing by

In the daytime, something passes by every 12 to 28 minutes, never in a crowd. It's a remote island:
- **Common:** flying fish gliding over the waves, frigatebirds soaring high, boobies that circle and plunge into the sea, white tropicbirds with long tail streamers.
- **Now and then:** terns diving over a passing fish school, jellyfish drifting off a tip of the island (at most once a day).
- **Rare:** a manta ray leaping and belly-flopping (on about half the days, once), and a whale far out, blowing three times and showing its tail (on about 3 days in 10, once). He shouts at those two and writes them in the logbook.

### Dolphins

Very rarely (fewer than 1 day in 100, in the daytime) a small pod of dolphins swims in to one tip of the island and plays there for a minute: rolling over the surface, leaping, and one pokes its head out of the water and chatters at him. He runs to the water's edge, waves back, cheers at every leap and writes about it in the logbook.

### Swimming and the shark

On about half the days, in calm dry weather, he goes for a swim: never far from the beach. He swims a few lengths, floats on his back with his hands behind his head, dives under and comes up with a "PFFAH!", or waves at the island, then shakes himself dry.

Very rarely (about 1 swim in 20) he gets company out there: a couple of dolphins circle him and leap ("WHEEE!"), a sea turtle swims a lap with him (and wins), a school of little fish swirls round him ("IT TICKLES!"), a manta glides right underneath him and then jumps, a jellyfish drifts into him ("OW! OW! OW!") and he swims straight back, or, rarest of all, a shark fin closes in and follows him all the way to the beach ("NOPE. NOPE. NOPE."). Each one goes in the logbook.

Very rarely, after something goes wrong at sea (a fish that got away, a reef shark he let go, a raft trip that ended with a shark), a shark hangs around for the best part of a day. Its fin shows off the shore on his side of the island for a few minutes, goes under, and comes back half an hour or an hour later, while he fishes, plays or just sits. He keeps an eye on it from where he sits, or goes to the water's edge to shout at it ("FIND YOUR OWN FISH") and sometimes throws a shell so it goes under. It may take a fish right off his line. While it's around he doesn't swim, float or surf, and the raft stays on the beach. It won't come back for at least ten days after.

### Weather

The weather is random but fixed per date, so a restart doesn't change it, and it has nothing to do with your PC. About 98% of the daytime is dry (no rain or storm) and about 93% has a clear sky, with a light breeze that changes from day to day:
- **Grey spells:** on about one day in seven, two to five hours of light cloud.
- **Showers:** see Rain below.
- **Storms:** on about one day in 10, roughly three times a month. Dark clouds roll in for three quarters of an hour, then wind, heavy rain, lightning with thunder ("KRAKOOM!") and big waves crashing on the beach, for one to two and a half hours. He takes shelter in the hut, or under the palm with a leaf on his head if there's no hut yet.

### Rain

On about one day in eight a shower passes over in the daytime: 25 to 70 minutes of rain on the sea, with clouds before and after. He shouts "RAIN!" and then hides in the hut (if it has a roof), stands under the palm with a big leaf on his head, catches rainwater in a coconut shell, or takes a free shower. If the sun is out afterwards a rainbow shows up opposite it. Rain puts out the fire, tops up the rainwater, and the pets stay away until it stops.

### Day and night

The sun and moon follow your real sky. Where "your sky" is comes from the PC's time zone: about 200 time zones map to a city (Europe/Brussels is Brussels, America/New_York is New York), and anything else falls back to a spot worked out from the UTC offset. No location permission, no network. To pin a place, put `lat` and `lon` in `config.js`. The tray menu shows the place it uses (**Sun and moon over Brussels**).

**Day and night** in the tray menu switches it off: the island stays in daylight around the clock, he never goes to bed, and he writes in his logbook after 19:00 instead of by the evening fire. The setting is kept in `%LOCALAPPDATA%\Castaway\settings.json`, together with man or woman and the name.

### Nights

- **Fire.** When it gets dark he lights the fire: kindling from the salvage pile (or twigs from under the palm), a fire drill, some blowing, and sometimes a few tries when the wood is damp. He feeds it during the evening. At bedtime he banks it so embers glow through the night; by morning it's out. A heavy storm puts it out.
- **Bedtime.** He writes in his logbook if he hasn't yet, banks the fire, says good night to his pets and yawns his way into the hut, the hammock or the sand. While he's in the hut a candle flickers faintly in the window, and the lantern by the door flickers through the night.
- **In his sleep.** Zzz, some sleep-talk, and a dream in a thought bubble every hour or so (and often one right away when you look at the desktop while he's asleep): a ship that stops for him, a feast, the fish of his life, home, flying with the gulls, treasure, one of his pets, snow in winter. Now and then a shark chases his raft and he wakes up with a start. He sometimes dreams when he dozes off in the hammock or over his book too ("WHAT A DREAM"), and some mornings a dream goes in the logbook.
- **Waking up at night.** Most nights something wakes him once or twice: a crab clicking on the beach (he goes to look with a torch), a coconut falling, a splash, a ship's horn (he runs out waving the torch), far-off thunder, a nightmare, the parrot squawking, a sleepless hour by the fire, a shooting star, or a midnight snack. Then back to bed.
- **Morning.** He gets up about 45 minutes before sunrise, stretches, and says good morning to his pets.

### Logbook

He keeps a logbook. Open it from the tray menu (**Logbook**), by double-clicking the tray icon, or with `Castaway.exe --logbook`. It has four tabs:

- **Diary.** A page per day, newest first: notable catches (a first, a record, a trophy, anything rare) and one running line with the day's other fish ("Fishing today: 25 sardines, 3 mackerel and a squid. About 4 kg in all."), what washed up, big fish that got away after a fight, pet visits, building work, ships, things in the sky, dolphins, whales and mantas, what was on the radio, Halloween and Easter, storms, rain and rainbows, dreams, raft trips, bottles, what woke him at night, and an evening thought.
- **Catches.** Every species he has caught with how many and the biggest; the ones he hasn't caught yet are grey silhouettes. Below it, the catches worth writing down.
- **Washed ashore.** His treasures, oddities and clothes (unknown ones as silhouettes, and which clothes he's wearing), the salvage pile and the messages in bottles.
- **Friends.** The parrot, the turtle and the little fish: trust hearts, visits, favourite food, whether they have a home or what it would take.

The day numbers match the tally marks on his board. The window reads the same save as the island and updates on its own. Open `scene\logbook.html?demo` in a browser to see sample pages.

### Saved as he goes

Everything he built, caught, cooked, found and is doing right now is saved every 20 seconds, and when the desktop is covered. The app also asks for a save when the battery drops to 10%, before sleep or hibernate, at shutdown or sign-out, and when it exits. After a restart he picks up where he left off (the same task, if that was less than 10 minutes ago). The save lives in the WebView's own storage, with a copy in `%LOCALAPPDATA%\Castaway\state.json`; the newer one wins.

## Running it

- Installed, it lives in `%LOCALAPPDATA%\Programs\Castaway Desktop`; a development build runs from `app\` (see Building). Look for the palm icon in the system tray.
- Tray menu: **Logbook**, **Day and night**, **Castaway** (man or woman, and a name), **Pause**, **Reload scene**, **Preview with test controls**, **Start with Windows**, **Exit**. Double-click the tray icon to open the logbook.
- It pauses when a maximized or fullscreen window covers the desktop, and while the PC is locked.
- `Castaway.exe --exit` stops it from a script. `Castaway.exe --logbook` opens the logbook (and starts the app if it isn't running). `Castaway.exe --uninstall` removes the installed app (what Settings › Apps runs; add `--silent` to skip the question and keep the island); on a development build it only removes it from startup.
- Log: `%LOCALAPPDATA%\Castaway\castaway.log` (what he's doing, what got built while you were away, saves and restores).

## Tweaking

- `scene\js\config.js` in the app folder (installed: `%LOCALAPPDATA%\Programs\Castaway Desktop`, overwritten by an update) holds the location (empty means: from the time zone), sleep and meal hours, nap delay, frame rate and where the island sits. Change it, then choose **Reload scene** in the tray menu.
- Open `scene\index.html?debug=1` in a browser to get sliders for every reading, plus a time-of-day slider and buttons that trigger each scene.
  URL parameters work too, for example `?t=2026-12-31T23:58&wx=storm&bin=200&up=20&speed=10`.
- More preview parameters:

  | Parameter | Effect |
  |---|---|
  | `fresh` | ignore the saved state (start a new island) |
  | `act=ukulele` | start with this activity (any name on the debug buttons) |
  | `warp=30` | fast-forward 30 scene seconds before the first frame |
  | `proj=hut:5,garden:3,raft:5,lookout:0,budget:9` | set the project stages; `budget` is banked work hours, so he builds on screen. Also `basket:3`, `shells:12`, `marks:9` (tally), `tries:2` (raft launches), `trophy:tuna.swordfish`, `doodle:SOS.heart` |
  | `pantry=tomato:2,clams:2,seaweed:1` | stock the pantry (`fish` comes from `basket`, coconuts from the palm) |
  | `fish=golden` | the next bite is this species (any id in `fish.js`, for example `tuna`, `marlin`, `sailfish`, `goatfish`, `golden`, `serpent`) |
  | `battle=win` | every bite is a heavy one (30 kg or more) and a fighter fights; `battle=lose` makes him lose it |
  | `wx=storm` | this weather now (`cloudy`, `rain`, `storm`) |
  | `island=0` | island size, 0 (smallest, 82%) to 1 (full) |
  | `raft=shark` | how the next raft trip ends (`sink`, `shark`, `wave`, `home`) |
  | `finds=coin:5.duck.bell.map` | start with the sea chest and these treasures in it (`id:count`, separated by dots); two or more clothes also give him the wardrobe |
  | `wear=hawaii.strawhat.heartshades.tie` | dress him in these clothes (`tshirt`, `hawaii`, `stripes`, `cap`, `strawhat`, `beanie`, `heartshades`, `tie`) |
  | `radio=football` | lend him the radio (not saved), with that programme coming through after 5 s (`pop`, `football`, `shipping`, `news`, `foreign`, `quiz`, `numbers`, `ads`, `weather`, `opera`, `horoscope`, `pips`, `phonein`, `drama`, `jazz`, `kids`, `message`, `cooking`) |
  | `carved` | the Halloween coconut lantern is already carved (with `t=` in the last week of October) |
  | `find=crown` | the next thing to wash ashore, a few seconds after start (`seaglass`, `starfish`, `conch`, `float`, `coin`, `duck`, `compass`, `watch`, `shipbottle`, `bell`, `map`, `pearl`, `hat`, `crown`, the oddities `brick`, `flipflop`, `teddy`, `dino`, `cassette`, `snowglobe`, `cube`, `mug`, `radio`, or any clothes id from `wear`) |
  | `salvage=wood:3,plank:2,barrel,tire,net` | start with this on the salvage pile (`wood`, `plank`, `rope`, `cloth`, `crate`, `barrel`, `tire`, `net`, `ball`) |
  | `wash=barrel` | the next salvage to wash ashore, a few seconds after start |
  | `pets=bird:home,turtle:3,fish:friend` | pet progress: a trust number, `friend` (no home yet) or `home` (`bird`, `turtle`, `fish`) |
  | `visit=turtle` | this visitor comes by right away |
  | `sealife=shadows` | fish under the water right away (`shadows` or `school`) |
  | `stalker` | the shark is around for the day and shows its fin a few seconds in |
  | `wild=whale` | a wildlife visitor a few seconds in (`flyingfish`, `frigate`, `booby`, `tropicbird`, `jelly`, `manta`, `whale`; `wild` alone picks one) |
  | `dolphins=l` | a pod of dolphins comes by a few seconds in (`l` or `r` for the tip; `dolphins` alone picks one) |
  | `fly=banner` | something flies over a few seconds in (`jet`, `banner`, `heli`, `balloon`, `blimp`, `geese`, `ufo`; `fly` alone picks one) |
  | `swim=float.dive` | what he does on a swim (`act=swim`): `float`, `dive`, `lap`, `wave` |
  | `mate=shark` | company on that swim (`dolphins`, `turtle`, `fish`, `manta`, `jelly`, `shark`, or `any`); `swimside=l` or `r` picks the beach |
  | `disk=0.2&islanddisk` | island size by free disk space (here 20%), as with `islandFromDisk` on |
  | `daynight=0` | day and night off: always daytime |
  | `gender=female&name=robin` | a woman, and a name (as the tray menu's **Castaway** sets them) |
  | `tz=Australia/Sydney` | sun and moon for this time zone's city (`lat=-33.9&lon=151.2` for an exact spot) |
  | `rain=0.7` | rain right now, at this strength (0 to 1) |
  | `rainbow=1` | a rainbow right now (daytime) |
  | `dream=feast` | what he dreams when he naps (`rescue`, `feast`, `bigfish`, `home`, `flying`, `treasure`, `pet`, `snow`, `shark`); add `idle=400` so he naps |
  | `night=crab` | this wakes him 8 s after he falls asleep (`crab`, `coconut`, `splash`, `ship`, `thunder`, `cantsleep`, `nightmare`, `pet`, `stars`, `snack`); add `t=` at night and `warp=` |

  With `proj`, `pantry`, `finds`, `salvage` or `pets` set, nothing is saved, so a preview never touches the real island. `wear`, `radio` and `carved` never touch it either. For Halloween and Easter use `t=`, for example `t=2026-10-31T19:00` or `t=2027-03-28T09:00`.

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
