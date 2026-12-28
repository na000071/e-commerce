"use client";

import { useRef } from "react";
import type { NavItem } from "@/content/navigation";
import { NavLink } from "./nav-link";

/** Uses the native dialog, which traps focus, closes on Escape and restores focus by itself. */
export function MobileMenu({ items }: { items: NavItem[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="-ml-3 min-h-12 px-3 font-medium"
      >
        Menu
      </button>
      <dialog
        ref={dialog}
        aria-label="Menu"
        // Only the backdrop reports the dialog itself as the click target.
        onClick={(event) => event.target === event.currentTarget && close()}
        className="m-0 h-dvh max-h-none w-[85%] max-w-sm bg-ivory text-brown backdrop:bg-brown/50"
      >
        <div className="h-full overflow-y-auto px-5 py-3">
          <button type="button" onClick={close} className="-ml-3 min-h-12 px-3 font-medium">
            Close
          </button>
          <ul className="mt-6">
            {items.map((item) => (
              <li key={item.href} className="border-b border-line">
                <NavLink href={item.href} onClick={close} className="block py-4 font-serif text-heading">
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}
