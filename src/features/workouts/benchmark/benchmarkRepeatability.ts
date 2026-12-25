import { BenchmarkCampaignPlanV1, validateBenchmarkCampaignResults } from './benchmarkCampaign'
import { evaluateShotBenchmark, GroundTruthShot } from './shotBenchmarkMetrics'

export interface BenchmarkRepeatabilityReportV1 {
  schemaVersion: '1.0'
  campaignId: string
  benchmarkId: string
  toleranceMs: number
  configurations: Array<{
    configurationId: string
    modelName: string
    modelVersion: string
    delegate: string
    thresholdProfile: string
    repetitions: number
    baselineRunId: string
    comparisons: Array<{
      runId: string
      repetition: number
      clipCount: number
      clipsWithEqualCount: number
      countAgreementRate: number
      meanAbsoluteCountDelta: number
      matchedEvents: number
      unmatchedBaselineEvents: number
      unmatchedComparedEvents: number
      meanAbsoluteTimestampDriftMs: number | null
      outcomeComparableSamples: number
      outcomeAgreementRate: number | null
    }>
  }>
}

/**
 * Measures run-to-run stability within each exact configuration.
 * Repetition 1 is the reference; each later repetition is compared on the
 * identical manifest clip set using one-to-one temporal event matching.
 */
export const buildBenchmarkRepeatabilityReport = (
  plan: BenchmarkCampaignPlanV1,
  resultsInput: Parameters<typeof validateBenchmarkCampaignResults>[1],
  toleranceMs = 1000,
): BenchmarkRepeatabilityReportV1 => {
  if (!Number.isFinite(toleranceMs) || toleranceMs < 0) {
    throw new Error('toleranceMs must be a finite non-negative number')
  }
  const results = validateBenchmarkCampaignResults(plan, resultsInput)
  const resultById = new Map(results.map((result) => [result.runId, result]))
  const configurations = plan.configurations.map((configuration) => {
    const planned = plan.plannedRuns
      .filter((run) => run.configurationId === configuration.configurationId)
      .sort((a, b) => a.repetition - b.repetition)
    const baseline = planned.find((run) => run.repetition === 1)
    if (!baseline) throw new Error(`Missing baseline repetition for ${configuration.configurationId}`)
    const baselineResult = resultById.get(baseline.runId)
    if (!baselineResult) throw new Error(`Missing baseline result: ${baseline.runId}`)

    const comparisons = planned.filter((run) => run.repetition > 1).map((run) => {
      const compared = resultById.get(run.runId)
      if (!compared) throw new Error(`Missing comparison result: ${run.runId}`)
      let clipsWithEqualCount = 0
      let absoluteCountDeltaTotal = 0
      let matchedEvents = 0
      let unmatchedBaselineEvents = 0
      let unmatchedComparedEvents = 0
      let timestampDriftTotal = 0
      let outcomeComparableSamples = 0
      let outcomeAgreements = 0

      plan.clipIds.forEach((clipId) => {
        const baselineEvents = baselineResult.predictions.filter((item) => item.clipId === clipId)
        const comparedEvents = compared.predictions.filter((item) => item.clipId === clipId)
        const groundTruth: GroundTruthShot[] = baselineEvents.map((item) => ({
          clipId,
          attemptId: item.eventId,
          timestampMs: item.timestampMs,
          outcome: item.outcome ?? 'UNCERTAIN',
        }))
        const report = evaluateShotBenchmark(
          groundTruth,
          comparedEvents.filter((item) => item.clipId === clipId),
          toleranceMs,
        )
        const clip = report.count.clips[0]
        const baselineCount = baselineEvents.length
        const comparedCount = comparedEvents.length
        if (baselineCount === comparedCount) clipsWithEqualCount += 1
        absoluteCountDeltaTotal += Math.abs(baselineCount - comparedCount)
        matchedEvents += clip?.truePositives ?? 0
        unmatchedBaselineEvents += clip?.falseNegatives ?? 0
        unmatchedComparedEvents += clip?.falsePositives ?? 0
        clip?.matches.forEach((match) => {
          timestampDriftTotal += match.deltaMs
          if (match.groundTruthOutcome !== 'UNCERTAIN' && match.predictedOutcome !== 'UNCERTAIN') {
            outcomeComparableSamples += 1
            if (match.groundTruthOutcome === match.predictedOutcome) outcomeAgreements += 1
          }
        })
      })

      return {
        runId: run.runId,
        repetition: run.repetition,
        clipCount: plan.clipIds.length,
        clipsWithEqualCount,
        countAgreementRate: clipsWithEqualCount / plan.clipIds.length,
        meanAbsoluteCountDelta: absoluteCountDeltaTotal / plan.clipIds.length,
        matchedEvents,
        unmatchedBaselineEvents,
        unmatchedComparedEvents,
        meanAbsoluteTimestampDriftMs: matchedEvents === 0 ? null : timestampDriftTotal / matchedEvents,
        outcomeComparableSamples,
        outcomeAgreementRate: outcomeComparableSamples === 0
          ? null
          : outcomeAgreements / outcomeComparableSamples,
      }
    })

    return {
      configurationId: configuration.configurationId,
      modelName: configuration.modelName,
      modelVersion: configuration.modelVersion,
      delegate: configuration.delegate,
      thresholdProfile: configuration.thresholdProfile,
      repetitions: planned.length,
      baselineRunId: baseline.runId,
      comparisons,
    }
  })

  return {
    schemaVersion: '1.0',
    campaignId: plan.campaignId,
    benchmarkId: plan.benchmarkId,
    toleranceMs,
    configurations,
  }
}
