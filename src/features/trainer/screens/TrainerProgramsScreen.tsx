import React, { useContext, useMemo, useState } from 'react'
import {
    ActivityIndicator,
    Modal,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    KeyboardAvoidingView,
    Platform,
} from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import DateTimePicker from '@react-native-community/datetimepicker'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { colors } from '@/shared/theme/colors'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import {
    createTrainingProgram,
    getTrainerPrograms,
    updateTrainingProgram,
    getTrainerProgramAssignments,
    assignTrainingProgram,
    getTrainerProgramInterestRequests,
    respondToTrainingProgramInterestRequest,
    TrainingProgram,
} from '@/features/trainer/api/trainer.api'
import { getTrainerPlayersProgress } from '@/features/trainerFollow/api/trainerFollow.api'
import TrainingAssignmentSessionsPanel from '@/features/training/components/TrainingAssignmentSessionsPanel'
import TrainingSessionsCalendar from '@/features/training/components/TrainingSessionsCalendar'

type ExerciseDraft = { name: string; durationMinutes: string; repetitions: string; notes: string }
type DayDraft = { title: string; exercises: ExerciseDraft[] }

const emptyExercise = (): ExerciseDraft => ({ name: '', durationMinutes: '10', repetitions: '', notes: '' })
const emptyDay = (index: number): DayDraft => ({ title: `Sessione ${index + 1}`, exercises: [emptyExercise()] })
const DIFFICULTIES = [
    { value: 'BEGINNER', label: 'Principiante' },
    { value: 'INTERMEDIATE', label: 'Intermedio' },
    { value: 'ADVANCED', label: 'Avanzato' },
] as const

function readWeeks(program: TrainingProgram): DayDraft[][] {
    const json = program.programJson as any
    const sourceWeeks = Array.isArray(json?.weeks) ? json.weeks : []
    const parsed = sourceWeeks.slice(0, 12).map((week: any) => {
        const rawDays = Array.isArray(week?.days) ? week.days : []
        const days = rawDays.slice(0, 14).map((day: any, index: number) => ({
            title: typeof day?.title === 'string' && day.title.trim() ? day.title : `Sessione ${index + 1}`,
            exercises: Array.isArray(day?.exercises) && day.exercises.length
                ? day.exercises.map((exercise: any) => ({
                    name: String(exercise?.name ?? exercise?.exerciseName ?? ''),
                    durationMinutes: String(exercise?.durationMinutes ?? 10),
                    repetitions: exercise?.repetitions == null ? '' : String(exercise.repetitions),
                    notes: String(exercise?.notes ?? ''),
                }))
                : [emptyExercise()],
        }))
        return days.length ? days : [emptyDay(0)]
    })
    return parsed.length ? parsed : [[emptyDay(0)]]
}

function readDays(program: TrainingProgram): DayDraft[] {
    return readWeeks(program).flat()
}

export default function TrainerProgramsScreen() {
    const auth = useContext(AuthContext)
    const userId = auth?.user?.id
    const queryClient = useQueryClient()
    const { showError, showSuccess } = useGlobalAlert()
    const [editorVisible, setEditorVisible] = useState(false)
    const [editingProgram, setEditingProgram] = useState<TrainingProgram | null>(null)
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [difficulty, setDifficulty] = useState<'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'>('BEGINNER')
    const [duration, setDuration] = useState('60')
    const [tagsText, setTagsText] = useState('')
    const [isPublic, setIsPublic] = useState(false)
    const [weeks, setWeeks] = useState<DayDraft[][]>([[emptyDay(0)]])
    const [activeWeek, setActiveWeek] = useState(0)
    const days = weeks[activeWeek] || [emptyDay(0)]
    const updateCurrentWeekDays = (updater: (current: DayDraft[]) => DayDraft[]) => setWeeks(current => current.map((week, index) => index === activeWeek ? updater(week) : week))
    const [assignmentProgram, setAssignmentProgram] = useState<TrainingProgram | null>(null)
    const [selectedAthleteId, setSelectedAthleteId] = useState('')
    const [assignmentStartDate, setAssignmentStartDate] = useState<Date>(new Date())
    const [assignmentEndDate, setAssignmentEndDate] = useState<Date | null>(null)
    const [showStartDatePicker, setShowStartDatePicker] = useState(false)
    const [showEndDatePicker, setShowEndDatePicker] = useState(false)
    const [assignmentNotes, setAssignmentNotes] = useState('')

    const programsQuery = useQuery({
        queryKey: ['trainer-programs', userId],
        queryFn: () => getTrainerPrograms(userId!),
        enabled: !!userId && auth?.activeRole === 'TRAINER',
        staleTime: 60_000,
    })

    const athletesQuery = useQuery({
        queryKey: ['trainer-assignable-athletes', userId],
        queryFn: () => getTrainerPlayersProgress(userId!),
        enabled: !!userId && auth?.activeRole === 'TRAINER',
        staleTime: 60_000,
    })
    const assignmentsQuery = useQuery({
        queryKey: ['trainer-program-assignments', userId],
        queryFn: () => getTrainerProgramAssignments(userId!),
        enabled: !!userId && auth?.activeRole === 'TRAINER',
        staleTime: 30_000,
    })

    const interestRequestsQuery = useQuery({
        queryKey: ['trainer-program-interest-requests', userId],
        queryFn: getTrainerProgramInterestRequests,
        enabled: !!userId && auth?.activeRole === 'TRAINER',
        staleTime: 30_000,
    })

    const respondInterestMutation = useMutation({
        mutationFn: ({ requestId, status }: { requestId: string; status: 'ACCEPTED' | 'DECLINED' }) =>
            respondToTrainingProgramInterestRequest(requestId, status),
        onSuccess: async (_result, variables) => {
            await queryClient.invalidateQueries({ queryKey: ['trainer-program-interest-requests', userId] })
            showSuccess(variables.status === 'ACCEPTED' ? 'Richiesta accettata' : 'Richiesta rifiutata',
                variables.status === 'ACCEPTED'
                    ? 'L’atleta è stato informato. Dopo il suo consenso esplicito verrà attivato l’incarico Trainer-atleta; potrai poi assegnare il programma separatamente.'
                    : 'L’atleta è stato informato della risposta.')
        },
        onError: (error: any) => showError('Risposta non riuscita', error?.message || 'Impossibile aggiornare la richiesta.'),
    })

    const assignMutation = useMutation({
        mutationFn: () => {
            if (!assignmentProgram) throw new Error('Seleziona un programma.')
            if (!selectedAthleteId) throw new Error('Seleziona un atleta con incarico e consenso attivi.')
            if (assignmentEndDate && assignmentEndDate < assignmentStartDate) throw new Error('La scadenza non può precedere la data di inizio.')
            const dateOnlyIso = (value: Date) => new Date(value.getFullYear(), value.getMonth(), value.getDate(), 12, 0, 0).toISOString()
            return assignTrainingProgram(assignmentProgram.id, {
                athleteId: selectedAthleteId,
                startsAt: dateOnlyIso(assignmentStartDate),
                targetEndAt: assignmentEndDate ? dateOnlyIso(assignmentEndDate) : null,
                notes: assignmentNotes.trim() || null,
            })
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['trainer-program-assignments', userId] })
            setAssignmentProgram(null)
            setSelectedAthleteId('')
            setAssignmentNotes('')
            setAssignmentEndDate(null)
            showSuccess('Programma assegnato', 'L’atleta può ora visualizzare il programma nella propria area Training.')
        },
        onError: (error: any) => showError('Assegnazione non riuscita', error?.message || 'Verifica incarico e consenso dell’atleta.'),
    })

    const saveMutation = useMutation({
        mutationFn: async () => {
            const cleanTitle = title.trim()
            const durationValue = Number(duration)
            if (!cleanTitle) throw new Error('Inserisci il titolo del programma.')
            if (!Number.isInteger(durationValue) || durationValue < 1 || durationValue > 1440) {
                throw new Error('La durata stimata deve essere compresa tra 1 e 1440 minuti.')
            }
            if (weeks.length < 1 || weeks.length > 12) throw new Error('Un programma deve contenere da 1 a 12 settimane.')
            const normalizedWeeks = weeks.map((weekDays, weekIndex) => {
                if (weekDays.length < 1 || weekDays.length > 14) throw new Error(`La settimana ${weekIndex + 1} deve contenere da 1 a 14 sessioni.`)
                const normalizedDays = weekDays.map((day, dayIndex) => {
                    const exercises = day.exercises
                        .filter(exercise => exercise.name.trim())
                        .map(exercise => {
                            const exerciseDuration = Number(exercise.durationMinutes)
                            const repetitions = exercise.repetitions.trim() ? Number(exercise.repetitions) : null
                            if (!Number.isInteger(exerciseDuration) || exerciseDuration < 1 || exerciseDuration > 1440) {
                                throw new Error(`Durata non valida per "${exercise.name.trim()}": usa un valore tra 1 e 1440 minuti.`)
                            }
                            if (repetitions !== null && (!Number.isInteger(repetitions) || repetitions < 1 || repetitions > 10000)) {
                                throw new Error(`Ripetizioni non valide per "${exercise.name.trim()}": usa un valore tra 1 e 10000.`)
                            }
                            return {
                                name: exercise.name.trim(),
                                durationMinutes: exerciseDuration,
                                repetitions,
                                notes: exercise.notes.trim() || null,
                            }
                        })
                    if (!exercises.length) throw new Error(`Aggiungi almeno un esercizio alla ${day.title || `sessione ${dayIndex + 1}`}.`)
                    return { day: dayIndex + 1, title: day.title.trim() || `Sessione ${dayIndex + 1}`, exercises }
                })
                return { week: weekIndex + 1, days: normalizedDays }
            })
            const payload = {
                title: cleanTitle,
                description: description.trim(),
                programJson: { weeks: normalizedWeeks },
                isPublic,
                estimatedDurationMinutes: durationValue,
                difficulty,
                tags: tagsText.split(',').map(tag => tag.trim()).filter(Boolean).slice(0, 20),
            }
            return editingProgram
                ? updateTrainingProgram(editingProgram.id, payload)
                : createTrainingProgram(payload)
        },
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['trainer-programs', userId] })
            await queryClient.invalidateQueries({ queryKey: ['dashboard-trainer-programs', userId] })
            setEditorVisible(false)
            showSuccess('Programma salvato', 'Le modifiche sono state registrate.')
        },
        onError: (error: any) => showError('Impossibile salvare', error?.message || 'Riprova più tardi.'),
    })

    const openAssign = (program: TrainingProgram) => {
        setAssignmentProgram(program)
        setSelectedAthleteId('')
        setAssignmentStartDate(new Date())
        setAssignmentEndDate(null)
        setAssignmentNotes('')
    }

    const formatDateOnly = (value: Date) => value.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' })
    const assignmentSummary = useMemo(() => {
        const assignments = assignmentsQuery.data || []
        const now = new Date()
        return {
            total: assignments.filter(item => item.status !== 'CANCELLED').length,
            assigned: assignments.filter(item => item.status === 'ASSIGNED').length,
            inProgress: assignments.filter(item => item.status === 'IN_PROGRESS').length,
            completed: assignments.filter(item => item.status === 'COMPLETED').length,
            overdue: assignments.filter(item => {
                if (!['ASSIGNED', 'IN_PROGRESS'].includes(item.status) || !item.targetEndAt) return false
                const targetDate = new Date(item.targetEndAt)
                const targetDateEnd = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999)
                return targetDateEnd.getTime() < now.getTime()
            }).length,
        }
    }, [assignmentsQuery.data])

    const openCreate = () => {
        setEditingProgram(null)
        setTitle('')
        setDescription('')
        setDifficulty('BEGINNER')
        setDuration('60')
        setTagsText('')
        setIsPublic(false)
        setWeeks([[emptyDay(0)]])
        setActiveWeek(0)
        setEditorVisible(true)
    }

    const openEdit = (program: TrainingProgram) => {
        setEditingProgram(program)
        setTitle(program.title)
        setDescription(program.description || '')
        setDifficulty(program.difficulty || 'BEGINNER')
        setDuration(String(program.estimatedDurationMinutes || 60))
        setTagsText((program.tags || []).join(', '))
        setIsPublic(Boolean(program.isPublic))
        setWeeks(readWeeks(program))
        setActiveWeek(0)
        setEditorVisible(true)
    }

    const updateDay = (dayIndex: number, patch: Partial<DayDraft>) => {
        updateCurrentWeekDays(current => current.map((day, index) => index === dayIndex ? { ...day, ...patch } : day))
    }

    const updateExercise = (dayIndex: number, exerciseIndex: number, patch: Partial<ExerciseDraft>) => {
        updateCurrentWeekDays(current => current.map((day, index) => index !== dayIndex ? day : ({
            ...day,
            exercises: day.exercises.map((exercise, itemIndex) => itemIndex === exerciseIndex ? { ...exercise, ...patch } : exercise),
        })))
    }

    const totalExercises = useMemo(() => weeks.reduce((total, week) => total + week.reduce((weekTotal, day) => weekTotal + day.exercises.filter(exercise => exercise.name.trim()).length, 0), 0), [weeks])

    if (!userId) return null

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={programsQuery.isFetching || assignmentsQuery.isFetching || athletesQuery.isFetching || interestRequestsQuery.isFetching} onRefresh={() => { void Promise.all([programsQuery.refetch(), assignmentsQuery.refetch(), athletesQuery.refetch(), interestRequestsQuery.refetch()]) }} tintColor={colors.primary} />}
            >
                <View style={styles.header}>
                    <View style={styles.headerCopy}>
                        <Text style={styles.title}>Programmi di allenamento</Text>
                        <Text style={styles.subtitle}>Crea, organizza e condividi i programmi per i tuoi atleti.</Text>
                    </View>
                    <TouchableOpacity style={styles.primaryButton} onPress={openCreate}>
                        <Text style={styles.primaryButtonText}>+ Nuovo</Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.interestInbox}>
                    <View style={styles.overviewHeader}>
                        <Text style={styles.overviewTitle}>Richieste di interesse</Text>
                        <Text style={styles.overviewTotal}>
                            {(interestRequestsQuery.data || []).filter(item => item.status === 'PENDING').length} nuove
                        </Text>
                    </View>
                    {interestRequestsQuery.isLoading ? (
                        <ActivityIndicator color={colors.primary} size="small" />
                    ) : interestRequestsQuery.isError ? (
                        <View style={styles.stateCard}>
                            <Text style={styles.stateText}>Non è stato possibile caricare le richieste.</Text>
                            <TouchableOpacity onPress={() => void interestRequestsQuery.refetch()} accessibilityRole="button">
                                <Text style={styles.linkText}>Riprova</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (interestRequestsQuery.data || []).filter(item => item.status === 'PENDING').length === 0 ? (
                        <Text style={styles.programMeta}>Non ci sono richieste in attesa.</Text>
                    ) : (
                        (interestRequestsQuery.data || []).filter(item => item.status === 'PENDING').map(request => (
                            <View key={request.id} style={styles.interestRequestCard}>
                                <Text style={styles.programTitle}>{request.athleteDisplayName || 'Atleta'} · {request.programTitle}</Text>
                                {!!request.message && <Text style={styles.programDescription}>{request.message}</Text>}
                                <Text style={styles.programMeta}>
                                    {new Date(request.createdAt).toLocaleDateString('it-IT')}
                                </Text>
                                <View style={styles.programActions}>
                                    <TouchableOpacity
                                        style={styles.assignButton}
                                        disabled={respondInterestMutation.isPending}
                                        onPress={() => respondInterestMutation.mutate({ requestId: request.id, status: 'ACCEPTED' })}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Accetta la richiesta di ${request.athleteDisplayName || 'atleta'} per ${request.programTitle}`}
                                    >
                                        <Text style={styles.assignButtonText}>Accetta</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.editButton}
                                        disabled={respondInterestMutation.isPending}
                                        onPress={() => respondInterestMutation.mutate({ requestId: request.id, status: 'DECLINED' })}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Rifiuta la richiesta di ${request.athleteDisplayName || 'atleta'} per ${request.programTitle}`}
                                    >
                                        <Text style={styles.editButtonText}>Rifiuta</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        ))
                    )}
                    <Text style={styles.programMeta}>
                        Accettare una richiesta esprime disponibilità al contatto. L’incarico Trainer-atleta si attiva solo dopo il consenso esplicito dell’atleta; l’assegnazione del programma resta un’azione successiva del Trainer.
                    </Text>
                </View>

                {assignmentsQuery.isError ? (
                    <View style={styles.stateCard}>
                        <Text style={styles.stateTitle}>Assegnazioni non disponibili</Text>
                        <Text style={styles.stateText}>Non è stato possibile aggiornare il riepilogo degli atleti e dei programmi assegnati.</Text>
                        <TouchableOpacity onPress={() => void assignmentsQuery.refetch()}><Text style={styles.linkText}>Riprova</Text></TouchableOpacity>
                    </View>
                ) : (
                    <View style={styles.assignmentOverview}>
                        <View style={styles.overviewHeader}>
                            <Text style={styles.overviewTitle}>Riepilogo atleti</Text>
                            <Text style={styles.overviewTotal}>{assignmentSummary.total} attivi</Text>
                        </View>
                        <View style={styles.overviewGrid}>
                            <View style={styles.overviewItem}><Text style={styles.overviewValue}>{assignmentSummary.assigned}</Text><Text style={styles.overviewLabel}>Assegnati</Text></View>
                            <View style={styles.overviewItem}><Text style={styles.overviewValue}>{assignmentSummary.inProgress}</Text><Text style={styles.overviewLabel}>In corso</Text></View>
                            <View style={styles.overviewItem}><Text style={styles.overviewValue}>{assignmentSummary.completed}</Text><Text style={styles.overviewLabel}>Completati</Text></View>
                        </View>
                        {assignmentSummary.overdue > 0 && <Text style={styles.overdueNotice}>{assignmentSummary.overdue} programmi oltre la data prevista</Text>}
                    </View>
                )}
                <TrainingSessionsCalendar assignments={assignmentsQuery.data || []} mode="trainer" loading={assignmentsQuery.isLoading} />

                {programsQuery.isLoading ? (
                    <ActivityIndicator color={colors.primary} size="large" style={styles.loader} />
                ) : programsQuery.isError ? (
                    <View style={styles.stateCard}>
                        <Text style={styles.stateTitle}>Programmi non disponibili</Text>
                        <Text style={styles.stateText}>Non è stato possibile recuperare i tuoi programmi.</Text>
                        <TouchableOpacity onPress={() => void programsQuery.refetch()}><Text style={styles.linkText}>Riprova</Text></TouchableOpacity>
                    </View>
                ) : programsQuery.data?.length ? (
                    programsQuery.data.map(program => (
                        <View key={program.id} style={styles.programCard}>
                            <View style={styles.programTop}>
                                <View style={styles.programCopy}>
                                    <Text style={styles.programTitle}>{program.title}</Text>
                                    <Text style={styles.programMeta}>{program.tags?.join(' · ') || 'Generale'} · {DIFFICULTIES.find(item => item.value === program.difficulty)?.label || 'Livello non indicato'}</Text>
                                </View>
                                <View style={[styles.visibility, program.isPublic ? styles.publicVisibility : styles.privateVisibility]}>
                                    <Text style={styles.visibilityText}>{program.isPublic ? 'PUBBLICO' : 'PRIVATO'}</Text>
                                </View>
                            </View>
                            {!!program.description && <Text style={styles.programDescription}>{program.description}</Text>}
                            <View style={styles.programFooter}>
                                <Text style={styles.programMeta}>{program.estimatedDurationMinutes || '—'} min · {readDays(program).length} sessioni</Text>
                                <View style={styles.programActions}>
                                    <TouchableOpacity style={styles.assignButton} onPress={() => openAssign(program)}>
                                        <Text style={styles.assignButtonText}>Assegna</Text>
                                    </TouchableOpacity>
                                    {program.sourceType === 'MANUAL' ? (
                                        <TouchableOpacity style={styles.editButton} onPress={() => openEdit(program)}>
                                            <Text style={styles.editButtonText}>Modifica</Text>
                                        </TouchableOpacity>
                                    ) : (
                                        <Text style={styles.programMeta}>AI</Text>
                                    )}
                                </View>
                            </View>
                            {(assignmentsQuery.data || []).filter(assignment => assignment.program?.id === program.id).map(assignment => {
                                const targetDate = assignment.targetEndAt ? new Date(assignment.targetEndAt) : null
                                const targetDateEnd = targetDate ? new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999) : null
                                const isOverdue = !!targetDateEnd && targetDateEnd.getTime() < Date.now() && ['ASSIGNED', 'IN_PROGRESS'].includes(assignment.status)
                                const statusLabel = { ASSIGNED: 'Assegnato', IN_PROGRESS: 'In corso', COMPLETED: 'Completato', CANCELLED: 'Annullato' }[assignment.status] || assignment.status
                                return (
                                    <View key={assignment.id} style={styles.assignmentRow}>
                                        <View style={styles.assignmentSummary}>
                                            <View style={styles.assignmentIdentity}>
                                                <Text style={styles.assignmentName}>{assignment.athleteDisplayName || 'Atleta'}</Text>
                                                <Text style={styles.assignmentStatus}>{statusLabel}</Text>
                                            </View>
                                            <View style={styles.assignmentDates}>
                                                {!!assignment.startsAt && <Text style={styles.assignmentDate}>Inizio: {new Date(assignment.startsAt).toLocaleDateString('it-IT')}</Text>}
                                                {!!assignment.targetEndAt && <Text style={[styles.assignmentDate, isOverdue && styles.assignmentDateOverdue]}>Scadenza: {new Date(assignment.targetEndAt).toLocaleDateString('it-IT')}{isOverdue ? ' · In ritardo' : ''}</Text>}
                                            </View>
                                        </View>
                                        <TrainingAssignmentSessionsPanel assignmentId={assignment.id} mode="trainer" assignmentStatus={assignment.status} programJson={assignment.program?.programJson} />
                                    </View>
                                )
                            })}
                        </View>
                    ))
                ) : (
                    <View style={styles.stateCard}>
                        <Text style={styles.stateTitle}>Nessun programma creato</Text>
                        <Text style={styles.stateText}>Crea il tuo primo programma con sessioni ed esercizi. I nuovi programmi sono privati fino a quando non scegli di renderli pubblici.</Text>
                        <TouchableOpacity style={styles.secondaryButton} onPress={openCreate}><Text style={styles.secondaryButtonText}>Crea il primo programma</Text></TouchableOpacity>
                    </View>
                )}
            </ScrollView>

            <Modal visible={editorVisible} animationType="slide" onRequestClose={() => setEditorVisible(false)}>
                <KeyboardAvoidingView style={styles.modalRoot} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <View style={styles.modalHeader}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.modalTitle}>{editingProgram ? 'Modifica programma' : 'Nuovo programma'}</Text>
                            <Text style={styles.modalSubtitle}>Definisci le sessioni e gli esercizi.</Text>
                        </View>
                        <TouchableOpacity onPress={() => setEditorVisible(false)}><Text style={styles.closeText}>Chiudi</Text></TouchableOpacity>
                    </View>
                    <ScrollView contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled">
                        <Text style={styles.fieldLabel}>Titolo *</Text>
                        <TextInput value={title} onChangeText={setTitle} placeholder="Es. Fondamentali del palleggio" placeholderTextColor={colors.textMuted} style={styles.input} maxLength={200} />
                        <Text style={styles.fieldLabel}>Descrizione</Text>
                        <TextInput value={description} onChangeText={setDescription} placeholder="Obiettivo e indicazioni del programma" placeholderTextColor={colors.textMuted} style={[styles.input, styles.multiline]} multiline />
                        <Text style={styles.fieldLabel}>Livello</Text>
                        <View style={styles.choiceRow}>
                            {DIFFICULTIES.map(item => (
                                <TouchableOpacity key={item.value} onPress={() => setDifficulty(item.value)} style={[styles.choice, difficulty === item.value && styles.choiceActive]}>
                                    <Text style={[styles.choiceText, difficulty === item.value && styles.choiceTextActive]}>{item.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <Text style={styles.fieldLabel}>Durata stimata (minuti)</Text>
                        <TextInput value={duration} onChangeText={setDuration} keyboardType="number-pad" style={styles.input} />
                        <Text style={styles.fieldLabel}>Categorie / tag (separati da virgola)</Text>
                        <TextInput value={tagsText} onChangeText={setTagsText} placeholder="Tiro, Palleggio, Coordinazione" placeholderTextColor={colors.textMuted} style={styles.input} />
                        <TouchableOpacity onPress={() => setIsPublic(value => !value)} style={styles.visibilityToggle}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.visibilityToggleTitle}>{isPublic ? 'Programma pubblico' : 'Programma privato'}</Text>
                                <Text style={styles.visibilityToggleText}>{isPublic ? 'Visibile nel catalogo pubblico.' : 'Visibile solo a te.'}</Text>
                            </View>
                            <View style={[styles.switchTrack, isPublic && styles.switchTrackActive]}><View style={[styles.switchThumb, isPublic && styles.switchThumbActive]} /></View>
                        </TouchableOpacity>

                        <View style={styles.sectionHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.sectionTitle}>Settimana {activeWeek + 1} di {weeks.length}</Text>
                                <Text style={styles.sectionHint}>{totalExercises} esercizi · massimo 12 settimane</Text>
                            </View>
                            <View style={styles.weekActions}><TouchableOpacity disabled={weeks.length >= 12} onPress={() => { if (weeks.length < 12) { setWeeks(current => [...current, [emptyDay(0)]]); setActiveWeek(weeks.length) } }} style={styles.addSmallButton}><Text style={styles.addSmallText}>+ Settimana</Text></TouchableOpacity><TouchableOpacity onPress={() => updateCurrentWeekDays(current => current.length >= 14 ? current : [...current, emptyDay(current.length)])} style={styles.addSmallButton}><Text style={styles.addSmallText}>+ Sessione</Text></TouchableOpacity></View>
                        </View>

                        <View style={styles.weekTabs}>{weeks.map((_, weekIndex) => <TouchableOpacity key={weekIndex} onPress={() => setActiveWeek(weekIndex)} style={[styles.weekTab, activeWeek === weekIndex && styles.weekTabActive]}><Text style={[styles.weekTabText, activeWeek === weekIndex && styles.weekTabTextActive]}>S{weekIndex + 1}</Text></TouchableOpacity>)}{weeks.length > 1 && <TouchableOpacity onPress={() => { setWeeks(current => current.filter((_, index) => index !== activeWeek)); setActiveWeek(Math.max(0, activeWeek - 1)) }} style={styles.removeWeek}><Text style={styles.removeText}>Rimuovi settimana</Text></TouchableOpacity>}</View>
                        {days.map((day, dayIndex) => (
                            <View key={dayIndex} style={styles.dayCard}>
                                <View style={styles.dayHeader}>
                                    <Text style={styles.dayNumber}>SESSIONE {dayIndex + 1}</Text>
                                    {days.length > 1 && <TouchableOpacity onPress={() => updateCurrentWeekDays(current => current.filter((_, index) => index !== dayIndex))}><Text style={styles.removeText}>Rimuovi</Text></TouchableOpacity>}
                                </View>
                                <TextInput value={day.title} onChangeText={value => updateDay(dayIndex, { title: value })} placeholder="Nome sessione" placeholderTextColor={colors.textMuted} style={styles.input} />
                                {day.exercises.map((exercise, exerciseIndex) => (
                                    <View key={exerciseIndex} style={styles.exerciseCard}>
                                        <View style={styles.exerciseHeader}>
                                            <Text style={styles.exerciseLabel}>Esercizio {exerciseIndex + 1}</Text>
                                            {day.exercises.length > 1 && <TouchableOpacity onPress={() => updateDay(dayIndex, { exercises: day.exercises.filter((_, index) => index !== exerciseIndex) })}><Text style={styles.removeText}>Rimuovi</Text></TouchableOpacity>}
                                        </View>
                                        <TextInput value={exercise.name} onChangeText={value => updateExercise(dayIndex, exerciseIndex, { name: value })} placeholder="Nome esercizio" placeholderTextColor={colors.textMuted} style={styles.input} />
                                        <View style={styles.exerciseNumbers}>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.fieldLabelSmall}>Durata (min)</Text>
                                                <TextInput value={exercise.durationMinutes} onChangeText={value => updateExercise(dayIndex, exerciseIndex, { durationMinutes: value })} keyboardType="number-pad" style={styles.input} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.fieldLabelSmall}>Ripetizioni</Text>
                                                <TextInput value={exercise.repetitions} onChangeText={value => updateExercise(dayIndex, exerciseIndex, { repetitions: value })} keyboardType="number-pad" placeholder="—" placeholderTextColor={colors.textMuted} style={styles.input} />
                                            </View>
                                        </View>
                                        <TextInput value={exercise.notes} onChangeText={value => updateExercise(dayIndex, exerciseIndex, { notes: value })} placeholder="Note / serie / recupero" placeholderTextColor={colors.textMuted} style={styles.input} />
                                    </View>
                                ))}
                                <TouchableOpacity onPress={() => updateDay(dayIndex, { exercises: [...day.exercises, emptyExercise()] })} style={styles.addExerciseButton}><Text style={styles.addExerciseText}>+ Aggiungi esercizio</Text></TouchableOpacity>
                            </View>
                        ))}
                    </ScrollView>
                    <View style={styles.modalFooter}>
                        <TouchableOpacity style={styles.cancelButton} onPress={() => setEditorVisible(false)}><Text style={styles.cancelButtonText}>Annulla</Text></TouchableOpacity>
                        <TouchableOpacity style={[styles.saveButton, saveMutation.isPending && styles.disabledButton]} disabled={saveMutation.isPending} onPress={() => saveMutation.mutate()}>
                            {saveMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Salva programma</Text>}
                        </TouchableOpacity>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
            <Modal visible={!!assignmentProgram} transparent animationType="slide" onRequestClose={() => setAssignmentProgram(null)}>
                <View style={styles.assignmentOverlay}>
                    <View style={styles.assignmentModal}>
                        <Text style={styles.modalTitle}>Assegna programma</Text>
                        <Text style={styles.modalSubtitle}>{assignmentProgram?.title}</Text>
                        <Text style={styles.fieldLabel}>Atleta</Text>
                        {athletesQuery.isLoading ? (
                            <ActivityIndicator color={colors.primary} />
                        ) : athletesQuery.isError ? (
                            <View>
                                <Text style={styles.assignmentHint}>Non è stato possibile caricare gli atleti autorizzati.</Text>
                                <TouchableOpacity onPress={() => void athletesQuery.refetch()} disabled={athletesQuery.isFetching}>
                                    <Text style={styles.linkText}>{athletesQuery.isFetching ? 'Caricamento…' : 'Riprova'}</Text>
                                </TouchableOpacity>
                            </View>
                        ) : athletesQuery.data?.length ? (
                            <ScrollView style={styles.athleteList} nestedScrollEnabled>
                                {athletesQuery.data.map((athlete: any) => {
                                    const athleteId = athlete.playerId || athlete.id
                                    const selected = selectedAthleteId === athleteId
                                    return (
                                        <TouchableOpacity key={athleteId} onPress={() => setSelectedAthleteId(athleteId)} style={[styles.athleteOption, selected && styles.athleteOptionSelected]}>
                                            <Text style={styles.athleteName}>{athlete.displayName || athlete.playerName || 'Atleta'}</Text>
                                            <Text style={styles.athleteMeta}>{selected ? 'Selezionato' : 'Incarico e consenso attivi'}</Text>
                                        </TouchableOpacity>
                                    )
                                })}
                            </ScrollView>
                        ) : (
                            <Text style={styles.assignmentHint}>Non hai atleti assegnati con consenso attivo. Un semplice follow non è sufficiente per condividere programmi o dati privati.</Text>
                        )}
                        <Text style={styles.fieldLabel}>Data di inizio</Text>
                        <TouchableOpacity style={styles.dateButton} onPress={() => setShowStartDatePicker(true)}>
                            <Text style={styles.dateButtonText}>{formatDateOnly(assignmentStartDate)}</Text>
                        </TouchableOpacity>
                        {showStartDatePicker && (
                            <DateTimePicker
                                value={assignmentStartDate}
                                mode="date"
                                display="default"
                                minimumDate={new Date()}
                                onChange={(_, date) => {
                                    setShowStartDatePicker(false)
                                    if (date) {
                                        setAssignmentStartDate(date)
                                        if (assignmentEndDate && assignmentEndDate < date) setAssignmentEndDate(null)
                                    }
                                }}
                            />
                        )}
                        <Text style={styles.fieldLabel}>Scadenza (facoltativa)</Text>
                        <TouchableOpacity style={styles.dateButton} onPress={() => setShowEndDatePicker(true)}>
                            <Text style={styles.dateButtonText}>{assignmentEndDate ? formatDateOnly(assignmentEndDate) : 'Seleziona una data'}</Text>
                        </TouchableOpacity>
                        {showEndDatePicker && (
                            <DateTimePicker
                                value={assignmentEndDate || assignmentStartDate}
                                mode="date"
                                display="default"
                                minimumDate={assignmentStartDate}
                                onChange={(_, date) => {
                                    setShowEndDatePicker(false)
                                    if (date) setAssignmentEndDate(date)
                                }}
                            />
                        )}
                        <TextInput value={assignmentNotes} onChangeText={setAssignmentNotes} placeholder="Nota per l’atleta (facoltativa)" placeholderTextColor={colors.textMuted} style={[styles.input, styles.multiline]} multiline maxLength={2000} />
                        <View style={styles.modalFooter}>
                            <TouchableOpacity style={styles.cancelButton} onPress={() => setAssignmentProgram(null)}><Text style={styles.cancelButtonText}>Annulla</Text></TouchableOpacity>
                            <TouchableOpacity style={[styles.saveButton, assignMutation.isPending && styles.disabledButton]} disabled={assignMutation.isPending || !athletesQuery.data?.length || !selectedAthleteId} onPress={() => assignMutation.mutate()}>
                                {assignMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveButtonText}>Assegna</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </View>
    )
}

const styles = StyleSheet.create({
    assignmentOverview: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 14, padding: 14, marginBottom: 14 },
    overviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    overviewTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
    overviewTotal: { color: colors.textMuted, fontSize: 11, fontWeight: '700' },
    overviewGrid: { flexDirection: 'row', gap: 8 },
    overviewItem: { flex: 1, backgroundColor: colors.surface, borderRadius: 10, paddingVertical: 10, alignItems: 'center' },
    overviewValue: { color: colors.primary, fontSize: 20, fontWeight: '900' },
    overviewLabel: { color: colors.textSecondary, fontSize: 10, marginTop: 3 },
    overdueNotice: { color: colors.warning, fontSize: 11, fontWeight: '700', marginTop: 10 },
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingBottom: 36 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 22, gap: 12 },
    headerCopy: { flex: 1 },
    title: { color: colors.textPrimary, fontSize: 23, fontWeight: '800' },
    subtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 5 },
    primaryButton: { backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 },
    primaryButtonText: { color: colors.textPrimary, fontWeight: '800' },
    loader: { marginTop: 50 },
    stateCard: { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 16, padding: 20, alignItems: 'center' },
    stateTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '700', textAlign: 'center' },
    stateText: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 8 },
    linkText: { color: colors.primary, fontWeight: '700', marginTop: 14 },
    secondaryButton: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10, marginTop: 16 },
    secondaryButtonText: { color: colors.textPrimary, fontWeight: '700' },
    interestInbox: { backgroundColor: colors.surface, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 16 },
    interestRequestCard: { backgroundColor: colors.background, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 10, marginBottom: 4 },
    programCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 16, padding: 16, marginBottom: 12 },
    programTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    programCopy: { flex: 1 },
    programTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
    programMeta: { color: colors.textMuted, fontSize: 12, marginTop: 5 },
    visibility: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
    publicVisibility: { backgroundColor: colors.successBorder },
    privateVisibility: { backgroundColor: colors.cardBorder },
    visibilityText: { color: colors.textPrimary, fontSize: 9, fontWeight: '800' },
    programDescription: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 10 },
    programFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
    editButton: { borderWidth: 1, borderColor: colors.primary, borderRadius: 9, paddingHorizontal: 13, paddingVertical: 7 },
    editButtonText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
    modalRoot: { flex: 1, backgroundColor: colors.background },
    modalHeader: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
    modalTitle: { color: colors.textPrimary, fontSize: 20, fontWeight: '800' },
    modalSubtitle: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
    closeText: { color: colors.primary, fontWeight: '700', padding: 8 },
    formContent: { padding: 20, paddingBottom: 30 },
    fieldLabel: { color: colors.textPrimary, fontWeight: '700', fontSize: 13, marginTop: 14, marginBottom: 7 },
    fieldLabelSmall: { color: colors.textSecondary, fontWeight: '600', fontSize: 11, marginBottom: 5 },
    input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11, color: colors.textPrimary, fontSize: 14, marginBottom: 9 },
    multiline: { minHeight: 76, textAlignVertical: 'top' },
    choiceRow: { flexDirection: 'row', gap: 7 },
    choice: { flex: 1, paddingVertical: 10, paddingHorizontal: 5, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, alignItems: 'center' },
    choiceActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    choiceText: { color: colors.textSecondary, fontSize: 11, fontWeight: '600' },
    choiceTextActive: { color: colors.textPrimary },
    visibilityToggle: { flexDirection: 'row', alignItems: 'center', padding: 13, marginTop: 10, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
    visibilityToggleTitle: { color: colors.textPrimary, fontWeight: '700' },
    visibilityToggleText: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
    switchTrack: { width: 42, height: 24, borderRadius: 12, backgroundColor: colors.disabled, justifyContent: 'center', padding: 3 },
    switchTrackActive: { backgroundColor: colors.primary },
    switchThumb: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.textPrimary },
    switchThumbActive: { alignSelf: 'flex-end' },
    weekActions: { flexDirection: 'row', gap: 7 },
    weekTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
    weekTab: { minWidth: 34, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, alignItems: 'center' },
    weekTabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    weekTabText: { color: colors.textSecondary, fontSize: 11, fontWeight: '800' },
    weekTabTextActive: { color: colors.textPrimary },
    removeWeek: { justifyContent: 'center', paddingHorizontal: 6 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 10 },
    sectionTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
    sectionHint: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
    addSmallButton: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: colors.primary },
    addSmallText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
    dayCard: { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 13, padding: 13, marginBottom: 12 },
    dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 9 },
    dayNumber: { color: colors.primary, fontWeight: '800', fontSize: 11 },
    removeText: { color: colors.error, fontSize: 11, fontWeight: '700' },
    exerciseCard: { backgroundColor: colors.surface, borderRadius: 10, padding: 10, marginTop: 8 },
    exerciseHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
    exerciseLabel: { color: colors.textSecondary, fontWeight: '700', fontSize: 11 },
    exerciseNumbers: { flexDirection: 'row', gap: 8 },
    addExerciseButton: { alignItems: 'center', paddingVertical: 10, marginTop: 4 },
    addExerciseText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
    modalFooter: { flexDirection: 'row', gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: colors.cardBorder },
    cancelButton: { flex: 1, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingVertical: 13 },
    cancelButtonText: { color: colors.textSecondary, fontWeight: '700' },
    saveButton: { flex: 2, backgroundColor: colors.primary, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingVertical: 13 },
    saveButtonText: { color: colors.textPrimary, fontWeight: '800' },
    disabledButton: { opacity: 0.6 },
    programActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    assignButton: { backgroundColor: colors.primary, borderRadius: 9, paddingHorizontal: 13, paddingVertical: 7 },
    assignButtonText: { color: colors.textPrimary, fontWeight: '800', fontSize: 12 },
    assignmentRow: { flexDirection: 'column', paddingTop: 10, marginTop: 10, borderTopWidth: 1, borderTopColor: colors.cardBorder },
    assignmentSummary: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 },
    assignmentIdentity: { flex: 1 },
    assignmentDates: { alignItems: 'flex-end', gap: 3 },
    assignmentDate: { color: colors.textMuted, fontSize: 10 },
    assignmentDateOverdue: { color: colors.warning, fontWeight: '800' },
    assignmentName: { color: colors.textSecondary, fontSize: 12, fontWeight: '600' },
    assignmentStatus: { color: colors.textMuted, fontSize: 11 },
    assignmentOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'center', padding: 18 },
    assignmentModal: { backgroundColor: colors.card, borderRadius: 18, borderWidth: 1, borderColor: colors.cardBorder, padding: 18, maxHeight: '90%' },
    athleteList: { maxHeight: 180, marginBottom: 8 },
    athleteOption: { padding: 12, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 10, marginBottom: 7, backgroundColor: colors.surface },
    athleteOptionSelected: { borderColor: colors.primary, backgroundColor: colors.primaryPressed },
    athleteName: { color: colors.textPrimary, fontWeight: '700' },
    athleteMeta: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
    assignmentHint: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 10 },
    dateButton: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 10, padding: 12, marginBottom: 8 },
    dateButtonText: { color: colors.textPrimary, fontWeight: '600' },
})
