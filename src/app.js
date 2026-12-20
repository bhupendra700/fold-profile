import QRCode from 'qrcode';
import { startStudio } from './studio.js';
import { setupWalkthrough } from './walkthrough.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const theme = $('theme');
const preference = matchMedia('(prefers-color-scheme: dark)');
let followsSystem = true;
try { followsSystem = !localStorage.getItem('by-theme'); } catch {}

function applyTheme(dark) {
  root.dataset.theme = dark ? 'dark' : 'light';
  theme.setAttribute('aria-checked', String(dark));
  theme.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
  document.querySelector('meta[name="theme-color"]').content =
    getComputedStyle(root).getPropertyValue('--bg').trim();
}
applyTheme(followsSystem ? preference.matches : root.dataset.theme === 'dark');
preference.addEventListener('change', e => {
  if (followsSystem) applyTheme(e.matches);
});
theme.addEventListener('click', () => {
  followsSystem = false;
  applyTheme(root.dataset.theme !== 'dark');
  try { localStorage.setItem('by-theme', root.dataset.theme); } catch {}
});

const mumbai = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
function tick() {
  const now = new Date();
  $('clock').dateTime = now.toISOString();
  $('clock').textContent = mumbai.format(now) + ' IST';
  setTimeout(tick, 60000 - Date.now() % 60000);
}
tick();

for (const dialog of document.querySelectorAll('dialog')) {
  dialog.querySelector('.close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right ||
        e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  });
}
$('projects').addEventListener('click', () => $('work').showModal());

// Share the public profile even from a downloaded copy. Never include tracking parameters.
const published = 'https://bhupendra-yadav.netlify.app/';
const url = location.protocol === 'https:' && !['localhost', '127.0.0.1'].includes(location.hostname)
  ? location.origin + location.pathname : published;
const status = document.querySelector('.status');
$('share-button').addEventListener('click', async () => {
  const link = url + currentStep();
  $('address').value = link;
  status.textContent = '';
  $('share').showModal();
  try {
    await QRCode.toCanvas($('qr'), link, { margin: 3, scale: 9, color: { dark: '#171716' } });
    $('qr').removeAttribute('style');
  } catch {
    $('qr').hidden = true;
    $('share-help').textContent = 'Copy the profile link below.';
  }
});
$('address').addEventListener('click', e => e.target.select());
$('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('address').value);
    status.textContent = 'Link copied';
  } catch {
    $('address').focus();
    $('address').select();
    status.textContent = 'Link selected. Use your device’s Copy command.';
  }
});

let studio;
try {
  studio = startStudio($('knot'), $('pause'), document.querySelector('.poster'));
} catch {
  // Keep the still render, navigation and sharing available without WebGL.
  $('knot').hidden = true;
}
const currentStep = setupWalkthrough(studio);
