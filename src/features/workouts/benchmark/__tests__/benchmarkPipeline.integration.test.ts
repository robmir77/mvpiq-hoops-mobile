import { validateBenchmarkAnnotationBundle } from '../benchmarkAnnotationBundle'
import { parseAdjudicatedGroundTruth } from '../benchmarkDataset'
import { buildComparableBenchmarkReport } from '../comparableBenchmarkReport'
import { createBenchmarkCampaignPlan, validateBenchmarkCampaignResults } from '../benchmarkCampaign'
import { buildBenchmarkRepeatabilityReport } from '../benchmarkRepeatability'
import { evaluateBenchmarkAcceptance } from '../benchmarkAcceptance'

const manifest = {
  schemaVersion: '1.0',
  benchmarkId: 'pilot-e2e-synthetic-001',
  protocolVersion: '1.0',
  exercise: 'FREE_THROW_STANDING',
  createdAt: '2026-12-25T10:00:00Z',
  clips: [{
    clipId: 'clip-synthetic-001',
    subjectId: 'subject-synthetic-001',
    assetRef: 'private-synthetic-object-001',
    consentStatus: 'AUTHORIZED',
    consentEvidenceRef: 'consent-synthetic-001',
    inclusion: 'IN_SCOPE',
    capture: {
      deviceModel: 'Synthetic Android Device',
      osVersion: 'Android 15',
      camera: 'REAR',
      width: 1920,
      height: 1080,
      fps: 30,
      orientation: 'LANDSCAPE',
      durationMs: 12000,
    },
    conditions: {
      lighting: 'NORMAL',
      distance: 'KNOWN_STANDARD',
      cameraAngle: 'SIDE',
      occlusion: 'NONE',
    },
    software: {
      appVersion: '1.0.0-test',
      appCommit: 'synthetic-commit',
      yoloModel: 'synthetic-yolo',
      moveNetModel: 'synthetic-movenet',
      delegate: 'cpu-test',
      thresholdProfile: 'synthetic-profile',
    },
  }],
}

const annotations = [
  {
    schemaVersion: '1.1',
    benchmarkId: 'pilot-e2e-synthetic-001',
    clipId: 'clip-synthetic-001',
    annotationId: 'annotation-source-a',
    annotatorId: 'annotator-synthetic-a',
    phase: 'INDEPENDENT',
    revision: 1,
    createdAt: '2026-12-25T10:10:00Z',
    attempts: [{ attemptId: 'attempt-source-a', timestampMs: 4200, outcome: 'MADE', eventVisible: true }],
  },
  {
    schemaVersion: '1.1',
    benchmarkId: 'pilot-e2e-synthetic-001',
    clipId: 'clip-synthetic-001',
    annotationId: 'annotation-source-b',
    annotatorId: 'annotator-synthetic-b',
    phase: 'INDEPENDENT',
    revision: 1,
    createdAt: '2026-12-25T10:11:00Z',
    attempts: [{ attemptId: 'attempt-source-b', timestampMs: 4450, outcome: 'MADE', eventVisible: true }],
  },
  {
    schemaVersion: '1.1',
    benchmarkId: 'pilot-e2e-synthetic-001',
    clipId: 'clip-synthetic-001',
    annotationId: 'annotation-adjudicated',
    annotatorId: 'adjudicator-synthetic-c',
    phase: 'ADJUDICATED',
    revision: 1,
    createdAt: '2026-12-25T10:12:00Z',
    attempts: [{ attemptId: 'attempt-final', timestampMs: 4300, outcome: 'MADE', eventVisible: true }],
    adjudication: {
      sourceAnnotationIds: ['annotation-source-a', 'annotation-source-b'],
      resolutionCode: 'AGREED',
      resolutions: [{
        finalAttemptId: 'attempt-final',
        sourceAttemptIds: ['attempt-source-a', 'attempt-source-b'],
        decision: 'AGREED',
      }],
    },
  },
]

const configurations = [{
  configurationId: 'synthetic-config',
  modelName: 'Synthetic model',
  modelVersion: 'synthetic-v1',
  appCommit: 'synthetic-commit',
  delegate: 'cpu-test',
  thresholdProfile: 'synthetic-profile',
}]

describe('synthetic benchmark pipeline integration', () => {
  it('validates human ground truth, campaign runs, comparative metrics and acceptance gates end to end', () => {
    const bundle = validateBenchmarkAnnotationBundle(manifest, annotations)
    expect(bundle.clips).toHaveLength(1)

    const groundTruth = parseAdjudicatedGroundTruth(manifest, annotations[2])
    expect(groundTruth).toEqual([{
      clipId: 'clip-synthetic-001',
      attemptId: 'attempt-final',
      timestampMs: 4300,
      outcome: 'MADE',
      eventVisible: true,
    }])

    const plan = createBenchmarkCampaignPlan(manifest, 'synthetic-campaign-001', configurations, 3)
    const campaignResults = plan.plannedRuns.map((run) => ({
      runId: run.runId,
      modelName: run.modelName,
      modelVersion: run.modelVersion,
      appCommit: run.appCommit,
      delegate: run.delegate,
      thresholdProfile: run.thresholdProfile,
      predictions: [{
        clipId: 'clip-synthetic-001',
        eventId: 'synthetic-event-001',
        timestampMs: 4300,
        outcome: 'MADE' as const,
      }],
    }))
    const validatedResults = validateBenchmarkCampaignResults(plan, campaignResults)
    expect(validatedResults).toHaveLength(3)

    const comparative = buildComparableBenchmarkReport(manifest, annotations, [campaignResults[0]])
    expect(comparative.dataset).toMatchObject({
      totalClips: 1,
      includedClips: 1,
      visibleAttempts: 1,
    })
    expect(comparative.runs[0].overall.eventDetection.f1).toBe(1)
    expect(comparative.runs[0].overall.count.meanAbsoluteError).toBe(0)
    const serializedReport = JSON.stringify(comparative)
    expect(serializedReport).not.toContain('subject-synthetic-001')
    expect(serializedReport).not.toContain('private-synthetic-object-001')
    expect(serializedReport).not.toContain('annotator-synthetic-a')
    expect(serializedReport).not.toContain('consent-synthetic-001')

    const repeatability = buildBenchmarkRepeatabilityReport(plan, validatedResults)
    expect(repeatability.configurations[0].repetitions).toBe(3)
    expect(repeatability.configurations[0].comparisons.every((item) => item.countAgreementRate === 1)).toBe(true)

    const acceptance = evaluateBenchmarkAcceptance(comparative, repeatability)
    expect(acceptance.decision).toBe('INSUFFICIENT_SAMPLE')
    expect(acceptance.datasetAdequacy.status).toBe('INSUFFICIENT_SAMPLE')
    expect(acceptance.disclaimer).toContain('PROVISIONAL ONLY')
  })

  it('rejects attempt identifiers reused across source and adjudicated annotations', () => {
    const duplicated = JSON.parse(JSON.stringify(annotations)) as typeof annotations
    duplicated[1].attempts[0].attemptId = 'attempt-source-a'
    expect(() => validateBenchmarkAnnotationBundle(manifest, duplicated)).toThrow(
      'attemptIds must be unique across both source annotations and adjudication',
    )
  })
})
