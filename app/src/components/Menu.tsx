// SPDX-License-Identifier: Apache-2.0
// A popover menu with keyboard navigation, and one level of submenus it drills into (ADR 0057).

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icon";

/**
 * Anchored to its trigger and positioned at open time rather than tracked, so
 * it cannot drift while the page scrolls underneath it. A menu that follows the
 * page is a menu you can click the wrong item in.
 */
export interface MenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** A reason a disabled item is disabled. Shown as a tooltip. */
  reason?: string;
  /**
   * One of a set only one of which is chosen: a radio item, ticked when it is
   * the one. Absent for an ordinary item.
   */
  checked?: boolean;
  onSelect?: () => void;
  /**
   * A submenu: choosing the row replaces the list with these, under a row that
   * goes back, rather than opening a second panel beside it (ADR 0057). One
   * level deep, which the type holds: an entry in here has no `items` of its own.
   */
  items?: SubEntry[];
}

type Separator = { id: string; separator: true };
type Heading = { id: string; label: string; heading: true };

/** An item inside a submenu: anything an item is, but never a submenu itself. */
export type SubItem = Omit<MenuItem, "items"> & { items?: undefined };
export type SubEntry = SubItem | Separator | Heading;
export type MenuEntry = MenuItem | Separator | Heading;

/**
 * Separators where they separate something: never first, never last, never
 * two together. A group whose every entry is conditional can come out empty,
 * and the line on each side of it would then be drawn twice.
 */
export function tidySeparators<E extends MenuEntry | SubEntry>(entries: readonly E[]): E[] {
  const out: E[] = [];
  for (const entry of entries) {
    if ("separator" in entry && (out.length === 0 || "separator" in out[out.length - 1])) continue;
    out.push(entry);
  }
  while (out.length > 0 && "separator" in out[out.length - 1]) out.pop();
  return out;
}

/**
 * Where the menu opens, in document coordinates, as a pure function.
 *
 * Below its trigger, or above it when there is no room below: the last card of
 * a list scrolled to its end is exactly where somebody opens one, and a menu
 * that runs off the window cannot be scrolled to, because a scroll closes it.
 * With room on neither side it takes the roomier one and stays on screen, over
 * its trigger if it has to. Extracted for the reason fabPosition is: jsdom
 * measures nothing, and the placement is the part with the edge cases.
 */
export function menuPosition(
  trigger: { top: number; bottom: number; left: number },
  view: { width: number; height: number },
  menu: { width: number; height: number },
  scroll: { x: number; y: number },
): { top: number; left: number } {
  const gap = 4;
  const edge = 8;
  const below = trigger.bottom + gap;
  const above = trigger.top - gap - menu.height;
  const preferred =
    below + menu.height <= view.height - edge
      ? below
      : above >= edge
        ? above
        : view.height - trigger.bottom >= trigger.top
          ? below
          : above;
  const top = Math.max(edge, Math.min(preferred, view.height - edge - menu.height));
  // Clamped at the right edge too, which on a narrow viewport is most of the time.
  const left = Math.max(edge, Math.min(trigger.left, view.width - menu.width - edge));
  return { top: top + scroll.y, left: left + scroll.x };
}

/**
 * The window less its scrollbars, and less the strip the stylesheet reserves for the vertical one (`scrollbar-gutter`). Chrome leaves
 * that strip out of the root's `clientWidth` only while the page has a scrollbar in it, and always out of the root's own box. A menu
 * reaching into it made the page wider than its window, so the page slid sideways under the menu, and the slide closed the menu.
 */
function viewSize(): { width: number; height: number } {
  const root = document.documentElement;
  return { width: Math.min(root.clientWidth, root.offsetWidth || root.clientWidth), height: root.clientHeight };
}

/**
 * What to add to a place in the window to get `menu.style.top` and `left`.
 *
 * The document's scroll, unless the menu sits in something positioned, which it
 * is then measured from. Inside the sticky header, a menu placed in document
 * coordinates opened lower by however far the page had scrolled.
 */
function originOf(menu: HTMLElement): { x: number; y: number } {
  const parent = menu.offsetParent;
  if (!(parent instanceof HTMLElement) || parent === document.body || parent === document.documentElement) {
    return { x: window.scrollX, y: window.scrollY };
  }
  const box = parent.getBoundingClientRect();
  return { x: parent.scrollLeft - box.left - parent.clientLeft, y: parent.scrollTop - box.top - parent.clientTop };
}

export function Menu({
  trigger,
  entries,
  label,
  fixed = false,
}: {
  trigger: (props: { onClick: () => void; "aria-expanded": boolean; ref: React.Ref<HTMLButtonElement> }) => ReactNode;
  entries: MenuEntry[];
  label: string;
  /**
   * Placed in the window rather than in the page, for a trigger inside a list
   * that scrolls on its own, which would clip a menu placed inside it. It then
   * closes on a scroll of anything but itself, since any scroll may move its
   * trigger from under it.
   */
  fixed?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // The submenu on show, by its row's id; null for the top of the menu.
  const [sub, setSub] = useState<string | null>(null);
  // The width the top of the menu had, held while a submenu is on show so the
  // panel does not jump narrower under the pointer.
  const [width, setWidth] = useState<number | null>(null);
  // Where focus goes once the list on show has changed: a submenu's first
  // item going in, the row it came from coming back.
  const focusNext = useRef<{ first: true } | { row: string } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const current = sub === null ? undefined : entries.find((e): e is MenuItem => e.id === sub && "items" in e && Boolean(e.items));
  // A submenu whose row is gone, as when the entries change under it, is the top of the menu again.
  const level = current ? sub : null;

  // Placed straight onto the element, before paint and before the effect below
  // focuses its first item. Through state, React would run that effect first,
  // with the menu still where it was drawn, at the top of the document: the
  // focus scrolled a list there, and the scroll closed the menu.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!open || !menu || !rect) return;
    // Measured at the document's corner, where nothing narrows it.
    menu.style.top = "0px";
    menu.style.left = "0px";
    const { top, left } = menuPosition(
      rect,
      viewSize(),
      // jsdom measures nothing; the stylesheet's min-width makes it about 200.
      { width: menu.offsetWidth || 200, height: menu.offsetHeight },
      fixed ? { x: 0, y: 0 } : originOf(menu),
    );
    menu.style.top = `${top}px`;
    menu.style.left = `${left}px`;
    // Placed again on going in or out of a submenu: a menu opened upward, at
    // the bottom of the window, keeps its foot by its trigger as it shortens.
  }, [open, fixed, level]);

  // After the list has changed, and after the layout effect has placed it.
  useEffect(() => {
    const next = focusNext.current;
    const menu = menuRef.current;
    if (!next || !menu) return;
    focusNext.current = null;
    if ("first" in next) {
      menu.querySelector<HTMLElement>(".menu-item:not(.menu-back):not(:disabled)")?.focus();
      return;
    }
    Array.from(menu.querySelectorAll<HTMLElement>("[data-submenu]"))
      .find((row) => row.dataset.submenu === next.row)
      ?.focus();
  }, [level]);

  const enter = (id: string) => {
    setWidth(menuRef.current?.offsetWidth || null);
    focusNext.current = { first: true };
    setSub(id);
  };
  const back = () => {
    if (level === null) return;
    focusNext.current = { row: level };
    setSub(null);
    setWidth(null);
  };

  useEffect(() => {
    if (!open || !fixed) return;
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && menuRef.current?.contains(e.target)) return;
      setOpen(false);
    };
    window.addEventListener("scroll", onScroll, true);
    return () => window.removeEventListener("scroll", onScroll, true);
  }, [open, fixed]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (
        !menuRef.current?.contains(e.target as Node) &&
        !triggerRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // A fixed menu's list may be a drawer that closes on Escape: this
        // one closes the menu alone.
        if (fixed) e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    // Only once the page has moved: going in or out of a submenu can fire a scroll that ends where it began, and closing on that
    // took the submenu away as it opened.
    const from = { x: window.scrollX, y: window.scrollY };
    const onScroll = () => {
      if (window.scrollX !== from.x || window.scrollY !== from.y) setOpen(false);
    };
    window.addEventListener("scroll", onScroll);
    // A press in the document lands in its frame, whose events never reach this page, and in Safari could not be listened for there
    // either. What the page does see is the focus leaving for the frame. Firefox moves it only after the blur, so it is read a moment
    // later; going to another window or tab leaves it where it was, and the menu open.
    let reading: number | undefined;
    const onBlur = () => {
      window.clearTimeout(reading);
      reading = window.setTimeout(() => {
        if (document.activeElement instanceof HTMLIFrameElement) setOpen(false);
      });
    };
    window.addEventListener("blur", onBlur);
    return () => {
      window.clearTimeout(reading);
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("blur", onBlur);
    };
  }, [open, fixed]);

  useEffect(() => {
    if (open) menuRef.current?.querySelector<HTMLElement>(".menu-item")?.focus();
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    // In a submenu, Escape and the left arrow go back to the row it came from;
    // Escape is kept from the document, whose listener would close the menu.
    if (level !== null && (e.key === "Escape" || e.key === "ArrowLeft")) {
      e.preventDefault();
      e.stopPropagation();
      back();
      return;
    }
    if (e.key === "ArrowRight") {
      const from = e.target instanceof HTMLButtonElement ? e.target : null;
      const row = from?.dataset.submenu;
      if (row && !from.disabled) {
        e.preventDefault();
        enter(row);
      }
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>(".menu-item:not(:disabled)") ?? [],
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = e.key === "ArrowDown" ? index + 1 : index - 1;
    items[(next + items.length) % items.length]?.focus();
  };

  return (
    <>
      {trigger({
        ref: triggerRef,
        onClick: () => {
          // Every opening starts at the top of the menu.
          setSub(null);
          setWidth(null);
          setOpen((v) => !v);
        },
        "aria-expanded": open,
      })}
      {open ? <div className="menu-backdrop" aria-hidden="true" onClick={() => setOpen(false)} /> : null}
      {open ? (
        <div
          ref={menuRef}
          className="menu"
          style={{ ...(fixed ? { position: "fixed" as const } : {}), ...(level !== null && width ? { minWidth: width } : {}) }}
          role="menu"
          aria-label={current ? current.label : label}
          onKeyDown={onKeyDown}
        >
          {current ? (
            <>
              <button
                type="button"
                role="menuitem"
                className="menu-item menu-back"
                aria-label={`Back from ${current.label}`}
                onClick={back}
              >
                <Icon name="chevronLeft" size={14} />
                {current.label}
              </button>
              <div className="menu-sep" />
            </>
          ) : null}
          {tidySeparators<MenuEntry | SubEntry>(current ? current.items ?? [] : entries).map((entry) => {
            if ("separator" in entry) return <div key={entry.id} className="menu-sep" />;
            if ("heading" in entry) {
              return (
                <div key={entry.id} className="menu-label">
                  {entry.label}
                </div>
              );
            }
            const opens = !current && Boolean(entry.items);
            return (
              <button
                key={entry.id}
                type="button"
                role={entry.checked === undefined ? "menuitem" : "menuitemradio"}
                aria-checked={entry.checked}
                aria-haspopup={opens ? "menu" : undefined}
                data-submenu={opens ? entry.id : undefined}
                className={entry.danger ? "menu-item menu-item-danger" : "menu-item"}
                disabled={entry.disabled}
                title={entry.disabled ? entry.reason : undefined}
                onClick={() => {
                  if (opens) {
                    enter(entry.id);
                    return;
                  }
                  setOpen(false);
                  entry.onSelect?.();
                }}
              >
                {entry.icon}
                {entry.label}
                {entry.checked ? (
                  <span className="menu-item-check">
                    <Icon name="check" size={14} />
                  </span>
                ) : null}
                {opens ? (
                  <span className="menu-item-more" aria-hidden="true">
                    <Icon name="chevron" size={14} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </>
  );
}
