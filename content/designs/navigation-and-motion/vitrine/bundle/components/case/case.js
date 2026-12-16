// SPDX-License-Identifier: Apache-2.0
// Vitrine's case, its extra. The loupe glides and goes to the place you point at without this file; with it, it follows the
// pointer or a finger exactly, and stays where you leave it.
for (const object of document.querySelectorAll(".case-object")) {
  const loupe = object.querySelector(".loupe");
  let next = null;

  const go = () => {
    const box = object.getBoundingClientRect();
    // It takes over from the opening glide wherever that has got to, without a jump.
    for (const glide of loupe.getAnimations().filter((a) => a.animationName)) {
      const now = getComputedStyle(loupe);
      const at = [now.getPropertyValue("--loupe-x"), now.getPropertyValue("--loupe-y")];
      loupe.style.animation = "none";
      loupe.style.setProperty("--loupe-x", at[0]);
      loupe.style.setProperty("--loupe-y", at[1]);
      loupe.getBoundingClientRect();
    }
    loupe.style.setProperty("--loupe-x", String((next.clientX - box.left) / box.width));
    loupe.style.setProperty("--loupe-y", String((next.clientY - box.top) / box.height));
    next = null;
  };

  for (const kind of ["pointermove", "pointerdown"]) {
    object.addEventListener(kind, (event) => {
      if (!next) requestAnimationFrame(go);
      next = event;
    }, { passive: true });
  }
}
