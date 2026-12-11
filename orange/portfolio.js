(() => {
  const poses = {
    me:       { sweep:  .02, bow:  .06, fan:  .90, top:  .06, cream: 0 },
    ai:       { sweep: -.28, bow:  .32, fan: 1.14, top:  .28, cream: 1 },
    websites: { sweep:  .20, bow: -.29, fan:  .71, top: -.13, cream: .04 },
    teaching: { sweep:  .26, bow:  .28, fan:  .42, top:  .32, cream: .37 },
    resume:   { sweep: -.34, bow: -.46, fan: 1.20, top:  .45, cream: .98 }
  };
  const mast = document.querySelector('.mast');
  const navigation = document.querySelector('.chapters-nav');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const chapters = [...document.querySelectorAll('.chapter')].map(section => {
    const canvas = section.querySelector('.ribbon');
    return {
      section,
      link: navigation.querySelector(`a[href="#${section.id}"]`),
      canvas,
      context: canvas.getContext('2d'),
      pose: poses[section.id],
      lastProgress: null
    };
  });
  let selected;
  let frame = 0;

  const blend = (from, to, amount) => from + (to - from) * amount;
  const mix = (from, to, amount) => from.map((value, i) => blend(value, to[i], amount));
  const rgb = channels => 'rgb(' + channels.map(Math.round).join(',') + ')';

  function paintRibbon(context, width, height, pose) {
    context.clearRect(0, 0, width, height);
    const deep = mix([134, 34, 8], [158, 87, 46], pose.cream);
    const mid = mix([246, 87, 23], [255, 222, 170], pose.cream);
    const lit = mix([255, 164, 89], [255, 248, 227], pose.cream);

    function edge(t) {
      const turn = Math.sin(t * Math.PI) * .09 * pose.fan;
      return [
        [.02 + .65 * t + pose.sweep, 1.28],
        [.38 + 1.06 * t + pose.sweep, 1.05 - .16 * t],
        [.56 + .53 * t + pose.bow, .78 - .18 * t - turn],
        [.32 + .53 * t + pose.bow * .6, .56 - .17 * t - turn],
        [.08 + .55 * t + pose.bow * .3, .34 - .17 * t - turn],
        [.29 + .42 * t + pose.top, .12 - .09 * t],
        [.85 + .41 * t + pose.top, -.20]
      ].map(([x, y]) => [x * width, y * height]);
    }

    function band(a, b) {
      context.beginPath();
      context.moveTo(...a[0]);
      context.bezierCurveTo(...a[1], ...a[2], ...a[3]);
      context.bezierCurveTo(...a[4], ...a[5], ...a[6]);
      context.lineTo(...b[6]);
      context.bezierCurveTo(...b[5], ...b[4], ...b[3]);
      context.bezierCurveTo(...b[2], ...b[1], ...b[0]);
      context.closePath();
    }

    const folds = 31;
    let ridge = edge(0);
    for (let i = 0; i < folds; i++) {
      const t = i / folds;
      const valley = edge((i + .30) / folds);
      const next = edge((i + 1) / folds);
      const bias = .5 + .5 * Math.cos(t * 2.6 + .3);
      const shade = context.createLinearGradient(0, height, width * .35, 0);
      shade.addColorStop(0, rgb(mix(deep, mid, .78)));
      shade.addColorStop(.26, rgb(mix(deep, mid, .17 + .20 * bias)));
      shade.addColorStop(.48, rgb(mix(mid, lit, .48)));
      shade.addColorStop(.70, rgb(mix(deep, mid, .14)));
      shade.addColorStop(1, rgb(mix(deep, mid, .83)));
      band(ridge, next);
      context.fillStyle = shade;
      context.fill();
      context.lineWidth = .8;
      context.strokeStyle = shade;
      context.stroke();

      const face = context.createLinearGradient(width * .1, height, width * .56, 0);
      face.addColorStop(0, rgb(mix(mid, lit, .20 + .20 * bias)));
      face.addColorStop(.24, rgb(mix(deep, mid, .72)));
      face.addColorStop(.47, rgb(mix(mid, lit, .38 + .36 * bias)));
      face.addColorStop(.69, rgb(mix(deep, mid, .54 + .14 * bias)));
      face.addColorStop(.94, rgb(mix(mid, lit, .63)));
      face.addColorStop(1, rgb(mid));
      band(valley, next);
      context.fillStyle = face;
      context.fill();
      ridge = next;
    }
  }

  function showRibbon(chapter, previousPose, bounds, progress) {
    const { context, canvas } = chapter;
    if (!context || !bounds.width || !bounds.height) return;
    const density = Math.min(2, devicePixelRatio || 1);
    const width = Math.round(bounds.width * density);
    const height = Math.round(bounds.height * density);
    if (canvas.width === width && canvas.height === height && progress === chapter.lastProgress) return;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.setTransform(width / bounds.width, 0, 0, height / bounds.height, 0, 0);
    const pose = { ...chapter.pose };
    for (const key of Object.keys(pose)) {
      pose[key] = blend(previousPose[key], pose[key], progress);
    }
    paintRibbon(context, bounds.width, bounds.height, pose);
    chapter.lastProgress = progress;
  }

  function update() {
    frame = 0;
    const top = mast.getBoundingClientRect().bottom;
    const bottom = navigation.getBoundingClientRect().top;
    const readingHeight = Math.max(1, bottom - top);
    const readingLine = top + readingHeight * .32;
    let active = chapters[0];
    for (let i = 0; i < chapters.length; i++) {
      const chapter = chapters[i];
      const sectionTop = chapter.section.getBoundingClientRect().top;
      if (sectionTop <= readingLine) active = chapter;
      const ribbon = chapter.canvas.getBoundingClientRect();
      if (ribbon.bottom < top || ribbon.top > bottom) continue;
      // The entering fold follows native scrolling, including a mid-transition reversal.
      const t = reducedMotion.matches || i === 0 ? 1 :
        Math.min(1, Math.max(0, (bottom - sectionTop) / (readingHeight * .68)));
      showRibbon(chapter, chapters[Math.max(0, i - 1)].pose, ribbon, t * t * (3 - 2 * t));
    }
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) {
      active = chapters[chapters.length - 1];
    }
    if (active !== selected) {
      for (const chapter of chapters) chapter.link.removeAttribute('aria-current');
      active.link.setAttribute('aria-current', 'location');
      document.body.dataset.chapter = active.section.id;
      selected = active;
    }
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  const layout = new ResizeObserver(schedule);
  for (const chapter of chapters) {
    layout.observe(chapter.section);
    layout.observe(chapter.canvas);
  }
  layout.observe(mast);
  layout.observe(navigation);
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  window.addEventListener('pageshow', schedule);
  reducedMotion.addEventListener('change', schedule);
  update();
})();
