(() => {
  const svgNS = 'http://www.w3.org/2000/svg';
  const profiles = {
    me:       { phase: .10, period: 1.04, spread: 1.05 },
    ai:       { phase: .17, period: .98, spread: 1.14 },
    websites: { phase: -.06, period: 1.12, spread: .92 },
    teaching: { phase: .23, period: 1.09, spread: .87 },
    resume:   { phase: .04, period: .92, spread: 1.10 }
  };
  const clamp = (min, value, max) => Math.min(max, Math.max(min, value));
  const round = value => Number(value.toFixed(2));

  function svgNode(tag, attributes) {
    const node = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
    return node;
  }

  // Scroll-content coordinates keep existing bends in place as a chapter grows.
  function contour(width, inset, profile) {
    const wide = clamp(0, (width - 430) / 720, 1);
    const near = Math.min(width * (.76 - .28 * wide), inset + 775);
    const far = Math.min(width * (.96 - .19 * wide), inset + 920);
    const period = clamp(410, width * .78, 1040) * profile.period;
    const gutter = clamp(14, width * .035, 50);

    function point(y, fold = 0) {
      const angle = 2 * Math.PI * (y / period + profile.phase);
      const bend = .5 + .39 * Math.cos(angle) + .11 * Math.cos(angle * .56 + .55);
      const left = near + (far - near) * bend;
      const band = (width - near) * (.66 + .20 * Math.cos(angle - 1.05)) * profile.spread;
      const fan = fold + .60 * Math.sin(angle + .4) * fold * (1 - fold);
      return left + band * fan;
    }
    return { width, inset, period, gutter, point };
  }

  function wrapText(float, curve, height) {
    const points = ['100% 0', '100% 100%'];
    const steps = Math.ceil(height / 10);
    for (let i = steps; i >= 0; i--) {
      const y = height * i / steps;
      points.push(round(curve.point(y) - curve.inset - curve.gutter) + 'px ' + round(y) + 'px');
    }
    float.style.height = height + 'px';
    float.style.shapeOutside = 'polygon(' + points.join(',') + ')';
  }

  function makeGradient(id, period, stops) {
    const gradient = svgNode('linearGradient', {
      id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: 0, y2: round(period),
      spreadMethod: 'repeat'
    });
    for (const [offset, tone] of stops) {
      gradient.append(svgNode('stop', {offset, 'stop-color': 'var(--ribbon-' + tone + ')'}));
    }
    return gradient;
  }

  function drawRibbon(svg, curve, height, id) {
    const {width, period, point} = curve;
    const defs = svgNode('defs', {});
    const shadow = 'shadow-' + id;
    const light = 'light-' + id;
    defs.append(
      makeGradient(shadow, period, [[0, 'mid'], [.22, 'deep'], [.48, 'mid'], [.66, 'light'], [.86, 'deep'], [1, 'mid']]),
      makeGradient(light, period, [[0, 'light'], [.22, 'mid'], [.48, 'light'], [.66, 'glint'], [.86, 'mid'], [1, 'light']])
    );

    // Each cubic segment shares a tangent with its neighbor, even at the tightest fold.
    const count = Math.ceil(height / (period / 16));
    function edge(fold, reverse) {
      const step = (reverse ? -height : height) / count;
      let y = reverse ? height : 0;
      let path = (reverse ? 'L' : 'M') + round(point(y, fold)) + ' ' + round(y);
      const slope = t => point(t + .5, fold) - point(t - .5, fold);
      for (let i = 0; i < count; i++) {
        const end = y + step;
        path += 'C' + [point(y, fold) + slope(y) * step / 3, y + step / 3,
          point(end, fold) - slope(end) * step / 3, end - step / 3, point(end, fold), end].map(round).join(' ');
        y = end;
      }
      return path;
    }

    const folds = svgNode('g', {class: 'ribbon-folds'});
    folds.append(svgNode('path', {class: 'ribbon-surface', d: edge(0, false) + edge(1, true) + 'Z', fill: 'url(#' + shadow + ')'}));
    const ribs = Math.round(clamp(12, width / 39, 32));
    let faces = '';
    for (let i = 0; i < ribs; i++) {
      faces += edge((i + .30) / ribs, false) + edge((i + 1) / ribs, true) + 'Z';
    }
    folds.append(svgNode('path', {d: faces, fill: 'url(#' + light + ')'}));
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.replaceChildren(defs, folds);
  }

  function fit(section) {
    const layout = section.querySelector('.page-layout');
    const words = section.querySelector('.words');
    const float = section.querySelector('.wrap');
    const width = layout.clientWidth;
    const inset = parseFloat(getComputedStyle(words).marginLeft);
    const curve = contour(width, inset, profiles[section.id]);
    layout.classList.add('shaped');

    // Reserve enough curve to lay out the prose, then trim the float to the
    // measured page. WebKit includes an oversized float in the panel's scroll range.
    let covered = Math.ceil(layout.offsetHeight / curve.period + 1) * curve.period;
    wrapText(float, curve, covered);
    if (layout.offsetHeight > covered) {
      covered = layout.offsetHeight + curve.period;
      wrapText(float, curve, covered);
    }
    wrapText(float, curve, layout.offsetHeight);
    const top = words.getBoundingClientRect().top;
    for (const rule of words.querySelectorAll('.prose h3, .sites article, .credentials')) {
      const y = rule.getBoundingClientRect().top - top;
      rule.style.setProperty('--rule-width', round(curve.point(y) - inset - curve.gutter) + 'px');
    }
    drawRibbon(layout.querySelector('svg'), curve, layout.offsetHeight, section.id);
  }

  const sections = [...document.querySelectorAll('.chapter')];
  const dimensions = section => {
    const layout = section.querySelector('.page-layout');
    return [layout.clientWidth, layout.offsetHeight, section.clientHeight, section.querySelector('.words').offsetHeight].join('/');
  };
  const sizes = new WeakMap();
  function refit(section, force = false) {
    if (!force && sizes.get(section) === dimensions(section)) return;
    const initialWidth = section.clientWidth;
    fit(section);
    if (section.clientWidth !== initialWidth) fit(section);
    sizes.set(section, dimensions(section));
  }
  const pending = new Set();
  let frame;
  const observer = new ResizeObserver(entries => {
    for (const entry of entries) pending.add(entry.target.closest('.chapter'));
    if (frame) return;
    frame = requestAnimationFrame(() => {
      for (const section of pending) refit(section);
      pending.clear();
      frame = 0;
    });
  });
  for (const section of sections) {
    refit(section);
    observer.observe(section);
    observer.observe(section.querySelector('.words'));
  }
  // Update the text exclusion and the SVG together before the first resized paint.
  window.addEventListener('resize', () => sections.forEach(section => refit(section)));
  document.fonts.ready.then(() => sections.forEach(section => refit(section, true)));
})();
