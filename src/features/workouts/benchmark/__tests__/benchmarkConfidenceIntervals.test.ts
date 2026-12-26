import { buildShotBenchmarkConfidenceIntervals } from '../benchmarkConfidenceIntervals'
import { evaluateShotBenchmark } from '../shotBenchmarkMetrics'

describe('buildShotBenchmarkConfidenceIntervals', () => {
  const report = evaluateShotBenchmark(
    [
      { clipId: 'clip-a', attemptId: 'a1', timestampMs: 1000, outcome: 'MADE' },
      { clipId: 'clip-a', attemptId: 'a2', timestampMs: 3000, outcome: 'MISS' },
      { clipId: 'clip-b', attemptId: 'b1', timestampMs: 1000, outcome: 'AIRBALL' },
      { clipId: 'clip-b', attemptId: 'b2', timestampMs: 3000, outcome: 'MADE' },
      { clipId: 'clip-c', attemptId: 'c1', timestampMs: 1000, outcome: 'MISS' },
    ],
    [
      { clipId: 'clip-a', eventId: 'p1', timestampMs: 1010, outcome: 'MADE' },
      { clipId: 'clip-a', eventId: 'p2', timestampMs: 3050, outcome: 'MADE' },
      { clipId: 'clip-b', eventId: 'p3', timestampMs: 1000, outcome: 'AIRBALL' },
      { clipId: 'clip-b', eventId: 'p4', timestampMs: 3000, outcome: 'MADE' },
      { clipId: 'clip-c', eventId: 'p5', timestampMs: 1500, outcome: 'MISS' },
    ],
    500,
  )

  it('returns deterministic clip-level percentile intervals and point estimates', () => {
    const first = buildShotBenchmarkConfidenceIntervals(report, { iterations: 500, seed: 42 })
    const second = buildShotBenchmarkConfidenceIntervals(report, { iterations: 500, seed: 42 })
    expect(first).toEqual(second)
    expect(first.method).toBe('PERCENTILE_CLUSTER_BOOTSTRAP')
    expect(first.resamplingUnit).toBe('CLIP')
    expect(first.intervals.eventF1.estimate).toBe(report.eventDetection.f1)
    expect(first.intervals.countMae.estimate).toBe(report.count.meanAbsoluteError)
    expect(first.intervals.eventF1.validReplicates).toBe(500)
    expect(first.intervals.eventF1.lower).toBeLessThanOrEqual(first.intervals.eventF1.upper as number)
  })

  it('returns null intervals for metrics with no evaluable observations', () => {
    const empty = evaluateShotBenchmark([], [])
    const result = buildShotBenchmarkConfidenceIntervals(empty, { iterations: 100 })
    expect(result.intervals.eventF1.lower).toBeNull()
    expect(result.intervals.countMae.lower).toBeNull()
    expect(result.intervals.outcomeMacroF1.upper).toBeNull()
    expect(result.intervals.eventF1.totalReplicates).toBe(100)
  })

  it('does not present a single-clip sample as a meaningful confidence interval', () => {
    const singleClip = evaluateShotBenchmark(
      [{ clipId: 'only-clip', attemptId: 'a1', timestampMs: 1000, outcome: 'MADE' }],
      [{ clipId: 'only-clip', eventId: 'p1', timestampMs: 1000, outcome: 'MADE' }],
    )
    const result = buildShotBenchmarkConfidenceIntervals(singleClip, { iterations: 100 })
    expect(result.intervals.eventF1.estimate).toBe(1)
    expect(result.intervals.eventF1.lower).toBeNull()
    expect(result.intervals.eventF1.validReplicates).toBe(0)
  })

  it('validates bootstrap configuration', () => {
    expect(() => buildShotBenchmarkConfidenceIntervals(report, { iterations: 99 })).toThrow('iterations')
    expect(() => buildShotBenchmarkConfidenceIntervals(report, { confidenceLevel: 1 })).toThrow('confidenceLevel')
    expect(() => buildShotBenchmarkConfidenceIntervals(report, { seed: -1 })).toThrow('seed')
  })
})
