# PADEL CLASH

Padel-aiheinen taktinen deckbuilding-roguelite. Vuoropohjaista korttipeliä, jossa jokainen kortti on lyönti, liike tai taktinen ratkaisu padelrallissa. Tavoitteena on uramoodi turnauksineen, harjoitteluineen ja rivaaleineen.

**▶ [Pelaa selaimessa](https://robertovit.github.io/padel-clash/)** – ei asennuksia. Peli on tehty tietokoneen selaimelle; puhelimella se toimii, mutta ei ole hiottu.

> **Tila: kesken jätetty projekti.** Padel Clash oli ensimmäinen game design -harjoitukseni. Jätin projektin kesken, koska en omasta mielestäni saanut pelin ydinsilmukkaa (core loop) enkä tuntumaa (juice) tarpeeksi mielenkiintoisiksi. Repo on jätetty näkyville sellaisenaan: peli on pelattava, ja suunnittelupäätökset, tasapainomittaukset ja pelitestien havainnot on kirjattu `docs/`-kansioon.

Pelattavissa on lyhyt turnaus (kolme ottelua: kaksi vastustajaa arvotaan kolmesta arkkityypistä, finaalissa odottaa pomo), turnauskartta korttipalkintoineen, poistoineen ja päivityksineen, 20 korttia, kuusi pelaajaominaisuutta, energian säästäminen, tärkeät pisteet ja valmentajan muistilaput ensimmäiseen peliin.

**Mitä opin:**
- **Tekoälyavusteista ohjelmistokehitystä.** Ohjasin tekoälyagenttia (Claude Code) koko projektin ajan: annoin tavoitteet ja säännöt, tein suunnittelupäätökset ja tarkistin tulokset mittaamalla ja testaamalla.
- **Pelitestien järjestämistä.** Järjestin pelitestejä puolisolleni ja korjasin peliä havaintojen perusteella. Esimerkiksi ensimmäisen testin jälkeen peliin tuli aloitusruutu ja selkeämpi uhkamittari.
- **Suunnitteluun kannattaa käyttää reilusti aikaa** ennen toteutusta.
- **Pelinkehitys Clauden kanssa on hauskaa.**

## Tekoälyavusteinen kehitys

Projekti on tehty kokonaan Claude Coden kanssa. Minä toimin luovana johtajana ja tein suunnittelupäätökset, ja tekoäly toteutti koodin. Isossa projektissa (React + TypeScript, testit, simulaattori) tekoälyn työ pysyy hallittavana vain, jos sen ympärille rakennetaan oikeat käytännöt:

- **Pysyvä muisti.** [`CLAUDE.md`](CLAUDE.md) kertoo agentille arkkitehtuurisäännöt ja komennot, ja `docs/`-kansio toimii projektin muistina istunnosta toiseen: pelisuunnitelma, säännöt, roadmap ja muutosloki.
- **Päätösloki.** Jokainen pelisuunnittelun valinta on kirjattu perusteluineen ([docs/DECISIONS.md](docs/DECISIONS.md), 66 päätöstä). Agentin tehtävä oli myös kyseenalaistaa heikot ideat ja kertoa vaihtoehtojen hinta.
- **Mitataan, ei arvata.** Ennen ja jälkeen jokaisen tasapainomuutoksen agentti ajoi simulaation, jossa eri pelaajaprofiilit pelaavat oikealla pelimoottorilla ([docs/BALANCING.md](docs/BALANCING.md)). Päätökset tehtiin lukujen perusteella.
- **Säännöt, jotka pitävät koodin kunnossa.** Pelilogiikka on erillään käyttöliittymästä, satunnaisuus on siemenellistä ja jokaisella kortilla on oma testinsä. Tyyppitarkistus ja testit ajetaan ennen jokaista committia, ja selaintestit tarkistavat koko pelin kulun.
- **Pelitestit suoraan tekoälylle.** Peli julkaistiin selaimessa pelattavaksi sivuksi, joka kokoaa pelitestistä raportin (ottelulokit, valinnat ja testaajan vastaukset). Agentti luki raportit ja ehdotti korjaukset niiden perusteella ([docs/PLAYTEST.md](docs/PLAYTEST.md)).

![Padel Clash, turnausnäkymä](docs/img/tournament.png)

## Pähkinänkuoressa

- **Pelilogiikka on erillään käyttöliittymästä.** Moottori on puhdasta TypeScriptiä (tila sisään, uusi tila ulos), ja React vain näyttää tilan.
- **Toistettava satunnaisuus.** Siemenellinen satunnaislukugeneraattori mahdollistaa lukitut pelitestit ja deterministiset simulaatiot.
- **Tasapainoa mitataan, ei arvata.** Simulaatiotyökalu pelaa pelejä oikealla moottorilla eri pelaajaprofiileilla ([docs/BALANCING.md](docs/BALANCING.md)).
- **Päätökset on kirjattu.** Pelisuunnittelun valinnat perusteluineen ovat tiedostossa [docs/DECISIONS.md](docs/DECISIONS.md).
- **Testit:** Vitest (säännöt, moottori, tasapaino) ja Playwright-savutestit selaimessa.
- **Tehty Claude Coden kanssa.** Suunnittelu ja päätökset ovat minun, toteutus syntyi tekoälyavusteisesti.

**Dokumentaatio** (englanniksi, projektin pysyvä muisti):
[pelisuunnitelma](docs/GAME_DESIGN_DOCUMENT.md) ·
[pelisäännöt ja järjestelmät](docs/GAMEPLAY_SYSTEMS.md) ·
[roadmap](docs/ROADMAP.md) ·
[päätökset](docs/DECISIONS.md) ·
[tasapaino](docs/BALANCING.md) ·
[muutosloki](docs/CHANGELOG.md)

## Käynnistys

```bash
npm install
npm run dev        # http://localhost:5173
```

| Komento | Mitä tekee |
| --- | --- |
| `npm run dev` | Kehityspalvelin |
| `npm run build` | Tyyppitarkistus + tuotantobuild `dist/`-kansioon |
| `npm run preview` | Buildatun version esikatselu |
| `npm test` | Vitest-testit (pelisäännöt, moottori, store, tasapaino) |
| `npm run check` | Tyyppitarkistus + testit |
| `npx vitest run src/data/cards` | Vain korttiefektien testit (sama toimii muillekin kansioille) |
| `npm run e2e` | Selaimen savutestit (Playwright): ralli, koko ottelu lopputilastoineen ja lokin latauksineen, mobiiliasettelu. Ensimmäisellä kerralla `npx playwright install chromium` |
| `npm run sim:audit` | Auditointikokeet (oppimiskäyrä, Momentum, formaatti, kortit, palaute), ks. [docs/BALANCING.md](docs/BALANCING.md) |
| `npm run sim` | Toistettava pelisimulaatio oikealla pelimoottorilla: pelaajaprofiilit kumpaakin vastustajaa vastaan. Valinnat: `--matches`, `--seed`, `--opponents`, `--strategies`, `--model` (kokeilumallit), `--details`, `--json` (menetelmä ja tulokset: [docs/BALANCING.md](docs/BALANCING.md)) |

**Peliohje:** pelin kulku, kortit, turnauskartta, vastustajat ja säännöt ovat tiedostossa [docs/PELIOHJE.md](docs/PELIOHJE.md).

## Tekniikka

React 19 + TypeScript + Vite, Tailwind CSS v4, Zustand, Framer Motion ja Vitest. Kenttä on puhdasta SVG:tä. Sen 2.5D-vaikutelma syntyy pienestä perspektiiviprojektiosta (`features/court/projection.ts`), joten pelimoottoria ei tarvita. Fontit (Unbounded, Barlow, Barlow Condensed) ovat npm-paketteina, joten ulkoisia palveluita ei käytetä. Kaikki grafiikka on itse piirrettyä SVG:tä.

## Rakenne

```
src/
  app/            sovelluksen käynnistys ja kuori
  types/          kaikki pelin tyypit (game.ts)
  game/           pelilogiikka – puhdasta TypeScriptiä, ei Reactia
    engine/         createMatch, playCard, endRally, nextRally (tila → uusi tila)
    rules/          pisteenlasku, energia, statukset, ratkaisukaavan konfiguraatio (rallyConfig)
    systems/        pakka, rivaalin tekoäly, rallin ratkaisu, tilannekuvaus, palaute
    testing/        testien apufunktiot
  data/           sisältö: kortit, aloituspakka, pelaajat, vastustajat, turnaukset, statukset
  store/          Zustand-store: moottorin tila + UI-tila (valinta, ilmoitukset)
  features/
    match/          otteluruutu: HUD, taktinen paneeli, toiminnot, lopetusruutu
    court/          SVG-kenttä, projektio, pelaajien sijoittelu
    cards/          kortit ja käsi
    players/        pelaajahahmot kentällä
  components/     yleiset UI-palat (Meter, EnergyPips, StatusChip, ShotIcon)
  animation/      yhteiset Framer Motion -esiasetukset
  hooks/          näppäinoikotiet
  styles/         Tailwind-teema (väripaletti tokeneina) ja asettelu
  utils/          siemenellinen satunnaislukugeneraattori
```

Pelitilaa muutetaan aina moottorin kautta, ja React-komponentit vain näyttävät tilan ja välittävät toiminnot storelle. Keskeneräiset vaiheet ja ideat ovat tiedostossa [docs/ROADMAP.md](docs/ROADMAP.md).
