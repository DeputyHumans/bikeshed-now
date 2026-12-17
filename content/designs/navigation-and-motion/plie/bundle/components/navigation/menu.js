// SPDX-License-Identifier: Apache-2.0
// Plié's menu, its extras. The silk drops, dims the page, follows the pointer and answers Escape without this file.

// It adds what a stylesheet cannot: the Tab key stays inside the menu while it is open, the arrows move along the
// places, choosing a place on the same page closes it and takes the keyboard there, and closing gives it back to the
// bar. Safari skips links on Tab and does not focus a button that is clicked, so both are done here by hand.
for (const menu of document.querySelectorAll(".barre-menu[popover]")) {
  const places = () => [...menu.querySelectorAll(".barre-places a")];
  const stops = () => [...menu.querySelectorAll("button, .barre-places a")];
  let opener = null;
  let place = null;
  for (const button of document.querySelectorAll(`button[popovertarget="${menu.id}"]`)) {
    if (!menu.contains(button)) button.addEventListener("click", () => { opener = button; });
  }

  menu.addEventListener("toggle", (event) => {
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
    } else if (document.activeElement === document.body || menu.contains(document.activeElement)) opener?.focus({ preventScroll: true });
  });

  menu.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key] ?? (event.key === "Tab" ? (event.shiftKey ? -1 : 1) : 0);
    if (!step) return;
    const all = event.key === "Tab" ? stops() : places();
    all[(all.indexOf(document.activeElement) + step + all.length) % all.length]?.focus();
    event.preventDefault();
  });

  menu.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    place = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    menu.hidePopover();
  });
}
