"use client";

import { useRef, useState } from "react";

export default function Gallery({ urls, alt }: { urls: string[]; alt: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [i, setI] = useState(0);
  const touchX = useRef(0);
  const go = (step: number) => setI((n) => (n + step + urls.length) % urls.length);
  const btn = "absolute rounded-full bg-black/60 px-4 py-2 text-2xl text-white";

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {urls.map((url, n) => (
          <button key={url} type="button" onClick={() => { setI(n); ref.current?.showModal(); }} className="cursor-zoom-in">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`${alt} ${n + 1}`} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
          </button>
        ))}
      </div>
      <dialog
        ref={ref}
        onClick={() => ref.current?.close()}
        onKeyDown={(e) => { if (e.key === "ArrowLeft") go(-1); if (e.key === "ArrowRight") go(1); }}
        onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touchX.current;
          if (Math.abs(dx) > 50) go(dx > 0 ? -1 : 1);
        }}
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/95 p-0"
      >
        <div className="flex h-full items-center justify-center p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={urls[i]} alt={`${alt} ${i + 1}`} onClick={(e) => e.stopPropagation()} className="max-h-full max-w-full object-contain" />
          <button type="button" aria-label="Kapat" className={`${btn} right-3 top-3`}>×</button>
          {urls.length > 1 && (
            <>
              <button type="button" aria-label="Önceki" onClick={(e) => { e.stopPropagation(); go(-1); }} className={`${btn} left-3`}>‹</button>
              <button type="button" aria-label="Sonraki" onClick={(e) => { e.stopPropagation(); go(1); }} className={`${btn} right-3`}>›</button>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
