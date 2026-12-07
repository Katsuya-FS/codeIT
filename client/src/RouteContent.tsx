import { useLayoutEffect, useRef, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

const readingPath = /^(?:\/|\/my-learning|\/leaderboard|\/learn\/[^/]+|\/profile|\/profiles\/[^/]+|\/classrooms(?:\/[^/]+(?:\/(?:people|materials|quizzes|challenges|leaderboard))?)?)\/?$/;
const trackPath = /^\/learn\/[^/]+\/?$/;

export function RouteContent({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const content = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const from = previousPath.current;
    previousPath.current = pathname;
    if (from === pathname || !readingPath.test(from) || !readingPath.test(pathname)) return;
    if ((from === "/" && trackPath.test(pathname)) || (pathname === "/" && trackPath.test(from))) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) return;
    const animation = content.current?.animate?.([{ opacity: 0.65 }, { opacity: 1 }], { duration: 160, easing: "ease-out" });
    if (!animation) return;
    const stop = () => animation.cancel();
    motion.addEventListener("change", stop);
    return () => {
      motion.removeEventListener("change", stop);
      stop();
    };
  }, [pathname]);

  return <div ref={content} className="route-content">{children}</div>;
}
