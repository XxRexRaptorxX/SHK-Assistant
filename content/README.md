# Inhalte

Alle Fachinhalte liegen hier, ein Eintrag pro JSON-Datei, in einem Unterordner je Modul.
Jeder Unterordner muss in `src/content/collections.ts` registriert sein.

Pflichtfelder jedes Eintrags:

| Feld         | Werte                                   | Hinweis                                   |
|--------------|-----------------------------------------|-------------------------------------------|
| `id`         | z. B. `lexicon.ausdehnungsgefaess`      | stabil, eindeutig, beginnt mit Modul-Präfix |
| `visibility` | `internal` \| `public`                  | `internal` fehlt im public-Build komplett |
| `status`     | `draft` \| `verified`                   | `draft` wird in der App als ungeprüft markiert |
| `source`     | Dokument, Seite, Link                   | bei `verified` Pflicht                    |
| `verifiedBy` | Kürzel                                  | bei `verified` Pflicht                    |
| `verifiedAt` | `YYYY-MM-DD`                            | bei `verified` Pflicht                    |

Der Build bricht ab bei fehlenden oder unbekannten Feldern, doppelten IDs,
falschem Präfix, Verweisen auf nicht vorhandene IDs und unregistrierten Ordnern.

**Brüche:** Die App zeigt Brüche je nach Einstellung als Bruchzeichen („½″“, Standard) oder mit
Schrägstrich („1/2″“). Mit Schrägstrich werden nur Zollmaße (Zoll-Zeichen `″`, `"` oder „Zoll“
dahinter) und Gewinde (`R`, `Rp`, `Rc`, `G` davor) erkannt, damit „75/65/20 °C“ oder „Kontakt 3/14“
unverändert bleiben. Anteile ohne Zoll-Zeichen deshalb mit Bruchzeichen schreiben, z. B. „¼ Jahr“.
Gemischte Zahlen mit Leerzeichen: „1 ¼“ bzw. „1 1/4″“.

## Formeln (`formulas/`, Präfix `formula.`)

| Feld          | Inhalt                                                                 |
|---------------|------------------------------------------------------------------------|
| `title`       | Name der Formel                                                        |
| `description` | Eigene Erklärung nach dem Schema unten (Pflicht, ein Test prüft den Aufbau) |
| `explanation` | Ausführliche Erklärung im eingeklappten Block „So funktioniert die Formel“ unter dem Ergebnis: `working` und `meaning`, Aufbau siehe unten (Pflicht für jede Formel, ein Test prüft das) |
| `category`    | Gruppe in der Liste, z. B. „Hydraulik“ (leer = „Allgemein“)            |
| `subcategory` | Optional: Unterkategorie in der Liste, z. B. „Pumpen“. Hat eine Formel der Kategorie eine, brauchen alle eine (ein Test prüft das). Kleine Kategorien bleiben ungeteilt |
| `shape`       | Optional, nur Geometrie: Form, z. B. „Kreis“. Alle Formeln derselben Form stehen zuerst unter „Verwandte Formeln“. Körper tragen die Form, zu der sie gehören: Kugel und Kegel → „Kreis“, Quader → „Rechteck“, Pyramiden → „Dreieck“, n-Eck-Prisma → „Vieleck“ |
| `tags`        | Themen-Tags wie bei den Tools (siehe dort), mindestens einer. Bestimmen, in welchen Modi die Formel erscheint, und filtern die Suche |
| `variables`   | Eingaben: `symbol`, `name`, `unit`, optional `label` (Anzeige, z. B. „ΔT“, Indizes mit Unterstrich, z. B. `p_amb` oder `ΔT_1`, keine Unicode-Indizes wie ₁), `units` (weitere wählbare Einheiten), `description`, `term` (siehe unten), `min`/`max`, `default` (Vorbelegung im Rechner, z. B. ein Faustwert), `locate` (`"altitude"`: Knopf „GPS“ neben dem Feld trägt die vom Gerät gemeldete Höhe ein, auf ganze Meter gerundet, nur bei Längeneinheiten, ohne Internet) |
| `constants`   | Feste Werte: `symbol`, `name`, `value` mit Einheit, z. B. `"1.163 Wh/(kg*K)"` |
| `result`      | Ergebnis: `symbol`, `name`, `unit`, optional `label`, `units`, `decimals` (Nachkommastellen, Standard 2, blieben damit weniger als zwei gültige Stellen, zeigt die App drei gültige Stellen), `min` (kleinstes sinnvolles Ergebnis) und `minMessage` (Hinweis, wenn es darunter liegt oder kein reelles Ergebnis entsteht) |
| `expression`  | Formel als mathjs-Ausdruck mit den Symbolen, z. B. `Q / (c * dT)`      |
| `examples`    | Testbeispiele: `inputs` je Symbol (Zahl in der Haupteinheit oder Text mit Einheit, z. B. `"10 kW"`), `expected` (Referenzwert), optional `tolerance` (relativ, Standard 0.001 = 0,1 %) |
| `figure`      | Optional: Skizze aus `figures/`, z. B. `"figure.kreis"`. Erscheint auf der Formelseite unter den Formelzeichen |
| `hideFormula` | Optional: `true` lässt Formelzeile, Legende und die Überschrift „Rechner“ weg, z. B. bei einfachen Tools. Skizze, Eingaben und Ergebnis bleiben, der Löschen-Knopf steht dann im Ergebnisfeld |
| `formulaBelow` | Optional: `true` setzt Formelzeile und Legende unter das Ergebnis statt über den Rechner, z. B. bei Tools, die man meist nur ausrechnet |

**Aufbau der Beschreibung (`description`, Vorlage für jede Formel):** Absätze, getrennt durch eine Leerzeile (`\n\n`):

1. **Was und womit:** was berechnet wird und aus welchen Größen, z. B. „Berechnet den nötigen Volumenstrom eines
   Heizkreises aus Wärmeleistung, Dichte, spezifischer Wärmekapazität und Spreizung.“
2. **Funktionsweise (nur wenn relevant):** ein kurzer Hinweis, wie sich die Größen verhalten, keine
   ausgeschriebene Formel, z. B. „Affinitätsgesetz: Die Förderhöhe ändert sich mit dem Quadrat des
   Drehzahlverhältnisses.“ Ohne Kennzeichnung (kein vorgegebenes „Stichwort:“). Fehlt, wenn es nichts zu sagen gibt.
3. **Wichtig (nur wenn nötig):** beginnt mit `**Wichtig:** `, z. B. Gültigkeitsgrenzen, woher ein Eingabewert kommt,
   welches Regelwerk maßgeblich ist. Fehlt der Absatz, wenn es nichts Wichtiges gibt.
4. **Praxis:** beginnt mit `**Praxis:** `: wo die Formel in Heizung, Sanitär, Lüftung, Klima oder Kundendienst
   angewendet wird, z. B. „Pumpenauslegung, Rohrdimensionierung und hydraulischer Abgleich …“.

Dasselbe gilt für `description` einer Umstellung (`rearrangements`). Hat eine Umstellung keine eigene Beschreibung,
erzeugt die App „Umgestellte Form von …“ und übernimmt die Absätze „Wichtig“ und „Praxis“ der Ausgangsformel.
Keine Grenzwerte oder Normverweise ohne Quelle (siehe CLAUDE.md).

**Aufbau der Erklärung (`explanation`):** Der Block unter dem Ergebnis ist standardmäßig eingeklappt und hat drei Teile:

1. **Rechenweg (`working`):** warum die Formel so aussieht (Herleitung bzw. physikalischer Hintergrund in Worten)
   und die Rechenschritte als nummerierte Liste („1. …\n2. …“, einfache Zeilenumbrüche bleiben erhalten),
   mit Einheitenrechnung, wo die App Einheiten umrechnet (z. B. bar → Pa, m³/h → m³/s).
2. **Rechenbeispiel:** erzeugt die App aus dem ersten Testbeispiel (Formel mit eingesetzten Werten und Ergebnis),
   damit die Zahlen immer zum geprüften Beispiel passen. Deshalb im Text keine Zahlen aus dem Testbeispiel wiederholen.
3. **Was das Ergebnis aussagt (`meaning`):** was die berechnete Größe bedeutet und wie man sie liest.

Formatierung wie bei `description` (Absätze und `**fett**`). Formelzeichen mit Index wie in `label` schreiben
(z. B. `ΔT_1`, `p_dy`, keine Unicode-Indizes wie ₁), die App stellt den Index tief. Auch hier keine Grenzwerte, Normverweise oder
Stoffwerte ohne Quelle. Jede Umstellung mit eigenem `expression` braucht eine eigene `explanation`
(Umstellungsschritte und Bedeutung der neuen Ergebnisgröße). Die der Ausgangsformel wird nicht übernommen.

In der Legende einer Formel sind Name und Einheit mit dem Lexikon verlinkt, wenn es dort einen
Eintrag mit genau diesem Begriff oder Synonym gibt. Ist der Name genauer als der Lexikon-Begriff
(z. B. „Masse des kalten Stoffes“), verweist das optionale Feld `term` auf den Begriff (`"term": "Masse"`).
Das geht bei Variablen, Konstanten und beim Ergebnis.

Einheiten in mathjs-Schreibweise, z. B. `kW`, `m^3/h`, `kg/h`, `K`, `bar`. Für Temperatur­differenzen
`K` verwenden, nicht `degC` (°C ist eine Skala mit Nullpunkt-Verschiebung). Die spezifische
Wärmekapazität hat immer die Haupteinheit `Wh/(kg*K)`, `kJ/(kg*K)` steht als Alternative in `units`.

Im Rechner lassen sich Einheiten antippen und umstellen. Angeboten werden automatisch alle
gleichartigen Einheiten aus dem Umrechner (z. B. für `m^2` auch `cm^2`, `ha`) plus die in `units`
genannten. **Ausnahme Temperatur:** Hier gibt es keine automatischen Alternativen, weil bei einer
Differenz 10 K nicht 10 °C sind. Ist eine Variable eine absolute Temperatur, kann `units: ["degC"]`
gesetzt werden. Ein Test prüft, dass jede angebotene Einheit dasselbe Ergebnis liefert.

Beim Build wird jede Formel geprüft: bekannte Einheiten, passende Alternativeinheiten, nur definierte
Symbole, jede Variable wird verwendet, und **jedes Testbeispiel muss den Referenzwert ergeben**.
Bei `verified` sind `expression`, `result` und mindestens ein Testbeispiel Pflicht.

## Tools (`tools/`, Präfix `tool.`)

**Fassung bei wählbaren Regelwerken und Normen (Pflicht):** Wo man ein Regelwerk oder eine Norm auswählt (z. B. MFeuV /
Bayern, VDI 6000 / DIN 18040-2), steht klein unter der Beschriftung die Fassung, nach der das Tool gebaut wurde, damit
Nutzer prüfen können, ob sie noch aktuell ist: "Stand TT.MM.JJJJ" bei Verordnungen, "Ausgabe JJJJ-MM" bei Normen und
Richtlinien. In Tool-Arten mit eigener Regelwerk-Auswahl ist das das Pflichtfeld `edition` (Schema `editionSchema` in
`src/modules/tools/edition.ts`, beginnt mit "Stand", "Ausgabe" oder "Fassung"). In Auswahlleisten von Auswahl-Tools
(`bars`) gehört die Fassung in `note`, z. B. "VDI 6000 Blatt 1, Ausgabe 2024-07".

Praktische Rechenhelfer für die Baustelle, z. B. die Länge auf einer Rohrrolle. Aufbau und Prüfung
wie bei den Formeln (gleiche Felder, Testbeispiel Pflicht bei `verified`). Sie erscheinen aber unter
„Tools“ statt in der Formelsammlung. `category` gliedert die Tool-Liste, in dieser Reihenfolge: „Montage“ (Vorgaben für
den Einbau, z. B. Rohrschellenabstände), „Wartung“ (Richtwerte für Messungen, z. B. Abgaswerte),
„Demonstration“ (Faustwerte zum Zeigen beim Kunden), „Aufmaß“ (Mengen auf der Baustelle ermitteln),
„Auslegung“ (Bedarf vorab abschätzen), „Planung“ (Nachschlagen beim Planen, z. B. Sinnbilder in Schemata
oder zuständige Normen) und „Organisation“ (Büroarbeit rund um die Baustelle, z. B. Stundenzettel). Die Reihenfolge steht in `TOOL_CATEGORY_ORDER` (`src/modules/tools/tools.ts`), eine neue
Kategorie gehört dort dazu. `subcategory` (optional, bei jeder Tool-Art) unterteilt große Kategorien wie bei den
Formeln, z. B. „Elektro“ in „Montage“. Hat ein Tool der Kategorie eine, brauchen alle eine (ein Test prüft das).

Auswahl- und Faktor-Tools dürfen `related` haben: ids anderer Tools, die am Seitenende unter „Verwandte Tools“
verlinkt sind (z. B. Abwasser Leitungsführung ↔ Abwasser Belüftung von Anschlussleitungen). Der Build prüft, dass es sie gibt.
Verweise gehen in beide Richtungen nur, wenn beide Einträge sie nennen.

Jedes Tool jeder Art braucht zusätzlich `summary`: ein kurzer Satz, was das Tool leistet. Er steht in
der Tool-Übersicht und in der Suche unter dem Titel. Die ausführliche Erklärung bleibt in `description`.

Außerdem braucht jedes Tool `tags`: das Fachgebiet als farbiges Etikett in der Liste und auf der Tool-Seite,
mindestens eins, auch mehrere, z. B. `"tags": ["heizung", "kundendienst"]`. Erlaubt sind `heizung` (Heizung),
`sanitaer` (Sanitär), `trinkwasser` (Trinkwasser), `abwasser` (Abwasser), `lueftung` (Lüftung), `klima` (Klima),
`kaelte` (Kälte), `solar` (Solar), `strom` (Strom), `kundendienst` (Kundendienst), `planung` (Planung: Normen,
Aufmaß-Listen, Organisation) und `allgemein` (Allgemein: nur, wenn kein Fachgebiet passt, nie zusammen mit einem
anderen Tag). Dieselben Tags haben die Lexikon-Begriffe. Die Liste steht in `src/content/schema/topicTags.ts`,
die Farben in `src/components/TopicTags.tsx`. Ein neuer Tag gehört in beide. Die Suche findet Tools auch über
den Tag-Namen und filtert über den Filter-Knopf nach Themen.

**Tabellen-Tools** (`"kind": "table"`) rechnen nicht, sondern schlagen zu einer Eingabe die passenden
Zeilen nach, z. B. Richtwerte zum Baujahr. Statt Variablen und Formel haben sie:

| Feld      | Inhalt                                                                                       |
|-----------|----------------------------------------------------------------------------------------------|
| `input`   | die Eingabe: `name` (z. B. „Baujahr“), optional `unit`, `min`, `max`                          |
| `columns` | Ergebnisspalten: `key`, `name`, optional `label` (Formelzeichen), `term` und `unit` (Anzeige, z. B. „W/m²“) |
| `rows`    | Zeilen: `label`, Bereich `from`/`to` (einschließlich, eine Grenze darf fehlen), `values` je `key` als Text (z. B. „ca. 105“), optional `note` (z. B. Baustandard) |

**Auswahl-Tools** (`"kind": "choice"`) lassen eine Option wählen statt eine Zahl einzugeben,
z. B. Thermostatstufen oder Raumarten. Sie haben `sections`, je Abschnitt: `title`, `inputName`
(z. B. „Einstellung“), `display` (`"scale"`: Stufen nebeneinander in einer Leiste mit Verlauf von
kalt nach warm, nur für kurze Beschriftungen, `"dropdown"`: Auswahlliste, Standard), `columns` wie
bei Tabellen-Tools und `options` mit `label`, optional `note` und `values` je Spalte. Hat ein
Dropdown-Abschnitt nur eine Option (z. B. „Alle Anlagen“), entfällt die Auswahlliste und die Werte stehen gleich da. Fehlt eine
Spalte in `values`, wird sie bei dieser Option nicht angezeigt (z. B. Brausehöhen nur bei Wanne und
Dusche). Für „gibt es hier nicht“ die Spalte also weglassen statt `"–"` einzutragen. In der Leiste steht die erste Spalte als
Kurzinfo unter jeder Stufe. Optional `group` je Spalte: Spalten mit gleicher Gruppe stehen im Ergebnis
in einem eigenen Block mit Überschrift (z. B. „Montagehöhen“, „Bewegungsflächen“). `groupNotes` je
Abschnitt (Gruppe → Text) setzt eine graue Legende rechts daneben, z. B. „(Breite × Tiefe)“. `subheading`
an einer Spalte setzt innerhalb des Blocks ab dieser Zeile eine Zwischenüberschrift. `"hideName": true`
zeigt nur den Wert, linksbündig (die Bezeichnung bleibt für Screenreader). `"valueFirst": true` setzt den
Wert nach links und die Bezeichnung dahinter (z. B. „90 × 75 cm davor“). Optional `bars`:
Leisten ganz oben, untereinander (`key`, `name`, `options` mit `key`, `label`, kleiner zweiter Zeile
`note`). Jeweils die erste Option ist vorausgewählt. Abschnitte mit `when` (Leisten-key → Options-key)
erscheinen nur bei dieser Stellung. Jede Stellung braucht mindestens einen Abschnitt. Steht bei einer Stellung nur ein
Abschnitt, entfällt sein Titel (die Leiste sagt schon, worum es geht). Bei mehreren erscheinen die Titel als Überschriften.
Ab fünf Optionen bricht eine Leiste um (höchstens drei nebeneinander). Eine Leiste mit `when` (Leisten-key → Options-key,
nur Leisten davor) erscheint nur bei dieser Stellung, z. B. die Fallhöhe nur beim Thema Umlenkung. Ihre Wahl zählt sonst
nicht. `"stacked": true` an einem Abschnitt setzt die Bezeichnung immer über den Wert, für Abschnitte mit Text statt
kurzer Zahlen (sonst steht ein kurzer Wert rechts daneben und ein langer darunter). `figure` an einer Option zeigt eine
Skizze aus `figures/` über ihren Werten, `valueFigures` (Spalten-key → Skizze) eine Skizze direkt unter einem Wert, z. B.
scheitelgleich/sohlgleich unter dem Nennweitenwechsel. Optional
`floorBuildUp` (`name`, `unit`, `hint`, `baseLabel`, `raisedLabel`): ein Eingabefeld ganz oben, z. B. der
Fußbodenaufbau. Ist es ausgefüllt, zeigen Blöcke mit Spalten `"floorHeight": true` die Höhen nebeneinander
über Fertig- und Rohfußboden (`baseLabel`/`raisedLabel`, z. B. OKFF/OKRFB). Zahlen mit anderem Bezug
(„über Wannenrand“, „über Sitzhöhe“) und Abstände bleiben unverändert.

**Varianten-Tools** (`"kind": "variants"`) fassen mehrere Rechenwege zu einer Aufgabe zusammen, z. B. die
Länge einer Rohrrolle über die Wicklungen, über den Ringquerschnitt oder über mehrere verbrauchte Rollen.
Felder: `title`, `description`, `category`, `name` (Beschriftung der Leiste, z. B. „Berechnung“) und
`variants` (mindestens zwei) mit `key`, `label`, optional `note` (kleine zweite Zeile in der Leiste) und
allen Feldern einer Formel (`title`, `description`, `variables`, `result`, `expression`, `examples`,
`figure` …). Jede Variante wird wie eine Formel geprüft. Ihre Testbeispiele laufen automatisch mit.

**Sinnbild-Tools** (`"kind": "symbols"`) zeigen Sinnbilder (Schaltzeichen) aus Strang- und
Anlagenschemata mit Suchfeld. Felder: `title`, `description`, `category` und `groups`, je Gruppe
`title`, `norm` (z. B. „DIN EN 806-1:2001-12“), optional `note` (Hinweis unter der Überschrift, z. B.
„Links Grundriss, rechts Aufriss“) und `symbols` mit `name` (je Gruppe eindeutig), optional `aliases` (weitere
Suchbegriffe, z. B. „RV“), `note` (z. B. was ein Stern im Sinnbild bedeutet) und `draw`: die Zeichnung
als Liste einfacher Formen auf einer Fläche von 48 × 32 (Leitung waagerecht auf Höhe 16). Formen:
`{"d": "M4 16H44"}` (SVG-Pfad, nur Pfadbefehle und Zahlen), `{"circle": [cx, cy, r]}` und
`{"text": "FV", "x": 24, "y": 16, "size": 7}`. Pfade und Kreise optional mit `"fill": true`
(gefüllt), `"dash": true` (gestrichelt), `"dashDot": true` (Strichpunkt), `"bold": true` (breiter
Strich) oder `"thin": true` (dünner Strich für dicht stehende Details). Alle Formen dürfen eine `color` haben (`rot`, `blau`, `gruen`, `gelb`, `violett`, `orange`,
`braun`, `grau`, `schwarz`, `weiss`), z. B. für Leitungsfarben. Ohne Farbe gilt die Textfarbe. Sinnbilder
mit Farbe stehen wie auf einem Plan auf weißem Grund. Die Zeichnungen sind
eigene Nachzeichnungen, keine Bilder aus Normen oder Büchern. Der Build prüft doppelte Namen und
Koordinaten außerhalb der Fläche.

**Ablauf-Tools** (`"kind": "sequence"`) zeigen einen Programmablauf als Zeitdiagramm, z. B. den Start
eines Feuerungsautomaten, mit Stoppuhr zum Mitmessen und Fehlersuche. Felder: `title`, `description`,
`category`, `name` (was umgeschaltet wird, z. B. „Brennerart“) und `variants`, je Variante `key`,
`label`, optional `note` (kleine zweite Zeile in der Leiste), `title`, `description` (z. B.
Beispielgerät der Zeiten), `signals` (Zeilen: `key`, `label`), `phases` (Spalten in Ablauf-Reihenfolge:
`key`, `label`, `abbr` (Kürzel, höchstens 4 Zeichen), optional `duration` (Anzeige, z. B. „max. 3 s“),
`seconds` (Vergleichswert für die Stoppuhr) mit `limit` (`typ`, `max` oder `min`, nur Höchst- und
Mindestwerte werden bewertet, mit 1 s Spielraum), `event` (woran man den Beginn erkennt, z. B.
„Zündfunke hörbar“), `signals` (anliegende Signale), `description` und optional `term` (Lexikon-Begriff für die Verlinkung),
`repeat` (nur wenn die Phase wiederholt werden darf: `text` und, falls die Quelle sie nennt, die
Höchstzahl `count`, angezeigt als „max. 3×“) und `check`) und `faults`
(`symptom`, `phase`, `causes` in Prüfreihenfolge, optional `note`). Der Build prüft unbekannte Signale
und Phasen, doppelte Schlüssel und Signale, die in keiner Phase vorkommen.

**Kabel-Tools** (`"kind": "cables"`) zeigen zu einer gewählten Elektro-Komponente oder Einbausituation die
Kabelarten mit ihren Eigenschaften. Oben schaltet eine Leiste zwischen beiden Listen um. Felder: `title`,
`summary`, `description`, `category` und:

- `properties`: was bei jeder Kabelart angezeigt wird, je `key`, `name` (z. B. „UV-beständig“).
- `cables`: je `key`, `name` (z. B. „NYM-J“), optional `aliases` (Suchbegriffe), `description` (eigene
  Kurzbeschreibung), `standard`, `voltage`, `temperature`, `use` (Verwendung laut Datenblatt), optional
  `limits` (Einschränkung), `source` (kurz, woher die Daten stammen) und `properties`: Eigenschafts-`key` →
  `{ "value": "yes" | "no" | "conditional", "note": "…" }`. Eine fehlende Eigenschaft bedeutet „die Quelle
  nennt dazu nichts“ und erscheint als „Keine Angabe“. `conditional` braucht `note`.
- `components`: je `key`, `label`, `group` (Gruppe in der Auswahl), optional `aliases`, `note` (Hinweis zur
  ganzen Komponente) und `recommendations`, je `cable` (`key` der Kabelart), `level`, `source` (kurz, woher
  die Zuordnung stammt) und `note` (Bedingung oder Grund, Pflicht außer bei `suitable`).
- `situations`: Einbausituationen, z. B. „Unterputz“ oder „Außen, im Freien“, gleicher Aufbau wie `components`.

`level` ist `required` („Vorgeschrieben“: nur wenn die Quelle es konkret verlangt, z. B. die Anleitung eines
bestimmten Geräts, das Gerät gehört in `note`), `suitable` („Geeignet“, ist die Zuordnung aus den
Verwendungsangaben eines Datenblatts abgeleitet, steht das in `source`) oder `avoid` („Nicht geeignet“, nur mit
Beleg). Nur Typnummern, eigene Kurzbeschreibungen und Links, keine Normtexte. Die Links aller Quellen stehen im
`source` des Eintrags. Fehlt eine belegte Kabelart, bleibt `recommendations` leer und `note` beginnt mit
`TODO: Inhalt fehlt`. Bei `verified` ist das nicht erlaubt. Der Build prüft unbekannte Eigenschaften und
Kabelarten, doppelte Schlüssel und Kabelarten, die in keiner der beiden Listen vorkommen.

**Gasleitungs-Tools** (`"kind": "gasSizing"`) wählen den Gasströmungswächter und rechnen den Druckverlust je
Teilstrecke im Tabellenverfahren der TRGI 2018 (Spalten wie im DVGW-Tabellenformular). Felder: `title`, `summary`,
`description`, `category`, `keywords`, `related` und, jeweils mit `source`:

- `gas`: Stoffwerte (`heatingValue` Hi,B in kWh/m³, `density` kg/m³, `relativeDensity`, `viscosity` m²/s, `gravity`).
- `peakLoad`: `factor` für die Spitzenbelastung Q = factor · (ΣQNB + QNBmax), `text`.
- `friction`: Beiwerte des Reibungsbeiwerts λ = [−factor · ln((ln Re)^exponent / Re + roughnessFactor · k/di)]^−2.
- `flowMonitor`: `sizes` (je `key`, `label`, `nominalFlow` m³/h, `color`, `maxSingle` kW bei einem Gerät,
  `maxMultiple` kW Summenbelastung), `referenceLoss` (Pa bei Nenndurchfluss), `types` (`closingFactor`, optional
  `metalOnly`, `text`), `rules`.
- `meters`: ΔpZG = `base` + b · (V / (`flowFactor` · GN))², `sizes` je `key`, `label`, `nominal` (GN), `b`.
- `valves.types`: je `referenceLoss` (Δp1) und `rows` mit `dn`, `straight`/`angle` (V1 in m³/h, `null` = nicht
  anwendbar), optional abweichendem `referenceLoss`. Δp = dV · Δp1 · (V/V1)².
- `fittings.items`: je `key`, `label`, `zeta`. `pipeSeries`: `roughness` k in mm, `metal`, `sizes` mit `outer` und `wall` in mm.
- `lineTypes`: je `firstChoiceR` (Erstauswahl R in Pa/m). `pressureBudget.total` (Pa), `closingNote`.
- `balancing`: `rules` und `limits` (`metal`, `plastic` in Pa) für den direkten Abgleich: alle Teilstrecken mit dem
  Schließvolumenstrom VS = closingFactor · nominalFlow. `metal` gilt nur, wenn alle Teilstrecken metallen sind.
- `checks.flowMonitor` (Belastungen → erwartete Baugröße) und `checks.pipe` (Rohrdruckgefälle einer Quelle mit
  erlaubter relativer Abweichung `tolerance`): Der Build prüft, dass das Tool sie trifft.

**Verbrennungsluft-Tools** (`"kind": "combustionAir"`) legen die Verbrennungsluftversorgung raumluftabhängiger
Feuerstätten nach einer Feuerungsverordnung aus: Nennleistung eingeben, Mindestquerschnitt der Öffnung ins Freie,
Volumenstrom bzw. Mindest-Rauminhalt im Verbrennungsluftverbund sehen und eigene Öffnungen oder Räume prüfen.
Felder: `title`, `summary`, `description`, `category`, `keywords`, `related`, `closingNote`, `sources` (je `key`,
`name`, `source`, Verweise als `ref` mit `source` und `where`, z. B. „§ 3 Abs. 2“), `power` (`label`, `unit`, `max`,
`text`, `ref`) und `regulations`, je Regelwerk `key`, `label`, `edition` (Fassung, z. B. „Stand 27.09.2017“) und:

- `opening`: bis `upTo` kW eine Öffnung mit mind. `single` cm² oder zwei mit je `pairEach` cm². Darüber `single` plus
  `perKwOver` cm² für jedes angefangene kW über `upTo`, auf höchstens `maxParts` Öffnungen. `text`/`ref` und `overText`/`overRef`.
- `compound` (optional): Rauminhalt bzw. Verbund bis `upTo` kW, `perKw` m³ je kW, Öffnungen zwischen den Räumen mind.
  `openingMin` cm². Fehlt er, ist `compoundMissing` (Hinweis) Pflicht. Gezählt werden nur Räume mit Verbindung zum Freien.
- `volumeFlow` (optional, `perKw` m³/h je kW) und `otherProof` (optional, anderer Nachweis ohne Zahl), `notes` (`title`, `text`, `ref`).

Der Build prüft Quellenverweise (jede Quelle muss zitiert sein) und dass `compound` und `compoundMissing` sich ausschließen.

**Abgas-Arten-Tools** (`"kind": "flueTypes"`) zeigen die Gasgeräte-Arten nach DIN EN 1749 in zwei Richtungen:
Einbausituation antippen → Art (z. B. C33x), oder Art eingeben (C33x, C(10)3, C103, B11BS …) → Merkmale und
Einbaukriterien. Felder: `title`, `summary`, `description`, `category`, `related` und:

- `questions`: Fragen in Auswahlreihenfolge, je `key`, `label` und `options` (`key`, `label`, optional `note` und
  `notes`: Einbaukriterien `{ "text", "source" }`, die für jede Art mit diesem Merkmal angezeigt werden, und `vent`:
  `{ "label", "caption" }` für ein Gitter „Öffnung ins Freie“ in der Schemazeichnung, `label` steht am Gitter, höchstens 12 Zeichen, `caption` ist die kurze Erklärung in der Legende).
  Eine Frage erscheint nur, wenn die noch passenden Arten sich in ihr unterscheiden.
- `fanDigits`: Bedeutung der letzten Ziffer (`digit` 1–4, `label`, optional `note`).
- `groups`: Grundarten, je `code` (`A`, `B1`…`B5`, `C1`…`C9`, `C(10)`…), `name`, `description` (eigene Kurzbeschreibung),
  `criteria` (Frage-`key` → Options-`key`), `fans` (mögliche Ziffern, je optional `note`, z. B. „in Gerätenormen
  nicht üblich“), `notes` (Einbaukriterien mit Quelle), optional `germany` (`status` `notPermitted` = in Deutschland
  nicht zulässig oder `exceptionOnly` = nur als baurechtliche Ausnahme, dazu `text` und `source`, nur setzen, wenn eine
  Quelle die Art einschränkt, erscheint als Warnung im Ergebnis, als Marke in der Auswahl und in der Liste aller Arten)
  und `source`.
- `suffixes`: Zusätze wie `x`, `AS`, `BS`, `P`, `D`, `R`, je `label`, `text`, `allowed` (Grundart wie `B1` oder volle
  Art wie `C33`, für die der Zusatz belegt ist), optional `missingNote` (Hinweis, wenn der Zusatz möglich ist, aber
  fehlt) und `source`. Ein Zusatz bei einer anderen Art erscheint als Warnung, nicht als Fehler.
- `generalNotes`: Einbaukriterien, die bei jeder Art stehen.
- `regulations`: optional, eigener Block unter dem Ergebnis mit allgemeinen Abgasvorschriften (z. B. Mündungsabstände):
  `title`, `intro` (welche Verordnung gilt) und `items` je `heading`, `text` (eigene Zusammenfassung) und `source`.

Die Schemazeichnung je Grundart steht in `src/modules/tools/FlueDiagram.tsx` (eigene Darstellung nach den Definitionen
der DIN EN 1749, abgeglichen mit dem WOLF-Abgasschema). Ein Test prüft, dass jede Grundart eine hat.

Das Tool leitet keine Art aus Regeln ab, es filtert nur die eingetragenen Arten. Der Build prüft unbekannte Fragen,
Optionen und Ziffern, Optionen ohne Art, Zusätze mit unbekannter Art und dass jede Art über ihre Merkmale eindeutig
erreichbar ist.

**Metall-Tools** (`"kind": "metals"`) listen Metalle nach edel und unedel und zeigen zu jedem Paar
der gewählten Metalle, wie sie miteinander reagieren. Felder: `title`, `summary`, `description`, `category`, `related` und:

- `metals`: je `key`, `name`, optional `symbol`, `aliases`, `group` (`noble` edel, `base` unedel), `potential`
  (Volt laut Quelle, ordnet innerhalb der Gruppe, edelstes zuerst) mit `potentialNote` (Bezug), `note` und
  `source`. Ohne belegte Gruppe beginnt `note` mit `TODO: Inhalt fehlt`.
- `pairs`: je `metals` (zwei keys, Reihenfolge egal), `rating` (`ok`, `limited`, `avoid`), optional `corrodes`
  (key des angegriffenen Metalls, erscheint als Anode, das andere als Kathode), `text` und `source`. Optional
  `flow` (`first`: key des Metalls, das das Wasser zuerst durchströmen muss, dazu `text` und `source`) und `ions`
  (`{ "text", "source" }`: was an Ionen gelöst oder übertragen wird). Fehlen sie, steht „Keine Angabe in den
  Quellen“. Das Tool leitet keine Reaktion aus den Potentialen ab. Ein Paar ohne Eintrag erscheint als
  „TODO: Inhalt fehlt“.
- `ionExchange`: optional, `{ "text", "source" }`, allgemeine Erklärung über den Paaren.
- `derivation`: optional, je `{ "text", "source" }` für `anode` (unedleres Metall wird angegriffen), `flow`
  (Fließregel: unedleres zuerst) und `caveat` (Grenzen). Ist es gesetzt, zeigt das Tool bei Paaren ohne belegte
  Anode bzw. Fließrichtung, deren Metalle beide ein `potential` haben, das aus den Potentialen Abgeleitete mit der
  Marke „Abgeleitet“. Eine Bewertung wird nie abgeleitet. Metalle mit `noDerivation` (`{ "text", "source" }`,
  z. B. passive Werkstoffe) sperren die Ableitung. Der Grund erscheint im Paar.

**Rohrwerkstoff-Tools** (`"kind": "pipeMaterials"`) zeigen zu Anlagensystem, Untersystem und Verlegung die
Rohrwerkstoffe mit Bewertung und darunter Vor- und Nachteile. Felder: `title`, `summary`, `description`,
`category`, `related` und:

- `installations`: Verlegearten als Leiste, je `key`, `label` (z. B. „Aufputz“, „Unterputz“). Die erste ist
  vorausgewählt. Die Leiste erscheint nur, wenn bei der Auswahl eine Bewertung `installations` angibt.
- `materials`: je `key`, `name`, optional `aliases`, `description` (eigene Kurzbeschreibung), `pros` und `cons`,
  je `{ "text": "…", "source": "kurz, woher" }`. Leere Listen erscheinen als „Keine Angabe in den Quellen“.
  Optional `products` (Beispielprodukte aus den Quellen, gleicher Aufbau, z. B. „Viega Sanpress Inox“) und
  `outdated` (Marke „Veraltet“ mit Begründung und Quelle, gleicher Aufbau). `kind` ist `pipe` (Rohr) oder
  `fitting` (Fittingwerkstoff wie Rotguss, eigene Liste unter den Rohren). Rohre brauchen `form`: `rigid` (starr)
  oder `flexible`.
- `systems`: je `key`, `label`, optional `aliases`, `note`, `requirements` (Vorgaben und Einsatzgrenzen, gleicher
  Aufbau wie `pros`), `protection` (empfohlene oder vorgeschriebene Dämmung, Isolierung, Schutzrohre und
  Korrosionsschutz, gleicher Aufbau), `recommendations` und `subsystems` (gleicher Aufbau ohne eigene Untersysteme). Vorgaben und
  Werkstoffe des Systems gelten für jedes Untersystem mit.
- `recommendations`: je `material` (`key` des Werkstoffs), `level`, optional `installations` (Liste der
  Verlegearten, für die die Bewertung gilt, leer = alle), `note` und `source` (kurz).

`level` ist `required` („Vorgeschrieben“: nur wenn eine Quelle den Werkstoff konkret verlangt), `recommended`
(„Empfohlen“: von der Quelle am besten bewertet), `suitable` („Geeignet“), `limited` („Eingeschränkt geeignet“)
oder `avoid` („Nicht geeignet“). Alle Stufen außer `suitable` brauchen `note`. Jedes Ergebnis (System bzw.
Untersystem je Verlegeart) mit Rohren nennt 1–3 Rohre mit `recommended` (Fittings zählen nicht). Die Begründung,
auch zu Preis/Leistung, steht in `note`. Wo die Verlegung zählt, dürfen nach Vorgabe des Inhabers Unterputz nur
`flexible` und Aufputz nur `rigid` Rohre empfohlen werden. Abwasser unterscheidet die Verlegung nicht. Bei Übernahme einer
Herstellerbewertung steht die Zuordnung der Stufen im `source` des Eintrags. Fehlt Inhalt, bleibt
`recommendations` leer und `note` beginnt mit `TODO: Inhalt fehlt` (bei Systemen mit Untersystemen am
Untersystem). Bei `verified` ist das nicht erlaubt. Der Build prüft unbekannte Werkstoffe und Verlegearten,
doppelte Schlüssel, doppelt bewertete Werkstoffe je Verlegeart und Werkstoffe, die nirgends vorkommen.

**Aderfarben-Tools** (`"kind": "wireColors"`) zeigen zu System, Kabeltyp und Aderzahl, welche Farbe wofür
genutzt wird. Felder: `title`, `summary`, `description`, `category` und:

- `systems`: Leiste oben, je `key`, `label` (z. B. „Starkstrom“), optional `note` (kleine zweite Zeile), `hint`
  (Hinweis unter der Leiste, wenn dieses System gewählt ist) und `warning` (deutliche Warnung, z. B. bei
  Altanlagen).
- `cables`: Kabeltypen, je `key`, `name` (z. B. „NYM-J“, alte Typen mit Nachfolger: „NYA (heute H07V-U)“),
  optional `aliases` (Suchbegriffe) und `note` (Hinweis, wenn der Typ gewählt ist).
- `assignments`: Belegungen, je `system`, `cables` (Liste von Kabel-`key`s, für die sie gilt), `cores` (Aderzahl
  in der Leiste, z. B. „3“, „6+“, „Einzeln“), optional `coresNote` (kleine zweite Zeile, trennt gleiche
  Aderzahlen, z. B. „mit N“ oder „vor 1965“), `wires`, optional `note` und `source` (kurz, woher die Belegung
  stammt). Je Ader in `wires`: `color` (`gruenGelb`, `blau`, `braun`, `schwarz`, `grau`, `rot`, `weiss`, `gruen`,
  `gelb`, `rosa`, `violett`), `use` (Nutzung) und optional `note`.

Angeboten wird nur, was eine Belegung hat: Kabeltypen und Aderzahlen ohne Belegung erscheinen nicht. Eine reine
Empfehlung, z. B. die Zuordnung zu L1, L2, L3, muss als solche im `note` stehen. Der Build prüft unbekannte
Systeme und Kabeltypen, doppelte Belegungen und ob eine Aderzahl wie „3“ zur Zahl der Einträge in `wires` passt.

**Normen-Tools** (`"kind": "normFinder"`) zeigen zu einem oder mehreren im Menü gewählten Themenbereichen die zuständigen
Regelwerke, sortiert nach rechtlichem Rang. Innerhalb eines Rangs steht vorn, was zu mehreren gewählten Themen gehört.
Schalter blenden einzelne Arten (`type`, z. B. nur Normen) und alles mit `lowPractice` aus. Standardmäßig sind alle an. Felder: `title`, `summary`,
`description`, `category` und:

- `closingNote`: Einschränkungen der Liste, z. B. Auswahl und Stand der Ausgaben. Steht am Seitenende, damit `description`
  kurz bleibt und das Menü schnell erreichbar ist.
- `levels`: die Rangstufen, das Verbindlichste zuerst, je `key`, `label` (z. B. „Bundesverordnung“), `binding` (ob das
  Dokument selbst bindet, bindende Stufen müssen vorn stehen) und `description` (Erklärung unter „Wie wird sortiert?“).
  Landesrecht ist bisher nur für Bayern erfasst (Stufe `land`). Solche Einträge müssen in `note` sagen, dass sie nur dort gelten.
- `levelNote`: Einordnung, die unter dieser Erklärung steht.
- `topics`: Themenbereiche, je `key`, `label` (z. B. „Heizöl“), optional `note` (Zusatz in Klammern im Menü), `aliases`
  (Suchbegriffe) und `practical` (Praxistipp: `norm` = key des Regelwerks, das in diesem Thema am meisten hilft, und
  `reason` = warum). Ohne `practical` zeigt das Thema keinen Tipp, z. B. wenn es für eine einzelne Empfehlung zu breit ist.
- `norms`: Regelwerke, je `key`, `name` (Kurzzeichen, z. B. „DVGW G 600 (TRGI)“), `title` (worum es geht), `type` (`law`:
  Gesetz/Verordnung, `standard`: Norm, `rule`: Technische Regel, `accident`: Unfallverhütung, `guide`: Fachbuch oder
  Muster), `level` (key der Rangstufe), `description` (eigene Kurzbeschreibung), `url` (https, zum Herausgeber oder
  Katalogeintrag), `topics` (Liste von Themen-`key`s), optional `aliases`, `edition` (Ausgabe laut Herausgeber oder
  Katalog, bei Gesetzen leer, ihr Link zeigt die geltende Fassung), `note` (wichtiger Zusatz) und `lowPractice` (Grund für
  die Kennzeichnung „Wenig Praxisbezug“, z. B. „Richtet sich vor allem an Kesselhersteller“, nicht beim Praxistipp eines Themas).

Nur Nummern, eigene Kurzbeschreibungen und Links, keine Normtexte. Der Build prüft unbekannte Themen, Rangstufen und
Praxistipps, doppelte Schlüssel und Namen sowie Themen und Rangstufen ohne Regelwerk.

**Kältemittel-Tools** (`"kind": "refrigerantPressure"`) sind eine Dampfdrucktabelle: Kältemittel wählen, Druck oder
Temperatur eingeben, den anderen Wert ablesen. Darunter steht die ganze Tabelle des Kältemittels. Liegt die Eingabe zwischen
zwei Zeilen, wird linear gerechnet und das Ergebnis mit „≈“ und den beiden Zeilen angezeigt. Außerhalb der Tabelle gibt es
keinen Wert. Das zuletzt gewählte Kältemittel bleibt auf dem Gerät gespeichert. Felder: `title`, `summary`, `description`,
`category` und:

- `pressureName` (Art des Drucks wie in der Quelle, z. B. „Überdruck“) und `pressureUnit` (z. B. „bar“).
- `tableNote`: Hinweis der Quelle zu den Werten (z. B. gerundet, Taupunkt). Steht unter dem Ergebnis.
- `temperatures`: Temperaturen der Tabellenzeilen in °C, aufsteigend.
- `refrigerants`: je `name` (z. B. „R32“), optional `aliases` (Suchbegriffe) und `pressures`: ein Druck je Zeile von
  `temperatures`, `null`, wo die Quelle keinen Wert nennt (nur am Anfang und Ende). Für den Eigenschaften-Block außerdem
  `safetyGroup` (z. B. „A2L“), `gwp` (Text, z. B. „<1“), `odp`, `molarMass` in g/mol (`null` = Wert fehlt, wird als
  „TODO: Inhalt fehlt“ angezeigt) und `lowerFlammabilityLimit` (untere Explosionsgrenze in kg/m³, nur bei brennbaren).
  Auf Knopfdruck („Alle Stoffdaten anzeigen“) außerdem `class`, `formula` (Summenformel oder bei Gemischen die
  Zusammensetzung), `cas` (fehlt bei Gemischen), `oil`, `boilingPoint` (°C bei Normaldruck, bei Gemischen
  `[Siedepunkt, Taupunkt]`), `criticalTemperature` (°C), `criticalPressure` (bar absolut), `triplePoint` (°C) und
  `autoignitionTemperature` (°C). `null` = Wert fehlt noch („TODO: Inhalt fehlt“), ein fehlendes Feld blendet die Zeile aus.
  `regulation` verweist auf einen Eintrag in `properties.regulations`.
- `properties` (optional): Eigenschaften-Block unter der Kältemittel-Auswahl. `source` (Quellen aller Eigenschaften),
  `airMolarMass` (Molmasse trockener Luft, „schwerer als Luft“ wird aus dem Verhältnis der Molmassen gerechnet),
  `toxicity` und `flammability` (Bedeutung von Buchstabe und Klasse der Sicherheitsgruppe), `regulations` (je Schlüssel
  `summary` als Kurzfassung der Zeile „Beschränkungen (EU)“, `banned`/`banDetail` und `refill`/`refillDetail`:
  Kurzantwort und Erläuterung mit Fundstelle, die Erläuterungen öffnet ein i-Knopf neben der Kurzfassung, hervorgehoben wird,
  wenn `banned` nicht „Nein“ oder `refill` nicht „Ja“ ist) und `note`. Ist `properties`
  gesetzt, prüft der Build, dass jedes Kältemittel eine Sicherheitsgruppe mit erklärter Bedeutung hat und nicht brennbare
  (Klasse 1) keine Explosionsgrenze.

Die Werte werden unverändert aus der Quelle übernommen, auch wenn ein Schritt auffällig ist. Der Build prüft doppelte
Namen, die Zahl der Drücke, Lücken mitten in der Tabelle und dass der Druck mit der Temperatur steigt (sonst wäre die
Umrechnung vom Druck zur Temperatur nicht eindeutig).

**Fühler-Tools** (`"kind": "sensorResistance"`) sind eine Widerstandstabelle von Temperaturfühlern: Fühlertyp wählen,
Temperatur oder gemessenen Widerstand (in Ω oder kΩ) eingeben, den anderen Wert ablesen. Darunter steht die ganze Kennlinie.
Gerechnet wird wie bei den Kältemittel-Tools (linear zwischen zwei Zeilen, nichts außerhalb der Tabelle). Ob der Widerstand mit
der Temperatur steigt oder fällt, zeigt das Tool als Hinweis an. Das wird aus den Tabellenwerten abgeleitet, nicht eingetragen.
Der zuletzt gewählte Fühler bleibt auf dem Gerät gespeichert. Felder: `title`, `summary`, `description`, `category` und:

- `resistanceUnit` (z. B. „Ω“) und `tableNote` (Hinweis zu den Werten, steht unter dem Ergebnis).
- `temperatures`: Temperaturen der Tabellenzeilen in °C, aufsteigend.
- `sensors`: je `name` (wie in der Quelle, z. B. „PT1000“), optional `group` (Gruppe in der Auswahlliste, z. B.
  „Standardfühler“ oder ein Hersteller), `aliases` (Suchbegriffe, z. B. „NTC 10k“), `equivalent` (Hersteller mit dieser
  Kennlinie laut Quelle), `note` (Zusatz unter der Auswahl, z. B. Bauart), `resultNote` (Hinweis der Quelle zum Messen,
z. B. Messtoleranz, steht unter dem Ergebnis), `source` (eigene Quelle, wenn sie von der des Tools
  abweicht, z. B. eine Herstelleranleitung), `temperatures` (eigene Temperaturstufen, wenn die Quelle andere Zeilen hat) und
  `resistances`: ein Widerstand je Temperatur, `null`, wo die Quelle keinen Wert nennt (nur am Anfang und Ende).

Herstellerfühler nur mit Zahlentabelle aus der Herstellerunterlage eintragen. Werte aus Kennlinien-Diagrammen werden nicht
abgelesen.

Der Build prüft doppelte Namen, die Zahl der Werte, Lücken mitten in der Tabelle und dass der Widerstand durchgehend steigt
oder durchgehend fällt (sonst wäre die Umrechnung vom Widerstand zur Temperatur nicht eindeutig).

**Aufstellungs-Tools** (`"kind": "placement"`) zeigen zu Kältemittel, optional Hersteller, Aufstellort und Umgebung eines
Außengeräts die Vorgaben aus einem herstellerübergreifenden Leitfaden (z. B. BWP) und, wenn ein Hersteller gewählt ist, die aus
dessen Anleitung. Maße von Schutzbereich und Mindestabständen sind herstellerspezifisch und stehen nur bei den Herstellern. Die
Skizze zeigt nur die Form. Das Tool bewertet nichts selbst: Vorgaben der Stufe „Nicht zulässig“, die über den Aufstellort oder ein
gewähltes Merkmal zutreffen, stehen je Quelle oben. Sonst steht dort nur, dass keine Angabe als nicht zulässig genannt ist. Gleiche
Vorgaben (gleicher `text`) erscheinen nur einmal. Felder: `title`, `summary`, `description`, `category`, `closingNote` (z. B.
dass die Herstelleranleitung vorgeht), optional `keywords` und:

- `deviceTypes`: Leiste oben, je `key`, `label` (z. B. „Wärmepumpe“) und, solange der Leitfaden den Typ nicht abdeckt, `todo`
  (beginnt mit `TODO: Inhalt fehlt`, bei `verified` nicht erlaubt).
- `refrigerants`: Kältemittel nach Sicherheitsgruppe, je `key`, `label` (z. B. „A3“), optional `note` (z. B. „R290 (Propan)“), `aliases`.
- `locations`: Aufstellorte, je `key`, `label`, optional `note`, `aliases` und `walls` (`back` = Wand hinter der Ansaugseite,
  `left` = Wand daneben, nur für die Skizze).
- `features`: Umgebungsmerkmale zum Antippen, je `key`, `group` (Überschrift in der Auswahl), `label`, optional `note`, `aliases`.
  Jedes Merkmal muss in mindestens einer Vorgabe vorkommen.
- `guide`: `name` (Kurzname vor den Seitenangaben, z. B. „BWP-Leitfaden“), `source` (Herausgeber, Titel, Stand), `deviceTypes`
  (abgedeckte Gerätetypen), optional `zone` (`name`, `refrigerants` = für welche Gruppen er gilt, `description`, `page`, ohne Maße)
  und `rules`.
- `manufacturers`: je `key`, `name`, optional `aliases` und `series`. Ein Hersteller hat nur dann mehrere Baureihen, wenn sich die
  Vorgaben unterscheiden. Bei einer Baureihe gibt es keine Auswahl. Angeboten werden nur Hersteller mit einer Baureihe für den
  gewählten Gerätetyp und die gewählte Kältemittel-Gruppe. Je Baureihe: `key`, `type`, `refrigerant` (Gruppen-key), `name`,
  optional `covers` (für welche Geräte die Angaben gelten bzw. was abweicht), `refrigerantName` (z. B. „R290“), `source` (Dokumente
  mit Nummer, Ausgabe, Seiten, Link), `zones` (Schutzbereich als Zeilen: `locations` = für welche Aufstellorte, leer = alle, optional
  `condition`, z. B. „Montagehöhe unter 400 mm“, `value` wie in der Anleitung, `note`, `page`), optional `zoneNote`, `clearances`
  (je `label`, `value`, optional `locations`, `note`, `page`) und `rules` (ohne `refrigerants`).

Eine Vorgabe (`rules`) hat `level` (`forbidden`, `required`, `avoid`, `recommended` oder `note`), `text` als eigene Kurzfassung,
`page` und optional `refrigerants` (gilt nur für diese Gruppen), `locations` (gilt nur dort) und `features` (betrifft diese Merkmale).
Ohne `locations` und `features` gilt sie immer. Keine Texte oder Bilder aus den Quellen übernehmen, nur Werte, eigene Kurzfassungen
und Seitenangaben. Der Build prüft unbekannte Gerätetypen, Kältemittel, Aufstellorte und Merkmale, doppelte Schlüssel, Merkmale
ohne Vorgabe, Baureihen ohne Vorgaben und Gerätetypen ohne Leitfaden und ohne `todo`.

**Stundenzettel** (`"kind": "workHours"`) notiert Arbeitsstunden je Bauvorhaben und exportiert sie. Felder: `title`, `summary`,
`description`, `category`, `closingNote` (Hinweis am Ende des Tools, z. B. wo die Daten bleiben) und optional `keywords`
(Suchbegriffe). In der unteren Leiste steht das Tool zusätzlich als eigener Reiter (`workHoursNavItem` in `src/app/modules.ts`).
Ändert sich seine `id`, muss die Adresse dort mit. Die Einträge sind Nutzerdaten: Sie liegen nur auf dem Gerät
(IndexedDB, Einstellungen im localStorage) und gehören nicht in `content/` und nicht ins Favoriten-Backup. Ausnahme ist
der GPS-Knopf: Er sendet beim Drücken den Standort an Nominatim (OpenStreetMap), um die Adresse abzufragen. Die verlangte
Quellenangabe steht in `source` des Eintrags.

**Ventil-Aufmaß** (`"kind": "valveSurvey"`) zählt die vorhandenen Heizkörperventile je Raum und bildet daraus die Stückliste
für den Tausch (Export als CSV, Druck, E-Mail über das eigene Mailprogramm, auf dem Handy auch Teilen als Datei). Felder: `title`,
`summary`, `description`, `category`, `closingNote`, `replacementName` (Ersatzprodukt der Artikelnummern, z. B. „Danfoss RA-N“),
optional `keywords` und:

- `groups`: je `key`, `name` (z. B. „Eck“, bekommt in der Stückliste eine Zwischensumme) und `types`. Je Typ `key`, `label`
  (vollständig, z. B. `1/2" Eck`, so steht er auch in Export und E-Mail), optional `article` (Artikelnummer des Ersatzes) und
  `note`, sowie `counts`: die Summen, in die jedes Stück eingeht.
- `totals`: Summen unter der Stückliste, je `key` und `name` (z. B. „Thermostatköpfe“).

Unter dem `key` eines Typs sind die Zählungen auf dem Gerät gespeichert: nach dem ersten Einsatz nicht mehr ändern, sonst fehlen
die Stück in der Stückliste (das Tool weist darauf hin). Der Build prüft doppelte Schlüssel, unbekannte Summen und Summen, zu
denen kein Typ zählt. Die Aufmaße sind Nutzerdaten (IndexedDB, Empfänger der E-Mail im localStorage) und gehören nicht in `content/`.

**Heizkörper-Aufmaß** (`"kind": "radiatorSurvey"`) erfasst die Heizkörper je Raum: Modell, die Maße, die das Modell abfragt,
wahlweise Thermostat, Anzahl gleicher Heizkörper und Notiz. Darunter stehen die Liste je Raum, gleiche Heizkörper über alle Räume
zusammengefasst und die Anzahl je Thermostat. Weitergeben wie beim Ventil-Aufmaß. Felder: `title`, `summary`, `description`,
`category`, `closingNote`, optional `keywords` und `todo` (beginnt mit `TODO: Inhalt fehlt`, steht im Tool, bei `verified` nicht
erlaubt) sowie:

- `dimensions`: alle Maße, je `key`, `label` (z. B. „Höhe“), optional `unit` (z. B. „mm“) und `numeric` (Standard `true`: ganze
  Zahl von 1 bis 10 000, `false` für Text wie die Bauart „22“). Ihre Reihenfolge gilt für Formular, Anzeige und CSV-Spalten.
- `models`: je `key`, `label` und `dimensions`, die das Modell abfragt. `defaultDimensions` gilt, wenn kein Modell gewählt ist. Je
  Maß `key` (aus `dimensions`), optional `required` (Pflichtmaß, mindestens eins je Modell), `options` (Auswahlwerte als Text, z. B.
  `"600"`) und `allowOther` (Standard `true`: zusätzlich „Anderes Maß“ eintippen). Bis 8 Auswahlwerte erscheinen als Knöpfe,
  mehr als Auswahlliste, ohne Auswahlwerte als Eingabefeld.
- `thermostats`: je `key` und `label`.

Unter den `key`s ist die Wahl auf dem Gerät gespeichert: nach dem ersten Einsatz nicht mehr ändern (ein unbekanntes Modell erscheint
als „Unbekanntes Modell“, ein unbekanntes Maß mit seinem `key`). Der Build prüft doppelte Schlüssel und Bezeichnungen, unbekannte,
doppelte und ungenutzte Maße, Modelle ohne Pflichtmaß, ungültige Auswahlwerte und Maße ohne Auswahlwerte, bei denen auch nichts
eingetippt werden darf. Beide Aufmaß-Tools teilen sich Bausteine (`surveyCommon.ts`, `SurveyParts.tsx`) und die gespeicherte
E-Mail-Adresse.

**Materialliste** (`"kind": "materialList"`) notiert je Bauvorhaben eigene Artikel mit Menge und optionaler Einheit, die beim
nächsten Mal mitgenommen werden müssen. Artikel werden abgehakt, geändert oder entfernt. Jede Liste wird mit Datum gespeichert und
lässt sich wieder öffnen oder löschen. Weitergeben wie beim Ventil-Aufmaß. Felder: `title`, `summary`, `description`, `category`,
`closingNote` und optional `keywords`. Fachdaten gibt es keine: Listen und die gemerkten Bauvorhaben und Artikel für die
Vorschläge beim Tippen sind Nutzerdaten (IndexedDB, Stores `materialLists` und `materialMemory`) und gehören nicht in `content/`.
Gemerkte Eingaben bleiben auch nach dem Löschen einer Liste und lassen sich in der Vorschlagsliste mit × einzeln vergessen.

**Lüftungsstrang-Tools** (`"kind": "ventilationRiser"`) geben die Auswahlhilfe eines Herstellers für Einzelraumlüfter nach
DIN 18017-3 wieder: Bereich (z. B. Normal/Komfort), Lüftergeräte pro Etage, Volumenstrom je Gerät und Anzahl der Etagen wählen,
das Tool nennt die kleinste Strangdimension, die laut Diagramm so viele Etagen trägt, dazu Luftdurchsatz je Etage und im Strang
(alle Geräte gleichzeitig) und die Strömungsgeschwindigkeit. Kombinationen, die die Quelle nicht zeigt, bietet das Tool nicht an.
Felder: `title`, `summary`, `description`, `category`, optional `keywords`, `note` (Hinweis der Quelle unter dem Ergebnis) und
`conditions` (Randbedingungen der Diagramme, z. B. „Etagenhöhe 2,6 m“) sowie:

- `product`: Gerätereihe, z. B. „COSMO EL“.
- `velocityFormula`: id einer Formel mit den Variablen `Vdot` (Volumenstrom) und `d` (Durchmesser), z. B.
  `formula.hydraulik.fliessgeschwindigkeit-rohr`. Gerechnet wird mit der Strangdimension als Innendurchmesser.
- `diameterUnit` und `diameters`: Strangdimensionen der Diagramme, aufsteigend.
- `ranges`: je `key`, `label` und `note` (z. B. „v < 8 m/s“).
- `setups`: ein Eintrag je Diagramm mit `devices` (Geräte pro Etage), `airflow` (m³/h je Gerät), `page` (Seite in der Quelle) und
  `maxFloors`: je Bereichs-`key` die höchste Etagenzahl je Strangdimension, in der Reihenfolge von `diameters`.

Der Build prüft aufsteigende Dimensionen, doppelte Schlüssel und Kombinationen, fehlende oder unbekannte Bereiche, die Anzahl der
Werte und dass die Etagenzahl mit größerem Strang nicht fällt.

**Heizkosten-Vergleich** (`"kind": "heatingCost"`) rechnet den Jahresverbrauch einer Referenzheizung in Nutzwärme um
(Verbrauch × Heizwert × Nutzungsgrad bzw. JAZ) und zeigt für jedes andere System Brennstoffmenge, Kosten pro Jahr, Unterschied
zur Referenz, Kosten je kWh Wärme sowie Anschaffung und Wartung (€ bis €€€). Alles wird auf den **Heizwert Hi** bezogen. Einheiten,
die nach Brennwert abgerechnet werden (Erdgas in kWh laut Rechnung), haben im Umrechner den Faktor 1,11. Felder: `title`, `summary`,
`description`, `category`, optional `keywords`, `closingNote` (was nicht enthalten ist) sowie:

- `heatingValues`: id des Umrechners mit den Heizwerten (kind `factors`, Bezugsgröße 1 kWh Heizwert), z. B.
  `converter.energietraeger`. Heizwerte und ihre Quellen stehen nur dort.
- `fuels`: Energieträger mit `key`, `name`, `units` (je `key`, `symbol`, `label` und `factor` = key des Faktors im Umrechner,
  z. B. `heizoel-l`, ein Test prüft, dass es ihn gibt), `price` (`unit` = key aus units, `value` in Euro, `period`, `source`,
  ohne `value` ein `todo`, das mit `TODO: Inhalt fehlt` beginnt) und optional `live`: Quelle des täglich abgerufenen Marktpreises
  (`eurostatGas`, `eurostatElectricity`, `oilBulletin`, `depiPellets`, `carmenWoodChips`, siehe
  `src/modules/tools/heatingCostSources.ts`). Die Preiseinheit muss zur Quelle passen.
- `systems`: je `key`, `name`, `fuel`, `efficiency` (`value`, `kind` = `efficiency` für Jahresnutzungsgrad als Anteil oder
  `performanceFactor` für JAZ, `source`, solange die Quelle fehlt `todo`), `purchase` und `maintenance` (1 bis 3).

Preise in der App: eigener Preis (auf dem Gerät gespeichert) vor Marktpreis aus `public/prices.json` vor dem hinterlegten Preis.
`npm run prices` (täglich in der GitHub-Action) ruft die Marktpreise ab. Eine nicht erreichbare Quelle wird übersprungen. Der Build
prüft doppelte Schlüssel, unbekannte Energieträger und Einheiten, fehlende Zeiträume, Nutzungsgrade über 1,11 und JAZ unter 1.

**Gefahrgut-Tools** (`"kind": "hazmatPoints"`) rechnen die 1000-Punkte-Regel nach ADR 1.1.3.6: mehrere Güter antippen, je
Gut Anzahl und Menge je Gebinde eingeben (auch mehrere Gebindegrößen), Punkte = Menge × Faktor der Beförderungskategorie.
Darunter die Summe, die Mengen je Kategorie für das Beförderungspapier und die Vorschriften für diese Ladung. Felder: `title`,
`summary`, `description`, `category`, `edition` (z. B. „ADR 2025“), `limit` (1000) und:

- `categories`: genau die Kategorien 0 bis 4 mit `factor` (null nur bei 0: keine Freistellung) und `maxQuantity` (Anzeige).
- `groups`: Gruppen der Auswahl, je `key`, `label`.
- `substances`: je `key`, `name`, optional `aliases`, `group`, `un` (vierstellig, fehlt bei Leergut), `officialName`,
  `classInfo` (Klasse und Einstufung wie in der Quelle), `transportCategory`, `unit` (`kg`, `l` oder `Stk.` für Güter, die nur
  gezählt werden), `quantityBasis` (wie gezählt wird, z. B. Fassungsraum der Flasche), optional `sizes` (Gebindegrößen zum
  Antippen), `note`, `rules` (keys der Vorschriften mit `when: "selected"`) und `source`.
- `rules`: je `key`, `title`, `text` (eigene Kurzfassung), `source` und `when`: `always` (jede Ladung), `withinLimit` (nur bis
  zur Grenze), `overLimit` (darüber oder bei Kategorie 0) oder `selected` (nur wenn ein gewählter Stoff sie nennt).
- `craftsmanRule` (`title`, `text`, `source`): aufklappbarer Hinweis zur Handwerkerregelung. `closingNote` am Seitenende.
- `examples`: Rechenbeispiele aus den Quellen (`label`, `items` mit `substance` und `quantity`, `expected`, `source`).

Der Build prüft fehlende Kategorien, doppelte Schlüssel und Namen, unbekannte Gruppen und Vorschriften, Vorschriften ohne
Stoff und dass jedes Beispiel die Punktsumme der Quelle ergibt.

**Einstufungs-Tools** (`"kind": "classification"`): Regelwerk und Brennstoff wählen, eine Menge eingeben (z. B. Lagermenge
oder Nennleistung). Das Tool sagt, ob sie über der Grenze des Regelwerks liegt (z. B. „Brennstofflagerraum erforderlich“,
„Heizraum erforderlich“), und zeigt die Vorschriften und Empfehlungen nach Thema. Beispiele: Brennstofflagerung,
Heizraum und Aufstellraum. Felder: `title`, `summary`, `description`, `category`, `related`, `closingNote` und:

- `quantityLabel`: Beschriftung der Eingabe, z. B. „Lagermenge“ oder „Gesamtnennleistung“. Optional `fuelsLabel`
  (Überschrift der Brennstoff-Auswahl, Vorgabe „Brennstoff“).
- `regulations`: Regelwerke als Leiste (das erste ist vorausgewählt), je `key`, `label`, `edition` (Fassung, z. B. „Stand 01.01.2013“), optional `note` und `limits`. Je
  Brennstoff ein Eintrag mit `fuel`, `unit` (`kg`, `l` oder `kW`, so wie das Regelwerk zählt), `above` (Grenze: erst bei
  mehr als dieser Menge gilt `aboveLabel`, sonst `belowLabel`), optional `scope` (steht hinter der Grenze, z. B. „je
  Gebäude oder Brandabschnitt“), `max` (`value` und `text`: Höchstmenge des Regelwerks mit Hinweis), `hint` und `source`
  (Fundstelle). Eingegeben wird in kg oder t, l oder m³ bzw. kW.
- `fuels`: je `key`, `name`, optional `aliases` und `note`.
- `topics`: Themen in der Reihenfolge des Ergebnisses, je `key` und `label`.
- `questions`: optionale Ja/Nein-Fragen zu Bedingungen, je `key`, `label` (die Frage), optional `hint`, `fuels` und
  `regulations` (nur dort fragen, leer = überall), `links` (je `label`, `url` mit https, optional `regulations`: Knopf
  zum Nachschauen, z. B. Hochwasserkarten). Eine Frage erscheint nur, wenn eine Vorschrift der aktuellen Auswahl sie
  braucht, aufklappbar unter „Weitere Angaben (optional)“ mit Offen / Ja / Nein.
- `rules`: je `key`, `topic`, `binding` (`pflicht`: steht in Verordnung oder Gesetz, `empfehlung`: Fachverband,
  Merkblatt, Norm), `title`, optional `condition` (Bedingung als Text, erscheint als „Gilt, wenn …“, solange eine Frage dazu offen ist) mit
  `ask` (je `question` und `is`: Antwort, bei der die Vorschrift gilt, alle müssen passen, eine widersprechende Antwort
  blendet die Vorschrift aus, eine offene nicht, Fragen, die bei der Auswahl nicht gestellt werden, zählen nicht),
  `text` (eigene Kurzfassung), optional `computed` (Mindestwert für die eingegebene Menge: `label`, `base` +
  `perUnit` × (Menge − `over`), `unit`, z. B. 150 cm² + 2 cm² je kW über 50 kW, mit `step` zählt jede angefangene Stufe,
  z. B. 2 m je angefangene 50 kW, `max` begrenzt das Ergebnis), `source` und `applies`: Zeilen mit
  `regulations` (leer = alle), `fuels`, optional `above` (mehr als), `upTo` (bis einschließlich, beides in der Einheit
  des Regelwerks) und `overLimit` (`true`/`false`: nur über bzw. bis zur Grenze). Eine passende Zeile genügt.
- `examples`: Fälle aus den Quellen mit `label`, `regulation`, `fuel`, `quantity`, `overLimit`, optional `rules` (müssen
  erscheinen), `notRules` (dürfen nicht erscheinen), `values` (je `rule` und `value`: nachgerechneter Mindestwert), `answers`
  (Frage-`key` → `true`/`false`) und `source`.

Der Build prüft doppelte Schlüssel, unbekannte Regelwerke, Brennstoffe und Themen, Themen ohne Vorschrift, Bedingungen ohne Frage (und
umgekehrt), unbekannte und ungenutzte Fragen, Mengengrenzen
über Regelwerke mit verschiedenen Einheiten und dass jedes Beispiel so eingestuft und gerechnet wird wie in der Quelle.

**Absturzsicherungs-Tools** (`"kind": "fallProtection"`): Arbeitsplatz wählen (z. B. Flachdach, Gerüst, Leiter) und die
Absturz- bzw. Standhöhe eingeben. Das Tool zeigt den passenden Höhenbereich der Quelle (z. B. „Absturzsicherung
erforderlich“) und die Schutzmaßnahmen in der Rangfolge, aufklappbar mit Maßen und Vorgaben zum Aufbau. Beispiel:
Absturzsicherung. Felder: `title`, `summary`, `description`, `category`, `keywords`, `closingNote` und:

- `sources`: je `key`, `name` (Kurzname für die Fundstellen, z. B. „DGUV Vorschrift 38“) und `source` (Ausgabe, Link).
  Jede Fundstelle (`ref`) besteht aus `source` (key) und `where` (z. B. „§ 9 Abs. 2 Nr. 3, S. 12“).
- `situations`: Arbeitsplätze, je `key`, `label`, optional `note`, `aliases`, `heightLabel` (Vorgabe „Absturzhöhe“),
  `heightHint`, `rules` und `measures` (keys der angebotenen Maßnahmen) sowie `bands`: Höhenbereiche aufsteigend und
  lückenlos, je optional `above` (mehr als, in m) und `upTo` (bis einschließlich), `tone` (`required`, `limited`,
  `forbidden` oder `ok`, nur für die Farbe), `label`, optional `text` und `ref`. Ein einziger Bereich ohne Grenzen gilt
  immer. Dann fragt das Tool keine Höhe ab.
- `ranks`: Stufen der Rangfolge in ihrer Reihenfolge, je `key`, `label`, `text`, `ref`.
- `measures`: je `key`, `rank`, `label`, `summary`, optional `aliases`, `specs` (je `label`, `value`, optional `note`,
  `ref`), `rules` und `todo` (fehlen Angaben: beginnt mit „TODO: Inhalt fehlt“, bei `verified` nicht erlaubt).
- `rules` (bei Arbeitsplätzen und Maßnahmen): je `level` (`forbidden`, `required`, `exception`, `note`), `text` (eigene
  Kurzfassung) und `ref`.
- `examples`: Fälle aus den Quellen mit `label`, `situation`, `height` (fehlt ohne Höhenabfrage), `tone` und `ref`.

Der Build prüft doppelte Schlüssel, unbekannte Quellen, Stufen und Maßnahmen, Lücken in den Höhenbereichen, Maßnahmen ohne
Inhalt oder ohne Arbeitsplatz, nicht zitierte Quellen und dass jedes Beispiel im erwarteten Bereich landet.

**Ladungssicherungs-Tools** (`"kind": "loadSecuring"`): Ladegut wählen (z. B. Kisten, Gasflaschen, Minibagger). Das Tool
zeigt die Umsetzung Schritt für Schritt, die Vorgaben und die passenden Maßnahmen (Sicherungsarten, Zurr- und Hilfsmittel,
Ausstattung am Fahrzeug) aufklappbar mit Kennwerten. Darunter rechnet es aus Gewicht und Fahrzeugklasse die Kräfte je
Richtung (Beiwert × Gewicht, 1 kg ≙ 1 daN) und prüft die Standsicherheit. Beispiel: Ladungssicherung. Felder: `title`,
`summary`, `description`, `category`, `keywords`, `closingNote` und:

- `sources` und Fundstellen (`ref`) wie bei der Absturzsicherung.
- `generalRules`: Vorgaben für jedes Ladegut, je `level` (`forbidden`, `required`, `note`), `text` (eigene Kurzfassung), `ref`.
- `forcesText`, `forcesRef`: Erklärung unter der Kräfteberechnung.
- `vehicleClasses`: je `key`, `label`, optional `note`, `ref` und `forces` mit den Beiwerten `forward`, `backward`, `side`,
  optional `backwardTipping` und `sideTipping` für kippgefährdete Ladung (nur dann zeigt das Tool den Kipp-Schalter).
- `tipping`: `factor` (standsicher, wenn Abstand Schwerpunkt – Kippkante > factor × Schwerpunkthöhe), `text`, `ref` und
  `examples` aus der Quelle (`label`, `height`, `distance`, `stable`, `ref`).
- `groups`: Gruppen der Maßnahmen in Anzeigereihenfolge, je `key`, `label`.
- `measures`: je `key`, `group`, `label`, `summary`, optional `aliases`, `specs` (je `label`, `value`, optional `note`,
  `ref`), `rules` und `todo` (beginnt mit „TODO: Inhalt fehlt“, bei `verified` nicht erlaubt).
- `cargos`: je `key`, `label`, optional `note`, `aliases`, `rules`, `specs`, `steps` (je `text`, `ref`), `measures` (keys)
  und `todo`.
- `checklist`: Gruppen mit `label`, `items` und `ref`.

Der Build prüft doppelte Schlüssel, unbekannte Quellen, Gruppen und Maßnahmen, Maßnahmen ohne Inhalt oder ohne Ladegut,
Ladegüter ohne Vorgaben und Schritte, nicht zitierte Quellen und dass jedes Kipp-Beispiel so ausgeht wie in der Quelle.

**Arbeitsschutz-Tools** (`"kind": "workSafety"`): Tätigkeiten wählen (mehrere, z. B. Löten, Arbeiten an Gasleitungen,
Einstieg in Schächte) oder einen typischen Auftrag als Vorauswahl. Das Tool zeigt die Schutzausrüstung aller gewählten
Tätigkeiten, eine Prüfliste „Vor Arbeitsbeginn“ zum Abhaken und je Tätigkeit aufklappbar Gefährdungen und Vorgaben nach
Thema. Unten stehen die Grundpflichten des Betriebs. Beispiel: UVV-Helfer. Felder: `title`, `summary`, `description`,
`category`, `keywords`, `closingNote` und:

- `sources` und Fundstellen (`ref`) wie bei der Absturzsicherung.
- `groups`: Gruppen der Tätigkeiten in Anzeigereihenfolge, je `key`, `label`.
- `ppeItems`: Stücke der Schutzausrüstung in Anzeigereihenfolge, je `key`, `label`.
- `activities`: je `key`, `group`, `label`, optional `note`, `aliases`, `related` (Tool-ids), `todo` (beginnt mit
  „TODO: Inhalt fehlt“, bei `verified` nicht erlaubt), `hazards` (je `text`, `ref`), `questions` (je `key`, `text`,
  `label` als Kurzform für „Gilt bei …“, optional `note` und `options` mit `key`, `label`, ohne `options` Ja/Nein mit den
  keys `yes`/`no`), `ppe` (je `item`, `text`, `ref`, optional `when`) und `rules` (je `topic`, `level`, `text` als eigene
  Kurzfassung, `ref`, optional `when`).
- `topic`: `info` (Einordnung), `permit` (Erlaubnis und Qualifikation), `before` (Prüfliste vor Arbeitsbeginn),
  `during`, `after`, `inspection` (Prüfungen der Arbeitsmittel), `health` (arbeitsmedizinische Vorsorge).
- `level`: `forbidden`, `required`, `recommended`, `exception`, `note` (nach der Wortwahl der Quelle).
- `when`: Bedingungen, je `question` (key der Frage derselben Tätigkeit) und `is` (passende Options-keys). Alle müssen
  passen. Ist die Frage offen, erscheint die Vorgabe mit „Gilt bei …“, eine widersprechende Antwort blendet sie aus.
- `jobs`: typische Aufträge, je `key`, `label`, `activities` (keys). `jobsNote` steht darunter.
- `basics`: Grundpflichten, je `key`, `label`, `rules` (je `level`, `text`, `ref`).

Der Build prüft doppelte Schlüssel, unbekannte Quellen, Gruppen, Stücke, Fragen, Optionen und Tätigkeiten, ungenutzte
Fragen, Stücke und Quellen, Gruppen ohne Tätigkeit und Tätigkeiten ohne Vorgaben und ohne TODO.

**Flüssiggasprüfungs-Tools** (`"kind": "lpgInspection"`): Regelwerk (z. B. DVGW G 607 für privat genutzte
Freizeitfahrzeuge, DGUV/BetrSichV für gewerblich genutzte Fahrzeuge) und Prüfanlass wählen, die eingebauten Bauteile
antippen. Das Tool zeigt die Eckdaten des Regelwerks, einen Prüfablauf zum Abhaken, gesammelt die abweichenden
Bestimmungen für Altanlagen unter „Bestandsschutz“ und je Bauteil aufklappbar die Vorgaben. Beispiel: Flüssiggasprüfung
an Fahrzeugen. Felder: `title`, `summary`, `description`, `category`, `keywords`, `closingNote`, `related` und:

- `sources` und Fundstellen (`ref`) wie bei der Absturzsicherung.
- `regimes`: Regelwerke als Leiste (das erste ist vorausgewählt), je `key`, `label`, `note` (für wen), `edition`
  (Fassung, klein unter der Beschriftung), `facts` (Eckdaten, je `label`, `text`, `ref`) und `legacyNote` (steht über dem
  Bestandsschutz, z. B. was als Altanlage gilt).
- `occasions`: Prüfanlässe, je `key`, `label`, optional `regimes` (leer = alle).
- `groups`: Gruppen der Bauteile, je `key`, `label`.
- `components`: je `key`, `group`, `label`, optional `note`, `aliases`, `regimes` (wählbar nur dort, leer = alle),
  `always` (immer dabei, nicht wählbar, z. B. „Gesamte Anlage“), `related`, `todo` (beginnt mit „TODO: Inhalt fehlt“,
  bei `verified` nicht erlaubt), `questions` (wie beim UVV-Helfer) und `rules`.
- `rules`: je `topic` (`task` = Prüfschritt im Prüfablauf, `rule` = Vorgabe, `legacy` = abweichende Bestimmung für
  Altanlagen), `level` (`required`, `forbidden`, `exception`, `note`, Vorgabe `required`), `text` als eigene Kurzfassung,
  `ref`, optional `regimes`, `occasions` (leer = alle) und `when` wie beim UVV-Helfer. Fragen erscheinen nur, wenn sie
  bei Regelwerk und Anlass etwas ein- oder ausblenden.

Der Build prüft doppelte Schlüssel, unbekannte Quellen, Regelwerke, Anlässe, Gruppen, Fragen und Optionen, ungenutzte
Fragen und Quellen, Regelwerke ohne Anlass oder ohne Bauteil mit `always`, Angaben für Regelwerke, in denen das Bauteil
nicht wählbar ist, und Bauteile ohne Angaben (je Regelwerk) und ohne TODO.

**Zuschnitt-Tools** (`"kind": "pipeCut"`): Oben die Wahl „Maße nachschlagen“ oder „Rohrlänge berechnen“. Beispiel:
Rohrzuschnitt mit Z-Maßen.

- **Maße nachschlagen:** Oben alle Einstellungen: Größe 1 (Rohr), Größe 2 (Mitte des T-Stücks, Reduzierung oder Gewinde,
  „beliebig“ zeigt alle Fittings, sonst nur passende) und Größe 3 (zweiter Durchgang des T-Stücks), darunter
  je Fitting eine Kachel mit Skizze, Z-Maß, Baulänge, Schlüsselweite und Einschubtiefe (L − Z, „≈“ = vom Bogen 90° gleicher Größe, siehe
  `socketDepths`). Ganz unten das Feld „Alle Maße“.
- **Rohrlänge berechnen:** Anfangselement (Mitte Bogen, Mitte T-Stück, Anschlag, Vorderkante Bogen, Vorderkante T-Stück)
  mit Größe, Gradzahl, T-Stück und Abgang, Zwischenelement (gemessene Länge, vorbelegt cm, und ob bis zur Wand gemessen
  wurde), Endelement. Darunter die Skizze (nur Buchstaben) mit Legende und das Ergebnis (L Länge, x Rohr, a Wandabstand,
  Z1/Z2 Z-Maße, e1/e2 Einschubtiefen). Rohrlänge = Länge − Wandabstand − Z-Maße. An einer
  Vorderkante wird statt des Z-Maßes die Einschubtiefe addiert. Beim T-Stück wählt man erst die
  Größe, dann Durchgang oder Mitte. Am Anfang ergibt sich daraus die Rohrgröße, am Ende stehen nur passende T-Stücke.

Elemente (`SHAPES` in `PipeCut.tsx`) und Skizzen (`PipeCutSketch.tsx`) stehen im Code, alle Maße im Inhalt. Felder:
`title`, `summary`, `description`, `category`, `keywords`, `related`, `closingNote`, `todos` (wie beim Abstands-Tool) und:

- `sources`: je Katalogseite `key`, `name`, `source` (Link mit Abrufdatum). Fundstellen `ref` mit `source` und `where`.
- `systems`: je `key`, `manufacturer`, `label`, `note` (Rohr und Werkstoff), `sizeUnit` (`mm` oder `inch`), optional
  `description` mit `descriptionRef` (zwei, drei eigene Sätze zum System nach Herstellerangaben, kein kopierter Text, steht beim
  Nachschlagen unter dem Systemnamen), `material` mit `materialRef` (`fitting` und optional `pipe` als Listen, Metalle
  einheitlich als Kurzname mit Werkstoffnummer, z. B. „X5CrNiMo17-12-2 (1.4401)“, „Cu-DHP (CW024A)“, Kunststoffe
  ausgeschrieben mit Kürzel, z. B. „Polyphenylsulfon (PPSU)“, nur Angaben aus der Quelle), `notice` mit `noticeRef` (z. B. Lieferstatus, Maßänderung), `contour` mit `contourRef` (Presskontur
  der Pressbacken, z. B. „V“, bei Schiebehülsen weglassen, `contourXl`, wenn ab 64 mm eine andere gilt) und `previousLabel`/`previousNote`, wenn Zeilen Z-Maße einer
  älteren Ausführung haben (Viega: Spalte Z*, „Vorgängerversion“).
- `fittings` je System: `key`, `type`, optional `model`, `ref` und `rows`. `type` ist `elbow` (mit `angle`), `tee`,
  `inline` (gerades Fitting, ein Z) oder `angle` (Winkel, Wandscheibe: Z1 Pressseite, Z2 Gewindeseite). `inline` und
  `angle` brauchen `label`, `group` (Überschrift) und `ends` (je Seite `press`, `male`, `female` oder `spigot`
  = Einsteckende), Überbögen zusätzlich `crossover`. Bögen mit Einsteckende (i/a) sind `angle` mit `ends`
  `["press", "spigot"]` und `angle` (Winkel): Anschluss 1 = Pressseite (Z, L), Anschluss 2 = Einsteckende mit Z = L
  (Mitte bis Ende des Einsteckendes). Sie werden nur für Abmessungen eingetragen, deren Pressseite (Z, L, Z*) vom Bogen
  mit zwei Pressenden abweicht oder für die es keinen solchen Bogen gibt.
- `rows`: `d` (Abmessungen wie in der Quelle, Gewinde als „R ½“ oder „Rp ½“, T-Stück: Durchgang, Abzweig, Durchgang),
  `z` und optional `l` in mm in gleicher Reihenfolge (`inline`: ein Wert, `l` = Gesamtlänge), `zPrevious`,
  `extra` (`SW`, `SW1`, `SW2`, `H1`, `H2`) und `article`.
- `sameAs` statt doppelter Zeilen, wenn der Katalog für zwei Systeme desselben Herstellers gleiche Maße nennt: `system`,
  `fitting` (Schlüssel des Ziels) und `articles` (Abmessung wie „22×15×22“ → eigene Artikelnummer, sonst leer). Nur die
  genannten Abmessungen gelten. `ref`, `model` und abweichende Zeilen (`rows`) bleiben beim eigenen Fitting.

Das Z-Maß endet dort, wo das eingesteckte Rohr bzw. das eingeschraubte Gewinde endet. Bei neuen `inline`-Fittings muss
L − Z der Summe der Einschubtiefen der Pressseiten entsprechen (Test), sonst sind `ends` falsch. Der Build prüft unbekannte
und ungenutzte Quellen, doppelte Schlüssel und Abmessungen, Bögen ohne Winkel, Pflichtfelder je Art, die Anzahl der Werte
je Zeile, L > Z und denselben Bogen in mehreren Fittings eines Systems.

**Biege-Tools** (`"kind": "pipeBend"`): Biegegerät, Rohr-Ø, Biegewinkel und Messbezug wählen (Rohrmitte, Außenkante,
Innenkante oder Wand), dann die Schenkellänge eingeben. Ergebnis ist das Maß, das vom Rohrende angezeichnet und an die
Marke der Biegeform gelegt wird: Anlegemaß a (Ziehbiegen) bzw. Biegepunkt b (Stoßbiegen) = L1 − Rückmaß LR, bei
Verfahren ohne Rückmaß (REMS „Biegen nach Maß“) die Schenkellänge selbst. Mit dem zweiten Schenkel kommt die Gesamtlänge
dazu. Beispiel: Rohrbiegen: Anlegemaß. Gerät und Rohr-Ø sind Dropdowns, Geräte nach Hersteller gruppiert. Die Skizze steht
im Code (`PipeBendSketch` in `PipeBend.tsx`), alle Werte im Inhalt.

Oben schaltet „Ein Bogen“ / „Mehrere Bögen“ um. **Mehrere Bögen** (Biegefolge, `PipeBendSequence.tsx` und
`pipeBendSequenceCalc.ts`) rechnet Bögen in einer Ebene mit den Werten desselben Geräts: Schenkel von Schnittpunkt zu
Schnittpunkt der Rohrachsen, je Bogen Winkel und Richtung (gleich oder Gegenrichtung). Vorlagen: Etagenbogen
(Mittelschenkel = Versatz / sin θ), U-Bogen und frei. Rechnung wie die Gesamtlänge der Quelle, fortgesetzt: Anzeichnung n =
Schnittpunkt n − LR, Schnittpunkt n+1 = Schnittpunkt n + Schenkel − LM. Nur Tabellenwinkel mit Regel `sum` oder
`minusReduction` und bekanntem Mindermaß, ohne 180°. Das gerade Rohr zwischen zwei Bögen rechnet das Tool aus R (eigene
Rechnung) und warnt, wenn keins bleibt. Inhaltsfelder braucht die Biegefolge keine zusätzlichen. Bei „Frei“ kann jeder
Bogen auch räumlich gedreht sein („90° rechts herum“, „90° links herum“, Biegeebene vom gemessenen Rohrende in
Rohrrichtung gesehen im bzw. gegen den Uhrzeigersinn gedreht). Die Anzeichnungen ändern sich dadurch nicht. Das Tool
zeigt dann ein Schrägbild und sagt, wie das Rohr vor dem Bogen zu drehen ist (vom noch geraden Rohrende aus gesehen
andersherum, weil das Rohr im feststehenden Bieger gedreht wird).

Eigene Geräte legt der Nutzer im Geräte-Dropdown an (`PipeBendEditor.tsx`): Name, Verfahren, Einheit und je Durchmesser
Biegeradius (optional), Rückmaß und Mindermaß je Winkel. Sie stehen nur im localStorage dieses Browsers
(`shk-pipe-bend-devices`, siehe `pipeBendDevices.ts`), nicht im Inhalt, und rechnen wie die Geräte aus dem Inhalt.

Felder: `title`, `summary`, `description`, `category`,
`keywords`, `related`, `closingNote`, `todos` (wie beim Abstands-Tool), `sources` (je `key`, `name`, `source`, zitiert
über `ref` mit `source` und `where`) und:

- `methods`: je Biegeverfahren `key`, `label` (z. B. „Ziehbiegen“), `resultLabel` und `resultSymbol` (z. B. „Anlegemaß“,
  „a“), `resultFormula` (Zeile über dem Ergebnis, z. B. „a = L1 − LR“), `setbackLabel` (Name des Abzugs wie in der
  Quelle, Standard „Rückmaß LR“, bei REMS Curvo „Korrekturmaß X“), `usesSetback` (Standard `true`, `false` bei Verfahren
  ohne Abzug wie REMS Swing, dann haben die Zeilen kein `setback`), `instruction` (wo die Anzeichnung angelegt wird),
  `markLabel` (Marke an der Biegeform wie in der Quelle, z. B. „0°-Marke der Biegeform“, steht in der Skizze „So wird
  angelegt“),
  `ref` und `total`: je Winkel (`45`, `90`, `180`) die Regel der Gesamtlänge laut Skizze der Quelle, `sum` (L1 + L2),
  `minusReduction` (L1 + L2 − LM), `plusReduction` (L1 + L2 + LM) oder `none` (die Quelle nennt keine, das Feld für L2
  entfällt). Winkel ohne Eintrag gibt es beim Verfahren nicht.
- `devices`: je Gerät `key`, `manufacturer` (Gruppe im Dropdown), `label` (wie in der Quelle), `note` (z. B.
  „Verbundrohr“), `method`, `ref` und `rows` (eine Zeile je Rohrgröße und Biegesegment): `d` (Durchmesser wie in der
  Quelle, Zoll mit Leerzeichen wie „1 1/2“, ummantelt mit „ U“ wie „12 U“), `unit` (`mm` oder `inch`), optional `wall`
  (Wanddicke wie in der Quelle), `od` (Außendurchmesser in mm, nur wenn die Quelle ihn nennt, auch bei Zoll wie „3/8″
  (9,5 mm)“, sonst sind Außen- und Innenkante nicht wählbar), `radius` (R), `innerRadius` (Radius der Innenseite, wenn
  die Quelle ihn nennt), `segment` (Biegesegment wie in der Tabelle, steht unter dem Rohr-Ø und im Ergebnis), `article`
  (Art.-Nr. des Segments, unterscheidet Segmente gleicher Größe), `label` (Beschriftung im Dropdown, z. B. „22 mm · R 77“,
  wenn eine Größe in mehreren Segmenten steht), `notes` (Fußnoten und nötiges Zubehör, eigene Kurzfassung), `setback`
  (Abzug je Winkel) und `reduction` (LM je Winkel, bei „-“ in der Quelle weglassen).
- `derive` (optional, je Verfahren): Rückmaß für Winkel, die die Tabelle nicht nennt, herleiten (eigene Rechnung, vom
  Inhaber freigegeben, Rechnung in `pipeBendDerive.ts`). `angles` (Winkel aus 15, 30, 45, 60, 90, 135, 180, nicht schon in
  `total`), `shape` (`start`: Marke am Bogenanfang, LR = A + B · tan(θ/2), `middle`: Marke in Bogenmitte, LR = A + B ·
  (tan(θ/2) − θ/2)), `tolerance` (A und B kommen je Zeile aus den Tabellenwerten für 45° und 90°, hergeleitet wird nur,
  wenn B höchstens so viel vom Biegeradius abweicht, z. B. 0,2), `note` (Hinweis im Ergebnis) und `totalNote` (warum es
  für hergeleitete Winkel keine Gesamtlänge gibt). Geprüft wird doppelt: gegen eine numerische Konstruktion des Bogens
  und gegen die 180°-Werte der Ziehbiege-Tabellen, die nicht in die Rechnung eingehen (höchstens 0,5 mm Abweichung).
  Ohne Tabellenwerte für 45° und 90° (z. B. REMS Swing) wird nichts hergeleitet.
- `deriveReduction` (optional, je Verfahren): Mindermaß herleiten, wo die Tabelle keins nennt (eigene Rechnung, vom
  Inhaber freigegeben): LM = 2 · r · tan(θ/2) − r · θ. `radius` `fit` (r = aus dem Rückmaß kalibrierter Radius B, nur
  wenn `derive` für die Zeile greift) oder `table` (r = Biegeradius der Tabelle), `tolerance` in mm (nennt die Zeile
  ein Mindermaß für 90°, muss die Rechnung es so genau treffen, sonst wird nichts hergeleitet) und `note` (Hinweis im
  Ergebnis). Nicht für 180° und nicht für Winkel mit Regel `sum`. Geprüft an den Rothenberger-Tabellen: mit B etwa
  ±3,5 mm (ROBULL ±1 mm), mit R bis 5 mm zu niedrig. Damit rechnen Gesamtlänge und Biegefolge auch mit REMS und mit
  hergeleiteten Winkeln.
- `references`: je Messbezug `key`, `label`, `note`, `angles`, `type` und `inputLabel`. `measure`: L1 = Maß +
  `diameterFactor` × Außendurchmesser (0 Rohrmitte, −0,5 Außenkante, 0,5 Innenkante). `wall`: L1 = Rohrende bis Wand −
  Wand bis Rohrmitte, dazu `wallLabel`. Jeder Winkel braucht einen Messbezug, der ohne Außendurchmesser geht.
- `secondLeg`: `label` und `text` des Eingabefelds für den zweiten Schenkel.

Der Build prüft unbekannte und ungenutzte Quellen, unbekannte Verfahren, doppelte Schlüssel und Durchmesser, Winkel, die
das Verfahren nicht kennt, Mindermaße ohne Rückmaß, fehlende Abzüge und Abzüge bei Verfahren ohne Abzug.

**Lautstärke-Tools** (`"kind": "soundLevel"`): Ganz oben schaltet „Lautstärke vergleichen“ / „Höchstwerte“ nach Funktion
um. Beim Vergleich Schallpegel eingeben: Das Tool zeigt das ähnlichste Alltagsgeräusch, das nächst leisere und nächst
lautere und ordnet die Eingabe in eine Lärmskala ein. Die Farbe läuft gleichmäßig von Grün (leise) nach Rot (lautester
Vergleichswert), nur zur Orientierung und ohne Grenzen zwischen den Farben. Unter „Höchstwerte“ stehen die Werte je
Anwendung (z. B. Betrieb einer Wärmepumpe beim Nachbarn), im Dropdown zu wählen. Angezeigt wird immer genau eine
Anwendung, die Hinweise dazu sind eingeklappt. Beispiel: Lautstärke
einordnen und Lärm-Höchstwerte. Das Tool bewertet nicht, ob ein eingegebener Wert einen Höchstwert einhält, weil die
Regelwerke verschiedene Größen an verschiedenen Orten messen. Felder: `title`, `summary`, `description`, `category`,
`related`, `closingNote` und:

- `input`: `label`, `unit` (feste Anzeige neben dem Feld, z. B. „dB“, keine mathjs-Einheit) und `text`.
- `referenceUnit`: Einheit der Vergleichswerte. Die Quelle steht im `source` des Eintrags (Quellenübersicht unten).
- `references`: je Geräusch `key`, `label`, `level`, optional `range` (`{ "min", "max" }`, wenn die Quelle nur einen
  Bereich nennt: dann ist `level` der gerundete Mittelwert, der Bereich steht grau darunter), `distance` (Messabstand
  bzw. Messort laut Quelle, z. B. „1 m“, „am Ohr“), optional `unit` (wenn die Quelle eine andere Einheit nennt als
  `referenceUnit`, z. B. „dB(A)“ bei Haushaltsgeräten, steht dann in Skala und Vergleich) und `source`.
- `hints`: Faustregeln zum Rechnen mit Pegeln, je `{ "text", "source" }`.
- `categories`: je Anwendung `key`, `title`, `regulation` (Regelwerk mit Fundstelle), `edition` (Fassung nach
  `editionSchema`, Pflicht sobald Werte vorliegen, steht klein unter dem Dropdown), `keywords` (Suchbegriffe),
  `quantity` (was wo gemessen wird), `columns` (je `label`, optional `note` in eigener Zeile ohne Umbruch und `unit`, z. B. „tags“, „6–22 Uhr“ und
  „dB(A)“), `rows` (je
  `label`, `values` mit einem Wert je Spalte, `null` für keinen Zahlenwert mit Grund in `note`), `notes` (je
  `{ "text", "source" }`) und `source`. Ohne belegte Werte bleibt `rows` leer und `todo` beginnt mit
  `TODO: Inhalt fehlt`.

Der Build prüft doppelte Schlüssel, Mittelwerte zu Bereichen, Anzahl der Werte je Zeile, fehlende Werte ohne Grund,
fehlende Quelle, Fassung und Messgröße bei Anwendungen mit Werten und offene Anwendungen bei geprüftem Eintrag.

**Dichtstoff-Tools** (`"kind": "sealantFinder"`): Anforderungen antippen (mehrere gleichzeitig, z. B. Außen, Glas,
überstreichbar) und optional den Temperaturbereich am Einsatzort eingeben (tiefste und höchste Temperatur mit
Einheitenauswahl). Das Tool zeigt die Dichtstoffe und Kleber eines Herstellers in drei Gruppen: „Passt laut Katalog“
(alle Anforderungen ausdrücklich erfüllt), „Nicht alles angegeben“ (nichts verfehlt, aber zu mindestens einer
Anforderung keine Angabe) und eingeklappt „Ungeeignet“ (mindestens eine Anforderung ausdrücklich nicht erfüllt). Fehlt
eine Angabe in der Quelle, bleibt die Anforderung offen und wird nie aus allgemeinem Wissen ergänzt. Beispiel:
Dichtstoff- und Kleberfinder RECA. Felder: `title`, `summary`, `description`, `category`, `related` und:

- `manufacturer`: Hersteller, steht vor jeder Bezeichnung, z. B. „RECA“.
- `criteria`: je Anforderung `key`, `label` und `group` (Überschrift der Schaltflächen, z. B. „Einsatzort“). Gruppen
  erscheinen in der Reihenfolge ihres ersten Auftretens.
- `dropdownGroups`: Gruppen mit vielen Anforderungen (z. B. „Werkstoff und Untergrund“). Sie erscheinen als
  Auswahlliste statt als Schaltflächen, gewählte Einträge stehen als Chips mit ✕ darunter.
- `temperature`: `label` und `text` des Temperaturfelds.
- `products`: je Produkt `key`, `designation` (z. B. „S 18“), `name`, `basis` (Rohstoffbasis), `yes` und `no` (keys
  der Anforderungen, die die Quelle ausdrücklich bejaht bzw. verneint oder ausschließt), `conditions` (key → Einschränkung
  oder Wortlaut, z. B. „Nicht mit Acrylharzlacken.“), optional `temperature` (`min`, `max` in °C, optional `peak` für
  kurzzeitige Spitzen, zählt nicht für den Filter), `movement` (Bewegungsaufnahme), `colors` (mit großem
  Anfangsbuchstaben, fremdsprachige Farbnamen auf Deutsch), `skinTime` (Hautbildezeit), `cureRate` (Durchhärtung),
  `strength` (Zug- bzw. Klebefestigkeit, Prüfnorm in Klammern dahinter, z. B. „1,7 N/mm² (DIN 53504)“, die Norm
  erscheint grau und ohne Klammern, fehlt der Wert, zeigt das Tool „keine Angabe“), `article` (eine Artikelnummer ohne Zusatz, steht oben
  rechts in der Karte), `notes` und `source` (Fundstelle, z. B. Katalogseiten). Die Messbedingungen der
  Trocknungszeiten gehören in `source` des Eintrags, nicht in jede Ergebnis-Karte.

Der Build prüft doppelte Schlüssel und Bezeichnungen, unbekannte Anforderungen, Anforderungen in `yes` und `no`
zugleich, `conditions` ohne Wertung, unplausible Temperaturen und Anforderungen, die bei keinem Produkt vorkommen.

**Wärmeverlust-Tools** (`"kind": "pipeHeatLoss"`): Rohr (Reihe und Abmessung oder eigener Außendurchmesser),
Verlegung, Temperaturen und Oberfläche wählen. Das Tool vergleicht den Wärmeverlust je Meter ohne Dämmung mit
mehreren Dämmstärken, optional hochgerechnet auf Leitungslänge, Betriebsstunden und Wärmepreis. Beispiel: Wärmeverlust
ungedämmt / gedämmt. Felder: `title`, `summary`, `description`, `category`, `keywords`, `related`, `closingNote`,
`sources` (je `key`, `name`, `source`, zitiert über `ref` mit `source` und `where`) und:

- `model`: die Formeln, je mit `text` und `ref`. Verweise auf die Formelsammlung (`formula` mit der Kennung, Symbole
  müssen passen, der Rechenweg verlinkt auf den Formelrechner): `insulationResistance` (da, di, lambda → R1),
  `surfaceResistance` (da, alpha → Ra), `heatLoss` (tM, tL, da, di, lambda, alpha → q), `bareHeatLoss` (da, alpha, tO,
  tL → q). Als mathjs-Ausdruck (`expression`, natürlicher Logarithmus: `log`), weil nur im Tool sinnvoll:
  `surfaceTemperature` (tL, q, da, alpha → tO), `radiation` (eps, sigma, tO, tL).
  `convection` mit `horizontalLaminar`, `horizontalTurbulent`, `vertical` (dT, da), `laminarLimit` (da³ · dT in m³·K),
  `meanMin`/`meanMax` (Gültigkeit in °C). Dazu `stefanBoltzmann` mit `stefanBoltzmannRef`. Durchmesser in m,
  Temperaturen in °C. Die Oberflächentemperatur gedämmter Rohre rechnet der Code schrittweise. Ob die verwiesenen
  Formeln da sind, zu den Symbolen passen und die `examples` ergeben, prüft der Test (`checkPipeHeatLossFormulas`).
- `inputs`: `medium` und `ambient` mit `label`, `unit`, `min`, `max`, `step`, `default`.
- `pipeSeries` (je `key`, `label`, `ref`, `sizes` mit `label`, `outerDiameter` in mm und optional `inch` (Nennweite in
  Zoll mit Zollzeichen ″, dann ist `inchRef` mit der Quelle Pflicht), `defaultSize` und optional `showDiameter`
  (Außendurchmesser zusätzlich anzeigen, wenn `label` ihn nicht enthält)), `defaultSeries`. Im Auswahlfeld stehen die
  Teile mit Mittelpunkt getrennt, z. B. „DN 20 · 3/4″ · Ø 26,9 mm“.
- `bareSurfaces` und `insulationSurfaces` (je `key`, `label`, `emissivity`, optional `note`, `ref`),
  `defaultInsulationSurface`. `insulationMaterials` (je `key`, `label`, `lambda` in W/(m·K), optional `note`, `ref`),
  `defaultInsulation`. `defaultThicknesses` in mm.
- `examples`: Referenzwerte aus der Quelle (Rohr, Temperaturen, `orientation`, `emissivity`, optional `thickness` und
  `lambda`, `expected` in W/m, `tolerance` relativ). Der Build rechnet sie nach.
- `infos`: weitere Abschnitte mit `title`, `text`, `ref`.

Der Build prüft doppelte Schlüssel, unbekannte und ungenutzte Quellen, Vorauswahlen, ob alle Ausdrücke mit ihren Symbolen
rechenbar sind, und die Beispiele.

**Dehnungsausgleich-Tools** (`"kind": "expansion"`): Rohrsystem wählen (füllt α, C und U vor, alle drei änderbar), dann eine
von drei Aufgaben. **Ausgleich bemessen:** Rohrlänge, tiefste und höchste Temperatur und Außendurchmesser eingeben. Das Tool
zeigt die Längenänderung, die Biegeschenkellänge für L-, Z- und T-Form und die Schenkellänge eines U-Bogens (mit Bogenbreite
≈ L_U/2), jeweils mit Skizze, bei Systemen mit Kompensator-Tabelle die nötige Zahl Axial-Kompensatoren und die Gleitschellen
auf dieser Länge (erste Gleitschelle frühestens im Abstand L_BS vom Bogen). **Leitung aufteilen:** Gesamtlänge einer geraden
Strecke und Ausgleichsart (Kompensator mit Dehnungsaufnahme aus der Tabelle oder frei eingegeben, U-Bogen oder Biegeschenkel
mit dem vorhandenen Platz) eingeben. Das Tool rechnet die aufnehmbare Längenänderung, die größte Abschnittslänge, die Zahl der
Ausgleichsstellen, den Abstand bei gleichmäßiger Teilung, die Festpunkte und die Gleitschellen je Abschnitt.
**Gleitschellen:** größter Schellenabstand und Zahl der Gleitschellen zwischen zwei Festpunkten. **Festpunkte:** Betriebsdruck
und Balgquerschnitt (aus der Kompensator-Tabelle vorbelegt oder eigener Wert) ergeben die Druckkraft auf den Festpunkt,
zusammen mit Feder- und Reibungskraft (eigene Werte aus dem Datenblatt) die Festpunktkraft nach Sikla 18.7. Nennt der
Hersteller eine maximale Festpunktbelastung, steht sie daneben. Beispiel: Dehnungsausgleich auslegen. Felder: `title`,
`summary`, `description`, `category`, `keywords`, `related`, `sources` (je `key`, `name`, `source`, zitiert über `ref` mit
`source` und `where`, auf der Seite unten unter „Quellen der Werte“) und:

- `formulas`: Kennungen der Formeln, mit denen gerechnet wird, keine eigene Fachlogik. `lengthChange` (Symbole alpha, l0,
  dT), `bendingLeg` (C, da, dl), `uBend` (U, da, dl). Zum Aufteilen nutzt das Tool deren Umstellungen nach `l0` bzw. `dl`
  (`rearrangements` der Formeln), sie müssen dort vorhanden sein. Für die Festpunkte: `pressureForce` (p, A → F) und
  `fixpointForce` (FH, FF, FR → FP). Ein Test prüft die Symbole.
- `figures`: `bendingLeg`, `uBend` und `sections` (gerade Strecke mit Festpunkten, Kompensatoren und Gleitschellen), Skizzen aus `figures/`.
- `systems` (je `key`, `label`, `group` für die Gruppen im Auswahlfeld, optional `note`): `alpha` in mm/(m·K), optional `c`
  und `u` (fehlt = Quelle nennt keinen Wert, das Feld bleibt leer mit Hinweis), je mit `value`, `ref` und optional
  `derived` (wie der Wert hergeleitet wurde, wenn die Quelle ihn nur als Diagramm zeigt, erscheint als „Ungeprüft“),
  optional `maxDiameter` (Gültigkeit der Konstanten in mm, darüber ein Warnhinweis), `compensators` (key einer Tabelle),
  `clamps` (key einer Schellenabstands-Tabelle) und `notes` (Hinweise nur für dieses System, je `text` und `ref`).
  `defaultSystem` ist vorausgewählt.
- `compensators` (je `key`, `label`, `note` mit den Einsatzbedingungen, `ref`, `sizes` aufsteigend mit `label`,
  `outerDiameter` und `absorption` (größte Dehnungsaufnahme) in mm, optional `area` (wirksamer Balgquerschnitt in cm²) und
  `maxFixpointLoad` (maximale Festpunktbelastung laut Hersteller in N), dann ist `pressure` (Bezugsdruck in MPa) Pflicht). Passt kein Durchmesser genau, nennt das Tool die
  vorhandenen Größen. Zahl der Kompensatoren = Längenänderung / Dehnungsaufnahme, aufgerundet (je einer zwischen zwei Fixpunkten).
- `clampTables` (je `key`, `label`, optional `note` (z. B. „Empfehlung für den Werkstoff, nicht speziell für das
  Rohrsystem“), `ref`, `sizes` aufsteigend mit `outerDiameter` in mm, `spacing` (größter Schellenabstand waagerecht) in m,
  optional `note` (z. B. abweichender Wert eines anderen Regelwerks) und `ref` (falls die Zeile aus einer anderen Quelle
  stammt)). Gleitschellen zwischen zwei Festpunkten = Länge / Schellenabstand aufgerundet − 1. Gibt es für ein System keine
  Tabelle, sagt das Tool das. Ein Test prüft, dass die Werte für Kupfer, Edelstahl und Verbundrohr mit dem Tool
  „Rohrschellenabstand“ übereinstimmen.
- `rules`: Montagehinweise als eigene Kurzfassung mit `text` und `ref`.
- `examples`: Rechenbeispiele der Quellen (`system`, `length` in m, `temperatureDifference` in K, `outerDiameter` in mm,
  `expected` mit `lengthChange`, optional `bendingLeg` und `uBend` in mm, `tolerance` relativ). Der Test rechnet sie nach.

Der Build prüft doppelte Schlüssel, unbekannte und ungenutzte Quellen, Vorauswahl, Verweise und Reihenfolge der Kompensator-
und Schellenabstands-Tabellen und Beispiele, deren System keine passende Konstante hat.

**Bezirksschornsteinfeger-Tools** (`"kind": "chimneySweepFinder"`): Adresse eintippen oder per GPS ermitteln, das
Bundesland wird gewählt oder über OpenStreetMap (Nominatim) erkannt. Das Tool zeigt keine Schornsteinfeger an, sondern
verlinkt die Suchportale des Bundeslands und übergibt die Adresse, wo das Portal es zulässt. Beispiel: Zuständigen
Bezirksschornsteinfeger finden. Felder: `title`, `summary`, `description`, `category`, `keywords`, `geocoderNote`
(Hinweis, welche Daten an den Geocoder gehen), `closingNote` und `states`:

- `states`: alle 16 Bundesländer, je `code` (ISO 3166-2, z. B. `DE-BY`), `name`, optional `portals`, `authority` (wo man
  ohne Online-Suche nachfragt) und `todo` (beginnt mit „TODO: Inhalt fehlt“, bei `verified` nicht erlaubt).
- `portals`: je `key`, `label`, `url` (Einstiegsseite), optional `searchUrl` mit `{query}` an der Stelle des Suchtexts,
  `query` (Suchtext aus `{street}`, `{houseNumber}`, `{postcode}`, `{city}`, ohne `searchUrl` wird er zum Eintippen
  angezeigt), `cities` (nur für diese Orte, sonst ganzes Bundesland) und `note`.

Der Build prüft, dass jedes Bundesland genau einmal vorkommt, doppelte Portal-keys, unbekannte Platzhalter, `searchUrl`
ohne `{query}` oder ohne `query` und Bundesländer ohne Portal, zuständige Stelle und TODO.

**Abstands-Tools** (`"kind": "flueClearances"`): Wählen, was eingebaut wird (Feuerstätte, Schornstein, Abgasleitung,
Verbindungsstück …) und woran es grenzt (brennbares Bauteil, Holzbalken, Durchführung, nichtbrennbar …). Das Tool zeigt
alle Wege aus dem Regelwerk, von denen einer genügt, jeweils mit Bedingung und Fundstelle. Einzige Logik: Ist die
Abgastemperatur eingetragen, stehen Wege mit niedrigerer `maxFlueTemperature` unter „Gilt nicht bei dieser
Abgastemperatur“. Beispiel: Abstände von Feuerstätten und Abgasanlagen zu Bauteilen. Felder: `title`, `summary`,
`description`, `category`, `keywords`, `related`, `closingNote` und:

- `sources`: die wählbaren Regelwerke (z. B. MFeuV, Bayern), je `key`, `name` (Kurzname in den Fundstellen), `label`
  (Beschriftung der Auswahl), `edition` (Fassung, klein darunter), `source`. Regeln und Hinweise gelten für das Regelwerk ihrer Fundstelle
  (`ref` mit `source`, `where`). Jedes Regelwerk muss jeden Einbau abdecken.
- `objects` (Einbauten) und `components` (Bauteile): je `key`, `label`, optional `note` und `aliases`. Bauteile ohne
  Regel zum gewählten Einbau werden nicht angeboten.
- `temperature`: `label`, `text` des Eingabefelds für die Abgastemperatur (°C, wählbar auch °F und K).
- `rules`: je `objects`, `components`, `value` (Abstand wie in der Quelle), optional `condition`,
  `maxFlueTemperature` (°C, einschließlich), `note`, und `ref`.
- `notes`: Hinweise je `objects`/`components` (leer = alle), `text`, `ref`.
- `todos`: fehlende Inhalte, beginnen mit „TODO: Inhalt fehlt“, bei `verified` nicht erlaubt.

Der Build prüft doppelte Schlüssel, unbekannte Einbauten, Bauteile und Quellen, ungenutzte Quellen sowie Einbauten und
Bauteile ohne Regel.

**Heizkurven-Tools** (`"kind": "heatingCurve"`): Diagramm der Heizkurve mit Neigung, Niveau und Raumsoll, zuschaltbar
Absenkbetrieb, Vorlauf höchstens/mindestens und Heizgrenze. Vergleicht mit einer Ausgangseinstellung (Vorlauf und
geschätzte Raumtemperatur an den Vergleichspunkten) und rechnet aus einem Problem, einer Messung oder einem Wunsch-Vorlauf
Neigung und Niveau zurück. Beispiel: Heizkurve simulieren und einstellen. Felder: `title`, `summary`, `description`,
`category`, `keywords`, `closingNote`, optional `todo` (beginnt mit „TODO: Inhalt fehlt“) und:

- `sources` und Fundstellen (`ref`) wie bei der Absturzsicherung.
- `model`: `name`, `coefficients` (c0, c1, c2 der Kennlinie VL = RT_soll + Niveau − Neigung · D · (c0 + c1·D + c2·D²),
  D = AT − RT_soll, die Formel im Rechenweg wird daraus erzeugt), `text`, `ref`, `examples` aus der Quelle (`label`, `neigung`, `niveau`,
  `roomSetpoint`, `outdoor`, `flow`, `ref`) und optional `fitExamples` (zwei `measurements` mit `roomSetpoint`, `outdoor`,
  `room` sowie `expectedNeigung`, `expectedNiveau`).
- `parameters`: je Einstellung (`neigung`, `niveau`, `roomSetpoint`, `reducedSetpoint`, `maxFlow`, `minFlow`,
  `heatingLimit`) `label`, `unit`, `min`, `max`, `step`, `default` (`null` = aus, nur bei den zuschaltbaren), bei den
  zuschaltbaren `start` (Wert beim Einschalten), `text` (Wirkung, eigene Kurzfassung) und optional `ref`.
- `chart`: `outdoorFrom`, `outdoorTo` (x-Achse). `comparePoints`: je `label`, `outdoor`. `bands`: hinterlegte Bereiche je
  `label`, `from`, `to`, `ref`.
- `symptomPoints`: `cold`, `transition` (Außentemperaturen für die Rückrechnung) und `text`.
- `symptoms`: je `key`, `label`, `cold`/`transition` (−1 zu kalt, 0 passt, 1 zu warm), Regel der Quelle als `neigung`
  und `niveau` (`up`, `down`, `keep`), `text`, `ref`.
- `twoPoint`: zweite Einstellart Fußpunkt/Endpunkt: `footOutdoor` (Außentemperatur des Fußpunkts), `foot` und `end`
  (je `label`, `min`, `max`, `step` für den Vorlauf), `endOutdoor` (einstellbare Außentemperatur des Endpunkts mit
  `default`), `text`, `ref`. Das Tool legt die Kennlinie durch beide Punkte.
- `infos`: Hinweise zum Einstellen, je `title`, `text`, `ref`.

Der Build prüft, dass die Kennlinie jedes Beispiel der Quelle trifft (auf 0,05 K), die Rückrechnung die `fitExamples`
ergibt und bei jedem Problem in die Richtung der Regel zeigt, außerdem doppelte Schlüssel, Wertebereiche und Quellen.

**Abwasser-Bemessung** (`"kind": "drainageSizing"`): Leitungsabschnitt und Gebäudeart wählen, die angeschlossenen
Entwässerungsgegenstände zählen, das Tool nennt die Nennweite. Felder: `title`, `summary`, `description`, `category`,
`keywords`, `related`, `closingNote` und:

- `crossSections`: `system` (Rohrsystem, z. B. „POLO-KAL NG“) und `rows` je `dn` mit `area` (Querschnittsfläche in cm²).
  Daraus rechnet der Umschalter am Ergebnis den Innendurchmesser √(4·A/π). Jede angezeigte Nennweite braucht eine Fläche.
- Eigene Gegenstände (Bezeichnung, DU, Anzahl, optional Einzelanschluss-DN und „ist ein WC“) gibt man in der App ein, sie
  stehen nicht im Inhalt. Das Ergebnis kennzeichnet sie als eigene Angaben.

- `groups` (`key`, `label`) und `fixtures`: je `key`, `name`, optional `aliases`, `group`, `du` (Anschlusswert in l/s),
  `connectionDn` (Einzelanschlussleitung), optional `connectionNote` und `marks` (Merkmale für Grenzen, z. B. `wc`).
- `usages`: Gebäudearten mit `key`, `label`, `examples`, `k` (Abflusskennzahl), optional `note`.
- `lines`: Leitungsabschnitte mit `key`, `label`, optional `note`, `title`, `rules` (eigene Kurzfassung) und `type`.
  Seitenangaben stehen nur in `source`, nicht in den angezeigten Texten:
  - `single`: Einzelanschlussleitung, Nennweite je Gegenstand aus `connectionDn`.
  - `branch`: unbelüftete Sammelanschlussleitung, `rows` je `dn` mit `maxSumDu` (größte ΣDU je Gebäudeart), `maxLength`
    und `limits`. `overTable` für zu große Summen.
  - `stack`: Fallleitung, Q<sub>tot</sub> = K·√ΣDU + Q<sub>c</sub> + Q<sub>p</sub>, mindestens der größte DU. `branchTypes`
    (Abzweig-Arten) und `ventilations` mit `rows` je `dn`, optional `ventDn`, `capacity` je Abzweig-Art (`null` = „–“),
    `limits` und `notes` (Grenzen, die das Tool nicht nachzählt). `overTable`.
  - `slope`: liegende Leitung wie `stack`, aber je Nennweite das kleinste Gefälle. `tables` je `key` (aus
    `capacityTables`), `use` (wann die Tabelle gilt) und `recommended` (Regelfall, in der Auswahl „Empfohlen“,
    mindestens eine je Abschnitt, die erste ist vorausgewählt), optional `recommendedMinDn` (`dn`, `text`). `overTable`.
- `limits`: `mark`, `max` (0 = nicht zulässig), optional `usages` (nur bei diesen Gebäudearten), `text` wie in der Quelle.
- `capacityTables`: `key`, `label` (Füllungsgrad, z. B. „50 %“), `condition`, `dns` und `rows` je `slope` (in %) mit `capacity` je Nennweite.
- `examples`: Rechenbeispiele aus der Quelle (`label`, `line`, `usage`, `fixtures` als key → Anzahl, optional `units`,
  `ventilation`, `branchType`, `table`, `expected` mit `sumDu`, optional `flow` und `results` je `dn` und `slope`, `source`).

Der Build prüft doppelte Schlüssel, unbekannte Gruppen, Gebäudearten, Merkmale und Tabellen, aufsteigende Nennweiten und
Gefälle, dass das Abflussvermögen mit Gefälle und Nennweite steigt, und dass jedes Beispiel das Ergebnis der Quelle ergibt.

**Faktor-Tools** (`"kind": "factor"`) rechnen Richtwerte hoch, z. B. Kollektorfläche pro Person
oder Dämmdicke nach Rohrdurchmesser. Felder:

- `inputs`: Eingabefelder, je `symbol`, `name`, optional `label` (Formelzeichen), `unit`, `min`,
  `max`, `default` (Vorbelegung, z. B. ein Standardwert), `whenEmpty` (Feld darf leer bleiben,
  dann wird mit diesem Wert gerechnet), `optional` (Feld darf leer bleiben, Ergebnisse, die es brauchen,
  bleiben offen, die übrigen erscheinen trotzdem), `when` (Feld nur anzeigen, wenn eine Auswahl so steht) und
  `unless` (Feld ausblenden, wenn die Auswahl so steht). Darf leer sein, wenn das Ergebnis nur von der Auswahl abhängt.
- `choices`: Varianten zum Antippen, je `key`, `name`, `options` (je `key`, `label`, optional `when`:
  Option nur anbieten, wenn eine andere Auswahl so steht), optional `default` (vorausgewählte Option),
  `display` (`"bar"`: Knöpfe nebeneinander, Standard, `"dropdown"`: Auswahlliste) und `top` (über den
  Eingabefeldern anzeigen statt darunter, z. B. ein Umschalter für den Rechenweg). Eine Option darf `info`
  haben: Der Text steht hinter einem Info-Knopf im Schaltfeld und wird mit durchsucht (nur bei `"bar"`).
- `figure`: Skizze aus `figures/` über dem Rechner, z. B. welche Maße gemeint sind.
- `hideHeading`: `true` lässt die Überschrift „Rechner“ weg. Der Löschen-Knopf steht dann im Ergebnisfeld.
- `rulesBehindInfo`: `true` versteckt den Rechenweg (`rule`) jedes Ergebnisses hinter einem Info-Knopf neben dem
  Ergebnisnamen, z. B. bei vielen Ergebnissen mit langen Formeln. Beim Drucken erscheint er trotzdem.
- `results`: je `symbol`, `name`, `unit`, `decimals` und `cases`. Ein Fall nennt `when` (für welche
  Auswahl er gilt, fehlende Auswahl = alle) und genau eins von: `factor` mit `per` (Bezugsgröße: das
  Symbol einer Eingabe oder eines vorher stehenden Ergebnisses), festem `value`, `text` (z. B.
  „keine Anforderung“), `expression` (Rechenausdruck ohne Einheiten mit Eingaben und vorherigen
  Ergebnissen) oder `table` (Nachschlagetabelle: `rowOf` und `colOf` nennen die Größen, `rows` und `cols`
  die aufsteigenden Grenzen, `values` die Werte je Zeile, `beyond` den Text über der letzten Grenze, bei
  Zwischenwerten gilt die nächsthöhere Grenze). Dazu `rule`: der Richtwert in Worten wie in der Quelle
  (Indizes in Formelzeichen wie bei `label` mit Unterstrich, z. B. `p_s`). Hängt ein Ergebnis von der
  Größe eines Werts ab (z. B. Dämmdicke vom Innendurchmesser), grenzen `above` (über,
  ausschließlich) und `upTo` (bis, einschließlich) den Bereich ein. `of` nennt den Wert (Standard:
  erste Eingabe). Die Bereiche müssen lückenlos aneinander anschließen. Optional je Ergebnis: `hidden`
  (nur Zwischenwert für spätere Ergebnisse, wird nicht angezeigt), `whenMissing` (Hinweis, solange das
  Ergebnis offen ist, weil optionale Felder fehlen), `when` und `unless` (Ergebnis nur bei dieser bzw. nicht
  bei dieser Auswahl berechnen und anzeigen).
- `examples`: Testbeispiele mit `inputs`, `choices` und `expected` je Ergebnis-Symbol, optional `tolerance`
  (relativ, Standard 0.001 = 0,1 %, größer nur, wenn die Quelle gerundete Werte nennt, z. B. „rund 4 °C“).

Der Build prüft, dass für jede Kombination genau ein Fall passt, dass Ausdrücke nur bekannte Größen
nutzen, und rechnet die Beispiele nach. Lange Wörter in `label` dürfen eine weiche Trennstelle
(`\u00AD`, unsichtbar) enthalten (z. B. „Heizungs\u00ADunterstützung“), damit sie auf schmalen
Knöpfen umbrechen. Die Suche ignoriert sie.

Passen bei Tabellen-Tools mehrere Zeilen zur Eingabe (z. B. Werte aus zwei Quellen), werden alle angezeigt. Quellen
einzelner Zeilen gehören in `source` des Eintrags. Der Build
prüft, dass jede Zeile einen Bereich und zu jeder Spalte einen Wert hat.

## Modi (`modes/`, Präfix `mode.`)

Arbeitsbereiche, die man in den Einstellungen wählt (mehrere gleichzeitig möglich). Ein gewählter Modus
zeigt in den Listen von Tools und Formeln und in den Zahlen auf der Startseite nur die passenden Einträge.
Die Suche und die Favoriten zeigen immer alles. „Alles“ (keine Auswahl) ist kein Eintrag, sondern Standard.

| Feld      | Inhalt                                                                                     |
|-----------|--------------------------------------------------------------------------------------------|
| `title`   | Name in den Einstellungen, z. B. „Elektriker“                                               |
| `order`   | Reihenfolge in den Einstellungen, aufsteigend                                               |
| `tags`    | Themen-Tags (wie bei Tools): Tools und Formeln mit mindestens einem dieser Tags erscheinen  |
| `include` | ids von Tools/Formeln, die zusätzlich erscheinen, auch ohne passenden Tag                    |
| `exclude` | ids von Tools/Formeln, die trotz passendem Tag fehlen                                       |

Sind mehrere Modi gewählt, erscheint, was zu mindestens einem passt. Der Build prüft, dass die ids in
`include`/`exclude` existieren und Tools oder Formeln sind. Im public-Build fallen Verweise auf interne
Einträge weg.

## Skizzen (`figures/`, Präfix `figure.`)

Maßskizzen zu Formeln, z. B. Kreis mit Durchmesser oder Rohr mit Querschnitt. Je Skizze zwei
Dateien mit gleichem Namen: `kreis.json` (Pflicht-Metadaten und `title` = kurze Beschreibung für
Screenreader) und `kreis.svg` (die Zeichnung). Mehrere Formeln dürfen dieselbe Skizze nutzen.

- **Nur eigene Zeichnungen**, keine Bilder aus Formelbüchern, Normen oder Herstellerunterlagen.
  In `source` steht, womit die Skizze fachlich abgeglichen wurde.
- Beschriftung mit denselben Formelzeichen wie im Rechner (`label` der Variablen).
- Farben nur über die CSS-Klassen aus `src/index.css` (Abschnitt „Skizzen“), z. B. `line`, `dim`,
  `water`, `area`, `flow`, `hot`, `sym`, `sub`. Dann passt die Skizze zu Hell, Dunkel und Druck.
  Inline-`style` nur, wo eine Klasse etwas überschreiben würde (z. B. Strichstärke).
- Der Build prüft: SVG beginnt mit `<svg` und hat eine `viewBox`. Keine Skripte, `on…`-Attribute,
  `<foreignObject>` oder externen Verweise. Jede Formel verweist nur auf vorhandene Skizzen.
- IDs von Pfeilspitzen (`<marker id="…">`) mit dem Dateinamen beginnen lassen, z. B. `kreis-dim`.
- Linienarten wie im technischen Zeichnen (DIN ISO 128): `dash` (gestrichelt) nur für verdeckte Kanten,
  `dash-dot` (Strichpunkt) nur für Symmetrie- und Mittellinien (z. B. Achse eines Kegels). Höhen, die keine
  Achse sind, als schmale Volllinie (`dim`).
- Rechter Winkel: Viertelkreis mit Punkt (`thin`-Bogen und `dim-head`-Kreis mit `r="1.8"`), kein Quadrat.

## Zusatzeinheiten (`units/`, Präfix `unit.`)

Einheiten, die mathjs nicht kennt (z. B. mWS, kcal). Sie gelten danach überall: in Formeln und im Umrechner.

| Feld         | Inhalt                                                                  |
|--------------|-------------------------------------------------------------------------|
| `symbol`     | Name in Formeln und Umrechner, z. B. `mWS` (nur Buchstaben, Ziffern, `_`) |
| `name`       | Ausgeschrieben, z. B. „Meter Wassersäule“                               |
| `definition` | Über vorhandene Einheiten, z. B. `"1000 mmH2O"`. Leer = noch nicht nutzbar |
| `offset`     | Nur Temperaturskalen: Nullpunkt-Verschiebung wie bei mathjs, Wert in dieser Einheit, um den ihr Nullpunkt über dem der Definitionseinheit liegt. Réaumur: `"definition": "1.25 K"`, `"offset": 218.52` (0 K = −218,52 °Ré). Standard 0 |
| `aliases`    | Weitere Namen                                                           |
| `offerInFormulas` | `false` = in Formeln nicht automatisch anbieten (z. B. PS: nur mechanische Leistung, kcal: nur Wärme). Formeln können sie über `units` gezielt anbieten |
| `examples`   | Testbeispiele: `value` und `expected` jeweils mit Einheit, z. B. `"1 mWS"` → `"98.0665 hPa"` |

Bei `verified` sind `definition` und ein Testbeispiel Pflicht. Achtung: mathjs kennt viele Kürzel
anders als im Handwerk üblich, z. B. ist `PS` dort Petasiemens und `hp` die mechanische Pferdestärke.
Eine Zusatzeinheit mit einem bereits vorhandenen mathjs-Namen lässt den Build fehlschlagen.

## Umrechner (`converter/`, Präfix `converter.`)

Eine Datei je Größe (Druck, Leistung …). `kind` legt die Art fest:

| `kind`  | Wofür                                   | Felder                                   |
|---------|-----------------------------------------|------------------------------------------|
| `units` (Standard) | Einheiten einer Größe über mathjs | `units` (alle umrechenbar), `from`, `to` (Voreinstellung) |
| `factors` | Richtwerte ohne festes Einheiten-Verhältnis, z. B. Holzmaße | `factors` (je Größe `key`, `label`, `value` = Menge je gemeinsamer Bezugsmenge, z. B. fm: 1, rm: 1.4), `from`, `to` |
| `slope` | Steigung in %, ‰, Grad, 1 : x           | keine weiteren                           |
| `ratio` | Prozent, Promille, Dezimalzahl, Bruch   | keine weiteren                           |
| `fractions` | Ein Bruch in verschiedenen Nennern (Halbe bis Hundertstel), sonst nächster Bruch mit „≈“ | keine weiteren |
| `numeral` | Ganze Zahlen in Zahlensystemen (dual, ternär, oktal, dezimal, duodezimal, hexadezimal) | keine weiteren |
| `table` | Nachschlagetabelle, z. B. Rohrdimensionen | `columns` (Überschriften), `rows` (je Zeile eine Liste von Texten) |

Dazu immer `title` und optional `description`, `symbol` (Formelzeichen, grau hinter dem Namen angezeigt, z. B. „Fläche A“)
und `category` (Gruppe in der Liste, z. B. „Hydraulik“, leer = „Allgemein“). Bei `factors` legt
`approximate` fest, ob es Richtwerte sind (`true`, Standard: mit „≈“ und 3 Stellen) oder exakte
Verhältnisse (`false`, z. B. Stückmaß).

Bei `factors` kann jede Größe zusätzlich haben: `per` (wie viele Bezugsmengen `value` entspricht, Standard 1, so lassen sich
Werte wie in der Quelle eintragen, z. B. 12,87 kWh je 1,96 l → `value: 1.96, per: 12.87`), `source` (Quelle des Faktors),
`note` (Zusatz, z. B. „Wassergehalt 20 %“) und `group` (Überschrift in der Übersicht). Mit `base` (key der Bezugsgröße, bei
ihr gilt `value` = `per`) zeigt der Umrechner unter dem Rechner eine Übersicht „1 Größe = … Bezugsgröße“ je Gruppe mit den
Quellen hinter einem i-Knopf. Beispiel: `converter.energietraeger` mit den Heizwerten (Bezugsgröße 1 kWh Heizwert). Der
Heizkosten-Vergleich rechnet mit diesen Werten.

`rare` listet unübliche Einheiten (bei `units`), Größen-Schlüssel (bei `factors`) bzw. Formen (bei
`ratio`: `percent`, `permille`, `permyriad`, `ppm`, `ppb`, `decimal`, `fraction`, bei `fractions`: die Nenner `2`, `3`, `4`, `5`, `6`, `8`, `10`, `12`, `16`, `32`, `64`, `100`, bei `numeral`: `bin`, `ter`, `oct`, `dec`, `duo`, `hex`). Sie fallen weg, wenn
in den Einstellungen „Unübliche Einheiten ausblenden“ eingeschaltet ist (Standard: aus). Mindestens
zwei Einheiten müssen übrig bleiben.

`names` (bei `units` und `factors` Pflicht) nennt je Einheit bzw. Größen-Schlüssel den ausgeschriebenen
Namen, z. B. `{ "hl": "Hektoliter" }`. Die App zeigt ihn grau hinter der Einheit (abschaltbar in den
Einstellungen). Der Build bricht ab, wenn ein Name fehlt oder zu keiner Einheit gehört.

**Verwandte Umrechner, Formeln und Tools** stehen unten auf jeder Umrechner-Seite. Die Seite findet sie selbst über das
Lexikon: Begriffe, die den Umrechner unter `converters` nennen (z. B. „Dichte“, „Pascal“), liefern ihre `formulas`, `tools`
und weiteren `converters`. Weitere Umrechner kommen von deren Begriffen unter `related` (eine Stufe weit, z. B. Dichte →
Massenstrom). Was öfter vorkommt, steht weiter oben. Angezeigt werden höchstens 4 Umrechner, 6 Formeln und 4 Tools.
Fehlt etwas, am besten die Verknüpfung im Lexikon ergänzen. Für Verweise, die dort nicht passen, gibt es im Umrechner selbst
die optionalen Listen `converters`, `formulas` und `tools` (IDs, z. B. `"tools": ["tool.oelduese"]`). Sie stehen vor den
gefundenen und werden nicht gekürzt.

Für Temperaturen `degC`, `K`, `degF`, `degR` (Rankine, angezeigt als °Ra) und die Zusatzeinheit `gradRe`
(Réaumur) verwenden. Die Nullpunkt-Verschiebung rechnet mathjs selbst.
In `units` dürfen Zusatzeinheiten stehen, die in `content/units` noch ohne Definition angekündigt
sind (z. B. `kcal/h`, `gradDH`). Die App zeigt sie dann als „noch ohne Definition“, bis die
Definition eingetragen ist.

## Checklisten (`checklists/`, Präfix `checklist.`)

| Feld          | Inhalt                                                           |
|---------------|------------------------------------------------------------------|
| `title`       | Name der Checkliste                                              |
| `description` | Optionaler Text oberhalb der Punkte                              |
| `category`    | Gruppe in der Liste, z. B. „Wartung“ (leer = „Allgemein“)        |
| `sections`    | Abschnitte: optional `title` (Zwischenüberschrift, leer = ohne) und `items` (je Punkt `id`, `text`, optional `note`) |
| `notes`       | Optional: Notizfeld unter den Punkten, z. B. `{ "label": "Notizen" }`. Wird auf dem Gerät gespeichert, gedruckt und beim Zurücksetzen geleert |

Die `id` eines Punkts (z. B. `abgasweg-pruefen`) muss innerhalb der Checkliste eindeutig sein und
**stabil bleiben**: Der gespeicherte Fortschritt auf den Geräten hängt daran. Wird ein Punkt nur
umformuliert, `id` beibehalten. Bei `verified` ist mindestens ein Abschnitt Pflicht.

## Fehlercodes (`error-codes/`, Präfix `error-codes.`)

Datenbasis für den Fehlerfinder (`src/modules/errorcodes/`, nur interne Edition). Eine Datei je **Codesatz**: alle Gerätereihen,
deren Anleitungen dieselbe Fehlertabelle enthalten. Weicht eine Tabelle ab, bekommt sie eine eigene Datei.

| Feld           | Inhalt                                                                        |
|----------------|-------------------------------------------------------------------------------|
| `manufacturer` | Hersteller                                                                    |
| `deviceType`   | Geräteart, z. B. „Gas-Brennwertgerät“                                          |
| `series`       | Gerätereihen bzw. Typen laut Anleitung                                        |
| `controller`   | Regelung bzw. Anzeige, nur wenn die Anleitung sie nennt                       |
| `validity`     | Gültigkeit, Einschränkungen und Herkunft der Datei                            |
| `documents`    | Anleitungen mit `title`, `number`, `edition`, `url`, `pages`                  |
| `codes`        | `code`, optional `subCode`, `meaning`, optional `behavior`, `causes`, `remedies`, `page` |

- `meaning` ist immer eine eigene Kurzbeschreibung. `causes` (`text`, optional passende `remedy`) und
  `remedies` sind gekürzte Stichworte aus der Anleitung. **vor einer Veröffentlichung** selbst formulieren
  oder rechtlich klären. Bis dahin bleiben die Einträge `internal`.
- `code` kann ein Bereich („242–263“) oder ein Doppelcode („2961/2962“) sein. Groß- und Kleinschreibung zählt
  (Viessmann „b0“, „Cd“). Code und `subCode` zusammen kommen je Datei nur einmal vor.
- Die Fehlercodes stecken nicht in `virtual:content`, sondern werden mit `loadErrorCodes()`
  (`src/modules/errorcodes/load.ts`) nachgeladen. Weitere große Sammlungen: `lazyCollections` in
  `src/content/collections.ts`.
- Die Anleitungen selbst liegen nur lokal in `manuals/` (nicht im Repository).

## Fachmann-Codes (`expert-codes/`, Präfix `expert-code.`)

| Feld   | Inhalt                                                                |
|--------|-----------------------------------------------------------------------|
| `name` | Hersteller bzw. Regelung, z. B. „Brötje WBS“                          |
| `code` | Code oder Rechenweg, z. B. „00 (service), 17 (admin)“                 |

Graue Stellen werden mit Klammern markiert, die in der App entfallen: `[eckige Klammern]` =
**dunkelgrau**, `(runde Klammern)` = **hellgrau**. Z. B. `00 (service)` oder
`[Bsp.:] (1)[9](.0)`. Klammern müssen paarweise stehen und dürfen nicht verschachtelt sein. Echte
Klammern im Text sind daher nicht möglich. Fachmann-Codes dürfen `public` sein und erscheinen dann auch
in der öffentlichen Version. In der App liegen sie im Bereich „Zugriffscodes“ hinter einer PIN-Abfrage. Die
PIN ist nur eine Hürde, kein Schutz: Codes und PINs stehen lesbar im Bundle.

## Rechtliches (`legal/`, Präfix `legal.`)

| Feld       | Inhalt                                                                   |
|------------|--------------------------------------------------------------------------|
| `title`    | Seitentitel, z. B. „Impressum“                                           |
| `sections` | Abschnitte mit optional `heading` (Zwischenüberschrift) und `text`       |

Im `text` trennt eine Leerzeile (`

`) Absätze, `**Wort**` wird fett, ein Absatz, der nur aus
`**…**` besteht, wird Unterüberschrift. Web- und E-Mail-Adressen werden klickbar. HTML wird nie ausgeführt. Die Seiten sind in den Einstellungen unter
„Rechtliches“ verlinkt: `legal.impressum` (`/impressum`), `legal.datenschutz` (`/datenschutz`) und
`legal.haftung` (`/haftung`). Der Haftungshinweis erscheint außerdem beim ersten Besuch als Fenster, das
mit „Verstanden“ bestätigt werden muss. Bei wesentlichen Änderungen `DISCLAIMER_VERSION` in
`src/modules/legal/DisclaimerDialog.tsx` erhöhen, dann wird er erneut abgefragt.
Die Texte liefert der Inhaber. Sie werden nicht erfunden. Bei `verified` ist mindestens ein
Abschnitt Pflicht.

## News-Feeds (`news-feeds/`, Präfix `news-feed.`)

| Feld      | Inhalt                                              |
|-----------|-----------------------------------------------------|
| `name`    | Anbieter, wie er unter jeder Meldung steht          |
| `url`     | Adresse des RSS- oder Atom-Feeds                    |
| `website` | Startseite des Anbieters (Link unter „Quellen“)     |

Die GitHub-Pages-Action ruft die Feeds täglich ab (`npm run news`, schreibt `public/news.json`,
nicht im Repository) und veröffentlicht sie mit der App. Angezeigt werden nur Überschrift, Datum,
Quelle und Link, keine Teaser oder Bilder. Ein nicht erreichbarer Feed wird übersprungen und auf
der News-Seite genannt. Lokal ohne `npm run news` zeigt die Seite „Noch keine News vorhanden“.

## Stoffwerte (`materials/`, Präfix `material.`)

| Feld         | Inhalt                                                                  |
|--------------|-------------------------------------------------------------------------|
| `quantities` | Größen, für die die Werte gelten, z. B. `["Spezifische Wärmekapazität"]` |
| `unit`       | Einheit der Werte (mathjs), leer = ohne Einheit                          |
| `values`     | Werte: `name` (Stoff), optional `note` (Bedingung, z. B. „20 °C“), `value`, optional `unit` und `source`, wenn abweichend |

Neben Stoffwerten passen hier auch gängige Standardwerte hin, z. B. Verlegeabstände der
Fußbodenheizung. Im Formelrechner und in den Tools bekommt jedes Eingabefeld, dessen Name oder `term` einer Größe aus `quantities`
entspricht, rechts einen Pfeil mit diesen Werten zur Auswahl. Der gewählte Wert wird eingetragen
(bei passender Einheit mit dieser Einheit, sonst umgerechnet). Freie Eingabe bleibt möglich. Werte
nur aus belegbaren Quellen übernehmen, keine Spannen in Einzelwerte umdeuten. Ein Test prüft, dass
jeder Wert in jedes passende Formelfeld umgerechnet werden kann.

## Lexikon (`lexicon/`, Präfix `lexicon.`)

| Feld         | Inhalt                                                        |
|--------------|---------------------------------------------------------------|
| `term`       | Begriff, wie er in der Liste erscheint                        |
| `synonyms`   | andere Bezeichnungen, Abkürzungen (werden mit durchsucht)     |
| `categories` | Kategorien, mindestens eine (`heizung`, `hydraulik`, `trinkwasser`, `abwasser`, `kaelte`, `lueftung`, `gas`, `solar`, `msr`, `werkstoffe`, `werkzeuge`, `normen`, `physik`, `einheiten`, `kuerzel`). Ein Begriff darf in mehreren stehen |
| `tags` | Themen-Tags, mindestens einer, wie bei den Tools (`heizung`, `sanitaer`, `trinkwasser`, `abwasser`, `lueftung`, `klima`, `kaelte`, `solar`, `strom`, `kundendienst`, `planung`, `allgemein`). `allgemein` nur, wenn kein Fachgebiet passt. Stehen in der Liste rechts und sind im Lexikon und in der Suche filterbar |
| `definition` | Erklärung als Text. Eine Leerzeile (`\n\n`) beginnt einen neuen Absatz, `**Wort**` wird fett |
| `related`    | IDs verwandter Lexikon-Einträge („Siehe auch“)                |
| `formulas`   | Optional: IDs von Formeln, die mit dem Begriff zu tun haben (Abschnitt „Formeln“) |
| `tools`      | Optional: IDs von Tools, die mit dem Begriff zu tun haben (Abschnitt „Tools“) |
| `converters` | Optional: IDs von Umrechnern, die mit dem Begriff zu tun haben (Abschnitt „Umrechner“), z. B. eine Einheit → Umrechner ihrer Größe |

`formulas` und `tools` nur setzen, wenn der Begriff Ergebnis oder Kern der Formel bzw. des Tools ist, nicht
bei bloßen Eingabegrößen wie Länge oder Zeit. Neue Formeln und Tools hier von Hand eintragen.
`converters` bei Einheiten und Größen setzen, die der Umrechner umrechnet. Verweise auf interne Einträge entfallen
im public-Build automatisch.

**Stil der Erklärung (`definition`):** ganze Sätze in sachlichem, einfachem Deutsch, der Begriff beim ersten
Vorkommen fett. „ist“ statt „beschreibt“/„bezeichnet“, keine Gedankenstriche, keine Floskeln wie „spielt eine
wichtige Rolle“ und keine Schlusssätze, die nur das Gesagte wiederholen.

Datenbestand: Der erste Bestand (724 Einträge) ist `internal` und `draft`. Die Erklärungen sind
eigenständig formulierte Kurzbeschreibungen, Wikipedia diente als Recherche-Einstieg. Das ist keine
fachliche Freigabe: Sicherheits-, Normen-, Rechts- und herstellerspezifische Aussagen vor dem Setzen
auf `verified` gegen Normen, Regeln und Herstellerunterlagen prüfen.

**Wärmepumpen-Tools** (`"kind": "heatPumpBivalence"`): Heizlastgerade des Gebäudes (Norm-Heizlast bei Norm-Außentemperatur,
0 kW an der Heizgrenze) und Heizleistung der Wärmepumpe aus Datenblattpunkten (Eingabe im Tool). Der Schnittpunkt ist der
Bivalenzpunkt. Beispiel: Wärmepumpe: Bivalenzpunkt und Betriebsweise. Felder: `title`, `summary`, `description`, `category`,
`keywords`, `related`, `closingNote` und:

- `sources` und Fundstellen (`ref`) wie bei der Absturzsicherung.
- `inputs`: `heatLoad`, `designOutdoor`, `heatingLimit`, `lowerLimit` (Abschaltpunkt, nur teilparallel), je `label`, `unit`,
  `min`, `max`, `step`, `default`, `text`, optional `ref`.
- `methodText`/`methodRef` (Heizlastgerade und Schnittpunkt), `capacityText`/`capacityRef` (Hinweis zu den Datenblattpunkten).
- `modes`: je `key`, `label`, `text`, `ref`, `secondGenerator`, `heatPumpOffBelow` (`never`, `bivalence`, `lowerLimit`),
  optional `coverage` (`parallel` oder `alternative`: Spalte der Tabelle) und `coverageNote`.
- `coverage`: `title`, `ref`, `rows` je `bivalence`, `powerShare`, `parallel`, `alternative` (Anteile 0–1).
- `typicalRanges`: `text`, `ref`, `rows` je `designOutdoor`, `from` (wärmer), `to` (kälter).
- `infos`: je `title`, `text`, `ref`.
- `problems` (optional, „Problem Helfer“): je `key`, `label`, `text` (Regel laut Quelle), `bivalence` (`up`, `down`
  oder `keep`, wenn die Quelle keine Richtung nennt), `ref`.

Der Build prüft Quellen, Wertebereiche, doppelte Schlüssel und Tabellenzeilen.
