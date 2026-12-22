/**
 * Progressive enhancement for the CV site.
 *
 * Astro emits this as one small deferred module per page (no framework, no
 * polyfills). Everything degrades gracefully: without JS the page is complete,
 * only the reveal animation, the mobile menu, the music toggle and the copy
 * button need it.
 */

const LANG_KEY = 'cv-lang';

const doc = document;

/** Signals the inline head script that this module loaded (reveal safety net). */
doc.documentElement.setAttribute('data-ready', '1');

function ready(fn: () => void): void {
  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', fn, { once: true });
  } else {
    fn();
  }
}

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* private mode / storage disabled: ignore */
  }
}

/* --- scroll reveal -------------------------------------------------------- */

function initReveal(): void {
  const items = Array.from(doc.querySelectorAll<HTMLElement>('[data-reveal]'));
  if (items.length === 0) return;

  if (reducedMotion() || typeof IntersectionObserver === 'undefined') {
    items.forEach((item) => item.classList.add('is-revealed'));
    return;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target as HTMLElement;
        el.classList.add('is-revealed');
        observer.unobserve(el);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.06 },
  );

  items.forEach((item) => observer.observe(item));
}

/* --- sticky header state -------------------------------------------------- */

function initProgress(): void {
  const bar = doc.querySelector<HTMLElement>('[data-progress]');
  if (!bar) return;

  let ticking = false;
  const update = (): void => {
    const max = doc.documentElement.scrollHeight - window.innerHeight;
    const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    ticking = false;
  };

  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    },
    { passive: true },
  );
  window.addEventListener('resize', update, { passive: true });
  update();
}

function initHeaderState(): void {
  const header = doc.querySelector<HTMLElement>('[data-header]');
  if (!header) return;

  let ticking = false;
  const update = (): void => {
    header.classList.toggle('is-stuck', window.scrollY > 6);
    ticking = false;
  };

  window.addEventListener(
    'scroll',
    () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    },
    { passive: true },
  );

  update();
}

/* --- scroll spy ----------------------------------------------------------- */

function initScrollSpy(): void {
  const links = Array.from(doc.querySelectorAll<HTMLAnchorElement>('[data-spy]'));
  if (links.length === 0 || typeof IntersectionObserver === 'undefined') return;

  const pairs: { link: HTMLAnchorElement; section: HTMLElement }[] = [];
  for (const link of links) {
    const id = (link.getAttribute('href') ?? '').replace(/^#/, '');
    const section = id ? doc.getElementById(id) : null;
    if (section) pairs.push({ link, section });
  }
  if (pairs.length === 0) return;

  const visible = new Set<string>();

  const apply = (): void => {
    for (const { link, section } of pairs) {
      if (visible.has(section.id)) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const id = (entry.target as HTMLElement).id;
        if (entry.isIntersecting) visible.add(id);
        else visible.delete(id);
      }
      apply();
    },
    { rootMargin: '-45% 0px -50% 0px', threshold: 0 },
  );

  pairs.forEach(({ section }) => observer.observe(section));
}

/* --- mobile navigation ---------------------------------------------------- */

function initNav(): void {
  const header = doc.querySelector<HTMLElement>('[data-header]');
  const toggle = doc.querySelector<HTMLButtonElement>('[data-nav-toggle]');
  if (!header || !toggle) return;

  const label = doc.querySelector<HTMLElement>('[data-nav-label]');
  const openText = toggle.dataset.labelOpen ?? '';
  const closeText = toggle.dataset.labelClose ?? '';

  const setOpen = (open: boolean): void => {
    header.classList.toggle('is-nav-open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? closeText : openText);
    if (label) label.textContent = open ? closeText : openText;
  };

  setOpen(false);
  toggle.addEventListener('click', () => setOpen(!header.classList.contains('is-nav-open')));

  doc.querySelectorAll<HTMLAnchorElement>('[data-nav] a').forEach((link) => {
    link.addEventListener('click', () => setOpen(false));
  });

  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') setOpen(false);
  });

  const wide = window.matchMedia('(min-width: 900px)');
  wide.addEventListener('change', (event) => {
    if (event.matches) setOpen(false);
  });
}

/* --- background music ----------------------------------------------------- */

/**
 * Opt-in: nothing plays until the equaliser button is clicked. The first click
 * starts at volume 0 and eases up over 4 s; pausing fades out over 0.9 s; the
 * loop boundary fades out and back in so there is no sudden volume jump.
 */
const MUSIC_TARGET_VOLUME = 0.294;
const MUSIC_FADE_IN_MS = 4000;
const MUSIC_FADE_OUT_MS = 900;
const MUSIC_END_FADE_MS = 3000;

/** The little "thunder music" pointer: leaves shortly after scrolling starts. */
const HINT_SCROLL_DELAY_MS = 600;
const HINT_EXIT_MS = 900;

function initMusic(): void {
  const audio = doc.querySelector<HTMLAudioElement>('[data-audio]');
  const button = doc.querySelector<HTMLButtonElement>('[data-music]');
  if (!audio || !button) return;

  const playLabel = button.dataset.labelPlay ?? 'Play background music';
  const pauseLabel = button.dataset.labelPause ?? 'Pause background music';

  let playing = false;
  let ending = false;
  let fadeId = 0;

  const setUi = (): void => {
    button.classList.toggle('is-playing', playing);
    button.setAttribute('aria-pressed', playing ? 'true' : 'false');
    button.setAttribute('aria-label', playing ? pauseLabel : playLabel);
    button.title = playing ? pauseLabel : playLabel;
  };

  const emitState = (): void => {
    doc.dispatchEvent(new CustomEvent('musicstate', { detail: { playing } }));
  };

  /** Quadratic so the first seconds stay nearly silent, then it grows. */
  const ramp = (to: number, duration: number): void => {
    window.clearInterval(fadeId);
    const from = audio.volume;
    const started = performance.now();
    fadeId = window.setInterval(() => {
      const progress = Math.min(1, (performance.now() - started) / duration);
      audio.volume = Math.min(1, Math.max(0, from + (to - from) * progress * progress));
      if (progress >= 1) window.clearInterval(fadeId);
    }, 60);
  };

  button.addEventListener('click', () => {
    if (playing) {
      playing = false;
      ending = false;
      ramp(0, MUSIC_FADE_OUT_MS);
      setUi();
      emitState();
      window.setTimeout(() => {
        if (!playing) audio.pause();
      }, MUSIC_FADE_OUT_MS + 80);
      return;
    }

    ending = false;
    playing = true;
    setUi();
    emitState();
    audio.muted = false;
    audio.volume = 0;
    void audio
      .play()
      .then(() => ramp(MUSIC_TARGET_VOLUME, MUSIC_FADE_IN_MS))
      .catch(() => {
        playing = false;
        setUi();
        emitState();
      });
  });

  /* No native `loop`: fade out over the last seconds, then restart with a fade. */
  audio.addEventListener('timeupdate', () => {
    if (!playing || ending || !Number.isFinite(audio.duration)) return;
    if (audio.duration - audio.currentTime <= MUSIC_END_FADE_MS / 1000) {
      ending = true;
      ramp(0, Math.max(200, (audio.duration - audio.currentTime) * 1000));
    }
  });

  audio.addEventListener('ended', () => {
    ending = false;
    if (!playing) return;
    audio.currentTime = 0;
    audio.volume = 0;
    void audio
      .play()
      .then(() => ramp(MUSIC_TARGET_VOLUME, MUSIC_FADE_IN_MS))
      .catch(() => {
        playing = false;
        setUi();
        emitState();
      });
  });

  audio.addEventListener('error', () => {
    playing = false;
    setUi();
    emitState();
    button.hidden = true;
  });

  setUi();
}

/* --- auto-scroll (one music track = one full page) ------------------------- */

const AUTOSCROLL_IDLE_RESUME_MS = 5 * 60 * 1000;

function initAutoScroll(): void {
  const audio = doc.querySelector<HTMLAudioElement>('[data-audio]');
  const box = doc.querySelector<HTMLElement>('[data-autoscroll]');
  const button = doc.querySelector<HTMLButtonElement>('[data-autoscroll-toggle]');
  const label = doc.querySelector<HTMLElement>('[data-autoscroll-label]');
  if (!audio || !box || !button || !label) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const labelAuto = button.dataset.labelAuto ?? 'Auto-scroll';
  const labelStop = button.dataset.labelStop ?? 'Stop scrolling';

  let musicPlaying = false;
  let enabled = !reduceMotion;
  let active = false;
  let rafId = 0;
  let lastFrame = 0;
  let speed = 0;
  let expectedY = 0;
  let posY = 0;
  let idleTimer = 0;

  const maxScroll = (): number =>
    Math.max(0, doc.documentElement.scrollHeight - window.innerHeight);

  /** `html` has `scroll-behavior: smooth`; auto-scroll must bypass that. */
  const jump = (y: number): void => {
    window.scrollTo({ top: y, left: 0, behavior: 'instant' as ScrollBehavior });
  };

  /** The whole CV is paced to the whole track: one playthrough = one full page. */
  const computeSpeed = (): void => {
    const duration = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 290;
    speed = maxScroll() / duration;
  };

  const setUi = (): void => {
    const scrolling = musicPlaying && enabled && active;
    box.classList.toggle('is-scrolling', scrolling);
    button.setAttribute('aria-pressed', scrolling ? 'true' : 'false');
    label.textContent = scrolling ? labelStop : labelAuto;
  };

  const stop = (): void => {
    active = false;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    lastFrame = 0;
    setUi();
  };

  const clearIdle = (): void => {
    window.clearTimeout(idleTimer);
    idleTimer = 0;
  };

  const scheduleIdleResume = (): void => {
    clearIdle();
    if (!musicPlaying || !enabled || active) return;
    idleTimer = window.setTimeout(() => {
      if (!musicPlaying || !enabled || active) return;
      // At the very bottom there is nothing to resume; stay put instead of jumping to the top.
      if (window.scrollY >= maxScroll() - 2) return;
      start();
    }, AUTOSCROLL_IDLE_RESUME_MS);
  };

  const frame = (now: number): void => {
    if (!active) return;
    if (!lastFrame) lastFrame = now;
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    const limit = maxScroll();
    posY = Math.min(limit, posY + speed * dt);
    expectedY = posY;
    jump(posY);
    if (limit > 0 && posY >= limit - 0.5) {
      stop();
      return;
    }
    rafId = requestAnimationFrame(frame);
  };

  const start = (): void => {
    if (!musicPlaying || !enabled || active) return;
    const limit = maxScroll();
    if (limit <= 0) return;
    if (window.scrollY >= limit - 2) jump(0);
    computeSpeed();
    if (speed <= 0) return;
    clearIdle();
    active = true;
    posY = window.scrollY;
    expectedY = posY;
    lastFrame = 0;
    setUi();
    rafId = requestAnimationFrame(frame);
  };

  const pauseForManual = (): void => {
    if (!active) return;
    stop();
    scheduleIdleResume();
  };

  button.addEventListener('click', () => {
    if (!musicPlaying) return;
    if (active) {
      enabled = false;
      clearIdle();
      stop();
    } else {
      enabled = true;
      start();
    }
  });

  // Music on → start scrolling and show the floating control; music off → stop + hide.
  doc.addEventListener('musicstate', (event) => {
    const detail = (event as CustomEvent<{ playing: boolean }>).detail;
    musicPlaying = Boolean(detail?.playing);
    box.hidden = !musicPlaying;
    if (musicPlaying) {
      clearIdle();
      start();
    } else {
      clearIdle();
      stop();
    }
  });

  // Any real input counts as a manual operation: stop and restart the 5 min idle clock.
  const onManualInput = (event: Event): void => {
    const target = event.target as Element | null;
    if (target?.closest?.('[data-autoscroll], [data-music]')) return;
    if (!musicPlaying) return;
    if (active) {
      pauseForManual();
    } else if (enabled) {
      scheduleIdleResume();
    }
  };

  (['wheel', 'touchstart', 'touchmove', 'pointerdown', 'keydown'] as const).forEach((type) => {
    window.addEventListener(type, onManualInput, { capture: true, passive: true });
  });

  // Catch scrolling we did not initiate (scrollbar drag, anchor jumps, find-in-page).
  window.addEventListener(
    'scroll',
    () => {
      if (!active) return;
      if (Math.abs(window.scrollY - expectedY) > 3) pauseForManual();
    },
    { passive: true },
  );

  window.addEventListener('resize', () => {
    if (musicPlaying) computeSpeed();
  });

  label.textContent = labelAuto;
  setUi();
}

function initMusicHint(): void {
  const hint = doc.querySelector<HTMLElement>('[data-music-hint]');
  if (!hint) return;
  const music = doc.querySelector<HTMLButtonElement>('[data-music]');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let leaving = false;

  const leave = (): void => {
    if (leaving) return;
    leaving = true;
    hint.classList.add('is-leaving');
    window.setTimeout(
      () => {
        hint.hidden = true;
      },
      reduceMotion ? 0 : HINT_EXIT_MS + 40,
    );
  };

  // The pointer explains the button; once the music is on, it has done its job.
  music?.addEventListener('click', leave);

  // Let the visitor read it for a beat after scrolling starts, then fade it out.
  const onScroll = (): void => {
    if (window.scrollY <= 8) return;
    window.removeEventListener('scroll', onScroll);
    window.setTimeout(leave, reduceMotion ? 0 : HINT_SCROLL_DELAY_MS);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  if (window.scrollY > 8) leave();
}

/* --- copy e-mail ---------------------------------------------------------- */

function fallbackCopy(value: string): boolean {
  const area = doc.createElement('textarea');
  area.value = value;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '-1000px';
  area.style.opacity = '0';
  doc.body.appendChild(area);
  area.select();
  let ok = false;
  try {
    ok = doc.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  return ok;
}

function initCopy(): void {
  const buttons = Array.from(doc.querySelectorAll<HTMLButtonElement>('[data-copy]'));
  if (buttons.length === 0) return;

  const status = doc.querySelector<HTMLElement>('[data-copy-status]');

  const announce = (text: string): void => {
    if (!status) return;
    window.clearTimeout(Number(status.dataset.timer ?? '0'));
    status.textContent = text;
    status.classList.add('is-visible');
    const timer = window.setTimeout(() => {
      status.textContent = '';
      status.classList.remove('is-visible');
    }, 2800);
    status.dataset.timer = String(timer);
  };

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      const value = button.dataset.copy ?? '';
      const copied = button.dataset.copied ?? 'Copied';
      if (value === '') return;

      const done = (): void => {
        announce(`${copied} · ${value}`);
        button.classList.add('is-copied');
        window.setTimeout(() => button.classList.remove('is-copied'), 1600);
      };

      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(value).then(done, () => {
          if (fallbackCopy(value)) done();
        });
      } else if (fallbackCopy(value)) {
        done();
      }
    });
  });
}

/* --- print ---------------------------------------------------------------- */

function initPrint(): void {
  doc.querySelectorAll<HTMLButtonElement>('[data-print]').forEach((button) => {
    button.addEventListener('click', () => window.print());
  });
}

/* --- language persistence ------------------------------------------------- */

function initLanguage(): void {
  const current = doc.documentElement.dataset.lang;
  if (current === 'en' || current === 'zh') storageSet(LANG_KEY, current);

  doc.querySelectorAll<HTMLAnchorElement>('[data-set-lang]').forEach((link) => {
    link.addEventListener('click', () => {
      const value = link.dataset.setLang;
      if (value === 'en' || value === 'zh') storageSet(LANG_KEY, value);
    });
  });
}

ready(() => {
  initLanguage();
  initReveal();
  initHeaderState();
  initProgress();
  initScrollSpy();
  initNav();
  initMusic();
  initMusicHint();
  initAutoScroll();
  initCopy();
  initPrint();
});
