import { adjudicatedAnnotationsFromCsv, benchmarkManifestFromCsv, independentAnnotationsFromCsv } from '../benchmarkCsv'

const manifestHeader = 'benchmarkId,protocolVersion,clipId,subjectId,assetRef,consentStatus,consentEvidenceRef,inclusionStatus,exclusionReason,deviceModel,osVersion,camera,resolution,fps,orientation,durationMs,lighting,cameraDistance,cameraAngle,occlusion,appVersion,appCommit,yoloModel,movenetModel,delegate,thresholdProfile,captureSessionId'
const manifestRow = 'pilot-1,1.0,clip-001,subject-001,private/clip-001,AUTHORIZED,consent-001,IN_SCOPE,,Pixel 8,Android 15,REAR,1920x1080,30,LANDSCAPE,12000,NORMAL,KNOWN_STANDARD,FRONT,NONE,1.0,abc1234,yolo-v8,movenet-lightning,gpu,default,capture-001'
const manifestCsv = (row = manifestRow) => `${manifestHeader}\r\n${row}\r\n`

const manifest = () => benchmarkManifestFromCsv(manifestCsv(), {
  createdAt: '2026-12-26T07:00:00Z',
  exercise: 'FREE_THROW_STANDING',
})

describe('benchmark CSV interchange', () => {
  it('converts the documented clip worksheet to a validated manifest', () => {
    const result = manifest()
    expect(result.clips).toHaveLength(1)
    expect(result.clips[0].capture).toMatchObject({ width: 1920, height: 1080, fps: 30 })
    expect(result.clips[0].conditions.distance).toBe('KNOWN_STANDARD')
  })

  it('handles UTF-8 BOM, CRLF and quoted commas', () => {
    const csv = `\uFEFF${manifestHeader}\r\n${manifestRow.replace('Pixel 8', '"Pixel 8, Pro"')}\r\n`
    expect(benchmarkManifestFromCsv(csv, { createdAt: '2026-12-26T07:00:00Z', exercise: 'FREE_THROW_STANDING' })
      .clips[0].capture.deviceModel).toBe('Pixel 8, Pro')
  })

  it('rejects duplicate headers and rows with the wrong number of cells', () => {
    expect(() => benchmarkManifestFromCsv('a,a\n1,2', { createdAt: '2026-12-26T07:00:00Z', exercise: 'FREE_THROW_STANDING' }))
      .toThrow('duplicate column names')
    expect(() => benchmarkManifestFromCsv(`${manifestHeader}\n${manifestRow},extra`, {
      createdAt: '2026-12-26T07:00:00Z', exercise: 'FREE_THROW_STANDING',
    })).toThrow('expected')
  })

  it('rejects malformed quoting and unsupported consent states', () => {
    expect(() => benchmarkManifestFromCsv(`${manifestHeader}\n${manifestRow.replace('Pixel 8', '"Pixel 8')}\n`, {
      createdAt: '2026-12-26T07:00:00Z', exercise: 'FREE_THROW_STANDING',
    })).toThrow('unterminated')
    expect(() => benchmarkManifestFromCsv(manifestCsv(manifestRow.replace('AUTHORIZED', 'PENDING')), {
      createdAt: '2026-12-26T07:00:00Z', exercise: 'FREE_THROW_STANDING',
    })).toThrow('unsupported value')
  })

  it('rejects invalid resolution, protocol drift and duplicate clips', () => {
    expect(() => benchmarkManifestFromCsv(manifestCsv(manifestRow.replace('1920x1080', 'HD')), {
      createdAt: '2026-12-26T07:00:00Z', exercise: 'FREE_THROW_STANDING',
    })).toThrow('WIDTHxHEIGHT')
    expect(() => benchmarkManifestFromCsv(`${manifestHeader}\n${manifestRow}\n${manifestRow.replace('clip-001', 'clip-002').replace('1.0,clip-002', '2.0,clip-002')}\n`, {
      createdAt: '2026-12-26T07:00:00Z', exercise: 'FREE_THROW_STANDING',
    })).toThrow('changes benchmarkId or protocolVersion')
    expect(() => benchmarkManifestFromCsv(`${manifestHeader}\n${manifestRow}\n${manifestRow}\n`, {
      createdAt: '2026-12-26T07:00:00Z', exercise: 'FREE_THROW_STANDING',
    })).toThrow('Duplicate clipId')
  })

  it('converts independent attempt rows into annotation files grouped by annotationId', () => {
    const csv = [
      'benchmarkId,clipId,annotationId,annotatorId,annotationPhase,attemptId,timestampMs,outcome,eventVisible,notesCode',
      'pilot-1,clip-001,ann-a,annotator-a,INDEPENDENT,attempt-001,4200,MADE,true,',
      'pilot-1,clip-001,ann-a,annotator-a,INDEPENDENT,attempt-002,8000,MISS,true,',
      'pilot-1,clip-001,ann-b,annotator-b,INDEPENDENT,attempt-001,4250,MADE,true,',
    ].join('\n')
    const result = independentAnnotationsFromCsv(csv, manifest(), '2026-12-26T07:05:00Z')
    expect(result).toHaveLength(2)
    expect(result[0].attempts).toHaveLength(2)
    expect(result[0].attempts[0].attemptId).toBe('attempt-001')
    expect(result[1].attempts[0].attemptId).toBe('attempt-001')
  })

  it('rejects invalid phases, foreign clips, out-of-range timestamps and inconsistent groups', () => {
    const header = 'benchmarkId,clipId,annotationId,annotatorId,annotationPhase,attemptId,timestampMs,outcome,eventVisible'
    const row = 'pilot-1,clip-001,ann-a,annotator-a,ADJUDICATED,attempt-001,4200,MADE,true'
    expect(() => independentAnnotationsFromCsv(`${header}\n${row}`, manifest(), '2026-12-26T07:05:00Z'))
      .toThrow('supports independent annotations only')
    expect(() => independentAnnotationsFromCsv(`${header}\n${row.replace('clip-001', 'clip-999').replace('ADJUDICATED', 'INDEPENDENT')}`, manifest(), '2026-12-26T07:05:00Z'))
      .toThrow('in-scope manifest clip')
    expect(() => independentAnnotationsFromCsv(`${header}\n${row.replace('ADJUDICATED', 'INDEPENDENT').replace('4200', '13000')}`, manifest(), '2026-12-26T07:05:00Z'))
      .toThrow('exceeds clip duration')
    const inconsistent = `${header}\n${row.replace('ADJUDICATED', 'INDEPENDENT')}\n${row.replace('ADJUDICATED', 'INDEPENDENT').replace('annotator-a', 'annotator-b').replace('attempt-001', 'attempt-002')}`
    expect(() => independentAnnotationsFromCsv(inconsistent, manifest(), '2026-12-26T07:05:00Z'))
      .toThrow('inconsistent clip or annotator')
  })

  it('imports adjudication rows with explicit source-to-final mapping and validates the complete bundle', () => {
    const sourceCsv = [
      'benchmarkId,clipId,annotationId,annotatorId,annotationPhase,attemptId,timestampMs,outcome,eventVisible,notesCode',
      'pilot-1,clip-001,ann-a,annotator-a,INDEPENDENT,attempt-a,4200,MADE,true,',
      'pilot-1,clip-001,ann-b,annotator-b,INDEPENDENT,attempt-b,4250,MADE,true,',
    ].join('\n')
    const sources = independentAnnotationsFromCsv(sourceCsv, manifest(), '2026-12-26T07:05:00Z')
    const [sourceA, sourceB] = [...sources].sort((a, b) => a.annotationId.localeCompare(b.annotationId))
    const adjudicationCsv = [
      'benchmarkId,clipId,annotationId,adjudicatorId,revision,createdAt,sourceAnnotationAId,sourceAnnotationBId,sourceAttemptAId,sourceAttemptBId,finalAttemptId,finalTimestampMs,finalOutcome,finalEventVisible,decision,reason',
      `pilot-1,clip-001,ann-final,adjudicator-c,1,2026-12-26T07:10:00Z,${sourceA.annotationId},${sourceB.annotationId},attempt-a,attempt-b,final-001,4225,MADE,true,AGREED,`,
    ].join('\n')
    const [final] = adjudicatedAnnotationsFromCsv(adjudicationCsv, manifest(), sources)
    expect(final.phase).toBe('ADJUDICATED')
    expect(final.attempts).toEqual([{ attemptId: 'final-001', timestampMs: 4225, outcome: 'MADE', eventVisible: true }])
    expect(final.adjudication?.resolutionCode).toBe('AGREED')
  })

  it('rejects invalid adjudication mapping, repeated final IDs and metadata drift', () => {
    const sourceCsv = [
      'benchmarkId,clipId,annotationId,annotatorId,annotationPhase,attemptId,timestampMs,outcome,eventVisible,notesCode',
      'pilot-1,clip-001,ann-a,annotator-a,INDEPENDENT,attempt-a,4200,MADE,true,',
      'pilot-1,clip-001,ann-b,annotator-b,INDEPENDENT,attempt-b,4250,MADE,true,',
    ].join('\n')
    const sources = independentAnnotationsFromCsv(sourceCsv, manifest(), '2026-12-26T07:05:00Z')
    const [sourceA, sourceB] = [...sources].sort((a, b) => a.annotationId.localeCompare(b.annotationId))
    const header = 'benchmarkId,clipId,annotationId,adjudicatorId,revision,createdAt,sourceAnnotationAId,sourceAnnotationBId,sourceAttemptAId,sourceAttemptBId,finalAttemptId,finalTimestampMs,finalOutcome,finalEventVisible,decision,reason'
    const row = `pilot-1,clip-001,ann-final,adjudicator-c,1,2026-12-26T07:10:00Z,${sourceA.annotationId},${sourceB.annotationId},attempt-a,attempt-b,final-001,4225,MADE,true,AGREED,`
    expect(() => adjudicatedAnnotationsFromCsv(`${header}\n${row.replace('ann-b,attempt-a', 'ann-x,attempt-a')}`, manifest(), sources))
      .toThrow('source annotation IDs must match')
    expect(() => adjudicatedAnnotationsFromCsv(`${header}\n${row}\n${row}`, manifest(), sources))
      .toThrow('Duplicate finalAttemptId')
    expect(() => adjudicatedAnnotationsFromCsv(`${header}\n${row}\n${row.replace('adjudicator-c', 'adjudicator-d')}`, manifest(), sources))
      .toThrow('inconsistent metadata')
  })


  it('imports a complete adjudication worksheet across multiple clips', () => {
    const secondClip = manifestRow.replace('clip-001', 'clip-002')
      .replace('subject-001', 'subject-002')
      .replace('consent-001', 'consent-002')
      .replace('capture-001', 'capture-002')
    const twoClipManifest = benchmarkManifestFromCsv(`${manifestHeader}\n${manifestRow}\n${secondClip}`, {
      createdAt: '2026-12-26T07:00:00Z', exercise: 'FREE_THROW_STANDING',
    })
    const sourceCsv = [
      'benchmarkId,clipId,annotationId,annotatorId,annotationPhase,attemptId,timestampMs,outcome,eventVisible,notesCode',
      'pilot-1,clip-001,ann-a-1,annotator-a,INDEPENDENT,attempt-a-1,4200,MADE,true,',
      'pilot-1,clip-001,ann-b-1,annotator-b,INDEPENDENT,attempt-b-1,4250,MADE,true,',
      'pilot-1,clip-002,ann-a-2,annotator-a,INDEPENDENT,attempt-a-2,5200,MISS,true,',
      'pilot-1,clip-002,ann-b-2,annotator-b,INDEPENDENT,attempt-b-2,5250,MISS,true,',
    ].join('\n')
    const sources = independentAnnotationsFromCsv(sourceCsv, twoClipManifest, '2026-12-26T07:05:00Z')
    const firstSources = sources.filter((item) => item.clipId === 'clip-001').sort((a, b) => a.annotationId.localeCompare(b.annotationId))
    const secondSources = sources.filter((item) => item.clipId === 'clip-002').sort((a, b) => a.annotationId.localeCompare(b.annotationId))
    const adjudicationCsv = [
      'benchmarkId,clipId,annotationId,adjudicatorId,revision,createdAt,sourceAnnotationAId,sourceAnnotationBId,sourceAttemptAId,sourceAttemptBId,finalAttemptId,finalTimestampMs,finalOutcome,finalEventVisible,decision,reason',
      `pilot-1,clip-001,ann-final-1,adjudicator-c,1,2026-12-26T07:10:00Z,${firstSources[0].annotationId},${firstSources[1].annotationId},attempt-a-1,attempt-b-1,final-001,4225,MADE,true,AGREED,`,
      `pilot-1,clip-002,ann-final-2,adjudicator-d,1,2026-12-26T07:10:00Z,${secondSources[0].annotationId},${secondSources[1].annotationId},attempt-a-2,attempt-b-2,final-002,5225,MISS,true,AGREED,`,
    ].join('\n')
    const finals = adjudicatedAnnotationsFromCsv(adjudicationCsv, twoClipManifest, sources)
    expect(finals.map((item) => item.clipId)).toEqual(['clip-001', 'clip-002'])
  })

})
