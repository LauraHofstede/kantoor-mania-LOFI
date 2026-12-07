# Kantoor Mania

Een 3D isometrisch browserspel, by Laura Hofstede. Loop rond in de hangout, maak je eigen poppetje en speel negen opdrachten: poolen, een Amaretto Sour mixen, skaten, dj'en, dansen, de borrelplank, de thermostaat, darten en karaoke.

## Spelen

Het spel bestaat uit `index.html` en de map `js/`. Er is geen build-stap.

- **Online:** zet GitHub Pages aan voor deze repository (Settings → Pages → Deploy from a branch → `main`, map `/ (root)`). Het spel staat daarna op `https://<gebruikersnaam>.github.io/<repository>/`.
- **Lokaal:** open het niet door op `index.html` te dubbelklikken; de scripts zijn modules en hebben een webserver nodig. Start er een in deze map, bijvoorbeeld met `python -m http.server 8000`, en ga naar `http://localhost:8000`.

Een internetverbinding is nodig: three.js (versie 0.187.0) en de lettertypen worden van een CDN geladen.

## Besturing

Op een computer:

- **W A S D:** lopen (W is vooruit)
- **Slepen met de muis** of **pijltjes links en rechts:** rondkijken; scrollen zoomt
- **E:** actie (praten, oppakken, aaien, gaan zitten)
- **V** of de knop **POV:** wisselen tussen de camera achter je poppetje en het aanzicht van boven

Op een telefoon (op zijn kant):

- **Joystick linksonder:** lopen
- **Vegen over het beeld:** rondkijken
- **Ronde knop Actie:** alles waar je iets mee kunt doen

De knop **Dev** (alleen op een computer) laat je minigames overslaan naar hun eindscène.

## Indeling

| Bestand | Inhoud |
| --- | --- |
| `index.html` | Pagina, opmaak en de schermen van alle minigames |
| `js/main.js` | Het spel zelf: camera, beweging, opdrachten, dag en nacht, eindscène |
| `js/world.js`, `js/walls.js`, `js/config.js` | Het huis, de tuin en de afmetingen |
| `js/scenery.js`, `js/textures.js` | Lucht, wolken, heuvels, gras en de structuur van vloeren en muren |
| `js/people.js`, `js/player.js`, `js/npcs.js` | De poppetjes, de speler en Guus, Menno, Laura en Monique |
| `js/creator.js`, `js/looks.js` | Beginscherm en poppetje maken |
| `js/cat.js`, `js/goats.js`, `js/intruder.js` | Sukkeltje en de geiten |
| `js/quest.js`, `js/poolgame.js`, `js/skatequest.js`, `js/djquest.js`, `js/dancequest.js`, `js/snackquest.js`, `js/heaterquest.js`, `js/dartsgame.js`, `js/karaokequest.js` | De negen opdrachten |
| `js/dialogue.js`, `js/hud.js`, `js/sfx.js`, `js/audio.js`, `js/controls.js`, `js/helpers.js`, `js/pool.js` | Gesprekken, schermteksten, geluid en hulpfuncties |
