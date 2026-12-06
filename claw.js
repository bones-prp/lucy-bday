const SAVE_KEY = 'lucy-claw-prizes:v1';

export function renderClaw(host, prizes) {
  const events = new AbortController();
  const timers = new Set();
  const dropPosition = 84;
  let disposed = false;
  let busy = false;
  let position = 50;
  let collected = [];
  let canSave = true;
  let warning = '';
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved.version !== 1 || !Array.isArray(saved.ids) || new Set(saved.ids).size !== saved.ids.length || !saved.ids.every(id => prizes.some(prize => prize.id === id))) throw new Error('Invalid prizes');
      collected = saved.ids;
    }
  } catch {
    canSave = false;
    warning = 'Saved prizes couldn’t be restored. You can still collect notes in this visit.';
  }
  const node = (tag, copy, className) => {
    const element = document.createElement(tag);
    if (copy) element.textContent = copy;
    if (className) element.className = className;
    return element;
  };
  function later(callback, delay) {
    const timer = setTimeout(() => { timers.delete(timer); if (!disposed) callback(); }, delay);
    timers.add(timer);
  }
  function button(label, action, className) {
    const element = node('button', label, className);
    element.type = 'button';
    element.addEventListener('click', action, {signal: events.signal});
    return element;
  }
  const machine = node('div', '', 'claw-machine');
  const marquee = node('div', 'a prize, a note, a little love. ♡', 'claw-marquee');
  const chamber = node('div', '', 'claw-window');
  chamber.setAttribute('role', 'img');
  chamber.setAttribute('aria-label', 'A claw machine with six little prizes. Use the left and right arrow keys to move and Space to drop.');
  const rail = node('div', '', 'claw-rail');
  const rig = node('div', '', 'claw-rig');
  const cable = node('div', '', 'claw-cable');
  const claw = node('div', '', 'claw-grabber');
  claw.innerHTML = '<svg viewBox="0 0 50 44" aria-hidden="true"><path d="M25 1v13M15 17h20M15 17 6 30l6 10M35 17l9 13-6 10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="25" cy="16" r="5" fill="currentColor"/></svg>';
  const carried = node('span', '', 'claw-carried');
  rig.append(cable, claw, carried);
  const floor = node('div', '', 'claw-floor');
  const toys = prizes.map((prize, index) => {
    const toy = node('span', prize.symbol, 'claw-toy');
    toy.style.left = location(index) + '%';
    floor.append(toy);
    return toy;
  });
  const chute = node('span', '', 'claw-chute');
  chute.style.left = dropPosition + '%';
  chamber.append(rail, rig, floor, chute);
  machine.append(marquee, chamber);
  const controls = node('section', '', 'claw-controls');
  controls.append(node('h2', 'Controls'));
  const movement = node('p');
  movement.append(node('kbd', '←'), ' ', node('kbd', '→'), ' Move the claw');
  const dropping = node('p');
  dropping.append(node('kbd', 'Space'), ' Drop the claw');
  controls.append(movement, dropping);
  const resetButton = button('Reset', reset, 'claw-reset');
  controls.append(resetButton);
  const collection = node('section', '', 'claw-collection');
  const count = node('h2');
  const shelf = node('div', '', 'claw-shelf');
  const note = node('article', '', 'prize-note');
  note.hidden = true;
  const storageNotice = node('p', warning, 'claw-storage');
  collection.append(count, shelf);
  host.append(machine, controls, collection, note, storageNotice);

  function location(index) { return prizes.length === 1 ? 50 : 8 + index * 84 / (prizes.length - 1); }
  function reset() {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    busy = false;
    collected = [];
    carried.textContent = '';
    rig.style.setProperty('--reach', '28px');
    chute.classList.remove('receiving');
    note.hidden = true;
    note.replaceChildren();
    storageNotice.textContent = '';
    try {
      localStorage.removeItem(SAVE_KEY);
      canSave = true;
    } catch {
      canSave = false;
      storageNotice.textContent = 'Reset for this visit, but your browser couldn’t clear the saved collection.';
    }
    move(50);
    paint();
  }
  function move(next) {
    if (busy) return;
    position = Math.max(8, Math.min(92, next));
    rig.style.left = position + '%';
  }
  function reveal(prize, focus = false) {
    note.hidden = false;
    const title = node('h2', prize.symbol + ' ' + prize.title);
    title.tabIndex = -1;
    note.replaceChildren(title, node('p', prize.note));
    if (focus) title.focus({preventScroll: true});
  }
  function paint() {
    toys.forEach((toy, index) => { toy.hidden = collected.length < prizes.length && collected.includes(prizes[index].id); });
    count.textContent = 'Your collection ' + collected.length;
    shelf.replaceChildren();
    for (const prize of prizes) {
      const owned = collected.includes(prize.id);
      const card = button('', () => reveal(prize), 'collected-prize');
      card.disabled = !owned;
      card.append(node('span', prize.symbol, 'collection-symbol'), node('span', owned ? prize.title : ''));
      shelf.append(card);
    }
  }
  function grab() {
    if (busy) return;
    busy = true;
    paint();
    const candidates = prizes.map((prize, index) => ({prize, index, distance: Math.abs(position - location(index))})).filter(item => collected.length === prizes.length || !collected.includes(item.prize.id)).sort((a, b) => a.distance - b.distance);
    const target = candidates[0]?.distance <= 7.5 ? candidates[0] : null;
    rig.style.setProperty('--reach', '200px');
    later(() => {
      if (target) {
        toys[target.index].hidden = true;
        carried.textContent = target.prize.symbol;
      }
      rig.style.setProperty('--reach', '28px');
      later(() => {
        if (!target) { busy = false; paint(); return; }
        rig.style.left = dropPosition + '%';
        later(() => {
          chute.classList.add('receiving');
          rig.style.setProperty('--reach', '240px');
          later(() => {
          carried.textContent = '';
          rig.style.setProperty('--reach', '28px');
          chute.classList.remove('receiving');
          if (!collected.includes(target.prize.id)) collected.push(target.prize.id);
          if (canSave) {
            try { localStorage.setItem(SAVE_KEY, JSON.stringify({version: 1, ids: collected})); }
            catch { storageNotice.textContent = 'Your notes are here for this visit, but your browser couldn’t save them.'; }
          }
          busy = false;
          move(position);
          paint();
          reveal(target.prize, true);
          }, 700);
        }, 650);
      }, 700);
    }, 750);
  }
  document.addEventListener('keydown', event => {
    if (event.target === resetButton) return;
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (event.target.closest('button, a') && !host.contains(event.target)) return;
    if (!['ArrowLeft', 'ArrowRight', ' '].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'ArrowLeft') move(position - 4);
    else if (event.key === 'ArrowRight') move(position + 4);
    else if (!event.repeat) grab();
  }, {signal: events.signal});
  move(position);
  paint();
  if (collected.length) reveal(prizes.find(prize => prize.id === collected.at(-1)));
  return () => { disposed = true; events.abort(); for (const timer of timers) clearTimeout(timer); timers.clear(); };
}
