import {
  ValidatedClipAnnotationBundle,
  validateBenchmarkAnnotationBundle,
} from './benchmarkAnnotationBundle'

/**
 * Sensitivity points for pilot calibration. These are reporting bands, not
 * acceptance thresholds and must not be interpreted as validated tolerances.
 */
export const ANNOTATION_TIME_SENSITIVITY_MS = [100, 250, 500, 750, 1000, 1500, 2000] as const

export interface TimingDistribution {
  medianMs: number | null
  p90Ms: number | null
  p95Ms: number | null
  maxMs: number | null
}

export interface AnnotationAgreementClipReport {
  clipId: string
  sourceAAttemptCount: number
  sourceBAttemptCount: number
  absoluteCountDifference: number
  pairedAttemptCount: number
  unmatchedSourceACount: number
  unmatchedSourceBCount: number
  timing: TimingDistribution
  outcomeAgreementRate: number | null
  visibilityAgreementRate: number | null
}

export interface AnnotationAgreementReport {
  benchmarkId: string
  clipCount: number
  aggregate: {
    sourceAAttemptCount: number
    sourceBAttemptCount: number
    absoluteCountDifferenceSum: number
    pairedAttemptCount: number
    unmatchedSourceACount: number
    unmatchedSourceBCount: number
    timing: TimingDistribution
    outcomeAgreementRate: number | null
    visibilityAgreementRate: number | null
    temporalSensitivity: Array<{
      toleranceMs: number
      pairsWithinTolerance: number
      agreementRate: number | null
    }>
  }
  clips: AnnotationAgreementClipReport[]
}

const rate = (numerator: number, denominator: number): number | null =>
  denominator === 0 ? null : numerator / denominator

const percentile = (sorted: number[], p: number): number | null => {
  if (sorted.length === 0) return null
  // Nearest-rank percentile: rank = ceil(p * n), using one-based ranks.
  return sorted[Math.max(0, Math.ceil(p * sorted.length) - 1)]
}

const distribution = (values: number[]): TimingDistribution => {
  const sorted = [...values].sort((a, b) => a - b)
  return {
    medianMs: percentile(sorted, 0.5),
    p90Ms: percentile(sorted, 0.9),
    p95Ms: percentile(sorted, 0.95),
    maxMs: sorted.length ? sorted[sorted.length - 1] : null,
  }
}

interface ClipMeasurements {
  report: AnnotationAgreementClipReport
  deltas: number[]
  outcomeAgreements: number
  visibilityAgreements: number
}

const measureClip = (bundle: ValidatedClipAnnotationBundle): ClipMeasurements => {
  const [sourceA, sourceB] = bundle.independentAnnotations
  const attemptsA = new Map(sourceA.attempts.map((attempt) => [attempt.attemptId, attempt]))
  const attemptsB = new Map(sourceB.attempts.map((attempt) => [attempt.attemptId, attempt]))
  const deltas: number[] = []
  let outcomeAgreements = 0
  let visibilityAgreements = 0
  let unmatchedSourceACount = 0
  let unmatchedSourceBCount = 0

  bundle.adjudicatedAnnotation.adjudication?.resolutions.forEach((resolution) => {
    const [sourceAId, sourceBId] = resolution.sourceAttemptIds
    if (sourceAId && sourceBId) {
      const a = attemptsA.get(sourceAId)
      const b = attemptsB.get(sourceBId)
      // The bundle validator guarantees that every referenced source exists.
      if (!a || !b) throw new Error(`${bundle.clipId} contains an invalid source mapping`)
      deltas.push(Math.abs(a.timestampMs - b.timestampMs))
      if (a.outcome === b.outcome) outcomeAgreements += 1
      if (a.eventVisible === b.eventVisible) visibilityAgreements += 1
    } else {
      if (sourceAId) unmatchedSourceACount += 1
      if (sourceBId) unmatchedSourceBCount += 1
    }
  })

  return {
    report: {
      clipId: bundle.clipId,
      sourceAAttemptCount: sourceA.attempts.length,
      sourceBAttemptCount: sourceB.attempts.length,
      absoluteCountDifference: Math.abs(sourceA.attempts.length - sourceB.attempts.length),
      pairedAttemptCount: deltas.length,
      unmatchedSourceACount,
      unmatchedSourceBCount,
      timing: distribution(deltas),
      outcomeAgreementRate: rate(outcomeAgreements, deltas.length),
      visibilityAgreementRate: rate(visibilityAgreements, deltas.length),
    },
    deltas,
    outcomeAgreements,
    visibilityAgreements,
  }
}

/**
 * Produces a descriptive pilot report from adjudicator-declared source-event
 * mappings. It does not infer event matches, choose a tolerance, or calculate
 * chance-adjusted reliability statistics.
 */
export const buildAnnotationAgreementReport = (
  manifestInput: unknown,
  annotationInputs: unknown[],
): AnnotationAgreementReport => {
  const bundle = validateBenchmarkAnnotationBundle(manifestInput, annotationInputs)
  const measurements = bundle.clips.map(measureClip)
  const clips = measurements.map((measurement) => measurement.report)
  const deltas = measurements.flatMap((measurement) => measurement.deltas)
  const pairedAttemptCount = deltas.length
  const outcomeAgreements = measurements.reduce((sum, item) => sum + item.outcomeAgreements, 0)
  const visibilityAgreements = measurements.reduce((sum, item) => sum + item.visibilityAgreements, 0)
  const sourceAAttemptCount = clips.reduce((sum, clip) => sum + clip.sourceAAttemptCount, 0)
  const sourceBAttemptCount = clips.reduce((sum, clip) => sum + clip.sourceBAttemptCount, 0)

  return {
    benchmarkId: bundle.manifest.benchmarkId,
    clipCount: clips.length,
    aggregate: {
      sourceAAttemptCount,
      sourceBAttemptCount,
      absoluteCountDifferenceSum: clips.reduce((sum, clip) => sum + clip.absoluteCountDifference, 0),
      pairedAttemptCount,
      unmatchedSourceACount: clips.reduce((sum, clip) => sum + clip.unmatchedSourceACount, 0),
      unmatchedSourceBCount: clips.reduce((sum, clip) => sum + clip.unmatchedSourceBCount, 0),
      timing: distribution(deltas),
      outcomeAgreementRate: rate(outcomeAgreements, pairedAttemptCount),
      visibilityAgreementRate: rate(visibilityAgreements, pairedAttemptCount),
      temporalSensitivity: ANNOTATION_TIME_SENSITIVITY_MS.map((toleranceMs) => {
        const pairsWithinTolerance = deltas.filter((delta) => delta <= toleranceMs).length
        return {
          toleranceMs,
          pairsWithinTolerance,
          agreementRate: rate(pairsWithinTolerance, pairedAttemptCount),
        }
      }),
    },
    clips,
  }
}
