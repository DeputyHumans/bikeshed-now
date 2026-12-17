// SPDX-License-Identifier: Apache-2.0
// Run-Out's menu, its extras. The dividers drop in, the links work and Escape shuts it without this file.

// It adds what a stylesheet cannot. The page shrinks about the foot of the window, and only a script knows where in a
// long page that is. The Tab key stays inside the menu while it is open, the arrows move along the dividers, choosing a
// place on the same page shuts it and takes the keyboard there, and shutting it gives it back to the button. Safari
// skips links on Tab and does not focus a button that is clicked, so both are done here by hand.
for (const menu of document.querySelectorAll(".bin[popover]")) {
  const page = document.querySelector(".bin-page");
  const places = () => [...menu.querySelectorAll(".bin-divider a")];
  const stops = () => [...menu.querySelectorAll("button, .bin-divider a")];
  let opener = null;
  let chosen = null;
  for (const button of document.querySelectorAll(`button[popovertarget="${menu.id}"]`)) {
    if (!menu.contains(button)) button.addEventListener("click", () => { opener = button; });
  }

  // Where the foot of the window is in the page. The small page is scrolled like the large one, so it is followed while open.
  const foot = () => page?.style.setProperty("--bin-foot", `${scrollY + innerHeight - page.offsetTop}px`);
  const follow = () => { if (menu.matches(":popover-open")) foot(); };
  if (page) menu.classList.add("is-live");
  addEventListener("scroll", follow, { passive: true });
  addEventListener("resize", follow);

  menu.addEventListener("beforetoggle", (event) => { if (event.newState === "open") foot(); });
  menu.addEventListener("toggle", (event) => {
    if (event.newState === "open") places()[0]?.focus({ preventScroll: true });
    else if (chosen) {
      // So that the next Tab goes on from the place, not from the button at the top of the page
      if (!chosen.hasAttribute("tabindex")) {
        chosen.tabIndex = -1;
        chosen.addEventListener("blur", (left) => left.currentTarget.removeAttribute("tabindex"), { once: true });
      }
      chosen.focus({ preventScroll: true });
      chosen = null;
    } else if (document.activeElement === document.body || menu.contains(document.activeElement)) opener?.focus({ preventScroll: true });
  });

  menu.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key] ?? (event.key === "Tab" ? (event.shiftKey ? -1 : 1) : 0);
    if (!step) return;
    const all = event.key === "Tab" ? stops() : places();
    all[(all.indexOf(document.activeElement) + step + all.length) % all.length]?.focus();
    event.preventDefault();
  });

  menu.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const place = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    chosen = place;
    if (!place || !page?.contains(place)) return menu.hidePopover();
    // The browser would go to where the place is in the small page. Offsets know nothing of the shrinking, so they say where
    // it will be in the large one; the page goes there behind the dividers, and then comes back up to its size.
    event.preventDefault();
    let top = -(parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
    for (let box = place; box; box = box.offsetParent) top += box.offsetTop;
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    scrollTo({ top, behavior: "instant" });
    foot();
    menu.hidePopover();
  });
}
