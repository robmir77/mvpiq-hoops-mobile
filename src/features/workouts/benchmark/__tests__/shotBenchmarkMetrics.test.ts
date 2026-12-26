import { evaluateShotBenchmark, GroundTruthShot, PredictedShot, shotPredictionsFromDiagnostics } from '../shotBenchmarkMetrics'

describe('evaluateShotBenchmark', () => {
  it('reports perfect event detection and outcome classification', () => {
    const groundTruth: GroundTruthShot[] = [
      { clipId: 'clip-1', attemptId: 'a1', timestampMs: 1000, outcome: 'MADE' },
      { clipId: 'clip-1', attemptId: 'a2', timestampMs: 3000, outcome: 'MISS' },
      { clipId: 'clip-1', attemptId: 'a3', timestampMs: 5000, outcome: 'AIRBALL' },
    ]
    const predictions: PredictedShot[] = [
      { clipId: 'clip-1', eventId: 'p1', timestampMs: 1010, outcome: 'MADE' },
      { clipId: 'clip-1', eventId: 'p2', timestampMs: 2990, outcome: 'MISS' },
      { clipId: 'clip-1', eventId: 'p3', timestampMs: 5010, outcome: 'AIRBALL' },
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
      { clipId: 'clip-1', attemptId: 'a1', timestampMs: 1000, outcome: 'MADE' },
      { clipId: 'clip-1', attemptId: 'a2', timestampMs: 4000, outcome: 'MISS' },
    ]
    const predictions: PredictedShot[] = [
      { clipId: 'clip-1', eventId: 'p1', timestampMs: 950, outcome: 'MADE' },
      { clipId: 'clip-1', eventId: 'p2', timestampMs: 1050, outcome: 'MISS' },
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
      { clipId: 'clip-1', attemptId: 'a1', timestampMs: 1000, outcome: 'MADE' },
      { clipId: 'clip-1', attemptId: 'a2', timestampMs: 2000, outcome: 'MISS' },
    ]
    const predictions: PredictedShot[] = [
      { clipId: 'clip-1', eventId: 'p1', timestampMs: 900, outcome: 'MADE' },
      { clipId: 'clip-1', eventId: 'p2', timestampMs: 1100, outcome: 'MISS' },
      { clipId: 'clip-1', eventId: 'p3', timestampMs: 3000, outcome: 'MISS' },
    ]

    const report = evaluateShotBenchmark(groundTruth, predictions, 1000)

    expect(report.eventDetection.truePositives).toBe(2)
    expect(report.eventDetection.falsePositives).toBe(1)
    expect(report.eventDetection.falseNegatives).toBe(0)
    expect(report.count.meanAbsoluteError).toBe(1)
  })

  it('includes absent outcome classes as zero in macro-F1 instead of inflating the score', () => {
    const report = evaluateShotBenchmark(
      [{ clipId: 'clip-1', attemptId: 'a1', timestampMs: 1000, outcome: 'MADE' }],
      [{ clipId: 'clip-1', eventId: 'p1', timestampMs: 1000, outcome: 'MADE' }],
    )

    // MADE is perfect; MISS and AIRBALL have no evidence and contribute zero.
    expect(report.outcome.macroF1).toBeCloseTo(1 / 3)
  })

  it('keeps UNCERTAIN attempts in event metrics but excludes them from outcome metrics', () => {
    const report = evaluateShotBenchmark(
      [{ clipId: 'clip-1', attemptId: 'a1', timestampMs: 1000, outcome: 'UNCERTAIN' }],
      [{ clipId: 'clip-1', eventId: 'p1', timestampMs: 1000, outcome: 'MADE' }],
    )

    expect(report.eventDetection.truePositives).toBe(1)
    expect(report.outcome.samples).toBe(0)
    expect(report.outcome.accuracy).toBeNull()
    expect(report.outcome.macroF1).toBeNull()
  })

  it('ignores predictions aligned to non-visible ground-truth events', () => {
    const report = evaluateShotBenchmark(
      [{ clipId: 'clip-1', attemptId: 'a1', timestampMs: 1000, outcome: 'MADE', eventVisible: false }],
      [{ clipId: 'clip-1', eventId: 'p1', timestampMs: 1000, outcome: 'MADE' }],
    )

    expect(report.eventDetection.truePositives).toBe(0)
    expect(report.eventDetection.falsePositives).toBe(0)
    expect(report.eventDetection.falseNegatives).toBe(0)
    expect(report.count.clips[0].ignoredPredictions).toBe(1)
  })

  it('includes zero-event clips in count MAE when the dataset clip set is supplied', () => {
    const report = evaluateShotBenchmark(
      [{ clipId: 'clip-with-attempt', attemptId: 'a1', timestampMs: 1000, outcome: 'MADE' }],
      [],
      1000,
      ['clip-with-attempt', 'clip-empty'],
    )

    expect(report.count.clips).toHaveLength(2)
    expect(report.count.clips.find((clip) => clip.clipId === 'clip-empty')).toMatchObject({
      groundTruthCount: 0, predictedCount: 0, absoluteCountError: 0,
    })
    expect(report.count.meanAbsoluteError).toBe(0.5)
  })

  it('rejects events outside the supplied dataset clip set', () => {
    expect(() => evaluateShotBenchmark(
      [], [{ clipId: 'unknown-clip', eventId: 'p1', timestampMs: 1000 }],
      1000, ['known-clip'],
    )).toThrow('outside clipIds')
  })

  it('returns null rates for an empty benchmark and rejects invalid timestamps', () => {
    const empty = evaluateShotBenchmark([], [])
    expect(empty.eventDetection.precision).toBeNull()
    expect(empty.eventDetection.recall).toBeNull()
    expect(empty.eventDetection.f1).toBeNull()
    expect(empty.count.meanAbsoluteError).toBeNull()

    expect(() => evaluateShotBenchmark(
      [{ clipId: 'clip-1', attemptId: 'a1', timestampMs: Number.NaN, outcome: 'MADE' }],
      [],
    )).toThrow('timestampMs must be a finite non-negative number')
  })
  it('ignores predictions aligned to human-adjudicated non-visible attempts', () => {
    const report = evaluateShotBenchmark(
      [
        { clipId: 'clip-1', attemptId: 'visible', timestampMs: 1000, outcome: 'MADE', eventVisible: true },
        { clipId: 'clip-1', attemptId: 'not-visible', timestampMs: 3000, outcome: 'UNCERTAIN', eventVisible: false },
      ],
      [
        { clipId: 'clip-1', eventId: 'visible-prediction', timestampMs: 1000, outcome: 'MADE' },
        { clipId: 'clip-1', eventId: 'hidden-prediction', timestampMs: 3050, outcome: 'MISS' },
      ],
      500,
    )

    expect(report.eventDetection).toMatchObject({
      truePositives: 1, falsePositives: 0, falseNegatives: 0, precision: 1, recall: 1, f1: 1,
    })
    expect(report.count.meanAbsoluteError).toBe(0)
    expect(report.count.clips[0].ignoredPredictions).toBe(1)
  })

  it('does not let a hidden attempt consume a prediction that matches a visible attempt', () => {
    const report = evaluateShotBenchmark(
      [
        { clipId: 'clip-1', attemptId: 'visible', timestampMs: 1000, outcome: 'MADE', eventVisible: true },
        { clipId: 'clip-1', attemptId: 'hidden', timestampMs: 1200, outcome: 'UNCERTAIN', eventVisible: false },
      ],
      [{ clipId: 'clip-1', eventId: 'prediction', timestampMs: 1100, outcome: 'MADE' }],
      250,
    )
    expect(report.eventDetection.truePositives).toBe(1)
    expect(report.eventDetection.falsePositives).toBe(0)
    expect(report.eventDetection.falseNegatives).toBe(0)
    expect(report.count.clips[0].ignoredPredictions).toBe(0)
  })

  it('rejects duplicate ground-truth and prediction identifiers within a clip', () => {
    expect(() => evaluateShotBenchmark(
      [
        { clipId: 'clip-1', attemptId: 'same', timestampMs: 1000, outcome: 'MADE' },
        { clipId: 'clip-1', attemptId: 'same', timestampMs: 2000, outcome: 'MISS' },
      ],
      [],
    )).toThrow('duplicate attemptId')

    expect(() => evaluateShotBenchmark(
      [],
      [
        { clipId: 'clip-1', eventId: 'same', timestampMs: 1000 },
        { clipId: 'clip-1', eventId: 'same', timestampMs: 2000 },
      ],
    )).toThrow('duplicate eventId')
  })

})


describe('shotPredictionsFromDiagnostics', () => {
  it('exports only persisted shot confirmations with their normalized outcome', () => {
    const predictions = shotPredictionsFromDiagnostics([
      { timestamp: 100, type: 'shot_detected', data: { shotId: 'not-confirmed', shotResult: 'MADE', eventTimeMs: 100 } },
      { timestamp: 1200, type: 'shot_confirmed', data: { shotId: 'saved-1', shotResult: 'MADE', eventTimeMs: 200 } },
      { timestamp: 1300, type: 'shot_confirmed', data: { shotId: 'saved-2', shotResult: 'MISS', eventTimeMs: 300 } },
      { timestamp: 1400, type: 'shot_confirmed', data: { shotId: 'saved-1', shotResult: 'MADE', eventTimeMs: 400 } },
    ], 'clip-1')

    expect(predictions).toEqual([
      { clipId: 'clip-1', eventId: 'event-1', timestampMs: 200, outcome: 'MADE' },
      { clipId: 'clip-1', eventId: 'event-2', timestampMs: 300, outcome: 'MISS' },
    ])
  })

  it('ignores malformed confirmations and maps unknown outcomes to UNCERTAIN', () => {
    const predictions = shotPredictionsFromDiagnostics([
      { timestamp: 500, type: 'shot_confirmed', data: { shotId: 'bad-time', shotResult: 'MADE', eventTimeMs: Number.NaN } },
      { timestamp: 400, type: 'shot_confirmed', data: { shotResult: 'MADE', eventTimeMs: 400 } },
      { timestamp: 1500, type: 'shot_confirmed', data: { shotId: 'unknown-result', shotResult: 'MAYBE', eventTimeMs: 500 } },
    ], 'clip-1')

    expect(predictions).toEqual([
      { clipId: 'clip-1', eventId: 'event-1', timestampMs: 500, outcome: 'UNCERTAIN' },
    ])
  })
})
