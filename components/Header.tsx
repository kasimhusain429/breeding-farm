"use client";

/* eslint-disable @next/next/no-img-element -- tiny local logo raster, no optimisation needed */
import { forwardRef } from "react";
import { brand, contacts } from "@/lib/content";

type Props = {
  menuOpen: boolean;
  onMenu: () => void;
  onVisit: () => void;
};

const Header = forwardRef<HTMLElement, Props>(function Header({ menuOpen, onMenu, onVisit }, ref) {
  return (
    <header ref={ref} className="header" data-intro>
      <div className="header__left">
        <button
          type="button"
          className="burger"
          aria-expanded={menuOpen}
          aria-controls="site-menu"
          onClick={onMenu}
          data-cursor="link"
        >
          <span className="burger__icon" aria-hidden="true">
            <span />
            <span />
          </span>
          <span className="burger__text label" aria-hidden="true">
            <span>Меню</span>
            <span>Закрыть</span>
          </span>
          <span className="sr-only">{menuOpen ? "Закрыть меню" : "Открыть меню"}</span>
        </button>
        <span className="header__rule" aria-hidden="true" />
        <a className="header__phone label" href={contacts.phoneHref} data-cursor="link">
          {contacts.phoneDisplay}
        </a>
      </div>

      <a className="logo" href="#top" aria-label={`${brand.name} — на главную`} data-cursor="link">
        <img className="logo__mark" src="/media/logo-mark.png" alt="" width={300} height={130} />
        <span className="logo__word" aria-hidden="true">
          {brand.nameUpper}
        </span>
      </a>

      <div className="header__right">
        <button type="button" className="pill header__cta label" onClick={onVisit} data-cursor="link">
          <span className="pill__dot" aria-hidden="true" />
          Запланировать визит
        </button>
        <a className="header__call" href={contacts.phoneHref} aria-label={`Позвонить: ${contacts.phoneDisplay}`}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M5 4h3.2l1.6 4-2 1.3a11 11 0 0 0 6.9 6.9l1.3-2 4 1.6V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </svg>
        </a>
      </div>
    </header>
  );
});

export default Header;
