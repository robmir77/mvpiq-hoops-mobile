import type { GroundTruthShot } from './shotBenchmarkMetrics'

export type BenchmarkExercise = 'FREE_THROW_STANDING'
export type ClipInclusion = 'IN_SCOPE' | 'EXCLUDED'
export type AnnotationPhase = 'INDEPENDENT' | 'ADJUDICATED'
export type AnnotationOutcome = 'MADE' | 'MISS' | 'AIRBALL' | 'UNCERTAIN'

export interface BenchmarkClipManifest {
  clipId: string
  subjectId: string
  assetRef: string
  consentStatus: 'AUTHORIZED'
  consentEvidenceRef: string
  inclusion: ClipInclusion
  exclusionReason?: 'NOT_TARGET_EXERCISE' | 'INSUFFICIENT_VISIBILITY' | 'CORRUPT_MEDIA' | 'PROTOCOL_DEVIATION'
  capture: {
    deviceModel: string
    osVersion: string
    camera: 'REAR' | 'FRONT'
    width: number
    height: number
    fps: number
    orientation: 'LANDSCAPE' | 'PORTRAIT'
    durationMs: number
  }
  conditions: {
    lighting: 'LOW' | 'NORMAL' | 'BRIGHT'
    distance: 'KNOWN_STANDARD' | 'NEAR' | 'FAR' | 'UNKNOWN'
    cameraAngle: 'FRONT' | 'SIDE' | 'OBLIQUE' | 'UNKNOWN'
    occlusion: 'NONE' | 'PARTIAL' | 'SEVERE'
  }
  software: {
    appVersion: string
    appCommit: string
    yoloModel: string
    moveNetModel: string
    delegate: string
    thresholdProfile: string
  }
}

export interface BenchmarkManifestV1 {
  schemaVersion: '1.0'
  benchmarkId: string
  protocolVersion: string
  exercise: BenchmarkExercise
  createdAt: string
  clips: BenchmarkClipManifest[]
}

export interface HumanShotAttempt {
  attemptId: string
  timestampMs: number
  outcome: AnnotationOutcome
  eventVisible: boolean
}

export interface AdjudicationResolution {
  finalAttemptId: string | null
  sourceAttemptIds: [string | null, string | null]
  decision: 'AGREED' | 'ADJUDICATED' | 'REJECTED'
  reason?: string
}

export interface HumanAnnotationFileV1 {
  schemaVersion: '1.0'
  benchmarkId: string
  clipId: string
  annotationId: string
  annotatorId: string
  phase: AnnotationPhase
  revision: number
  createdAt: string
  attempts: HumanShotAttempt[]
  adjudication?: {
    sourceAnnotationIds: [string, string]
    resolutionCode: 'AGREED' | 'ADJUDICATED'
    resolutions: AdjudicationResolution[]
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const requiredString = (value: unknown, field: string): string => {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${field} is required`)
  }
  return value.trim()
}

const requiredNumber = (value: unknown, field: string, minimum = 0): number => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < minimum) {
    throw new Error(`${field} must be a finite number >= ${minimum}`)
  }
  return value
}

const opaqueId = (value: unknown, field: string): string => {
  const id = requiredString(value, field)
  if (!/^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$/.test(id) || id.includes('@')) {
    throw new Error(`${field} must be a pseudonymous identifier`)
  }
  return id
}

const oneOf = <T extends string>(value: unknown, values: readonly T[], field: string): T => {
  if (typeof value !== 'string' || !values.includes(value as T)) {
    throw new Error(`${field} has an unsupported value`)
  }
  return value as T
}

const isoDateTime = (value: unknown, field: string): string => {
  const date = requiredString(value, field)
  const match = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}:\d{2}(?:\.\d+)?(Z|[+-]\d{2}:\d{2})$/.exec(date)
  if (!match || !Number.isFinite(Date.parse(date))) {
    throw new Error(`${field} must be an ISO-8601 datetime with timezone`)
  }
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) {
    throw new Error(`${field} must be a valid calendar datetime`)
  }
  return date
}

const validateClip = (value: unknown, index: number): BenchmarkClipManifest => {
  const field = `clips[${index}]`
  if (!isRecord(value) || !isRecord(value.capture) || !isRecord(value.conditions) || !isRecord(value.software)) {
    throw new Error(`${field} must contain capture, conditions and software objects`)
  }
  const capture = value.capture
  const conditions = value.conditions
  const software = value.software
  const inclusion = oneOf(value.inclusion, ['IN_SCOPE', 'EXCLUDED'] as const, `${field}.inclusion`)
  const exclusionReason = value.exclusionReason === undefined
    ? undefined
    : oneOf(value.exclusionReason, [
      'NOT_TARGET_EXERCISE', 'INSUFFICIENT_VISIBILITY', 'CORRUPT_MEDIA', 'PROTOCOL_DEVIATION',
    ] as const, `${field}.exclusionReason`)

  if (inclusion === 'EXCLUDED' && !exclusionReason) {
    throw new Error(`${field}.exclusionReason is required for excluded clips`)
  }
  if (inclusion === 'IN_SCOPE' && exclusionReason) {
    throw new Error(`${field}.exclusionReason is not allowed for in-scope clips`)
  }

  const assetRef = requiredString(value.assetRef, `${field}.assetRef`)
  if (/^(https?:)?\/\//i.test(assetRef)) {
    throw new Error(`${field}.assetRef must be a private storage reference, not a URL`)
  }

  return {
    clipId: opaqueId(value.clipId, `${field}.clipId`),
    subjectId: opaqueId(value.subjectId, `${field}.subjectId`),
    assetRef,
    consentStatus: oneOf(value.consentStatus, ['AUTHORIZED'] as const, `${field}.consentStatus`),
    consentEvidenceRef: opaqueId(value.consentEvidenceRef, `${field}.consentEvidenceRef`),
    inclusion,
    ...(exclusionReason ? { exclusionReason } : {}),
    capture: {
      deviceModel: requiredString(capture.deviceModel, `${field}.capture.deviceModel`),
      osVersion: requiredString(capture.osVersion, `${field}.capture.osVersion`),
      camera: oneOf(capture.camera, ['REAR', 'FRONT'] as const, `${field}.capture.camera`),
      width: requiredNumber(capture.width, `${field}.capture.width`, 1),
      height: requiredNumber(capture.height, `${field}.capture.height`, 1),
      fps: requiredNumber(capture.fps, `${field}.capture.fps`, 1),
      orientation: oneOf(capture.orientation, ['LANDSCAPE', 'PORTRAIT'] as const, `${field}.capture.orientation`),
      durationMs: requiredNumber(capture.durationMs, `${field}.capture.durationMs`, 1),
    },
    conditions: {
      lighting: oneOf(conditions.lighting, ['LOW', 'NORMAL', 'BRIGHT'] as const, `${field}.conditions.lighting`),
      distance: oneOf(conditions.distance, ['KNOWN_STANDARD', 'NEAR', 'FAR', 'UNKNOWN'] as const, `${field}.conditions.distance`),
      cameraAngle: oneOf(conditions.cameraAngle, ['FRONT', 'SIDE', 'OBLIQUE', 'UNKNOWN'] as const, `${field}.conditions.cameraAngle`),
      occlusion: oneOf(conditions.occlusion, ['NONE', 'PARTIAL', 'SEVERE'] as const, `${field}.conditions.occlusion`),
    },
    software: {
      appVersion: requiredString(software.appVersion, `${field}.software.appVersion`),
      appCommit: requiredString(software.appCommit, `${field}.software.appCommit`),
      yoloModel: requiredString(software.yoloModel, `${field}.software.yoloModel`),
      moveNetModel: requiredString(software.moveNetModel, `${field}.software.moveNetModel`),
      delegate: requiredString(software.delegate, `${field}.software.delegate`),
      thresholdProfile: requiredString(software.thresholdProfile, `${field}.software.thresholdProfile`),
    },
  }
}

export const validateBenchmarkManifest = (value: unknown): BenchmarkManifestV1 => {
  if (!isRecord(value) || !Array.isArray(value.clips)) {
    throw new Error('manifest must be an object with a clips array')
  }
  if (value.schemaVersion !== '1.0') throw new Error('Unsupported manifest schemaVersion')
  const clips = value.clips.map(validateClip)
  const clipIds = new Set<string>()
  clips.forEach((clip) => {
    if (clipIds.has(clip.clipId)) throw new Error(`Duplicate clipId: ${clip.clipId}`)
    clipIds.add(clip.clipId)
  })
  if (clips.length === 0) throw new Error('manifest must contain at least one clip')

  return {
    schemaVersion: '1.0',
    benchmarkId: opaqueId(value.benchmarkId, 'benchmarkId'),
    protocolVersion: requiredString(value.protocolVersion, 'protocolVersion'),
    exercise: oneOf(value.exercise, ['FREE_THROW_STANDING'] as const, 'exercise'),
    createdAt: isoDateTime(value.createdAt, 'createdAt'),
    clips,
  }
}

export const validateHumanAnnotation = (
  value: unknown,
  clipDurationMs: number,
): HumanAnnotationFileV1 => {
  if (!isRecord(value) || !Array.isArray(value.attempts)) {
    throw new Error('annotation must be an object with an attempts array')
  }
  if (value.schemaVersion !== '1.0') throw new Error('Unsupported annotation schemaVersion')

  const phase = oneOf(value.phase, ['INDEPENDENT', 'ADJUDICATED'] as const, 'phase')
  const attempts = value.attempts.map((item, index): HumanShotAttempt => {
    const field = `attempts[${index}]`
    if (!isRecord(item)) throw new Error(`${field} must be an object`)
    const timestampMs = requiredNumber(item.timestampMs, `${field}.timestampMs`)
    if (timestampMs > clipDurationMs) throw new Error(`${field}.timestampMs exceeds clip duration`)
    const eventVisible = item.eventVisible
    if (typeof eventVisible !== 'boolean') throw new Error(`${field}.eventVisible must be boolean`)
    const outcome = oneOf(item.outcome, ['MADE', 'MISS', 'AIRBALL', 'UNCERTAIN'] as const, `${field}.outcome`)
    if (!eventVisible && outcome !== 'UNCERTAIN') {
      throw new Error(`${field}.outcome must be UNCERTAIN when eventVisible is false`)
    }
    return {
      attemptId: opaqueId(item.attemptId, `${field}.attemptId`),
      timestampMs,
      outcome,
      eventVisible,
    }
  })
  const attemptIds = new Set<string>()
  attempts.forEach((attempt) => {
    if (attemptIds.has(attempt.attemptId)) throw new Error(`Duplicate attemptId: ${attempt.attemptId}`)
    attemptIds.add(attempt.attemptId)
  })

  let adjudication: HumanAnnotationFileV1['adjudication']
  if (phase === 'ADJUDICATED') {
    if (!isRecord(value.adjudication) || !Array.isArray(value.adjudication.sourceAnnotationIds)
      || value.adjudication.sourceAnnotationIds.length !== 2) {
      throw new Error('adjudicated annotations require exactly two sourceAnnotationIds')
    }
    const sourceIds = value.adjudication.sourceAnnotationIds.map((id, index) =>
      opaqueId(id, `adjudication.sourceAnnotationIds[${index}]`),
    )
    if (sourceIds[0] === sourceIds[1]) throw new Error('adjudication source annotations must be distinct')
    if (!Array.isArray(value.adjudication.resolutions)) {
      throw new Error('adjudication.resolutions must be an array')
    }
    const resolutions = value.adjudication.resolutions.map((item, index): AdjudicationResolution => {
      const field = `adjudication.resolutions[${index}]`
      if (!isRecord(item) || !Array.isArray(item.sourceAttemptIds) || item.sourceAttemptIds.length !== 2) {
        throw new Error(`${field} must contain exactly two sourceAttemptIds`)
      }
      const sourceAttemptIds = item.sourceAttemptIds.map((id, sourceIndex) =>
        id === null ? null : opaqueId(id, `${field}.sourceAttemptIds[${sourceIndex}]`),
      ) as [string | null, string | null]
      const finalAttemptId = item.finalAttemptId === null
        ? null
        : opaqueId(item.finalAttemptId, `${field}.finalAttemptId`)
      const decision = oneOf(item.decision, ['AGREED', 'ADJUDICATED', 'REJECTED'] as const, `${field}.decision`)
      const reason = item.reason === undefined ? undefined : requiredString(item.reason, `${field}.reason`)
      if (decision === 'AGREED' && (!finalAttemptId || !sourceAttemptIds[0] || !sourceAttemptIds[1] || reason)) {
        throw new Error(`${field} AGREED requires a final attempt, both source attempts, and no reason`)
      }
      if (decision === 'ADJUDICATED' && (!finalAttemptId || (!sourceAttemptIds[0] && !sourceAttemptIds[1]) || !reason || reason.length < 10)) {
        throw new Error(`${field} ADJUDICATED requires a final attempt, at least one source attempt, and a reason of at least 10 characters`)
      }
      if (decision === 'REJECTED' && (finalAttemptId || (!sourceAttemptIds[0] && !sourceAttemptIds[1]) || !reason || reason.length < 10)) {
        throw new Error(`${field} REJECTED requires no final attempt, at least one source attempt, and a reason of at least 10 characters`)
      }
      return { finalAttemptId, sourceAttemptIds, decision, ...(reason ? { reason } : {}) }
    })
    adjudication = {
      sourceAnnotationIds: [sourceIds[0], sourceIds[1]],
      resolutionCode: oneOf(value.adjudication.resolutionCode, ['AGREED', 'ADJUDICATED'] as const, 'adjudication.resolutionCode'),
      resolutions,
    }
  } else if (value.adjudication !== undefined) {
    throw new Error('independent annotations cannot contain adjudication metadata')
  }

  const revision = requiredNumber(value.revision, 'revision', 1)
  if (!Number.isInteger(revision)) throw new Error('revision must be an integer >= 1')

  return {
    schemaVersion: '1.0',
    benchmarkId: opaqueId(value.benchmarkId, 'benchmarkId'),
    clipId: opaqueId(value.clipId, 'clipId'),
    annotationId: opaqueId(value.annotationId, 'annotationId'),
    annotatorId: opaqueId(value.annotatorId, 'annotatorId'),
    phase,
    revision,
    createdAt: isoDateTime(value.createdAt, 'createdAt'),
    attempts,
    ...(adjudication ? { adjudication } : {}),
  }
}

export const parseAdjudicatedGroundTruth = (
  manifestInput: unknown,
  annotationInput: unknown,
): GroundTruthShot[] => {
  const manifest = validateBenchmarkManifest(manifestInput)
  const annotation = validateHumanAnnotation(
    annotationInput,
    manifest.clips.find((clip) => clip.clipId === annotationInputClipId(annotationInput))?.capture.durationMs ?? -1,
  )
  if (annotation.phase !== 'ADJUDICATED') {
    throw new Error('Only adjudicated annotations can be used as benchmark ground truth')
  }
  if (annotation.benchmarkId !== manifest.benchmarkId) throw new Error('benchmarkId mismatch')
  const clip = manifest.clips.find((item) => item.clipId === annotation.clipId)
  if (!clip) throw new Error('annotation clipId is not present in the manifest')
  if (clip.inclusion !== 'IN_SCOPE') throw new Error('excluded clips cannot be evaluated')

  return annotation.attempts.map((attempt) => ({
    clipId: annotation.clipId,
    attemptId: attempt.attemptId,
    timestampMs: attempt.timestampMs,
    outcome: attempt.outcome,
    eventVisible: attempt.eventVisible,
  }))
}

const annotationInputClipId = (value: unknown): string =>
  isRecord(value) && typeof value.clipId === 'string' ? value.clipId : ''
