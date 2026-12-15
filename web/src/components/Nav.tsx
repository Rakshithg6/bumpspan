"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRightIcon, ListIcon, XIcon } from "@phosphor-icons/react";
import { navItems } from "@/lib/site";
import { cn } from "@/lib/cn";

export function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <>
      <nav
        aria-label="Primary navigation"
        className="fixed left-1/2 top-4 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full border border-[#313131] bg-[#181818]/90 px-2 py-2 backdrop-blur-xl"
      >
        <Link
          href="/"
          aria-label="UpgradeRadar home"
          className="flex h-8 shrink-0 items-center gap-2 rounded-full px-2 text-[#f7f7f5] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98]"
        >
          <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[#a8c4b8]" aria-hidden="true" />
          <span className="body-4 whitespace-nowrap">UpgradeRadar</span>
        </Link>
        <div className="hidden shrink-0 items-center md:flex">
          {navItems.slice(0, 3).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={cn(
                "whitespace-nowrap rounded-full px-3 py-2 caption-4 transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                pathname === item.href
                  ? "bg-[#272727] text-[#f7f7f5]"
                  : "text-[#9b9b9b] hover:bg-[#272727] hover:text-[#f7f7f5]",
              )}
            >
              {item.label}
            </Link>
          ))}
        </div>
        <Link
          href="/dashboard"
          className="group hidden h-8 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-[#f7f7f5] px-3 text-[#000000] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.98] md:flex"
        >
          <span className="button-sm">Open dashboard</span>
          <ArrowRightIcon
            size={16}
            weight="regular"
            aria-hidden="true"
            className="transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5"
          />
        </Link>
        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
          className="flex h-8 w-8 items-center justify-center rounded-full text-[#f7f7f5] transition-colors duration-300 hover:bg-[#272727] md:hidden"
        >
          <span className="relative h-5 w-5">
            <ListIcon
              size={20}
              aria-hidden="true"
              className={cn(
                "absolute inset-0 transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                open ? "rotate-90 scale-75 opacity-0" : "rotate-0 scale-100 opacity-100",
              )}
            />
            <XIcon
              size={20}
              aria-hidden="true"
              className={cn(
                "absolute inset-0 transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
                open ? "rotate-0 scale-100 opacity-100" : "-rotate-90 scale-75 opacity-0",
              )}
            />
          </span>
        </button>
      </nav>

      {open ? (
        <div className="menu-panel fixed inset-0 z-40 flex flex-col bg-[#000000]/95 px-6 pb-8 pt-24 backdrop-blur-xl md:hidden">
          <div className="mt-8 flex flex-col">
            {navItems.map((item, index) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                className="heading-4 border-t border-[#313131] py-6 text-[#f7f7f5] first:border-t-0"
                style={{
                  opacity: 0,
                  animation: `hero-rise 500ms cubic-bezier(0.22,1,0.36,1) ${index * 60}ms both`,
                }}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <Link
            href="/dashboard"
            className="button-md mt-auto flex h-12 items-center justify-center gap-2 rounded-lg bg-[#f7f7f5] text-[#000000]"
          >
            Open dashboard
            <ArrowRightIcon size={18} aria-hidden="true" />
          </Link>
        </div>
      ) : null}
    </>
  );
}
