/**
 * Scrolls a list so that one of its items is visible, moving only the list itself. scrollIntoView would also
 * scroll the page, which on a phone (one long column) jumps away from what the user is looking at.
 */
export function revealInList(list: HTMLElement | undefined | null, item: Element | null | undefined) {
  if (!list || !item) return;
  const box = list.getBoundingClientRect();
  const r = item.getBoundingClientRect();
  if (r.top < box.top) list.scrollTop -= box.top - r.top;
  else if (r.bottom > box.bottom) list.scrollTop += r.bottom - box.bottom;
}
