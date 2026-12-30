import React, { useEffect, useId, useRef } from "react";

export interface VsNavLink {
  href: string;
  label: string;
  active?: boolean;
}

export function VsNavbar({
  brandName = "Vidya Sarthi",
  brandHref = "/",
  brandLogoSrc,
  links,
  rightAction,
}: {
  brandName?: string;
  brandHref?: string;
  brandLogoSrc?: string;
  links: VsNavLink[];
  rightAction?: React.ReactNode;
}) {
  const headerRef = useRef<HTMLElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const menuId = useId();

  useEffect(() => {
    const header = headerRef.current;
    const inner = innerRef.current;
    const menu = menuRef.current;
    if (!header || !inner || !menu) return;

    let prevWidth = 0;

    const measure = () => {
      const wasOpen = menu.matches(":popover-open");
      header.classList.add("is-measuring");
      header.classList.add("is-wide");
      menu.removeAttribute("popover");

      const fits = inner.scrollWidth <= inner.clientWidth;
      if (!fits) {
        header.classList.remove("is-wide");
        menu.setAttribute("popover", "auto");
        if (wasOpen) {
          try {
            menu.showPopover();
          } catch {
            // ignore if already open
          }
        }
      }
      requestAnimationFrame(() => header.classList.remove("is-measuring"));
    };

    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? inner.clientWidth;
      if (header.classList.contains("is-wide") || width > prevWidth) {
        measure();
      }
      prevWidth = width;
    });

    observer.observe(inner);
    observer.observe(menu);
    measure();

    return () => observer.disconnect();
  }, [links.length]);

  return (
    <header ref={headerRef} className="vs-header">
      <div ref={innerRef} className="vs-header-inner">
        <a className="vs-brand" href={brandHref}>
          <span
            className="vs-brand-mark"
            style={brandLogoSrc ? { background: "#FFFFFF", padding: 2, overflow: "hidden" } : undefined}
            aria-hidden="true"
          >
            {brandLogoSrc ? (
              <img
                src={brandLogoSrc}
                alt=""
                style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }}
              />
            ) : (
              "VS"
            )}
          </span>
          <span>{brandName}</span>
        </a>

        <nav aria-label="Primary">
          <button
            type="button"
            className="vs-menu-button"
            popoverTarget={menuId}
            popoverTargetAction="toggle"
            aria-controls={menuId}
          >
            <span>Menu</span>
          </button>

          <ul ref={menuRef} id={menuId} className="vs-site-menu" popover="auto">
            {links.map((item) => (
              <li key={item.href}>
                <a href={item.href} aria-current={item.active ? "page" : undefined}>
                  {item.label}
                </a>
              </li>
            ))}
            {rightAction ? <li>{rightAction}</li> : null}
          </ul>
        </nav>
      </div>
    </header>
  );
}
