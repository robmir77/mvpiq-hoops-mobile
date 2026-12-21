import apiClient from '@/shared/api/apiClient'
import { WorkoutSession } from '../types/workouts.types'

export type ManualShotValue = 2 | 3
export interface GameMatch {
 id:string; homeTeam:string; awayTeam:string; homeScore:number; awayScore:number;
 period:number; periodSeconds:number; remainingSeconds:number; clockRunning:boolean;
 clockStartedAt?:string|null; status:string;
 homeFoulsQ1:number;homeFoulsQ2:number;homeFoulsQ3:number;homeFoulsQ4:number;
 awayFoulsQ1:number;awayFoulsQ2:number;awayFoulsQ3:number;awayFoulsQ4:number;
}
export const createManualWorkout = async (userId:string):Promise<WorkoutSession> => {
 const r=await apiClient.post<WorkoutSession>(`/workouts/sessions?userId=${userId}`,{sessionType:'MANUAL'})
 return r.data
}
export const addManualShot = async (sessionId:string,userId:string,shotValue:ManualShotValue,made:boolean) => {
 const r=await apiClient.post(`/workouts/sessions/${sessionId}/shots?userId=${userId}`,{
  timestampMs:Date.now(),shotResult:made?'MADE':'MISS',shotValue
 })
 return r.data
}
export const finishManualWorkout = async (sessionId:string,userId:string) => {
 const r=await apiClient.post<WorkoutSession>(`/workouts/sessions/${sessionId}/end?userId=${userId}`)
 return r.data
}
export const listGameMatches = async (userId:string):Promise<GameMatch[]> => (await apiClient.get<GameMatch[]>(`/game-matches?userId=${userId}`)).data
export const createGameMatch = async (userId:string,homeTeam:string,awayTeam:string,periodSeconds:number):Promise<GameMatch> =>
 (await apiClient.post<GameMatch>(`/game-matches?userId=${userId}`,{homeTeam,awayTeam,periodSeconds})).data
export const updateGameMatch = async (userId:string,m:GameMatch):Promise<GameMatch> => {
 const payload = {
  homeTeam:m.homeTeam, awayTeam:m.awayTeam,
  homeScore:m.homeScore, awayScore:m.awayScore,
  period:m.period, periodSeconds:m.periodSeconds,
  remainingSeconds:m.remainingSeconds, status:m.status,
  homeFoulsQ1:m.homeFoulsQ1, homeFoulsQ2:m.homeFoulsQ2,
  homeFoulsQ3:m.homeFoulsQ3, homeFoulsQ4:m.homeFoulsQ4,
  awayFoulsQ1:m.awayFoulsQ1, awayFoulsQ2:m.awayFoulsQ2,
  awayFoulsQ3:m.awayFoulsQ3, awayFoulsQ4:m.awayFoulsQ4,
 }
 return (await apiClient.put<GameMatch>(`/game-matches/${m.id}?userId=${userId}`,payload)).data
}
export const startGameClock = async (userId:string,id:string):Promise<GameMatch> =>
 (await apiClient.post<GameMatch>(`/game-matches/${id}/clock/start?userId=${userId}`)).data
export const stopGameClock = async (userId:string,id:string):Promise<GameMatch> =>
 (await apiClient.post<GameMatch>(`/game-matches/${id}/clock/stop?userId=${userId}`)).data

export const deleteManualShot = async (sessionId:string,userId:string,shotId:string):Promise<void> => {
 await apiClient.delete(`/workouts/sessions/${sessionId}/shots/${shotId}?userId=${userId}`)
}
