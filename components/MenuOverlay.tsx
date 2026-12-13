"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { contacts, nav } from "@/lib/content";

type Props = {
  open: boolean;
  onClose: () => void;
};

const EASE = [0.76, 0, 0.24, 1] as const;
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export default function MenuOverlay({ open, onClose }: Props) {
  const [active, setActive] = useState(0);
  const firstLink = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const t = window.setTimeout(() => firstLink.current?.focus({ preventScroll: true }), 450);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.nav
          id="site-menu"
          className="menu"
          aria-label="Основное меню"
          initial={{ clipPath: "inset(0% 0% 100% 0%)" }}
          animate={{ clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 0.9, ease: EASE } }}
          exit={{ clipPath: "inset(0% 0% 100% 0%)", transition: { duration: 0.7, ease: EASE, delay: 0.15 } }}
        >
          <div className="menu__body">
            <ul className="menu__list">
              {nav.map((item, i) => (
                <li key={item.label} className="menu__item">
                  <motion.div
                    initial={{ y: "105%" }}
                    animate={{ y: "0%", transition: { duration: 1, ease: EASE_OUT, delay: 0.32 + i * 0.055 } }}
                    exit={{ y: "-105%", transition: { duration: 0.45, ease: EASE, delay: i * 0.02 } }}
                  >
                    <button
                      ref={i === 0 ? firstLink : undefined}
                      type="button"
                      className="menu__link"
                      onMouseEnter={() => setActive(i)}
                      onFocus={() => setActive(i)}
                      onClick={onClose}
                      data-cursor="link"
                    >
                      <span className="menu__index" aria-hidden="true">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      {item.label}
                    </button>
                  </motion.div>
                </li>
              ))}
            </ul>

            <motion.div
              className="menu__preview"
              aria-hidden="true"
              initial={{ clipPath: "inset(100% 0% 0% 0%)" }}
              animate={{ clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 1.1, ease: EASE, delay: 0.35 } }}
              exit={{ opacity: 0, transition: { duration: 0.3 } }}
            >
              <AnimatePresence initial={false}>
                <motion.img
                  key={nav[active].image}
                  src={nav[active].image}
                  alt=""
                  initial={{ clipPath: "inset(0% 0% 100% 0%)", scale: 1.12 }}
                  animate={{ clipPath: "inset(0% 0% 0% 0%)", scale: 1, transition: { duration: 0.9, ease: EASE_OUT } }}
                  exit={{ opacity: 1, transition: { duration: 0.9 } }}
                />
              </AnimatePresence>
              <div className="menu__caption label">
                <span>{nav[active].caption}</span>
                <span>{String(active + 1).padStart(2, "0")}</span>
              </div>
            </motion.div>
          </div>

          <motion.div
            className="menu__foot label"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.8, ease: EASE_OUT, delay: 0.7 } }}
            exit={{ opacity: 0, transition: { duration: 0.2 } }}
          >
            <a href={contacts.phoneHref} data-cursor="link">
              {contacts.phoneDisplay}
            </a>
            <a href={`mailto:${contacts.email}`} data-cursor="link">
              {contacts.email}
            </a>
            <span>
              <a href={contacts.telegram} target="_blank" rel="noopener noreferrer" data-cursor="link">
                Telegram
              </a>
              {"  ·  "}
              <a href={contacts.vk} target="_blank" rel="noopener noreferrer" data-cursor="link">
                ВКонтакте
              </a>
            </span>
            <span className="menu__note">Разделы откроются на следующем этапе</span>
          </motion.div>
        </motion.nav>
      )}
    </AnimatePresence>
  );
}
