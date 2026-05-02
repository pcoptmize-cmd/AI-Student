/**
 * useRevealOnScroll
 *
 * Adds an `is-visible` class to elements tagged with `.reveal` when they
 * intersect the viewport. Used to drive the scroll-in animations on the
 * landing page without pulling in a heavyweight animation library.
 */

import { useEffect } from "react";

export function useRevealOnScroll() {
  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>(".reveal");
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);
}