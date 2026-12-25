import { buildBenchmarkRepeatabilityReport } from '../benchmarkRepeatability'
import { createBenchmarkCampaignPlan } from '../benchmarkCampaign'

const manifest = {
  schemaVersion: '1.0',
  benchmarkId: 'repeatability-pilot-v1',
  protocolVersion: '1.0',
  exercise: 'FREE_THROW_STANDING',
  createdAt: '2026-12-25T10:00:00Z',
  clips: [{
    clipId: 'clip-001',
    subjectId: 'subject-001',
    assetRef: 'private-object-001',
    consentStatus: 'AUTHORIZED',
    consentEvidenceRef: 'consent-evidence-test-001',
    inclusion: 'IN_SCOPE',
    capture: {
      deviceModel: 'Samsung Galaxy S21 Ultra',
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
      appVersion: '1.0.0',
      appCommit: 'abc1234',
      yoloModel: 'best_640_float16',
      moveNetModel: 'movenet_lightning_192_int8',
      delegate: 'android-gpu',
      thresholdProfile: 'pilot-default-v1',
    },
  }],
}
const configuration = {
  configurationId: 'yolo-640',
  modelName: 'YOLO',
  modelVersion: 'best_640_float16',
  appCommit: 'abc1234',
  delegate: 'android-gpu',
  thresholdProfile: 'pilot-default-v1',
}
const plan = createBenchmarkCampaignPlan(manifest, 'campaign-repeat-001', [configuration], 2)
const result = (predictions: Array<{ eventId: string; timestampMs: number; outcome?: 'MADE' | 'MISS' | 'AIRBALL' | 'UNCERTAIN' }>) => ({
  runId: 'campaign-repeat-001-yolo-640-r1',
  modelName: 'YOLO',
  modelVersion: 'best_640_float16',
  appCommit: 'abc1234',
  delegate: 'android-gpu',
  thresholdProfile: 'pilot-default-v1',
  predictions: predictions.map((item) => ({ clipId: 'clip-001', ...item })),
})
const results = [
  result([
    { eventId: 'event-1', timestampMs: 2500, outcome: 'MADE' },
    { eventId: 'event-2', timestampMs: 7500, outcome: 'MISS' },
  ]),
  {
    ...result([
      { eventId: 'event-1', timestampMs: 2600, outcome: 'MADE' },
      { eventId: 'event-2', timestampMs: 7700, outcome: 'AIRBALL' },
    ]),
    runId: 'campaign-repeat-001-yolo-640-r2',
  },
]

describe('buildBenchmarkRepeatabilityReport', () => {
  it('measures count, timestamp and outcome stability against repetition one', () => {
    const report = buildBenchmarkRepeatabilityReport(plan, results)
    const comparison = report.configurations[0].comparisons[0]
    expect(comparison).toMatchObject({
      runId: 'campaign-repeat-001-yolo-640-r2',
      repetition: 2,
      clipCount: 1,
      clipsWithEqualCount: 1,
      countAgreementRate: 1,
      meanAbsoluteCountDelta: 0,
      matchedEvents: 2,
      unmatchedBaselineEvents: 0,
      unmatchedComparedEvents: 0,
      meanAbsoluteTimestampDriftMs: 150,
      outcomeComparableSamples: 2,
      outcomeAgreementRate: 0.5,
    })
  })

  it('reports zero-count stability without fabricating timestamp or outcome rates', () => {
    const emptyResults = results.map((item) => ({ ...item, predictions: [] }))
    const comparison = buildBenchmarkRepeatabilityReport(plan, emptyResults).configurations[0].comparisons[0]
    expect(comparison.meanAbsoluteCountDelta).toBe(0)
    expect(comparison.countAgreementRate).toBe(1)
    expect(comparison.meanAbsoluteTimestampDriftMs).toBeNull()
    expect(comparison.outcomeAgreementRate).toBeNull()
  })

  it('rejects invalid tolerances and incomplete campaign results', () => {
    expect(() => buildBenchmarkRepeatabilityReport(plan, results, -1)).toThrow('toleranceMs')
    expect(() => buildBenchmarkRepeatabilityReport(plan, results.slice(0, 1))).toThrow('exactly one result')
  })
})
