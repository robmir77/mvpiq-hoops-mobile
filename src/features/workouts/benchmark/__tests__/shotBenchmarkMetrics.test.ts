import { evaluateShotBenchmark, GroundTruthShot, PredictedShot, shotPredictionsFromDiagnostics } from '../shotBenchmarkMetrics'

describe('evaluateShotBenchmark', () => {
  it('reports perfect event detection and outcome classification', () => {
    const groundTruth: GroundTruthShot[] = [
      { clipId: 'clip-1', attemptId: 'a1', releaseTimeMs: 1000, outcome: 'MADE' },
      { clipId: 'clip-1', attemptId: 'a2', releaseTimeMs: 3000, outcome: 'MISS' },
      { clipId: 'clip-1', attemptId: 'a3', releaseTimeMs: 5000, outcome: 'AIRBALL' },
    ]
    const predictions: PredictedShot[] = [
      { clipId: 'clip-1', eventId: 'p1', releaseTimeMs: 1010, outcome: 'MADE' },
      { clipId: 'clip-1', eventId: 'p2', releaseTimeMs: 2990, outcome: 'MISS' },
      { clipId: 'clip-1', eventId: 'p3', releaseTimeMs: 5010, outcome: 'AIRBALL' },
    ]

    const report = evaluateShotBenchmark(groundTruth, predictions)

    expect(report.eventDetection).toEqual({
      truePositives: 3,
      falsePositives: 0,
      falseNegatives: 0,
      precision: 1,
      recall: 1,
      f1: 1,
    })
    expect(report.count.meanAbsoluteError).toBe(0)
    expect(report.outcome.samples).toBe(3)
    expect(report.outcome.accuracy).toBe(1)
    expect(report.outcome.macroF1).toBe(1)
  })

  it('matches each attempt at most once and counts duplicate detections as false positives', () => {
    const groundTruth: GroundTruthShot[] = [
      { clipId: 'clip-1', attemptId: 'a1', releaseTimeMs: 1000, outcome: 'MADE' },
      { clipId: 'clip-1', attemptId: 'a2', releaseTimeMs: 4000, outcome: 'MISS' },
    ]
    const predictions: PredictedShot[] = [
      { clipId: 'clip-1', eventId: 'p1', releaseTimeMs: 950, outcome: 'MADE' },
      { clipId: 'clip-1', eventId: 'p2', releaseTimeMs: 1050, outcome: 'MISS' },
    ]

    const report = evaluateShotBenchmark(groundTruth, predictions, 500)

    expect(report.eventDetection.truePositives).toBe(1)
    expect(report.eventDetection.falsePositives).toBe(1)
    expect(report.eventDetection.falseNegatives).toBe(1)
    expect(report.eventDetection.precision).toBe(0.5)
    expect(report.eventDetection.recall).toBe(0.5)
    expect(report.count.meanAbsoluteError).toBe(0)
  })

  it('uses maximum one-to-one matches before minimizing timestamp error', () => {
    const groundTruth: GroundTruthShot[] = [
      { clipId: 'clip-1', attemptId: 'a1', releaseTimeMs: 1000, outcome: 'MADE' },
      { clipId: 'clip-1', attemptId: 'a2', releaseTimeMs: 2000, outcome: 'MISS' },
    ]
    const predictions: PredictedShot[] = [
      { clipId: 'clip-1', eventId: 'p1', releaseTimeMs: 900, outcome: 'MADE' },
      { clipId: 'clip-1', eventId: 'p2', releaseTimeMs: 1100, outcome: 'MISS' },
      { clipId: 'clip-1', eventId: 'p3', releaseTimeMs: 3000, outcome: 'MISS' },
    ]

    const report = evaluateShotBenchmark(groundTruth, predictions, 1000)

    expect(report.eventDetection.truePositives).toBe(2)
    expect(report.eventDetection.falsePositives).toBe(1)
    expect(report.eventDetection.falseNegatives).toBe(0)
    expect(report.count.meanAbsoluteError).toBe(1)
  })

  it('keeps UNCERTAIN attempts in event metrics but excludes them from outcome metrics', () => {
    const report = evaluateShotBenchmark(
      [{ clipId: 'clip-1', attemptId: 'a1', releaseTimeMs: 1000, outcome: 'UNCERTAIN' }],
      [{ clipId: 'clip-1', eventId: 'p1', releaseTimeMs: 1000, outcome: 'MADE' }],
    )

    expect(report.eventDetection.truePositives).toBe(1)
    expect(report.outcome.samples).toBe(0)
    expect(report.outcome.accuracy).toBeNull()
    expect(report.outcome.macroF1).toBeNull()
  })

  it('excludes non-visible ground-truth events from the evaluable event set', () => {
    const report = evaluateShotBenchmark(
      [{ clipId: 'clip-1', attemptId: 'a1', releaseTimeMs: 1000, outcome: 'MADE', eventVisible: false }],
      [{ clipId: 'clip-1', eventId: 'p1', releaseTimeMs: 1000, outcome: 'MADE' }],
    )

    expect(report.eventDetection.truePositives).toBe(0)
    expect(report.eventDetection.falsePositives).toBe(1)
    expect(report.eventDetection.falseNegatives).toBe(0)
  })

  it('returns null rates for an empty benchmark and rejects invalid timestamps', () => {
    const empty = evaluateShotBenchmark([], [])
    expect(empty.eventDetection.precision).toBeNull()
    expect(empty.eventDetection.recall).toBeNull()
    expect(empty.eventDetection.f1).toBeNull()
    expect(empty.count.meanAbsoluteError).toBeNull()

    expect(() => evaluateShotBenchmark(
      [{ clipId: 'clip-1', attemptId: 'a1', releaseTimeMs: Number.NaN, outcome: 'MADE' }],
      [],
    )).toThrow('releaseTimeMs must be a finite non-negative number')
  })
})


describe('shotPredictionsFromDiagnostics', () => {
  it('exports only persisted shot confirmations with their normalized outcome', () => {
    const predictions = shotPredictionsFromDiagnostics([
      { timestamp: 100, type: 'shot_detected', data: { shotId: 'not-confirmed', shotResult: 'MADE' } },
      { timestamp: 200, type: 'shot_confirmed', data: { shotId: 'saved-1', shotResult: 'MADE' } },
      { timestamp: 300, type: 'shot_confirmed', data: { shotId: 'saved-2', shotResult: 'MISS' } },
    ], 'clip-1')

    expect(predictions).toEqual([
      { clipId: 'clip-1', eventId: 'saved-1', releaseTimeMs: 200, outcome: 'MADE' },
      { clipId: 'clip-1', eventId: 'saved-2', releaseTimeMs: 300, outcome: 'MISS' },
    ])
  })

  it('ignores malformed confirmations and maps unknown outcomes to UNCERTAIN', () => {
    const predictions = shotPredictionsFromDiagnostics([
      { timestamp: Number.NaN, type: 'shot_confirmed', data: { shotId: 'bad-time', shotResult: 'MADE' } },
      { timestamp: 400, type: 'shot_confirmed', data: { shotResult: 'MADE' } },
      { timestamp: 500, type: 'shot_confirmed', data: { shotId: 'unknown-result', shotResult: 'MAYBE' } },
    ], 'clip-1')

    expect(predictions).toEqual([
      { clipId: 'clip-1', eventId: 'unknown-result', releaseTimeMs: 500, outcome: 'UNCERTAIN' },
    ])
  })
})
