import React, { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useNavigation, useRoute } from '@react-navigation/native'
import { colors } from '@/shared/theme/colors'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { useAiTrainingCalendar, useAiTrainingSessionActions } from '../hooks/useAiTrainingCalendar'
import { AiTrainingScheduledSession } from '../api/ai-training-calendar.api'

const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
const formatDuration = (seconds: number) => {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const secs = seconds % 60
  return [hours, minutes, secs].map(value => String(value).padStart(2, '0')).join(':')
}

export default function AiTrainingWorkoutScreen() {
  const route = useRoute<any>()
  const { showSuccess, showError, showConfirm } = useGlobalAlert()
  const navigation = useNavigation<any>()
  const sessionId = route.params?.sessionId as string | undefined
  const [now, setNow] = useState(Date.now())
  const [completedExercises, setCompletedExercises] = useState<string[]>([])
  const [effort, setEffort] = useState<number>(6)
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const scheduledAnchor = route.params?.scheduledAt ? new Date(route.params.scheduledAt) : new Date()
  const from = useMemo(() => addDays(scheduledAnchor, -1), [route.params?.scheduledAt])
  const to = useMemo(() => addDays(scheduledAnchor, 92), [route.params?.scheduledAt])
  const query = useAiTrainingCalendar(from, to)
  const actions = useAiTrainingSessionActions()
  const session = query.data?.find(item => item.id === sessionId) as AiTrainingScheduledSession | undefined

  useEffect(() => {
    setCompletedExercises(session?.completedExerciseIds ?? [])
  }, [session?.id, session?.completedExerciseIds])

  useEffect(() => {
    if (session?.status !== 'IN_PROGRESS') return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [session?.status])

  const exercises = session?.exercises ?? []
  const startedAt = session?.startedAt ? new Date(session.startedAt).getTime() : now
  const elapsedSeconds = session?.status === 'IN_PROGRESS' ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0
  const progress = exercises.length ? Math.round((completedExercises.length / exercises.length) * 100) : 0

  const start = async () => {
    if (!session) return
    setBusy(true)
    try { await actions.update.mutateAsync({ id: session.id, action: 'start' }) }
    catch (error: any) { showError('Errore', error?.message || 'Impossibile avviare l’allenamento.') }
    finally { setBusy(false) }
  }
  const toggleExercise = async (key: string) => {
    if (!session) return
    const next = completedExercises.includes(key)
      ? completedExercises.filter(item => item !== key)
      : [...completedExercises, key]
    setCompletedExercises(next)
    try { await actions.progress.mutateAsync({ id: session.id, completedExerciseIds: next }) }
    catch (error: any) {
      setCompletedExercises(completedExercises)
      showError('Progressi non salvati', error?.message || 'Controlla la connessione e riprova.')
    }
  }
  const complete = async () => {
    if (!session) return
    if (exercises.length && completedExercises.length < exercises.length) {
      showConfirm('Allenamento non terminato', 'Hai ancora esercizi da completare. Vuoi comunque chiudere la sessione?', 'Completa', () => void finish(), 'Continua', 'warning')
      return
    }
    await finish()
  }
  const finish = async () => {
    if (!session) return
    setBusy(true)
    try {
      await actions.update.mutateAsync({
        id: session.id,
        action: 'complete',
        data: {
          actualDurationMinutes: Math.max(1, Math.ceil(elapsedSeconds / 60)),
          perceivedEffort: effort,
          athleteNotes: notes.trim() || undefined,
        },
      })
      showSuccess('Allenamento completato', 'Sessione registrata nel tuo diario.', () => navigation.goBack())
    } catch (error: any) { showError('Errore', error?.message || 'Impossibile completare la sessione.') }
    finally { setBusy(false) }
  }

  if (query.isLoading) return <View style={styles.center}><ActivityIndicator color={colors.primary}/><Text style={styles.muted}>Caricamento allenamento…</Text></View>
  if (query.isError || !session) return <View style={styles.center}><Text style={styles.title}>Sessione non disponibile</Text><Text style={styles.muted}>Aggiorna il calendario e riprova.</Text><TouchableOpacity onPress={()=>void query.refetch()} style={styles.primary}><Text style={styles.primaryText}>Riprova</Text></TouchableOpacity></View>

  return <ScrollView style={styles.container} contentContainerStyle={styles.content}>
    <View style={styles.header}>
      <Text style={styles.eyebrow}>ALLENAMENTO GUIDATO · SETTIMANA {session.weekNumber}</Text>
      <Text style={styles.title}>{session.title}</Text>
      <Text style={styles.muted}>{session.plannedDurationMinutes ?? '—'} minuti previsti · {session.timeZoneId}</Text>
    </View>
    <View style={styles.timerCard}>
      <Text style={styles.timerLabel}>{session.status === 'COMPLETED' ? 'Durata registrata' : 'Tempo trascorso'}</Text>
      <Text style={styles.timer}>{formatDuration(elapsedSeconds)}</Text>
      {session.status === 'IN_PROGRESS' && <View style={styles.progressTrack}><View style={[styles.progressFill,{width:`${progress}%`}]} /></View>}
      {session.status === 'IN_PROGRESS' && <Text style={styles.progressLabel}>{completedExercises.length} di {exercises.length} esercizi completati · {progress}%</Text>}
    </View>
    {session.status === 'PLANNED' && <TouchableOpacity disabled={busy} onPress={() => void start()} style={styles.primary}><Text style={styles.primaryText}>{busy ? 'Avvio…' : 'Inizia allenamento'}</Text></TouchableOpacity>}
    <Text style={styles.sectionTitle}>La tua sessione</Text>
    {exercises.length === 0 ? <Text style={styles.muted}>Questa sessione non contiene esercizi dettagliati.</Text> :
      exercises.map((exercise,index) => {
        const key = exercise.exerciseId || `${index}`
        const done = completedExercises.includes(key)
        return <TouchableOpacity key={key} disabled={session.status !== 'IN_PROGRESS' || actions.progress.isPending} onPress={()=>void toggleExercise(key)} style={[styles.exercise,done&&styles.exerciseDone]}>
          <View style={[styles.check,done&&styles.checkDone]}><Text style={styles.checkText}>{done ? '✓' : String(index+1)}</Text></View>
          <View style={{flex:1}}>
            <Text style={styles.exerciseTitle}>{exercise.name || `Esercizio ${index+1}`}</Text>
            <Text style={styles.exerciseMeta}>{exercise.durationMinutes ?? '—'} min {exercise.sets ? `· ${exercise.sets} serie` : ''} {exercise.repetitions ? `· ${exercise.repetitions} ripetizioni` : ''}</Text>
            {exercise.notes ? <Text style={styles.exerciseNotes}>{exercise.notes}</Text> : null}
          </View>
        </TouchableOpacity>
      })
    }
    {session.status === 'PLANNED' && <TouchableOpacity disabled={busy} onPress={()=>void start()} style={styles.primary}><Text style={styles.primaryText}>{busy ? 'Avvio…' : 'Inizia allenamento'}</Text></TouchableOpacity>}
    {session.status === 'IN_PROGRESS' && <>
      <Text style={styles.sectionTitle}>Come è andata?</Text>
      <Text style={styles.fieldLabel}>Percezione dello sforzo: {effort}/10</Text>
      <View style={styles.effortRow}>{Array.from({length:10},(_,i)=>i+1).map(value=><TouchableOpacity key={value} onPress={()=>setEffort(value)} style={[styles.effortButton,effort===value&&styles.effortActive]}><Text style={[styles.effortText,effort===value&&styles.effortTextActive]}>{value}</Text></TouchableOpacity>)}</View>
      <Text style={styles.fieldLabel}>Note personali</Text>
      <TextInput value={notes} onChangeText={setNotes} multiline maxLength={2000} placeholder="Sensazioni, difficoltà, progressi da ricordare…" placeholderTextColor={colors.textMuted} style={styles.notes}/>
      <TouchableOpacity disabled={busy} onPress={()=>void complete()} style={styles.primary}><Text style={styles.primaryText}>{busy ? 'Salvataggio…' : 'Completa e salva nel diario'}</Text></TouchableOpacity>
    </>}
    {session.status === 'COMPLETED' && <View style={styles.doneCard}><Text style={styles.doneTitle}>Sessione già completata</Text><Text style={styles.muted}>Durata: {session.actualDurationMinutes ?? '—'} min · Sforzo: {session.perceivedEffort ?? '—'}/10</Text>{session.athleteNotes ? <Text style={styles.muted}>{session.athleteNotes}</Text> : null}</View>}
    {session.status === 'SKIPPED' && <Text style={styles.muted}>Questa sessione è stata saltata.</Text>}
  </ScrollView>
}
const styles=StyleSheet.create({
 container:{flex:1,backgroundColor:colors.background},content:{padding:16,paddingBottom:36},center:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:colors.background,gap:12,padding:24},
 header:{marginBottom:16},eyebrow:{color:colors.primary,fontSize:10,fontWeight:'900',letterSpacing:1},title:{color:colors.textPrimary,fontSize:21,fontWeight:'900',marginTop:5},muted:{color:colors.textMuted,fontSize:12,marginTop:5},
 timerCard:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.cardBorder,borderRadius:14,padding:18,alignItems:'center',marginBottom:22},timerLabel:{color:colors.textMuted,fontSize:11,fontWeight:'700'},timer:{color:colors.textPrimary,fontSize:34,fontWeight:'900',fontVariant:['tabular-nums'],marginVertical:6},progressTrack:{height:7,width:'100%',backgroundColor:colors.cardBorder,borderRadius:5,overflow:'hidden',marginTop:8},progressFill:{height:7,backgroundColor:colors.primary,borderRadius:5},progressLabel:{color:colors.textMuted,fontSize:10,marginTop:7},
 sectionTitle:{color:colors.textPrimary,fontSize:15,fontWeight:'900',marginTop:8,marginBottom:10},exercise:{flexDirection:'row',alignItems:'center',gap:12,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.cardBorder,borderRadius:11,padding:13,marginBottom:8},exerciseDone:{borderColor:colors.successBorder,backgroundColor:'#10251f'},check:{width:28,height:28,borderRadius:14,borderWidth:1,borderColor:colors.cardBorder,alignItems:'center',justifyContent:'center'},checkDone:{backgroundColor:colors.success,borderColor:colors.success},checkText:{color:colors.textPrimary,fontWeight:'900'},exerciseTitle:{color:colors.textPrimary,fontSize:13,fontWeight:'800'},exerciseMeta:{color:colors.textMuted,fontSize:10,marginTop:4},exerciseNotes:{color:colors.textSecondary,fontSize:11,marginTop:6,lineHeight:16},
 primary:{backgroundColor:colors.primary,borderRadius:10,padding:14,alignItems:'center',marginTop:14},primaryText:{color:'#fff',fontSize:13,fontWeight:'900'},fieldLabel:{color:colors.textSecondary,fontSize:11,fontWeight:'800',marginTop:12,marginBottom:8},effortRow:{flexDirection:'row',flexWrap:'wrap',gap:6},effortButton:{width:29,height:34,borderRadius:8,borderWidth:1,borderColor:colors.cardBorder,alignItems:'center',justifyContent:'center'},effortActive:{backgroundColor:colors.primary,borderColor:colors.primary},effortText:{color:colors.textSecondary,fontSize:11,fontWeight:'800'},effortTextActive:{color:'#fff'},notes:{minHeight:90,maxHeight:160,textAlignVertical:'top',backgroundColor:colors.surface,borderWidth:1,borderColor:colors.cardBorder,borderRadius:10,padding:12,color:colors.textPrimary,fontSize:12},doneCard:{backgroundColor:colors.surface,borderRadius:12,padding:14,marginTop:12},doneTitle:{color:colors.success,fontWeight:'900',fontSize:14}
})
