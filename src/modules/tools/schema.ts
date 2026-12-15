import { z } from 'zod'
// Wird auch von vite.config.ts geladen: Importe mit Dateiendung .ts.
import { defineCollection, defineEntrySchema } from '../../content/schema/base.ts'
import { topicTagsSchema } from '../../content/schema/topicTags.ts'
import { checkFormulaRequirements, formulaCollection, formulaShape, type FormulaEntry } from '../formulas/schema.ts'
import { checkCableTool, cableToolSchema, type CableTool } from './cableTool.ts'
import { checkCombustionAirTool, combustionAirToolSchema, type CombustionAirTool } from './combustionAirTool.ts'
import { TOOL_ID_PREFIX } from './constants.ts'
import { checkDrainageSizingTool, drainageSizingToolSchema, type DrainageSizingTool } from './drainageSizingTool.ts'
import { checkClassificationTool, classificationToolSchema, type ClassificationTool } from './classificationTool.ts'
import { checkFallProtectionTool, fallProtectionToolSchema, type FallProtectionTool } from './fallProtectionTool.ts'
import { checkLoadSecuringTool, loadSecuringToolSchema, type LoadSecuringTool } from './loadSecuringTool.ts'
import { checkHeatingCurveTool, heatingCurveToolSchema, type HeatingCurveTool } from './heatingCurveTool.ts'
import { checkHeatPumpTool, heatPumpToolSchema, type HeatPumpTool } from './heatPumpTool.ts'
import { checkHeatingCostTool, heatingCostToolSchema, type HeatingCostToolEntry } from './heatingCostTool.ts'
import { checkFactorTool, factorToolSchema, relatedToolsSchema, type FactorTool } from './factorTool.ts'
import { checkHazmatPointsTool, hazmatPointsToolSchema, type HazmatPointsTool } from './hazmatPointsTool.ts'
import { materialListToolSchema, type MaterialListTool } from './materialListTool.ts'
import { checkPipeMaterialTool, pipeMaterialToolSchema, type PipeMaterialTool } from './pipeMaterialTool.ts'
import { checkExpansionTool, expansionReferences, expansionToolSchema, type ExpansionTool } from './expansionTool.ts'
import { checkPipeHeatLossTool, pipeHeatLossFormulaIds, pipeHeatLossToolSchema, type PipeHeatLossTool } from './pipeHeatLossTool.ts'
import { checkMetalTool, metalToolSchema, type MetalTool } from './metalTool.ts'
import { checkGasSizingTool, gasSizingToolSchema, type GasSizingTool } from './gasSizingTool.ts'
import { checkFlueTypeTool, flueTypeToolSchema, type FlueTypeTool } from './flueTypeTool.ts'
import { checkNormFinderTool, normFinderToolSchema, type NormFinderTool } from './normFinderTool.ts'
import { checkPlacementTool, placementToolSchema, type PlacementTool } from './placementTool.ts'
import { checkPressureSwitchTool, pressureSwitchToolSchema, type PressureSwitchTool } from './pressureSwitchTool.ts'
import { checkRefrigerantTool, refrigerantToolSchema, type RefrigerantTool } from './refrigerantTool.ts'
import { checkRadiatorSurveyTool, radiatorSurveyToolSchema, type RadiatorSurveyTool } from './radiatorSurveyTool.ts'
import { checkSensorTool, sensorToolSchema, type SensorTool } from './sensorTool.ts'
import { checkSequenceTool, sequenceToolSchema, type SequenceTool } from './sequenceTool.ts'
import { checkSymbolTool, symbolToolSchema, type SymbolTool } from './symbolTool.ts'
import { checkVentilationRiserTool, ventilationRiserToolSchema, type VentilationRiserTool } from './riserTool.ts'
import { checkValveSurveyTool, valveSurveyToolSchema, type ValveSurveyTool } from './valveSurveyTool.ts'
import { checkVariantTool, variantReferences, variantToolSchema, type VariantTool } from './variantTool.ts'
import { checkWireColorTool, wireColorToolSchema, type WireColorTool } from './wireColorTool.ts'
import { workHoursToolSchema, type WorkHoursTool } from './workHoursTool.ts'
import { checkWorkSafetyTool, workSafetyReferences, workSafetyToolSchema, type WorkSafetyTool } from './workSafetyTool.ts'
import { checkChimneySweepTool, chimneySweepToolSchema, type ChimneySweepTool } from './chimneySweepTool.ts'
import { checkFlueClearanceTool, flueClearanceToolSchema, type FlueClearanceTool } from './flueClearanceTool.ts'
import { checkLpgInspectionTool, lpgInspectionReferences, lpgInspectionToolSchema, type LpgInspectionTool } from './lpgInspectionTool.ts'
import { checkPipeCutTool, pipeCutToolSchema, type PipeCutTool } from './pipeCutTool.ts'
import { checkPipeBendTool, pipeBendToolSchema, type PipeBendTool } from './pipeBendTool.ts'
import { checkSoundLevelTool, soundLevelToolSchema, type SoundLevelTool } from './soundLevelTool.ts'
import { checkSealantTool, sealantToolSchema, type SealantTool } from './sealantTool.ts'

// Tools sind Rechenhelfer für die Praxis. Zwei Arten:
// - Formel-Tools (ohne "kind"): Aufbau und Prüfung wie bei den Formeln.
// - Tabellen-Tools ("kind": "table"): schlagen zu einer Eingabe (z. B. Baujahr) die passenden
//   Zeilen einer Tabelle nach, ohne zu rechnen.
// - Auswahl-Tools ("kind": "choice"): ein oder mehrere Abschnitte, in denen man eine Option antippt
//   (z. B. Thermostatstufe oder Raumart) und deren Werte angezeigt bekommt.
// - Faktor-Tools ("kind": "factor"): Zahl eingeben, Varianten wählen, Ergebnisse = Faktor × Bezugsgröße
//   (siehe factorTool.ts).
// - Varianten-Tools ("kind": "variants"): mehrere Formeln zu einer Aufgabe mit Umschalter (siehe variantTool.ts).
// - Sinnbild-Tools ("kind": "symbols"): Sinnbilder aus Anlagenschemata zum Durchsuchen (siehe symbolTool.ts).
// - Ablauf-Tools ("kind": "sequence"): Programmablauf als Zeitdiagramm mit Stoppuhr und Fehlersuche (siehe sequenceTool.ts).
// - Kabel-Tools ("kind": "cables"): Komponente wählen, Kabelarten mit Eigenschaften sehen (siehe cableTool.ts).
// - Aderfarben-Tools ("kind": "wireColors"): System, Kabeltyp und Aderzahl wählen, Farben mit Nutzung sehen (siehe wireColorTool.ts).
// - Normen-Tools ("kind": "normFinder"): Themenbereiche wählen, zuständige Regelwerke mit Link sehen (siehe normFinderTool.ts).
// - Kältemittel-Tools ("kind": "refrigerantPressure"): Dampfdrucktabelle, Druck ↔ Temperatur (siehe refrigerantTool.ts).
// - Fühler-Tools ("kind": "sensorResistance"): Widerstandstabelle von Temperaturfühlern, Temperatur ↔ Widerstand (siehe sensorTool.ts).
// - Aufstellungs-Tools ("kind": "placement"): Gerät, Aufstellort und Umgebung wählen, Vorgaben des Herstellers sehen (siehe placementTool.ts).
// - Stundenzettel ("kind": "workHours"): Arbeitsstunden je Bauvorhaben notieren und exportieren (siehe workHoursTool.ts).
// - Ventil-Aufmaß ("kind": "valveSurvey"): vorhandene Ventile je Raum zählen, Stückliste für den Tausch (siehe valveSurveyTool.ts).
// - Heizkörper-Aufmaß ("kind": "radiatorSurvey"): Heizkörper je Raum mit Größe, Modell und Thermostat (siehe radiatorSurveyTool.ts).
// - Lüftungsstrang ("kind": "ventilationRiser"): Strangdimension für Einzelraumlüfter aus der Auswahlhilfe (siehe riserTool.ts).
// - Heizkosten-Vergleich ("kind": "heatingCost"): Jahresverbrauch umrechnen, Heizsysteme mit Marktpreisen vergleichen (siehe heatingCostTool.ts).
// - Materialliste ("kind": "materialList"): eigene Artikel mit Menge je Bauvorhaben notieren und abhaken (siehe materialListTool.ts).
// - Gefahrgut-Tools ("kind": "hazmatPoints"): 1000-Punkte-Regel nach ADR 1.1.3.6 für mehrere Güter (siehe hazmatPointsTool.ts).
// - Abwasser-Bemessung ("kind": "drainageSizing"): Gegenstände zählen, Nennweite je Leitungsabschnitt (siehe drainageSizingTool.ts).
// - Rohrwerkstoffe ("kind": "pipeMaterials"): Anlagensystem und Verlegung wählen, Werkstoffe mit Vor- und Nachteilen (siehe pipeMaterialTool.ts).
// - Einstufungs-Tools ("kind": "classification"): Regelwerk, Brennstoff und Menge (z. B. Lagermenge, Nennleistung),
//   Einstufung über/bis zur Grenze und Vorschriften nach Thema, z. B. Brennstofflagerung und Heizraum (siehe classificationTool.ts).
// - Absturzsicherungs-Tools ("kind": "fallProtection"): Arbeitsplatz und Absturzhöhe, ob gesichert werden muss, und
//   Schutzmaßnahmen in der Rangfolge mit Maßen für den Aufbau (siehe fallProtectionTool.ts).
// - Ladungssicherungs-Tools ("kind": "loadSecuring"): Ladegut wählen, Vorgaben, Umsetzung, Zurr- und Hilfsmittel; Kräfte
//   aus Gewicht und Fahrzeugklasse sowie Kippprüfung (siehe loadSecuringTool.ts).
// - Heizkurven-Tools ("kind": "heatingCurve"): Heizkurve mit Neigung, Niveau, Raumsoll, Absenkung, Begrenzung und
//   Heizgrenze simulieren, Wirkung zeigen und die Einstellung zurückrechnen (siehe heatingCurveTool.ts).
// - Metall-Tools ("kind": "metals"): edle und unedle Metalle mit Reinheit, Reaktionen gewählter Paare (siehe metalTool.ts).
// - Wärmepumpen-Tools ("kind": "heatPumpBivalence"): Heizlastgerade und Datenblattleistung, Bivalenzpunkt, Betriebsweise
//   und Deckungsanteil (siehe heatPumpTool.ts).
// - Gasleitungs-Tools ("kind": "gasSizing"): Gasströmungswächter auswählen, Druckverlust der Teilstrecken im
//   Tabellenverfahren nach TRGI 2018 mit den Rechenformeln aus G 617 (siehe gasSizingTool.ts).
// - Abgas-Arten-Tools ("kind": "flueTypes"): Gasgeräte-Arten nach DIN EN 1749, Einbausituation → Art und
//   Art → Einbaukriterien (siehe flueTypeTool.ts).
// - Hochdruckschalter-Tools ("kind": "pressureSwitch"): Einstellwert des Sicherheitsdruckschalters aus PS und Art der
//   Absicherung, Prüfung der Verflüssigungstemperatur mit der Dampfdrucktabelle (siehe pressureSwitchTool.ts).
// - Verbrennungsluft-Tools ("kind": "combustionAir"): Nennleistung und Feuerungsverordnung, Öffnung ins Freie,
//   Volumenstrom bzw. Rauminhalt im Verbrennungsluftverbund ausrechnen und prüfen (siehe combustionAirTool.ts).
// - Arbeitsschutz-Tools ("kind": "workSafety"): Tätigkeiten wählen, Schutzausrüstung, Prüfliste vor Arbeitsbeginn und
//   Vorgaben je Tätigkeit mit Fundstelle; Fragen blenden bedingte Vorgaben ein oder aus (siehe workSafetyTool.ts).
// - Wärmeverlust-Tools ("kind": "pipeHeatLoss"): Rohrleitung ungedämmt gegen mehrere Dämmstärken (siehe pipeHeatLossTool.ts).
// - Bezirksschornsteinfeger-Tools ("kind": "chimneySweepFinder"): Adresse oder GPS, Links zu den Suchportalen des
//   Bundeslands mit übergebener Adresse (siehe chimneySweepTool.ts).
// - Abstands-Tools ("kind": "flueClearances"): Feuerstätte bzw. Abgasanlage und angrenzendes Bauteil wählen, Abstände
//   aus dem Regelwerk mit Bedingung und Fundstelle; Filter nach Abgastemperatur (siehe flueClearanceTool.ts).
// - Flüssiggasprüfungs-Tools ("kind": "lpgInspection"): Regelwerk, Prüfanlass und eingebaute Bauteile wählen; Prüfablauf
//   zum Abhaken, Vorgaben je Bauteil und Bestandsschutz für Altanlagen mit Fundstelle (siehe lpgInspectionTool.ts).
// - Zuschnitt-Tools ("kind": "pipeCut"): Rohrsystem, Abmessung, Fittings an beiden Enden und Mittenmaß wählen; Rohrlänge
//   aus den Z-Maßen der Herstellertabellen (siehe pipeCutTool.ts).
// - Biege-Tools ("kind": "pipeBend"): Biegegerät, Rohr-Ø, Winkel und Messbezug wählen, Schenkellänge eingeben; Anlegemaß
//   bzw. Biegepunkt = L1 − Rückmaß und Gesamtlänge aus den Biegetabellen des Herstellers (siehe pipeBendTool.ts).
// - Lautstärke-Tools ("kind": "soundLevel"): Schallpegel in eine Lärmskala einordnen, Höchstwerte je Anwendung
//   im Dropdown wählen (siehe soundLevelTool.ts).
// - Dichtstoff-Tools ("kind": "sealantFinder"): Anforderungen antippen und Temperatur eingeben, passende Dichtstoffe
//   und Kleber eines Herstellers mit Bezeichnung (z. B. RECA S 18) sehen (siehe sealantTool.ts).

const formulaToolSchema = defineEntrySchema({
  ...formulaShape,
  /** Ein Satz für die Tool-Übersicht und die Suche: was das Tool leistet */
  summary: z.string().trim().min(1),
  tags: topicTagsSchema,
  kind: z.undefined().optional(),
}).superRefine(checkFormulaRequirements)

const tableColumnSchema = z.strictObject({
  /** Schlüssel der Spalte in rows[].values, z. B. "heizlast" */
  key: z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'key: Kleinbuchstabe, dann Buchstaben/Ziffern'),
  name: z.string().trim().min(1),
  /** Formelzeichen, z. B. "q" */
  label: z.string().trim().min(1).optional(),
  /** Lexikon-Begriff für die Verlinkung */
  term: z.string().trim().min(1).optional(),
  /** Einheit zur Anzeige, z. B. "W/m²" */
  unit: z.string().trim().default(''),
  /** Nur Auswahl-Tools: Zwischenüberschrift, unter der die Spalte im Ergebnis steht, z. B. „Bewegungsfläche“ */
  group: z.string().trim().min(1).optional(),
  /** Nur Auswahl-Tools: Bezeichnung nur für Screenreader, der Wert steht dann links (z. B. allein im Block) */
  hideName: z.boolean().optional(),
  /** Nur Auswahl-Tools: Wert links, die Bezeichnung dahinter (z. B. „90 × 75 cm davor“) */
  valueFirst: z.boolean().optional(),
  /** Nur Auswahl-Tools: Höhe über Fertigfußboden; mit Fußbodenaufbau zusätzlich über Rohfußboden angezeigt */
  floorHeight: z.boolean().optional(),
  /** Nur Auswahl-Tools: Zwischenüberschrift innerhalb des Blocks, ab dieser Spalte, z. B. „Anforderungen Elektroinstallation“ */
  subheading: z.string().trim().min(1).optional(),
})

const tableRowSchema = z.strictObject({
  /** Anzeige des Bereichs, z. B. "1920 – 1969" */
  label: z.string().trim().min(1),
  /** Bereich der Eingabe, Grenzen einschließlich; fehlt eine Grenze, ist der Bereich dort offen */
  from: z.number().optional(),
  to: z.number().optional(),
  /** Zusatz, z. B. „EnEV 2002“ */
  note: z.string().trim().default(''),
  /** Werte je Spalte als Text, z. B. "ca. 105" oder "43–45" */
  values: z.record(z.string(), z.string().trim().min(1)),
})

const tableToolSchema = defineEntrySchema({
  kind: z.literal('table'),
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  tags: topicTagsSchema,
  description: z.string().trim().min(1),
  category: z.string().trim().default(''),
  subcategory: z.string().trim().min(1).optional(),
  /** Die eine Eingabe, nach der nachgeschlagen wird */
  input: z.strictObject({
    name: z.string().trim().min(1),
    unit: z.string().trim().default(''),
    min: z.number().optional(),
    max: z.number().optional(),
  }),
  columns: z.array(tableColumnSchema).min(1),
  rows: z.array(tableRowSchema).min(1),
})

const choiceOptionSchema = z.strictObject({
  /** Beschriftung der Schaltfläche, z. B. "3" oder "Bad" */
  label: z.string().trim().min(1),
  /** Zusatz, z. B. „Frostschutz“ */
  note: z.string().trim().default(''),
  /** Werte je Spalte als Text, z. B. "ca. 20"; fehlt eine Spalte, wird sie bei dieser Option nicht angezeigt */
  values: z.record(z.string(), z.string().trim().min(1)),
  /** Skizze aus content/figures, z. B. "figure.fallleitung-umlenkung-10m"; steht über den Werten */
  figure: z.string().startsWith('figure.').optional(),
  /** Skizzen direkt unter einem Wert: Spalten-key → Skizze, z. B. der Nennweitenwechsel */
  valueFigures: z.record(z.string(), z.string().startsWith('figure.')).default({}),
})

const key = z.string().regex(/^[a-z][a-zA-Z0-9]*$/, 'key: Kleinbuchstabe, dann Buchstaben/Ziffern')

/** Auswahlleiste über allen Abschnitten, z. B. Standard / barrierefrei; sie blendet Abschnitte ein und aus */
const choiceBarSchema = z.strictObject({
  key,
  /** Was gewählt wird, z. B. „Ausführung“ */
  name: z.string().trim().min(1),
  /** Nur zeigen, wenn eine Leiste davor so steht: Leisten-key → Options-key */
  when: z.record(z.string(), z.string()).default({}),
  options: z
    .array(
      z.strictObject({
        key,
        label: z.string().trim().min(1),
        /** Zweite, kleine Zeile in der Leiste, z. B. „DIN 18040-2 (R)“ */
        note: z.string().trim().default(''),
      }),
    )
    .min(2),
})

const choiceSectionSchema = z.strictObject({
  title: z.string().trim().min(1),
  /** Nur anzeigen, wenn die Leisten so stehen: Leisten-key → Options-key; fehlt eine Leiste, gilt jede Option */
  when: z.record(z.string(), z.string()).default({}),
  /** Was ausgewählt wird, z. B. „Einstellung“ */
  inputName: z.string().trim().min(1),
  /** "scale": Stufen nebeneinander in einer Leiste (kurze Beschriftungen); "dropdown": Auswahlliste */
  display: z.enum(['scale', 'dropdown']).default('dropdown'),
  columns: z.array(tableColumnSchema).min(1),
  /** Legende je Gruppe, grau rechts neben der Überschrift des Blocks, z. B. „(Breite × Tiefe)“ */
  groupNotes: z.record(z.string(), z.string().trim().min(1)).default({}),
  /** Bezeichnung immer über dem Wert statt daneben, für Abschnitte mit Text statt kurzer Zahlen */
  stacked: z.boolean().optional(),
  options: z.array(choiceOptionSchema).min(1),
})

const choiceToolSchema = defineEntrySchema({
  kind: z.literal('choice'),
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  tags: topicTagsSchema,
  description: z.string().trim().min(1),
  category: z.string().trim().default(''),
  subcategory: z.string().trim().min(1).optional(),
  /**
   * Optionales Eingabefeld ganz oben, z. B. Fußbodenaufbau: Ist es ausgefüllt, zeigen Spalten mit
   * floorHeight beide Höhen nebeneinander (Bezug ohne und mit Aufbau)
   */
  floorBuildUp: z
    .strictObject({
      name: z.string().trim().min(1),
      unit: z.string().trim().min(1),
      hint: z.string().trim().default(''),
      /** Spaltenkopf der eingetragenen Höhen, z. B. „OKFF“ */
      baseLabel: z.string().trim().min(1),
      /** Spaltenkopf der Höhen einschließlich Aufbau, z. B. „OKRFB“ */
      raisedLabel: z.string().trim().min(1),
    })
    .optional(),
  related: relatedToolsSchema,
  /** Optionale Auswahlleisten ganz oben, untereinander; jeweils die erste Option ist vorausgewählt */
  bars: z.array(choiceBarSchema).default([]),
  sections: z.array(choiceSectionSchema).min(1),
})

export const toolEntrySchema = z.discriminatedUnion('kind', [
  formulaToolSchema,
  tableToolSchema,
  choiceToolSchema,
  factorToolSchema,
  variantToolSchema,
  symbolToolSchema,
  sequenceToolSchema,
  cableToolSchema,
  wireColorToolSchema,
  normFinderToolSchema,
  refrigerantToolSchema,
  sensorToolSchema,
  placementToolSchema,
  workHoursToolSchema,
  valveSurveyToolSchema,
  radiatorSurveyToolSchema,
  ventilationRiserToolSchema,
  heatingCostToolSchema,
  materialListToolSchema,
  hazmatPointsToolSchema,
  drainageSizingToolSchema,
  pipeMaterialToolSchema,
  classificationToolSchema,
  fallProtectionToolSchema,
  loadSecuringToolSchema,
  heatingCurveToolSchema,
  heatPumpToolSchema,
  metalToolSchema,
  gasSizingToolSchema,
  flueTypeToolSchema,
  pressureSwitchToolSchema,
  combustionAirToolSchema,
  workSafetyToolSchema,
  chimneySweepToolSchema,
  pipeHeatLossToolSchema,
  expansionToolSchema,
  flueClearanceToolSchema,
  lpgInspectionToolSchema,
  pipeCutToolSchema,
  pipeBendToolSchema,
  soundLevelToolSchema,
  sealantToolSchema,
])

export type FormulaTool = z.output<typeof formulaToolSchema>
export type TableTool = z.output<typeof tableToolSchema>
export type TableRow = z.output<typeof tableRowSchema>
export type ChoiceTool = z.output<typeof choiceToolSchema>
export type ChoiceSection = z.output<typeof choiceSectionSchema>
export type ToolEntry =
  | FormulaTool
  | TableTool
  | ChoiceTool
  | FactorTool
  | VariantTool
  | SymbolTool
  | SequenceTool
  | CableTool
  | WireColorTool
  | NormFinderTool
  | RefrigerantTool
  | SensorTool
  | PlacementTool
  | WorkHoursTool
  | ValveSurveyTool
  | RadiatorSurveyTool
  | VentilationRiserTool
  | HeatingCostToolEntry
  | MaterialListTool
  | HazmatPointsTool
  | DrainageSizingTool
  | PipeMaterialTool
  | ClassificationTool
  | FallProtectionTool
  | LoadSecuringTool
  | HeatingCurveTool
  | HeatPumpTool
  | MetalTool
  | GasSizingTool
  | FlueTypeTool
  | PressureSwitchTool
  | CombustionAirTool
  | WorkSafetyTool
  | ChimneySweepTool
  | PipeHeatLossTool
  | ExpansionTool
  | FlueClearanceTool
  | LpgInspectionTool
  | PipeCutTool
  | PipeBendTool
  | SoundLevelTool
  | SealantTool
export type { ExpansionTool, FlueClearanceTool, LpgInspectionTool, PipeBendTool, PipeCutTool, PipeHeatLossTool, SealantTool, SoundLevelTool }
export type { ChimneySweepTool, CombustionAirTool, FlueTypeTool, GasSizingTool, HeatingCurveTool, HeatPumpTool, MetalTool, PressureSwitchTool, WorkSafetyTool }
export type { CableTool, DrainageSizingTool, ClassificationTool, FallProtectionTool, FactorTool, LoadSecuringTool, HazmatPointsTool, HeatingCostToolEntry, MaterialListTool, NormFinderTool, PipeMaterialTool, PlacementTool, RadiatorSurveyTool, RefrigerantTool, SensorTool, SequenceTool, SymbolTool, ValveSurveyTool, VariantTool, VentilationRiserTool, WireColorTool, WorkHoursTool }

export const isTableTool = (entry: ToolEntry): entry is TableTool => entry.kind === 'table'
export const isChoiceTool = (entry: ToolEntry): entry is ChoiceTool => entry.kind === 'choice'

/** Verweise auf passende Tools (bisher bei Auswahl- und Faktor-Tools) */
export const relatedTools = (entry: ToolEntry): string[] =>
  entry.kind === 'choice' ||
  entry.kind === 'factor' ||
  entry.kind === 'drainageSizing' ||
  entry.kind === 'pipeMaterials' ||
  entry.kind === 'metals' ||
  entry.kind === 'gasSizing' ||
  entry.kind === 'flueTypes' ||
  entry.kind === 'classification' ||
  entry.kind === 'heatPumpBivalence' ||
  entry.kind === 'pressureSwitch' ||
  entry.kind === 'combustionAir' ||
  entry.kind === 'workSafety' ||
  entry.kind === 'heatingCurve' ||
  entry.kind === 'pipeHeatLoss' ||
  entry.kind === 'expansion' ||
  entry.kind === 'flueClearances' ||
  entry.kind === 'lpgInspection' ||
  entry.kind === 'pipeCut' ||
  entry.kind === 'pipeBend' ||
  entry.kind === 'soundLevel' ||
  entry.kind === 'sealantFinder'
    ? entry.related
    : []
export const isFactorTool = (entry: ToolEntry): entry is FactorTool => entry.kind === 'factor'
export const isVariantTool = (entry: ToolEntry): entry is VariantTool => entry.kind === 'variants'
export const isSymbolTool = (entry: ToolEntry): entry is SymbolTool => entry.kind === 'symbols'
export const isSequenceTool = (entry: ToolEntry): entry is SequenceTool => entry.kind === 'sequence'
export const isCableTool = (entry: ToolEntry): entry is CableTool => entry.kind === 'cables'
export const isWireColorTool = (entry: ToolEntry): entry is WireColorTool => entry.kind === 'wireColors'
export const isNormFinderTool = (entry: ToolEntry): entry is NormFinderTool => entry.kind === 'normFinder'
export const isRefrigerantTool = (entry: ToolEntry): entry is RefrigerantTool => entry.kind === 'refrigerantPressure'
export const isSensorTool = (entry: ToolEntry): entry is SensorTool => entry.kind === 'sensorResistance'
export const isFallProtectionTool = (entry: ToolEntry): entry is FallProtectionTool => entry.kind === 'fallProtection'
export const isLoadSecuringTool = (entry: ToolEntry): entry is LoadSecuringTool => entry.kind === 'loadSecuring'
export const isHeatPumpTool = (entry: ToolEntry): entry is HeatPumpTool => entry.kind === 'heatPumpBivalence'
export const isHeatingCurveTool = (entry: ToolEntry): entry is HeatingCurveTool => entry.kind === 'heatingCurve'
export const isPlacementTool = (entry: ToolEntry): entry is PlacementTool => entry.kind === 'placement'
export const isWorkHoursTool = (entry: ToolEntry): entry is WorkHoursTool => entry.kind === 'workHours'
export const isValveSurveyTool = (entry: ToolEntry): entry is ValveSurveyTool => entry.kind === 'valveSurvey'
export const isRadiatorSurveyTool = (entry: ToolEntry): entry is RadiatorSurveyTool => entry.kind === 'radiatorSurvey'
export const isVentilationRiserTool = (entry: ToolEntry): entry is VentilationRiserTool => entry.kind === 'ventilationRiser'
export const isHeatingCostTool = (entry: ToolEntry): entry is HeatingCostToolEntry => entry.kind === 'heatingCost'
export const isMaterialListTool = (entry: ToolEntry): entry is MaterialListTool => entry.kind === 'materialList'
export const isHazmatPointsTool = (entry: ToolEntry): entry is HazmatPointsTool => entry.kind === 'hazmatPoints'
export const isDrainageSizingTool = (entry: ToolEntry): entry is DrainageSizingTool => entry.kind === 'drainageSizing'
export const isPipeMaterialTool = (entry: ToolEntry): entry is PipeMaterialTool => entry.kind === 'pipeMaterials'
export const isMetalTool = (entry: ToolEntry): entry is MetalTool => entry.kind === 'metals'
export const isGasSizingTool = (entry: ToolEntry): entry is GasSizingTool => entry.kind === 'gasSizing'
export const isFlueTypeTool = (entry: ToolEntry): entry is FlueTypeTool => entry.kind === 'flueTypes'
export const isPressureSwitchTool = (entry: ToolEntry): entry is PressureSwitchTool => entry.kind === 'pressureSwitch'
export const isCombustionAirTool = (entry: ToolEntry): entry is CombustionAirTool => entry.kind === 'combustionAir'
export const isWorkSafetyTool = (entry: ToolEntry): entry is WorkSafetyTool => entry.kind === 'workSafety'
export const isChimneySweepTool = (entry: ToolEntry): entry is ChimneySweepTool => entry.kind === 'chimneySweepFinder'
export const isExpansionTool = (entry: ToolEntry): entry is ExpansionTool => entry.kind === 'expansion'
export const isPipeHeatLossTool = (entry: ToolEntry): entry is PipeHeatLossTool => entry.kind === 'pipeHeatLoss'
export const isFlueClearanceTool = (entry: ToolEntry): entry is FlueClearanceTool => entry.kind === 'flueClearances'
export const isLpgInspectionTool = (entry: ToolEntry): entry is LpgInspectionTool => entry.kind === 'lpgInspection'
export const isPipeCutTool = (entry: ToolEntry): entry is PipeCutTool => entry.kind === 'pipeCut'
export const isPipeBendTool = (entry: ToolEntry): entry is PipeBendTool => entry.kind === 'pipeBend'
export const isSoundLevelTool = (entry: ToolEntry): entry is SoundLevelTool => entry.kind === 'soundLevel'
export const isSealantTool = (entry: ToolEntry): entry is SealantTool => entry.kind === 'sealantFinder'
export const isClassificationTool =(entry: ToolEntry): entry is ClassificationTool => entry.kind === 'classification'
export const isFormulaTool =(entry: ToolEntry): entry is FormulaTool => entry.kind === undefined

/** Fehlende oder unbekannte Spalten in den Werten einer Zeile bzw. Option */
function checkValues(where: string, keys: string[], values: Record<string, string>, allowMissing = false): string[] {
  const missing = allowMissing ? [] : keys.filter((key) => !(key in values))
  const unknown = Object.keys(values).filter((key) => !keys.includes(key))
  return [
    ...(missing.length > 0 ? [`${where}: Wert fehlt für ${missing.join(', ')}`] : []),
    ...(unknown.length > 0 ? [`${where}: unbekannte Spalte ${unknown.join(', ')}`] : []),
  ]
}

export function checkTableTool(entry: TableTool): string[] {
  const issues: string[] = []
  const keys = entry.columns.map((column) => column.key)
  if (new Set(keys).size !== keys.length) issues.push('columns: key doppelt vergeben')
  entry.rows.forEach((row, index) => {
    const where = `rows[${index}] (${row.label})`
    if (row.from === undefined && row.to === undefined) issues.push(`${where}: from oder to fehlt`)
    if (row.from !== undefined && row.to !== undefined && row.from > row.to) issues.push(`${where}: from ist größer als to`)
    issues.push(...checkValues(where, keys, row.values))
  })
  return issues
}

const matchesBars = (when: Record<string, string>, selection: Record<string, string>) =>
  Object.entries(when).every(([bar, option]) => selection[bar] === option)

/** Abschnitt passt zur Stellung der Leisten */
export function sectionVisible(section: ChoiceSection, selection: Record<string, string>): boolean {
  return matchesBars(section.when, selection)
}

/** Leisten, die bei dieser Stellung zu sehen sind (eine Leiste mit when nur, wenn die früheren Leisten so stehen) */
export function visibleBars(entry: ChoiceTool, selection: Record<string, string>): ChoiceTool['bars'] {
  return entry.bars.filter((bar) => matchesBars(bar.when, selection))
}

/** Stellung ohne die ausgeblendeten Leisten, damit deren alte Wahl keine Abschnitte einblendet */
export function activeBarSelection(entry: ChoiceTool, selection: Record<string, string>): Record<string, string> {
  const active: Record<string, string> = {}
  for (const bar of entry.bars) {
    if (matchesBars(bar.when, active) && selection[bar.key] !== undefined) active[bar.key] = selection[bar.key]!
  }
  return active
}

/** Vorauswahl der Leisten: jeweils die erste Option */
export function defaultBarSelection(entry: ChoiceTool): Record<string, string> {
  return Object.fromEntries(entry.bars.map((bar) => [bar.key, bar.options[0]!.key]))
}

/** Jede mögliche Stellung der sichtbaren Leisten */
function allBarSelections(entry: ChoiceTool): Record<string, string>[] {
  return entry.bars.reduce<Record<string, string>[]>(
    (combinations, bar) =>
      combinations.flatMap((combination) =>
        matchesBars(bar.when, combination)
          ? bar.options.map((option) => ({ ...combination, [bar.key]: option.key }))
          : [combination],
      ),
    [{}],
  )
}

/** Skizzen der Optionen (ids aus content/figures) */
export const choiceFigures = (entry: ChoiceTool): string[] =>
  entry.sections.flatMap((section) =>
    section.options.flatMap((option) => [...(option.figure ? [option.figure] : []), ...Object.values(option.valueFigures)]),
  )

export function checkChoiceTool(entry: ChoiceTool): string[] {
  const issues: string[] = []
  const barKeys = entry.bars.map((bar) => bar.key)
  if (new Set(barKeys).size !== barKeys.length) issues.push('bars: key doppelt vergeben')
  entry.bars.forEach((bar, index) => {
    const optionKeys = bar.options.map((option) => option.key)
    if (new Set(optionKeys).size !== optionKeys.length) issues.push(`bars (${bar.key}): Options-key doppelt vergeben`)
    // when darf nur auf Leisten davor verweisen, sonst hängt die Sichtbarkeit von der Reihenfolge ab
    for (const [barKey, optionKey] of Object.entries(bar.when)) {
      const earlier = entry.bars.slice(0, index).find((candidate) => candidate.key === barKey)
      if (!earlier) issues.push(`bars (${bar.key}): when verweist auf keine Leiste davor ("${barKey}")`)
      else if (!earlier.options.some((option) => option.key === optionKey)) {
        issues.push(`bars (${bar.key}): unbekannte Option "${optionKey}" bei "${barKey}"`)
      }
    }
  })
  for (const selection of allBarSelections(entry)) {
    if (!entry.sections.some((section) => sectionVisible(section, selection))) {
      issues.push(`bars: kein Abschnitt für ${Object.values(selection).join(' + ')}`)
    }
  }
  entry.sections.forEach((section, sectionIndex) => {
    const where = `sections[${sectionIndex}] (${section.title})`
    for (const [barKey, optionKey] of Object.entries(section.when)) {
      const bar = entry.bars.find((candidate) => candidate.key === barKey)
      if (!bar) issues.push(`${where}: unbekannte Leiste "${barKey}"`)
      else if (!bar.options.some((option) => option.key === optionKey)) {
        issues.push(`${where}: unbekannte Option "${optionKey}" bei "${barKey}"`)
      }
    }
    const keys = section.columns.map((column) => column.key)
    if (new Set(keys).size !== keys.length) issues.push(`${where}: columns: key doppelt vergeben`)
    const labels = section.options.map((option) => option.label)
    if (new Set(labels).size !== labels.length) issues.push(`${where}: label doppelt vergeben`)
    const groups = new Set(section.columns.map((column) => column.group))
    for (const group of Object.keys(section.groupNotes)) {
      if (!groups.has(group)) issues.push(`${where}: groupNotes: unbekannte Gruppe "${group}"`)
    }
    section.options.forEach((option, index) => {
      // Fehlt eine Spalte, gibt es den Wert bei dieser Option nicht (Zeile wird nicht angezeigt)
      issues.push(...checkValues(`${where}, options[${index}] (${option.label})`, keys, option.values, true))
      if (Object.keys(option.values).length === 0) issues.push(`${where}, options[${index}] (${option.label}): keine Werte`)
      for (const column of Object.keys(option.valueFigures)) {
        if (!(column in option.values)) issues.push(`${where}, options[${index}] (${option.label}): valueFigures ohne Wert "${column}"`)
      }
    })
  })
  return issues
}

export const toolCollection = defineCollection({
  dir: 'tools',
  idPrefix: TOOL_ID_PREFIX,
  schema: toolEntrySchema,
  check: (entry) =>
    isTableTool(entry)
      ? checkTableTool(entry)
      : isChoiceTool(entry)
        ? checkChoiceTool(entry)
        : isFactorTool(entry)
          ? checkFactorTool(entry)
          : isVariantTool(entry)
            ? checkVariantTool(entry)
            : isSymbolTool(entry)
              ? checkSymbolTool(entry)
              : isSequenceTool(entry)
                ? checkSequenceTool(entry)
                : isCableTool(entry)
                  ? checkCableTool(entry)
                  : isWireColorTool(entry)
                    ? checkWireColorTool(entry)
                    : isNormFinderTool(entry)
                      ? checkNormFinderTool(entry)
                      : isRefrigerantTool(entry)
                        ? checkRefrigerantTool(entry)
                        : isSensorTool(entry)
                          ? checkSensorTool(entry)
                        : isPlacementTool(entry)
                          ? checkPlacementTool(entry)
                          : isWorkHoursTool(entry) || isMaterialListTool(entry)
                            ? []
                            : isValveSurveyTool(entry)
                              ? checkValveSurveyTool(entry)
                              : isRadiatorSurveyTool(entry)
                                ? checkRadiatorSurveyTool(entry)
                                : isVentilationRiserTool(entry)
                                  ? checkVentilationRiserTool(entry)
                                  : isHeatingCostTool(entry)
                                    ? checkHeatingCostTool(entry)
                                    : isHazmatPointsTool(entry)
                                      ? checkHazmatPointsTool(entry)
                                      : isDrainageSizingTool(entry)
                                        ? checkDrainageSizingTool(entry)
                                        : isPipeMaterialTool(entry)
                                          ? checkPipeMaterialTool(entry)
                                          : isClassificationTool(entry)
                                            ? checkClassificationTool(entry)
                                            : isFallProtectionTool(entry)
                                              ? checkFallProtectionTool(entry)
                                              : isLoadSecuringTool(entry)
                                                ? checkLoadSecuringTool(entry)
                                                : isHeatPumpTool(entry)
                                                  ? checkHeatPumpTool(entry)
                                                : isMetalTool(entry)
                                                  ? checkMetalTool(entry)
                                                : isGasSizingTool(entry)
                                                  ? checkGasSizingTool(entry)
                                                : isFlueTypeTool(entry)
                                                  ? checkFlueTypeTool(entry)
                                                : isHeatingCurveTool(entry)
                                                  ? checkHeatingCurveTool(entry)
                                                : isPressureSwitchTool(entry)
                                                  ? checkPressureSwitchTool(entry)
                                                : isCombustionAirTool(entry)
                                                  ? checkCombustionAirTool(entry)
                                                : isWorkSafetyTool(entry)
                                                  ? checkWorkSafetyTool(entry)
                                                : isChimneySweepTool(entry)
                                                  ? checkChimneySweepTool(entry)
                                                : isPipeHeatLossTool(entry)
                                                  ? checkPipeHeatLossTool(entry)
                                                : isExpansionTool(entry)
                                                  ? checkExpansionTool(entry)
                                                : isFlueClearanceTool(entry)
                                                  ? checkFlueClearanceTool(entry)
                                                : isLpgInspectionTool(entry)
                                                  ? checkLpgInspectionTool(entry)
                                                : isPipeCutTool(entry)
                                                  ? checkPipeCutTool(entry)
                                                : isPipeBendTool(entry)
                                                  ? checkPipeBendTool(entry)
                                                : isSoundLevelTool(entry)
                                                  ? checkSoundLevelTool(entry)
                                                : isSealantTool(entry)
                                                  ? checkSealantTool(entry)
                                                : formulaCollection.check!(entry as FormulaEntry),
  references: (entry) => [
    ...relatedTools(entry),
    ...(isChoiceTool(entry) ? choiceFigures(entry) : []),
    ...(isFactorTool(entry) && entry.figure ? [entry.figure] : []),
    ...(isFactorTool(entry) && entry.guideFigure ? [entry.guideFigure] : []),
    ...(isWorkSafetyTool(entry) ? workSafetyReferences(entry) : []),
    ...(isLpgInspectionTool(entry) ? lpgInspectionReferences(entry) : []),
    ...(isPipeHeatLossTool(entry) ? pipeHeatLossFormulaIds(entry) : []),
    ...(isExpansionTool(entry) ? expansionReferences(entry) : []),
    ...(isFormulaTool(entry)
      ? formulaCollection.references!(entry as FormulaEntry)
      : isVariantTool(entry)
        ? variantReferences(entry)
        : isVentilationRiserTool(entry)
          ? [entry.velocityFormula]
          : isHeatingCostTool(entry)
            ? [entry.heatingValues]
            : isPressureSwitchTool(entry)
              ? [entry.pressureTable]
              : []),
  ],
})
