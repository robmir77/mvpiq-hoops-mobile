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
import { AuthContext } from '@/features/auth/context/AuthContext'
import { colors } from '@/shared/theme/colors'
import { useCustomAlert, CustomAlert } from '@/shared/components/CustomAlert'
import {
    createTrainingProgram,
    getTrainerPrograms,
    updateTrainingProgram,
    TrainingProgram,
} from '@/features/trainer/api/trainer.api'

type ExerciseDraft = { name: string; durationMinutes: string; repetitions: string; notes: string }
type DayDraft = { title: string; exercises: ExerciseDraft[] }

const emptyExercise = (): ExerciseDraft => ({ name: '', durationMinutes: '10', repetitions: '', notes: '' })
const emptyDay = (index: number): DayDraft => ({ title: `Sessione ${index + 1}`, exercises: [emptyExercise()] })
const DIFFICULTIES = [
    { value: 'BEGINNER', label: 'Principiante' },
    { value: 'INTERMEDIATE', label: 'Intermedio' },
    { value: 'ADVANCED', label: 'Avanzato' },
] as const

function readDays(program: TrainingProgram): DayDraft[] {
    const json = program.programJson as any
    const weeks = Array.isArray(json?.weeks) ? json.weeks : []
    const rawDays = Array.isArray(weeks[0]?.days) ? weeks[0].days : []
    const days = rawDays.map((day: any, index: number) => ({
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
}

export default function TrainerProgramsScreen() {
    const auth = useContext(AuthContext)
    const userId = auth?.user?.id
    const queryClient = useQueryClient()
    const { alert, showError, showSuccess } = useCustomAlert()
    const [editorVisible, setEditorVisible] = useState(false)
    const [editingProgram, setEditingProgram] = useState<TrainingProgram | null>(null)
    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [difficulty, setDifficulty] = useState<'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED'>('BEGINNER')
    const [duration, setDuration] = useState('60')
    const [tagsText, setTagsText] = useState('')
    const [isPublic, setIsPublic] = useState(false)
    const [days, setDays] = useState<DayDraft[]>([emptyDay(0)])

    const programsQuery = useQuery({
        queryKey: ['trainer-programs', userId],
        queryFn: () => getTrainerPrograms(userId!),
        enabled: !!userId && auth?.activeRole === 'TRAINER',
        staleTime: 60_000,
    })

    const saveMutation = useMutation({
        mutationFn: async () => {
            const cleanTitle = title.trim()
            if (!cleanTitle) throw new Error('Inserisci il titolo del programma.')
            const normalizedDays = days.map((day, dayIndex) => {
                const exercises = day.exercises
                    .filter(exercise => exercise.name.trim())
                    .map(exercise => ({
                        name: exercise.name.trim(),
                        durationMinutes: Math.max(1, Number(exercise.durationMinutes) || 1),
                        repetitions: exercise.repetitions.trim() ? Math.max(1, Number(exercise.repetitions) || 1) : null,
                        notes: exercise.notes.trim() || null,
                    }))
                if (!exercises.length) throw new Error(`Aggiungi almeno un esercizio alla ${day.title || `sessione ${dayIndex + 1}`}.`)
                return { day: dayIndex + 1, title: day.title.trim() || `Sessione ${dayIndex + 1}`, exercises }
            })
            const payload = {
                title: cleanTitle,
                description: description.trim(),
                programJson: { weeks: [{ week: 1, days: normalizedDays }] },
                isPublic,
                estimatedDurationMinutes: Math.min(1440, Math.max(1, Number(duration) || 60)),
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

    const openCreate = () => {
        setEditingProgram(null)
        setTitle('')
        setDescription('')
        setDifficulty('BEGINNER')
        setDuration('60')
        setTagsText('')
        setIsPublic(false)
        setDays([emptyDay(0)])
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
        setDays(readDays(program))
        setEditorVisible(true)
    }

    const updateDay = (dayIndex: number, patch: Partial<DayDraft>) => {
        setDays(current => current.map((day, index) => index === dayIndex ? { ...day, ...patch } : day))
    }

    const updateExercise = (dayIndex: number, exerciseIndex: number, patch: Partial<ExerciseDraft>) => {
        setDays(current => current.map((day, index) => index !== dayIndex ? day : ({
            ...day,
            exercises: day.exercises.map((exercise, itemIndex) => itemIndex === exerciseIndex ? { ...exercise, ...patch } : exercise),
        })))
    }

    const totalExercises = useMemo(() => days.reduce((total, day) => total + day.exercises.filter(exercise => exercise.name.trim()).length, 0), [days])

    if (!userId) return null

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={programsQuery.isFetching} onRefresh={() => void programsQuery.refetch()} tintColor={colors.primary} />}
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
                                {program.sourceType === 'MANUAL' ? (
                                    <TouchableOpacity style={styles.editButton} onPress={() => openEdit(program)}>
                                        <Text style={styles.editButtonText}>Modifica</Text>
                                    </TouchableOpacity>
                                ) : (
                                    <Text style={styles.programMeta}>Programma AI · gestione dedicata</Text>
                                )}
                            </View>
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
                                <Text style={styles.sectionTitle}>Sessioni della prima settimana</Text>
                                <Text style={styles.sectionHint}>{totalExercises} esercizi inseriti</Text>
                            </View>
                            <TouchableOpacity onPress={() => setDays(current => current.length >= 14 ? current : [...current, emptyDay(current.length)])} style={styles.addSmallButton}><Text style={styles.addSmallText}>+ Sessione</Text></TouchableOpacity>
                        </View>

                        {days.map((day, dayIndex) => (
                            <View key={dayIndex} style={styles.dayCard}>
                                <View style={styles.dayHeader}>
                                    <Text style={styles.dayNumber}>SESSIONE {dayIndex + 1}</Text>
                                    {days.length > 1 && <TouchableOpacity onPress={() => setDays(current => current.filter((_, index) => index !== dayIndex))}><Text style={styles.removeText}>Rimuovi</Text></TouchableOpacity>}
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
            <CustomAlert {...alert} />
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingBottom: 36 },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 22, gap: 12 },
    headerCopy: { flex: 1 },
    title: { color: colors.textPrimary, fontSize: 23, fontWeight: '800' },
    subtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 5 },
    primaryButton: { backgroundColor: colors.primary, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 },
    primaryButtonText: { color: '#fff', fontWeight: '800' },
    loader: { marginTop: 50 },
    stateCard: { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 16, padding: 20, alignItems: 'center' },
    stateTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '700', textAlign: 'center' },
    stateText: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 8 },
    linkText: { color: colors.primary, fontWeight: '700', marginTop: 14 },
    secondaryButton: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10, marginTop: 16 },
    secondaryButtonText: { color: '#fff', fontWeight: '700' },
    programCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 16, padding: 16, marginBottom: 12 },
    programTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    programCopy: { flex: 1 },
    programTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '700' },
    programMeta: { color: colors.textMuted, fontSize: 12, marginTop: 5 },
    visibility: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
    publicVisibility: { backgroundColor: '#064e3b' },
    privateVisibility: { backgroundColor: '#334155' },
    visibilityText: { color: '#fff', fontSize: 9, fontWeight: '800' },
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
    choiceTextActive: { color: '#fff' },
    visibilityToggle: { flexDirection: 'row', alignItems: 'center', padding: 13, marginTop: 10, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder },
    visibilityToggleTitle: { color: colors.textPrimary, fontWeight: '700' },
    visibilityToggleText: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
    switchTrack: { width: 42, height: 24, borderRadius: 12, backgroundColor: '#475569', justifyContent: 'center', padding: 3 },
    switchTrackActive: { backgroundColor: colors.primary },
    switchThumb: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' },
    switchThumbActive: { alignSelf: 'flex-end' },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 10 },
    sectionTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
    sectionHint: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
    addSmallButton: { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: colors.primary },
    addSmallText: { color: colors.primary, fontSize: 12, fontWeight: '700' },
    dayCard: { backgroundColor: colors.card, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 13, padding: 13, marginBottom: 12 },
    dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 9 },
    dayNumber: { color: colors.primary, fontWeight: '800', fontSize: 11 },
    removeText: { color: '#f87171', fontSize: 11, fontWeight: '700' },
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
    saveButtonText: { color: '#fff', fontWeight: '800' },
    disabledButton: { opacity: 0.6 },
})
