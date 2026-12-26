import { validateBenchmarkAnnotationBundle } from './benchmarkAnnotationBundle'
import { buildShotBenchmarkConfidenceIntervals, ShotBenchmarkConfidenceIntervalsV1 } from './benchmarkConfidenceIntervals'
import {
  evaluateShotBenchmark,
  GroundTruthShot,
  PredictedShot,
  ShotBenchmarkReport,
} from './shotBenchmarkMetrics'

export interface BenchmarkModelRun {
  runId: string
  modelName: string
  modelVersion: string
  appCommit: string
  delegate: string
  thresholdProfile: string
  predictions: PredictedShot[]
}

export type BenchmarkCaptureFactor = 'lighting' | 'distance' | 'cameraAngle' | 'occlusion'

export interface BenchmarkRunReport {
  run: Omit<BenchmarkModelRun, 'predictions'>
  overall: ShotBenchmarkReport
  confidenceIntervals: ShotBenchmarkConfidenceIntervalsV1
  byDevice: Array<{
    deviceModel: string
    osVersion: string
    clipCount: number
    metrics: ShotBenchmarkReport
  }>
  byCaptureFactor: Array<{
    factor: BenchmarkCaptureFactor
    value: string
    clipCount: number
    metrics: ShotBenchmarkReport
  }>
  byCondition: Array<{
    lighting: string
    distance: string
    cameraAngle: string
    occlusion: string
    clipCount: number
    metrics: ShotBenchmarkReport
  }>
}

export interface ComparableBenchmarkReportV1 {
  schemaVersion: '1.0'
  benchmarkId: string
  protocolVersion: string
  exercise: string
  dataset: {
    totalClips: number
    includedClips: number
    excludedClips: number
    annotatedAttempts: number
    visibleAttempts: number
    devices: Array<{ deviceModel: string; osVersion: string; clipCount: number }>
  }
  toleranceMs: number
  runs: BenchmarkRunReport[]
}

const uniqueRequired = (value: string, field: string): string => {
  if (!value || !value.trim()) throw new Error(`${field} is required`)
  return value.trim()
}

/**
 * Builds a deterministic, pseudonymous report for comparing model runs against
 * the adjudicated ground truth. Raw asset references, subject IDs, annotator IDs,
 * and annotation records are deliberately not copied into the report.
 */
export const buildComparableBenchmarkReport = (
  manifestInput: unknown,
  annotationInputs: unknown[],
  runsInput: BenchmarkModelRun[],
  toleranceMs = 1000,
): ComparableBenchmarkReportV1 => {
  if (!Array.isArray(runsInput) || runsInput.length === 0) {
    throw new Error('at least one model run is required')
  }
  if (!Number.isFinite(toleranceMs) || toleranceMs < 0) {
    throw new Error('toleranceMs must be a finite non-negative number')
  }

  const bundle = validateBenchmarkAnnotationBundle(manifestInput, annotationInputs)
  const includedClips = bundle.manifest.clips.filter((clip) => clip.inclusion === 'IN_SCOPE')
  const clipIds = new Set(includedClips.map((clip) => clip.clipId))
  const groundTruth: GroundTruthShot[] = bundle.clips.flatMap(({ clipId, adjudicatedAnnotation }) =>
    adjudicatedAnnotation.attempts.map((attempt) => ({
      clipId,
      attemptId: attempt.attemptId,
      timestampMs: attempt.timestampMs,
      outcome: attempt.outcome,
      eventVisible: attempt.eventVisible,
    })),
  )
  const visibleAttempts = groundTruth.filter((attempt) => attempt.eventVisible !== false).length
  const runIds = new Set<string>()

  const runs: BenchmarkRunReport[] = runsInput.map((run) => {
    const runId = uniqueRequired(run.runId, 'runId')
    if (runIds.has(runId)) throw new Error(`Duplicate runId: ${runId}`)
    runIds.add(runId)
    uniqueRequired(run.modelName, 'modelName')
    uniqueRequired(run.modelVersion, 'modelVersion')
    uniqueRequired(run.appCommit, 'appCommit')
    uniqueRequired(run.delegate, 'delegate')
    uniqueRequired(run.thresholdProfile, 'thresholdProfile')

    const predictions = run.predictions
    if (!Array.isArray(predictions)) throw new Error(`${runId}.predictions must be an array`)
    if (predictions.some((prediction) => !clipIds.has(prediction.clipId))) {
      throw new Error(`${runId} contains predictions for clips outside the included dataset`)
    }
    const predictionIds = new Set<string>()
    predictions.forEach((prediction) => {
      const eventId = uniqueRequired(prediction.eventId, `${runId}.eventId`)
      const identity = `${prediction.clipId}\\u0000${eventId}`
      if (predictionIds.has(identity)) {
        throw new Error(`${runId} contains duplicate eventId ${eventId} for clip ${prediction.clipId}`)
      }
      predictionIds.add(identity)
    })
    const metadata = {
      runId,
      modelName: run.modelName,
      modelVersion: run.modelVersion,
      appCommit: run.appCommit,
      delegate: run.delegate,
      thresholdProfile: run.thresholdProfile,
    }
    const byDevice = new Map<string, typeof includedClips>()
    includedClips.forEach((clip) => {
      const key = `${clip.capture.deviceModel}\u0000${clip.capture.osVersion}`
      byDevice.set(key, [...(byDevice.get(key) ?? []), clip])
    })

    const deviceReports = [...byDevice.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, clips]) => {
        const [deviceModel, osVersion] = key.split('\u0000')
        const deviceClipIds = new Set(clips.map((clip) => clip.clipId))
        return {
          deviceModel,
          osVersion,
          clipCount: clips.length,
          metrics: evaluateShotBenchmark(
            groundTruth.filter((item) => deviceClipIds.has(item.clipId)),
            predictions.filter((item) => deviceClipIds.has(item.clipId)),
            toleranceMs,
            [...deviceClipIds],
          ),
        }
      })

    const byCaptureFactor: BenchmarkRunReport['byCaptureFactor'] = []
    const factorKeys: BenchmarkCaptureFactor[] = ['lighting', 'distance', 'cameraAngle', 'occlusion']
    factorKeys.forEach((factor) => {
      const groups = new Map<string, typeof includedClips>()
      includedClips.forEach((clip) => {
        const value = clip.conditions[factor]
        groups.set(value, [...(groups.get(value) ?? []), clip])
      })
      ;[...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).forEach(([value, clips]) => {
        const factorClipIds = new Set(clips.map((clip) => clip.clipId))
        byCaptureFactor.push({
          factor,
          value,
          clipCount: clips.length,
          metrics: evaluateShotBenchmark(
            groundTruth.filter((item) => factorClipIds.has(item.clipId)),
            predictions.filter((item) => factorClipIds.has(item.clipId)),
            toleranceMs,
            [...factorClipIds],
          ),
        })
      })
    })

    const byCondition = new Map<string, typeof includedClips>()
    includedClips.forEach((clip) => {
      const c = clip.conditions
      const key = [c.lighting, c.distance, c.cameraAngle, c.occlusion].join('\\u0000')
      byCondition.set(key, [...(byCondition.get(key) ?? []), clip])
    })
    const conditionReports = [...byCondition.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, clips]) => {
        const [lighting, distance, cameraAngle, occlusion] = key.split('\\u0000')
        const conditionClipIds = new Set(clips.map((clip) => clip.clipId))
        return {
          lighting,
          distance,
          cameraAngle,
          occlusion,
          clipCount: clips.length,
          metrics: evaluateShotBenchmark(
            groundTruth.filter((item) => conditionClipIds.has(item.clipId)),
            predictions.filter((item) => conditionClipIds.has(item.clipId)),
            toleranceMs,
            [...conditionClipIds],
          ),
        }
      })

    const overall = evaluateShotBenchmark(groundTruth, predictions, toleranceMs, [...clipIds])

    return {
      run: metadata,
      overall,
      confidenceIntervals: buildShotBenchmarkConfidenceIntervals(overall),
      byDevice: deviceReports,
      byCaptureFactor,
      byCondition: conditionReports,
    }
  })

  const devices = new Map<string, { deviceModel: string; osVersion: string; clipCount: number }>()
  includedClips.forEach((clip) => {
    const key = `${clip.capture.deviceModel}\u0000${clip.capture.osVersion}`
    const current = devices.get(key)
    devices.set(key, {
      deviceModel: clip.capture.deviceModel,
      osVersion: clip.capture.osVersion,
      clipCount: (current?.clipCount ?? 0) + 1,
    })
  })

  return {
    schemaVersion: '1.0',
    benchmarkId: bundle.manifest.benchmarkId,
    protocolVersion: bundle.manifest.protocolVersion,
    exercise: bundle.manifest.exercise,
    dataset: {
      totalClips: bundle.manifest.clips.length,
      includedClips: includedClips.length,
      excludedClips: bundle.manifest.clips.length - includedClips.length,
      annotatedAttempts: groundTruth.length,
      visibleAttempts,
      devices: [...devices.values()].sort((a, b) =>
        a.deviceModel.localeCompare(b.deviceModel) || a.osVersion.localeCompare(b.osVersion),
      ),
    },
    toleranceMs,
    runs,
  }
}
