// SPDX-License-Identifier: Apache-2.0
// Seven Ply's menu, its extras. Without this file it opens, closes on the button and on Escape, and the page leans; a chosen
// place is then waiting behind the sheet until it is closed.

// It adds what a stylesheet cannot: the Tab key stays inside the menu while it is open, the arrows move along the places,
// choosing a place on the same page closes it and takes the keyboard there, and closing gives it back to the button. Safari skips links on Tab
// and does not focus a button that is clicked, so both are done here by hand.
for (const menu of document.querySelectorAll(".ply-menu[popover]")) {
  const places = () => [...menu.querySelectorAll(".ply-places a")];
  const stops = () => [...menu.querySelectorAll("button, a")].filter((stop) => stop.offsetParent !== null);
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
    // Not before the browser has set off: it works out where to stop while the page still leans, and Firefox does so last
    const shut = () => { removeEventListener("scroll", shut); menu.hidePopover(); };
    addEventListener("scroll", shut);
    setTimeout(shut, 150);
  });
}
