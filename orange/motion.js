(() => {
  const sections = new Map([...document.querySelectorAll('.chapter')].map(section => [section.id, section]));
  const links = document.querySelectorAll('.chapters-nav a');
  const skip = document.querySelector('.skip');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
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
  let effects = [];
  let outgoingFolds;
  let inkFrame;

  function palette(element) {
    const style = getComputedStyle(element);
    return Object.fromEntries(Object.keys(colors).map(name => [name, style.getPropertyValue(name)]));
  }

  function finishTransition() {
    for (const effect of effects) effect.cancel();
    effects = [];
    outgoingFolds?.remove();
  }

  function switchInk() {
    // The résumé reverses text polarity. Commit its ink and ground on the same paint.
    cancelAnimationFrame(inkFrame);
    document.body.classList.add('ink-cut');
    inkFrame = requestAnimationFrame(() => {
      inkFrame = requestAnimationFrame(() => document.body.classList.remove('ink-cut'));
    });
  }

  function fadePreviousFolds(previous, section, svg) {
    const old = previous.querySelector('.ribbon-folds');
    const current = svg.querySelector('.ribbon-folds');
    if (!old || !current) return;
    const ns = svg.namespaceURI;
    const clipId = section.id + '-fold-handoff';
    if (!svg.querySelector('#' + clipId)) {
      const clip = document.createElementNS(ns, 'clipPath');
      clip.id = clipId;
      const outline = document.createElementNS(ns, 'path');
      outline.setAttribute('d', current.querySelector('.ribbon-surface').getAttribute('d'));
      clip.append(outline);
      svg.querySelector('defs').append(clip);
    }
    const folds = old.cloneNode(true);
    folds.removeAttribute('class');
    // Use the visible slice of the outgoing chapter and the incoming gradient definitions.
    folds.setAttribute('transform', 'translate(0 ' + (section.scrollTop - previous.scrollTop) + ')');
    [...folds.children].forEach((path, i) => path.setAttribute('fill', current.children[i].getAttribute('fill')));
    const overlay = document.createElementNS(ns, 'g');
    overlay.setAttribute('clip-path', 'url(#' + clipId + ')');
    overlay.append(folds);
    svg.append(overlay);
    outgoingFolds = overlay;
    const fade = overlay.animate([{opacity: 1}, {opacity: 0}], {duration: 340, easing: 'ease-out'});
    fade.onfinish = () => overlay.remove();
    effects.push(fade);
  }

  function enter(section, previous, previousColors) {
    const art = section.querySelector('.art-space');
    const svg = art.querySelector('svg.ribbon');
    const ease = 'cubic-bezier(.24,.72,.23,1)';
    if (CSS.registerProperty) {
      effects.push(art.animate([previousColors, palette(section)], { duration: 830, easing: ease }));
    }
    fadePreviousFolds(previous, section, svg);
    effects.push(svg.animate([
      { translate: 'clamp(5px, calc(7vw - 20px), 80px) 0', opacity: .82 },
      { translate: '0 0', opacity: 1 }
    ], { duration: 920, easing: ease }));
    const textOpacity = section.id === 'resume' ? .99 : .93;
    for (const [selector, delay] of [['.intro', 50], ['.detail', 120]]) {
      const block = section.querySelector(selector);
      if (block) effects.push(block.animate([
        { translate: '0 4px', opacity: textOpacity },
        { translate: '0 0', opacity: 1 }
      ], { duration: 440, delay, fill: 'backwards', easing: ease }));
    }
    const viewport = section.getBoundingClientRect();
    for (const heading of section.querySelectorAll('h1, h2, h3')) {
      const bounds = heading.getBoundingClientRect();
      if (bounds.bottom <= viewport.top || bounds.top >= viewport.bottom) continue;
      const subsection = heading.tagName === 'H3';
      effects.push(heading.animate([
        { clipPath: 'inset(98% -.15em -.15em -.15em)', opacity: subsection ? 1 : .82 },
        { clipPath: 'inset(-.2em -.15em -.18em -.15em)', opacity: 1 }
      ], { duration: 425, delay: subsection ? 115 : 55, fill: 'backwards', easing: ease }));
    }
  }

  function selectSection() {
    const section = sections.get(location.hash.slice(1)) || sections.get('me');
    if (section === active) return;
    // Capture the visible shade before cancelling a transition interrupted by a second click.
    const previousColors = active && !reducedMotion.matches && palette(active.querySelector('.art-space'));
    finishTransition();
    const previous = active;
    active = section;
    for (const link of links) {
      if (link.hash === '#' + section.id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    skip.hash = section.id;
    if (previousColors) {
      if (previous.id === 'resume' || section.id === 'resume') switchInk();
      enter(section, previous, previousColors);
    }
    if (previous || location.hash) section.focus({ preventScroll: true });
  }

  skip.addEventListener('click', event => {
    event.preventDefault();
    active.focus({ preventScroll: true });
  });
  window.addEventListener('popstate', selectSection);
  window.addEventListener('hashchange', selectSection);
  window.addEventListener('pageshow', selectSection);
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) finishTransition();
  });
  selectSection();
})();
