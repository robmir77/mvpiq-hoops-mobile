import { ComparableBenchmarkReportV1 } from './comparableBenchmarkReport'
import { BenchmarkRepeatabilityReportV1 } from './benchmarkRepeatability'

export type BenchmarkAcceptanceGateStatus =
  | 'PASS'
  | 'FAIL'
  | 'INSUFFICIENT_SAMPLE'
  | 'NOT_EVALUATED'

export type BenchmarkAcceptanceDecision =
  | 'PROVISIONAL_PASS'
  | 'PROVISIONAL_FAIL'
  | 'INSUFFICIENT_SAMPLE'
  | 'NOT_EVALUATED'

export interface BenchmarkAcceptanceProfileV1 {
  schemaVersion: '1.0'
  profileId: string
  maturity: 'PROPOSED'
  description: string
  minimumInScopeClips: number
  minimumVisibleAttempts: number
  minimumOutcomeSamples: number
  minimumRepetitions: number
  minimumDeviceModels: number
  minimumClipsPerDevice: number
  minimumVisibleAttemptsPerDevice: number
  minimumOutcomeSamplesPerDevice: number
  minimumClipsPerCaptureValue: number
  minimumVisibleAttemptsPerCaptureValue: number
  minimumOutcomeSamplesPerCaptureValue: number
  eventPrecisionMin: number
  eventRecallMin: number
  eventF1Min: number
  countMaeMax: number
  outcomeMacroF1Min: number
  repeatabilityCountAgreementMin: number
  repeatabilityTimestampDriftMsMax: number
  repeatabilityOutcomeAgreementMin: number
}

export const PROPOSED_FREE_THROW_ACCEPTANCE_PROFILE: BenchmarkAcceptanceProfileV1 = Object.freeze({
  schemaVersion: '1.0',
  profileId: 'free-throw-pilot-proposed-v1',
  maturity: 'PROPOSED',
  description: 'Candidate pilot thresholds only; must be reviewed and frozen before inspecting real benchmark results.',
  minimumInScopeClips: 30,
  minimumVisibleAttempts: 100,
  minimumOutcomeSamples: 60,
  minimumRepetitions: 3,
  minimumDeviceModels: 2,
  minimumClipsPerDevice: 10,
  minimumVisibleAttemptsPerDevice: 20,
  minimumOutcomeSamplesPerDevice: 10,
  minimumClipsPerCaptureValue: 5,
  minimumVisibleAttemptsPerCaptureValue: 10,
  minimumOutcomeSamplesPerCaptureValue: 5,
  eventPrecisionMin: 0.9,
  eventRecallMin: 0.9,
  eventF1Min: 0.9,
  countMaeMax: 0.25,
  outcomeMacroF1Min: 0.85,
  repeatabilityCountAgreementMin: 0.95,
  repeatabilityTimestampDriftMsMax: 250,
  repeatabilityOutcomeAgreementMin: 0.9,
})

export interface BenchmarkAcceptanceGate {
  status: BenchmarkAcceptanceGateStatus
  observed: number | null
  operator: '>=' | '<='
  threshold: number
  reason?: string
}

export interface BenchmarkRunAcceptance {
  runId: string
  eventPrecision: BenchmarkAcceptanceGate
  eventRecall: BenchmarkAcceptanceGate
  eventF1: BenchmarkAcceptanceGate
  countMae: BenchmarkAcceptanceGate
  outcomeMacroF1: BenchmarkAcceptanceGate
  outcomeSampleAdequacy: BenchmarkAcceptanceGate
  decision: BenchmarkAcceptanceDecision
}

export interface BenchmarkRepeatabilityAcceptance {
  configurationId: string
  countAgreement: BenchmarkAcceptanceGate
  timestampDrift: BenchmarkAcceptanceGate
  outcomeAgreement: BenchmarkAcceptanceGate
  decision: BenchmarkAcceptanceDecision
}

export interface BenchmarkDeviceAcceptance {
  runId: string
  deviceModel: string
  osVersion: string
  clipCount: number
  visibleAttempts: number
  eventPrecision: BenchmarkAcceptanceGate
  eventRecall: BenchmarkAcceptanceGate
  eventF1: BenchmarkAcceptanceGate
  countMae: BenchmarkAcceptanceGate
  outcomeMacroF1: BenchmarkAcceptanceGate
  decision: BenchmarkAcceptanceDecision
}

export interface BenchmarkCaptureConditionAcceptance {
  runId: string
  factor: 'lighting' | 'distance' | 'cameraAngle' | 'occlusion'
  value: string
  clipCount: number
  visibleAttempts: number
  outcomeSamples: number
  eventPrecision: BenchmarkAcceptanceGate
  eventRecall: BenchmarkAcceptanceGate
  eventF1: BenchmarkAcceptanceGate
  countMae: BenchmarkAcceptanceGate
  outcomeMacroF1: BenchmarkAcceptanceGate
  decision: BenchmarkAcceptanceDecision
}

export interface BenchmarkAcceptanceEvaluationV1 {
  schemaVersion: '1.0'
  profile: BenchmarkAcceptanceProfileV1
  datasetAdequacy: BenchmarkAcceptanceGate
  deviceCoverage: BenchmarkAcceptanceGate
  devices: BenchmarkDeviceAcceptance[]
  captureConditions: BenchmarkCaptureConditionAcceptance[]
  captureConditionCoverage: BenchmarkAcceptanceGate
  runs: BenchmarkRunAcceptance[]
  repeatability: BenchmarkRepeatabilityAcceptance[]
  decision: BenchmarkAcceptanceDecision
  disclaimer: string
}

const gate = (
  observed: number | null,
  operator: '>=' | '<=',
  threshold: number,
  sampleSufficient = true,
  reason?: string,
): BenchmarkAcceptanceGate => {
  if (!sampleSufficient) return { status: 'INSUFFICIENT_SAMPLE', observed, operator, threshold, reason }
  if (observed === null || !Number.isFinite(observed)) {
    return { status: 'NOT_EVALUATED', observed: null, operator, threshold, reason: reason ?? 'Metric unavailable' }
  }
  const passed = operator === '>=' ? observed >= threshold : observed <= threshold
  return { status: passed ? 'PASS' : 'FAIL', observed, operator, threshold }
}

const decisionFor = (gates: BenchmarkAcceptanceGate[]): BenchmarkAcceptanceDecision => {
  if (gates.some((item) => item.status === 'INSUFFICIENT_SAMPLE')) return 'INSUFFICIENT_SAMPLE'
  if (gates.some((item) => item.status === 'FAIL')) return 'PROVISIONAL_FAIL'
  if (gates.every((item) => item.status === 'PASS')) return 'PROVISIONAL_PASS'
  return 'NOT_EVALUATED'
}

/**
 * Applies an explicitly PROPOSED profile. A provisional pass is not a validated
 * product claim: thresholds must be frozen before real results are inspected.
 */
export const evaluateBenchmarkAcceptance = (
  report: ComparableBenchmarkReportV1,
  repeatabilityReport: BenchmarkRepeatabilityReportV1,
  profile: BenchmarkAcceptanceProfileV1 = PROPOSED_FREE_THROW_ACCEPTANCE_PROFILE,
): BenchmarkAcceptanceEvaluationV1 => {
  if (!Array.isArray(report.runs) || report.runs.length === 0
    || !Array.isArray(repeatabilityReport.configurations) || repeatabilityReport.configurations.length === 0) {
    throw new Error('acceptance evaluation requires at least one model run and one repeatability configuration')
  }
  if (profile.maturity !== 'PROPOSED' || !profile.profileId.trim()) {
    throw new Error('acceptance profile must be identified and explicitly marked PROPOSED')
  }
  if (report.benchmarkId !== repeatabilityReport.benchmarkId) {
    throw new Error('benchmarkId mismatch between comparative and repeatability reports')
  }
  if (report.toleranceMs !== repeatabilityReport.toleranceMs) {
    throw new Error('toleranceMs mismatch between reports')
  }

  // The quality report and repeatability report must describe the same complete
  // campaign. Otherwise a single favorable run could be evaluated against
  // repeatability data from additional runs that were never quality-scored.
  const expectedRunIds = new Set<string>()
  repeatabilityReport.configurations.forEach((configuration) => {
    const runIds = [configuration.baselineRunId, ...configuration.comparisons.map((item) => item.runId)]
    runIds.forEach((runId) => {
      if (expectedRunIds.has(runId)) throw new Error(`Duplicate runId in repeatability report: ${runId}`)
      expectedRunIds.add(runId)
    })
  })
  const reportedRunIds = new Set(report.runs.map((run) => run.run.runId))
  if (reportedRunIds.size !== report.runs.length
    || reportedRunIds.size !== expectedRunIds.size
    || [...expectedRunIds].some((runId) => !reportedRunIds.has(runId))) {
    throw new Error('comparative report must contain exactly the runs covered by repeatability report')
  }
  repeatabilityReport.configurations.forEach((configuration) => {
    const baseline = report.runs.find((run) => run.run.runId === configuration.baselineRunId)
    if (!baseline || baseline.run.modelName !== configuration.modelName
      || baseline.run.modelVersion !== configuration.modelVersion
      || baseline.run.delegate !== configuration.delegate
      || baseline.run.thresholdProfile !== configuration.thresholdProfile) {
      throw new Error(`repeatability configuration metadata mismatch: ${configuration.configurationId}`)
    }
  })
  if (!Number.isInteger(profile.minimumInScopeClips) || profile.minimumInScopeClips < 1
    || !Number.isInteger(profile.minimumVisibleAttempts) || profile.minimumVisibleAttempts < 1
    || !Number.isInteger(profile.minimumOutcomeSamples) || profile.minimumOutcomeSamples < 1
    || !Number.isInteger(profile.minimumRepetitions) || profile.minimumRepetitions < 2
    || !Number.isInteger(profile.minimumDeviceModels) || profile.minimumDeviceModels < 1
    || !Number.isInteger(profile.minimumClipsPerDevice) || profile.minimumClipsPerDevice < 1
    || !Number.isInteger(profile.minimumVisibleAttemptsPerDevice) || profile.minimumVisibleAttemptsPerDevice < 1
    || !Number.isInteger(profile.minimumOutcomeSamplesPerDevice) || profile.minimumOutcomeSamplesPerDevice < 1
    || !Number.isInteger(profile.minimumClipsPerCaptureValue) || profile.minimumClipsPerCaptureValue < 1
    || !Number.isInteger(profile.minimumVisibleAttemptsPerCaptureValue) || profile.minimumVisibleAttemptsPerCaptureValue < 1
    || !Number.isInteger(profile.minimumOutcomeSamplesPerCaptureValue) || profile.minimumOutcomeSamplesPerCaptureValue < 1) {
    throw new Error('acceptance profile sample minimums are invalid')
  }

  const boundedThresholds = [profile.eventPrecisionMin, profile.eventRecallMin, profile.eventF1Min,
    profile.outcomeMacroF1Min, profile.repeatabilityCountAgreementMin, profile.repeatabilityOutcomeAgreementMin]
  if (boundedThresholds.some((value) => !Number.isFinite(value) || value < 0 || value > 1)
    || !Number.isFinite(profile.countMaeMax) || profile.countMaeMax < 0
    || !Number.isFinite(profile.repeatabilityTimestampDriftMsMax) || profile.repeatabilityTimestampDriftMsMax < 0) {
    throw new Error('acceptance profile thresholds are invalid')
  }

  const datasetSufficient = report.dataset.includedClips >= profile.minimumInScopeClips
    && report.dataset.visibleAttempts >= profile.minimumVisibleAttempts
  const datasetAdequacy: BenchmarkAcceptanceGate = {
    status: datasetSufficient ? 'PASS' : 'INSUFFICIENT_SAMPLE',
    observed: Math.min(
      report.dataset.includedClips / profile.minimumInScopeClips,
      report.dataset.visibleAttempts / profile.minimumVisibleAttempts,
    ),
    operator: '>=',
    threshold: 1,
    ...(!datasetSufficient ? {
      reason: `Requires at least ${profile.minimumInScopeClips} in-scope clips and ${profile.minimumVisibleAttempts} visible attempts`,
    } : {}),
  }
  const devices: BenchmarkDeviceAcceptance[] = report.runs.flatMap((run) => run.byDevice.map((device) => {
    const visibleAttempts = device.metrics.count.clips.reduce((sum, clip) => sum + clip.groundTruthCount, 0)
    const sufficient = device.clipCount >= profile.minimumClipsPerDevice
      && visibleAttempts >= profile.minimumVisibleAttemptsPerDevice
    const deviceEventPrecision = gate(device.metrics.eventDetection.precision, '>=', profile.eventPrecisionMin, sufficient)
    const deviceEventRecall = gate(device.metrics.eventDetection.recall, '>=', profile.eventRecallMin, sufficient)
    const deviceEventF1 = gate(device.metrics.eventDetection.f1, '>=', profile.eventF1Min, sufficient)
    const deviceCountMae = gate(device.metrics.count.meanAbsoluteError, '<=', profile.countMaeMax, sufficient)
    const deviceOutcomeMacroF1 = gate(
      device.metrics.outcome.macroF1,
      '>=',
      profile.outcomeMacroF1Min,
      sufficient && device.metrics.outcome.samples >= profile.minimumOutcomeSamplesPerDevice,
      'Device-level outcome classification requires the per-device minimum outcome sample count',
    )
    const gates = [deviceEventPrecision, deviceEventRecall, deviceEventF1, deviceCountMae, deviceOutcomeMacroF1]
    return {
      runId: run.run.runId,
      deviceModel: device.deviceModel,
      osVersion: device.osVersion,
      clipCount: device.clipCount,
      visibleAttempts,
      eventPrecision: deviceEventPrecision,
      eventRecall: deviceEventRecall,
      eventF1: deviceEventF1,
      countMae: deviceCountMae,
      outcomeMacroF1: deviceOutcomeMacroF1,
      decision: decisionFor(gates),
    }
  }))
  const deviceSamples = report.runs[0].byDevice.map((device) => ({
    deviceModel: device.deviceModel,
    clipCount: device.clipCount,
    visibleAttempts: device.metrics.count.clips.reduce((sum, clip) => sum + clip.groundTruthCount, 0),
  }))
  const eligibleDeviceModels = new Set(deviceSamples.filter((device) =>
    device.clipCount >= profile.minimumClipsPerDevice
      && device.visibleAttempts >= profile.minimumVisibleAttemptsPerDevice,
  ).map((device) => device.deviceModel))
  const deviceCoverage = gate(eligibleDeviceModels.size, '>=', profile.minimumDeviceModels, datasetSufficient)

  const captureConditions: BenchmarkCaptureConditionAcceptance[] = report.runs.flatMap((run) =>
    run.byCaptureFactor.map((stratum) => {
      const visibleAttempts = stratum.metrics.count.clips.reduce((sum, clip) => sum + clip.groundTruthCount, 0)
      const outcomeSamples = stratum.metrics.outcome.samples
      const enoughEvents = stratum.clipCount >= profile.minimumClipsPerCaptureValue
        && visibleAttempts >= profile.minimumVisibleAttemptsPerCaptureValue
      const enoughOutcomes = enoughEvents && outcomeSamples >= profile.minimumOutcomeSamplesPerCaptureValue
      const eventPrecision = gate(stratum.metrics.eventDetection.precision, '>=', profile.eventPrecisionMin, enoughEvents)
      const eventRecall = gate(stratum.metrics.eventDetection.recall, '>=', profile.eventRecallMin, enoughEvents)
      const eventF1 = gate(stratum.metrics.eventDetection.f1, '>=', profile.eventF1Min, enoughEvents)
      const countMae = gate(stratum.metrics.count.meanAbsoluteError, '<=', profile.countMaeMax, enoughEvents)
      const outcomeMacroF1 = gate(
        stratum.metrics.outcome.macroF1, '>=', profile.outcomeMacroF1Min, enoughOutcomes,
        'Capture-condition outcome classification requires the per-stratum minimum outcome sample count',
      )
      const gates = [eventPrecision, eventRecall, eventF1, countMae, outcomeMacroF1]
      return {
        runId: run.run.runId,
        factor: stratum.factor,
        value: stratum.value,
        clipCount: stratum.clipCount,
        visibleAttempts,
        outcomeSamples,
        eventPrecision,
        eventRecall,
        eventF1,
        countMae,
        outcomeMacroF1,
        decision: decisionFor(gates),
      }
    }),
  )
  const requiredFactors = ['lighting', 'distance', 'cameraAngle', 'occlusion'] as const
  const representedFactors = new Set(report.runs[0].byCaptureFactor.map((item) => item.factor))
  const allFactorsRepresented = requiredFactors.every((factor) => representedFactors.has(factor))
  const captureStrataAdequate = captureConditions.length > 0
    && captureConditions.every((item) =>
      item.clipCount >= profile.minimumClipsPerCaptureValue
      && item.visibleAttempts >= profile.minimumVisibleAttemptsPerCaptureValue
      && item.outcomeSamples >= profile.minimumOutcomeSamplesPerCaptureValue)
  const captureConditionCoverage: BenchmarkAcceptanceGate = {
    status: !allFactorsRepresented || !captureStrataAdequate ? 'INSUFFICIENT_SAMPLE' : 'PASS',
    observed: representedFactors.size,
    operator: '>=',
    threshold: requiredFactors.length,
    ...(!allFactorsRepresented || !captureStrataAdequate ? {
      reason: 'Each capture factor must be represented and every observed value must meet proposed clip, visible-attempt and outcome sample minimums',
    } : {}),
  }

  const runs: BenchmarkRunAcceptance[] = report.runs.map((run) => {
    const metrics = run.overall
    const eventPrecision = gate(metrics.eventDetection.precision, '>=', profile.eventPrecisionMin, datasetSufficient)
    const eventRecall = gate(metrics.eventDetection.recall, '>=', profile.eventRecallMin, datasetSufficient)
    const eventF1 = gate(metrics.eventDetection.f1, '>=', profile.eventF1Min, datasetSufficient)
    const countMae = gate(metrics.count.meanAbsoluteError, '<=', profile.countMaeMax, datasetSufficient)
    const outcomeSampleAdequacy = gate(
      metrics.outcome.samples,
      '>=',
      profile.minimumOutcomeSamples,
      datasetSufficient && metrics.outcome.samples >= profile.minimumOutcomeSamples,
      'Outcome classification requires the minimum number of classified samples',
    )
    const outcomeMacroF1 = gate(
      metrics.outcome.macroF1,
      '>=',
      profile.outcomeMacroF1Min,
      datasetSufficient && metrics.outcome.samples >= profile.minimumOutcomeSamples,
      'Outcome classification requires the minimum number of classified samples',
    )
    const gates = [eventPrecision, eventRecall, eventF1, countMae, outcomeSampleAdequacy, outcomeMacroF1]
    return { runId: run.run.runId, eventPrecision, eventRecall, eventF1, countMae, outcomeMacroF1,
      outcomeSampleAdequacy, decision: decisionFor(gates) }
  })

  const repeatability: BenchmarkRepeatabilityAcceptance[] = repeatabilityReport.configurations.map((configuration) => {
    const enoughRepetitions = configuration.repetitions >= profile.minimumRepetitions
      && configuration.comparisons.length >= profile.minimumRepetitions - 1
    const comparisons = configuration.comparisons
    const countAgreementObserved = comparisons.length === 0 ? null
      : Math.min(...comparisons.map((item) => item.countAgreementRate))
    const timestampValues = comparisons
      .map((item) => item.meanAbsoluteTimestampDriftMs)
      .filter((value): value is number => value !== null)
    const timestampObserved = timestampValues.length === 0 ? null : Math.max(...timestampValues)
    const outcomeSamples = comparisons.reduce((sum, item) => sum + item.outcomeComparableSamples, 0)
    const outcomeValues = comparisons
      .map((item) => item.outcomeAgreementRate)
      .filter((value): value is number => value !== null)
    const outcomeObserved = outcomeValues.length === 0 ? null : Math.min(...outcomeValues)
    const countAgreement = gate(countAgreementObserved, '>=', profile.repeatabilityCountAgreementMin, enoughRepetitions)
    const timestampDrift = gate(timestampObserved, '<=', profile.repeatabilityTimestampDriftMsMax, enoughRepetitions)
    const outcomeAgreement = gate(
      outcomeObserved,
      '>=',
      profile.repeatabilityOutcomeAgreementMin,
      enoughRepetitions && outcomeSamples >= profile.minimumOutcomeSamples,
      'Repeatability outcome agreement requires enough repetitions and comparable outcome samples',
    )
    const gates = [countAgreement, timestampDrift, outcomeAgreement]
    return {
      configurationId: configuration.configurationId,
      countAgreement,
      timestampDrift,
      outcomeAgreement,
      decision: decisionFor(gates),
    }
  })

  const allGates = [
    datasetAdequacy,
    deviceCoverage,
    captureConditionCoverage,
    ...captureConditions.flatMap((item) => [item.eventPrecision, item.eventRecall, item.eventF1, item.countMae, item.outcomeMacroF1]),
    ...devices.flatMap((item) => [item.eventPrecision, item.eventRecall, item.eventF1, item.countMae, item.outcomeMacroF1]),
    ...runs.flatMap((item) => [
      item.eventPrecision, item.eventRecall, item.eventF1, item.countMae,
      item.outcomeSampleAdequacy, item.outcomeMacroF1,
    ]),
    ...repeatability.flatMap((item) => [item.countAgreement, item.timestampDrift, item.outcomeAgreement]),
  ]
  return {
    schemaVersion: '1.0',
    // Snapshot the profile so later caller mutations cannot rewrite this evaluation's criteria.
    profile: Object.freeze({ ...profile }),
    datasetAdequacy,
    deviceCoverage,
    devices,
    captureConditions,
    captureConditionCoverage,
    runs,
    repeatability,
    decision: decisionFor(allGates),
    disclaimer: 'PROVISIONAL ONLY: candidate thresholds are not approved acceptance criteria and no real-world accuracy is implied.',
  }
}
