import {
  AnnotationOutcome,
  BenchmarkExercise,
  BenchmarkManifestV1,
  HumanAnnotationFileV1,
  validateBenchmarkManifest,
  validateHumanAnnotation,
} from './benchmarkDataset'
import { validateBenchmarkAnnotationBundle } from './benchmarkAnnotationBundle'

type CsvRow = Record<string, string>

const MAX_CSV_CHARS = 10_000_000

const parseRows = (input: string): string[][] => {
  if (typeof input !== 'string' || input.length === 0) throw new Error('CSV input is empty')
  if (input.length > MAX_CSV_CHARS) throw new Error('CSV input exceeds the 10 MB limit')

  const source = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  let afterQuote = false

  const finishField = () => {
    row.push(field)
    field = ''
    afterQuote = false
  }
  const finishRow = () => {
    finishField()
    if (row.some((cell) => cell.trim().length > 0)) rows.push(row)
    row = []
  }

  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]
    if (quoted) {
      if (char === '"') {
        if (source[index + 1] === '"') {
          field += '"'
          index += 1
        } else {
          quoted = false
          afterQuote = true
        }
      } else {
        field += char
      }
      continue
    }

    if (afterQuote && char !== ',' && char !== '\r' && char !== '\n') {
      throw new Error('CSV contains characters after a closing quote')
    }
    if (char === '"' && field.length === 0 && !afterQuote) {
      quoted = true
    } else if (char === ',') {
      finishField()
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1
      finishRow()
    } else {
      field += char
    }
  }

  if (quoted) throw new Error('CSV contains an unterminated quoted field')
  if (field.length > 0 || row.length > 0 || afterQuote) finishRow()
  if (rows.length < 2) throw new Error('CSV must contain a header and at least one data row')

  const headers = rows[0].map((header) => header.trim())
  if (headers.some((header) => header.length === 0)) throw new Error('CSV contains an empty column name')
  if (new Set(headers).size !== headers.length) throw new Error('CSV contains duplicate column names')

  return rows.map((cells, index) => {
    if (cells.length !== headers.length) {
      throw new Error(`CSV row ${index + 2} has ${cells.length} cells; expected ${headers.length}`)
    }
    return cells
  })
}

const records = (input: string): CsvRow[] => {
  const parsed = parseRows(input)
  const headers = parsed[0].map((header) => header.trim())
  return parsed.slice(1).map((cells) =>
    Object.fromEntries(headers.map((header, index) => [header, cells[index].trim()])),
  )
}

const requireColumns = (rows: CsvRow[], required: string[]): void => {
  const available = new Set(Object.keys(rows[0] ?? {}))
  const missing = required.filter((column) => !available.has(column))
  if (missing.length) throw new Error(`CSV is missing required columns: ${missing.join(', ')}`)
}

const required = (row: CsvRow, field: string): string => {
  const value = row[field]?.trim()
  if (!value) throw new Error(`CSV field ${field} is required`)
  return value
}

const number = (row: CsvRow, field: string, minimum = 0): number => {
  const raw = required(row, field)
  if (!/^(?:\d+)(?:\.\d+)?$/.test(raw)) throw new Error(`CSV field ${field} must be a number`)
  const value = Number(raw)
  if (!Number.isFinite(value) || value < minimum) throw new Error(`CSV field ${field} must be >= ${minimum}`)
  return value
}

const oneOf = <T extends string>(value: string, allowed: readonly T[], field: string): T => {
  if (!allowed.includes(value as T)) throw new Error(`CSV field ${field} has an unsupported value`)
  return value as T
}

const resolution = (row: CsvRow): { width: number; height: number } => {
  const match = /^(\d{1,5})\s*[x×]\s*(\d{1,5})$/i.exec(required(row, 'resolution'))
  if (!match || Number(match[1]) < 1 || Number(match[2]) < 1) {
    throw new Error('CSV field resolution must use WIDTHxHEIGHT, for example 1920x1080')
  }
  return { width: Number(match[1]), height: Number(match[2]) }
}

/** Converts the documented one-row-per-clip worksheet into the validated manifest contract. */
export const benchmarkManifestFromCsv = (
  csv: string,
  metadata: { createdAt: string; exercise: BenchmarkExercise },
): BenchmarkManifestV1 => {
  const rows = records(csv)
  requireColumns(rows, [
    'benchmarkId', 'protocolVersion', 'clipId', 'subjectId', 'assetRef', 'consentStatus',
    'consentEvidenceRef', 'inclusionStatus', 'exclusionReason', 'deviceModel', 'osVersion',
    'camera', 'resolution', 'fps', 'orientation', 'durationMs', 'lighting', 'cameraDistance',
    'cameraAngle', 'occlusion', 'appVersion', 'appCommit', 'yoloModel', 'movenetModel',
    'delegate', 'thresholdProfile',
  ])
  const benchmarkId = required(rows[0], 'benchmarkId')
  const protocolVersion = required(rows[0], 'protocolVersion')
  const clips = rows.map((row, index) => {
    if (required(row, 'benchmarkId') !== benchmarkId || required(row, 'protocolVersion') !== protocolVersion) {
      throw new Error(`CSV row ${index + 2} changes benchmarkId or protocolVersion`)
    }
    const inclusion = oneOf(required(row, 'inclusionStatus'), ['IN_SCOPE', 'EXCLUDED'] as const, 'inclusionStatus')
    const exclusionReason = row.exclusionReason?.trim() || undefined
    const dimensions = resolution(row)
    return {
      clipId: required(row, 'clipId'),
      subjectId: required(row, 'subjectId'),
      assetRef: required(row, 'assetRef'),
      consentStatus: oneOf(required(row, 'consentStatus'), ['AUTHORIZED'] as const, 'consentStatus'),
      consentEvidenceRef: required(row, 'consentEvidenceRef'),
      inclusion,
      ...(exclusionReason ? { exclusionReason } : {}),
      capture: {
        deviceModel: required(row, 'deviceModel'),
        osVersion: required(row, 'osVersion'),
        camera: oneOf(required(row, 'camera'), ['REAR', 'FRONT'] as const, 'camera'),
        ...dimensions,
        fps: number(row, 'fps', 1),
        orientation: oneOf(required(row, 'orientation'), ['LANDSCAPE', 'PORTRAIT'] as const, 'orientation'),
        durationMs: number(row, 'durationMs', 1),
      },
      conditions: {
        lighting: oneOf(required(row, 'lighting'), ['LOW', 'NORMAL', 'BRIGHT'] as const, 'lighting'),
        distance: oneOf(required(row, 'cameraDistance'), ['KNOWN_STANDARD', 'NEAR', 'FAR', 'UNKNOWN'] as const, 'cameraDistance'),
        cameraAngle: oneOf(required(row, 'cameraAngle'), ['FRONT', 'SIDE', 'OBLIQUE', 'UNKNOWN'] as const, 'cameraAngle'),
        occlusion: oneOf(required(row, 'occlusion'), ['NONE', 'PARTIAL', 'SEVERE'] as const, 'occlusion'),
      },
      software: {
        appVersion: required(row, 'appVersion'),
        appCommit: required(row, 'appCommit'),
        yoloModel: required(row, 'yoloModel'),
        moveNetModel: required(row, 'movenetModel'),
        delegate: required(row, 'delegate'),
        thresholdProfile: required(row, 'thresholdProfile'),
      },
    }
  })
  return validateBenchmarkManifest({
    schemaVersion: '1.0',
    benchmarkId,
    protocolVersion,
    exercise: metadata.exercise,
    createdAt: metadata.createdAt,
    clips,
  })
}

/** Converts the documented one-row-per-attempt worksheet into independent annotation files. */
export const independentAnnotationsFromCsv = (
  csv: string,
  manifestInput: unknown,
  createdAt: string,
): HumanAnnotationFileV1[] => {
  const manifest = validateBenchmarkManifest(manifestInput)
  const rows = records(csv)
  requireColumns(rows, [
    'benchmarkId', 'clipId', 'annotationId', 'annotatorId', 'annotationPhase',
    'attemptId', 'timestampMs', 'outcome', 'eventVisible',
  ])
  const groups = new Map<string, CsvRow[]>()
  rows.forEach((row) => {
    if (required(row, 'benchmarkId') !== manifest.benchmarkId) throw new Error('annotation CSV benchmarkId does not match manifest')
    if (required(row, 'annotationPhase') !== 'INDEPENDENT') {
      throw new Error('annotation CSV import supports independent annotations only; adjudication must retain explicit source mapping')
    }
    const annotationId = required(row, 'annotationId')
    const group = groups.get(annotationId) ?? []
    group.push(row)
    groups.set(annotationId, group)
  })

  return [...groups.values()].map((group) => {
    const first = group[0]
    const clipId = required(first, 'clipId')
    const clip = manifest.clips.find((item) => item.clipId === clipId)
    if (!clip || clip.inclusion !== 'IN_SCOPE') throw new Error('annotation CSV clipId must reference an in-scope manifest clip')
    const annotationId = required(first, 'annotationId')
    const annotatorId = required(first, 'annotatorId')
    if (group.some((row) => required(row, 'clipId') !== clipId
      || required(row, 'annotatorId') !== annotatorId
      || required(row, 'annotationPhase') !== 'INDEPENDENT')) {
      throw new Error(`annotation ${annotationId} contains inconsistent clip or annotator metadata`)
    }
    const attempts = group.map((row) => {
      const visible = oneOf(required(row, 'eventVisible').toLowerCase(), ['true', 'false'] as const, 'eventVisible') === 'true'
      return {
        attemptId: required(row, 'attemptId'),
        timestampMs: number(row, 'timestampMs'),
        outcome: oneOf(required(row, 'outcome'), ['MADE', 'MISS', 'AIRBALL', 'UNCERTAIN'] as const, 'outcome') as AnnotationOutcome,
        eventVisible: visible,
      }
    })
    return validateHumanAnnotation({
      schemaVersion: '1.1',
      benchmarkId: manifest.benchmarkId,
      clipId,
      annotationId,
      annotatorId,
      phase: 'INDEPENDENT',
      revision: 1,
      createdAt,
      attempts,
    }, clip.capture.durationMs)
  })
}


/** Converts all adjudication rows in a worksheet, validating the complete multi-clip bundle. */
export const adjudicatedAnnotationsFromCsv = (
  csv: string,
  manifestInput: unknown,
  independentAnnotations: HumanAnnotationFileV1[],
): HumanAnnotationFileV1[] => {
  const manifest = validateBenchmarkManifest(manifestInput)
  const rows = records(csv)
  requireColumns(rows, [
    'benchmarkId', 'clipId', 'annotationId', 'adjudicatorId', 'revision', 'createdAt',
    'sourceAnnotationAId', 'sourceAnnotationBId', 'sourceAttemptAId', 'sourceAttemptBId',
    'finalAttemptId', 'finalTimestampMs', 'finalOutcome', 'finalEventVisible', 'decision', 'reason',
  ])
  if (independentAnnotations.some((annotation) => annotation.phase !== 'INDEPENDENT')) {
    throw new Error('adjudication CSV requires independent source annotations only')
  }

  const groups = new Map<string, CsvRow[]>()
  rows.forEach((row) => {
    if (required(row, 'benchmarkId') !== manifest.benchmarkId) {
      throw new Error('adjudication CSV benchmarkId does not match manifest')
    }
    const annotationId = required(row, 'annotationId')
    const group = groups.get(annotationId) ?? []
    group.push(row)
    groups.set(annotationId, group)
  })

  const annotations = [...groups.values()].map((group) => {
    const first = group[0]
    const benchmarkId = required(first, 'benchmarkId')
    const clipId = required(first, 'clipId')
    const annotationId = required(first, 'annotationId')
    const adjudicatorId = required(first, 'adjudicatorId')
    const createdAt = required(first, 'createdAt')
    const revision = number(first, 'revision', 1)
    const sourceAnnotationAId = required(first, 'sourceAnnotationAId')
    const sourceAnnotationBId = required(first, 'sourceAnnotationBId')
    const clip = manifest.clips.find((item) => item.clipId === clipId)
    if (!clip || clip.inclusion !== 'IN_SCOPE') {
      throw new Error('adjudication CSV clipId must reference an in-scope manifest clip')
    }
    if (sourceAnnotationAId === sourceAnnotationBId) {
      throw new Error('adjudication source annotations must be distinct')
    }

    const sameMetadata = (row: CsvRow): boolean =>
      required(row, 'benchmarkId') === benchmarkId
      && required(row, 'clipId') === clipId
      && required(row, 'annotationId') === annotationId
      && required(row, 'adjudicatorId') === adjudicatorId
      && required(row, 'createdAt') === createdAt
      && number(row, 'revision', 1) === revision
      && required(row, 'sourceAnnotationAId') === sourceAnnotationAId
      && required(row, 'sourceAnnotationBId') === sourceAnnotationBId
    if (group.some((row) => !sameMetadata(row))) {
      throw new Error(`adjudication ${annotationId} contains inconsistent metadata`)
    }

    const orderedSources = independentAnnotations
      .filter((annotation) => annotation.clipId === clipId)
      .sort((a, b) => a.annotationId.localeCompare(b.annotationId))
    if (orderedSources.length !== 2
      || orderedSources[0].annotationId !== sourceAnnotationAId
      || orderedSources[1].annotationId !== sourceAnnotationBId) {
      throw new Error('adjudication CSV source annotation IDs must match deterministic source A/B ordering')
    }

    const finalAttempts = new Map<string, {
      attemptId: string
      timestampMs: number
      outcome: AnnotationOutcome
      eventVisible: boolean
    }>()
    const resolutions = group.map((row, index) => {
      const sourceAttemptAId = row.sourceAttemptAId.trim() || null
      const sourceAttemptBId = row.sourceAttemptBId.trim() || null
      const finalAttemptId = row.finalAttemptId.trim() || null
      const decision = oneOf(required(row, 'decision'), ['AGREED', 'ADJUDICATED', 'REJECTED'] as const, 'decision')
      const reason = row.reason.trim() || undefined

      const finalTimestamp = row.finalTimestampMs.trim()
      const finalOutcome = row.finalOutcome.trim()
      const finalVisible = row.finalEventVisible.trim()
      if (finalAttemptId) {
        if (!finalTimestamp || !finalOutcome || !finalVisible) {
          throw new Error(`adjudication CSV row ${index + 2} must provide all final attempt fields`)
        }
        if (finalAttempts.has(finalAttemptId)) throw new Error(`Duplicate finalAttemptId: ${finalAttemptId}`)
        finalAttempts.set(finalAttemptId, {
          attemptId: finalAttemptId,
          timestampMs: number(row, 'finalTimestampMs'),
          outcome: oneOf(finalOutcome, ['MADE', 'MISS', 'AIRBALL', 'UNCERTAIN'] as const, 'finalOutcome'),
          eventVisible: oneOf(finalVisible.toLowerCase(), ['true', 'false'] as const, 'finalEventVisible') === 'true',
        })
      } else if (finalTimestamp || finalOutcome || finalVisible) {
        throw new Error(`adjudication CSV row ${index + 2} has final attempt fields without finalAttemptId`)
      }

      return {
        finalAttemptId,
        sourceAttemptIds: [sourceAttemptAId, sourceAttemptBId] as [string | null, string | null],
        decision,
        ...(reason ? { reason } : {}),
      }
    })
    const resolutionCode = resolutions.some((item) => item.decision !== 'AGREED') ? 'ADJUDICATED' : 'AGREED'
    return validateHumanAnnotation({
      schemaVersion: '1.1',
      benchmarkId,
      clipId,
      annotationId,
      annotatorId: adjudicatorId,
      phase: 'ADJUDICATED',
      revision,
      createdAt,
      attempts: [...finalAttempts.values()],
      adjudication: {
        sourceAnnotationIds: [sourceAnnotationAId, sourceAnnotationBId],
        resolutionCode,
        resolutions,
      },
    }, clip.capture.durationMs)
  })

  validateBenchmarkAnnotationBundle(manifest, [...independentAnnotations, ...annotations])
  return annotations
}
