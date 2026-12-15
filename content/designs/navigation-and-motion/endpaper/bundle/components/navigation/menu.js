// SPDX-License-Identifier: Apache-2.0
// Endpaper's contents menu, its extras. The menu opens, closes and answers Escape without this file.

// It adds what a stylesheet cannot: the Tab key stays inside the open leaf, the up and down arrows move along its links,
// choosing a place on the same page closes it, and closing gives the keyboard back to the button. Safari skips links on
// Tab and does not focus a button that is clicked, so both are done here by hand.
for (const menu of document.querySelectorAll(".contents[popover]")) {
  const links = () => [...menu.querySelectorAll(".contents-list a")];
  const stops = () => [...menu.querySelectorAll("a[href], button")];
  const step = (all, by) => all[(all.indexOf(document.activeElement) + by + all.length) % all.length]?.focus();
  let opener = null;

  for (const button of document.querySelectorAll(`button[popovertarget="${menu.id}"]`)) {
    if (!menu.contains(button)) button.addEventListener("click", () => { opener = button; });
  }

  menu.addEventListener("toggle", (event) => {
    if (event.newState === "open") links()[0]?.focus({ preventScroll: true });
    else if (document.activeElement === document.body || menu.contains(document.activeElement)) opener?.focus({ preventScroll: true });
  });

  menu.addEventListener("keydown", (event) => {
    if (event.key === "Tab") step(stops(), event.shiftKey ? -1 : 1);
    else if (event.key === "ArrowDown") step(links(), 1);
    else if (event.key === "ArrowUp") step(links(), -1);
    else return;
    event.preventDefault();
  });

  menu.addEventListener("click", (event) => {
    if (event.target.closest('a[href^="#"]')) menu.hidePopover();
  });
}
