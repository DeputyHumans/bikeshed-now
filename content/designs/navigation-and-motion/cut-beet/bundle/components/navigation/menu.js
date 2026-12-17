// SPDX-License-Identifier: Apache-2.0
// Cut Beet's menu, its extras. The card grows, settles, dims the page and answers Escape without this file.

// It adds what a stylesheet cannot: the Tab key stays inside the menu while it is open, the arrows move along the
// places, choosing a place on the same page closes it and takes the keyboard there, closing gives it back to the pill,
// and a finger can pull the card down. Safari skips links on Tab and does not focus a button that is clicked, so both
// are done here by hand.
for (const menu of document.querySelectorAll(".foot-menu[popover]")) {
  const card = menu.querySelector(".foot-card");
  const places = () => [...menu.querySelectorAll(".foot-links a")];
  const stops = () => [...places(), ...menu.querySelectorAll("button")];
  const openers = [...document.querySelectorAll(`button[popovertarget="${menu.id}"]`)].filter((button) => !menu.contains(button));
  let opener = null;
  let place = null;
  for (const button of openers) button.addEventListener("click", () => { opener = button; });

  menu.addEventListener("toggle", (event) => {
    if (event.newState === "open") places()[0]?.focus({ preventScroll: true });
    else if (place) {
      // So that the next Tab goes on from the place, not from the pill
      if (!place.hasAttribute("tabindex")) {
        place.tabIndex = -1;
        place.addEventListener("blur", (left) => left.currentTarget.removeAttribute("tabindex"), { once: true });
      }
      place.focus({ preventScroll: true });
      // Firefox selects the first letter of a place as it arrives there, and the next Tab would go astray
      setTimeout(() => getSelection().removeAllRanges(), 100);
      place = null;
    } else if (document.activeElement === document.body || menu.contains(document.activeElement)) opener?.focus({ preventScroll: true });
  });

  menu.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key] ?? (event.key === "Tab" ? (event.shiftKey ? -1 : 1) : 0);
    if (!step) return;
    const all = event.key === "Tab" ? stops() : places();
    const from = all.indexOf(document.activeElement);
    all[(from + step + all.length) % all.length]?.focus();
    event.preventDefault();
  });

  menu.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    place = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    menu.hidePopover();
  });

  // A finger on the card, moving down, takes it along; past a quarter of its height it goes back into the pill.
  let from = null;
  card.addEventListener("touchstart", (event) => {
    from = menu.querySelector(".foot-links").scrollTop > 0 ? null : event.touches[0].clientY;
  }, { passive: true });
  card.addEventListener("touchmove", (event) => {
    if (from === null) return;
    const by = Math.max(0, event.touches[0].clientY - from);
    card.style.transition = "none";
    card.style.clipPath = `inset(${Math.min(by, card.offsetHeight - 74)}px 0 0 round 32px)`;
  }, { passive: true });
  card.addEventListener("touchend", (event) => {
    if (from === null) return;
    const by = event.changedTouches[0].clientY - from;
    from = null;
    card.style.transition = card.style.clipPath = "";
    if (by > card.offsetHeight / 4) menu.hidePopover();
  });
}
