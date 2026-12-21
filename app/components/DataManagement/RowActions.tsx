"use client";

import { useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  FiClock,
  FiCopy,
  FiEdit2,
  FiEye,
  FiMoreVertical,
  FiTrash2,
} from "react-icons/fi";

const actions = [
  { key: "detail", label: "Lihat Detail", icon: FiEye },
  { key: "edit", label: "Edit", icon: FiEdit2 },
  { key: "duplicate", label: "Duplikat", icon: FiCopy },
  { key: "history", label: "Riwayat data", icon: FiClock },
  { key: "delete", label: "Hapus", icon: FiTrash2 },
] as const;

type Props = {
  label: string;
  canWrite: boolean;
  onAction: (key: (typeof actions)[number]["key"]) => void;
};

export default function RowActions({ label, canWrite, onAction }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    const popup = menu.current;
    const button = trigger.current;
    if (!open || !popup || !button) return;

    // Render outside the scrollable table and flip above the last rows when needed.
    const rect = button.getBoundingClientRect();
    const gap = 6;
    const below = window.innerHeight - rect.bottom - gap;
    const above = rect.top - gap;
    const flip = below < popup.offsetHeight + gap && above > below;
    popup.style.maxHeight = Math.max(0, (flip ? above : below) - gap) + "px";
    popup.style.top =
      (flip ? above - popup.offsetHeight : rect.bottom + gap) + "px";
    popup.style.left =
      Math.max(
        gap,
        Math.min(rect.right, window.innerWidth - gap) - popup.offsetWidth,
      ) + "px";
    popup.querySelector("button")?.focus({ preventScroll: true });

    function dismiss(event: Event) {
      if (
        event.target instanceof Node &&
        (popup?.contains(event.target) || button?.contains(event.target))
      )
        return;
      setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        title="Aksi"
        aria-label={"Aksi " + label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="inline-flex size-10 cursor-pointer items-center justify-center rounded-lg text-sky-900 hover:bg-sky-100 aria-expanded:bg-sky-100"
      >
        <FiMoreVertical aria-hidden size={20} />
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            id={id}
            role="menu"
            aria-label={"Aksi " + label}
            className="fixed z-[1400] w-48 max-w-[calc(100vw-12px)] overflow-y-auto rounded-xl border border-stone-200 bg-white p-1.5 text-left text-sm shadow-lg"
            onKeyDown={(e) => {
              if (e.key === "Tab" || e.key === "Escape") {
                if (e.key === "Escape") e.preventDefault();
                close();
                return;
              }
              const items = Array.from(
                e.currentTarget.querySelectorAll("button"),
              );
              const index = items.findIndex(
                (b) => b === document.activeElement,
              );
              const next = {
                ArrowDown: (index + 1) % items.length,
                ArrowUp: (index + items.length - 1) % items.length,
                Home: 0,
                End: items.length - 1,
              };
              if (Object.hasOwn(next, e.key)) {
                e.preventDefault();
                items[next[e.key as keyof typeof next]].focus();
              }
            }}
          >
            {actions.map(({ key, label: text, icon: Icon }) => {
              if (!canWrite && key !== "detail" && key !== "history")
                return null;
              return (
                <button
                  key={key}
                  role="menuitem"
                  tabIndex={-1}
                  type="button"
                  className={
                    "flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-3 focus-visible:outline-sky-700 " +
                    (key === "delete"
                      ? "text-red-700 hover:bg-red-50"
                      : "text-sky-950 hover:bg-sky-50")
                  }
                  onClick={() => {
                    close();
                    onAction(key);
                  }}
                >
                  <Icon aria-hidden size={16} />
                  {text}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
