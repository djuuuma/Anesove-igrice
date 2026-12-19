# TODO — spisak zadataka

Zadaci za Anesove igrice, podijeljeni na velike i sitne. Kad se zadatak uradi, briše se
odavde; šta je urađeno piše u [CHANGELOG.md](CHANGELOG.md).

## Kako se upisuje

- Jedna stavka = jedan zadatak: `- [ ] **Igra:** kratak opis`. Igra je Šestoboj, Soliter,
  Block Escape, Eksplozija Blokova ili **Zajedničko** (launcher, baza, postavke…).
- Detalji idu u uvučene redove ispod stavke, a duži plan u `docs/plan-<igra>-<zadatak>.md`
  s linkom na njega.
- Kad neko počne raditi na zadatku, iza opisa se dopiše grana:
  `- [ ] **Soliter:** novi zvuk — \`igra/soliter-zvuk\``.
- Kad se zadatak spoji u `development`, stavka se briše u istom commitu (onom s verzijom).
- Commit koji mijenja samo ovaj fajl ne dobija novu verziju i smije ići direktno na
  `development`.

**Veliki zadatak:** nova igra, nova mogućnost ili velika prerada (verzija minor ili major).
**Sitni zadatak:** popravka, tekst, boja ili mala izmjena (verzija patch).

## Veliki zadaci

- [ ] **Zajedničko:** profil igrača i dostignuća (značke) kroz sve igre, npr. „Prvi prasak“,
  „10 pobjeda u Slagalici“, „Talas za talasom“
  - Plan: [`docs/plan-dostignuca.md`](docs/plan-dostignuca.md) (profil, avatar, nivo, 30 emajl
    znački sa stepenima, i Ludi spust). Odobren 2026-12-19 (odluke §1, spisak i pragovi §14).
    Korak 1 iz §12 (migracija 0047 + launcher, prekidač isključen) je spojen u 0.49.0, korak 2
    (značke u svih šest igara) u 0.49.1–0.49.6. Migracija 0047 je na živoj bazi (2026-12-19,
    pokrenuta u SQL editoru, pa je nema u spisku migracija Supabasea). Sljedeće: proba sa
    skrivenim nalogom, pa objava (`…_dostignuca_on.sql` i prekidač).
    Izgled: [`mockups/dostignuca-profil.html`](mockups/dostignuca-profil.html).
  - Poslije zajedničkog dijela svaka igra ima svoju granu (§12); objava je jedna, za sve igre.

- [ ] **Zajedničko:** dnevni izazov — ista podjela za sve u Soliteru (Klasični i Spider) i
  Eksploziji Blokova, s dnevnom rang-listom.
  - Plan je gotov: [`docs/plan-dnevni-izazov.md`](docs/plan-dnevni-izazov.md). Čeka odluke u
    tabeli „Odluke za potvrdu“ (§13), pa izrada.

## Sitni zadaci

Trenutno nema.
