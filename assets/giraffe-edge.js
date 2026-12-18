import { createMotion } from './giraffe-motion.js?v=1';

const clamp = t => Math.max(0, Math.min(1, t));
function ease(t) {
  t = clamp(t);
  return t * t * (3 - 2 * t);
}
const text = (en, zh) => document.documentElement.lang === 'zh-CN' ? zh : en;
const px = value => Math.round(value) + 'px';

// The reading background and the visitor at the edge share a single drawing.
export function installEdge(svg, home, punctuation) {
  const edge = document.querySelector('.giraffe-edge');
  const button = edge.querySelector('button');
  const note = edge.querySelector('[role="status"]');
  const motion = createMotion(edge, draw);
  const papers = home.querySelector('#publications');
  const animal = document.createElementNS(svg.namespaceURI, 'g');
  animal.append(...svg.querySelectorAll('[data-limb], [data-piece="face"]'));
  svg.replaceChildren(animal);
  svg.removeAttribute('viewBox');
  edge.prepend(svg);
  const eye = svg.querySelector('[data-piece="pupil"]');
  const lid = svg.querySelector('[data-piece="lid"]');
  const cap = svg.querySelector('[data-piece="hat"]');
  svg.querySelectorAll('[data-limb] circle').forEach((dot, i) => {
    dot.style.setProperty('--dx', px(21 * Math.sin(i * 4.12)));
    dot.style.setProperty('--dy', px(18 * Math.cos(i * 6.53)));
  });

  let route, question, night, language, played = false;
  let width, height, top, space, head, fade, reading, spot, scrollY;
  let near = false, looking = false, titleBottom = 0;
  let opacity = 0, fromOpacity = 0, darkness, exit;
  let amount = 0, fromAmount = 0, reach = 0;
  let gazeX = 0, gazeY = 0, targetX = 0, targetY = 0;
  const structure = () => route === '/why-structure/';
  const knowledge = () => route === '/what-is-knowledge/';

  function clearNote() {
    motion.cancel('note');
    note.hidden = true;
  }

  function say(message) {
    note.textContent = message;
    note.hidden = false;
    motion.later('note', 3200, clearNote);
  }

  function paint(alpha) {
    opacity = alpha;
    svg.style.opacity = alpha;
    edge.hidden = motion.phase === 'shadow' && !alpha && !fade;
  }

  function enter(next) {
    motion.enter(next);
    if (next === 'tips' || next === 'pull') played = true;
    if (next === 'fade') fromOpacity = opacity;
    if (next === 'pull') fromAmount = amount;
    if (next === 'shadow') {
      spot = null;
      near = false;
      amount = reach = gazeX = gazeY = 0;
    }
    if (next === 'away' && !near) waitForReturn();
  }

  // Never swap a visible close-up for the full animal. Keep the exact last pose,
  // including the tilt, hat and eyes, until it has slipped behind the margin.
  function leave() {
    if (!spot || motion.phase === 'leave') return;
    played = true;
    button.disabled = true;
    if (!opacity || motion.phase === 'fade') {
      enter('shadow');
      return;
    }
    exit = {
      pose: animal.getAttribute('transform'), alpha: opacity,
      width: head.width, distance: head.width - head.left + 48
    };
    enter('leave');
  }

  // Stay in the outer margin on large screens. Otherwise follow a gap beside
  // the action links or a diagram, even when the document scrolls.
  function availableSpot(rect, anchor) {
    const middle = top + space * .46;
    const gutter = width - rect.right;
    if (gutter >= 105) {
      return { y: middle, k: Math.min(1.6, (gutter - 5) / 137, space / 245) };
    }
    const choices = [];
    function add(element, y, k) {
      if (anchor && element !== anchor) return;
      if (k >= .38 && y > top + 86 * k && y < height - 86 * k) {
        choices.push({ y, k, scroll: window.scrollY, anchor: element });
      }
    }
    for (const row of papers.querySelectorAll('.actions')) {
      const r = row.getBoundingClientRect();
      const right = Math.max(...[...row.children].map(item => item.getBoundingClientRect().right));
      const k = Math.min(night ? .57 : .76, (width - right - 7) / 137);
      add(row, r.bottom - (night ? 1 : 6), k);
    }
    if (width <= 760) {
      for (const image of papers.querySelectorAll('article img')) {
        const r = image.getBoundingClientRect();
        const diagram = (r.height - 20) * 200 / 128;
        add(image, r.top + r.height / 2, Math.min(.78, (width - diagram - 12) / 274));
      }
    }
    return choices.sort((a, b) => Math.abs(a.y - middle) - Math.abs(b.y - middle))[0];
  }

  function start() {
    motion.cancel('offer');
    if (!motion.active || !reading || spot) return;
    spot = availableSpot(papers.getBoundingClientRect());
    if (spot) enter('fade');
  }

  function layout(state) {
    const moved = route !== state.route;
    const changed = width !== document.documentElement.clientWidth || night !== state.night;
    const settled = reading && !changed && !moved && scrollY === window.scrollY && height === document.documentElement.clientHeight;
    motion.resume(state.active, state.reduced);
    if (!state.active) {
      if (near && motion.phase === 'away') waitForReturn();
      near = looking = false;
      return;
    }
    ({ route, question, night, top } = state);
    darkness ??= +night;
    scrollY = window.scrollY;
    width = document.documentElement.clientWidth;
    height = document.documentElement.clientHeight;
    space = height - top;
    const page = route === '/';
    const bounds = page && papers.getBoundingClientRect();
    if (!page && width <= 760) {
      const title = document.querySelector('.essay-heading');
      titleBottom = title.getBoundingClientRect().bottom + window.scrollY - top;
    }
    const clearance = page ? top - state.bottom : 0;
    fade = space < 140 ? 0 : page ? ease((clearance + 8) / 65) : 1;
    reading = page && clearance >= 0 && bounds.top < top + space * .28 &&
      bounds.bottom > top + space * .32 && space >= 195;
    if (moved || changed || !reading) leave();
    const translated = language !== document.documentElement.lang;
    language = document.documentElement.lang;
    if (translated && spot?.anchor && motion.phase !== 'leave') {
      // Follow the same paper when a translated paragraph wraps differently.
      const next = availableSpot(bounds, spot.anchor);
      if (!next) leave();
      else {
        spot.targetY = next.y + scrollY - spot.scroll;
        spot.targetK = next.k;
      }
    }
    if (moved || translated || !fade) {
      looking = false;
      clearNote();
    }
    if (!motion.phase) enter('shadow');
    if (!reading || spot || played) motion.cancel('offer');
    else if (!settled) motion.later('offer', 650, start);
    motion.request();
  }

  function aim(x, y, size, label) {
    const w = Math.max(44, size), h = Math.max(44, size * .86);
    const left = Math.max(0, Math.min(width - w, x - w / 2));
    const upper = y - h / 2;
    head = { x, y, left, upper, w, h, width };
    button.disabled = !label;
    if (!label) return;
    button.setAttribute('aria-label', label);
    Object.assign(button.style, { width: px(w), height: px(h), left: px(left), top: px(upper) });
    if (knowledge()) {
      const right = width - left - w;
      const after = right >= 115 || right >= left;
      Object.assign(note.style, {
        left: after ? px(left + w + 6) : 'auto', right: after ? 'auto' : px(width - left + 6),
        maxWidth: px((after ? right : left) - 16), top: px(Math.max(top + 6, y - 28)),
        borderRadius: after ? '14px 14px 14px 3px' : '14px 14px 3px 14px'
      });
    }
  }

  let shadowY, shadowScale;
  function shadow(age) {
    const scatter = structure() && question;
    const scale = Math.min(1.52, Math.max(0, space) * .78 / 400, width * .00146);
    const room = space - 400 * scale;
    const inset = width > 760 ? room * .34 : Math.min(room, route === '/' ? 21 : titleBottom + 10 - 44 * scale);
    shadowScale = motion.approach(opacity ? shadowScale : scale, scale, 130);
    shadowY = motion.approach(opacity ? shadowY : top + inset, top + inset, 130, .1);
    const k = shadowScale, x = width + 13 * k, y = shadowY;
    animal.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + -k + ' ' + k + ')');
    svg.classList.toggle('scattered', scatter);
    svg.classList.remove('hat-only');
    darkness = motion.approach(darkness, +night, 160);
    cap.setAttribute('opacity', darkness);
    eye.setAttribute('opacity', 1 - darkness);
    lid.setAttribute('opacity', darkness);
    eye.setAttribute('cx', 322);
    eye.setAttribute('cy', 44);
    eye.setAttribute('r', 4.35);
    let label;
    if (reading && !spot) label = text('Play hide-and-seek with the giraffe', '和长颈鹿捉迷藏');
    if (knowledge()) label = text('Say hello to the giraffe', '点一下长颈鹿');
    if (structure()) label = scatter ? text('Reconnect the dots', '重新连接节点') : text('Scatter the dots', '散开节点');
    aim(x - 322 * k, y + 44 * k, Math.min(88, 83 * k), fade && label);

    if (motion.phase === 'fade') {
      const done = motion.reduced ? 1 : ease(age / 285);
      paint(fromOpacity * (1 - done));
      if (done === 1) enter('hint');
      else motion.request();
    } else {
      const target = fade * (scatter ? .36 : width < 980 ? .15 : .21);
      paint(motion.approach(opacity, target, target ? 135 : 75));
    }
  }

  function horns(age, y) {
    const { phase, reduced } = motion;
    if (phase === 'hint') amount = reduced ? 1 : ease(age / 590);
    else if (phase === 'pull') amount = reduced ? 0 : fromAmount * (1 - ease(age / 220));
    svg.classList.toggle('hat-only', night);
    const s = night ? Math.min(1.85, Math.max(1.22, width * .002)) : Math.min(2.38, Math.max(1.58, width * .0027));
    const x = width + s * (night ? 11 - 27 * amount : 8 - 15.7 * amount);
    const pose = night ? 'rotate(-15) scale(' + s + ') translate(-252 -8)' :
      'rotate(-90) scale(' + -s + ' ' + s + ') translate(-317 -14)';
    animal.setAttribute('transform', 'translate(' + x + ' ' + y + ') ' + pose);
    paint(.97 * ease(amount * 3));
    aim(width - 23, y, 54, night ? text('Touch the pompom', '轻碰睡帽毛球') : text('Touch the horns', '轻碰长颈鹿的角'));
    if (phase === 'hint' && amount === 1) enter('tips');
    else if (phase === 'pull' && amount === 0) enter('away');
    else if (phase === 'hint' || phase === 'pull') motion.request();
  }

  function peek(age, y) {
    const { phase, reduced } = motion;
    // Pause halfway through the return, then lean out a little farther.
    if (phase === 'rise') reach = reduced ? 1 : .58 * ease(age / 580) + .42 * ease((age - 625) / 555);
    const k = spot.k;
    const caught = phase === 'caught';
    const tilt = caught && !reduced ? ease((age - 775) / 580) : 0;
    const angle = -17 - 14 * reach - 4 * tilt;
    const x = width + k * (54 - 172 * reach);
    const dy = y + k * (63 - 27 * reach + tilt * 3);
    animal.setAttribute('transform', 'translate(' + x + ' ' + dy + ') rotate(' + angle +
      ') scale(' + -k + ' ' + k + ') translate(-360 -60)');
    svg.classList.remove('hat-only');
    paint(.97 * ease(reach * 3));
    const blink = caught && !reduced ? ease((age - 515) / 60) * (1 - ease((age - 715) / 75)) : 0;
    const glance = phase === 'watch' && !reduced ? Math.sin(Math.PI * clamp(age / 1750)) : 0;
    gazeX = motion.approach(gazeX, caught ? targetX : glance * 1.9, 70);
    gazeY = motion.approach(gazeY, caught ? targetY : -glance * .9, 70);
    eye.setAttribute('opacity', 1 - blink);
    lid.setAttribute('opacity', blink);
    eye.setAttribute('cx', 322 + gazeX);
    eye.setAttribute('cy', 44 + gazeY);
    eye.setAttribute('r', 4.35 + (caught && !reduced ? 1.2 * ease(age / 115) * (1 - ease((age - 525) / 225)) : 0));
    aim(x + 24 * k, dy - 33 * k, k * 95, text('Meet the giraffe’s gaze', '和长颈鹿对视'));
    if (phase === 'rise' && reach === 1) enter('watch');
    else if (!reduced && (phase === 'rise' || (caught ? age < 1355 : age < 1750))) motion.request();
  }

  function draw(age) {
    const { phase } = motion;
    if (phase === 'shadow' || phase === 'fade') return shadow(age);
    if (phase === 'leave') {
      const done = motion.reduced ? 1 : ease(age / 520);
      const slide = width - exit.width + exit.distance * done;
      animal.setAttribute('transform', 'translate(' + slide + ' 0) ' + exit.pose);
      paint(exit.alpha * (1 - ease((done - .25) / .75)));
      if (done === 1) enter('shadow');
      else motion.request();
      return;
    }
    if (spot.targetY !== undefined) {
      spot.y = motion.approach(spot.y, spot.targetY, 105, .1);
      spot.k = motion.approach(spot.k, spot.targetK, 105);
    }
    const y = spot.y + (spot.scroll ?? window.scrollY) - window.scrollY;
    if (y < top + 30 || y > height - 30) return leave();
    cap.setAttribute('opacity', night ? 1 : 0);
    if (['hint', 'tips', 'pull', 'away'].includes(phase)) horns(age, y);
    else peek(age, y);
  }

  function waitForReturn() {
    motion.later('phase', 1740, () => {
      if (!near) enter('rise');
    });
  }

  function catchGaze(dx, dy) {
    targetX = Math.max(-2, Math.min(2, -dx / 34));
    targetY = Math.max(-1.6, Math.min(1.6, dy / 34));
    enter('caught');
    motion.later('phase', 2190, leave);
  }

  const inside = (x, y) => x >= head.left && x <= head.left + head.w && y >= head.upper && y <= head.upper + head.h;
  function follow(event) {
    const { phase } = motion;
    if (event.pointerType === 'touch' || edge.hidden || !head || !motion.active) return;
    const x = event.clientX, y = event.clientY;
    if (phase === 'shadow' && knowledge() && !night) {
      if (inside(x, y) && !looking) {
        looking = true;
        say(text('I think you’ll click me.', '我猜你会点我。'));
      } else if (!inside(x, y)) looking = false;
    }
    if (!spot) return;
    const radius = Math.min(122, Math.max(69, width * .134));
    const close = x > width - radius && Math.abs(y - head.y) < radius * .77;
    if (phase === 'tips' && close) {
      near = true;
      enter('pull');
    } else if (phase === 'pull' || phase === 'away') {
      if (near && !close && phase === 'away') waitForReturn();
      near = close;
    } else if (phase === 'watch' || (phase === 'rise' && reach > .66)) {
      if (Math.hypot(x - head.x, y - head.y) < Math.max(48, spot.k * 66)) catchGaze(x - head.x, y - head.y);
    }
  }

  function interact() {
    const { phase } = motion;
    if (!motion.active || phase === 'leave') return;
    if (structure()) punctuation.click();
    else if (knowledge()) {
      say(looking ? text('Now I know.', '现在我知道了。') : text('I thought you’d click me. Now I know.', '我猜你会点我。现在我知道了。'));
    } else if (phase === 'shadow') start();
    else if (phase === 'tips' || phase === 'hint') {
      near = false;
      enter('pull');
    } else if (phase === 'watch' || (phase === 'rise' && reach > .46)) catchGaze(-24, 8);
  }

  document.addEventListener('pointermove', follow, { passive: true });
  document.addEventListener('pointerleave', () => {
    if (near && motion.phase === 'away') waitForReturn();
    near = looking = false;
  });
  button.addEventListener('click', interact);
  // A translucent head can lie behind a link or a chart. Give the actual
  // content priority, including text selection and form controls.
  document.addEventListener('click', event => {
    if (!motion.active || edge.hidden || button.disabled || motion.phase !== 'shadow' || !head || !event.detail ||
        !inside(event.clientX, event.clientY) || event.target.closest('a,button,input,label,dialog,select,textarea') ||
        !window.getSelection().isCollapsed) return;
    interact();
  });
  document.addEventListener('keydown', event => {
    if (motion.active && event.key === 'Escape') { clearNote(); leave(); }
  });
  return layout;
}
