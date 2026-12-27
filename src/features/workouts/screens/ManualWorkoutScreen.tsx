import React,{useContext,useEffect,useMemo,useState} from 'react'
import {View,Text,TouchableOpacity,StyleSheet,ActivityIndicator,ScrollView} from 'react-native'
import {AuthContext} from '@/features/auth/context/AuthContext'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import {createManualWorkout,addManualShot,deleteManualShot,finishManualWorkout} from '../api/manualFeatures.api'
import {getPlayerWorkoutSessions,getActiveWorkoutSession,getSessionShots} from '../api/workouts.api'
import {calculateManualShotStats} from '../utils/manualWorkoutStats'
import {WorkoutSession,ShotEvent} from '../types/workouts.types'

type ManualShot={id:string;value:2|3;made:boolean}
type ManualStats=ReturnType<typeof calculateManualShotStats>
const toManualShots=(items:ShotEvent[]):ManualShot[]=>items
 .filter(x=>x.shotValue===2||x.shotValue===3)
 .map(x=>({id:x.id,value:x.shotValue as 2|3,made:x.shotResult==='MADE'}))
const toStatsInput=(items:ShotEvent[])=>items
 .filter(x=>x.shotValue===2||x.shotValue===3)
 .map(x=>({shotValue:x.shotValue as 2|3,shotResult:x.shotResult==='MADE'?'MADE' as const:'MISS' as const}))

export default function ManualWorkoutScreen({navigation}:any){
 const {user}=useContext(AuthContext) as any
 const { showError, showSuccess, showWarning } = useGlobalAlert()
 const [session,setSession]=useState<WorkoutSession|null>(null)
 const [history,setHistory]=useState<WorkoutSession[]>([])
 const [historyStats,setHistoryStats]=useState<Record<string,ManualStats>>({})
 const [busy,setBusy]=useState(false)
 const [loading,setLoading]=useState(true)
 const [shots,setShots]=useState<ManualShot[]>([])
 useEffect(()=>{
  if(!user?.id)return
  let cancelled=false
  const initialize=async()=>{
   setLoading(true)
   try{
    const sessions=await getPlayerWorkoutSessions(user.id)
    if(cancelled)return
    setHistory(sessions)
    const previous=sessions.filter(x=>x.sessionType==='MANUAL').slice(0,8)
    const details=await Promise.all(previous.map(async item=>{
     try{return [item.id,calculateManualShotStats(toStatsInput(await getSessionShots(item.id,user.id)))] as const}
     catch{return [item.id,calculateManualShotStats([])] as const}
    }))
    if(!cancelled)setHistoryStats(Object.fromEntries(details))
    const active=await getActiveWorkoutSession(user.id)
    if(cancelled)return
    if(active){
     if(active.sessionType!=='MANUAL'){
      showWarning('Workout già attivo','È già in corso un allenamento con videocamera. Termina o metti in pausa quello prima di avviare un workout manuale.')
      return
     }
     setSession(active)
     setShots(toManualShots(await getSessionShots(active.id,user.id)))
     return
    }
    const created=await createManualWorkout(user.id)
    if(!cancelled)setSession(created)
   }catch(e:any){
    if(!cancelled)showError('Errore',e?.message||'Impossibile inizializzare il workout manuale')
   }finally{if(!cancelled)setLoading(false)}
  }
  initialize()
  return()=>{cancelled=true}
 },[user?.id])
 const stats=useMemo(()=>calculateManualShotStats(shots.map(s=>({shotValue:s.value,shotResult:s.made?'MADE' as const:'MISS' as const}))),[shots])
 const add=async(value:2|3,made:boolean)=>{
  if(!session||!user?.id||busy)return
  setBusy(true)
  try{const saved:any=await addManualShot(session.id,user.id,value,made);setShots(old=>[...old,{id:saved.id,value,made}])}
  catch(e:any){showError('Errore',e?.message||'Impossibile registrare il tiro')}
  finally{setBusy(false)}
 }
 const undo=async()=>{
  if(!session||!user?.id||shots.length===0||busy)return
  const last=shots[shots.length-1];setBusy(true)
  try{await deleteManualShot(session.id,user.id,last.id);setShots(old=>old.slice(0,-1))}
  catch(e:any){showError('Errore',e?.message||'Impossibile annullare il tiro')}
  finally{setBusy(false)}
 }
 const finish=async()=>{
  if(!session||!user?.id||busy)return
  try{
   setBusy(true);await finishManualWorkout(session.id,user.id)
   const sessions=await getPlayerWorkoutSessions(user.id);setHistory(sessions)
   showSuccess('Allenamento salvato','La sessione è stata registrata.',()=>navigation.goBack())
  }catch(e:any){showError('Errore',e?.message||'Chiusura non riuscita')}
  finally{setBusy(false)}
 }
 const totalMade=stats.totalMade
 const manualHistory=history.filter(x=>x.sessionType==='MANUAL').slice(0,8)
 return <ScrollView style={s.root} contentContainerStyle={{padding:18}}>
  <Text style={s.title}>Workout Manuale</Text><Text style={s.sub}>Registra ogni tiro senza videocamera.</Text>
  {loading?<ActivityIndicator color="#ff8c00" style={{marginTop:24}}/>:!session?<Text style={s.sub}>Nessuna nuova sessione avviata.</Text>:<>
   <View style={s.total}><Text style={s.label}>Tiri registrati</Text><Text style={s.big}>{stats.totalAttempts}</Text><Text style={s.sub}>{totalMade} canestri · {stats.totalPercentage.toFixed(1)}% complessivo</Text></View>
   {stats.byValue.map(st=><View key={st.shotValue} style={s.card}>
    <Text style={s.cardTitle}>Tiri da {st.shotValue}</Text><Text style={s.big}>{st.made}/{st.attempts}</Text><Text style={s.sub}>{st.percentage.toFixed(1)}% realizzazione</Text>
    <View style={s.row}><TouchableOpacity disabled={busy} style={[s.action,{backgroundColor:'#16a34a'}]} onPress={()=>add(st.shotValue,true)}><Text style={s.actionText}>CANESTRO +{st.shotValue}</Text></TouchableOpacity><TouchableOpacity disabled={busy} style={[s.action,{backgroundColor:'#b91c1c'}]} onPress={()=>add(st.shotValue,false)}><Text style={s.actionText}>MANCATO</Text></TouchableOpacity></View>
   </View>)}
   <TouchableOpacity style={[s.finish,{backgroundColor:'#475569'}]} disabled={busy||shots.length===0} onPress={undo}><Text style={s.actionText}>ANNULLA ULTIMO TIRO</Text></TouchableOpacity>
   <TouchableOpacity style={s.finish} disabled={busy} onPress={finish}><Text style={s.actionText}>TERMINA E SALVA</Text></TouchableOpacity>
  </>}
  <Text style={[s.cardTitle,{marginTop:24}]}>Sessioni precedenti</Text>
  {manualHistory.map(x=>{
   const st=historyStats[x.id]
   const two=st?.byValue.find(v=>v.shotValue===2)
   const three=st?.byValue.find(v=>v.shotValue===3)
   return <View key={x.id} style={s.history}>
    <Text style={s.historyTitle}>{new Date(x.startTime).toLocaleDateString('it-IT')} · {x.totalShots} tiri · {x.shootingPercentage?.toFixed?.(1)??0}% totale</Text>
    <Text style={s.sub}>Da 2: {two?.made??0}/{two?.attempts??0} ({(two?.percentage??0).toFixed(1)}%)  ·  Da 3: {three?.made??0}/{three?.attempts??0} ({(three?.percentage??0).toFixed(1)}%)</Text>
   </View>
  })}
 </ScrollView>
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:'#0b0f1a'},title:{color:'#fff',fontSize:24,fontWeight:'800'},sub:{color:'#9ca3af',marginTop:4},label:{color:'#9ca3af'},big:{color:'#fff',fontSize:32,fontWeight:'800',marginVertical:5},total:{backgroundColor:'#172033',padding:18,borderRadius:14,alignItems:'center',marginVertical:18},card:{backgroundColor:'#172033',padding:16,borderRadius:14,marginBottom:14},cardTitle:{color:'#fff',fontWeight:'800',fontSize:18},row:{flexDirection:'row',gap:10,marginTop:16},action:{flex:1,padding:15,borderRadius:10,alignItems:'center'},actionText:{color:'#fff',fontWeight:'800'},finish:{backgroundColor:'#ff8c00',padding:16,borderRadius:12,alignItems:'center',marginTop:8},history:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#263246'},historyTitle:{color:'#fff',fontWeight:'700',marginBottom:4}})
