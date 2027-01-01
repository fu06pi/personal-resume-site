'use strict';

// MAE in basis points, in the same method order as #comparison. Sources in README.
const errors = {
  "TAIEX": {
    "open": [85.36, 86.25, 40.11, 38.7, 38.27],
    "high": [91.38, 74.92, 83.05, 115.82, 111.3],
    "low": [92.42, 79.2, 85.82, 110.47, 113.08],
    "close": [103.26, 106.39, 109.88, 141.21, 147.71]
  },
  "TX_selected_monthly": {
    "open": [43.68, 44.14, 46.05, 125.57, 128.13],
    "high": [86.07, 73.71, 87.32, 137.01, 132.67],
    "low": [86.9, 85.98, 89.66, 142.66, 144.91],
    "close": [106.69, 108.39, 109.73, 154.03, 158.21]
  }
};

const menu = document.querySelector('.menu');
const header = document.querySelector('.desk-bar');
const nav = document.querySelector('nav');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.hidden = false;
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target) && !nav.contains(event.target)) setMenu(false);
});
document.addEventListener('focusin', event => {
  if (!header.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    menu.focus();
  }
});

const controls = document.querySelector('.controls');
const chart = document.querySelector('#comparison');
const rows = [...chart.children];
function plot() {
  const market = controls.querySelector('[data-market][aria-pressed="true"]');
  const price = controls.querySelector('[data-price][aria-pressed="true"]');
  const values = errors[market.dataset.market][price.dataset.price];
  const best = values.indexOf(Math.min(...values));
  const title = market.textContent + price.textContent + '價';
  chart.setAttribute('aria-label', title + '平均絕對誤差（基點）');
  rows.forEach((row, index) => {
    row.classList.toggle('best', index === best);
    row.querySelector('b').textContent = values[index].toFixed(2);
    row.querySelector('i').style.width = (100 * values[index] / 160) + '%';
  });
  const method = rows[best].querySelector('span').textContent.replace(' · ', ' ');
  document.querySelector('.result').textContent =
    title + '以' + method + '的誤差最小，為 ' + values[best].toFixed(2) + ' 基點。';
}

const cards = [...document.querySelectorAll('.card[data-category]')];
const filters = document.querySelector('.filters');
function visibleCards() {
  return cards.filter(card => !card.hidden);
}
function setCard(card, open) {
  card.classList.toggle('is-open', open);
  const toggle = card.querySelector('.card-toggle');
  toggle.setAttribute('aria-expanded', String(open));
}
function closeOthers(except) {
  cards.forEach(card => {
    if (card !== except) setCard(card, false);
  });
}
function openCard(card, focusToggle) {
  if (!card || card.hidden) return;
  closeOthers(card);
  setCard(card, true);
  card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  if (focusToggle) card.querySelector('.card-toggle').focus();
}
function stepCard(from, delta) {
  const list = visibleCards();
  const index = list.indexOf(from);
  if (index < 0 || !list.length) return;
  const next = list[(index + delta + list.length) % list.length];
  openCard(next, true);
}

cards.forEach(card => {
  const toggle = card.querySelector('.card-toggle');
  toggle.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') !== 'true';
    if (open) openCard(card, false);
    else setCard(card, false);
  });
  toggle.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      stepCard(card, 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      stepCard(card, -1);
    } else if (event.key === 'Escape') {
      setCard(card, false);
    }
  });
  card.querySelectorAll('[data-step]').forEach(button => {
    button.addEventListener('click', () => stepCard(card, Number(button.dataset.step)));
  });
});

let touchX = 0;
let touchY = 0;
const deck = document.querySelector('#project-deck');
deck.addEventListener('touchstart', event => {
  const touch = event.changedTouches[0];
  touchX = touch.clientX;
  touchY = touch.clientY;
}, { passive: true });
deck.addEventListener('touchend', event => {
  const touch = event.changedTouches[0];
  const dx = touch.clientX - touchX;
  const dy = touch.clientY - touchY;
  if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
  const card = event.target.closest('.card');
  if (!card || card.hidden) return;
  stepCard(card, dx < 0 ? 1 : -1);
}, { passive: true });

function filter(category) {
  let count = 0;
  cards.forEach(item => {
    item.hidden = category !== 'all' && !item.dataset.category.split(' ').includes(category);
    if (!item.hidden) count++;
    if (item.hidden) setCard(item, false);
  });
  const open = visibleCards().find(card => card.classList.contains('is-open'));
  if (!open && visibleCards()[0]) openCard(visibleCards()[0], false);
  document.querySelector('#count').textContent = '顯示 ' + count + ' 項研究';
}

function connect(group, update) {
  const buttons = group.querySelectorAll('button');
  buttons.forEach(button => button.addEventListener('click', () => {
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    update(button);
  }));
}
controls.querySelectorAll('[role="group"]').forEach(group => connect(group, plot));
connect(filters, button => filter(button.dataset.filter));
plot();
controls.hidden = filters.hidden = false;
function revealLinkedStudy() {
  if (location.hash === '#project-taiex' && cards[0].hidden) {
    filters.querySelector('[data-filter="all"]').click();
    cards[0].scrollIntoView();
  }
}
window.addEventListener('hashchange', revealLinkedStudy);
