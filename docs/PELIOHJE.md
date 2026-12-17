# Peliohje ja yksityiskohdat

Tämä tiedosto on siirretty README:stä, jotta README pysyy tiiviinä. Pelin säännöt englanniksi ja tarkemmin: [GAMEPLAY_SYSTEMS.md](GAMEPLAY_SYSTEMS.md).

Peli alkaa turnausnäkymästä (Costa Lima Open: puolivälierä, välierä ja finaali). Yksi tappio päättää turnauksen. Jokaisen voitetun kierroksen jälkeen (paitsi finaalin) valitset pakkaasi yhden kolmesta kortista tai ohitat valinnan.

Ralli pelataan kentällä vaihe vaiheelta: luenta, jokainen pelattu kortti, vastustajan todellinen vastaus,
ratkaiseva lyönti, pistekortti ja tulos. Kaikki tulee pelimoottorin tuloksesta. Toiston voi ohittaa napauttamalla
kenttää tai painamalla välilyöntiä, Enteriä, E:tä tai Escapea. Asetuksista saa lyhyen toiston (Quick).
Asetukset (äänet, äänenvoimakkuus, rallin toisto, nopea replay ja pikanäppäimet) aukeavat rataskuvakkeesta tai `?`-näppäimellä.

Pelitesti: avaa lukittu ottelu osoitteella `http://localhost:5173/?seed=1002` (parillinen siemen = Tide Breakers, pariton = Stone Wall). Ottelun lopussa näkyvät tilastot ja painike, josta lokin voi ladata. Ohjeet: [PLAYTEST.md](PLAYTEST.md).

Kortit: kirjastossa on 20 korttia. Aloituspakan 14 korttia tulevat kymmenestä peruskortista, ja loput kymmenen saa vain palkintoina kierrosten välissä. Jokaisella kortilla on rooli, joka kertoo, mihin pelisuunnitelmaan se sopii: Net (verkkopeli), Glass (puolustus ja vastaisku), Read (vastustajan lukeminen), Tempo (energia, Focus, väsymys, kortit) tai Power (raaka paine). Turnausnäkymä näyttää, montako korttia pakassa on kustakin roolista.

Turnauskartta: otteluiden välissä kuljetaan kartalla. Siinä on kaksi pysähdystä ja kolme kaistaa, ja kaistalta pääsee vain samalle tai viereiselle kaistalle. Pysähdyksiä on kolmea lajia:
- **Clinic**: lisää pakkaan yksi kolmesta kortista.
- **Coach**: poista pakasta yksi kortti. Pakassa on aina vähintään 8 korttia.
- **Training**: päivitä yksi kortti. Esimerkiksi Bandeja+ antaa +2 painetta, ja päivitetyssä kortissa on keltainen "Trained"-tarra.

Jokaisen pysähdyksen voi ohittaa. Välierässä ja finaalissa vastustajat ovat vireessä: jokaisen lyönnin uhka on +1.

Pelitestiversio: julkisen GitHub Pages -version lisäksi pelistä on pelitestejä varten claude.ai-artifact, joka kokoaa raportin; linkki on tiedostossa [PLAYTEST.md](PLAYTEST.md). Testaaja ei tarvitse asennuksia. Hubin **Playtest report** -osiossa vastataan kahdeksaan kysymykseen ja lähetetään raportti. Omistajan selaimessa raportti tallentuu peliin, muilla se tallentuu tiedostoksi. `npm run build:artifact` tekee julkaistavan sivun.

Opastus: ensimmäisessä pelissä valmentajan muistilaput opettavat pelin vaihe vaiheelta ja osoittavat aina siihen kohtaan ruutua, josta on kyse. Muistilaput käsittelevät rivaalin suunnitelmaa, korttien pelaamista, mittaria, End Rallya, tuloksen syytä, energian säästämistä, isoja pisteitä, karttaa ja pysähdyksiä. Asetuksista muistilaput saa pois päältä tai takaisin alusta. Ensimmäisessä turnauksessa neljännesvälierän vastustaja on aina Tide Breakers.

Neljännesvälierän ja välierän vastustajat arvotaan jokaiseen juoksuun kolmesta joukkueesta: Tide Breakers (hyökkääjä), Stone Wall (puolustaja) ja Brisa Norte (Controller). Finaalissa vastassa on aina Faro Kings. Brisa Norte pelaa tottumuksiasi vastaan: jos tulet usein verkolle heidän syötöllään, hyökkäät kahdella kortilla tai rakennat Guardia, he huomaavat sen. Paneelissa näkyy, mitä he ovat sinusta lukeneet.

Ulkoasu: Editorial-tyyli eli paperi, muste, kenttäsininen ja signaalinpunainen. Kortit ovat painettuja kortteja, joissa on lentoratakaavio. Tärkeät hetket leimataan ruutuun. Taidesuunta ja sen perustelut: [ART_DIRECTION.md](ART_DIRECTION.md).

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
