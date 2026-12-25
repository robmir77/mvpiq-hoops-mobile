import { BenchmarkManifestV1, validateBenchmarkManifest } from './benchmarkDataset'
import { BenchmarkModelRun } from './comparableBenchmarkReport'
import { PredictedShot } from './shotBenchmarkMetrics'

export interface BenchmarkCampaignConfiguration {
  configurationId: string
  modelName: string
  modelVersion: string
  appCommit: string
  delegate: string
  thresholdProfile: string
}

export interface BenchmarkCampaignPlanV1 {
  schemaVersion: '1.0'
  campaignId: string
  benchmarkId: string
  protocolVersion: string
  clipIds: string[]
  repetitions: number
  configurations: BenchmarkCampaignConfiguration[]
  plannedRuns: Array<{
    runId: string
    configurationId: string
    repetition: number
    modelName: string
    modelVersion: string
    appCommit: string
    delegate: string
    thresholdProfile: string
  }>
}

export type BenchmarkCampaignResult = BenchmarkModelRun

const required = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${field} is required`)
  }
  return value.trim()
}

/**
 * Creates a deterministic run matrix. Every configuration is evaluated against
 * the same in-scope clip set and repeated the same number of times.
 */
export const createBenchmarkCampaignPlan = (
  manifestInput: unknown,
  campaignIdInput: string,
  configurationsInput: BenchmarkCampaignConfiguration[],
  repetitions = 2,
): BenchmarkCampaignPlanV1 => {
  const manifest: BenchmarkManifestV1 = validateBenchmarkManifest(manifestInput)
  const campaignId = required(campaignIdInput, 'campaignId')
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(campaignId)) {
    throw new Error('campaignId must be a pseudonymous identifier')
  }
  if (!Number.isInteger(repetitions) || repetitions < 2 || repetitions > 20) {
    throw new Error('repetitions must be an integer between 2 and 20')
  }
  if (!Array.isArray(configurationsInput) || configurationsInput.length === 0) {
    throw new Error('at least one configuration is required')
  }
  const clipIds = manifest.clips
    .filter((clip) => clip.inclusion === 'IN_SCOPE')
    .map((clip) => clip.clipId)
    .sort()
  if (clipIds.length === 0) throw new Error('campaign requires at least one in-scope clip')

  const configurationIds = new Set<string>()
  const configurations = configurationsInput.map((item, index) => {
    const field = `configurations[${index}]`
    const configurationId = required(item.configurationId, `${field}.configurationId`)
    if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(configurationId)) {
      throw new Error(`${field}.configurationId must be a pseudonymous identifier`)
    }
    if (configurationIds.has(configurationId)) {
      throw new Error(`Duplicate configurationId: ${configurationId}`)
    }
    configurationIds.add(configurationId)
    return {
      configurationId,
      modelName: required(item.modelName, `${field}.modelName`),
      modelVersion: required(item.modelVersion, `${field}.modelVersion`),
      appCommit: required(item.appCommit, `${field}.appCommit`),
      delegate: required(item.delegate, `${field}.delegate`),
      thresholdProfile: required(item.thresholdProfile, `${field}.thresholdProfile`),
    }
  })

  const plannedRuns = configurations.flatMap((configuration) =>
    Array.from({ length: repetitions }, (_, index) => {
      const repetition = index + 1
      return {
        runId: `${campaignId}-${configuration.configurationId}-r${repetition}`,
        configurationId: configuration.configurationId,
        repetition,
        modelName: configuration.modelName,
        modelVersion: configuration.modelVersion,
        appCommit: configuration.appCommit,
        delegate: configuration.delegate,
        thresholdProfile: configuration.thresholdProfile,
      }
    }),
  )

  return {
    schemaVersion: '1.0',
    campaignId,
    benchmarkId: manifest.benchmarkId,
    protocolVersion: manifest.protocolVersion,
    clipIds,
    repetitions,
    configurations,
    plannedRuns,
  }
}

/**
 * Accepts results only when every planned configuration/repetition appears
 * exactly once, metadata is unchanged, and predictions reference this dataset.
 */
export const validateBenchmarkCampaignResults = (
  planInput: BenchmarkCampaignPlanV1,
  resultsInput: BenchmarkCampaignResult[],
): BenchmarkModelRun[] => {
  if (!Array.isArray(resultsInput)) throw new Error('campaign results must be an array')
  if (resultsInput.length !== planInput.plannedRuns.length) {
    throw new Error('campaign must contain exactly one result for every planned run')
  }
  const expected = new Map(planInput.plannedRuns.map((run) => [run.runId, run]))
  const seen = new Set<string>()
  const allowedClips = new Set(planInput.clipIds)
  const resultsByRunId = new Map<string, BenchmarkCampaignResult>()

  resultsInput.forEach((result) => {
    const runId = required(result.runId, 'runId')
    const planned = expected.get(runId)
    if (!planned) throw new Error(`Unexpected campaign run: ${runId}`)
    if (seen.has(runId)) throw new Error(`Duplicate campaign result: ${runId}`)
    seen.add(runId)

    const fields = [
      'modelName', 'modelVersion', 'appCommit', 'delegate', 'thresholdProfile',
    ] as const
    fields.forEach((field) => {
      if (result[field] !== planned[field]) {
        throw new Error(`${runId} metadata mismatch: ${field}`)
      }
    })
    if (!Array.isArray(result.predictions)) throw new Error(`${runId}.predictions must be an array`)
    const eventIds = new Set<string>()
    result.predictions.forEach((prediction: PredictedShot) => {
      if (!allowedClips.has(prediction.clipId)) {
        throw new Error(`${runId} contains a prediction outside the campaign dataset`)
      }
      const eventId = required(prediction.eventId, `${runId}.eventId`)
      const key = `${prediction.clipId}|${eventId}`
      if (eventIds.has(key)) throw new Error(`${runId} contains duplicate eventId ${eventId}`)
      eventIds.add(key)
    })
    resultsByRunId.set(runId, result)
  })

  return planInput.plannedRuns.map((planned) => {
    const result = resultsByRunId.get(planned.runId)
    if (!result) throw new Error(`Missing campaign result: ${planned.runId}`)
    return result
  })
}
