// src/features/ai-training/screens/AiTrainingProgramScreen.tsx

import React from 'react'
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    RefreshControl,
} from 'react-native'

import { useNavigation, useRoute } from '@react-navigation/native'
import { useTrainingProgram, useRegenerateTrainingProgram } from '../hooks/useAiTraining'
import { TrainingWeek, TrainingDay, TrainingExercise, GenerationStatus } from '../types/ai-training.types'
import { useCustomAlert, CustomAlert } from '@/shared/components/CustomAlert'

const TRAINING_DAY_LABELS: Record<number, string> = {
    1: 'Lun',
    2: 'Mar',
    3: 'Mer',
    4: 'Gio',
    5: 'Ven',
    6: 'Sab',
    7: 'Dom',
}

export default function AiTrainingProgramScreen() {
    const navigation = useNavigation<any>()
    const route = useRoute<any>()
    const { alert, showError, showSuccess } = useCustomAlert()

    const { programId } = route.params || {}
    const { data: program, isLoading, refetch } = useTrainingProgram(programId)
    const regenerateMutation = useRegenerateTrainingProgram()

    const handleRegenerate = () => {
        if (!programId || !program) return
        regenerateMutation.mutate(programId, {
            onSuccess: (data) => {
                if (data.program?.id) {
                    showSuccess('Programma rigenerato', 'È stata creata una nuova versione del tuo programma.', () => navigation.replace('AiTrainingProgram', { programId: data.program!.id }))
                } else {
                    showError('Rigenerazione non completata', 'Non è stato restituito un nuovo programma.')
                }
            },
            onError: (error: any) => showError('Errore di rigenerazione', error?.message || 'Non è stato possibile rigenerare il programma.')
        })
    }

    const renderExercise = (exercise: TrainingExercise) => (
        <View key={exercise.id} style={styles.exercise}>
            <View style={styles.exerciseHeader}>
                <Text style={styles.exerciseName}>{exercise.name || `Esercizio ${exercise.orderNumber}`}</Text>
                <Text style={styles.exerciseDuration}>{exercise.durationMinutes} min</Text>
            </View>
            {(exercise.sets || exercise.repetitions) && (
                <Text style={styles.exerciseReps}>
                    {exercise.sets ? `${exercise.sets} serie` : ''}
                    {exercise.sets && exercise.repetitions ? ' × ' : ''}
                    {exercise.repetitions ? `${exercise.repetitions} ripetizioni` : ''}
                </Text>
            )}
            {exercise.notes && (
                <Text style={styles.exerciseNotes}>{exercise.notes}</Text>
            )}
        </View>
    )

    const renderDay = (day: TrainingDay) => (
        <View key={day.id} style={styles.day}>
            <Text style={styles.dayTitle}>Giorno {day.dayNumber}: {day.title}</Text>
            <View style={styles.exercisesContainer}>
                {day.exercises.map(renderExercise)}
            </View>
        </View>
    )

    const renderWeek = (week: TrainingWeek) => (
        <View key={week.id} style={styles.week}>
            <Text style={styles.weekTitle}>Settimana {week.weekNumber}</Text>
            {week.progressionNote && (
                <Text style={styles.progressionNote}>{week.progressionNote}</Text>
            )}
            <View style={styles.daysContainer}>
                {week.days.map(renderDay)}
            </View>
        </View>
    )

    if (isLoading) {
        return (
            <View style={styles.loadingContainer}>
                <Text style={styles.loadingText}>Caricamento programma...</Text>
            </View>
        )
    }

    if (!program) {
        return (
            <View style={styles.errorContainer}>
                <Text style={styles.errorText}>Programma non trovato</Text>
            </View>
        )
    }

    const scheduleParameters = program.aiGenerationParameters
    const scheduledDays = (scheduleParameters?.trainingDaysOfWeek ?? [])
        .map(day => TRAINING_DAY_LABELS[day])
        .filter(Boolean)
        .join(', ')

    return (
        <View style={styles.container}>
            <ScrollView 
                contentContainerStyle={{ padding: 20 }}
                refreshControl={
                    <RefreshControl refreshing={isLoading} onRefresh={refetch} />
                }
            >
                <View style={styles.header}>
                    <Text style={styles.title}>{program.title}</Text>
                    <Text style={styles.goal}>Obiettivo: {program.goal}</Text>
                    
                    <View style={styles.metaInfo}>
                        <Text style={styles.metaText}>📅 {program.weeks.length} settimane</Text>
                        <Text style={styles.metaText}>⏱️ {program.sessionDurationMinutes} min/sessione</Text>
                        <Text style={styles.metaText}>🔄 {program.sessionsPerWeek} sessioni/sett</Text>
                    </View>

                    {scheduledDays && scheduleParameters?.preferredTrainingTime && (
                        <View style={styles.scheduleInfo}>
                            <Text style={styles.scheduleTitle}>Promemoria programmati</Text>
                            <Text style={styles.scheduleText}>
                                {scheduledDays} alle {scheduleParameters.preferredTrainingTime}
                            </Text>
                            <Text style={styles.scheduleTimeZone}>{scheduleParameters.timeZoneId}</Text>
                        </View>
                    )}

                    <TouchableOpacity
                        style={styles.calendarButton}
                        onPress={() => navigation.navigate('AiTrainingCalendar')}
                    >
                        <Text style={styles.calendarButtonText}>📅 Apri il mio calendario allenamenti</Text>
                    </TouchableOpacity>

                    {program.generatedByAi && (
                        <View style={styles.aiBadge}>
                            <Text style={styles.aiBadgeText}>🤖 Generato da AI</Text>
                        </View>
                    )}

                    {program.generationStatus === GenerationStatus.FAILED && <Text style={styles.generationErrorText}>La generazione non è riuscita. Puoi provare a rigenerare il programma.</Text>}
                    <TouchableOpacity
                        style={[styles.regenerateButton, regenerateMutation.isPending && styles.disabledButton]}
                        onPress={handleRegenerate}
                        disabled={regenerateMutation.isPending}
                    >
                        <Text style={styles.regenerateButtonText}>
                            {regenerateMutation.isPending ? 'Rigenerazione...' : '🔄 Rigenera Programma'}
                        </Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.programContent}>
                    {(program.weeks || []).map(renderWeek)}
                </View>
            </ScrollView>
            <CustomAlert {...alert} />
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#1a1a1a',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#1a1a1a',
    },
    loadingText: {
        color: '#fff',
        fontSize: 18,
    },
    errorContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#1a1a1a',
    },
    errorText: {
        color: '#ff6b6b',
        fontSize: 18,
        textAlign: 'center',
    },
    header: {
        marginBottom: 30,
        gap: 15,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: '#fff',
        marginBottom: 5,
    },
    goal: {
        fontSize: 16,
        color: '#ff8c00',
        fontWeight: '600',
    },
    metaInfo: {
        flexDirection: 'row',
        gap: 15,
        marginTop: 10,
    },
    metaText: {
        fontSize: 14,
        color: '#ccc',
    },
    scheduleInfo: {
        backgroundColor: '#2a2a2a',
        borderRadius: 9,
        padding: 12,
        gap: 4,
        borderLeftWidth: 3,
        borderLeftColor: '#ff8c00',
    },
    scheduleTitle: {
        color: '#fff',
        fontSize: 13,
        fontWeight: '700',
    },
    scheduleText: {
        color: '#ffb347',
        fontSize: 15,
        fontWeight: '600',
    },
    scheduleTimeZone: {
        color: '#999',
        fontSize: 11,
    },
    calendarButton: { backgroundColor: '#26384a', borderWidth: 1, borderColor: '#3e5b75', padding: 13, borderRadius: 9, alignItems: 'center', marginTop: 8 },
    calendarButtonText: { color: '#dcecff', fontSize: 13, fontWeight: '700' },
    aiBadge: {
        backgroundColor: '#ff8c00',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
        alignSelf: 'flex-start',
        marginTop: 10,
    },
    aiBadgeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '600',
    },
    regenerateButton: {
        backgroundColor: '#ff8c00',
        padding: 12,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 15,
    },
    disabledButton: {
        backgroundColor: '#666',
        opacity: 0.6,
    },
    regenerateButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    generationErrorText: { color: '#ff8b8b', fontSize: 13, fontWeight: '600' },
    programContent: {
        gap: 25,
    },
    week: {
        backgroundColor: '#2a2a2a',
        borderRadius: 12,
        padding: 20,
        marginBottom: 20,
    },
    weekTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#ff8c00',
        marginBottom: 15,
    },
    daysContainer: {
        gap: 15,
    },
    progressionNote: {
        color: '#d8d8d8',
        fontSize: 13,
        lineHeight: 19,
        marginBottom: 14,
        fontStyle: 'italic',
    },
    day: {
        backgroundColor: '#333',
        borderRadius: 8,
        padding: 15,
    },
    dayTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#fff',
        marginBottom: 10,
    },
    exercisesContainer: {
        gap: 10,
    },
    exercise: {
        backgroundColor: '#1a1a1a',
        borderRadius: 6,
        padding: 12,
        borderLeftWidth: 3,
        borderLeftColor: '#ff8c00',
    },
    exerciseHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    exerciseName: {
        color: '#fff',
        fontWeight: '600',
        fontSize: 14,
        flex: 1,
    },
    exerciseDuration: {
        color: '#ff8c00',
        fontSize: 12,
        fontWeight: '600',
    },
    exerciseReps: {
        color: '#ccc',
        fontSize: 12,
        marginTop: 5,
    },
    exerciseNotes: {
        color: '#aaa',
        fontSize: 12,
        marginTop: 5,
        fontStyle: 'italic',
    },
})
