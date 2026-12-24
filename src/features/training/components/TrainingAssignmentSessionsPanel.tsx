import React, { useState } from 'react'
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { Picker } from '@react-native-picker/picker'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { colors } from '@/shared/theme/colors'
import { useCustomAlert, CustomAlert } from '@/shared/components/CustomAlert'
import {
  TrainingAssignmentSession,
  getTrainingAssignmentSessions,
  createTrainingAssignmentSession,
  updateTrainingAssignmentSession,
  startTrainingAssignmentSession,
  completeTrainingAssignmentSession,
  cancelTrainingAssignmentSession,
} from '@/features/trainer/api/trainer.api'

type Props = { assignmentId: string; mode: 'trainer' | 'athlete'; assignmentStatus: 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'; programJson?: any }

const HOURS = Array.from({ length: 24 }, (_, i) => ({ label: String(i).padStart(2, '0'), value: i }))
const MINUTES = [0, 15, 30, 45].map(value => ({ label: String(value).padStart(2, '0'), value }))

function programExercises(programJson: any, weekNumber: number, sessionNumber: number): any[] {
  const weeks = Array.isArray(programJson?.weeks) ? programJson.weeks : []
  const days = Array.isArray(weeks[weekNumber - 1]?.days) ? weeks[weekNumber - 1].days : []
  const exercises = days[sessionNumber - 1]?.exercises
  return Array.isArray(exercises) ? exercises : []
}

export default function TrainingAssignmentSessionsPanel({ assignmentId, mode, assignmentStatus, programJson }: Props) {
  const assignmentActive = assignmentStatus === 'ASSIGNED' || assignmentStatus === 'IN_PROGRESS'
  const queryClient = useQueryClient()
  const { alert, showError, showSuccess } = useCustomAlert()
  const [plannerVisible, setPlannerVisible] = useState(false)
  const [completionSession, setCompletionSession] = useState<TrainingAssignmentSession | null>(null)
  const [editingSession, setEditingSession] = useState<TrainingAssignmentSession | null>(null)
  const [title, setTitle] = useState('')
  const [weekNumber, setWeekNumber] = useState('1')
  const [sessionNumber, setSessionNumber] = useState('1')
  const [scheduledDate, setScheduledDate] = useState(new Date())
  const [showDatePicker, setShowDatePicker] = useState(false)
  const [hour, setHour] = useState(18)
  const [minute, setMinute] = useState(0)
  const [plannedDuration, setPlannedDuration] = useState('60')
  const [trainerNotes, setTrainerNotes] = useState('')
  const [actualDuration, setActualDuration] = useState('60')
  const [effort, setEffort] = useState(5)
  const [athleteNotes, setAthleteNotes] = useState('')

  const sessionsQuery = useQuery({
    queryKey: ['training-assignment-sessions', assignmentId],
    queryFn: () => getTrainingAssignmentSessions(assignmentId),
    staleTime: 20_000,
  })

  const closePlanner = () => { setPlannerVisible(false); setEditingSession(null) }

  const openCreate = () => {
    setEditingSession(null)
    setTitle('')
    setWeekNumber('1')
    setSessionNumber('1')
    setScheduledDate(new Date())
    setHour(18)
    setMinute(0)
    setPlannedDuration('60')
    setTrainerNotes('')
    setPlannerVisible(true)
  }

  const openEdit = (session: TrainingAssignmentSession) => {
    const scheduled = new Date(session.scheduledAt)
    setEditingSession(session)
    setTitle(session.title)
    setWeekNumber(String(session.weekNumber))
    setSessionNumber(String(session.sessionNumber))
    setScheduledDate(scheduled)
    setHour(scheduled.getHours())
    setMinute(scheduled.getMinutes())
    setPlannedDuration(String(session.plannedDurationMinutes || 60))
    setTrainerNotes(session.trainerNotes || '')
    setPlannerVisible(true)
  }

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['training-assignment-sessions', assignmentId] })
    await queryClient.invalidateQueries({ queryKey: ['training-sessions-calendar'] })
    await queryClient.invalidateQueries({ queryKey: ['my-training-program-assignments'] })
    await queryClient.invalidateQueries({ queryKey: ['trainer-program-assignments'] })
  }

  const createMutation = useMutation({
    mutationFn: () => {
      const week = Number(weekNumber)
      const session = Number(sessionNumber)
      const duration = Number(plannedDuration)
      const scheduled = new Date(scheduledDate.getFullYear(), scheduledDate.getMonth(), scheduledDate.getDate(), hour, minute, 0)
      if (!title.trim()) throw new Error('Inserisci il nome della sessione.')
      if (!Number.isInteger(week) || week < 1 || week > 12) throw new Error('La settimana deve essere compresa tra 1 e 12.')
      if (!Number.isInteger(session) || session < 1 || session > 14) throw new Error('Il numero della sessione deve essere compreso tra 1 e 14.')
      if (!Number.isInteger(duration) || duration < 1 || duration > 1440) throw new Error('La durata prevista deve essere compresa tra 1 e 1440 minuti.')
      if (Number.isNaN(scheduled.getTime())) throw new Error('La data e l’orario selezionati non sono validi.')
      if (scheduled.getTime() < Date.now() - 60_000) throw new Error('Scegli una data e un orario futuri.')
      const input = {
        weekNumber: week,
        sessionNumber: session,
        title: title.trim(),
        scheduledAt: scheduled.toISOString(),
        plannedDurationMinutes: duration,
        exercises: editingSession ? editingSession.exercises : programExercises(programJson, week, session),
        trainerNotes: trainerNotes.trim() || null,
      }
      return editingSession ? updateTrainingAssignmentSession(assignmentId, editingSession.id, input) : createTrainingAssignmentSession(assignmentId, input)
    },
    onSuccess: async () => {
      await refresh()
      setPlannerVisible(false)
      const wasEditing = Boolean(editingSession)
      setEditingSession(null)
      setTitle('')
      setTrainerNotes('')
      showSuccess(wasEditing ? 'Sessione aggiornata' : 'Sessione pianificata', wasEditing ? 'Le modifiche sono state salvate.' : 'La sessione è stata aggiunta al calendario dell’atleta.')
    },
    onError: (error: any) => showError('Pianificazione non riuscita', error?.message || 'Riprova.'),
  })

  const startMutation = useMutation({
    mutationFn: (sessionId: string) => startTrainingAssignmentSession(assignmentId, sessionId),
    onSuccess: async () => { await refresh(); showSuccess('Allenamento avviato', 'Buon lavoro!') },
    onError: (error: any) => showError('Impossibile avviare', error?.message || 'Riprova.'),
  })

  const completeMutation = useMutation({
    mutationFn: () => {
      if (!completionSession) throw new Error('Seleziona una sessione.')
      const duration = actualDuration.trim() ? Number(actualDuration) : undefined
      if (duration !== undefined && (!Number.isInteger(duration) || duration < 1 || duration > 1440)) {
        throw new Error('La durata effettiva deve essere compresa tra 1 e 1440 minuti.')
      }
      if (!Number.isInteger(effort) || effort < 1 || effort > 10) throw new Error('Lo sforzo percepito deve essere compreso tra 1 e 10.')
      return completeTrainingAssignmentSession(assignmentId, completionSession.id, {
        actualDurationMinutes: duration,
        perceivedEffort: effort,
        athleteNotes: athleteNotes.trim() || undefined,
      })
    },
    onSuccess: async () => {
      await refresh()
      setCompletionSession(null)
      setAthleteNotes('')
      showSuccess('Sessione completata', 'Il consuntivo è stato salvato.')
    },
    onError: (error: any) => showError('Salvataggio non riuscito', error?.message || 'Riprova.'),
  })

  const cancelMutation = useMutation({
    mutationFn: (sessionId: string) => cancelTrainingAssignmentSession(assignmentId, sessionId),
    onSuccess: refresh,
    onError: (error: any) => showError('Annullamento non riuscito', error?.message || 'Riprova.'),
  })

  const sessions = sessionsQuery.data || []
  const activeSessions = sessions.filter(session => session.status !== 'CANCELLED')
  const completedSessions = sessions.filter(session => session.status === 'COMPLETED')
  const inProgressSessions = sessions.filter(session => session.status === 'IN_PROGRESS')
  const overdueSessions = sessions.filter(session => session.status === 'PLANNED' && new Date(session.scheduledAt).getTime() < Date.now())
  const completionRate = activeSessions.length ? Math.round((completedSessions.length / activeSessions.length) * 100) : 0
  const completedMinutes = completedSessions.reduce((total, session) => total + (session.actualDurationMinutes || 0), 0)
  const effortSessions = completedSessions.filter(session => session.perceivedEffort != null)
  const averageEffort = effortSessions.length
    ? effortSessions.reduce((total, session) => total + (session.perceivedEffort || 0), 0) / effortSessions.length
    : 0
  const busy = createMutation.isPending || startMutation.isPending || completeMutation.isPending || cancelMutation.isPending
  const formatDateTime = (value: string) => new Date(value).toLocaleString('it-IT', { weekday: 'short', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

  return (
    <View style={styles.wrapper}>
      <View style={styles.heading}>
        <Text style={styles.headingTitle}>Sessioni pianificate</Text>
        {mode === 'trainer' && assignmentActive && <TouchableOpacity style={styles.addButton} onPress={openCreate}><Text style={styles.addText}>+ Pianifica</Text></TouchableOpacity>}
      </View>
      {!assignmentActive && <Text style={styles.muted}>Programma {assignmentStatus === 'COMPLETED' ? 'completato' : 'annullato'}: sessioni disponibili in sola consultazione.</Text>}
      {!sessionsQuery.isLoading && !sessionsQuery.isError && activeSessions.length > 0 && <View style={styles.progressSummary}>
        <View style={styles.progressTop}><Text style={styles.progressTitle}>Avanzamento</Text><Text style={styles.progressPercent}>{completionRate}%</Text></View>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${completionRate}%` }]} /></View>
        <Text style={styles.muted}>{completedSessions.length} di {activeSessions.length} sessioni completate · {completedMinutes} min effettivi{averageEffort > 0 ? ` · sforzo medio ${averageEffort.toFixed(1)}/10` : ''}</Text>
        <View style={styles.summaryCounts}>
          <Text style={styles.summaryCount}>In corso: {inProgressSessions.length}</Text>
          <Text style={styles.summaryCount}>Da svolgere: {sessions.filter(session => session.status === 'PLANNED').length}</Text>
          {overdueSessions.length > 0 && <Text style={styles.overdueCount}>In ritardo: {overdueSessions.length}</Text>}
        </View>
      </View>}
      {sessionsQuery.isLoading ? <ActivityIndicator color={colors.primary} /> :
        sessionsQuery.isError ? <TouchableOpacity onPress={() => void sessionsQuery.refetch()} disabled={sessionsQuery.isFetching}><Text style={styles.muted}>{sessionsQuery.isFetching ? 'Caricamento sessioni…' : 'Sessioni non disponibili · Riprova'}</Text></TouchableOpacity> :
        sessions.length === 0 ? <Text style={styles.muted}>{mode === 'trainer' ? 'Non hai ancora pianificato sessioni.' : 'Il Trainer non ha ancora pianificato le sessioni.'}</Text> :
        sessions.map(session => (
          <View key={session.id} style={styles.sessionCard}>
            <View style={styles.sessionTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sessionTitle}>{session.title}</Text>
                <Text style={styles.muted}>{formatDateTime(session.scheduledAt)} · {session.plannedDurationMinutes || '—'} min</Text>
                <Text style={styles.muted}>Settimana {session.weekNumber} · Sessione {session.sessionNumber} · {session.status === 'PLANNED' ? (new Date(session.scheduledAt).getTime() < Date.now() ? 'In ritardo' : 'Pianificata') : session.status === 'IN_PROGRESS' ? 'In corso' : session.status === 'COMPLETED' ? 'Completata' : 'Annullata'}</Text>
              </View>
            </View>
            {(session.exercises || []).map((exercise: any, index: number) => (
              <Text key={exercise?.id || index} style={styles.exercise}>{exercise?.name || exercise?.exerciseName || 'Esercizio'}{exercise?.durationMinutes ? ` · ${exercise.durationMinutes} min` : ''}{exercise?.repetitions ? ` · ${exercise.repetitions} rip.` : ''}</Text>
            ))}
            {!!session.trainerNotes && <Text style={styles.note}>Nota Trainer: {session.trainerNotes}</Text>}
            {!!session.athleteNotes && <Text style={styles.note}>Nota atleta: {session.athleteNotes}</Text>}
            {session.status === 'COMPLETED' && <Text style={styles.muted}>Consuntivo: {session.actualDurationMinutes || '—'} min · Sforzo {session.perceivedEffort || '—'}/10</Text>}
            {mode === 'athlete' && assignmentActive && session.status === 'PLANNED' && <TouchableOpacity style={styles.actionButton} disabled={busy} onPress={() => startMutation.mutate(session.id)}><Text style={styles.actionText}>Avvia sessione</Text></TouchableOpacity>}
            {mode === 'athlete' && assignmentActive && session.status === 'IN_PROGRESS' && <TouchableOpacity style={styles.actionButton} disabled={busy} onPress={() => { setCompletionSession(session); setActualDuration(String(session.plannedDurationMinutes || 60)); setEffort(5) }}><Text style={styles.actionText}>Completa e registra consuntivo</Text></TouchableOpacity>}
            {mode === 'trainer' && assignmentActive && session.status === 'PLANNED' && <View style={styles.trainerActions}><TouchableOpacity style={styles.editButton} disabled={busy} onPress={() => openEdit(session)}><Text style={styles.editText}>Modifica</Text></TouchableOpacity><TouchableOpacity style={styles.cancelButton} disabled={busy} onPress={() => Alert.alert('Annullare la sessione?', 'La sessione non sarà più conteggiata nell’avanzamento del programma.', [{ text: 'Mantieni', style: 'cancel' }, { text: 'Annulla sessione', style: 'destructive', onPress: () => cancelMutation.mutate(session.id) }])}><Text style={styles.cancelText}>Annulla</Text></TouchableOpacity></View>}
          </View>
        ))
      }

      <Modal visible={plannerVisible} transparent animationType="slide" onRequestClose={closePlanner}>
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>{editingSession ? 'Modifica sessione' : 'Pianifica sessione'}</Text>
          <Text style={styles.label}>Titolo</Text>
          <TextInput value={title} onChangeText={setTitle} style={styles.input} placeholder="Es. Tiro e finalizzazione" placeholderTextColor={colors.textMuted} maxLength={200} />
          <View style={styles.twoCols}>
            <View style={{ flex: 1 }}><Text style={styles.label}>Settimana</Text><TextInput value={weekNumber} onChangeText={setWeekNumber} keyboardType="number-pad" style={styles.input} /></View>
            <View style={{ flex: 1 }}><Text style={styles.label}>Numero sessione</Text><TextInput value={sessionNumber} onChangeText={setSessionNumber} keyboardType="number-pad" style={styles.input} /></View>
          </View>
          <Text style={styles.label}>Data</Text>
          <TouchableOpacity style={styles.dateButton} onPress={() => setShowDatePicker(true)}><Text style={styles.dateText}>{scheduledDate.toLocaleDateString('it-IT')}</Text></TouchableOpacity>
          {showDatePicker && <DateTimePicker value={scheduledDate} mode="date" minimumDate={new Date()} onChange={(_, date) => { setShowDatePicker(false); if (date) setScheduledDate(date) }} />}
          <Text style={styles.label}>Orario</Text>
          <View style={styles.twoCols}>
            <View style={styles.pickerWrap}><Text style={styles.pickerLabel}>Ore</Text><Picker selectedValue={hour} onValueChange={setHour} style={styles.picker} dropdownIconColor={colors.textPrimary}>{HOURS.map(item => <Picker.Item key={item.value} label={item.label} value={item.value} />)}</Picker></View>
            <View style={styles.pickerWrap}><Text style={styles.pickerLabel}>Minuti</Text><Picker selectedValue={minute} onValueChange={setMinute} style={styles.picker} dropdownIconColor={colors.textPrimary}>{MINUTES.map(item => <Picker.Item key={item.value} label={item.label} value={item.value} />)}</Picker></View>
          </View>
          <Text style={styles.label}>Durata prevista (minuti)</Text>
          <TextInput value={plannedDuration} onChangeText={setPlannedDuration} keyboardType="number-pad" style={styles.input} />
          <Text style={styles.label}>Indicazioni per l’atleta</Text>
          <TextInput value={trainerNotes} onChangeText={setTrainerNotes} style={[styles.input, styles.multiline]} multiline maxLength={2000} placeholder="Note facoltative" placeholderTextColor={colors.textMuted} />
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.secondaryButton} onPress={closePlanner}><Text style={styles.secondaryText}>Chiudi</Text></TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} disabled={busy} onPress={() => createMutation.mutate()}>{createMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.actionText}>{editingSession ? 'Salva modifiche' : 'Salva sessione'}</Text>}</TouchableOpacity>
          </View>
        </View></View>
      </Modal>

      <Modal visible={!!completionSession} transparent animationType="slide" onRequestClose={() => setCompletionSession(null)}>
        <View style={styles.overlay}><View style={styles.modal}>
          <Text style={styles.modalTitle}>Consuntivo allenamento</Text>
          <Text style={styles.muted}>{completionSession?.title}</Text>
          <Text style={styles.label}>Durata effettiva (minuti)</Text>
          <TextInput value={actualDuration} onChangeText={setActualDuration} keyboardType="number-pad" style={styles.input} />
          <Text style={styles.label}>Percezione dello sforzo: {effort}/10</Text>
          <Picker selectedValue={effort} onValueChange={setEffort} style={styles.picker} dropdownIconColor={colors.textPrimary}>{Array.from({ length: 10 }, (_, i) => i + 1).map(value => <Picker.Item key={value} label={String(value)} value={value} />)}</Picker>
          <Text style={styles.label}>Note sull’allenamento</Text>
          <TextInput value={athleteNotes} onChangeText={setAthleteNotes} style={[styles.input, styles.multiline]} multiline maxLength={2000} placeholder="Come è andata? Eventuali difficoltà o risultati." placeholderTextColor={colors.textMuted} />
          <View style={styles.modalActions}>
            <TouchableOpacity style={styles.secondaryButton} onPress={() => setCompletionSession(null)}><Text style={styles.secondaryText}>Annulla</Text></TouchableOpacity>
            <TouchableOpacity style={styles.actionButton} disabled={busy} onPress={() => completeMutation.mutate()}>{completeMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.actionText}>Conferma completamento</Text>}</TouchableOpacity>
          </View>
        </View></View>
      </Modal>
      <CustomAlert {...alert} />
    </View>
  )
}

const styles = StyleSheet.create({
  wrapper: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.cardBorder },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  headingTitle: { color: colors.textPrimary, fontWeight: '800', fontSize: 13 },
  addButton: { borderWidth: 1, borderColor: colors.primary, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  addText: { color: colors.primary, fontWeight: '800', fontSize: 11 },
  muted: { color: colors.textMuted, fontSize: 11, marginTop: 4 },
  progressSummary: { backgroundColor: colors.surface, borderRadius: 10, padding: 11, marginBottom: 8 },
  progressTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressTitle: { color: colors.textPrimary, fontSize: 12, fontWeight: '800' },
  progressPercent: { color: colors.primary, fontSize: 14, fontWeight: '900' },
  progressTrack: { height: 7, backgroundColor: colors.cardBorder, borderRadius: 5, overflow: 'hidden', marginTop: 8 },
  progressFill: { height: 7, backgroundColor: colors.primary, borderRadius: 5 },
  summaryCounts: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 7 },
  summaryCount: { color: colors.textMuted, fontSize: 10, fontWeight: '700' },
  overdueCount: { color: colors.warning, fontSize: 10, fontWeight: '800' },
  sessionCard: { backgroundColor: colors.surface, borderRadius: 10, padding: 11, marginTop: 8 },
  sessionTop: { flexDirection: 'row', alignItems: 'center' },
  sessionTitle: { color: colors.textPrimary, fontWeight: '800', fontSize: 13 },
  exercise: { color: colors.textSecondary, fontSize: 11, marginTop: 5 },
  note: { color: colors.textSecondary, fontSize: 11, marginTop: 7, fontStyle: 'italic' },
  actionButton: { backgroundColor: colors.primary, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 10, alignItems: 'center', justifyContent: 'center', marginTop: 10, flex: 1 },
  actionText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  trainerActions: { flexDirection: 'row', gap: 8, marginTop: 8 },
  editButton: { borderWidth: 1, borderColor: colors.primary, borderRadius: 9, padding: 9, marginTop: 8, alignItems: 'center', flex: 1 },
  editText: { color: colors.primary, fontWeight: '700', fontSize: 11 },
  cancelButton: { borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, padding: 9, marginTop: 8, alignItems: 'center' },
  cancelText: { color: colors.textSecondary, fontWeight: '700', fontSize: 11 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'center', padding: 16 },
  modal: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.cardBorder, padding: 16, maxHeight: '92%' },
  modalTitle: { color: colors.textPrimary, fontSize: 19, fontWeight: '800', marginBottom: 8 },
  label: { color: colors.textPrimary, fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 5 },
  input: { backgroundColor: colors.surface, color: colors.textPrimary, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 9, fontSize: 13 },
  multiline: { minHeight: 65, textAlignVertical: 'top' },
  twoCols: { flexDirection: 'row', gap: 10 },
  dateButton: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, padding: 11 },
  dateText: { color: colors.textPrimary, fontWeight: '700' },
  pickerWrap: { flex: 1, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, backgroundColor: colors.surface },
  pickerLabel: { color: colors.textMuted, fontSize: 10, paddingLeft: 8, paddingTop: 5 },
  picker: { color: colors.textPrimary, backgroundColor: colors.surface, height: 48 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  secondaryButton: { flex: 1, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, padding: 11, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: colors.textSecondary, fontWeight: '700', fontSize: 11 },
})
