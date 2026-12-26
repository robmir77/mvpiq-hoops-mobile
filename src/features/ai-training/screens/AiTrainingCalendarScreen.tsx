import React, { useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { useRoute } from '@react-navigation/native'
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker'
import { Picker } from '@react-native-picker/picker'
import { useAiTrainingCalendar, useAiTrainingSessionActions } from '../hooks/useAiTrainingCalendar'
import { AiTrainingScheduledSession } from '../api/ai-training-calendar.api'
import { colors } from '@/shared/theme/colors'

const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Rome'

export default function AiTrainingCalendarScreen() {
  const route = useRoute<any>()
  const navigation = useNavigation<any>()
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()))
  const [editing, setEditing] = useState<AiTrainingScheduledSession | null>(null)
  const [editDate, setEditDate] = useState(() => addDays(new Date(), 1))
  const [picker, setPicker] = useState<'date' | null>(null)
  const from = useMemo(() => startOfDay(anchor), [anchor])
  const to = useMemo(() => addDays(from, 91), [from])
  const query = useAiTrainingCalendar(from, to)
  const actions = useAiTrainingSessionActions()
  const sessions = query.data ?? []
  useEffect(() => {
    const sessionId = route.params?.sessionId
    if (!sessionId || !query.data) return
    const target = query.data.find(item => item.id === sessionId)
    if (target) setAnchor(startOfDay(new Date(target.scheduledAt)))
  }, [route.params?.sessionId, query.data])
  const selected = sessions.filter(item => {
    const date = new Date(item.scheduledAt)
    return date.getFullYear() === anchor.getFullYear() && date.getMonth() === anchor.getMonth() && date.getDate() === anchor.getDate()
  })
  const changeDate = (event: DateTimePickerEvent, value?: Date) => {
    if (event.type === 'dismissed') { setPicker(null); return }
    if (value) setEditDate(value)
    setPicker(null)
  }
  const move = (days: number) => setAnchor(current => startOfDay(addDays(current, days)))
  const openReschedule = (session: AiTrainingScheduledSession) => {
    setEditing(session)
    setEditDate(new Date(session.scheduledAt))
    setPicker('date')
  }
  const saveReschedule = async () => {
    if (!editing) return
    try {
      await actions.reschedule.mutateAsync({ id: editing.id, date: editDate, timeZoneId: zone })
      setEditing(null); setPicker(null)
      Alert.alert('Allenamento riprogrammato', 'Il nuovo orario è stato salvato.')
    } catch (error: any) { Alert.alert('Errore', error?.message || 'Impossibile riprogrammare la sessione.') }
  }
  const update = async (session: AiTrainingScheduledSession, action: 'skip' | 'start' | 'complete') => {
    try {
      await actions.update.mutateAsync({ id: session.id, action })
      Alert.alert('Calendario aggiornato', action === 'skip' ? 'Sessione saltata.' : action === 'start' ? 'Allenamento avviato.' : 'Allenamento completato.')
    } catch (error: any) { Alert.alert('Errore', error?.message || 'Operazione non riuscita.') }
  }
  const busy = actions.reschedule.isPending || actions.update.isPending

  return <ScrollView style={styles.container} contentContainerStyle={styles.content}>
    <View style={styles.header}>
      <View style={{flex:1}}>
        <Text style={styles.title}>Il mio calendario AI</Text>
        <Text style={styles.subtitle}>Sessioni personali · {zone}</Text>
      </View>
      <View style={{alignItems:'flex-end',gap:8}}>
        <TouchableOpacity onPress={() => setAnchor(startOfDay(new Date()))}><Text style={styles.today}>Oggi</Text></TouchableOpacity>
        <TouchableOpacity onPress={() => navigation.navigate('AiTrainingDiary')}><Text style={styles.today}>Diario</Text></TouchableOpacity>
      </View>
    </View>
    <View style={styles.navigation}>
      <TouchableOpacity style={styles.navButton} onPress={() => move(-1)}><Text style={styles.navText}>‹</Text></TouchableOpacity>
      <Text style={styles.month}>{anchor.toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</Text>
      <TouchableOpacity style={styles.navButton} onPress={() => move(1)}><Text style={styles.navText}>›</Text></TouchableOpacity>
    </View>
    {query.isLoading ? <ActivityIndicator color={colors.primary} style={{margin:24}} /> : query.isError ?
      <TouchableOpacity onPress={() => void query.refetch()}><Text style={styles.empty}>Calendario non disponibile · Tocca per riprovare</Text></TouchableOpacity> :
      selected.length === 0 ? <Text style={styles.empty}>Nessun allenamento previsto per questo giorno.</Text> :
      selected.map(session => <View key={session.id} style={styles.session}>
        <View style={styles.sessionTop}>
          <Text style={styles.time}>{new Date(session.scheduledAt).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}</Text>
          <Text style={styles.status}>{session.status === 'PLANNED' ? 'Da svolgere' : session.status === 'IN_PROGRESS' ? 'In corso' : session.status === 'COMPLETED' ? 'Completato' : 'Saltato'}</Text>
        </View>
        <Text style={styles.sessionTitle}>{session.title}</Text>
        <Text style={styles.meta}>Settimana {session.weekNumber} · {session.plannedDurationMinutes ?? '—'} minuti · {session.rescheduleCount} spostamenti</Text>
        {session.exercises?.map((exercise,index) => <Text key={index} style={styles.exercise}>• {exercise.name || 'Esercizio'} · {exercise.durationMinutes ?? '—'} min {exercise.sets ? `· ${exercise.sets} serie` : ''}</Text>)}
        {session.status === 'PLANNED' && <View style={styles.actions}>
          <TouchableOpacity disabled={busy} style={styles.actionButton} onPress={() => openReschedule(session)}><Text style={styles.actionText}>Sposta</Text></TouchableOpacity>
          <TouchableOpacity disabled={busy} style={styles.actionButton} onPress={() => Alert.alert('Saltare la sessione?', 'La sessione non verrà più ricordata.', [{text:'Annulla',style:'cancel'},{text:'Salta',style:'destructive',onPress:()=>void update(session,'skip')}])}><Text style={styles.actionText}>Salta</Text></TouchableOpacity>
          <TouchableOpacity disabled={busy} style={styles.primaryButton} onPress={() => navigation.navigate('AiTrainingWorkout', { sessionId: session.id, scheduledAt: session.scheduledAt })}><Text style={styles.primaryText}>Inizia</Text></TouchableOpacity>
        </View>}
        {session.status === 'IN_PROGRESS' && <TouchableOpacity disabled={busy} style={styles.primaryButton} onPress={() => navigation.navigate('AiTrainingWorkout', { sessionId: session.id })}><Text style={styles.primaryText}>Continua allenamento</Text></TouchableOpacity>}
      </View>)
    }
    {editing && <View style={styles.editor}>
      <Text style={styles.editorTitle}>Riprogramma: {editing.title}</Text>
      <Text style={styles.editorLabel}>Scegli giorno e orario</Text>
      <TouchableOpacity style={styles.dateButton} onPress={() => setPicker('date')}><Text style={styles.dateText}>{editDate.toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</Text></TouchableOpacity>
      <TouchableOpacity style={styles.dateButton} onPress={() => setPicker('time')}><Text style={styles.dateText}>{editDate.toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}</Text></TouchableOpacity>
      {picker === 'date' && <DateTimePicker value={editDate} mode="date" minimumDate={new Date()} onChange={changeDate} />}
      <View style={styles.timeRow}>
        <View style={styles.timeCell}>
          <Text style={styles.timeLabel}>Ora</Text>
          <Picker selectedValue={editDate.getHours()} onValueChange={value => {
            const next = new Date(editDate); next.setHours(Number(value)); setEditDate(next)
          }} style={styles.timePicker} dropdownIconColor={colors.primary} accessibilityLabel="Seleziona l'ora">
            {Array.from({length:24},(_,hour)=><Picker.Item key={hour} label={String(hour).padStart(2,'0')} value={hour}/>)}
          </Picker>
        </View>
        <View style={styles.timeCell}>
          <Text style={styles.timeLabel}>Minuti</Text>
          <Picker selectedValue={editDate.getMinutes()} onValueChange={value => {
            const next = new Date(editDate); next.setMinutes(Number(value)); setEditDate(next)
          }} style={styles.timePicker} dropdownIconColor={colors.primary} accessibilityLabel="Seleziona i minuti">
            {Array.from({length:60},(_,minute)=><Picker.Item key={minute} label={String(minute).padStart(2,'0')} value={minute}/>)}
          </Picker>
        </View>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionButton} onPress={() => {setEditing(null);setPicker(null)}}><Text style={styles.actionText}>Annulla</Text></TouchableOpacity>
        <TouchableOpacity disabled={busy} style={styles.primaryButton} onPress={() => void saveReschedule()}><Text style={styles.primaryText}>{busy ? 'Salvataggio…' : 'Salva orario'}</Text></TouchableOpacity>
      </View>
    </View>}
  </ScrollView>
}
const styles=StyleSheet.create({
 container:{flex:1,backgroundColor:colors.background},content:{padding:16,paddingBottom:32},
 header:{flexDirection:'row',alignItems:'center',marginBottom:14},title:{color:colors.textPrimary,fontSize:19,fontWeight:'900'},subtitle:{color:colors.textMuted,fontSize:11,marginTop:4},today:{color:colors.primary,fontWeight:'800'},
 navigation:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginBottom:16},navButton:{width:38,height:38,borderRadius:10,backgroundColor:colors.surface,alignItems:'center',justifyContent:'center'},navText:{fontSize:24,color:colors.textPrimary},month:{color:colors.textPrimary,fontSize:14,fontWeight:'800',textTransform:'capitalize'},
 session:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.cardBorder,borderRadius:13,padding:14,marginBottom:12},sessionTop:{flexDirection:'row',justifyContent:'space-between'},time:{color:colors.primary,fontSize:16,fontWeight:'900'},status:{color:colors.textMuted,fontSize:11,fontWeight:'700'},sessionTitle:{color:colors.textPrimary,fontSize:15,fontWeight:'800',marginTop:7},meta:{color:colors.textMuted,fontSize:11,marginTop:5},exercise:{color:colors.textSecondary,fontSize:11,marginTop:6},
 actions:{flexDirection:'row',gap:8,marginTop:12,flexWrap:'wrap'},actionButton:{borderWidth:1,borderColor:colors.cardBorder,borderRadius:8,paddingHorizontal:12,paddingVertical:9},actionText:{color:colors.textPrimary,fontSize:11,fontWeight:'800'},primaryButton:{backgroundColor:colors.primary,borderRadius:8,paddingHorizontal:14,paddingVertical:10,alignItems:'center'},primaryText:{color:'#fff',fontSize:11,fontWeight:'900'},
 empty:{color:colors.textMuted,textAlign:'center',padding:24},editor:{backgroundColor:colors.surface,borderRadius:12,padding:14,marginTop:12},editorTitle:{color:colors.textPrimary,fontSize:14,fontWeight:'900'},editorLabel:{color:colors.textMuted,fontSize:11,marginTop:12},dateButton:{backgroundColor:colors.background,borderRadius:8,padding:12,marginTop:8},dateText:{color:colors.textPrimary,fontSize:13,fontWeight:'700'},timeRow:{flexDirection:'row',gap:10,marginTop:8},timeCell:{flex:1,backgroundColor:colors.background,borderRadius:8,paddingHorizontal:8},timeLabel:{color:colors.textMuted,fontSize:10,fontWeight:'800',marginTop:6},timePicker:{color:colors.textPrimary,height:48}
})
