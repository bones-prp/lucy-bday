import {pages, playlist, clawPrizes} from './content.js';
import {initMusic} from './music.js';
import {renderWordle} from './wordle.js';
import {createCarousel} from './carousel.js';
import {renderClaw} from './claw.js';

// The player lives outside the page outlet, so navigation never restarts music.
initMusic({tracks: playlist});
const outlet = document.querySelector('#page-content');
const links = document.querySelector('#page-links');
let disposePage = () => {};
for (const page of pages) {
  const link = document.createElement('a');
  link.href = '#' + page.id;
  link.textContent = page.label;
  link.dataset.page = page.id;
  links.append(link);
}

function text(tag, copy, className) {
  const element = document.createElement(tag);
  element.textContent = copy;
  if (className) element.className = className;
  return element;
}

function renderPage({focus = false, id = location.hash.slice(1)} = {}) {
  if (id === 'music-panel') return;
  const page = pages.find(item => item.id === id) || pages[0];
  disposePage();
  disposePage = () => {};
  document.title = 'Happy Birthday ♥';
  const copy = document.createElement('section');
  copy.className = 'welcome-copy';
  if (page.eyebrow) copy.append(text('p', page.eyebrow, 'eyebrow'));
  const title = text('h1', page.title);
  title.id = 'page-title';
  title.tabIndex = -1;
  copy.append(title);
  for (const paragraph of page.paragraphs) copy.append(text('p', paragraph));
  outlet.classList.toggle('home-layout', page.id === 'home');
  outlet.replaceChildren(copy);
  if (page.photos?.length) {
    const carousel = createCarousel(page.photos);
    outlet.append(carousel.element);
    disposePage = carousel.dispose;
  }
  if (page.id === 'message') copy.classList.add('letter-copy');
  if (page.id === 'wordle') {
    const game = document.createElement('section');
    game.className = 'wordle';
    game.setAttribute('aria-label', 'Birthday Wordle');
    outlet.append(game);
    disposePage = renderWordle(game);
  }
  if (page.id === 'claw') {
    const game = document.createElement('section');
    game.className = 'claw-game';
    game.setAttribute('aria-label', 'Birthday claw machine');
    outlet.append(game);
    disposePage = renderClaw(game, clawPrizes);
  }
  for (const link of links.children) {
    if (link.dataset.page === page.id) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  if (focus) {
    title.focus({preventScroll: true});
    window.scrollTo({top: 0, behavior: 'instant'});
  }
}
// A direct soundtrack link must still render the home content beneath it.
renderPage({id: location.hash === '#music-panel' ? 'home' : location.hash.slice(1)});
window.addEventListener('hashchange', () => renderPage({focus: true}));
