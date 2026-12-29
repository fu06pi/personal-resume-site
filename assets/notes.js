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
const header = document.querySelector('header');
const nav = document.querySelector('nav');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  nav.classList.toggle('open', open);
}
menu.hidden = false;
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) setMenu(false);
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

const projects = [...document.querySelectorAll('[data-category]')];
const filters = document.querySelector('.filters');
function filter(category) {
  let count = 0;
  projects.forEach(item => {
    item.hidden = category !== 'all' && !item.dataset.category.split(' ').includes(category);
    if (!item.hidden) count++;
  });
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
  if (location.hash === '#project-taiex' && projects[0].hidden) {
    filters.querySelector('[data-filter="all"]').click();
    projects[0].scrollIntoView();
  }
}
window.addEventListener('hashchange', revealLinkedStudy);
