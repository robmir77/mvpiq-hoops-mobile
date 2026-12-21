import { calculateManualShotStats } from '../manualWorkoutStats'
describe('calculateManualShotStats',()=>{
 it('separates two and three point attempts and calculates percentages',()=>{
  const result=calculateManualShotStats([
   {shotValue:2,shotResult:'MADE'},{shotValue:2,shotResult:'MISS'},
   {shotValue:3,shotResult:'MADE'},{shotValue:3,shotResult:'MADE'},
  ])
  expect(result.byValue).toEqual([
   {shotValue:2,attempts:2,made:1,percentage:50},
   {shotValue:3,attempts:2,made:2,percentage:100},
  ])
  expect(result).toMatchObject({totalAttempts:4,totalMade:3,totalPercentage:75})
 })
 it('returns zero percentages for an empty session',()=>{
  expect(calculateManualShotStats([])).toMatchObject({totalAttempts:0,totalMade:0,totalPercentage:0})
 })
})
