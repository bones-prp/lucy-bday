export function createCarousel(photos) {
  const listeners = new AbortController();
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let timer;
  let hovered = false;
  let focused = false;
  const carousel = document.createElement('section');
  carousel.className = 'photo-carousel';
  carousel.setAttribute('aria-label', 'A few things you love');
  carousel.setAttribute('aria-roledescription', 'carousel');
  const figure = document.createElement('figure');
  const image = document.createElement('img');
  image.width = 600;
  image.height = 600;
  image.draggable = false;
  figure.append(image);
  const controls = document.createElement('nav');
  controls.className = 'carousel-controls';
  controls.setAttribute('aria-label', 'Photo controls');
  const dots = document.createElement('div');
  dots.className = 'carousel-dots';
  let index = 0;
  function schedule() {
    clearTimeout(timer);
    if (!hovered && !focused && !document.hidden && !motion.matches && photos.length > 1) {
      timer = setTimeout(() => show(index + 1), 3000);
    }
  }
  function show(next) {
    index = (next + photos.length) % photos.length;
    const photo = photos[index];
    image.src = photo.src;
    image.alt = photo.alt;
    image.style.objectPosition = photo.position || '50% 60%';
    image.style.objectFit = 'cover';
    [...dots.children].forEach((dot, i) => dot.setAttribute('aria-pressed', String(i === index)));
    schedule();
  }
  function button(label, visible, action) {
    const node = document.createElement('button');
    node.type = 'button';
    node.setAttribute('aria-label', label);
    node.textContent = visible;
    node.addEventListener('click', action);
    return node;
  }
  photos.forEach((photo, i) => dots.append(button('Show photo ' + (i + 1) + ': ' + photo.alt, '', () => show(i))));
  controls.append(dots);
  controls.hidden = photos.length < 2;
  carousel.append(figure, controls);
  carousel.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { hovered = true; schedule(); } });
  carousel.addEventListener('pointerleave', () => { hovered = false; schedule(); });
  carousel.addEventListener('focusin', () => { focused = true; schedule(); });
  carousel.addEventListener('focusout', event => { if (!carousel.contains(event.relatedTarget)) { focused = false; schedule(); } });
  document.addEventListener('visibilitychange', schedule, {signal: listeners.signal});
  motion.addEventListener('change', schedule, {signal: listeners.signal});
  carousel.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  let touch;
  carousel.addEventListener('pointerdown', event => { if (event.pointerType === 'touch') touch = {x:event.clientX, y:event.clientY}; });
  carousel.addEventListener('pointercancel', () => { touch = null; });
  carousel.addEventListener('pointerup', event => {
    if (!touch) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) show(index + (dx < 0 ? 1 : -1));
  });
  show(0);
  return {element: carousel, dispose() { clearTimeout(timer); listeners.abort(); }};
}
