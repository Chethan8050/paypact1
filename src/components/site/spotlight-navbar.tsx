import { useEffect, useRef, useState } from "react";
import { animate } from "framer-motion";
import { cn } from "@/lib/utils";

export interface NavItem {
  label: string;
  href: string;
}

export function SpotlightNavbar({
  items,
  className,
}: {
  items: NavItem[];
  className?: string;
}) {
  const navRef = useRef<HTMLElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovering, setHovering] = useState(false);
  const spotlightX = useRef(0);
  const ambienceX = useRef(0);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;

    const onMove = (event: MouseEvent) => {
      const rect = nav.getBoundingClientRect();
      const x = event.clientX - rect.left;
      spotlightX.current = x;
      nav.style.setProperty("--spotlight-x", `${x}px`);
      setHovering(true);
    };
    const onLeave = () => {
      setHovering(false);
      const active = nav.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
      if (!active) return;
      const navRect = nav.getBoundingClientRect();
      const itemRect = active.getBoundingClientRect();
      const target = itemRect.left - navRect.left + itemRect.width / 2;
      animate(spotlightX.current, target, {
        type: "spring",
        stiffness: 220,
        damping: 24,
        onUpdate: (value) => {
          spotlightX.current = value;
          nav.style.setProperty("--spotlight-x", `${value}px`);
        },
      });
    };

    nav.addEventListener("mousemove", onMove);
    nav.addEventListener("mouseleave", onLeave);
    return () => {
      nav.removeEventListener("mousemove", onMove);
      nav.removeEventListener("mouseleave", onLeave);
    };
  }, [activeIndex]);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const active = nav.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    if (!active) return;
    const navRect = nav.getBoundingClientRect();
    const itemRect = active.getBoundingClientRect();
    const target = itemRect.left - navRect.left + itemRect.width / 2;
    animate(ambienceX.current, target, {
      type: "spring",
      stiffness: 220,
      damping: 24,
      onUpdate: (value) => {
        ambienceX.current = value;
        nav.style.setProperty("--ambience-x", `${value}px`);
      },
    });
  }, [activeIndex]);

  return (
    <nav
      ref={navRef}
      aria-label="Page sections"
      className={cn(
        "spotlight-nav relative hidden h-11 items-center overflow-hidden rounded-full border border-border bg-card md:flex",
        className,
      )}
    >
      {items.map((item, index) => (
        <a
          key={item.href}
          href={item.href}
          data-index={index}
          onClick={() => setActiveIndex(index)}
          className={cn(
            "relative z-10 inline-flex h-11 items-center rounded-full px-4 text-sm",
            activeIndex === index ? "text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {item.label}
        </a>
      ))}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-300"
        style={{ opacity: hovering ? 1 : 0 }}
      />
      <div aria-hidden className="spotlight-ambience pointer-events-none absolute bottom-0 left-0 z-[2] h-0.5 w-full" />
    </nav>
  );
}
