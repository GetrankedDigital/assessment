# Procjena rizika – banke

Web aplikacija za reviziju procjene rizika poslovnica banaka: upitnik v11 (416 pitanja + 8 DORA prijedloga), automatski obračun (poglavlje 12) i zaključak stanja bezbjednosti (poglavlje 11) koji piše AI model (OpenAI / ChatGPT) po kriterijumima K-1 do K-10, izvedenim iz Zaključka V12 – Poslovnica Tivat.

- **Next.js 16** (App Router) na **Vercelu** (besplatni Hobby plan)
- **Supabase** (besplatni plan, EU region): Postgres baza, prijava email + lozinka, pravila pristupa (RLS)
- **OpenAI API** (ChatGPT modeli) za zaključak – ključ postoji samo na serveru. Može se prebaciti na Anthropic (Claude) varijablom `AI_PROVIDER=anthropic`

## Šta radi

| Dio | Opis |
|---|---|
| Procjene | Lista procjena tima, pretraga, nova procjena, uvoz `.json` iz offline forme v11, brisanje (autor ili admin) |
| Upitnik | Svih 10 oblasti kao u v11; svaka izmjena se automatski čuva; zaštita od istovremenog prepisivanja (dva procjenitelja na istoj procjeni) |
| 12. Pregled analize | Indeksi po oblastima, pravila P1–P5, K1–K4, U1–U7, nalazi za mjere |
| 11. Zaključak | AI model piše opis svake od 53 cjeline, korekcije ocjena (K-4, najviše ±1 nivo – provjerava server), ocjenu oblasti, mjere sa prioritetima (K-9) i opšti zaključak 11.5. Ocjene oblasti (K-5), oblast 2 (P1–P5) i ukupnu ocjenu (K-8) računa aplikacija. Procjenitelj uređuje tekst, ocjene i mjere, pa štampa u PDF |
| Verzije | Svako generisanje (i dugme „Sačuvaj verziju“) čuva kopiju zaključka sa ocjenama u `zakljucak_verzije` – osnova za kasnije poređenje sa prethodnim procjenama |
| Korisnici | Admin poziva procjenitelje emailom ili im kreira nalog sa privremenom lozinkom; uloge admin / procjenitelj |

## Postavljanje (oko 20 minuta)

### 1. Supabase

1. Na [supabase.com](https://supabase.com) napravite nalog i **New project**. Region: **Central EU (Frankfurt)**. Zapamtite lozinku baze.
2. **SQL Editor → New query**: zalijepite cijeli sadržaj `supabase/schema.sql` i kliknite **Run**.
3. **Authentication → Sign In / Providers → Email**: ostavite Email uključen, a **isključite „Allow new users to sign up“** (nalozi se otvaraju samo pozivnicom).
4. **Authentication → URL Configuration**: *Site URL* = adresa aplikacije na Vercelu (npr. `https://procjena-rizika.vercel.app`); u *Redirect URLs* dodajte `https://procjena-rizika.vercel.app/**`.
5. **Authentication → Emails → Templates**: u šablonima **Invite user** i **Reset password** zamijenite link sa:
   - Invite user: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite&next=/postavi-lozinku`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/postavi-lozinku`
6. **Authentication → Users → Add user → Create new user**: upišite svoj email i lozinku, uključite *Auto Confirm User*. **Prvi korisnik automatski postaje admin.**
7. **Project Settings → API**: kopirajte *Project URL*, *anon public* ključ i *service_role* ključ (za korak 3).

### 2. OpenAI API ključ

Na [platform.openai.com](https://platform.openai.com) → **API keys → Create new secret key**. Dopunite kredit (**Settings → Billing**) – API se plaća odvojeno od ChatGPT Plus pretplate. Jedan zaključak je 11 poziva modela.

### 3. Vercel

1. Na [vercel.com](https://vercel.com) se prijavite GitHub nalogom → **Add New → Project** → izaberite ovaj repozitorijum.
2. U **Environment Variables** dodajte (vrijednosti iz koraka 1.7 i 2):

   | Ime | Vrijednost |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon public ključ |
   | `SUPABASE_SERVICE_ROLE_KEY` | service_role ključ (tajni!) |
   | `OPENAI_API_KEY` | OpenAI ključ (tajni!) |
   | `OPENAI_MODEL` | `gpt-6.1-terra` (opciono) |
   | `NEXT_PUBLIC_SITE_URL` | adresa aplikacije, npr. `https://procjena-rizika.vercel.app` |

3. **Deploy**. Kad završi, otvorite adresu, prijavite se nalogom iz koraka 1.6 i dodajte tim u **Korisnici**.

> Ako je adresa na Vercelu drugačija od one u koraku 1.4, ispravite *Site URL* i `NEXT_PUBLIC_SITE_URL`, pa uradite **Redeploy**.

## Lokalni rad

```bash
npm install
cp .env.example .env.local   # popuniti vrijednosti
npm run dev                  # http://localhost:3000
npm test                     # testovi obračuna (indeksi, P1–P5, K-4, K-5, K-8)
npm run build
```

## Ograničenja besplatnih planova

- **Vercel Hobby** je po uslovima korišćenja za nekomercijalnu upotrebu; za rad za klijente predviđen je Pro plan. Funkcije traju najviše 300 s – jedna oblast zaključka staje u jedan poziv.
- **Supabase Free** pauzira projekat nakon 7 dana bez aktivnosti (podaci ostaju; pokreće se jednim klikom u dashboardu) i šalje svega nekoliko emailova na sat – za više pozivnica koristite „Kreiraj nalog sa privremenom lozinkom“ ili podesite sopstveni SMTP (Authentication → Emails → SMTP).

## Struktura

```
app/                      stranice i API rute
  api/procjene/[id]/zakljucak   generisanje (korak: pocetak | oblast | opsti)
  api/procjene/[id]/verzija     čuvanje verzije zaključka
  api/admin/pozovi              pozivanje korisnika, promjena uloge
components/               Upitnik, Analiza, Zakljucak (izvještaj A4 + štampa), Lista, Korisnici
lib/
  upitnik.json            pitanja v11 (iz offline forme)
  konstante.ts            cjeline (K-1), kriterijumi, K/U definicije, srodna pitanja (K-10)
  obracun.ts              indeksi, cjeline, P1–P5 – iste funkcije u pregledaču i na serveru
  zakljucak.ts            validacija odgovora modela (K-4), K-5, K-8
  prompt.ts, ai.ts        upiti i poziv OpenAI / Anthropic API-ja (strukturisan izlaz preko alata)
supabase/schema.sql       tabele, RLS, funkcija zak_set
tests/                    testovi obračuna na simulaciji
```
