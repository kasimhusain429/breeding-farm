"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";
import { contacts, visit } from "@/lib/content";

type Props = {
  open: boolean;
  onClose: () => void;
};

const EASE = [0.76, 0, 0.24, 1] as const;
const EASE_OUT = [0.16, 1, 0.3, 1] as const;

const rows = [
  { label: "Позвонить", value: contacts.phoneDisplay, href: contacts.phoneHref, external: false },
  {
    label: "Написать",
    value: contacts.email,
    href: `mailto:${contacts.email}?subject=${encodeURIComponent("Визит в «Орлиное плато»")}`,
    external: false,
  },
  { label: "Маршрут", value: "Открыть в Яндекс Картах", href: contacts.routeHref, external: true },
];

export default function VisitPanel({ open, onClose }: Props) {
  const closeBtn = useRef<HTMLButtonElement>(null);
  const restore = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restore.current = document.activeElement as HTMLElement | null;
    const t = window.setTimeout(() => closeBtn.current?.focus({ preventScroll: true }), 300);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("keydown", onKey);
      restore.current?.focus?.({ preventScroll: true });
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            key="scrim"
            className="visit-scrim"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.6 } }}
            exit={{ opacity: 0, transition: { duration: 0.5, delay: 0.1 } }}
          />
          <motion.aside
            key="panel"
            className="visit"
            role="dialog"
            aria-modal="true"
            aria-labelledby="visit-title"
            initial={{ x: "100%" }}
            animate={{ x: "0%", transition: { duration: 0.95, ease: EASE } }}
            exit={{ x: "100%", transition: { duration: 0.7, ease: EASE } }}
            data-lenis-prevent
          >
            <div className="visit__media">
              <motion.img
                src="/media/frame-stable.webp"
                alt="Всадница и лошадь в проходе конюшни «Орлиного плато»"
                initial={{ scale: 1.25 }}
                animate={{ scale: 1, transition: { duration: 1.6, ease: EASE_OUT } }}
              />
              <button ref={closeBtn} type="button" className="visit__close" onClick={onClose} aria-label="Закрыть">
                <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M2 2l12 12M14 2L2 14" stroke="currentColor" strokeWidth="1.2" />
                </svg>
              </button>
            </div>

            <motion.div
              className="visit__body"
              initial="hidden"
              animate="show"
              variants={{ show: { transition: { staggerChildren: 0.06, delayChildren: 0.35 } } }}
            >
              {[
                <span key="k" className="visit__kicker label">
                  Визит в хозяйство
                </span>,
                <h2 key="t" id="visit-title" className="visit__title">
                  {visit.title}
                </h2>,
                <p key="p" className="visit__text">
                  {visit.text} {visit.note}
                </p>,
                <ul key="l" className="visit__list">
                  {rows.map((r) => (
                    <li key={r.label}>
                      <a
                        className="visit__row"
                        href={r.href}
                        {...(r.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                        data-cursor="link"
                      >
                        <span className="label">{r.label}</span>
                        <span className="visit__value">{r.value}</span>
                        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                          <path d="M4 14L14 4M6 4h8v8" stroke="currentColor" strokeWidth="1.1" fill="none" />
                        </svg>
                      </a>
                    </li>
                  ))}
                </ul>,
                <p key="a" className="visit__address">
                  {contacts.address}
                </p>,
                <div key="s" className="visit__social label">
                  <a href={contacts.telegram} target="_blank" rel="noopener noreferrer" data-cursor="link">
                    Telegram
                  </a>
                  <a href={contacts.vk} target="_blank" rel="noopener noreferrer" data-cursor="link">
                    ВКонтакте
                  </a>
                </div>,
              ].map((child, i) => (
                <motion.div
                  key={i}
                  variants={{
                    hidden: { opacity: 0, y: 24 },
                    show: { opacity: 1, y: 0, transition: { duration: 0.9, ease: EASE_OUT } },
                  }}
                >
                  {child}
                </motion.div>
              ))}
            </motion.div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
