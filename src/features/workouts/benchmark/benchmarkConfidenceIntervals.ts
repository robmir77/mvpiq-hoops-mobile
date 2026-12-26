import { ClipShotMetrics, ShotBenchmarkReport, ShotOutcome } from './shotBenchmarkMetrics'

export interface BootstrapIntervalV1 {
  estimate: number | null
  lower: number | null
  upper: number | null
  confidenceLevel: number
  validReplicates: number
  totalReplicates: number
}

export interface ShotBenchmarkConfidenceIntervalsV1 {
  schemaVersion: '1.0'
  method: 'PERCENTILE_CLUSTER_BOOTSTRAP'
  resamplingUnit: 'CLIP'
  seed: number
  intervals: {
    eventPrecision: BootstrapIntervalV1
    eventRecall: BootstrapIntervalV1
    eventF1: BootstrapIntervalV1
    countMae: BootstrapIntervalV1
    outcomeAccuracy: BootstrapIntervalV1
    outcomeMacroF1: BootstrapIntervalV1
  }
}

export interface BootstrapOptions {
  iterations?: number
  confidenceLevel?: number
  seed?: number
}

type Metrics = {
  eventPrecision: number | null
  eventRecall: number | null
  eventF1: number | null
  countMae: number | null
  outcomeAccuracy: number | null
  outcomeMacroF1: number | null
}

const CLASSES: Array<'MADE' | 'MISS' | 'AIRBALL'> = ['MADE', 'MISS', 'AIRBALL']

const ratio = (numerator: number, denominator: number): number | null =>
  denominator === 0 ? null : numerator / denominator

const macroF1 = (matrix: Record<'MADE' | 'MISS' | 'AIRBALL', Record<ShotOutcome, number>>): number => {
  const scores = CLASSES.map((label) => {
    const tp = matrix[label][label]
    const fp = CLASSES.reduce((sum, actual) => sum + (actual === label ? 0 : matrix[actual][label]), 0)
    const fn = (['MADE', 'MISS', 'AIRBALL', 'UNCERTAIN'] as ShotOutcome[])
      .reduce((sum, predicted) => sum + (predicted === label ? 0 : matrix[label][predicted]), 0)
    const denominator = 2 * tp + fp + fn
    return denominator === 0 ? 0 : (2 * tp) / denominator
  })
  return scores.reduce((sum, score) => sum + score, 0) / scores.length
}

const calculate = (clips: ClipShotMetrics[]): Metrics => {
  let tp = 0
  let fp = 0
  let fn = 0
  let countError = 0
  const matrix: Record<'MADE' | 'MISS' | 'AIRBALL', Record<ShotOutcome, number>> = {
    MADE: { MADE: 0, MISS: 0, AIRBALL: 0, UNCERTAIN: 0 },
    MISS: { MADE: 0, MISS: 0, AIRBALL: 0, UNCERTAIN: 0 },
    AIRBALL: { MADE: 0, MISS: 0, AIRBALL: 0, UNCERTAIN: 0 },
  }
  let outcomeSamples = 0
  let correctOutcomes = 0

  clips.forEach((clip) => {
    tp += clip.truePositives
    fp += clip.falsePositives
    fn += clip.falseNegatives
    countError += clip.absoluteCountError
    clip.matches.forEach((match) => {
      if (match.groundTruthOutcome === 'UNCERTAIN') return
      matrix[match.groundTruthOutcome][match.predictedOutcome] += 1
      outcomeSamples += 1
      if (match.groundTruthOutcome === match.predictedOutcome) correctOutcomes += 1
    })
  })

  return {
    eventPrecision: ratio(tp, tp + fp),
    eventRecall: ratio(tp, tp + fn),
    eventF1: ratio(2 * tp, 2 * tp + fp + fn),
    countMae: clips.length ? countError / clips.length : null,
    outcomeAccuracy: ratio(correctOutcomes, outcomeSamples),
    outcomeMacroF1: outcomeSamples ? macroF1(matrix) : null,
  }
}

const quantile = (values: number[], probability: number): number | null => {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const position = (sorted.length - 1) * probability
  const lower = Math.floor(position)
  const upper = Math.ceil(position)
  if (lower === upper) return sorted[lower]
  const weight = position - lower
  return sorted[lower] * (1 - weight) + sorted[upper] * weight
}

const interval = (
  estimate: number | null,
  values: Array<number | null>,
  alpha: number,
  totalReplicates: number,
): BootstrapIntervalV1 => {
  const valid = values.filter((value): value is number => value !== null && Number.isFinite(value))
  return {
    estimate,
    lower: quantile(valid, alpha / 2),
    upper: quantile(valid, 1 - alpha / 2),
    confidenceLevel: 1 - alpha,
    validReplicates: valid.length,
    totalReplicates,
  }
}

const randomGenerator = (seed: number): (() => number) => {
  let state = seed >>> 0
  if (state === 0) state = 0x6d2b79f5
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 0x1_0000_0000
  }
}

/**
 * Computes deterministic percentile confidence intervals by resampling whole
 * clips, not individual shots. This preserves within-clip dependence and makes
 * repeated reports reproducible. It estimates uncertainty over sampled clips;
 * it does not replace a held-out test set or correct a biased dataset.
 */
export const buildShotBenchmarkConfidenceIntervals = (
  report: ShotBenchmarkReport,
  options: BootstrapOptions = {},
): ShotBenchmarkConfidenceIntervalsV1 => {
  const iterations = options.iterations ?? 2000
  const confidenceLevel = options.confidenceLevel ?? 0.95
  const seed = options.seed ?? 20261227

  if (!Number.isInteger(iterations) || iterations < 100 || iterations > 50000) {
    throw new Error('iterations must be an integer between 100 and 50000')
  }
  if (!Number.isFinite(confidenceLevel) || confidenceLevel <= 0 || confidenceLevel >= 1) {
    throw new Error('confidenceLevel must be between 0 and 1')
  }
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new Error('seed must be an unsigned 32-bit integer')
  }

  const clips = report.count.clips
  const point = calculate(clips)
  const samples: Record<keyof Metrics, Array<number | null>> = {
    eventPrecision: [], eventRecall: [], eventF1: [], countMae: [], outcomeAccuracy: [], outcomeMacroF1: [],
  }
  const random = randomGenerator(seed)

  // A single clip cannot support a between-clip uncertainty interval.
  if (clips.length >= 2) {
    for (let iteration = 0; iteration < iterations; iteration += 1) {
      const resampled = Array.from({ length: clips.length }, () => clips[Math.floor(random() * clips.length)])
      const metrics = calculate(resampled)
      ;(Object.keys(samples) as Array<keyof Metrics>).forEach((key) => samples[key].push(metrics[key]))
    }
  }

  const alpha = 1 - confidenceLevel
  return {
    schemaVersion: '1.0',
    method: 'PERCENTILE_CLUSTER_BOOTSTRAP',
    resamplingUnit: 'CLIP',
    seed,
    intervals: {
      eventPrecision: interval(point.eventPrecision, samples.eventPrecision, alpha, iterations),
      eventRecall: interval(point.eventRecall, samples.eventRecall, alpha, iterations),
      eventF1: interval(point.eventF1, samples.eventF1, alpha, iterations),
      countMae: interval(point.countMae, samples.countMae, alpha, iterations),
      outcomeAccuracy: interval(point.outcomeAccuracy, samples.outcomeAccuracy, alpha, iterations),
      outcomeMacroF1: interval(point.outcomeMacroF1, samples.outcomeMacroF1, alpha, iterations),
    },
  }
}
