"use client";
import { useEffect, useRef, useState } from "react";

export default function QuizRunner({ deadline, children }: { deadline: number; children: React.ReactNode }) {
  const [left, setLeft] = useState(() => Math.max(0, deadline - Date.now()));
  const ref = useRef<HTMLFormElement>(null);
  const sent = useRef(false);
  useEffect(() => {
    const t = setInterval(() => {
      const l = Math.max(0, deadline - Date.now());
      setLeft(l);
      if (l === 0 && !sent.current) { sent.current = true; ref.current?.requestSubmit(); }
    }, 1000);
    return () => clearInterval(t);
  }, [deadline]);
  const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
  return (
    <div data-quiz-form="">
      <div className={`sticky top-0 z-10 mb-4 rounded-lg px-4 py-2 text-center font-mono text-lg font-semibold ${left < 60000 ? "bg-red-100 text-red-700" : "bg-brand-50 text-brand-700"}`}>
        Thời gian còn lại: {String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
      </div>
      <div ref={(el) => { ref.current = el?.closest("form") ?? null; }}>{children}</div>
    </div>
  );
}
