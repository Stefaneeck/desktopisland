// Pets: meeting a visitor (shy at first, then fed until it trusts him), building it a home from his
// salvage once they are friends, and spending time with the pets that live on the island.
(function () {
  const B = CW.brain, A = B.A;
  const { hold, walkTo, headY, hop, hammer, say, rnd, pick, log } = B.h;
  const G = () => CW.guy, W = () => CW.world, FX = () => CW.fx, S = () => CW.structures;
  const PL = CW.petLogic, PT = CW.pets, SV = CW.salvage;
  const KINDS = Object.keys(PL.KINDS);
  const nowMs = () => CW.env.now.getTime();
  const CALL = { bird: 'BIRDIE', turtle: 'TURTLE', fish: 'FISHY' };

  // Where to stand to be `dist` px from the animal, on his side of it.
  function near(v, dist) {
    const guy = G(), w = W(), side = guy.x < v.x ? -1 : 1;
    return w.clampX(v.x + side * dist);
  }
  // What he gives it: its favourite from the pantry if he has some, otherwise whatever is around.
  function food(kind) {
    const st = S(), K = PL.KINDS[kind];
    if ((st.pantry[K.food] | 0) > 0) return { fav: true, prop: K.food, say: K.food === 'corn' ? 'CORN!' : K.food === 'clams' ? 'CLAMS!' : 'SEAWEED!' };
    return { fav: false, prop: kind === 'fish' ? null : 'fruit', say: kind === 'fish' ? 'CRUMBS?' : 'A SNACK?' };
  }
  const missing = (kind) => {
    const opts = PL.HOUSE[kind], have = S().salvage.have;
    const n = opts[0], out = Object.keys(n).filter((k) => (have[k] | 0) < n[k]);
    return out.length ? out.map((k) => (k === 'wood' ? 'WOOD' : k === 'plank' ? 'PLANKS' : k === 'cloth' ? 'SAILCLOTH' : k.toUpperCase())).join(' AND ') : '';
  };

  // ---- a visitor --------------------------------------------------------------------------------
  A.petvisit = function* () {
    const v = PT.visitor;
    if (!v || v.phase === 'leave') return;
    const guy = G(), w = W(), st = S(), pets = st.pets, kind = v.kind, K = PL.KINDS[kind];
    const before = pets[kind].trust, stg = PL.stage(kind, before);
    v.engaged = true;
    guy.face = v.x > guy.x ? 1 : -1;
    say('!', 1.2);
    yield* hold('stand', 1.2, null, { head: kind === 'bird' ? -20 : 10 });
    // Let it settle first.
    yield* hold('stand', 25, () => (v.phase === 'arrive' ? undefined : false), { head: kind === 'bird' ? -16 : 8 });
    let fed = false, fav = false;
    if (stg === 'wild') {
      say(pets[kind].visits === 0 ? 'A ' + K.name + '!' : pick(['HELLO?', 'HI THERE', 'YOU AGAIN?']), 1.8);
      yield* hold('stand', 1.8, null, { head: kind === 'bird' ? -16 : 8 });
      // He creeps closer; it does not wait for that.
      yield* walkTo(() => near(v, PL.reach(kind, before) - 3), { speed: 5 });
      PT.scare();
      say(pick(['AWW', 'COME BACK!', 'SHY ONE']), 1.8);
      yield* hold('stand', 2.5, null, { head: 12 });
    } else {
      const f = food(kind);
      // To the pantry by the fire for something to give it.
      const kx = w.fire.x + (w.cx > w.fire.x ? 18 : -18);
      yield* walkTo(kx);
      yield* hold('crouch', 0.9);
      if (f.fav) { st.pantry = CW.foodLogic.consume({ needs: { [K.food]: 1 } }, st.pantry); st.save(); }
      guy.prop = f.prop;
      say(f.say, 1.4);
      if (v.phase === 'leave') { guy.prop = null; return; }
      yield* walkTo(() => near(v, PL.reach(kind, before) + (kind === 'fish' ? 2 : 6)), { speed: 9 });
      guy.face = v.x > guy.x ? 1 : -1;
      yield* hold('crouch', 0.8, null, { a1s: 85, a1e: 0 });
      guy.prop = null;
      const fx = kind === 'fish' ? (guy.face > 0 ? w.shoreR + 2 : w.shoreL - 2) : guy.x + guy.face * 5;
      if (kind === 'fish') for (let i = 0; i < 4; i++) FX().puff(fx, w.wl - 1, [220, 200, 150], 1);
      PT.feed(fx);
      yield* hold('crouch', 45, () => (v.ate || v.phase === 'leave' ? false : undefined), { a1s: 50, head: 10 });
      fed = !!v.ate; fav = f.fav;
      if (fed && stg === 'curious') {
        // Close enough to touch.
        say(kind === 'bird' ? 'GOOD BIRD' : kind === 'turtle' ? 'NICE SHELL' : 'TICKLES!', 1.6);
        yield* hold('crouch', 2.5, (t) => { guy.target.a1s = 75 + Math.sin(t * 8) * 10; guy.target.a1e = 10; });
      }
    }
    const r = PL.visit(pets, kind, { fed, fav });
    pets.nextAt[kind] = nowMs() + PL.gapMin(kind) * 60e3;
    st.save();
    log(`${kind} visit: trust ${r.before} -> ${r.after}/${K.need}` + (r.friend ? ' (friends!)' : ''));
    const ev = r.friend ? 'friend' : stg === 'wild' ? 'flee' : fed && stg === 'curious' ? 'touch' : fed ? 'fed' : null;
    if (ev && CW.journal) CW.journal.add('pet', CW.journalLogic.petLine(kind, ev, K.name, K.pet), { kind, ev });
    if (r.friend) {
      yield* hold('stand', 1);
      say('I WILL CALL YOU ' + K.pet, 2.4);
      yield* hop(1.6);
      log(`befriended the ${kind}: ${K.pet}`);
    } else if (PL.stage(kind, r.after) === 'friend') {
      say(PL.houseNeeds(kind, st.salvage.have) ? 'I WILL BUILD YOU A HOME' : 'A HOME... NEED ' + missing(kind), 2.2);
      yield* hold('stand', 2.2);
    }
    PT.dismiss();
    if (stg !== 'wild') {
      say(pick(['BYE ' + (r.after >= K.need ? K.pet : CALL[kind]), 'COME AGAIN', 'SEE YOU']), 1.6);
      yield* hold('stand', 1.8, (t) => { guy.target.a1s = 160; guy.target.a1e = 20 + Math.sin(t * 10) * 25; });
    }
  };
  B.addCalm('petvisit', 3, (e) => (PT.visitor && PT.visitor.phase !== 'leave' && e.storm < 0.4 ? 35 : 0), 1);

  // ---- a home for a friend -------------------------------------------------------------------------
  const homeless = () => KINDS.filter((k) => { const p = S().pets[k]; return PL.stage(k, p.trust) === 'friend' && !p.home; });

  A.pethouse = function* (data, p) {
    const guy = G(), w = W(), st = S(), pets = st.pets;
    const kind = p.kind || homeless().find((k) => PL.houseNeeds(k, st.salvage.have));
    if (!kind || pets[kind].home) return;
    p.kind = kind;
    const K = PL.KINDS[kind];
    if (!p.took) {
      const needs = PL.houseNeeds(kind, st.salvage.have);
      if (!needs) return;
      if (Object.keys(needs).length) {
        yield* walkTo(SV.pileX() - 2);
        yield* hold('crouch', 1.2);
        if (!st.useSalvage(needs)) return;
      }
      p.took = true; p.mat = needs.crate ? 'crate' : needs.plank ? 'plank' : needs.wood ? 'wood' : null;
      say('A HOME FOR ' + K.pet, 2);
    }
    try {
      if (kind === 'bird') {
        const h = PT.birdhouse();
        guy.prop = 'salvage'; guy.salvageId = p.mat || 'plank';
        yield* walkTo(h.x - 7, { carry: true, speed: 12 });
        guy.face = 1;
        guy.prop = null; guy.salvageId = null;
        yield* hammer(rnd(10, 16), 'kneel');
        say('UP IT GOES', 1.4);
        yield* hold('cheer', 2.2, (t) => { guy.hop = Math.max(0, Math.sin(t * 3)) * 1; });
        guy.hop = 0;
        yield* hammer(rnd(4, 7), 'stand');
      } else if (kind === 'turtle') {
        guy.prop = 'salvage'; guy.salvageId = 'wood';
        yield* walkTo(w.shoreL + 1, { carry: true, speed: 11 });
        guy.face = -1;
        guy.prop = null; guy.salvageId = null;
        const r = PT.turtleRaft();
        yield* hammer(rnd(12, 18), 'stand');
        for (let i = 0; i < 4; i++) FX().splash(r.x + rnd(-6, 6), Math.round(w.wl), 3);
        say('TIED IT DOWN', 1.4);
        yield* hold('stand', 1.4);
      } else {
        // Stones from along the beach, one by one, into a ring off the right tip.
        for (p.stones = p.stones || 0; p.stones < 4; p.stones++) {
          yield* walkTo(rnd(w.cx + 20, w.shoreR - 10));
          yield* hold('crouch', 1, null, { a1s: 70 });
          guy.prop = 'stone';
          yield* walkTo(w.shoreR - 1, { speed: 12 });
          guy.face = 1;
          yield* hold('crouch', 1.1, null, { a1s: 80 });
          guy.prop = null;
          FX().splash(PT.pool().x0 + 4 + p.stones * 2, Math.round(w.wl) + 2, 3);
          PT.poolPreview = (p.stones + 1) / 4;
        }
        PT.poolPreview = 1;
      }
      pets[kind].home = true;
      st.save();
      PT.moveIn(kind);
      PT.poolPreview = null;
      log(`built a home for ${K.pet} the ${kind}`);
      if (CW.journal) CW.journal.add('pet', CW.journalLogic.petLine(kind, 'home', K.name, K.pet), { kind, ev: 'home' });
      // Watch it move in.
      guy.face = kind === 'turtle' ? -1 : kind === 'fish' ? 1 : -1;
      yield* hold('stand', kind === 'bird' ? 9 : kind === 'turtle' ? 10 : 3, null, { head: kind === 'bird' ? -18 : 10 });
      say('WELCOME HOME, ' + K.pet, 2.4);
      yield* hop(1.6);
      if (kind === 'bird') PT.say('SQUAWK!', 1.6, 0.6);
    } finally {
      guy.prop = null; guy.salvageId = null; guy.hop = 0;
      if (!pets[kind].home) PT.poolPreview = null;
    }
  };
  B.addCalm('pethouse', 2, (e) => {
    const st = S();
    if (!st.pets || e.dark > 0.4 || e.storm > 0.3 || B.part(e) === 'evening') return 0;
    return homeless().some((k) => PL.houseNeeds(k, st.salvage.have)) ? 25 : 0;
  }, 20);

  // ---- time with a pet ------------------------------------------------------------------------------
  A.petplay = function* (data, p) {
    const guy = G(), w = W(), st = S(), pets = st.pets, env = CW.env;
    const can = KINDS.filter((k) => pets[k].home && PT.live[k] && !(k === 'bird' && PT.live.bird.state === 'sleep'));
    if (!can.length) return;
    const fresh = can.filter((k) => k !== B.lastPet);
    const kind = p.kind && can.includes(p.kind) ? p.kind : pick(fresh.length ? fresh : can);
    p.kind = kind; B.lastPet = kind;
    const K = PL.KINDS[kind];
    try {
      if (kind === 'bird') {
        yield* walkTo(w.palm.x + 12);
        guy.face = -1;
        // A whistle.
        yield* hold('stand', 1.6, () => { if (Math.random() < 0.06) FX().note(guy.x - 3, headY() + 1); }, { head: -14 });
        say(K.pet + '!', 1.2);
        PT.callBird(true);
        yield* hold('stand', 14, () => (PT.live.bird && PT.live.bird.state === 'hand' ? false : undefined), { a1s: 80, a1e: 0, head: -6 });
        const talks = [['WHO IS A GOOD BIRD?', pick([K.pet + '!', 'GOOD BIRD!', 'SQUAWK!'])], ['SAY HELLO', Math.random() < 0.6 ? 'HELLO!' : 'SQUAWK!'], ['WANT A CRACKER?', 'CRACKER!'], ['SING ME SOMETHING', 'LA LA LAAA']];
        const n = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < n; i++) {
          const [a, b] = pick(talks);
          say(a, 1.8);
          yield* hold('stand', 1.9, null, { a1s: 80, a1e: 0, head: -4 });
          PT.say(b, 1.6);
          yield* hold('stand', 1.8, null, { a1s: 80, a1e: 0, head: -4 });
          say(pick(['HA!', 'CLOSE ENOUGH', 'SMART BIRD', 'HEH']), 1.2);
          yield* hold('stand', 1.4, null, { a1s: 80, a1e: 0 });
        }
        PT.callBird(false); // up onto his shoulder for a while
        yield* hold('stand', 1.5);
      } else if (kind === 'turtle') {
        yield* walkTo(w.shoreL + 9);
        guy.face = -1;
        say(K.pet + '!', 1.4);
        PT.call('turtle', w.shoreL + 3);
        yield* hold('stand', 40, () => (PT.live.turtle && !PT.live.turtle.swim && Math.abs(PT.live.turtle.x - (w.shoreL + 3)) < 1 ? false : undefined), { head: 10 });
        yield* hold('crouch', rnd(5, 8), (t) => { guy.target.a1s = 80 + Math.sin(t * 7) * 12; guy.target.a1e = 10; }, { head: 14 });
        say(pick(['GOOD OLD ' + K.pet, 'WHO IS SLOW? YOU ARE', 'NICE SHELL']), 1.8);
        yield* hold('crouch', 2);
        if (Math.random() < 0.45) {
          // A race along the beach. He lets it win.
          say('RACE YOU!', 1.4);
          yield* hold('stand', 1.4);
          say('GO!', 0.8);
          PT.call('turtle', w.shoreL + 16);
          yield* walkTo(w.shoreL + 18, { speed: 1.4 });
          yield* hold('stand', 12, () => (PT.live.turtle && PT.live.turtle.x >= w.shoreL + 15.5 ? false : undefined));
          say(pick(['YOU WIN AGAIN', 'TOO FAST FOR ME']), 1.8);
          yield* hold('stand', 2);
        }
      } else {
        yield* walkTo(w.shoreR - 1);
        guy.face = 1;
        say(K.pet + '!', 1.2);
        PT.call('fish', PT.pool().x0 + 3);
        yield* hold('crouch', 1, null, { a1s: 80 });
        for (let i = 0; i < 4; i++) FX().puff(PT.pool().x0 + 4, w.wl, [220, 200, 150], 1);
        yield* hold('sit', 3, null, { head: 16 });
        if (PT.live.fish) PT.live.fish.jump = 1;
        FX().splash(PT.pool().x0 + 4, w.wl, 3);
        say(pick(['BLUB BLUB', 'HELLO ' + K.pet, 'SHINY FISH']), 1.6);
        yield* hold('sit', rnd(15, 30), () => { if (Math.random() < 0.003) say(pick(['...', 'BLUB'])); }, { head: 14 });
      }
    } finally {
      PT.call('turtle', null); PT.call('fish', null);
      if (PT.live.bird && (PT.live.bird.state === 'hand' || PT.live.bird.state === 'tohand')) PT.callBird(false);
    }
    void env;
  };
  B.addCalm('petplay', 2, (e) => {
    const st = S();
    if (!st.pets || e.storm > 0.3) return 0;
    const n = KINDS.filter((k) => st.pets[k].home && PT.live[k] && (k !== 'bird' || e.dark < 0.45) && (k !== 'fish' || e.dark < 0.6)).length;
    return Math.min(1.4, n * 0.6);
  }, 360);
})();
