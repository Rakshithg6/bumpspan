"use client";

import { useEffect, useRef } from "react";

export function TaglineReveal({ text }: { text: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const words = text.split(" ");

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      container.querySelectorAll("[data-word]").forEach((word) => {
        (word as HTMLElement).dataset.active = "true";
      });
      return;
    }

    const nodes = Array.from(container.querySelectorAll<HTMLElement>("[data-word]"));
    let active = 0;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting) return;

        const interval = window.setInterval(() => {
          if (active >= nodes.length) {
            window.clearInterval(interval);
            observer.disconnect();
            return;
          }
          nodes[active].dataset.active = "true";
          active += 1;
        }, 72);

        observer.disconnect();
      },
      { rootMargin: "0px 0px -18% 0px", threshold: 0.25 },
    );

    observer.observe(container);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div ref={containerRef} className="heading-3 sm:heading-2 mx-auto max-w-[680px] text-center text-[#f7f7f5]">
      {words.map((word, index) => (
        <span key={`${word}-${index}`}>
          <span className="tagline-word" data-word="true">{word}</span>
          {index < words.length - 1 ? " " : ""}
        </span>
      ))}
    </div>
  );
}
