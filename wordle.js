export const ANSWER = 'CUTIE';
export const MAX_GUESSES = 6;
export const WORDLE_KEY = 'birthday-wordle:cutie:v1';

export function scoreGuess(guess, answer = ANSWER) {
  if (!/^[A-Z]{5}$/.test(guess) || !/^[A-Z]{5}$/.test(answer)) throw new Error('Expected five uppercase letters');
  const result = Array(5).fill('absent');
  const remaining = [...answer];
  for (let i = 0; i < 5; i++) {
    if (guess[i] === answer[i]) { result[i] = 'correct'; remaining[i] = null; }
  }
  for (let i = 0; i < 5; i++) {
    if (result[i] === 'correct') continue;
    const found = remaining.indexOf(guess[i]);
    if (found !== -1) { result[i] = 'present'; remaining[found] = null; }
  }
  return result;
}

export function validProgress(value) {
  return value?.version === 1 && Array.isArray(value.guesses) && value.guesses.length <= MAX_GUESSES &&
    value.guesses.every(guess => typeof guess === 'string' && /^[A-Z]{5}$/.test(guess)) &&
    !value.guesses.slice(0, -1).includes(ANSWER) && typeof value.current === 'string' && /^[A-Z]{0,5}$/.test(value.current) &&
    (!(value.guesses.includes(ANSWER) || value.guesses.length === MAX_GUESSES) || value.current === '');
}

export function renderWordle(host) {
  const listeners = new AbortController();
  let progress = {version: 1, guesses: [], current: ''};
  let writable = true;
  let warning = '';
  try {
    const raw = localStorage.getItem(WORDLE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (!validProgress(parsed)) throw new Error('Invalid progress');
      progress = parsed;
    }
  } catch {
    writable = false;
    warning = 'Saved progress couldn’t be read. You can play without replacing it, or start fresh below.';
  }
  function element(tag, copy, className) {
    const node = document.createElement(tag);
    if (copy) node.textContent = copy;
    if (className) node.className = className;
    return node;
  }
  const instructions = element('p', 'A little throwback, from the good days in the comic book store...');
  const board = element('div', '', 'wordle-board');
  board.setAttribute('role', 'group');
  board.setAttribute('aria-label', 'Wordle board, six rows of five letters');
  const status = element('p', '', 'wordle-status');
  status.setAttribute('role', 'status');
  const keyboard = element('div', '', 'wordle-keyboard');
  keyboard.setAttribute('aria-label', 'Wordle keyboard');
  const storage = element('p', warning, 'wordle-note');
  const replay = element('button', writable ? 'Play again' : 'Start fresh', 'wordle-reset');
  replay.type = 'button';
  const keys = [];
  const finished = () => progress.guesses.includes(ANSWER) || progress.guesses.length === MAX_GUESSES;
  function save() {
    if (!writable) return;
    try { localStorage.setItem(WORDLE_KEY, JSON.stringify(progress)); }
    catch { storage.textContent = 'Your browser couldn’t save this game. Keep this tab open to preserve your guesses.'; }
  }
  function paint() {
    board.replaceChildren();
    const keyScores = {};
    const rank = {absent: 1, present: 2, correct: 3};
    for (let row = 0; row < MAX_GUESSES; row++) {
      const line = element('div', '', 'wordle-row');
      const submitted = row < progress.guesses.length;
      const word = submitted ? progress.guesses[row] : row === progress.guesses.length ? progress.current : '';
      const scores = submitted ? scoreGuess(word) : [];
      for (let col = 0; col < 5; col++) {
        const letter = word[col] || '';
        const tile = element('span', letter, 'wordle-tile' + (scores[col] ? ' ' + scores[col] : ''));
        const description = {correct: 'right place', present: 'wrong place', absent: 'not in word'}[scores[col]];
        tile.setAttribute('aria-label', 'Guess ' + (row + 1) + ', letter ' + (col + 1) + ': ' + (letter || 'empty') + (description ? ', ' + description : ''));
        if (submitted && (!keyScores[letter] || rank[scores[col]] > rank[keyScores[letter]])) keyScores[letter] = scores[col];
        line.append(tile);
      }
      board.append(line);
    }
    for (const key of keys) {
      key.className = 'wordle-key' + (keyScores[key.dataset.key] ? ' ' + keyScores[key.dataset.key] : '');
      key.disabled = finished();
    }
    replay.hidden = !finished() && writable;
    if (progress.guesses.includes(ANSWER)) status.textContent = 'You know yourself too well, a CUTIE. ♡';
    else if (finished()) status.textContent = 'The word was you, CUTIE. ♡';
    else status.textContent = 'Guess ' + (progress.guesses.length + 1) + ' of 6';
  }
  function input(key) {
    if (finished()) return;
    if (key === 'BACKSPACE') progress.current = progress.current.slice(0, -1);
    else if (key === 'ENTER') {
      if (progress.current.length !== 5) { status.textContent = 'Five letters, cutie. Fill the row first.'; return; }
      if (progress.guesses.includes(progress.current)) { status.textContent = 'You’ve tried that one already. Try another word.'; return; }
      progress.guesses.push(progress.current);
      progress.current = '';
    } else if (/^[A-Z]$/.test(key) && progress.current.length < 5) progress.current += key;
    else return;
    save();
    paint();
  }
  for (const row of ['QWERTYUIOP', 'ASDFGHJKL', ['ENTER', ...'ZXCVBNM', 'BACKSPACE']]) {
    const line = element('div', '', 'wordle-key-row');
    for (const key of row) {
      const button = element('button', key === 'BACKSPACE' ? '⌫' : key === 'ENTER' ? 'Enter' : key, 'wordle-key');
      button.type = 'button';
      button.dataset.key = key;
      button.setAttribute('aria-label', key === 'BACKSPACE' ? 'Delete letter' : key === 'ENTER' ? 'Submit guess' : key);
      button.addEventListener('click', () => input(key), {signal: listeners.signal});
      keys.push(button);
      line.append(button);
    }
    keyboard.append(line);
  }
  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing || event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    const key = event.key.toUpperCase();
    // Enter/Space on an on-screen key should activate that button natively.
    if (event.target.closest('button, a') && (key === 'ENTER' || key === ' ')) return;
    if (/^[A-Z]$/.test(key) || key === 'ENTER' || key === 'BACKSPACE') { event.preventDefault(); input(key); }
  }, {signal: listeners.signal});
  replay.addEventListener('click', () => {
    progress = {version: 1, guesses: [], current: ''};
    writable = true;
    storage.textContent = '';
    save();
    paint();
  }, {signal: listeners.signal});
  host.append(instructions, board, status, keyboard, storage, replay);
  paint();
  return () => listeners.abort();
}
