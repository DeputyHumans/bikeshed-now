// SPDX-License-Identifier: Apache-2.0
// Vitrine's menu, its extras. The cards grow, bend the light and answer Escape without this file.

// It adds what a stylesheet cannot: Tab stays in the card that is open, the arrows move through it, choosing a place on
// this page closes every card and takes the keyboard there, the page goes dark around the menu every time and not only
// until a place is chosen, and closing gives the keyboard back to whatever opened it. Safari skips links on Tab and does
// not focus a button that is clicked, so both are done here by hand.
for (const card of document.querySelectorAll(".glass-card[popover]")) {
  const mine = (selector) => [...card.querySelectorAll(selector)].filter((el) => el.closest(".glass-card") === card);
  const places = () => mine(".glass-places :is(a, button), .glass-objects a, .glass-more a");
  const stops = () => [...places(), ...mine(".glass-close")];
  let opener = null;
  let place = null;
  for (const button of document.querySelectorAll(`button[popovertarget="${card.id}"]`)) {
    if (!button.matches(".glass-close")) button.addEventListener("click", () => { opener = button; });
  }

  card.addEventListener("toggle", (event) => {
    if (event.target !== card) return;
    if (card.matches(".glass-menu")) document.body.classList.toggle("is-dark", event.newState === "open");
    if (event.newState === "open") places()[0]?.focus({ preventScroll: true });
    else if (place) {
      // So that the next Tab goes on from the place, not from the button at the top of the page
      if (!place.hasAttribute("tabindex")) {
        place.tabIndex = -1;
        place.addEventListener("blur", (left) => left.currentTarget.removeAttribute("tabindex"), { once: true });
      }
      place.focus({ preventScroll: true });
      // Firefox selects the first letter of a place as it arrives there, and the next Tab would go astray
      setTimeout(() => getSelection().removeAllRanges(), 100);
      place = null;
    } else if (document.activeElement === document.body || card.contains(document.activeElement)) opener?.focus({ preventScroll: true });
  });

  card.addEventListener("keydown", (event) => {
    if (event.target.closest(".glass-card") !== card) return;
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key] ?? (event.key === "Tab" ? (event.shiftKey ? -1 : 1) : 0);
    if (!step) return;
    const all = event.key === "Tab" ? stops() : places();
    all[(all.indexOf(document.activeElement) + step + all.length) % all.length]?.focus();
    event.preventDefault();
  });

  if (card.matches(".glass-menu")) {
    card.addEventListener("click", (event) => {
      const link = event.target.closest('a[href^="#"]');
      if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      place = document.getElementById(decodeURIComponent(link.hash.slice(1)));
      card.hidePopover();
    });
  }
}
