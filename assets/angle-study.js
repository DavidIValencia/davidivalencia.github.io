(() => {
  const figure = document.querySelector("#angle-study");
  if (!figure) return;

  const canvas = figure.querySelector("canvas");
  const input = figure.querySelector("#turn");
  const output = figure.querySelector("output");
  const context = canvas.getContext("2d");
  if (!context) return;

  const ground = "#211d42";
  const radians = Math.PI / 180;
  const tiltCos = Math.cos(-0.46);
  const tiltSin = Math.sin(-0.46);
  const circle = Array.from({ length: 120 }, (_, i) => {
    const phase = i * Math.PI / 60;
    return [Math.cos(phase), Math.sin(phase)];
  });
  const inks = [
    [242, 104, 100],
    [255, 151, 80],
    [255, 207, 158],
    [251, 137, 111],
    [243, 101, 112]
  ];

  function inkAt(progress) {
    const across = progress * (inks.length - 1);
    const left = Math.min(Math.floor(across), inks.length - 2);
    const mix = across - left;
    const color = inks[left].map((start, i) => Math.round(start * (1 - mix) + inks[left + 1][i] * mix));
    return `rgb(${color.join(" ")})`;
  }

  // Draw a sequence of elliptical sections along one turning spine, then
  // project the sections onto the page like the ribs of a bent paper lantern.
  function makeSections(turn) {
    const sections = [];
    for (let rib = 0; rib < 100; rib++) {
      const progress = rib / 99;
      const orbit = (-75 + rib * turn) * radians;
      const orbitCos = Math.cos(orbit);
      const orbitSin = Math.sin(orbit);
      const twist = 0.84 * Math.sin(1.28 * orbit - 0.2);
      const twistCos = Math.cos(twist);
      const twistSin = Math.sin(twist);
      const width = 26 + 14 * Math.sin(progress * Math.PI);
      const height = 75 + 57 * Math.sin(progress * Math.PI);
      const bend = 42 * Math.sin(2 * orbit + 0.35);
      const ring = circle.map(([u, v]) => {
        const a = width * u;
        const b = height * v;
        const radius = 80 + 29 * orbitCos + a * twistCos - b * twistSin;
        const x = 1.27 * radius * orbitCos;
        const y = a * twistSin + b * twistCos + bend;
        const z = radius * orbitSin;
        const vertical = y * 0.89 + z * 0.46;
        return [x * tiltCos - vertical * tiltSin, x * tiltSin + vertical * tiltCos];
      });
      sections.push({ ring, ink: inkAt(progress), depth: orbitSin });
    }
    return sections.sort((a, b) => a.depth - b.depth);
  }

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    const density = Math.min(window.devicePixelRatio || 1, 3);
    const pixelsWide = Math.round(width * density);
    const pixelsHigh = Math.round(height * density);
    if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
      canvas.width = pixelsWide;
      canvas.height = pixelsHigh;
    }
    const sections = makeSections(Number(input.value));
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const { ring } of sections) {
      for (const [x, y] of ring) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
    context.setTransform(density, 0, 0, density, 0, 0);
    context.fillStyle = ground;
    context.fillRect(0, 0, width, height);
    const scale = Math.min(width * 0.87 / (right - left), height * 0.85 / (bottom - top));
    context.translate(width / 2, height / 2);
    context.scale(scale, scale);
    context.translate(-(left + right) / 2, -(top + bottom) / 2);
    context.lineWidth = 1.42;
    context.lineJoin = "round";
    for (const { ring, ink } of sections) {
      context.beginPath();
      context.moveTo(...ring[0]);
      for (let i = 1; i < ring.length; i++) context.lineTo(...ring[i]);
      context.closePath();
      context.fillStyle = "rgba(33, 29, 66, 0.09)";
      context.fill();
      context.strokeStyle = ink;
      context.stroke();
    }
    output.value = `${Number(input.value).toFixed(1)}°`;
    input.setAttribute("aria-valuetext", `${input.value} degrees`);
  }

  canvas.hidden = false;
  draw();
  figure.querySelector(".plot-controls").hidden = false;
  input.addEventListener("input", draw);
  if ("ResizeObserver" in window) {
    new ResizeObserver(draw).observe(canvas);
  } else {
    window.addEventListener("resize", draw);
  }
})();
