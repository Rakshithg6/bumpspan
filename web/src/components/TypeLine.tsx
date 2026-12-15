"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";

interface TypeLineProps {
  text: string;
  className?: string;
  speed?: number;
}

export function TypeLine({ text, className, speed = 28 }: TypeLineProps) {
  const [typed, setTyped] = useState("");
  const [started, setStarted] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTyped(text);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) return;
        setStarted(true);
        observer.disconnect();
      },
      { threshold: 0.6 },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [text]);

  useEffect(() => {
    if (!started) return;

    let index = 0;
    const interval = window.setInterval(() => {
      index += 1;
      setTyped(text.slice(0, index));
      if (index >= text.length) window.clearInterval(interval);
    }, speed);

    return () => window.clearInterval(interval);
  }, [started, text, speed]);

  return (
    <span ref={ref} className={cn("inline-grid align-middle", className)}>
      <span
        className="invisible col-start-1 row-start-1 whitespace-pre-wrap"
        aria-hidden="true"
      >
        {text}
      </span>
      <span
        className="col-start-1 row-start-1 whitespace-pre-wrap"
        aria-hidden="true"
      >
        {typed}
        <span className="caret ml-0.5" />
      </span>
      <span className="sr-only">{text}</span>
    </span>
  );
}
