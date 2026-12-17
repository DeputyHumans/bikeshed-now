// SPDX-License-Identifier: Apache-2.0
// Lido's menu, its extras. The page slides aside, comes back and answers Escape without this file.

// It adds what a stylesheet cannot: the Tab key stays inside the menu while it is open, choosing a place on the same
// page brings the page back and takes the keyboard there, closing gives it back to the button, and the page can be
// pushed back with a finger. Safari skips links on Tab and does not focus a button that is clicked, so both are done
// here by hand.
for (const menu of document.querySelectorAll(".push-menu[popover]")) {
  const page = document.querySelector(".push-page");
  const stops = () => [...menu.querySelectorAll("a[href], button")];
  const openers = [...document.querySelectorAll(`button[popovertarget="${menu.id}"]`)].filter((button) => !menu.contains(button));
  let opener = null;
  let place = null;
  for (const button of openers) button.addEventListener("click", () => { opener = button; });

  menu.addEventListener("toggle", (event) => {
    if (event.newState === "open") menu.querySelector(".push-menu-links a")?.focus({ preventScroll: true });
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
    if (event.key !== "Tab") return;
    const all = stops();
    const to = all.indexOf(document.activeElement) + (event.shiftKey ? -1 : 1);
    all[(to + all.length) % all.length]?.focus();
    event.preventDefault();
  });

  menu.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    place = document.getElementById(decodeURIComponent(link.hash.slice(1)));
    menu.hidePopover();
  });

  // A finger on the water, moving left, takes the page with it; past a third of the way the page goes home.
  let from = null;
  menu.addEventListener("touchstart", (event) => { from = event.touches[0].clientX; }, { passive: true });
  menu.addEventListener("touchmove", (event) => {
    if (from === null) return;
    const by = Math.min(0, event.touches[0].clientX - from);
    const width = menu.offsetWidth;
    page.style.transition = menu.style.transition = "none";
    page.style.transform = `translateX(${width + by}px)`;
    menu.style.clipPath = `inset(0 ${-by}px 0 0)`;
  }, { passive: true });
  menu.addEventListener("touchend", (event) => {
    if (from === null) return;
    const by = event.changedTouches[0].clientX - from;
    from = null;
    for (const part of [page, menu]) part.style.transition = part.style.transform = part.style.clipPath = "";
    if (by < -menu.offsetWidth / 3) menu.hidePopover();
  });
}
