"use client";
import { useEffect, useRef } from "react";

export type DugmeDijaloga = { t: string; v: number; cls?: string };

export default function Dijalog({ naslov, children, dugmad, onClose }: { naslov: string; children: React.ReactNode; dugmad: DugmeDijaloga[]; onClose: (v: number) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog ref={ref} className="dlg" onCancel={() => onClose(0)}>
      <div className="dh">{naslov}</div>
      <div className="db">{children}</div>
      <div className="df">
        {dugmad.map((b) => (
          <button key={b.t} className={"btn " + (b.cls || "lite")} onClick={() => onClose(b.v)}>
            {b.t}
          </button>
        ))}
      </div>
    </dialog>
  );
}
