import React,{useContext,useEffect,useMemo,useState} from 'react'
import {View,Text,TouchableOpacity,StyleSheet,Alert,ActivityIndicator,ScrollView} from 'react-native'
import {AuthContext} from '@/features/auth/context/AuthContext'
import {createManualWorkout,addManualShot,deleteManualShot,finishManualWorkout} from '../api/manualFeatures.api'
import {getPlayerWorkoutSessions} from '../api/workouts.api'
import {calculateManualShotStats} from '../utils/manualWorkoutStats'
import {WorkoutSession} from '../types/workouts.types'

export default function ManualWorkoutScreen({navigation}:any){
 const {user}=useContext(AuthContext) as any
 const [session,setSession]=useState<WorkoutSession|null>(null)
 const [history,setHistory]=useState<WorkoutSession[]>([])
 const [busy,setBusy]=useState(false)
 const [shots,setShots]=useState<{id:string;value:2|3;made:boolean}[]>([])
 useEffect(()=>{if(!user?.id)return;createManualWorkout(user.id).then(setSession).catch(e=>Alert.alert('Errore',e?.message||'Avvio non riuscito'));getPlayerWorkoutSessions(user.id).then(setHistory).catch(()=>{})},[user?.id])
 const stats=useMemo(()=>calculateManualShotStats(shots.map(s=>({shotValue:s.value,shotResult:s.made?'MADE' as const:'MISS' as const}))),[shots])
 const add=async(value:2|3,made:boolean)=>{if(!session||!user?.id||busy)return;setBusy(true);try{const saved:any=await addManualShot(session.id,user.id,value,made);setShots(old=>[...old,{id:saved.id,value,made}])}catch(e:any){Alert.alert('Errore',e?.message||'Impossibile registrare il tiro')}finally{setBusy(false)}}
 const undo=async()=>{if(!session||!user?.id||shots.length===0||busy)return;const last=shots[shots.length-1];setBusy(true);try{await deleteManualShot(session.id,user.id,last.id);setShots(old=>old.slice(0,-1))}catch(e:any){Alert.alert('Errore',e?.message||'Impossibile annullare il tiro')}finally{setBusy(false)}}
 const finish=async()=>{if(!session||!user?.id)return;try{setBusy(true);await finishManualWorkout(session.id,user.id);Alert.alert('Allenamento salvato','La sessione è stata registrata.',[{text:'OK',onPress:()=>navigation.goBack()}])}catch(e:any){Alert.alert('Errore',e?.message||'Chiusura non riuscita')}finally{setBusy(false)}}
 const totalMade=stats.totalMade
 return <ScrollView style={s.root} contentContainerStyle={{padding:18}}>
  <Text style={s.title}>Workout Manuale</Text><Text style={s.sub}>Registra ogni tiro senza videocamera.</Text>
  {!session?<ActivityIndicator color="#ff8c00"/>:<>
   <View style={s.total}><Text style={s.label}>Tiri registrati</Text><Text style={s.big}>{stats.totalAttempts}</Text><Text style={s.sub}>{totalMade} canestri · {stats.totalPercentage.toFixed(1)}% complessivo</Text></View>
   {stats.byValue.map(st=><View key={st.shotValue} style={s.card}>
    <Text style={s.cardTitle}>Tiri da {st.shotValue}</Text><Text style={s.big}>{st.made}/{st.attempts}</Text><Text style={s.sub}>{st.percentage.toFixed(1)}% realizzazione</Text>
    <View style={s.row}><TouchableOpacity disabled={busy} style={[s.action,{backgroundColor:'#16a34a'}]} onPress={()=>add(st.shotValue,true)}><Text style={s.actionText}>CANESTRO +{st.shotValue}</Text></TouchableOpacity><TouchableOpacity disabled={busy} style={[s.action,{backgroundColor:'#b91c1c'}]} onPress={()=>add(st.shotValue,false)}><Text style={s.actionText}>MANCATO</Text></TouchableOpacity></View>
   </View>)}
   <TouchableOpacity style={[s.finish,{backgroundColor:'#475569'}]} disabled={busy||shots.length===0} onPress={undo}><Text style={s.actionText}>ANNULLA ULTIMO TIRO</Text></TouchableOpacity>
   <TouchableOpacity style={s.finish} disabled={busy} onPress={finish}><Text style={s.actionText}>TERMINA E SALVA</Text></TouchableOpacity>
  </>}
  <Text style={[s.cardTitle,{marginTop:24}]}>Sessioni precedenti</Text>
  {history.filter(x=>(x as any).sessionType==='MANUAL').slice(0,8).map(x=><View key={x.id} style={s.history}><Text style={s.sub}>{new Date(x.startTime).toLocaleDateString('it-IT')} · {x.totalShots} tiri · {x.shootingPercentage?.toFixed?.(1)??0}%</Text></View>)}
 </ScrollView>
}
const s=StyleSheet.create({root:{flex:1,backgroundColor:'#0b0f1a'},title:{color:'#fff',fontSize:24,fontWeight:'800'},sub:{color:'#9ca3af',marginTop:4},label:{color:'#9ca3af'},big:{color:'#fff',fontSize:32,fontWeight:'800',marginVertical:5},total:{backgroundColor:'#172033',padding:18,borderRadius:14,alignItems:'center',marginVertical:18},card:{backgroundColor:'#172033',padding:16,borderRadius:14,marginBottom:14},cardTitle:{color:'#fff',fontWeight:'800',fontSize:18},row:{flexDirection:'row',gap:10,marginTop:16},action:{flex:1,padding:15,borderRadius:10,alignItems:'center'},actionText:{color:'#fff',fontWeight:'800'},finish:{backgroundColor:'#ff8c00',padding:16,borderRadius:12,alignItems:'center',marginTop:8},history:{paddingVertical:10,borderBottomWidth:1,borderBottomColor:'#263246'}})
