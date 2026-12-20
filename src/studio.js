import { Mesh, OrthographicCamera, Raycaster, Scene, WebGLRenderer } from 'three';
import { brushedSteel, metalKnot } from './trefoil.js';

export function startStudio(canvas, pause, poster) {
  const controls = pause.parentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) { canvas.hidden = true; return; }
  const renderer = new WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const camera = new OrthographicCamera(-5, 5, 5, -5, .1, 40);
  camera.position.z = 15;
  const scene = new Scene();
  const knot = new Mesh(metalKnot(), brushedSteel());
  scene.add(knot);

  let playing = !motion.matches;
  let visible = true, dragging = false, frame = 0, last = 0, phase = 0;
  let anchorX, anchorY, angleX = 0, angleY = 0;
  const pickRay = new Raycaster();
  let startX, startY, moved;
  const canRun = () => playing && !dragging && !document.hidden && visible && !gl.isContextLost();

  function draw() {
    knot.rotation.set(
      .22 + .2 * Math.sin(phase) + angleX,
      -.2 + .32 * Math.sin(phase * .73) + angleY,
      .36 + phase * .32, 'YXZ'
    );
    knot.position.y = .05 + .085 * Math.sin(phase * 1.5);
    renderer.render(scene, camera);
  }
  function animate(now) {
    frame = 0;
    if (!canRun()) return;
    phase += Math.min(70, now - last) * .00026;
    last = now;
    draw();
    frame = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(frame);
    pause.classList.toggle('paused', !playing);
    pause.setAttribute('aria-label', playing ? 'Pause rotation' : 'Play rotation');
    last = performance.now();
    if (canRun()) frame = requestAnimationFrame(animate);
  }
  function resize() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    // Leave the caption and controls clear, including in narrow portrait layouts.
    const compact = width < canvas.parentElement.clientWidth * .75;
    const units = (compact ? Math.min(width, height) * 1.04 :
      Math.min(width, height * .91, (height - 94) * 1.1)) / 8.8;
    camera.left = -width / (2 * units);
    camera.right = -camera.left;
    camera.top = height / (2 * units);
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(2, Math.max(1.5, devicePixelRatio), 1100 / Math.max(width,height)));
    renderer.setSize(width, height, false);
    draw();
  }
  pause.addEventListener('click', () => { playing = !playing; sync(); });
  motion.addEventListener('change', () => { playing = !motion.matches; sync(); });
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(canvas);
  new ResizeObserver(resize).observe(canvas);

  canvas.addEventListener('pointerdown', e => {
    if (dragging || !e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    dragging = true;
    moved = false;
    startX = e.clientX; startY = e.clientY;
    anchorX = e.clientX; anchorY = e.clientY;
    sync();
  });
  canvas.addEventListener('pointermove', e => {
    if (!dragging || !canvas.hasPointerCapture(e.pointerId)) return;
    if (!moved && Math.hypot(e.clientX - startX, e.clientY - startY) < 5) return;
    moved = true;
    const factor = Math.PI * 1.32 / Math.min(canvas.clientWidth, canvas.clientHeight);
    angleY += (e.clientX - anchorX) * factor;
    angleX += (e.clientY - anchorY) * factor;
    anchorX = e.clientX; anchorY = e.clientY;
    draw();
  });
  canvas.addEventListener('pointerup', e => {
    if (!dragging || moved || !e.isPrimary || knot.material.uniforms.selected.value < 0) return;
    const rect = canvas.getBoundingClientRect();
    pickRay.setFromCamera({
      x: 2 * (e.clientX - rect.left) / rect.width - 1,
      y: 1 - 2 * (e.clientY - rect.top) / rect.height
    }, camera);
    const [hit] = pickRay.intersectObject(knot, false);
    if (!hit) return;
    const arc = knot.geometry.attributes.arc.getX(hit.face.a);
    canvas.dispatchEvent(new CustomEvent('pickstep', { detail: Math.floor(arc * 3) }));
  });
  canvas.addEventListener('lostpointercapture', () => { dragging = false; sync(); });
  canvas.addEventListener('keydown', e => {
    switch (e.key) {
      case 'ArrowRight': angleY += .18; break;
      case 'ArrowLeft': angleY -= .18; break;
      case 'ArrowUp': angleX -= .18; break;
      case 'ArrowDown': angleX += .18; break;
      case 'Home': angleX = angleY = phase = 0; break;
      default: return;
    }
    e.preventDefault();
    draw();
  });
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    poster.hidden = false;
    controls.hidden = canvas.hidden = true;
    sync();
  });
  canvas.addEventListener('webglcontextrestored', reveal);
  function reveal() {
    canvas.hidden = false;
    resize();
    controls.hidden = false;
    poster.hidden = true;
    sync();
  }
  reveal();
  return {
    highlight(index) {
      knot.material.uniforms.selected.value = index;
      if (!gl.isContextLost()) draw();
    }
  };
}
