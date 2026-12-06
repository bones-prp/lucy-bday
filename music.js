export function safeVolume(value, fallback = 25) {
  if (value === null || value === '' || typeof value === 'boolean') return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(100, Math.max(0, Math.round(number))) : fallback;
}

// The YouTube adapter is injected so loading, cancellation, and volume behavior
// can be checked without depending on a live third-party player.
export function createMusicController({ connect, report, volume = 25, remember = () => {}, tracks = [{ id: '7Fncun4ObQk' }], onTrack = () => {} }) {
  let player;
  let connection;
  let wanted = false;
  let touched = false;
  let level = safeVolume(volume);
  let playing = false;
  let index = 0;
  let loadedId = tracks[0].id;

  function onState(status) {
    if (status === 'ended') { void select((index + 1) % tracks.length); return; }
    playing = status === 'playing';
    if (['playing', 'paused', 'blocked', 'error'].includes(status)) {
      wanted = status === 'playing';
      touched = true;
    }
    report(status);
  }
  async function start() {
    touched = true;
    wanted = true;
    report('loading');
    try {
      connection ??= Promise.resolve().then(() => connect(onState));
      player = await connection;
      player.setVolume(level);
      if (loadedId !== tracks[index].id) {
        loadedId = tracks[index].id;
        if (wanted) player.load(loadedId);
        else player.cue(loadedId);
      }
      // A second press while loading cancels playback, including late onReady.
      if (wanted) player.play();
      else player.pause();
    } catch {
      connection = null;
      wanted = false;
      playing = false;
      report('error');
    }
  }
  function pause() {
    touched = true;
    wanted = false;
    playing = false;
    player?.pause();
    report('paused');
  }
  function select(next) {
    if (!Number.isInteger(next) || next < 0 || next >= tracks.length) return;
    index = next;
    onTrack(tracks[index], index);
    return start();
  }
  return {
    start,
    pause,
    toggle() { return wanted || playing ? pause() : start(); },
    begin() { if (!touched) return start(); },
    select,
    next() { return select((index + 1) % tracks.length); },
    previous() { return select((index + tracks.length - 1) % tracks.length); },
    get index() { return index; },
    setVolume(value) {
      level = safeVolume(value, level);
      player?.setVolume(level);
      remember(level);
      return level;
    },
    get volume() { return level; },
  };
}

let apiPromise;
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const timeout = setTimeout(() => fail(), 15000);
    function fail() {
      clearTimeout(timeout);
      script.remove();
      apiPromise = null;
      reject(new Error('Music provider unavailable'));
    }
    window.onYouTubeIframeAPIReady = () => { clearTimeout(timeout); resolve(window.YT); };
    script.src = 'https://www.youtube.com/iframe_api';
    script.onerror = fail;
    document.head.append(script);
  });
  return apiPromise;
}

async function connectYouTube(videoId, onState) {
  const YT = await loadYouTubeApi();
  const host = document.querySelector('#music-video');
  host.replaceChildren();
  const mount = document.createElement('div');
  host.append(mount);
  return new Promise((resolve, reject) => {
    let ready = false;
    let player;
    const timeout = setTimeout(() => {
      if (ready) return;
      player?.destroy();
      reject(new Error('Music player timed out'));
    }, 15000);
    player = new YT.Player(mount, {
      width: '100%', height: '200', videoId,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { playsinline: 1, origin: location.origin, controls: 1 },
      events: {
        onReady(event) {
          ready = true;
          clearTimeout(timeout);
          const frame = event.target.getIframe();
          frame.title = 'Birthday playlist — YouTube player';
          resolve({
            play: () => event.target.playVideo(),
            pause: () => event.target.pauseVideo(),
            load: id => event.target.loadVideoById(id),
            cue: id => event.target.cueVideoById(id),
            setVolume: value => { event.target.setVolume(value); if (value > 0) event.target.unMute(); },
          });
        },
        onStateChange(event) {
          if (event.data === YT.PlayerState.PLAYING) onState('playing');
          else if (event.data === YT.PlayerState.PAUSED) onState('paused');
          else if (event.data === YT.PlayerState.BUFFERING) onState('loading');
          else if (event.data === YT.PlayerState.ENDED) onState('ended');
        },
        onAutoplayBlocked: () => onState('blocked'),
        onError() {
          clearTimeout(timeout);
          if (!ready) reject(new Error('Music could not be embedded'));
          else onState('error');
        },
      },
    });
  });
}

export function initMusic({ tracks }) {
  const toggle = document.querySelector('#music-toggle');
  const slider = document.querySelector('#music-volume');
  const output = document.querySelector('#volume-value');
  const status = document.querySelector('#music-status');
  const queue = document.querySelector('#music-queue');
  document.querySelector('#queue-count').textContent = tracks.length + ' songs';
  tracks.forEach((track, index) => {
    const choice = document.createElement('button');
    choice.type = 'button';
    choice.className = 'queue-track';
    const name = document.createElement('span');
    name.textContent = track.title;
    const artist = document.createElement('small');
    artist.textContent = track.artist;
    choice.append(name, artist);
    choice.addEventListener('click', () => { void controller.select(index); });
    queue.append(choice);
  });
  function paintTrack(track, index) {
    document.querySelector('#track-title').textContent = track.title;
    document.querySelector('#track-artist').textContent = track.artist;
    [...queue.children].forEach((row, i) => row.setAttribute('aria-current', String(i === index)));
    const row = queue.children[index];
    if (row.offsetTop < queue.scrollTop || row.offsetTop + row.offsetHeight > queue.scrollTop + queue.clientHeight) {
      queue.scrollTo({top: Math.max(0, row.offsetTop - queue.clientHeight / 2 + row.offsetHeight / 2), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
    }
  }
  const controller = createMusicController({
    volume: 25,
    tracks,
    onTrack: paintTrack,
    connect: onState => connectYouTube(tracks[0].id, onState),
    report(state) {
      const messages = {
        loading: '', playing: '', paused: '',
        blocked: '',
        error: 'Can’t play this track right now. Try another, or open it on YouTube.',
      };
      status.textContent = messages[state] || '';
      status.hidden = !status.textContent;
      toggle.innerHTML = state === 'playing' ? '<span aria-hidden="true">Ⅱ</span>' : state === 'loading' ? '<span aria-hidden="true">×</span>' : '<span aria-hidden="true">▶</span>';
      toggle.setAttribute('aria-label', state === 'playing' ? 'Pause music' : state === 'loading' ? 'Cancel loading' : 'Play music');
      toggle.setAttribute('aria-pressed', String(state === 'playing'));
      document.querySelector('#music-panel').dataset.playing = String(state === 'playing');
    },
  });
  function paintVolume() {
    slider.value = String(controller.volume);
    output.textContent = controller.volume + '%';
    slider.setAttribute('aria-valuetext', controller.volume === 0 ? 'Muted' : controller.volume + ' percent');
    slider.style.setProperty('--volume', controller.volume + '%');
  }
  paintVolume();
  paintTrack(tracks[0], 0);
  slider.addEventListener('input', () => { controller.setVolume(slider.value); paintVolume(); });
  toggle.addEventListener('click', () => { void controller.toggle(); });
  document.querySelector('#music-next').addEventListener('click', () => { void controller.next(); });
  document.querySelector('#music-previous').addEventListener('click', () => { void controller.previous(); });
  // Make one honest autoplay attempt. If sound is blocked, the explicit Play
  // control is left available; never bypass browser policy with hidden audio.
  void controller.start();
  return controller;
}
