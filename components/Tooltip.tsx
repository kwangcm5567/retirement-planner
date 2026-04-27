"use client";

import { useState } from "react";

interface Props {
  content: string;
  children?: React.ReactNode;
}

export default function Tooltip({ content, children }: Props) {
  const [show, setShow] = useState(false);
  return (
    <span className="relative inline-flex items-center">
      {children}
      <button
        type="button"
        className="ml-1 w-4 h-4 rounded-full bg-slate-700 text-slate-400 text-[10px] leading-none flex items-center justify-center hover:bg-slate-600 flex-shrink-0"
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        onClick={() => setShow((s) => !s)}
        aria-label="说明"
      >
        ?
      </button>
      {show && (
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-64 bg-slate-800 border border-slate-700 text-xs text-slate-300 rounded-xl px-3 py-2 shadow-xl z-50 leading-relaxed pointer-events-none">
          {content}
        </span>
      )}
    </span>
  );
}
