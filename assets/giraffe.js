import { createMotion } from './giraffe-motion.js?v=1';
import { installEdge } from './giraffe-edge.js?v=4';

// Anatomical landmarks at the horizontal reach and the final bite.
// Head, horns and muzzle share a rigid transform. Feet move apart before the neck lowers.
const pose = {
  '196,172': [197,182,197,187],
  '214,166': [220,176,221,190],
  '231,155': [243,169,249,192],
  '243,141': [266,165,275,205],
  '254,128': [289,164,298,221],
  '265,109': [310,164,319,243],
  '275,91': [335,163,337,266],
  '284,70': [360,164,353,291],
  '307,79': [365,189,337,308],
  '297,101': [343,191,317,285],
  '289,123': [321,196,296,265],
  '282,145': [300,201,278,251],
  '275,164': [282,211,265,245],
  '269,188': [270,222,254,248],
  '267,207': [263,233,247,253],
  '260,226': [252,241,238,257],
  '249,236': [240,248,226,263],
  '232,241': [223,253,210,266],
  '215,245': [208,254,197,266],
  '190,248': [185,255,180,260],
  '173,245': [170,250,164,253],
  '152,243': [150,246,147,248],
  '191.8,189.3': [191,196,190,201],
  '266.8,155': [283,194,281,237],
  '225.3,202.8': [220,216,211,224],
  '239.8,191.6': [239,214,229,230],
  '270.7,132.4': [305,180,301,250],
  '250.2,208.1': [246,227,232,245],
  '256.6,141.7': [281,179,286,224],
  '225.5,227.7': [218,237,206,252],
  '198.7,199.9': [196,209,193,212],
  '173.8,230': [171,234,166,238],
  '281.8,106.4': [326,178,320,269],
  '265.4,173.5': [272,205,266,234],
  '192.5,231.1': [189,237,182,244],
  '238.9,225.3': [231,236,217,249],
  '244,175.9': [251,203,246,220],
  '209.2,185.5': [211,195,210,206],
  '203.4,235': [199,244,189,255],
  '210.9,217.5': [206,225,198,235],
  '247.2,160.3': [263,184,262,215],
  '229.6,173.1': [232,190,237,209],
  '290.2,83': [350,177,337,286],
  '220.2,190.5': [223,204,218,216],
  '252.9,188.6': [258,214,246,235],
  '174,177': [174,182,174,184],
  '180.3,191.2': [180,197,180,200],
  '154,195': [154,198,154,199],
  '155,180': [155,182,155,183],
  '198.4,213.7': [196,220,189,226]
};

const clamp = x => Math.min(1, Math.max(0, x));
const mix = (a, b, t) => a + (b - a) * t;
const through = (a, mid, b, t) => mix(a, b, t) + (mid - (a + b) / 2) * 4 * t * (1 - t);
const smooth = t => t * t * (3 - 2 * t);
const round = x => Math.round(x * 100) / 100;

// Every triangle, outline, edge and dot in a limb shares its vertices.
// The artwork uses absolute M/L x,y pairs. Bind them once, then move only changed shapes.
function bindLimb(group) {
  const vertices = new Map();
  function vertex(key) {
    if (!vertices.has(key)) {
      const [x, y] = key.split(',').map(Number);
      vertices.set(key, { x, y, xy: key, pose: pose[key] });
    }
    return vertices.get(key);
  }
  const paths = [...group.querySelectorAll('path')].map(path => {
    const d = path.getAttribute('d');
    const parts = d.split(/(\d+(?:\.\d+)?,\d+(?:\.\d+)?)/);
    const refs = parts.map((part, i) => i % 2 ? vertex(part) : part);
    return { path, refs, d };
  });
  const dots = [...group.querySelectorAll('circle')].map(dot => {
    const point = vertex(dot.getAttribute('cx') + ',' + dot.getAttribute('cy'));
    return { dot, point };
  });
  return {
    name: group.dataset.limb,
    points: [...vertices.values()],
    paint() {
      for (const shape of paths) {
        let d = '';
        for (const part of shape.refs) d += part.xy ?? part;
        if (d === shape.d) continue;
        shape.path.setAttribute('d', d);
        shape.d = d;
      }
      for (const { dot, point } of dots) {
        if (!point.changed) continue;
        dot.setAttribute('cx', point.u);
        dot.setAttribute('cy', point.v);
      }
    }
  };
}

function bindArtwork(button) {
  const parts = {};
  for (const part of button.querySelectorAll('[data-piece]')) parts[part.dataset.piece] = part;
  const limbs = [...button.querySelectorAll('[data-limb]')].map(bindLimb);
  let wasDown = false;

  return function draw({ bend, sleep, lookX, lookY, chew, nod, blink, stars }) {
    const tilt = (.384 * lookY + .055 * lookX) * (1 - bend);
    const lean = (17 * lookX + 5 * lookY) * (1 - bend) + sleep * 13 + 2 * nod;
    const hx = through(300, 389, 351, bend) + lean;
    const hy = through(54, 176, 321, bend) + lean * .44 + chew;
    const angle = through(0, .49, 1.03, bend) + tilt + .25 * nod + .36 * sleep - .016 * chew;
    const c = Math.cos(angle), s = Math.sin(angle);
    const stance = smooth(clamp(bend * 1.3));
    for (const limb of limbs) {
      if (!bend && !wasDown && limb.name !== 'body' && limb.name !== 'tail') continue;
      for (const p of limb.points) {
        const { x, y } = p;
        let u = x, v = y;
        if (limb.name === 'body') {
          if (y < 68 || x >= 333) {
            u = hx + c * (x - 300) - s * (y - 54);
            v = hy + s * (x - 300) + c * (y - 54);
          } else if (p.pose) {
            const [midX, midY, toX, toY] = p.pose;
            const w = clamp((176 - y) / 115);
            u = through(x, midX, toX, bend) + lean * w;
            v = through(y, midY, toY, bend) + (lean * .44 + chew) * w;
          }
        } else if (limb.name === 'tail') {
          const a = (-nod * .22 + bend * .12) * clamp((122 - x) / 85);
          u = 120 + (x - 120) * Math.cos(a) - (y - 192) * Math.sin(a);
          v = 192 + (x - 120) * Math.sin(a) + (y - 192) * Math.cos(a);
        } else if (limb.name.startsWith('front')) {
          const near = limb.name === 'front-near', w = clamp((y - 224) / 147);
          u += mix(-17 * bend, (near ? -48 : 22) * stance, w);
          v += 29 * bend * (1 - w) - (near ? 8 : 6) * Math.sin(Math.PI * stance) * w;
          if (near) u += 6 * bend * Math.sin(Math.PI * w);
        } else if (limb.name === 'back-far') {
          const shift = 4 * bend * (1 - clamp((y - 236) / 148));
          u -= shift;
          v += shift;
        }
        p.u = round(u);
        p.v = round(v);
        const xy = p.u + ',' + p.v;
        p.changed = p.xy !== xy;
        p.xy = xy;
      }
      limb.paint();
    }
    wasDown = bend > 0;
    parts.face.setAttribute('transform', 'translate(' + hx + ' ' + hy + ') rotate(' + angle * 180 / Math.PI + ') translate(-300 -54)');
    const grass = smooth(clamp((bend - .05) * 2.2));
    const height = grass * (1 - .19 * bend + chew * .018);
    parts.grass.setAttribute('opacity', grass);
    parts.grass.setAttribute('transform', 'translate(0 389) scale(1 ' + height + ') translate(0 -389)');
    parts.sky.setAttribute('opacity', stars ? 1 : 0);
    parts.hat.setAttribute('opacity', smooth(sleep));
    const closed = Math.max(smooth(sleep), blink);
    parts.pupil.setAttribute('opacity', 1 - closed);
    parts.lid.setAttribute('opacity', closed);
    parts.pupil.setAttribute('cx', 322 + lookX * 2);
    parts.pupil.setAttribute('cy', 44 + lookY * 1.8);
  };
}

function greet(button) {
  const draw = bindArtwork(button);
  const motion = createMotion(button, render);
  const talk = button.nextElementSibling;
  const [hmm, why, answer] = talk.children;
  let night, hasGrazed = false, taps = 0;
  let x = 0, y = 0, lookX = 0, lookY = 0, sleep = 0;
  let bend = 0, startBend = 0, velocity = 0, carry = 0;
  let chew = 0, nod = 0, blink = 0;
  let nodding = false, blinking = false;
  const feeding = () => motion.phase === 'lower' || motion.phase === 'chew';

  function planGraze() {
    motion.cancel('phase');
    if (motion.phase !== 'idle' || taps || motion.reduced) return;
    motion.later('phase', hasGrazed ? 60000 : 5000, () => {
      hasGrazed = true;
      enter('lower');
    });
  }

  function planBlink() {
    motion.cancel('blink');
    if (motion.reduced || motion.phase === 'sleep') return;
    motion.later('blink', 4100 + Math.random() * 6200, () => {
      if (!feeding()) {
        blinking = true;
        motion.request();
        motion.later('open', 135, () => { blinking = false; motion.request(); });
      }
      planBlink();
    });
  }

  function enter(next) {
    if (motion.phase === next) return;
    startBend = bend;
    carry = motion.phase === 'lower' ? velocity : 0;
    motion.enter(next);
    if (next === 'idle') planGraze();
    if (next === 'sleep') lookAhead();
    planBlink();
  }

  function wake() {
    enter('awake');
    motion.later('phase', 11000, () => enter('sleep'));
  }

  function render(age) {
    const { phase, reduced, approach } = motion;
    // Lifting always starts at the last painted height, even halfway down.
    if (phase === 'lower') {
      const t = clamp(age / 1570);
      bend = smooth(t);
      velocity = 6 * t * (1 - t) / 1570;
      if (t === 1) enter('chew');
      else motion.request();
    } else if (phase === 'chew') {
      chew = 3.5 * Math.sin(age * .0105) * smooth(clamp((2080 - age) / 220));
      if (age >= 2080) enter('lift');
      else motion.request();
    } else if (phase === 'lift') {
      const duration = Math.max(240, 1300 * Math.sqrt(startBend));
      const t = reduced ? 1 : clamp(age / duration);
      // Ease out the downward velocity over the first part of a reversal.
      const coast = carry * age * (1 - clamp(age / 240)) ** 3;
      bend = t === 1 ? 0 : clamp(startBend * (1 - smooth(t)) + coast);
      chew = approach(chew, 0, 65);
      if (t < 1) motion.request();
      else if (night && taps) wake();
      else enter(night ? 'sleep' : 'idle');
    }
    const asleep = motion.phase === 'sleep';
    const follow = !asleep && !feeding() && !reduced;
    sleep = approach(sleep, +asleep, 190);
    lookX = approach(lookX, follow ? x : 0, 115);
    lookY = approach(lookY, follow ? y : 0, 115);
    nod = approach(nod, nodding && !reduced ? 1 : 0, nodding ? 100 : 135);
    blink = approach(blink, blinking && !reduced ? 1 : 0, 32);
    draw({ bend, sleep, lookX, lookY, chew, nod, blink, stars: night && !taps });
  }

  function activity() {
    if (!motion.active) return;
    if (feeding()) enter('lift');
    else if (motion.phase === 'idle') planGraze();
  }

  function lookAt(event) {
    if (!motion.active || motion.reduced || event.pointerType === 'touch' || motion.phase === 'sleep') return;
    if (button.contains(event.target)) activity();
    const r = button.getBoundingClientRect();
    if (!r.width || !r.height) return;
    // The drawing faces left, so its local x-axis starts at the right edge.
    const dx = (r.right - event.clientX) / r.width;
    const dy = (event.clientY - r.top) / r.height;
    const near = dx > -.22 && dx < 1.22 && dy > -.2 && dy < 1.2;
    const nextX = near ? 2 * clamp((dx - .73) * 2.25 + .5) - 1 : 0;
    const nextY = near ? 2 * clamp((dy - .11) * 1.5 + .5) - 1 : 0;
    if (nextX === x && nextY === y) return;
    x = nextX;
    y = nextY;
    motion.request();
  }

  function lookAhead() {
    if (!x && !y) return;
    x = y = 0;
    motion.request();
  }

  function quiet() {
    if (!taps) return;
    motion.cancel('speech');
    taps = 0;
    talk.classList.remove('speaking');
    if (motion.phase === 'idle') planGraze();
    motion.request();
  }

  button.disabled = false;
  button.addEventListener('click', () => {
    if (!motion.active) return;
    taps = taps % 3 + 1;
    activity();
    if (night && motion.phase !== 'lift') wake();
    nodding = true;
    motion.later('nod', 180, () => { nodding = false; motion.request(); });
    hmm.hidden = taps !== 1;
    why.hidden = taps < 2;
    answer.hidden = taps !== 3;
    talk.classList.toggle('answer', taps === 3);
    talk.classList.add('speaking');
    motion.later('speech', taps === 3 ? 7500 : 3950, quiet);
    motion.request();
  });
  button.addEventListener('keydown', event => {
    if (event.key === 'Escape') quiet();
  });
  document.addEventListener('pointermove', lookAt, { passive: true });
  document.addEventListener('pointerleave', lookAhead);
  document.addEventListener('scroll', lookAhead, { passive: true });
  button.addEventListener('pointerdown', activity, { passive: true });

  return (visible, isNight, reduced) => {
    const changed = motion.reduced !== reduced;
    motion.resume(visible, reduced);
    if (night !== isNight || changed) {
      const initial = night === undefined;
      const clockChanged = night !== isNight;
      night = isNight;
      if (initial) sleep = +night;
      if (feeding()) enter('lift');
      else if (clockChanged && motion.phase !== 'lift') enter(night ? 'sleep' : 'idle');
      if (changed) {
        if (motion.phase === 'idle') planGraze();
        planBlink();
      }
      motion.request();
    }
  };
}

// One owner for visibility, local time, modal dialogs and page changes.
export function installGiraffe(home, reduced, punctuation) {
  const button = home.querySelector('button.giraffe');
  const artwork = button.querySelector('svg').cloneNode(true);
  const hero = greet(button);
  const edge = installEdge(artwork, home, punctuation);
  const header = document.querySelector('header');
  const dialog = document.querySelector('#citation');
  let route, question, clock, night;

  function layout() {
    const active = !document.hidden && !dialog?.open;
    const top = Math.max(0, header.getBoundingClientRect().bottom);
    const rect = route === '/' ? button.getBoundingClientRect() : null;
    const visible = !!rect && rect.bottom > top && rect.top < window.innerHeight;
    hero(active && visible, night, reduced.matches);
    edge({ active, night, route, question, top, bottom: rect?.bottom, reduced: reduced.matches });
  }

  function sync() {
    clearTimeout(clock);
    const now = new Date();
    night = now.getHours() >= 23 || now.getHours() < 6;
    layout();
    if (!document.hidden) clock = setTimeout(sync, 60000 - now.getTime() % 60000);
  }

  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', sync);
  window.addEventListener('focus', sync);
  window.addEventListener('scroll', layout, { passive: true });
  window.addEventListener('resize', layout);
  reduced.addEventListener('change', sync);
  if (dialog) new MutationObserver(sync).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  return (path, asking) => {
    route = path;
    question = asking;
    sync();
  };
}
