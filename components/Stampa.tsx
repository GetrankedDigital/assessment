"use client";
import { useEffect, useState } from "react";
import { Izvjestaj } from "./Zakljucak";
import type { Stanje } from "@/lib/obracun";
import type { Zakljucak } from "@/lib/zakljucak";

export default function Stampa({ S, zak }: { S: Stanje; zak: Zakljucak | null }) {
  const [spreman, setSpreman] = useState(false);
  useEffect(() => {
    // znak serveru da su fontovi učitani i da se PDF može napraviti
    document.fonts.ready.then(() => setSpreman(true));
  }, []);
  return (
    <div className="repw stampa" data-spreman={spreman ? "1" : undefined}>
      <Izvjestaj S={S} zak={zak} edit={false} izmijeni={() => {}} regen={() => {}} />
    </div>
  );
}
