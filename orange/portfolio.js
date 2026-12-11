(() => {
  const ns = 'http://www.w3.org/2000/svg';
  const tau = 2 * Math.PI;
  const phases = { me: -.12, ai: .02, websites: -.20, teaching: -.04, resume: -.25 };
  const narrow = matchMedia('(max-width: 46rem)');
  const clamp = (min, value, max) => Math.min(max, Math.max(min, value));
  const round = value => Number(value.toFixed(2));

  function svgNode(name, attrs) {
    const node = document.createElementNS(ns, name);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  function geometry(section, width, compact, readingHeight) {
    const phase = phases[section.id];
    const period = compact ? clamp(400, width * 1.18, 710) : clamp(620, readingHeight + width * .14, 1080);
    const breadth = compact ? width * .205 : Math.min(334, width * .225);
    const gutter = compact ? clamp(12, .032 * width, 20) : clamp(20, .027 * width, 48);

    function desktopAxis(y) {
      const turn = tau * (y / period + phase);
      return width / 2 + Math.min(234, width * .152) * (Math.sin(turn) + .18 * Math.sin(1.72 * turn + .55));
    }
    function phoneAxis(y, left, index, length, action) {
      const bend = y / (period * .18) + .42 * index;
      const middle = .747 + .061 * Math.cos(bend) + .014 * Math.sin(1.84 * bend);
      // Let each turn begin within the passage. The crossing continues the
      // diagonal already established by its opening and closing lines.
      const shoulder = clamp(42, length * .24, Math.min(115, width * .28));
      const distance = clamp(0, Math.min(y, length - y) / shoulder, 1);
      let reach = .645 + (middle - .645) * distance * (2 - distance);
      if (action) {
        const end = clamp(0, 1 - (length - y - 36) / shoulder, 1);
        reach += (Math.max(reach, .81) - reach) * end * end * (3 - 2 * end);
      }
      return width * (left ? reach : 1 - reach);
    }
    // Project a twisted sheet: full face at a broad turn, a thin edge where it rolls over.
    function slice(y, pose) {
      const turn = tau * (y / period + phase);
      const rotation = turn * .74 + .44 * Math.sin(turn + .6) + .48 * pose;
      const span = breadth * Math.hypot(.075, Math.cos(rotation));
      const shift = pose * Math.min(compact ? width * .028 : width * .049, 62) * Math.sin(.93 * turn - .4);
      return { shift, span, fan: .76 * Math.sin(rotation) };
    }
    return { width, period, gutter, desktopAxis, phoneAxis, slice };
  }

  // Opposite floats shape the lines on the two banks. Coordinates are relative to
  // the passage, while the printed ribbon and its width are in page coordinates.
  function fitPassage(passage, shape, compact, index) {
    const spread = passage.parentElement;
    const copy = passage.querySelector('.copy');
    const left = passage.classList.contains('left');
    const x = spread.offsetLeft + passage.offsetLeft;
    const top = spread.offsetTop + passage.offsetTop;
    let length = Infinity;
    const action = copy.lastElementChild.matches('a');
    const axis = y => compact ? shape.phoneAxis(y - top, left, index, length, action) : shape.desktopAxis(y);
    const boundary = y => {
      const abs = top + y;
      const a = shape.slice(abs, 0), b = shape.slice(abs, 1);
      const limit = left ? Math.min(a.shift - a.span / 2, b.shift - b.span / 2)
                         : Math.max(a.shift + a.span / 2, b.shift + b.span / 2);
      return axis(abs) + limit - x;
    };
    const exterior = left ? '100%' : '0';
    const interior = left ? '0' : '100%';
    const sign = left ? -1 : 1;
    let float = copy.querySelector('.wrap');

    function polygon(height, side, margin) {
      const points = [side + ' 0', side + ' 100%'];
      const count = Math.ceil(height / 7);
      for (let i = count; i >= 0; i--) {
        const y = height * i / count;
        points.push(round(boundary(y) + sign * margin) + 'px ' + round(y) + 'px');
      }
      return 'polygon(' + points.join(',') + ')';
    }
    function wrap(height) {
      const next = document.createElement('div');
      next.className = 'wrap';
      next.setAttribute('aria-hidden', 'true');
      next.style.height = height + 'px';
      next.style.shapeOutside = polygon(height, exterior, shape.gutter);
      if (float) float.replaceWith(next);
      else copy.prepend(next);
      float = next;
    }
    let horizon = Math.max(720, copy.offsetHeight * 1.8 + 120);
    wrap(horizon);
    if (copy.offsetHeight > horizon) {
      horizon = copy.offsetHeight * 1.5 + 120;
      wrap(horizon);
    }
    if (compact) {
      length = copy.offsetHeight;
      wrap(horizon);
    }
    const height = copy.offsetHeight;
    // Retain the measured exclusion polygon. Re-sampling it at a shorter height
    // changes WebKit's line breaks. The sized passage clips the unused float.
    passage.style.setProperty('--passage-height', height + 'px');
    // The banks overlap in the grid. Clip their empty space so links and text
    // selection belong to the correct bank, including in the middle of a bend.
    passage.style.setProperty('--bank', polygon(height, interior, 2));
    return { top, bottom: top + height, axis };
  }

  function bridge(y, a, b, start, end) {
    const t = clamp(0, (y - a) / (b - a), 1);
    const s = t * t * (3 - 2 * t);
    const tangent = (fn, at) => (fn(at + .5) - fn(at - .5)) * (b - a);
    return (1 - s) * start(a) + s * end(b) +
      t * (1 - t) * ((1 - t) * tangent(start, a) - t * tangent(end, b));
  }

  // Phones use sequential passages. Cross the central axis in the space between
  // them, matching both tangents so the sheet has no seam at a paragraph boundary.
  function mobileSpine(banks, width, height) {
    const center = () => width * .50;
    return y => {
      let previous = { bottom: 0, axis: center };
      for (const bank of banks) {
        if (y < bank.top) return bridge(y, previous.bottom, bank.top, previous.axis, bank.axis);
        if (y <= bank.bottom) return bank.axis(y);
        previous = bank;
      }
      return bridge(y, previous.bottom, height, previous.axis, center);
    };
  }

  function gradient(id, period, stops) {
    const node = svgNode('linearGradient', {id, gradientUnits: 'userSpaceOnUse',
      x1: 0, y1: 0, x2: 0, y2: round(period), spreadMethod: 'repeat'});
    for (const [offset, color] of stops) {
      node.append(svgNode('stop', {offset, 'stop-color': 'var(--ribbon-' + color + ')'}));
    }
    return node;
  }

  function draw(section, shape, banks, compact) {
    const svg = section.querySelector('.ribbon');
    const height = section.querySelector('.page-layout').offsetHeight;
    const { width, period } = shape;
    const axis = compact ? mobileSpine(banks, width, height) : shape.desktopAxis;
    // Paint a screen beyond each end, in the same coordinates as the text wrap.
    const bleed = section.clientHeight;
    const knots = new Set([-bleed, 0, height, height + bleed]);
    const stride = compact ? 30 : Math.round(period / 23);
    for (let y = stride; y < height; y += stride) knots.add(y);
    for (let y = stride; y < bleed; y += stride) {
      knots.add(-y);
      knots.add(height + y);
    }
    if (compact) for (const bank of banks) { knots.add(bank.top); knots.add(bank.bottom); }
    const forward = [...knots].sort((a, b) => a - b);
    const backward = forward.slice().reverse();
    const samples = [new Map(), new Map()];
    function point(y, t, pose) {
      const cache = samples[pose];
      if (!cache.has(y)) {
        const slice = shape.slice(y, pose);
        slice.center = axis(y) + slice.shift;
        cache.set(y, slice);
      }
      const slice = cache.get(y);
      return slice.center + (t - .5 + slice.fan * t * (1 - t)) * slice.span;
    }
    function edge(t, reverse, pose) {
      const ys = reverse ? backward : forward;
      let path = (reverse ? 'L' : 'M') + round(point(ys[0], t, pose)) + ' ' + ys[0];
      for (let i = 1; i < ys.length; i++) {
        const y = ys[i - 1], end = ys[i], step = (end - y) / 3;
        // Preserve rounded turns with one cubic per short interval.
        const slope = at => point(at + .5, t, pose) - point(at - .5, t, pose);
        path += 'C' + [point(y, t, pose) + slope(y) * step, y + step,
          point(end, t, pose) - slope(end) * step, end - step, point(end, t, pose), end].map(round).join(' ');
      }
      return path;
    }
    const band = (a, b, pose) => edge(a, false, pose) + edge(b, true, pose) + 'Z';
    const shadowId = 'shadow-' + section.id, lightId = 'light-' + section.id;
    const defs = svgNode('defs', {});
    defs.append(
      gradient(shadowId, period, [[0,'deep'],[.18,'mid'],[.35,'deep'],[.55,'mid'],[.72,'light'],[.87,'deep'],[1,'deep']]),
      gradient(lightId, period, [[0,'mid'],[.18,'glint'],[.35,'mid'],[.55,'light'],[.72,'glint'],[.87,'mid'],[1,'mid']])
    );
    const ribCount = Math.round(clamp(12, width / 44, 26));
    function ribs(pose) {
      let path = '';
      for (let i = 0; i < ribCount; i++) path += band((i + .28) / ribCount, (i + .97) / ribCount, pose);
      return path;
    }
    function rollingPath(name, paint, at) {
      const start = at(0), turn = at(1);
      const path = svgNode('path', {class: name, d: start, fill: 'url(#' + paint + ')'});
      path.append(svgNode('animate', {
        class: 'roll', attributeName: 'd', values: [start, turn, start].join(';'),
        keyTimes: '0;.5;1', calcMode: 'spline', keySplines: '.42 0 .58 1;.42 0 .58 1',
        begin: 'indefinite', dur: '8s', repeatCount: 'indefinite'
      }));
      return path;
    }
    const folds = svgNode('g', {class: 'ribbon-folds'});
    folds.append(
      rollingPath('ribbon-surface', shadowId, pose => band(0, 1, pose)),
      rollingPath('ribbon-ribs', lightId, ribs)
    );
    svg.dataset.period = round(period);
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.replaceChildren(defs, folds);
  }

  const sections = [...document.querySelectorAll('.chapter')];
  const navigation = document.querySelector('.chapters-nav');
  const sizes = new WeakMap();
  function fit(section, force = false) {
    const layout = section.querySelector('.page-layout');
    const compact = getComputedStyle(layout.querySelector('.spread')).display === 'block';
    const readingHeight = section.clientHeight - navigation.offsetHeight;
    const size = [section.clientWidth, section.clientHeight, readingHeight, compact].join('/');
    if (!force && sizes.get(section) === size) return;
    const shape = geometry(section, layout.clientWidth, compact, readingHeight);
    layout.classList.add('shaped');
    const banks = [...layout.querySelectorAll('.passage')].map((p, i) => fitPassage(p, shape, compact, i));
    draw(section, shape, banks, compact);
    sizes.set(section, size);
  }
  function resize() { for (const section of sections) fit(section); }
  resize();
  // A text-size change can reflow a passage without resizing its fixed panel.
  const changed = new Set();
  let frame = 0;
  const observer = new ResizeObserver(entries => {
    for (const {target} of entries) {
      if (target.offsetHeight !== target.parentElement.offsetHeight) changed.add(target.closest('.chapter'));
    }
    if (!frame && changed.size) frame = requestAnimationFrame(() => {
      for (const section of changed) fit(section, true);
      changed.clear();
      frame = 0;
    });
  });
  document.querySelectorAll('.copy').forEach(copy => observer.observe(copy));
  narrow.addEventListener('change', resize);
  const viewportObserver = new ResizeObserver(resize);
  viewportObserver.observe(navigation, {box: 'border-box'});
  sections.forEach(section => viewportObserver.observe(section));
  document.fonts.ready.then(() => sections.forEach(section => fit(section, true)));
})();
