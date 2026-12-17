// SPDX-License-Identifier: Apache-2.0
// First Crack's menu, its extras. The card slides out, dims the page, turns a bean and answers Escape without this file.

// It adds what a stylesheet cannot: the Tab key stays inside the menu while it is open, the arrows move along the places,
// choosing a place on the same page closes it, and closing gives the keyboard back to the pill. Safari skips links on Tab
// and does not focus a button that is clicked, so both are done here by hand.
for (const menu of document.querySelectorAll(".pod-menu[popover]")) {
  const places = () => [...menu.querySelectorAll(".pod-places a")];
  const stops = () => [...menu.querySelectorAll("button, .pod-places a")];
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
    if (event.target.closest('a[href^="#"]')) menu.hidePopover();
  });
}
