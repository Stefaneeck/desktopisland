// Loads the browser scripts (classic scripts on a global CW namespace) into Node for testing.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { CW: {}, Math, Date, console, Map, Intl };
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['config.js', 'mapping.js', 'geo.js', 'icons.js', 'projects.js', 'sched.js', 'fish.js', 'food.js', 'finds.js', 'salvage.js', 'pets.js', 'journal.js', 'water.js', 'flyby.js', 'dolphins.js', 'wildlife.js', 'talk.js', 'radio.js', 'swimmates.js']) {
  const file = path.join(__dirname, '..', 'js', f);
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
}
module.exports = {
  map: ctx.CW.map, config: ctx.CW.config, iconLogic: ctx.CW.iconLogic,
  projLogic: ctx.CW.projLogic, schedLogic: ctx.CW.schedLogic, fishLogic: ctx.CW.fishLogic, foodLogic: ctx.CW.foodLogic, findLogic: ctx.CW.findLogic,
  salvageLogic: ctx.CW.salvageLogic, petLogic: ctx.CW.petLogic, sharkLogic: ctx.CW.sharkLogic, flyLogic: ctx.CW.flyLogic, dolphinLogic: ctx.CW.dolphinLogic, wildLogic: ctx.CW.wildLogic, talkLogic: ctx.CW.talkLogic, radioLogic: ctx.CW.radioLogic, mateLogic: ctx.CW.mateLogic, geo: ctx.CW.geo, journalLogic: ctx.CW.journalLogic,
  CW: ctx.CW, // the whole namespace, for tests that stub the scene (world, island, guy)
};
