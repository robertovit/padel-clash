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

Peli alkaa turnausnäkymästä (Costa Lima Open: puolivälierä, välierä ja finaali). Yksi tappio päättää turnauksen. Jokaisen voitetun kierroksen jälkeen (paitsi finaalin) valitset pakkaasi yhden kolmesta kortista tai ohitat valinnan.

Ralli pelataan kentällä vaihe vaiheelta: luenta, jokainen pelattu kortti, vastustajan todellinen vastaus,
ratkaiseva lyönti, pistekortti ja tulos. Kaikki tulee pelimoottorin tuloksesta. Toiston voi ohittaa napauttamalla
kenttää tai painamalla välilyöntiä, Enteriä, E:tä tai Escapea. Asetuksista saa lyhyen toiston (Quick).
Asetukset (äänet, äänenvoimakkuus, rallin toisto, nopea replay ja pikanäppäimet) aukeavat rataskuvakkeesta tai `?`-näppäimellä.

Pelitesti: avaa lukittu ottelu osoitteella `http://localhost:5173/?seed=1002` (parillinen siemen = Tide Breakers, pariton = Stone Wall). Ottelun lopussa näkyvät tilastot ja painike, josta lokin voi ladata. Ohjeet: [docs/PLAYTEST.md](docs/PLAYTEST.md).

Kortit: kirjastossa on 20 korttia. Aloituspakan 14 korttia tulevat kymmenestä peruskortista, ja loput kymmenen saa vain palkintoina kierrosten välissä. Jokaisella kortilla on rooli, joka kertoo, mihin pelisuunnitelmaan se sopii: Net (verkkopeli), Glass (puolustus ja vastaisku), Read (vastustajan lukeminen), Tempo (energia, Focus, väsymys, kortit) tai Power (raaka paine). Turnausnäkymä näyttää, montako korttia pakassa on kustakin roolista.

Turnauskartta: otteluiden välissä kuljetaan kartalla. Siinä on kaksi pysähdystä ja kolme kaistaa, ja kaistalta pääsee vain samalle tai viereiselle kaistalle. Pysähdyksiä on kolmea lajia:
- **Clinic**: lisää pakkaan yksi kolmesta kortista.
- **Coach**: poista pakasta yksi kortti. Pakassa on aina vähintään 8 korttia.
- **Training**: päivitä yksi kortti. Esimerkiksi Bandeja+ antaa +2 painetta, ja päivitetyssä kortissa on keltainen "Trained"-tarra.

Jokaisen pysähdyksen voi ohittaa. Välierässä ja finaalissa vastustajat ovat vireessä: jokaisen lyönnin uhka on +1.

Pelitesti: peli on julkaistu pelattavana artifactina, ja linkki on tiedostossa `docs/PLAYTEST.md`. Testaaja ei tarvitse asennuksia. Hubin **Playtest report** -osiossa vastataan kahdeksaan kysymykseen ja lähetetään raportti. Omistajan selaimessa raportti tallentuu peliin, muilla se tallentuu tiedostoksi. `npm run build:artifact` tekee julkaistavan sivun.

Opastus: ensimmäisessä pelissä valmentajan muistilaput opettavat pelin vaihe vaiheelta ja osoittavat aina siihen kohtaan ruutua, josta on kyse. Muistilaput käsittelevät rivaalin suunnitelmaa, korttien pelaamista, mittaria, End Rallya, tuloksen syytä, energian säästämistä, isoja pisteitä, karttaa ja pysähdyksiä. Asetuksista muistilaput saa pois päältä tai takaisin alusta. Ensimmäisessä turnauksessa neljännesvälierän vastustaja on aina Tide Breakers.

Neljännesvälierän ja välierän vastustajat arvotaan jokaiseen juoksuun kolmesta joukkueesta: Tide Breakers (hyökkääjä), Stone Wall (puolustaja) ja Brisa Norte (Controller). Finaalissa vastassa on aina Faro Kings. Brisa Norte pelaa tottumuksiasi vastaan: jos tulet usein verkolle heidän syötöllään, hyökkäät kahdella kortilla tai rakennat Guardia, he huomaavat sen. Paneelissa näkyy, mitä he ovat sinusta lukeneet.

Ulkoasu: Editorial-tyyli eli paperi, muste, kenttäsininen ja signaalinpunainen. Kortit ovat painettuja kortteja, joissa on lentoratakaavio. Tärkeät hetket leimataan ruutuun. Taidesuunta ja sen perustelut: [docs/ART_DIRECTION.md](docs/ART_DIRECTION.md).

Kehittäjänäkymä: avaa peli osoitteella `http://localhost:5173/?dev`. Silloin näkyy paneeli, jossa on rallin tila, energia korttien välillä, ennusteet ja ratkaisun tekijät. Paneelin saa piiloon ja esiin `` ` ``-näppäimellä. Tavallinen näkymä ei lataa paneelia lainkaan.

## Näin pelataan

- Joka rallin alussa saat **3 energiaa** ja **5 korttia**. Käyttämätön energia säästyy seuraavaan ralliin (enintään 2). Kentällä näkyy rivaalien **aikomus** (oranssi lentorata), sen uhka ja syy valinnalle.
- **Klikkaa** korttia valitaksesi sen ja **Play** pelataksesi (tai tuplaklikkaa). Kortit tuovat painetta (Pressure), puolustusta (Guard), siirtävät pelaajia verkolle tai takaosaan ja antavat statusefektejä.
- **Lue → Sitoudu → Vastaus.** Rivaali näyttää suunnitelmansa (oranssi lentorata ja paneeli). End Rallyn jälkeen se joko pitää suunnitelmansa tai reagoi siihen, mitä teit näkyvästi: asemaan, hyökkäyskortteihin, puolustukseen, väsymykseen ja tärkeisiin pisteisiin. Jokainen arkkityyppi reagoi omalla tavallaan, ja taipumukset näkyvät scouting-osiossa.
- Yläpalkin **Clash-mittari** näyttää oman paineen, suunnitelman uhkan ja sanallisen arvion (favorable / neutral / unfavorable), ei prosentteja. Paneelin "Their options" -lista kertoo jokaisesta rivaalin vaihtoehdosta, kuinka todennäköinen se on ja kattaako suunnitelmasi sen. Tarkat todennäköisyydet näkyvät vain kehittäjänäkymässä (`?dev`).
- **Vastauskortit** palkitsevat oikean lukemisen: Bandeja loivaa vastaan, Off the Glass smashia ja drivea vastaan, Chiquita volleyta vastaan ja Split Step rivaalin suunnitelman vaihtoa vastaan.
- **Rallin vaiheet:** rallin alussa näkyy rivaalin aikomus. Pelaat kortteja (Play cards), painat **End Rally**, ralli ratkaistaan ja toistetaan kentällä (Resolve), ja tulos selityksineen jää näkyviin (Result). **Next Rally** jakaa seuraavan rallin. Tulosvaiheessa kortteja ei voi pelata.
- **Ratkaisu:** oma paine + bonukset + heitto (0–3) vs. rivaalin uhka + bonukset + heitto. Bonukset tulevat asemista (verkko, matchupit), statuksista (Exposed, Momentum), Guardista, pelaajien ominaisuuksista (lyövän rivaalin taito vs. vastaanottavan kotipelaajan taito) ja väsymyksestä. Suurempi summa voittaa, ja tasapelin ratkaisee siemenellinen kolikonheitto. Paneeli näyttää jokaisen tekijän, ja selitys kootaan niistä tekijöistä, jotka oikeasti auttoivat voittajaa.
- **Väsymys** on joukkueen mittari (0–5). Jokainen piste vie yhden energian seuraavasta rallista, ja sietorajan (1 + kestävyysbonus) ylittävä väsymys vie myös painetta. Väsymys palautuu yhdellä joka rallin alussa. Por Tres ja Second Wind väsyttävät omaa joukkuetta, Globo rivaaleja.
- **Tärkeät pisteet** (game, break, golden, set ja match point): rivaali saa +1 uhkaa ja voittaja +2 Momentumia. Toivottoman tavallisen pisteen voi luovuttaa ja säästää energiaa ratkaisevaan pisteeseen.
- **Pelaajat:** kotijoukkue on Sofia Reyes (puolustus) ja Marco Velez (voima). Jokaisella ominaisuudella (power, control, defense, movement, stamina, mental) on yksi selvä tehtävä. Ominaisuudet näkyvät paneelin Players-osiossa.
- **Vastustajat:** Tide Breakers (Aggressor) ja Stone Wall (Defender) reagoivat tilanteeseen eri tavoin. Uusi ottelu arpoo vastustajan.
- Asemat ratkaisevat: verkolla saat bonuksen, mutta loiva (lob) rankaisee verkkoon jäänyttä. Globo ajaa rivaalit pois verkolta, jolloin heidän smashinsa heikkenee.
- Ottelu: yksi erä neljään peliin, kultainen piste tasatilanteessa ja tiebreak tilanteessa 4–4.
- Näppäimet: `1`–`5` valitsee kortin, `Enter` pelaa, `E` päättää rallin ja tulosvaiheessa aloittaa seuraavan, `Esc` poistaa valinnan.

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
