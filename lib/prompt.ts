// Upiti za Claude: jedan po oblasti (11.3, ocjena oblasti, 11.4) i jedan za opšti zaključak (11.5).
import { DATA, KDEF, PAIRS, QIDX, TICKS, UDEF, WORD, cap } from "./konstante";
import { chOf, cjeline, isRev, oblast2, qlist, qnum, type Stanje } from "./obracun";
import { ocjenaOblasti, sveMjere, ukupnaOcjena, type Zakljucak } from "./zakljucak";

const STYLE_EX =
  "Utvrdio sam da objekat ima video-nadzor koji pokriva kritične tačke, protivprovalni sistem i vezu sa monitoring centrom, da se alarmni signali obrađuju 24 časa i da se funkcionalnost sistema testira dva puta godišnje. UPS postoji, autonomija je do 4 sata i prati je IT služba. Ne postoji kontrola pristupa u prostorijama sa ograničenim pristupom, nijesu definisani alternativni načini zaštite pri nestanku struje ili prekidu komunikacije, a kvarovi i intervencije se ne dokumentuju. Dvostruki put alarma i javljanje prekida veze ispunjeni su samo djelimično. Bez rezerve i evidencije kvarova sistem dojave može zakazati kada je najpotrebniji, pa opasnost ocjenjujem kao srednju.";
const STYLE_EX2 =
  "Utvrdio sam da je na svih šest pitanja odgovor „Djelimično“: procedura za zahtjeve lica, određeno lice za prijem zahtjeva, postupanje u zakonskim rokovima uz evidenciju i obavještavanje o povredi postoje, ali nijesu potpuni. Indeks 50% ukazuje na veliku opasnost; ocjenu korigujem na srednju jer nijedan odgovor nije „Ne“ i osnovni elementi postoje.";

export const ansLabel = (a?: string) => (a === "da" ? "Da" : a === "djel" ? "Djelimično" : a === "ne" ? "Ne" : a === "np" ? "N/P" : "BEZ ODGOVORA");

function qLine(S: Stanje, id: string) {
  const q = QIDX[id], c = chOf(id), n = qnum(id);
  let l = id + " ";
  if (!q.k) l += "[" + ansLabel(S.a[id]) + "]" + (isRev(c, n) ? " (obrnuto: „Da“ = događaj je bio, nepovoljno)" : "");
  else if (q.k[0] === "years") l += "[2023: " + (S.s[`q${c}_${n}_2023`] || "–") + ", 2024: " + (S.s[`q${c}_${n}_2024`] || "–") + ", 2025: " + (S.s[`q${c}_${n}_2025`] || "–") + "]";
  else if (q.k[0] === "opt") {
    const v = S.s[`q${c}_${n}`];
    const o = (q.k[1] as [string, string][]).find((x) => x[0] === v);
    l += "[" + (o ? o[1] : "BEZ ODGOVORA") + "]";
  } else l += "[" + (S.s[`q${c}_${n}_odg`] || "BEZ ODGOVORA") + (q.k[1] ? " " + q.k[1] : "") + "]";
  l += " " + q.t;
  const d = (S.d[id] || "").trim();
  if (d) l += " | napomena: " + d;
  return l;
}

export const ALAT_OBLAST = {
  name: "zapisi_oblast",
  description: "Upisuje u zaključak opise cjelina, ocjene, rečenicu ocjene oblasti, mjere i nalaze o dosljednosti za jednu oblast.",
  input_schema: {
    type: "object" as const,
    properties: {
      cjeline: {
        type: "array",
        items: {
          type: "object",
          properties: {
            q: { type: "string", description: "opseg pitanja cjeline tačno kako je dat" },
            ocjena: { type: "integer", minimum: 1, maximum: 5 },
            tekst: { type: "string" },
          },
          required: ["q", "ocjena", "tekst"],
        },
      },
      ocjena_oblasti: { type: "string" },
      mjere: {
        type: "array",
        items: {
          type: "object",
          properties: {
            mjera: { type: "string" },
            opis: { type: "string" },
            prioritet: { type: "string", enum: ["P1", "P2", "P3"] },
            nosilac: { type: "string" },
          },
          required: ["mjera", "opis", "prioritet", "nosilac"],
        },
      },
      dosljednost: { type: "array", items: { type: "string" } },
    },
    required: ["cjeline", "ocjena_oblasti", "mjere", "dosljednost"],
  },
};

export function upitOblast(S: Stanje, n: number): string {
  const ch = DATA[n - 1], o2 = oblast2(S), cjs = cjeline(S, n);
  let p = `Ti si iskusni procjenitelj bezbjednosnih rizika u bankama u Crnoj Gori. Pišeš dio poglavlja 11 „Zaključak stanja bezbjednosti – objedinjena analiza“ za OBLAST ${n}. ${ch.title}, na osnovu popunjene ček liste (upitnik v11). Piši ijekavicom, službenim stilom, u prvom licu jednine („Utvrdio sam…“), kao u primjerima.\n\n`;
  p += "PRAVILA ZAKLJUČIVANJA (kriterijumi K-1 do K-10, izvedeni iz Zaključka V12 – Poslovnica Tivat):\n";
  p += "- Indeks i polazna ocjena svake cjeline već su izračunati (K-2, K-3). Skala opasnosti: 1 minimalna, 2 mala, 3 srednja, 4 velika, 5 ekstremna.\n";
  p += "- K-4 Korekcija: konačna ocjena cjeline smije odstupiti od polazne NAJVIŠE jedan nivo i samo kada: (a) cjelina ima 1–3 ocjenjiva pitanja i krajnji indeks – ka sredini; (b) „Ne“ ili „Djelimično“ na mjerama koje direktno štite zaposlene i gotovinu pri napadu, ili je prisutan isključujući kriterijum K1–K4 – naviše; (c) odgovori opisuju prisustvo rizika ili događaja, a ne zaštitnu mjeru – prema stvarnoj izloženosti; (d) samo „Djelimično“, bez „Ne“, a osnovni elementi postoje – naniže. Inače zadrži polaznu ocjenu. Kada koriguješ, napiši u tekstu: „Indeks X% ukazuje na <polaznu> opasnost; ocjenu korigujem na <novu> jer …“. Ako cjelina nema nijedan ocjenjiv odgovor, odredi ocjenu po stvarnoj izloženosti i obrazloži.\n";
  p += "- Tekst cjeline: 60–140 riječi. Prvo šta postoji („Utvrdio sam da …“), zatim šta je ispunjeno samo djelimično i šta ne postoji. Koristi konkretne činjenice iz napomena (datumi, brojevi, nazivi firmi, rokovi). Broj pitanja i odgovor navedi u zagradi samo kad pomaže, npr. (1.37 „Ne“). Završi sa „…, pa opasnost ocjenjujem kao <minimalnu|malu|srednju|veliku|ekstremnu>.“ ili obrazloženjem korekcije. Ne izmišljaj činjenice koje nisu u odgovorima i napomenama; ako napomena kaže SIMULACIJA ili ILUSTRATIVNO, to jednom navedi. Pitanja bez odgovora navedi kao nedostatak podataka. Ako je „Da“ bez napomene, ne izmišljaj dokaz.\n";
  p += "- Kod obrnutih pitanja „Da“ znači da je događaj bio (nepovoljno), „Ne“ da ga nije bilo.\n";
  p += "- K-10 Dosljednost: ako su srodna pitanja ispod neusklađena, navedi to u tekstu odgovarajuće cjeline (npr. „Odgovor „Da“ na 9.16 nije usklađen sa odgovorom „Djelimično“ na 1.47.“) i u listi dosljednost.\n";
  p += "- Ocjena oblasti: jedna rečenica (20–40 riječi) koja sažima stanje, npr. „Sistem zaštite je formalno i organizaciono dobro uređen, ali ne zatvara krug: …“.\n";
  p += "- K-9 Mjere: za nalaze „Ne“ i „Djelimično“ (i nepovoljne odgovore na obrnutim pitanjima kad traže reakciju) predloži mjere, grupišući srodne nalaze: obično 2–6 mjera po oblasti, 0 ako nema nalaza. Svaka mjera: naziv (2–6 riječi), opis i obrazloženje (1–2 rečenice, brojevi pitanja u zagradi), prioritet, nosilac (npr. Služba bezbjednosti; agencija; IT; Pravna služba; Ljudski resursi; Gotovinsko poslovanje; Stručno lice za BZR; Lice za zaštitu od požara; BCP koordinator; Lice za zaštitu podataka; monitoring centar; serviser). Prioritet: P1 (30 dana) – nalazi u cjelinama ocjene 4–5 koji direktno ugrožavaju život, gotovinu ili zakonitost; P2 (90 dana) – „Ne“ i nalazi u cjelinama ocjene 3, te mjere koje štite život, zdravlje ili gotovinu bez obzira na ocjenu; P3 (12 mjeseci) – „Djelimično“ u cjelinama ocjene 1–2 i formalni nedostaci. Pitanja koja opisuju prisustvo rizika i neobaveznu tehnologiju (2.20 VTM, 2.58 AI) ne stvaraju mjeru.\n\n";
  p += "PRIMJER STILA (cjelina bez korekcije):\n„" + STYLE_EX + "“\nPRIMJER STILA (sa korekcijom):\n„" + STYLE_EX2 + "“\n\n";
  if (n === 2) {
    p += "POSEBNO ZA OBLAST 2: ocjena oblasti određuje se po pravilima P1–P5 i već je izračunata – ne mijenjaj je. Rezultat:\n";
    p += "- P1: " + o2.p1 + "\n";
    p += "- Isključujući kriterijumi: " + KDEF.map((k) => k[0] + " " + (o2.K[k[0]] === null ? "nedostaje odgovor" : o2.K[k[0]] ? "PRISUTAN" : "nije prisutan")).join("; ") + "\n";
    p += "- Uslovi: " + UDEF.map((u) => u[0] + " " + (o2.U[u[0]] === null ? "nedostaje odgovor" : o2.U[u[0]] ? "ispunjen" : "NIJE ISPUNJEN")).join("; ") + "\n";
    p += "- P4: " + o2.p4 + "\n- Prijedlog ocjene oblasti 2: " + (o2.ocj || "ne može se odrediti") + "; obrazloženje: " + o2.obr + "\n";
    p += "- Oznake procjenitelja: " + TICKS.map((t) => t[1].slice(0, 2) + (S.t[t[0]] ? " upisana" : " nije upisana")).join("; ") + "\n";
    p += "Napomene: u cjelinama oblasti 2 odgovori „Da“ na pitanja o lokaciji, okruženju, isplatama i periodima rada (npr. 2.1, 2.10, 2.13, 2.16–2.18, 2.25–2.27) opisuju izloženost, a ne zaštitnu mjeru, pa indeks precjenjuje usklađenost – primijeni K-4 (b)/(c). Upitnik 2.46 i 2.47 „Ne“ računa kao nepovoljno iako „Ne“ znači da napada nije bilo – primijeni K-4 (c) i to navedi. Ako je ocjena oblasti 4 ili 5, obavezna je mjera P1 „Fizičko obezbjeđenje u svim periodima rada“. Za prisutne K-kriterijume predloži mjeru P2.\n\n";
  }
  if (n === 8) {
    const pr: string[] = [];
    for (let i = 25; i <= 32; i++) pr.push(qLine(S, "8." + i));
    p += "DORA PRIJEDLOZI (van indeksa, ne ulaze u cjeline ni ocjenu; za njihove nalaze možeš dodati jednu mjeru P3 sa napomenom „van indeksa“):\n" + pr.join("\n") + "\n\n";
  }
  const pn = PAIRS.filter(([a, b]) => chOf(a) === n || chOf(b) === n).map(([a, b, t]) => `${a} [${ansLabel(S.a[a])}] i ${b} [${ansLabel(S.a[b])}] – ${t}`);
  if (pn.length) p += "SRODNA PITANJA ZA PROVJERU DOSLJEDNOSTI:\n" + pn.join("\n") + "\n\n";
  p += "CJELINE I ODGOVORI:\n";
  cjs.forEach(({ name, q, c }) => {
    p += `\n### CJELINA "${name}" (pitanja ${q}) – povoljno ${c.da} · Djel. ${c.djel} · nepovoljno ${c.ne}${c.np ? " · N/P " + c.np : ""}${c.none ? " · bez odgovora " + c.none : ""} – indeks ${c.idx == null ? "nema (nijedan ocjenjiv odgovor)" : c.idx + "%"} → polazna ocjena ${c.s0 ? c.s0 + " (" + WORD[c.s0] + ")" : "–"}\n`;
    qlist(q).forEach((id) => {
      if (QIDX[id] && !QIDX[id].prop) p += qLine(S, id) + "\n";
    });
  });
  p += `\nRezultat predaj isključivo alatom zapisi_oblast. Niz cjeline mora imati tačno ${cjs.length} elemenata, istim redom kao gore, sa poljem q tačno kao u zaglavlju cjeline (npr. "${cjs[0].q}").`;
  return p;
}

export function upitOpsti(S: Stanje, z: Zakljucak): string {
  const o2 = oblast2(S);
  const og: (number | null)[] = [];
  for (let n = 1; n <= 10; n++) og.push(ocjenaOblasti(S, n, z));
  const tot = ukupnaOcjena(og);
  let p =
    "Ti si iskusni procjenitelj bezbjednosnih rizika u bankama u Crnoj Gori. Napiši tačku 11.5 „Opšti zaključak stanja bezbjednosti“ (170–260 riječi, jedan pasus, ijekavica, prvo lice), u stilu Zaključka V12: počni sa „Na osnovu obilaska poslovnice, uvida u dokumentaciju i razgovora sa odgovornim licima zaključujem da je ukupno stanje bezbjednosti <objekta> na nivou <ukupna ocjena riječima> opasnosti…“. Imenuj oblasti sa ocjenom 4–5 i zašto; za oblast 2 objasni pravilo P1–P5, prisutne K-kriterijume i da li je zaštitar angažovan (2.54); navedi zajednički uzrok nedostataka; ukratko oblasti ocjene 1–2; poređenje sa prethodnom procjenom ako je navedena; završi brojem mjera po prioritetu i prijedlogom kontrolnog obilaska nakon mjera P1 (ako ih ima). Ne izmišljaj činjenice. Vrati samo tekst pasusa, bez naslova.\n\n";
  p += `OBJEKAT: ${S.opsti.o1 || ""} – ${S.opsti.o2 || ""}\nPRETHODNA PROCJENA: ${S.opsti.o9 || "nije navedena"}\n`;
  p += `UKUPNA OCJENA (K-8): ${tot ?? "–"} – ${tot ? WORD[tot] : ""} opasnost\n2.54 (poslovnica zaštićena fizičkom zaštitom): ${ansLabel(S.a["2.54"])}\n`;
  p += `Oblast 2: ${o2.obr} Prisutni K: ${o2.kPr.join(", ") || "nijedan"}. Odziv interventne patrole: ${S.s.q2_63_odg || "–"} min.\n\nOBLASTI:\n`;
  for (let n = 1; n <= 10; n++) {
    const g = og[n - 1];
    p += `${n}. ${cap(DATA[n - 1].title)} – ocjena ${g ?? "–"} (${g ? WORD[g] : "nije ocijenjena"}): ${z.oblasti[n]?.box || ""}\n`;
  }
  const ms = sveMjere(z);
  p += `\nMJERE: P1 ${ms.filter((m) => m.prioritet === "P1").length}, P2 ${ms.filter((m) => m.prioritet === "P2").length}, P3 ${ms.filter((m) => m.prioritet === "P3").length}\n`;
  p += "Mjere P1: " + (ms.filter((m) => m.prioritet === "P1").map((m) => `${m.mjera} (oblast ${m.n})`).join("; ") || "nema") + "\n";
  return p;
}
