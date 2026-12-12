(() => {
  const sections = new Map([...document.querySelectorAll('.chapter')].map(section => [section.id, section]));
  const links = document.querySelectorAll('.chapters-nav a');
  const skip = document.querySelector('.skip');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  // Keep bookmarks from the previous homepage pointing to the corresponding chapter.
  const oldChapters = new Map([
    ['main', 'me'], ['story', 'me'],
    ['production', 'ai'], ['models', 'ai'], ['agents', 'ai'],
    ['education', 'resume'], ['experience', 'resume']
  ]);
  const colors = {
    '--ribbon-deep': '#862208',
    '--ribbon-mid': '#f65717',
    '--ribbon-light': '#ffa459',
    '--ribbon-glint': '#fff2dd'
  };
  // Typed, inherited colors let the browser move every gradient stop together.
  if (CSS.registerProperty) {
    for (const [name, initialValue] of Object.entries(colors)) {
      CSS.registerProperty({ name, syntax: '<color>', inherits: true, initialValue });
    }
  }

  let active;
  let art;
  let svg;
  let lighting;
  let rolls = [];
  let effects = [];
  let inkFrame;
  let lightFrame;
  let lastPaint = 0;
  let phase = 0;
  let restingPhase = 0;

  function palette(element) {
    const style = getComputedStyle(element);
    return Object.fromEntries(Object.keys(colors).map(name => [name, style.getPropertyValue(name)]));
  }

  function finishTransition() {
    for (const effect of effects) effect.cancel();
    effects = [];
    cancelAnimationFrame(lightFrame);
    lightFrame = lastPaint = 0;
    for (const roll of rolls) {
      if (roll.isConnected) roll.endElement();
    }
    rolls = [];
    unlight();
  }

  function switchInk() {
    // The résumé reverses text polarity. Commit its ink and ground on the same paint.
    cancelAnimationFrame(inkFrame);
    document.body.classList.add('ink-cut');
    inkFrame = requestAnimationFrame(() => {
      inkFrame = requestAnimationFrame(() => document.body.classList.remove('ink-cut'));
    });
  }

  function svgNode(tag, attrs) {
    const element = document.createElementNS(svg.namespaceURI, tag);
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, value);
    return element;
  }

  // The reflection reuses the silhouette that defines both edges of the text wrap.
  function lightSurface() {
    const surface = svg.querySelector('.ribbon-surface');
    const ribs = svg.querySelector('.ribbon-ribs');
    const period = Number(svg.dataset.period);
    if (!surface || !ribs || !period) return;
    const defs = svg.querySelector('defs');
    const gradientFor = path => defs.querySelector(path.getAttribute('fill').slice(4, -1));
    surface.id ||= active.id + '-surface';
    const clip = svgNode('clipPath', {id: active.id + '-light-clip'});
    clip.append(svgNode('use', {href: '#' + surface.id}));
    const reflection = svgNode('linearGradient', {
      id: active.id + '-reflection', gradientUnits: 'userSpaceOnUse', spreadMethod: 'repeat',
      x1: 0, y1: 0, x2: period * .20, y2: period
    });
    for (const [offset, opacity] of [[0, 0], [.35, 0], [.46, .1], [.54, .46], [.60, .17], [.77, 0], [1, 0]]) {
      reflection.append(svgNode('stop', {offset, 'stop-color': 'var(--ribbon-glint)', 'stop-opacity': opacity}));
    }
    defs.append(clip, reflection);
    const bleed = active.clientHeight;
    const sheen = svgNode('rect', {
      y: -bleed, width: '100%', height: svg.viewBox.baseVal.height + 2 * bleed,
      fill: 'url(#' + reflection.id + ')', 'clip-path': 'url(#' + clip.id + ')'
    });
    surface.parentNode.append(sheen);
    return {period, surface, base: gradientFor(surface), ribs: gradientFor(ribs), reflection, clip, sheen};
  }

  function unlight() {
    if (!lighting) return;
    lighting.base.removeAttribute('gradientTransform');
    lighting.ribs.removeAttribute('gradientTransform');
    for (const node of [lighting.clip, lighting.reflection, lighting.sheen]) node.remove();
    lighting = null;
  }

  function paintLight() {
    const travel = phase * lighting.period;
    const move = (gradient, y) => gradient.setAttribute('gradientTransform', 'translate(0 ' + y.toFixed(2) + ')');
    move(lighting.base, travel * .52);
    move(lighting.ribs, travel);
    move(lighting.reflection, travel * 1.4);
  }

  function advanceLight(now) {
    lightFrame = 0;
    if (!lighting || reducedMotion.matches) return;
    const destination = restingPhase + .42 * active.scrollTop / lighting.period;
    const distance = destination - phase;
    const elapsed = lastPaint ? Math.min(now - lastPaint, 50) : 16;
    lastPaint = now;
    if (Math.abs(distance) < .0004) {
      phase = destination;
      lastPaint = 0;
    } else {
      phase += distance * (1 - Math.exp(-elapsed / 165));
      lightFrame = requestAnimationFrame(advanceLight);
    }
    paintLight();
  }

  function wakeLight() {
    if (!lightFrame && lighting && !document.hidden) lightFrame = requestAnimationFrame(advanceLight);
  }

  // A rebuilt surface has its own SVG timeline and gradient definitions.
  function animateSurface() {
    unlight();
    if (reducedMotion.matches) return;
    rolls = [...svg.querySelectorAll('animate.roll')];
    for (const roll of rolls) roll.beginElement();
    if (document.hidden) svg.pauseAnimations();
    else svg.unpauseAnimations();
    lighting = lightSurface();
    if (lighting) {
      paintLight();
      wakeLight();
    }
  }
  const geometry = new MutationObserver(() => {
    if (!reducedMotion.matches && lighting?.surface !== svg.querySelector('.ribbon-surface')) animateSurface();
  });

  function enter(section, previousColors) {
    const ease = 'cubic-bezier(.24,.72,.23,1)';
    if (CSS.registerProperty) {
      effects.push(art.animate([previousColors, palette(section)], { duration: 920, easing: ease }));
    }
    const viewport = section.getBoundingClientRect();
    const visible = element => {
      const bounds = element.getBoundingClientRect();
      return bounds.bottom > viewport.top && bounds.top < viewport.bottom;
    };
    const textOpacity = section.id === 'resume' ? .99 : .93;
    for (const paragraph of section.querySelectorAll('.passage p')) {
      if (visible(paragraph)) effects.push(paragraph.animate([
        { translate: '0 3px', opacity: textOpacity },
        { translate: '0 0', opacity: 1 }
      ], { duration: 440, delay: 95, fill: 'backwards', easing: ease }));
    }
    for (const heading of section.querySelectorAll('h1, h2, h3')) {
      if (!visible(heading)) continue;
      const subsection = heading.tagName === 'H3';
      effects.push(heading.animate([
        { clipPath: 'inset(98% -.15em -.15em -.15em)', opacity: subsection ? 1 : .82 },
        { clipPath: 'inset(-.2em -.15em -.18em -.15em)', opacity: 1 }
      ], { duration: 425, delay: subsection ? 115 : 55, fill: 'backwards', easing: ease }));
    }
  }

  function selectSection() {
    const fragment = location.hash.slice(1);
    const id = oldChapters.get(fragment) || fragment;
    if (id !== fragment) location.replace('#' + id);
    const section = sections.get(id) || sections.get('me');
    if (section === active) return;
    // Capture the visible shade before cancelling a transition interrupted by a second click.
    const previousColors = active && !reducedMotion.matches && palette(art);
    geometry.disconnect();
    finishTransition();
    const previous = active;
    active = section;
    themeColor.content = getComputedStyle(section).getPropertyValue('--tone').trim();
    art = section.querySelector('.art-space');
    svg = art.querySelector('svg.ribbon');
    for (const link of links) {
      if (link.hash === '#' + section.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    skip.hash = section.id;
    if (!reducedMotion.matches) {
      if (previous && (previous.id === 'resume' || section.id === 'resume')) switchInk();
      // An interrupted sweep carries its current phase into the next chapter.
      restingPhase = phase + .54 - .42 * section.scrollTop / (Number(svg.dataset.period) || 1);
      animateSurface();
      if (previous) enter(section, previousColors);
    }
    geometry.observe(svg, {childList: true});
    if (previous || location.hash) section.focus({ preventScroll: true });
  }

  skip.addEventListener('click', event => {
    event.preventDefault();
    active.focus({ preventScroll: true });
  });
  for (const section of sections.values()) {
    section.addEventListener('scroll', () => {
      if (section === active) wakeLight();
    }, {passive: true});
  }
  window.addEventListener('popstate', selectSection);
  window.addEventListener('hashchange', selectSection);
  window.addEventListener('pageshow', selectSection);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      svg.pauseAnimations();
      cancelAnimationFrame(lightFrame);
      lightFrame = lastPaint = 0;
    } else if (!reducedMotion.matches) {
      svg.unpauseAnimations();
      wakeLight();
    }
  });
  reducedMotion.addEventListener('change', () => {
    finishTransition();
    if (!reducedMotion.matches) {
      restingPhase = phase - .42 * active.scrollTop / (Number(svg.dataset.period) || 1);
      animateSurface();
    }
  });
  selectSection();
})();
