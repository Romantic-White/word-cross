const HOVER_DELAY_MS = 160;
const VIEWPORT_MARGIN = 10;
const TRIGGER_GAP = 9;
const TOUCH_SUPPRESS_MS = 700;

let initialized = false;

function liftNativeTitles(node: Element | null): void {
  let cur: Element | null = node;
  while (cur) {
    if (cur.hasAttribute('title') && cur.tagName !== 'TITLE') {
      const nativeTitle = cur.getAttribute('title')?.trim() ?? '';
      cur.removeAttribute('title');
      if (nativeTitle && !cur.hasAttribute('data-tip')) {
        cur.setAttribute('data-tip', nativeTitle);
      }
    }
    cur = cur.parentElement;
  }
}

function liftExistingNativeTitles(): void {
  if (!document.body) return;
  document.body.querySelectorAll('[title]').forEach((el) => {
    const nativeTitle = el.getAttribute('title')?.trim() ?? '';
    el.removeAttribute('title');
    if (nativeTitle && !el.hasAttribute('data-tip')) {
      el.setAttribute('data-tip', nativeTitle);
    }
  });
}

function findTipTarget(node: EventTarget | null): HTMLElement | null {
  if (!(node instanceof Element)) return null;
  liftNativeTitles(node);
  const el = node.closest<HTMLElement>('[data-tip]');
  if (!el) return null;
  if (el instanceof HTMLButtonElement && el.disabled) return null;
  const text = el.dataset.tip?.trim();
  return text ? el : null;
}

export function initGameTooltips(): void {
  if (initialized || typeof document === 'undefined') return;
  initialized = true;

  liftExistingNativeTitles();

  const tipEl = document.createElement('div');
  tipEl.className = 'game-tooltip';
  tipEl.setAttribute('role', 'tooltip');
  tipEl.setAttribute('aria-hidden', 'true');
  document.body.appendChild(tipEl);

  let activeTarget: HTMLElement | null = null;
  let showTimer: number | null = null;
  let lastTouchAt = 0;

  const isTouchSuppressed = (): boolean => {
    if (performance.now() - lastTouchAt < TOUCH_SUPPRESS_MS) return true;
    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(hover: none) and (pointer: coarse)').matches
    );
  };

  const clearShowTimer = (): void => {
    if (showTimer !== null) {
      window.clearTimeout(showTimer);
      showTimer = null;
    }
  };

  const hide = (): void => {
    clearShowTimer();
    activeTarget = null;
    tipEl.classList.remove('is-visible');
    tipEl.setAttribute('aria-hidden', 'true');
  };

  const positionTooltip = (target: HTMLElement): void => {
    const rect = target.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hide();
      return;
    }

    const tipW = tipEl.offsetWidth;
    const tipH = tipEl.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    const spaceAbove = rect.top - VIEWPORT_MARGIN;
    const spaceBelow = vh - rect.bottom - VIEWPORT_MARGIN;

    let placement: 'top' | 'bottom';
    let top: number;

    if (spaceAbove >= tipH + TRIGGER_GAP) {
      placement = 'top';
      top = rect.top - tipH - TRIGGER_GAP;
    } else if (spaceBelow >= tipH + TRIGGER_GAP) {
      placement = 'bottom';
      top = rect.bottom + TRIGGER_GAP;
    } else if (spaceBelow >= spaceAbove) {
      placement = 'bottom';
      top = Math.min(vh - tipH - VIEWPORT_MARGIN, rect.bottom + TRIGGER_GAP);
    } else {
      placement = 'top';
      top = Math.max(VIEWPORT_MARGIN, rect.top - tipH - TRIGGER_GAP);
    }

    const triggerCenterX = rect.left + rect.width * 0.5;
    let left = triggerCenterX - tipW * 0.5;
    left = Math.max(VIEWPORT_MARGIN, Math.min(vw - tipW - VIEWPORT_MARGIN, left));

    const arrowX = Math.max(12, Math.min(tipW - 12, triggerCenterX - left));

    tipEl.dataset.placement = placement;
    tipEl.style.left = `${Math.round(left)}px`;
    tipEl.style.top = `${Math.round(top)}px`;
    tipEl.style.setProperty('--tip-arrow-x', `${Math.round(arrowX)}px`);
  };

  const showNow = (target: HTMLElement): void => {
    if (!target.isConnected) {
      hide();
      return;
    }
    if (target instanceof HTMLButtonElement && target.disabled) {
      hide();
      return;
    }
    const text = target.dataset.tip?.trim();
    if (!text) {
      hide();
      return;
    }

    const lines = text
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    if (lines.length <= 1) {
      tipEl.textContent = text;
    } else {
      tipEl.innerHTML = lines
        .map((line, idx) => {
          const safe = line
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
          return idx === 0
            ? `<div class="tip-title">${safe}</div>`
            : `<div class="tip-line">${safe}</div>`;
        })
        .join('');
    }
    tipEl.style.left = '0px';
    tipEl.style.top = '0px';
    positionTooltip(target);
    tipEl.setAttribute('aria-hidden', 'false');
    tipEl.classList.add('is-visible');
  };

  const scheduleShow = (target: HTMLElement, delayMs: number): void => {
    clearShowTimer();
    activeTarget = target;
    if (delayMs <= 0) {
      showNow(target);
      return;
    }
    showTimer = window.setTimeout(() => {
      showTimer = null;
      if (activeTarget === target) {
        showNow(target);
      }
    }, delayMs);
  };

  document.addEventListener(
    'touchstart',
    () => {
      lastTouchAt = performance.now();
      hide();
    },
    { passive: true, capture: true }
  );

  document.addEventListener(
    'pointerover',
    (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        lastTouchAt = performance.now();
        hide();
        return;
      }
      const target = findTipTarget(e.target);
      if (!target || isTouchSuppressed()) {
        if (activeTarget) hide();
        return;
      }
      if (target === activeTarget) return;
      scheduleShow(target, HOVER_DELAY_MS);
    },
    true
  );

  document.addEventListener(
    'pointerout',
    (e: PointerEvent) => {
      if (!activeTarget) return;
      const related = e.relatedTarget;
      if (related instanceof Node && activeTarget.contains(related)) return;
      hide();
    },
    true
  );

  document.addEventListener(
    'focusin',
    (e: FocusEvent) => {
      const target = findTipTarget(e.target);
      if (!target || isTouchSuppressed()) return;
      if (typeof target.matches === 'function' && !target.matches(':focus-visible')) {
        return;
      }
      scheduleShow(target, HOVER_DELAY_MS);
    },
    true
  );

  document.addEventListener(
    'focusout',
    () => {
      if (activeTarget) hide();
    },
    true
  );

  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('click', hide, true);
  document.addEventListener('keydown', hide, true);
  window.addEventListener('scroll', hide, true);
  window.addEventListener('resize', hide);
  window.addEventListener('blur', hide);
}
