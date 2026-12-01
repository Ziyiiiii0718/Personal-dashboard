"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";

const groups: { label: string; items: { href: string; label: string; icon: IconName }[] }[] = [
  { label: "Plan", items: [
    { href: "/", label: "Dashboard", icon: "home" },
    { href: "/insights", label: "Weekly Insights", icon: "calendar" },
    { href: "/todo", label: "Todo", icon: "todo" },
    { href: "/calendar", label: "Calendar", icon: "calendar" },
    { href: "/goals", label: "Goals", icon: "goals" },
  ] },
  { label: "Wellness", items: [
    { href: "/diet", label: "Diet", icon: "diet" },
    { href: "/fitness", label: "Fitness", icon: "fitness" },
    { href: "/weight", label: "Weight", icon: "weight" },
    { href: "/recipes", label: "Recipes", icon: "recipes" },
  ] },
  { label: "Personal", items: [
    { href: "/diary", label: "Diary", icon: "diary" },
    { href: "/settings", label: "Settings", icon: "settings" },
  ] },
];

function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link className="planner-brand" href="/" onClick={onNavigate}>
      <span className="planner-brand-icon"><Icon name="flower" size={25} /></span>
      <span>Personal Planner</span>
    </Link>
  );
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav aria-label="Planner">
      {groups.map(({ label, items }) => (
        <div key={label} className="planner-nav-group">
          <p>{label}</p>
          {items.map(({ href, label, icon }) => (
            <Link key={href} href={href} onClick={onNavigate} aria-current={pathname === href ? "page" : undefined}>
              <Icon name={icon} size={18} />
              {label}
            </Link>
          ))}
        </div>
      ))}
    </nav>
  );
}

export function Sidebar() {
  const pathname = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const close = () => drawer.current?.close();

  useEffect(() => {
    const dialog = drawer.current;
    dialog?.close();
  }, [pathname]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 48rem)");
    const closeOnDesktop = () => {
      if (desktop.matches) drawer.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <>
      <aside className="planner-sidebar">
        <Brand />
        <NavLinks pathname={pathname} />
      </aside>
      <header className="planner-mobile">
        <Brand />
        <button type="button" aria-label="Open menu" aria-expanded={open} aria-controls="planner-menu"
          className="planner-icon-button"
          onClick={() => {
            drawer.current?.showModal();
            setOpen(true);
          }}>
          <Icon name="menu" />
        </button>
      </header>
      <dialog ref={drawer} id="planner-menu" aria-label="Planner menu" className="planner-drawer"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}>
        <div className="planner-drawer-content">
          <div className="flex items-center justify-between gap-2">
            <Brand onNavigate={close} />
            <button type="button" aria-label="Close menu" className="planner-icon-button" autoFocus onClick={close}>
              <Icon name="close" />
            </button>
          </div>
          <NavLinks pathname={pathname} onNavigate={close} />
        </div>
      </dialog>
    </>
  );
}
