import { steps, sourceLink } from './pixora.js';

const $ = id => document.getElementById(id);
const route = index => index < 0 ? '' : '#pixora/' + steps[index].id;

// Use text nodes for source code. Even literal HTML in an example stays inert.
function makeExcerpt(step) {
  const code = document.createElement('code');
  const rows = step.lines.map((line, i) => {
    const row = document.createElement('span');
    row.className = 'code-line';
    row.dataset.number = step.start + i;
    for (const part of line.split(/(\b(?:const|new|return|await|true)\b|\$push|\b\w+(?=\())/g)) {
      const token = document.createElement('span');
      token.textContent = part;
      if (/^(const|new|return|await|true)$/.test(part)) token.className = 'keyword';
      else if (/^\$?\w+$/.test(part)) token.className = 'method';
      row.append(token);
    }
    return row;
  });
  code.append(...rows);
  return code;
}

export function setupWalkthrough(studio) {
  const buttons = [...document.querySelectorAll('.skills button')];
  const card = document.querySelector('.card');
  const shareLabel = $('share-button').querySelector('span');
  const shareHeading = $('share-title').firstChild;
  const run = $('simulate');
  const canvas = $('knot');
  const defaultLabel = canvas.getAttribute('aria-label');
  const excerpts = steps.map(makeExcerpt);
  $('excerpts').append(...excerpts);
  let current = -1;
  let returnFocus = $('show-code');
  let timer;
  let playback = 'idle';

  function state(mode) {
    clearTimeout(timer);
    playback = mode;
    card.dataset.playback = mode;
    run.querySelector('span').textContent = {
      idle: 'Simulate save', playing: 'Pause demo', paused: 'Resume demo', done: 'Replay save'
    }[mode];
    $('hint').textContent = {
      idle: 'Tap a loop to explore', playing: steps[current]?.status,
      paused: 'Demo paused', done: 'Saved · Demo complete'
    }[mode];
  }

  function render(index) {
    current = index;
    const step = steps[index];
    card.classList.toggle('exploring', Boolean(step));
    card.setAttribute('aria-labelledby', step ? 'example-heading' : 'name');
    shareHeading.nodeValue = shareLabel.textContent = step ? 'Share step' : 'Share profile';
    canvas.setAttribute('aria-label', step ?
      'Pixora save flow, ' + step.skill + ' highlighted. Select a loop or use the skill buttons. Drag to rotate.' : defaultLabel);
    buttons.forEach((button, i) => {
      if (step) button.setAttribute('aria-pressed', String(i === index));
      else button.removeAttribute('aria-pressed');
    });
    if (step) {
      $('example-step').textContent = 'Pixora  /  ' + String(index + 1).padStart(2, '0') + ' of 03';
      $('example-heading').textContent = step.title;
      $('explain').textContent = step.summary;
      $('next-step').querySelector('span').textContent = index === steps.length - 1 ? 'First step' : 'Next step';
      document.querySelectorAll('.meter i').forEach((el,i) => el.classList.toggle('current', i === index));
      $('filename').textContent = step.file.split('/').pop();
      $('source-link').href = sourceLink(step);
      $('source-link').setAttribute('aria-label', 'View on GitHub, ' + step.skill + ' source');
      excerpts.forEach((code, i) => {
        code.classList.toggle('active', i === index);
      });
    }
    studio?.highlight(index);
  }

  function select(index, opener, autoplay = false) {
    const entering = current === -1 && index >= 0;
    if (entering) returnFocus = opener || $('show-code');
    if (!autoplay) state('idle');
    render(index);
    const method = entering ? 'pushState' : 'replaceState';
    try {
      history[method](null, '', location.href.split('#')[0] + route(index));
    } catch { /* Offline viewers may restrict URL changes. */ }

    if (entering) {
      buttons[index].focus({ preventScroll:true });
      if (card.getBoundingClientRect().top < 0) card.scrollIntoView({block:'start'});
    } else if (index < 0) {
      returnFocus.focus({ preventScroll:true });
      if (card.getBoundingClientRect().top < 0) card.scrollIntoView({block:'start'});
    }
  }

  // This is a local demonstration, with no API calls, storage writes or uploads.
  function play(index) {
    select(index, null, true);
    state('playing');
    timer = setTimeout(() => {
      if (index === steps.length - 1) state('done');
      else play(index + 1);
    }, 3400);
  }

  run.addEventListener('click', () => {
    if (playback === 'playing') state('paused');
    else play(playback === 'paused' ? current : 0);
  });
  function pauseDemo() { if (playback === 'playing') state('paused'); }
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseDemo(); });
  $('share-button').addEventListener('click', pauseDemo);
  buttons.forEach((button,i) => button.addEventListener('click', () => select(i,button)));
  $('show-code').addEventListener('click', e => select(0,e.currentTarget));
  $('profile-back').addEventListener('click', () => select(-1));
  $('next-step').addEventListener('click', () => select((current + 1) % steps.length));
  canvas.addEventListener('pickstep', e => select(e.detail));
  document.addEventListener('keydown', event => {
    if (current < 0 || document.querySelector('dialog[open]')) return;
    if (event.key === 'Escape') select(-1);
    const i = buttons.indexOf(event.target);
    if (i < 0 || !['ArrowRight','ArrowLeft'].includes(event.key)) return;
    event.preventDefault();
    const next = (i + (event.key === 'ArrowRight' ? 1 : -1) + steps.length) % steps.length;
    select(next);
    buttons[next].focus();
  });
  function restore() {
    state('idle');
    render(steps.findIndex((_,i) => location.hash === route(i)));
  }
  window.addEventListener('hashchange', restore);
  restore();
  return () => route(current);
}
