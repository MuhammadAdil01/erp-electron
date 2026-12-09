/**
 * Applies the company's "show tooltips" display setting.
 *
 * Every tooltip in the app is a native `title` attribute, and browsers offer no
 * switch for those. While tooltips are off, titles are parked in a data
 * attribute, including ones React adds later, and put back when they are
 * switched on again.
 */
const PARKED = 'data-parked-title';

let observer: MutationObserver | null = null;

function park(el: Element) {
  const title = el.getAttribute('title');
  if (title === null) return;
  el.setAttribute(PARKED, title);
  el.removeAttribute('title');
}

export function setTooltipsEnabled(enabled: boolean): void {
  if (typeof document === 'undefined') return;
  if (enabled) {
    observer?.disconnect();
    observer = null;
    document.querySelectorAll(`[${PARKED}]`).forEach((el) => {
      if (!el.hasAttribute('title')) el.setAttribute('title', el.getAttribute(PARKED) ?? '');
      el.removeAttribute(PARKED);
    });
    return;
  }
  if (observer) return;
  document.querySelectorAll('[title]').forEach(park);
  observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type === 'attributes') park(m.target as Element);
      m.addedNodes.forEach((node) => {
        if (!(node instanceof Element)) return;
        park(node);
        node.querySelectorAll('[title]').forEach(park);
      });
    }
  });
  observer.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['title'],
  });
}
