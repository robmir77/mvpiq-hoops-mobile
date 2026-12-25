import {
  BenchmarkManifestV1,
  HumanAnnotationFileV1,
  validateBenchmarkManifest,
  validateHumanAnnotation,
} from './benchmarkDataset'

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

    bundles.push({
      clipId: clip.clipId,
      independentAnnotations: [independent[0], independent[1]],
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
