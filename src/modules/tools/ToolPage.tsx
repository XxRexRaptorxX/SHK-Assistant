import { useParams } from 'react-router'
import { modules } from '../../app/modules'
import { BackLink, ContentPage } from '../../components/ContentPage'
import { RichText } from '../../components/RichText'
import { FavoriteButton } from '../../favorites/FavoriteButton'
import { usePageTitle } from '../../lib/usePageTitle'
import { FormulaBody } from '../formulas/FormulaDetailPage'
import { SessionScope } from '../../lib/sessionState'
import { ensureCustomUnits } from '../units/customUnits'
import { valueSourceGroups } from '../materials/materials'
import { ToolLinks } from './ToolLinks'
import { findTool, toolEntries } from './tools'
import {
  relatedTools,
  isCableTool,
  isChoiceTool,
  isClassificationTool,
  isDrainageSizingTool,
  isFallProtectionTool,
  isLoadSecuringTool,
  isHeatingCurveTool,
  isHeatPumpTool,
  isFactorTool,
  isHazmatPointsTool,
  isHeatingCostTool,
  isMaterialListTool,
  isNormFinderTool,
  isPipeMaterialTool,
  isMetalTool,
  isGasSizingTool,
  isCombustionAirTool,
  isFlueTypeTool,
  isPlacementTool,
  isPressureSwitchTool,
  isRadiatorSurveyTool,
  isRefrigerantTool,
  isSensorTool,
  isSequenceTool,
  isSymbolTool,
  isTableTool,
  isValveSurveyTool,
  isFormulaTool,
  isVariantTool,
  isVentilationRiserTool,
  isWireColorTool,
  isWorkHoursTool,
  isWorkSafetyTool,
  isChimneySweepTool,
  isPipeHeatLossTool,
  isExpansionTool,
  isFlueClearanceTool,
  isLpgInspectionTool,
  isPipeCutTool,
  isPipeBendTool,
  isSoundLevelTool,
  isSealantTool,
  type ToolEntry,
} from './schema'
import { SoundLevelLookup } from './SoundLevelLookup'
import { SealantFinder } from './SealantFinder'
import { LpgInspection } from './LpgInspection'
import { PipeCut } from './PipeCut'
import { PipeBend } from './PipeBend'
import { PipeHeatLossComparison } from './PipeHeatLoss'
import { ExpansionCompensation } from './ExpansionCompensation'
import { CableLookup } from './CableLookup'
import { DrainageSizing } from './DrainageSizing'
import { FactorCalculator } from './FactorCalculator'
import { HazmatPoints } from './HazmatPoints'
import { HeatingCostComparison } from './HeatingCostComparison'
import { ChoiceLookup } from './ChoiceLookup'
import { ClassificationLookup } from './ClassificationLookup'
import { MaterialList } from './MaterialList'
import { NormFinder } from './NormFinder'
import { PipeMaterialLookup } from './PipeMaterialLookup'
import { MetalLookup } from './MetalLookup'
import { GasSizing } from './GasSizing'
import { CombustionAirSizing } from './CombustionAirSizing'
import { FlueTypeLookup } from './FlueTypeLookup'
import { PlacementLookup } from './PlacementLookup'
import { PressureSwitchSizing } from './PressureSwitchSizing'
import { RadiatorSurvey } from './RadiatorSurvey'
import { RefrigerantLookup } from './RefrigerantLookup'
import { RiserLookup } from './RiserLookup'
import { SensorLookup } from './SensorLookup'
import { FallProtectionLookup } from './FallProtectionLookup'
import { LoadSecuringLookup } from './LoadSecuringLookup'
import { HeatingCurveSimulator } from './HeatingCurveSimulator'
import { HeatPumpBivalence } from './HeatPumpBivalence'
import { SequenceLookup } from './SequenceLookup'
import { SymbolLookup } from './SymbolLookup'
import { TableLookup } from './TableLookup'
import { TopicTags } from '../../components/TopicTags'
import { HideButton } from '../../hidden/HideButton'
import { ValveSurvey } from './ValveSurvey'
import { VariantCalculator } from './VariantCalculator'
import { WireColorLookup } from './WireColorLookup'
import { WorkHours } from './WorkHours'
import { WorkSafetyLookup } from './WorkSafetyLookup'
import { ChimneySweepFinder } from './ChimneySweepFinder'
import { FlueClearanceLookup } from './FlueClearanceLookup'

const BACK = { to: modules.tools.path, label: modules.tools.title }

ensureCustomUnits()

/** Ein Tool: Skizze, Formel, Legende und Rechner wie bei den Formeln oder eine Nachschlagetabelle. Nachgeladen (mathjs). */
export default function ToolPage({ entries = toolEntries }: { entries?: ToolEntry[] }) {
  const { slug } = useParams()
  const tool = findTool(entries, slug)
  if (!tool) return <ToolNotFound />
  return (
    <ContentPage
      entry={tool}
      title={tool.title}
      back={BACK}
      sourceGroups={
        isExpansionTool(tool)
          ? [{ title: 'Quellen der Werte', sources: tool.sources.map((source) => source.source) }]
          : valueSourceGroups(
              isFormulaTool(tool) ? tool.variables : isVariantTool(tool) ? tool.variants.flatMap((variant) => variant.variables) : [],
            )
      }
      actions={
        <>
          <HideButton id={tool.id} title={tool.title} tags={tool.tags} />
          <FavoriteButton id={tool.id} title={tool.title} />
        </>
      }
      meta={<TopicTags tags={tool.tags} linked />}
    >
      <RichText text={tool.description} />
      {/* Eingaben je Tool bis zum Neustart der App bzw. bis zum nächsten Tag merken; key: bei Toolwechsel neu lesen */}
      <SessionScope key={tool.id} name={`tool:${tool.id}`}>
      {isTableTool(tool) ? (
        <TableLookup tool={tool} />
      ) : isChoiceTool(tool) ? (
        <ChoiceLookup tool={tool} />
      ) : isFactorTool(tool) ? (
        <FactorCalculator tool={tool} />
      ) : isVariantTool(tool) ? (
        <VariantCalculator tool={tool} />
      ) : isSymbolTool(tool) ? (
        <SymbolLookup tool={tool} />
      ) : isSequenceTool(tool) ? (
        <SequenceLookup tool={tool} />
      ) : isCableTool(tool) ? (
        <CableLookup tool={tool} />
      ) : isFlueTypeTool(tool) ? (
        <FlueTypeLookup tool={tool} />
      ) : isWireColorTool(tool) ? (
        <WireColorLookup tool={tool} />
      ) : isNormFinderTool(tool) ? (
        <NormFinder tool={tool} />
      ) : isRefrigerantTool(tool) ? (
        <RefrigerantLookup tool={tool} />
      ) : isFallProtectionTool(tool) ? (
        <FallProtectionLookup tool={tool} />
      ) : isLoadSecuringTool(tool) ? (
        <LoadSecuringLookup tool={tool} />
      ) : isWorkSafetyTool(tool) ? (
        <WorkSafetyLookup tool={tool} entries={entries} />
      ) : isLpgInspectionTool(tool) ? (
        <LpgInspection tool={tool} entries={entries} />
      ) : isPipeCutTool(tool) ? (
        <PipeCut tool={tool} />
      ) : isPipeBendTool(tool) ? (
        <PipeBend tool={tool} />
      ) : isSoundLevelTool(tool) ? (
        <SoundLevelLookup tool={tool} />
      ) : isSealantTool(tool) ? (
        <SealantFinder tool={tool} />
      ) :isChimneySweepTool(tool) ? (
        <ChimneySweepFinder tool={tool} />
      ) : isPipeHeatLossTool(tool) ? (
        <PipeHeatLossComparison tool={tool} />
      ) : isExpansionTool(tool) ? (
        <ExpansionCompensation tool={tool} />
      ) : isFlueClearanceTool(tool) ? (
        <FlueClearanceLookup tool={tool} />
      ) :isHeatingCurveTool(tool) ? (
        <HeatingCurveSimulator tool={tool} />
      ) : isHeatPumpTool(tool) ? (
        <HeatPumpBivalence tool={tool} />
      ) : isSensorTool(tool) ? (
        <SensorLookup tool={tool} />
      ) : isPlacementTool(tool) ? (
        <PlacementLookup tool={tool} />
      ) : isWorkHoursTool(tool) ? (
        <WorkHours closingNote={tool.closingNote} />
      ) : isValveSurveyTool(tool) ? (
        <ValveSurvey tool={tool} />
      ) : isRadiatorSurveyTool(tool) ? (
        <RadiatorSurvey tool={tool} />
      ) : isVentilationRiserTool(tool) ? (
        <RiserLookup tool={tool} />
      ) : isHeatingCostTool(tool) ? (
        <HeatingCostComparison tool={tool} />
      ) : isMaterialListTool(tool) ? (
        <MaterialList tool={tool} />
      ) : isHazmatPointsTool(tool) ? (
        <HazmatPoints tool={tool} />
      ) : isDrainageSizingTool(tool) ? (
        <DrainageSizing tool={tool} />
      ) : isPipeMaterialTool(tool) ? (
        <PipeMaterialLookup tool={tool} />
      ) : isMetalTool(tool) ? (
        <MetalLookup tool={tool} />
      ) : isGasSizingTool(tool) ? (
        <GasSizing tool={tool} />
      ) : isCombustionAirTool(tool) ? (
        <CombustionAirSizing tool={tool} />
      ) :isClassificationTool(tool) ? (
        <ClassificationLookup tool={tool} />
      ) : isPressureSwitchTool(tool) ? (
        <PressureSwitchSizing tool={tool} entries={entries} />
      ) : (
        <FormulaBody formula={tool} />
      )}
      </SessionScope>
      <RelatedTools tool={tool} entries={entries} />
    </ContentPage>
  )
}

/** „Verwandte Tools“ am Seitenende: im Eintrag unter related genannt */
function RelatedTools({ tool, entries }: { tool: ToolEntry; entries: readonly ToolEntry[] }) {
  return <ToolLinks ids={relatedTools(tool)} entries={entries} />
}

function ToolNotFound() {
  usePageTitle('Tool nicht gefunden')
  return (
    <>
      <BackLink to={BACK.to} label={BACK.label} />
      <h1 className="text-2xl font-bold">Tool nicht gefunden</h1>
    </>
  )
}
