import upitnik from "./upitnik.json";

export type Napomena = { c: string; t: string };
export type Pitanje = {
  id: string;
  t: string;
  p: string;
  n: Napomena[];
  k?: ["num" | "text", string] | ["opt", [string, string][]] | ["years", string];
  prop?: boolean;
};
export type Grupa = { title: string; smj: string; podrucje: boolean; qs: Pitanje[] };
export type Poglavlje = {
  no: number;
  title: string;
  preth: string;
  crit: { t: string; c: string; i: boolean; li: boolean }[];
  groups: Grupa[];
};

export const DATA = upitnik as unknown as Poglavlje[];
export const QIDX: Record<string, Pitanje> = {};
DATA.forEach((ch) => ch.groups.forEach((g) => g.qs.forEach((q) => (QIDX[q.id] = q))));

export const REV: Record<string, number[]> = { "1": [61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71], "5": [19, 23, 24], "8": [17], "10": [13] };
export const OCJ = ["", "1 minimalna", "2 mala", "3 srednja", "4 velika", "5 ekstremna"];
export const WORD = ["", "minimalna", "mala", "srednja", "velika", "ekstremna"];
export const PRIH = ["", "prihvatljiv", "prihvatljiv", "uslovno prihvatljiv", "neprihvatljiv", "neprihvatljiv"];
export const SCOL = ["", "#2e7d32", "#7cb342", "#f4a900", "#e2600f", "#c62828"];

export const OPSTI = [
  "Organizacija (Banka)",
  "Organizaciona jedinica / objekat",
  "Adresa objekta",
  "Datum obilaska / intervjua",
  "Procjenu sprovodi (ime, funkcija)",
  "Sagovornik 1 (ime, funkcija)",
  "Sagovornik 2 (ime, funkcija)",
  "Sagovornik 3 (ime, funkcija)",
  "Prethodna procjena (broj, datum)",
];
export const ROWLAB = [
  "1. Trenutno stanje bezbjednosti (fizička i tehnička zaštita)",
  "2. Rizik od razbojništva – fizičko obezbjeđenje",
  "3. Zaštita i zdravlje na radu",
  "4. Protivpravno djelovanje",
  "5. Pravni rizici",
  "6. Požar",
  "7. Elementarne nepogode i druge nesreće",
  "8. IKT (8.1–8.24)",
  "9. Kontinuitet poslovanja (BCP)",
  "10. Zaštita podataka o ličnosti",
];
export const TICKS: [string, string][] = [
  ["ulaz", "a) Ulaz u poslovnicu moguć je isključivo iz tržnog centra ili kompleksa (napomena uz 2.8)"],
  ["atm", "b) Prostorija za brojanje i slaganje ATM novca zaštićena je sistemima tehničke zaštite (napomena uz 2.24)"],
  ["granica", "c) Poslovnica je izuzetno blizu granice sa drugom državom (2.9)"],
  ["tajmer", "d) Tajmer sefa podpultnih kasa podešen je na najmanje 10 minuta (napomena uz 2.21)"],
  ["stopa", "e) Stopa razbojništava u opštini je visoka (ocjena procjenitelja na osnovu 2.29–2.30)"],
];
export const KDEF: [string, string, string][] = [
  ["K1", "Veće isplate gotovine koje se najavljuju unaprijed", "2.17, 2.18"],
  ["K2", "ATM zonu pune i prazne zaposleni, bez posebne prostorije zaštićene tehničkom zaštitom", "2.23, 2.24 i oznaka b)"],
  ["K3", "Pristup sa javne površine, a ulaz nije isključivo iz kompleksa", "2.8 i oznaka a)"],
  ["K4", "Druge banke imaju zaštitara, a lako bjekstvo ili izuzetna blizina granice", "2.9, 2.10, 2.13"],
];
export const UDEF: [string, string, string][] = [
  ["U1", "Kompleks sa službom fizičke i tehničke zaštite", "2.2, 2.3"],
  ["U2", "Interventna patrola i redovni obilazak poslovnice", "2.5, 2.6"],
  ["U3", "Alarmni i video-monitoring centar kompleksa", "2.7"],
  ["U4", "VTM ili podpultne kase sa tajmerom od najmanje 10 minuta", "2.20, 2.21 i oznaka d)"],
  ["U5", "Tehnička zaštita poslovnice povezana sa monitoring centrom i provjeravana", "2.55, 2.56, 2.59–2.62"],
  ["U6", "Osiguravač ne traži zaštitara i propisuje minimum koji poslovnica ispunjava", "2.68, 2.69, 2.71, 2.72"],
  ["U7", "Odziv interventne patrole kraći od 1 minute", "2.63"],
];

/** K-1: cjeline sa opsezima pitanja iz Zaključka V12 – Poslovnica Tivat */
export const CJ: Record<number, [string, string][]> = {
  1: [
    ["Postojanje zakonskog osnova, Plana zaštite i organizacije bezbjednosti", "1.1–1.14"],
    ["Procjena rizika i planiranje zaštite", "1.15–1.21"],
    ["Organizacija fizičkog obezbjeđenja i osposobljenost zaštitara", "1.22–1.37"],
    ["Funkcionalnost sistema tehničke zaštite", "1.38–1.48"],
    ["Evidencije i dokumentovanje bezbjednosnih aktivnosti", "1.49–1.55"],
    ["Istorija događaja, analiza i izvještavanje", "1.56–1.82"],
  ],
  2: [
    ["Lokacija poslovnice i karakteristike mikrookruženja", "2.1–2.13"],
    ["Karakteristike poslovnice i organizacija poslovanja", "2.14–2.28"],
    ["Podaci Uprave policije – statistički pokazatelji", "2.29–2.39"],
    ["Istorija bezbjednosnih događaja u mikrookruženju poslovnice", "2.40–2.47"],
    ["Gotovinsko poslovanje i izloženost riziku", "2.48–2.53"],
    ["Postojeće mjere fizičke i tehničke zaštite", "2.54–2.66"],
    ["Osiguranje i uslovi naknade štete u slučaju razbojništva", "2.67–2.73"],
  ],
  3: [
    ["Postojanje pravne, organizacijske i planske regulative iz oblasti zaštite i zdravlja na radu", "3.1–3.18, 3.38–3.55"],
    ["Opremljenost zaštitnom opremom i osposobljenost ljudskih resursa za sprovođenje propisa iz BZR", "3.19–3.37"],
    ["Obavezno socijalno osiguranje zaposlenih od povreda na radu i dodatno osiguranje", "3.56–3.58"],
  ],
  4: [
    ["Imovinski kriminalitet – šalterski prostor, gotovina i procedure", "4.1–4.15"],
    ["Fizička zaštita objekta i osiguranje od posljedica protivpravnog djelovanja", "4.16–4.20"],
    ["Tehnička zaštita kao sredstvo prevencije, otkrivanja i dokazivanja", "4.21–4.33"],
    ["Nasilnički kriminalitet i teži prekršaji protiv javnog reda i mira", "1.63, 1.64, 4.8"],
    ["Politički kriminalitet (terorizam)", "4.34–4.37"],
    ["Drugi oblici kriminaliteta (visokotehnološki, ekološki, intelektualna svojina)", "4.38–4.39"],
  ],
  5: [
    ["Funkcionalnost unutrašnje regulative (tajni podaci, poslovna tajna, podaci o ličnosti)", "5.1–5.8"],
    ["Radnopravna odgovornost za nepoštovanje bezbjednosnih procedura", "5.9–5.10"],
    ["Zakonitost privrednog i finansijskog poslovanja", "5.11–5.14"],
    ["Monitoring realizacije ugovora i prevencija imovinske štete", "5.15–5.19"],
    ["Praćenje sudskih, upravnih i drugih postupaka", "5.20–5.24"],
  ],
  6: [
    ["Normativni akti i plan zaštite od požara i njihova primjena", "6.1–6.2"],
    ["Kategorizacija, organizovanje i kadrovska popunjenost", "6.3–6.5"],
    ["Uređaji, oprema, instalacije i sredstva za zaštitu od požara", "6.6–6.13"],
    ["Saglasnost nadležnog organa i nadzor inspekcije", "6.14–6.15"],
    ["Program obuke i evidencija obuke zaposlenih", "6.16–6.18"],
    ["Organizacija evakuacije, dojava požara i osiguranje imovine", "6.19–6.27"],
  ],
  7: [
    ["Planska dokumenta za vanredne situacije (zemljotres, poplava, nestanak struje) i rezervne lokacije", "7.1–7.7"],
    ["Plan i evidencija osposobljenosti zaposlenih i vježbe", "7.8–7.11"],
  ],
  8: [
    ["Bezbjednosna politika IKT i unutrašnja regulativa pristupa", "8.1–8.5"],
    ["Tehnička, fizička i logička zaštita glavnih komponenti IKT sistema i podataka", "8.6–8.9"],
    ["Kadrovska popunjenost IKT sektora i organizacija poslova", "8.10"],
    ["Osposobljenost IKT sektora za kontinuitet u kriznim situacijama", "8.11–8.14, 8.20–8.24"],
    ["Osposobljenost za reagovanje na sajber napade", "8.15–8.17"],
    ["Zavisnost poslovanja od IKT infrastrukture", "8.18–8.19"],
  ],
  9: [
    ["Usvojen BCP plan, koordinator i krizni tim", "9.1–9.4"],
    ["Kontinuitet pri fizičkim incidentima, saradnja sa policijom i gotovina", "9.5–9.12"],
    ["Sistemi tehničke zaštite kao resursi kontinuiteta", "9.13–9.23"],
    ["Požar kao scenario prekida poslovanja", "9.24–9.32"],
  ],
  10: [
    ["Organizacija i odgovornost za zaštitu podataka o ličnosti", "10.1–10.4"],
    ["Zakonitost uspostavljanja video nadzora", "10.5–10.8"],
    ["Obuhvat video nadzora i lokacije kamera", "10.9–10.15"],
    ["Obavještavanje zaposlenih, klijenata i drugih lica", "10.16–10.19"],
    ["Čuvanje snimaka i rokovi zadržavanja", "10.20–10.23"],
    ["Pristup snimcima i kontrola korišćenja", "10.24–10.34"],
    ["Tehnička zaštita sistema video nadzora", "10.35–10.40"],
    ["Prava lica i postupanje u slučaju povrede podataka", "10.41–10.46"],
  ],
};

/** K-10: srodna pitanja za provjeru dosljednosti */
export const PAIRS: [string, string, string][] = [
  ["1.47", "9.16", "isto pitanje (dvostruki put alarma)"],
  ["1.73", "1.78", "isto pitanje (analiza nakon incidenta)"],
  ["6.13", "9.27", "gašenje u server sali"],
  ["1.44", "10.40", "testiranje sistema/kamera"],
  ["1.45", "9.23", "rad kad sistem ne radi"],
  ["1.46", "9.15", "UPS i baterije"],
  ["3.43", "9.8", "psihološka podrška nakon razbojništva"],
  ["1.50", "1.56", "evidencija incidenata"],
  ["2.68", "2.71", "osiguravač traži zaštitara / umanjenje naknade"],
  ["2.21", "4.13", "tajmer podpultnih kasa"],
  ["4.28", "10.33", "live prikaz u AMC / zabrana pristupa preko interneta"],
  ["1.30", "4.15", "mjerenje vremena dolaska interventne ekipe"],
  ["8.24", "10.38", "ažuriranje uređaja tehničke zaštite"],
  ["8.6", "10.37", "kontrola pristupa / autentifikacija"],
  ["8.15", "10.39", "prijava bezbjednosnih propusta"],
  ["1.39", "10.10", "pokrivenost i šema kamera"],
  ["5.2", "10.1", "akt i sistem zaštite podataka"],
  ["1.11", "1.49", "unutrašnja služba zaštite"],
];

export const CRIT: [string, string][] = [
  ["K-1 Cjeline", "Oblast se dijeli na cjeline sa istim opsezima pitanja kao u V12 (53 cjeline). 1.63, 1.64 i 4.8 čine cjelinu „Nasilnički kriminalitet“ u oblasti 4; 3.38–3.55 pripada prvoj cjelini oblasti 3; 8.20–8.24 pripada cjelini kontinuiteta IKT; 8.25–8.32 su van cjelina i indeksa."],
  ["K-2 Indeks cjeline", "(Da + 0,5 × Djel.) / (Da + Djel. + Ne) × 100; N/P se ne računa. Kod 1.61–1.71, 5.19, 5.23, 5.24, 8.17 i 10.13 povoljan je „Ne“, pa se brojanje okreće; prikazani broj „Da“ znači povoljan odgovor."],
  ["K-3 Polazna ocjena", "90–100% → 1 minimalna; 75–89% → 2 mala; 55–74% → 3 srednja; 35–54% → 4 velika; ispod 35% → 5 ekstremna."],
  ["K-4 Korekcija", "Najviše jedan nivo, uz obrazloženje: (a) cjelina sa 1–3 pitanja i krajnjim indeksom – ka sredini; (b) nedostaci na mjerama koje direktno štite zaposlene i gotovinu pri napadu, ili prisutan K-kriterijum – naviše; (c) odgovori opisuju prisustvo rizika, a ne mjeru – prema stvarnoj izloženosti; (d) samo „Djelimično“, bez „Ne“, osnovni elementi postoje – naniže."],
  ["K-5 Ocjena oblasti", "Prosjek ocjena cjelina, zaokružen (0,5 naviše); ako je bilo koja cjelina 4 ili 5, oblast ne može biti niže od 4."],
  ["K-6 Oblast 2", "Ocjena po pravilima P1–P5 (K1–K4, U1–U7, oznake a–e); indeks se ne daje. Cjeline oblasti 2 ocjenjuju se radi opisa."],
  ["K-7 Prihvatljivost", "1–2 prihvatljiv; 3 uslovno prihvatljiv; 4–5 neprihvatljiv."],
  ["K-8 Ukupna ocjena", "Prosjek ocjena deset oblasti, zaokružen (0,5 naviše); oblasti sa ocjenom 4–5 posebno se ističu."],
  ["K-9 Prioritet mjera", "P1 (30 dana): pravilo P1 oblasti 2 i nalazi u cjelinama ocjene 4–5 koji direktno ugrožavaju život, gotovinu ili zakonitost. P2 (90 dana): „Ne“ i nalazi u cjelinama ocjene 3, te mjere koje štite život, zdravlje ili gotovinu. P3 (12 mjeseci): „Djelimično“ u cjelinama ocjene 1–2 i formalni nedostaci."],
  ["K-10 Dosljednost", "Srodna pitanja (oznake AUDIT) moraju biti usklađena; neusklađenost se navodi u opisu cjeline."],
];

export function cap(t: string) {
  return t.charAt(0) + t.slice(1).toLowerCase().replace(/\(ikt\)/, "(IKT)").replace(/\(bcp\)/, "(BCP)");
}
