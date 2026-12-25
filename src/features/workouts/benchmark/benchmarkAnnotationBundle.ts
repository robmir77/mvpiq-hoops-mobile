import {
  BenchmarkManifestV1,
  HumanAnnotationFileV1,
  validateBenchmarkManifest,
  validateHumanAnnotation,
} from './benchmarkDataset'

/** Candidate tolerance for human event-time agreement; must be calibrated on the pilot dataset. */
export const PROPOSED_ANNOTATION_MATCH_TOLERANCE_MS = 1000

export interface ValidatedClipAnnotationBundle {
  clipId: string
  independentAnnotations: [HumanAnnotationFileV1, HumanAnnotationFileV1]
  adjudicatedAnnotation: HumanAnnotationFileV1
}

/**
 * Validates the complete human-annotation chain for every in-scope clip:
 * exactly two independent annotations from different annotators, followed
 * by one adjudicated record that references those exact source annotation IDs.
 */
export const validateBenchmarkAnnotationBundle = (
  manifestInput: unknown,
  annotationInputs: unknown[],
): { manifest: BenchmarkManifestV1; clips: ValidatedClipAnnotationBundle[] } => {
  const manifest = validateBenchmarkManifest(manifestInput)
  if (!Array.isArray(annotationInputs) || annotationInputs.length === 0) {
    throw new Error('annotation bundle must contain annotation files')
  }

  const clipById = new Map(manifest.clips.map((clip) => [clip.clipId, clip]))
  const annotationIds = new Set<string>()
  const annotations = annotationInputs.map((input) => {
    if (typeof input !== 'object' || input === null || Array.isArray(input)) {
      throw new Error('annotation file must be an object')
    }
    const candidate = input as Record<string, unknown>
    const clipId = typeof candidate.clipId === 'string' ? candidate.clipId : ''
    const clip = clipById.get(clipId)
    if (!clip) throw new Error('annotation clipId is not present in the manifest')
    if (candidate.benchmarkId !== manifest.benchmarkId) {
      throw new Error('annotation benchmarkId does not match manifest')
    }
    const annotation = validateHumanAnnotation(input, clip.capture.durationMs)
    if (annotationIds.has(annotation.annotationId)) {
      throw new Error(`Duplicate annotationId: ${annotation.annotationId}`)
    }
    annotationIds.add(annotation.annotationId)
    return annotation
  })

  const bundles: ValidatedClipAnnotationBundle[] = []
  manifest.clips.filter((clip) => clip.inclusion === 'IN_SCOPE').forEach((clip) => {
    const forClip = annotations.filter((annotation) => annotation.clipId === clip.clipId)
    const independent = forClip.filter((annotation) => annotation.phase === 'INDEPENDENT')
    const adjudicated = forClip.filter((annotation) => annotation.phase === 'ADJUDICATED')

    if (independent.length !== 2) {
      throw new Error(`${clip.clipId} must have exactly two independent annotations`)
    }
    if (adjudicated.length !== 1) {
      throw new Error(`${clip.clipId} must have exactly one adjudicated annotation`)
    }
    if (independent[0].annotatorId === independent[1].annotatorId) {
      throw new Error(`${clip.clipId} independent annotations must come from distinct annotators`)
    }

    const finalAnnotation = adjudicated[0]
    const sourceIds = finalAnnotation.adjudication?.sourceAnnotationIds ?? []
    const expectedIds = independent.map((annotation) => annotation.annotationId).sort()
    if (sourceIds.length !== 2 || [...sourceIds].sort().some((id, index) => id !== expectedIds[index])) {
      throw new Error(`${clip.clipId} adjudication must reference the two independent annotations`)
    }
    if (independent.some((annotation) => annotation.annotatorId === finalAnnotation.annotatorId)) {
      throw new Error(`${clip.clipId} adjudicator must be distinct from the independent annotators`)
    }

    const [sourceA, sourceB] = [...independent].sort((a, b) => a.annotationId.localeCompare(b.annotationId))
    const resolutions = finalAnnotation.adjudication?.resolutions ?? []
    const sourceAIds = new Set(sourceA.attempts.map((attempt) => attempt.attemptId))
    const sourceBIds = new Set(sourceB.attempts.map((attempt) => attempt.attemptId))
    const finalIds = new Set(finalAnnotation.attempts.map((attempt) => attempt.attemptId))
    const coveredSourceA = new Set<string>()
    const coveredSourceB = new Set<string>()
    const coveredFinal = new Set<string>()
    const allAttemptIds = new Set([...sourceAIds, ...sourceBIds, ...finalIds])
    if (allAttemptIds.size !== sourceAIds.size + sourceBIds.size + finalIds.size) {
      throw new Error(`${clip.clipId} attemptIds must be unique across both source annotations and adjudication`)
    }
    resolutions.forEach((resolution) => {
      const [sourceAId, sourceBId] = resolution.sourceAttemptIds
      if (sourceAId && (!sourceAIds.has(sourceAId) || coveredSourceA.has(sourceAId))) {
        throw new Error(`${clip.clipId} adjudication references an unknown or repeated attempt from source A`)
      }
      if (sourceBId && (!sourceBIds.has(sourceBId) || coveredSourceB.has(sourceBId))) {
        throw new Error(`${clip.clipId} adjudication references an unknown or repeated attempt from source B`)
      }
      if (sourceAId) coveredSourceA.add(sourceAId)
      if (sourceBId) coveredSourceB.add(sourceBId)

      const finalId = resolution.finalAttemptId
      if (finalId && (!finalIds.has(finalId) || coveredFinal.has(finalId))) {
        throw new Error(`${clip.clipId} adjudication references an unknown or repeated final attempt`)
      }
      if (finalId) coveredFinal.add(finalId)

      if (resolution.decision === 'AGREED') {
        const a = sourceA.attempts.find((attempt) => attempt.attemptId === sourceAId)
        const b = sourceB.attempts.find((attempt) => attempt.attemptId === sourceBId)
        const finalAttempt = resolution.finalAttemptId
          ? finalAnnotation.attempts.find((attempt) => attempt.attemptId === resolution.finalAttemptId)
          : undefined
        if (!a || !b || !finalAttempt || a.outcome !== b.outcome || a.eventVisible !== b.eventVisible
          || finalAttempt.outcome !== a.outcome || finalAttempt.eventVisible !== a.eventVisible
          || Math.abs(a.timestampMs - b.timestampMs) > PROPOSED_ANNOTATION_MATCH_TOLERANCE_MS
          || Math.abs(finalAttempt.timestampMs - a.timestampMs) > PROPOSED_ANNOTATION_MATCH_TOLERANCE_MS
          || Math.abs(finalAttempt.timestampMs - b.timestampMs) > PROPOSED_ANNOTATION_MATCH_TOLERANCE_MS) {
          throw new Error(`${clip.clipId} AGREED resolution must have matching outcomes, visibility and timestamps within the proposed tolerance`)
        }
      }
    })
    if (coveredSourceA.size !== sourceA.attempts.length || coveredSourceB.size !== sourceB.attempts.length) {
      throw new Error(`${clip.clipId} adjudication must account for every source attempt`)
    }
    if (coveredFinal.size !== finalAnnotation.attempts.length) {
      throw new Error(`${clip.clipId} adjudication must account for every final attempt`)
    }
    const hasDisputedResolution = resolutions.some((resolution) => resolution.decision !== 'AGREED')
    if (finalAnnotation.adjudication?.resolutionCode === 'AGREED' && hasDisputedResolution) {
      throw new Error(`${clip.clipId} resolutionCode AGREED cannot contain adjudicated or rejected resolutions`)
    }
    if (finalAnnotation.adjudication?.resolutionCode === 'ADJUDICATED' && !hasDisputedResolution) {
      throw new Error(`${clip.clipId} resolutionCode ADJUDICATED requires at least one non-agreement resolution`)
    }

    bundles.push({
      clipId: clip.clipId,
      independentAnnotations: [sourceA, sourceB],
      adjudicatedAnnotation: finalAnnotation,
    })
  })

  const excludedIds = new Set(manifest.clips
    .filter((clip) => clip.inclusion === 'EXCLUDED')
    .map((clip) => clip.clipId))
  if (annotations.some((annotation) => excludedIds.has(annotation.clipId))) {
    throw new Error('excluded clips cannot contain benchmark annotations')
  }

  return { manifest, clips: bundles }
}
