// SPDX-License-Identifier: Apache-2.0
// Hundred Watts's menu, its extras. The page slides down, the faders follow the pointer and Escape closes it without this file.

// It adds what a stylesheet cannot: the Tab key stays inside the menu while it is open, the arrows move along the places,
// choosing a place on the same page closes it, and closing gives the keyboard back to the button. Safari skips links on Tab
// and does not focus a button that is clicked, so both are done here by hand.
for (const menu of document.querySelectorAll(".desk-menu[popover]")) {
  const places = () => [...menu.querySelectorAll(".channel a")];
  const stops = () => [...menu.querySelectorAll("button, .channel a")];
  let opener = null;
  for (const button of document.querySelectorAll(`button[popovertarget="${menu.id}"]`)) {
    if (!menu.contains(button)) button.addEventListener("click", () => { opener = button; });
  }

  menu.addEventListener("toggle", (event) => {
    if (event.newState === "open") places()[0]?.focus({ preventScroll: true });
    else if (document.activeElement === document.body || menu.contains(document.activeElement)) opener?.focus({ preventScroll: true });
  });

  menu.addEventListener("keydown", (event) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key] ?? (event.key === "Tab" ? (event.shiftKey ? -1 : 1) : 0);
    if (!step) return;
    const all = event.key === "Tab" ? stops() : places();
    all[(all.indexOf(document.activeElement) + step + all.length) % all.length]?.focus();
    event.preventDefault();
  });

  menu.addEventListener("click", (event) => {
    if (!event.target.closest('a[href^="#"]')) return;
    // Once the browser is on its way: it works out where to stop while the page is still pushed down, and Firefox does so last
    const shut = () => { removeEventListener("scroll", shut); menu.hidePopover(); };
    addEventListener("scroll", shut);
    setTimeout(shut, 150);
  });
}
