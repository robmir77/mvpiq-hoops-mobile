export type ShotOutcome = 'MADE' | 'MISS' | 'AIRBALL' | 'UNCERTAIN'

export interface GroundTruthShot {
  clipId: string
  attemptId: string
  timestampMs: number
  outcome: ShotOutcome
  eventVisible?: boolean
}

export interface PredictedShot {
  clipId: string
  eventId: string
  timestampMs: number
  outcome?: ShotOutcome
}

export interface ShotMatch {
  attemptId: string
  eventId: string
  deltaMs: number
  groundTruthOutcome: ShotOutcome
  predictedOutcome: ShotOutcome
}

export interface ClipShotMetrics {
  clipId: string
  groundTruthCount: number
  predictedCount: number
  truePositives: number
  falsePositives: number
  falseNegatives: number
  ignoredPredictions: number
  absoluteCountError: number
  matches: ShotMatch[]
}

export interface ShotBenchmarkReport {
  toleranceMs: number
  eventDetection: {
    truePositives: number
    falsePositives: number
    falseNegatives: number
    precision: number | null
    recall: number | null
    f1: number | null
  }
  count: {
    meanAbsoluteError: number | null
    clips: ClipShotMetrics[]
  }
  outcome: {
    samples: number
    accuracy: number | null
    macroF1: number | null
    confusionMatrix: Record<'MADE' | 'MISS' | 'AIRBALL', Record<ShotOutcome, number>>
  }
}

interface MatchScore {
  count: number
  totalDelta: number
  pairs: Array<[number, number]>
}

const OUTCOMES: ShotOutcome[] = ['MADE', 'MISS', 'AIRBALL', 'UNCERTAIN']
const CLASSIFIED_OUTCOMES: Array<'MADE' | 'MISS' | 'AIRBALL'> = ['MADE', 'MISS', 'AIRBALL']

const assertValid = (
  clipId: string,
  id: string,
  timestamp: number,
  outcome: ShotOutcome,
): void => {
  if (!clipId.trim()) throw new Error('clipId is required')
  if (!id.trim()) throw new Error('event/attempt id is required')
  if (!Number.isFinite(timestamp) || timestamp < 0) {
    throw new Error('timestampMs must be a finite non-negative number')
  }
  if (!OUTCOMES.includes(outcome)) throw new Error('Unsupported shot outcome')
}

const betterScore = (candidate: MatchScore, current: MatchScore): MatchScore => {
  if (candidate.count !== current.count) {
    return candidate.count > current.count ? candidate : current
  }
  if (candidate.totalDelta !== current.totalDelta) {
    return candidate.totalDelta < current.totalDelta ? candidate : current
  }
  return candidate
}

/**
 * Finds a one-to-one, order-preserving event matching. It maximizes the number
 * of matches first, then minimizes total timestamp error. This avoids counting
 * two AI detections against the same human-annotated attempt.
 */
const matchEvents = (
  groundTruth: GroundTruthShot[],
  predictions: PredictedShot[],
  toleranceMs: number,
): Array<[number, number]> => {
  const gt = [...groundTruth].sort((a, b) =>
    a.timestampMs - b.timestampMs || a.attemptId.localeCompare(b.attemptId),
  )
  const pred = [...predictions].sort((a, b) =>
    a.timestampMs - b.timestampMs || a.eventId.localeCompare(b.eventId),
  )

  const rows = gt.length + 1
  const cols = pred.length + 1
  const dp: MatchScore[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ count: 0, totalDelta: 0, pairs: [] })),
  )

  for (let i = gt.length - 1; i >= 0; i -= 1) {
    for (let j = pred.length - 1; j >= 0; j -= 1) {
      let best = betterScore(dp[i + 1][j], dp[i][j + 1])
      const delta = Math.abs(gt[i].timestampMs - pred[j].timestampMs)
      if (delta <= toleranceMs) {
        const next = dp[i + 1][j + 1]
        const matched: MatchScore = {
          count: next.count + 1,
          totalDelta: next.totalDelta + delta,
          pairs: [[i, j], ...next.pairs],
        }
        best = betterScore(matched, best)
      }
      dp[i][j] = best
    }
  }

  return dp[0][0].pairs
}

const divide = (numerator: number, denominator: number): number | null =>
  denominator === 0 ? null : numerator / denominator

export const evaluateShotBenchmark = (
  groundTruthInput: GroundTruthShot[],
  predictionsInput: PredictedShot[],
  toleranceMs = 1000,
  clipIdsInput?: string[],
): ShotBenchmarkReport => {
  if (!Number.isFinite(toleranceMs) || toleranceMs < 0) {
    throw new Error('toleranceMs must be a finite non-negative number')
  }

  groundTruthInput.forEach((shot) =>
    assertValid(shot.clipId, shot.attemptId, shot.timestampMs, shot.outcome),
  )
  predictionsInput.forEach((shot) =>
    assertValid(shot.clipId, shot.eventId, shot.timestampMs, shot.outcome ?? 'UNCERTAIN'),
  )

  if (clipIdsInput !== undefined) {
    if (!Array.isArray(clipIdsInput) || clipIdsInput.some((clipId) => typeof clipId !== 'string' || !clipId.trim())) {
      throw new Error('clipIds must be an array of non-empty strings')
    }
    if (new Set(clipIdsInput).size !== clipIdsInput.length) {
      throw new Error('clipIds must be unique')
    }
  }

  const groundTruthByClip = new Map<string, GroundTruthShot[]>()
  const ignoredGroundTruthByClip = new Map<string, GroundTruthShot[]>()
  const predictionsByClip = new Map<string, PredictedShot[]>()

  const attemptIdsByClip = new Map<string, Set<string>>()
  groundTruthInput.forEach((shot) => {
    const ids = attemptIdsByClip.get(shot.clipId) ?? new Set<string>()
    if (ids.has(shot.attemptId)) throw new Error(`duplicate attemptId ${shot.attemptId} in clip ${shot.clipId}`)
    ids.add(shot.attemptId)
    attemptIdsByClip.set(shot.clipId, ids)
    const target = shot.eventVisible === false ? ignoredGroundTruthByClip : groundTruthByClip
    const current = target.get(shot.clipId) ?? []
    current.push(shot)
    target.set(shot.clipId, current)
  })
  const eventIdsByClip = new Map<string, Set<string>>()
  predictionsInput.forEach((shot) => {
    const ids = eventIdsByClip.get(shot.clipId) ?? new Set<string>()
    if (ids.has(shot.eventId)) throw new Error(`duplicate eventId ${shot.eventId} in clip ${shot.clipId}`)
    ids.add(shot.eventId)
    eventIdsByClip.set(shot.clipId, ids)
    const current = predictionsByClip.get(shot.clipId) ?? []
    current.push(shot)
    predictionsByClip.set(shot.clipId, current)
  })

  const observedClipIds = new Set([...groundTruthByClip.keys(), ...ignoredGroundTruthByClip.keys(), ...predictionsByClip.keys()])
  if (clipIdsInput && [...observedClipIds].some((clipId) => !clipIdsInput.includes(clipId))) {
    throw new Error('benchmark events reference a clip outside clipIds')
  }
  const clipIds = [...new Set([...(clipIdsInput ?? []), ...observedClipIds])].sort()
  const confusionMatrix: ShotBenchmarkReport['outcome']['confusionMatrix'] = {
    MADE: { MADE: 0, MISS: 0, AIRBALL: 0, UNCERTAIN: 0 },
    MISS: { MADE: 0, MISS: 0, AIRBALL: 0, UNCERTAIN: 0 },
    AIRBALL: { MADE: 0, MISS: 0, AIRBALL: 0, UNCERTAIN: 0 },
  }

  let truePositives = 0
  let falsePositives = 0
  let falseNegatives = 0
  let classifiedSamples = 0
  let correctOutcomes = 0

  const clips: ClipShotMetrics[] = clipIds.map((clipId) => {
    const gt = groundTruthByClip.get(clipId) ?? []
    const ignoredGt = ignoredGroundTruthByClip.get(clipId) ?? []
    const pred = [...(predictionsByClip.get(clipId) ?? [])].sort((a, b) =>
      a.timestampMs - b.timestampMs || a.eventId.localeCompare(b.eventId),
    )
    const pairs = matchEvents(gt, pred, toleranceMs)
    const matchedPredictionIndexes = new Set(pairs.map(([, predictionIndex]) => predictionIndex))
    const unmatchedPredictions = pred.filter((_, index) => !matchedPredictionIndexes.has(index))
    // Events marked non-visible by human adjudication are outside the scoring
    // universe. A nearby model event is ignored rather than counted as an FP.
    const ignoredPairs = matchEvents(ignoredGt, unmatchedPredictions, toleranceMs)
    const ignoredPredictionCount = ignoredPairs.length
    const clipTp = pairs.length
    const clipFp = pred.length - clipTp - ignoredPredictionCount
    const clipFn = gt.length - clipTp

    const matches: ShotMatch[] = pairs.map(([gtIndex, predIndex]) => {
      const expected = [...gt].sort((a, b) =>
        a.timestampMs - b.timestampMs || a.attemptId.localeCompare(b.attemptId),
      )[gtIndex]
      const actual = [...pred].sort((a, b) =>
        a.timestampMs - b.timestampMs || a.eventId.localeCompare(b.eventId),
      )[predIndex]
      const predictedOutcome = actual.outcome ?? 'UNCERTAIN'

      if (expected.outcome !== 'UNCERTAIN') {
        classifiedSamples += 1
        confusionMatrix[expected.outcome][predictedOutcome] += 1
        if (expected.outcome === predictedOutcome) correctOutcomes += 1
      }

      return {
        attemptId: expected.attemptId,
        eventId: actual.eventId,
        deltaMs: Math.abs(expected.timestampMs - actual.timestampMs),
        groundTruthOutcome: expected.outcome,
        predictedOutcome,
      }
    })

    truePositives += clipTp
    falsePositives += clipFp
    falseNegatives += clipFn

    return {
      clipId,
      groundTruthCount: gt.length,
      predictedCount: pred.length,
      truePositives: clipTp,
      falsePositives: clipFp,
      falseNegatives: clipFn,
      ignoredPredictions: ignoredPredictionCount,
      absoluteCountError: Math.abs((pred.length - ignoredPredictionCount) - gt.length),
      matches,
    }
  })

  const classF1Scores = CLASSIFIED_OUTCOMES.flatMap((label) => {
    const tp = confusionMatrix[label][label]
    const fp = CLASSIFIED_OUTCOMES.reduce(
      (sum, actual) => sum + (actual === label ? 0 : confusionMatrix[actual][label]),
      0,
    )
    const fn = OUTCOMES.reduce(
      (sum, predicted) => sum + (predicted === label ? 0 : confusionMatrix[label][predicted]),
      0,
    )
    const denominator = 2 * tp + fp + fn
    // Keep all three basketball outcomes in the macro average. A class absent
    // from both labels and predictions has no demonstrated performance and
    // must not silently disappear from the score.
    return [denominator === 0 ? 0 : (2 * tp) / denominator]
  })

  return {
    toleranceMs,
    eventDetection: {
      truePositives,
      falsePositives,
      falseNegatives,
      precision: divide(truePositives, truePositives + falsePositives),
      recall: divide(truePositives, truePositives + falseNegatives),
      f1: divide(2 * truePositives, 2 * truePositives + falsePositives + falseNegatives),
    },
    count: {
      meanAbsoluteError: clips.length === 0
        ? null
        : clips.reduce((sum, clip) => sum + clip.absoluteCountError, 0) / clips.length,
      clips,
    },
    outcome: {
      samples: classifiedSamples,
      accuracy: divide(correctOutcomes, classifiedSamples),
      macroF1: classifiedSamples === 0
        ? null
        : classF1Scores.reduce((sum, value) => sum + value, 0) / CLASSIFIED_OUTCOMES.length,
      confusionMatrix,
    },
  }
}


export interface ShotDiagnosticEvent {
  timestamp: number
  type: string
  data?: {
    shotId?: string
    shotResult?: string | null
    eventTimeMs?: number
  }
}

/**
 * Converts runtime diagnostics into benchmark predictions. Only shot_confirmed
 * events are included so detections that failed persistence or were deduplicated
 * cannot inflate the benchmark event count.
 */
export const shotPredictionsFromDiagnostics = (
  events: ShotDiagnosticEvent[],
  clipId: string,
): PredictedShot[] => {
  if (!clipId.trim()) throw new Error('clipId is required')

  const seenShotIds = new Set<string>()
  let eventSequence = 0

  return events.flatMap((event) => {
    const data = event.data
    const shotId = data?.shotId
    if (event.type !== 'shot_confirmed' || !data || !shotId || seenShotIds.has(shotId)) return []
    if (!Number.isFinite(data.eventTimeMs) || (data.eventTimeMs as number) < 0) return []

    seenShotIds.add(shotId)
    eventSequence += 1
    const outcome = OUTCOMES.includes(data.shotResult as ShotOutcome)
      ? data.shotResult as ShotOutcome
      : 'UNCERTAIN'

    return [{
      clipId,
      eventId: `event-${eventSequence}`,
      timestampMs: data.eventTimeMs as number,
      outcome,
    }]
  })
}
