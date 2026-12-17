// Tunables for the island. Edit freely.
window.CW = window.CW || {};
CW.config = {
  // Where the sun and moon rise and set. null = from this PC's time zone (its main city).
  // To pin it, put numbers here, for example lat: 50.85, lon: 4.35 (Brussels).
  lat: null,
  lon: null,

  // Day and night follow the sun. false = always daytime (the tray menu's "Day and night" sets this too).
  dayNight: true,

  // Who lives on the island: 'male' or 'female', and a name ('' for none). The tray menu's "Castaway" sets these.
  gender: 'male',
  name: '',

  // His day, in local hours (sleep wraps past midnight). Bedtime is somewhere in sleepFrom, a different time
  // each night (a single number = always that time).
  sleepFrom: [21.0, 23.0],
  sleepTo: 6.5,
  morning: [6.5, 9.0],
  lunch: [12.0, 13.0],
  dinner: [18.0, 19.5],

  napAfterSec: 300,   // no keyboard/mouse for this long -> he naps
  fps: 15,            // pixel art does not need more; keeps the laptop cool
  artHeight: 288,     // virtual pixels from top to bottom of the screen
  islandX: 0.62,      // island centre as a fraction of screen width (icons live on the left)
  islandFromDisk: false, // true: island size follows free space on C: (off: each island gets its own size, 82-100%)
};
