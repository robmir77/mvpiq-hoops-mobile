export interface ManualShotSample { shotValue: 2 | 3; shotResult: 'MADE' | 'MISS' }
export interface ManualShotStat { shotValue: 2 | 3; attempts: number; made: number; percentage: number }
export const calculateManualShotStats = (shots: ManualShotSample[]) => {
 const byValue = ([2,3] as const).map(shotValue => {
  const selected = shots.filter(s => s.shotValue === shotValue)
  const made = selected.filter(s => s.shotResult === 'MADE').length
  return { shotValue, attempts:selected.length, made, percentage:selected.length ? made/selected.length*100 : 0 }
 })
 const made = shots.filter(s => s.shotResult === 'MADE').length
 return { byValue, totalAttempts:shots.length, totalMade:made, totalPercentage:shots.length ? made/shots.length*100 : 0 }
}
