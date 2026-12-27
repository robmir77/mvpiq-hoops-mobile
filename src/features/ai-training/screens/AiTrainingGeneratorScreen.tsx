// src/features/ai-training/screens/AiTrainingGeneratorScreen.tsx

import React, { useContext, useState, useEffect } from 'react'
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    TextInput,
} from 'react-native'
import { Picker } from '@react-native-picker/picker'

import { useNavigation } from '@react-navigation/native'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { UserRole } from '@/features/auth/types/auth.types'
import { useAthleteTrainingPrograms, useGenerateTrainingProgram } from '../hooks/useAiTraining'
import { 
    TrainingGenerationRequest, 
    SkillLevel,
    SkillFocus
} from '../types/ai-training.types'
import { PositionCard } from '@/shared/components/PositionCard'
import { getAllPositions } from '@/features/positions/api/positions.api'
import { PositionMetadata } from '@/features/positions/types/positions.types'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { colors } from '@/shared/theme/colors'
import { getPublicExercises } from '@/features/exercises/api/exercises.api'
import { getAvailableSkillFocuses, SKILL_FOCUS_OPTIONS } from '../utils/skillFocusCatalog'

const TRAINING_DAYS = [
    { value: 1, label: 'Lun' },
    { value: 2, label: 'Mar' },
    { value: 3, label: 'Mer' },
    { value: 4, label: 'Gio' },
    { value: 5, label: 'Ven' },
    { value: 6, label: 'Sab' },
    { value: 7, label: 'Dom' },
]

export default function AiTrainingGeneratorScreen() {
    const navigation = useNavigation<any>()
    const auth = useContext(AuthContext)
    
    const user = auth?.user
    const isPlayerRole = auth?.activeRole === UserRole.PLAYER
    const generateMutation = useGenerateTrainingProgram()
    const { data: myPrograms = [], isLoading: loadingPrograms, isError: programsError, refetch: refetchPrograms } = useAthleteTrainingPrograms(isPlayerRole ? user?.id : undefined)
    const { showError, showSuccess } = useGlobalAlert()

    const [goal, setGoal] = useState('')
    const [skillFocus, setSkillFocus] = useState<SkillFocus>(SkillFocus.DRIBBLING)
    const [availableSkillFocuses, setAvailableSkillFocuses] = useState<SkillFocus[]>([])
    const [loadingSkillFocuses, setLoadingSkillFocuses] = useState(true)
    const [skillLevel, setSkillLevel] = useState<SkillLevel>(SkillLevel.INTERMEDIATE)
    const [positionId, setPositionId] = useState<string | undefined>(undefined)
    const [selectedTrainingDays, setSelectedTrainingDays] = useState<number[]>([1, 3, 5])
    const sessionsPerWeek = selectedTrainingDays.length
    const [trainingHour, setTrainingHour] = useState('18')
    const [trainingMinute, setTrainingMinute] = useState('00')
    const [sessionDurationMinutes, setSessionDurationMinutes] = useState(60)
    const [weeks, setWeeks] = useState(4)
    const [additionalNotes, setAdditionalNotes] = useState('')

    const [positions, setPositions] = useState<PositionMetadata[]>([])
    const [loadingPositions, setLoadingPositions] = useState(true)

    useEffect(() => {
        const loadPositions = async () => {
            try {
                const data = await getAllPositions()
                setPositions(data)
                const preferred = data.find(position => position.code?.toLowerCase() === user?.mainPosition?.toLowerCase() || position.name?.toLowerCase() === user?.mainPosition?.toLowerCase())
                if (preferred) setPositionId(preferred.id)
            } catch {
                showError('Errore', 'Impossibile caricare posizioni')
            } finally {
                setLoadingPositions(false)
            }
        }

        loadPositions()
    }, [user?.mainPosition])

    useEffect(() => {
        let active = true
        const loadSupportedSkills = async () => {
            try {
                const exercises = await getPublicExercises()
                const supported = getAvailableSkillFocuses(exercises)
                if (!active) return
                setAvailableSkillFocuses(supported)
                setSkillFocus(current => supported.includes(current) ? current : (supported[0] ?? SkillFocus.DRIBBLING))
            } catch {
                if (active) showError('Catalogo non disponibile', 'Non è stato possibile verificare gli esercizi pubblici disponibili.')
            } finally {
                if (active) setLoadingSkillFocuses(false)
            }
        }
        void loadSupportedSkills()
        return () => { active = false }
    }, [])

    const toggleTrainingDay = (day: number) => {
        setSelectedTrainingDays(current => current.includes(day)
            ? current.filter(selected => selected !== day)
            : [...current, day].sort((a, b) => a - b))
    }

    const handleGenerate = () => {
        if (!isPlayerRole || !user?.id) {
            showError('Sessione non disponibile', 'Accedi come Player per generare il tuo programma.')
            return
        }
        if (!goal.trim()) {
            showError('Errore', 'Inserisci un obiettivo valido')
            return
        }
        if (!availableSkillFocuses.includes(skillFocus)) {
            showError('Abilità non disponibile', 'Al momento il catalogo non contiene esercizi pubblici sufficienti per questa abilità.')
            return
        }

        if (sessionsPerWeek < 1 || sessionsPerWeek > 7) {
            showError('Valore non valido', 'Scegli da 1 a 7 sessioni alla settimana.')
            return
        }
        if (sessionDurationMinutes < 20 || sessionDurationMinutes > 180) {
            showError('Durata non valida', 'La durata deve essere compresa tra 20 e 180 minuti.')
            return
        }
        if (weeks < 1 || weeks > 12) {
            showError('Durata programma non valida', 'Scegli da 1 a 12 settimane.')
            return
        }

        // Trova il codice della posizione selezionata
        const selectedPosition = positions.find(p => p.id === positionId)
        const positionCode = selectedPosition?.code

        const request: TrainingGenerationRequest = {
            goal: goal.trim(),
            skillFocus,
            skillLevel,
            position: positionCode || undefined,
            sessionsPerWeek,
            trainingDaysOfWeek: selectedTrainingDays,
            preferredTrainingTime: `${trainingHour}:${trainingMinute}`,
            timeZoneId: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
            sessionDurationMinutes,
            weeks,
            additionalNotes: additionalNotes.trim() || undefined
        }

        generateMutation.mutate(request, {
            onSuccess: (data) => {
                const generatedProgramId = data.program?.id
                if (generatedProgramId) {
                    showSuccess(
                        'Successo',
                        'Programma di allenamento generato con successo!',
                        () => navigation.navigate('AiTrainingProgram', { programId: generatedProgramId })
                    )
                } else {
                    showError('Generazione non completata', 'Il servizio non ha restituito un programma. Riprova tra poco.')
                }
            },
            onError: (error: any) => showError('Errore di generazione', error?.message || 'Non è stato possibile generare il programma.')
        })
    }

    const isGenerating = generateMutation.isPending
    const selfGeneratedPrograms = myPrograms.filter(program => program.generatedByAi)

    if (!auth) return null
    if (!isPlayerRole) {
        return (
            <View style={styles.container}>
                <View style={styles.roleNotice}>
                    <Text style={styles.sectionTitle}>Generazione personale per Player</Text>
                    <Text style={styles.helperText}>Questo strumento crea programmi per l'atleta autenticato. Per la programmazione AI degli atleti da parte del Trainer è previsto un flusso separato.</Text>
                </View>
            </View>
        )
    }

    return (
        <View style={styles.container}>
            <ScrollView contentContainerStyle={{ padding: 20 }}>
                <Text style={styles.title}>Genera Programma con AI</Text>
                <TouchableOpacity style={styles.assignedProgramsButton} onPress={() => navigation.navigate('AssignedTrainingPrograms')}>
                    <Text style={styles.assignedProgramsButtonText}>I miei programmi assegnati →</Text>
                </TouchableOpacity>
                
                <View style={styles.form}>
                    <View style={styles.field}>
                        <Text style={styles.label}>Cosa vuoi migliorare?</Text>
                        {loadingSkillFocuses ? (
                            <Text style={styles.helperText}>Verifica delle abilità disponibili...</Text>
                        ) : availableSkillFocuses.length === 0 ? (
                            <Text style={styles.errorText}>Non ci sono ancora esercizi pubblici disponibili per generare un programma mirato.</Text>
                        ) : (
                        <View style={styles.skillFocusGrid}>
                            {SKILL_FOCUS_OPTIONS.filter(option => availableSkillFocuses.includes(option.value)).map(option => {
                                const selected = skillFocus === option.value
                                return (
                                    <TouchableOpacity
                                        key={option.value}
                                        style={[styles.skillFocusButton, selected && styles.activeSkillFocusButton]}
                                        onPress={() => setSkillFocus(option.value)}
                                        disabled={isGenerating}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected }}
                                    >
                                        <Text style={[styles.skillFocusText, selected && styles.activeSkillFocusText]}>{option.label}</Text>
                                    </TouchableOpacity>
                                )
                            })}
                        </View>
                        )}
                        <Text style={styles.helperText}>Sono mostrate solo le abilità coperte dagli esercizi pubblici del catalogo.</Text>
                    </View>
                    <View style={styles.field}>
                        <Text style={styles.label}>Obiettivo specifico o misurabile *</Text>
                        <TextInput
                            style={styles.input}
                            value={goal}
                            onChangeText={setGoal}
                            placeholder="es. Portare i tiri liberi dal 60% al 70% in 4 settimane"
                            multiline
                            numberOfLines={3}
                            maxLength={160}
                            editable={!isGenerating}
                        />
                        <Text style={styles.helperText}>Descrivi un risultato osservabile. Se non conosci il valore iniziale, non inventarlo: indica cosa vuoi migliorare.</Text>
                    </View>

                    <View style={styles.field}>
                        <Text style={styles.label}>Livello Tecnico</Text>
                        <View style={styles.switchRow}>
                            {Object.values(SkillLevel).map((level) => (
                                <TouchableOpacity
                                    key={level}
                                    style={[
                                        styles.switchButton,
                                        skillLevel === level && styles.activeSwitch
                                    ]}
                                    onPress={() => setSkillLevel(level)}
                                    disabled={isGenerating}
                                >
                                    <Text style={styles.switchText}>
                                        {level === SkillLevel.BEGINNER && 'Principiante'}
                                        {level === SkillLevel.INTERMEDIATE && 'Intermedio'}
                                        {level === SkillLevel.ADVANCED && 'Avanzato'}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    <View style={styles.field}>
                        <Text style={styles.label}>Posizione</Text>
                        {loadingPositions ? (
                            <Text style={{ color: '#aaa', marginTop: 10 }}>
                                Caricamento posizioni...
                            </Text>
                        ) : (
                            <View style={styles.positionsGrid}>
                                {positions.map(pos => {
                                    const isSelected = positionId === pos.id

                                    return (
                                        <PositionCard
                                            key={pos.id}
                                            label={`${pos.code} - ${pos.name}`}
                                            selected={isSelected}
                                            disabled={isGenerating}
                                            onPress={() => {
                                                setPositionId(pos.id)
                                            }}
                                        />
                                    )
                                })}
                            </View>
                        )}
                    </View>

                    <View style={styles.field}>
                        <Text style={styles.label}>Giorni di allenamento</Text>
                        <View style={styles.daySelector}>
                            {TRAINING_DAYS.map(day => {
                                const selected = selectedTrainingDays.includes(day.value)
                                return (
                                    <TouchableOpacity
                                        key={day.value}
                                        style={[styles.dayButton, selected && styles.activeDayButton]}
                                        onPress={() => toggleTrainingDay(day.value)}
                                        disabled={isGenerating}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected }}
                                    >
                                        <Text style={[styles.dayButtonText, selected && styles.activeDayButtonText]}>{day.label}</Text>
                                    </TouchableOpacity>
                                )
                            })}
                        </View>
                        <Text style={styles.helperText}>Seleziona un giorno per ogni sessione settimanale. Giorni selezionati: {sessionsPerWeek}.</Text>
                    </View>

                    <View style={styles.row}>
                        <View style={[styles.field, styles.halfField]}>
                            <Text style={styles.label}>Ora</Text>
                            <View style={styles.pickerContainer}>
                                <Picker
                                    selectedValue={trainingHour}
                                    onValueChange={value => setTrainingHour(String(value))}
                                    enabled={!isGenerating}
                                    style={styles.picker}
                                    dropdownIconColor="#fff"
                                >
                                    {Array.from({ length: 24 }, (_, hour) => {
                                        const value = String(hour).padStart(2, '0')
                                        return <Picker.Item key={value} label={value} value={value} />
                                    })}
                                </Picker>
                            </View>
                        </View>
                        <View style={[styles.field, styles.halfField]}>
                            <Text style={styles.label}>Minuti</Text>
                            <View style={styles.pickerContainer}>
                                <Picker
                                    selectedValue={trainingMinute}
                                    onValueChange={value => setTrainingMinute(String(value))}
                                    enabled={!isGenerating}
                                    style={styles.picker}
                                    dropdownIconColor="#fff"
                                >
                                    {Array.from({ length: 60 }, (_, minute) => {
                                        const value = String(minute).padStart(2, '0')
                                        return <Picker.Item key={value} label={value} value={value} />
                                    })}
                                </Picker>
                            </View>
                        </View>
                    </View>

                    <View style={styles.row}>
                        <View style={[styles.field, styles.halfField]}>
                            <Text style={styles.label}>Sessioni/Settimana</Text>
                            <Text style={styles.readOnlyValue}>{sessionsPerWeek}</Text>
                        </View>

                        <View style={[styles.field, styles.halfField]}>
                            <Text style={styles.label}>Durata Sessione (min)</Text>
                            <TextInput
                                style={[styles.input, styles.numberInput]}
                                value={sessionDurationMinutes.toString()}
                                onChangeText={(text) => setSessionDurationMinutes(parseInt(text) || 30)}
                                keyboardType="numeric"
                                editable={!isGenerating}
                            />
                        </View>
                    </View>

                    <View style={styles.field}>
                        <Text style={styles.label}>Numero Settimane</Text>
                        <TextInput
                            style={[styles.input, styles.numberInput]}
                            value={weeks.toString()}
                            onChangeText={(text) => setWeeks(parseInt(text) || 1)}
                            keyboardType="numeric"
                            editable={!isGenerating}
                        />
                    </View>

                    <View style={styles.field}>
                        <Text style={styles.label}>Attrezzatura, vincoli e preferenze (facoltativi)</Text>
                        <TextInput
                            style={[styles.input, styles.notesInput]}
                            value={additionalNotes}
                            onChangeText={setAdditionalNotes}
                            placeholder="Es. Ho un pallone e un canestro, non ho pesi e mi alleno in uno spazio ridotto."
                            placeholderTextColor="#888"
                            multiline
                            maxLength={500}
                            editable={!isGenerating}
                        />
                        <Text style={styles.helperText}>{additionalNotes.length}/500 caratteri · Indica attrezzatura disponibile e vincoli pratici.</Text>
                    </View>

                    <TouchableOpacity
                        style={[styles.generateButton, isGenerating && styles.disabledButton]}
                        onPress={handleGenerate}
                        disabled={isGenerating || !goal.trim() || loadingSkillFocuses || !availableSkillFocuses.includes(skillFocus)}
                    >
                        <Text style={styles.generateButtonText}>
                            {isGenerating ? 'Generazione in corso...' : 'Genera Programma'}
                        </Text>
                    </TouchableOpacity>
                </View>

                <View style={styles.myProgramsSection}>
                    <View style={styles.myProgramsHeader}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.sectionTitle}>I miei programmi creati con IA</Text>
                            <Text style={styles.helperText}>Programmi personali generati per il tuo percorso.</Text>
                        </View>
                        <TouchableOpacity onPress={() => void refetchPrograms()} disabled={loadingPrograms} accessibilityRole="button">
                            <Text style={styles.refreshText}>Aggiorna</Text>
                        </TouchableOpacity>
                    </View>
                    {loadingPrograms ? (
                        <Text style={styles.helperText}>Caricamento dei tuoi programmi...</Text>
                    ) : programsError ? (
                        <TouchableOpacity onPress={() => void refetchPrograms()} accessibilityRole="button">
                            <Text style={styles.errorText}>Impossibile caricare i programmi. Tocca per riprovare.</Text>
                        </TouchableOpacity>
                    ) : selfGeneratedPrograms.length ? (
                        selfGeneratedPrograms.map(program => (
                            <TouchableOpacity
                                key={program.id}
                                style={styles.programCard}
                                onPress={() => navigation.navigate('AiTrainingProgram', { programId: program.id })}
                                accessibilityRole="button"
                                accessibilityLabel={`Apri il programma ${program.title}`}
                            >
                                <Text style={styles.programTitle}>{program.title}</Text>
                                <Text style={styles.programMeta}>{program.goal || 'Obiettivo non specificato'} · {program.weeks.length} settimane · {program.sessionsPerWeek} sessioni/sett.</Text>
                                <Text style={styles.openProgram}>Apri programma →</Text>
                            </TouchableOpacity>
                        ))
                    ) : (
                        <Text style={styles.helperText}>Non hai ancora generato programmi. Il primo apparirà qui.</Text>
                    )}
                </View>

                {isGenerating && (
                    <View style={styles.loadingOverlay}>
                        <Text style={styles.loadingText}>Sto generando il tuo programma personalizzato...</Text>
                        <Text style={styles.loadingSubtext}>Questo potrebbe richiedere alcuni secondi</Text>
                    </View>
                )}
            </ScrollView>
        </View>
    )
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    assignedProgramsButton: {
        alignSelf: 'stretch',
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.primary,
        borderRadius: 10,
        padding: 12,
        alignItems: 'center',
        marginBottom: 18,
    },
    assignedProgramsButtonText: {
        color: colors.primary,
        fontSize: 13,
        fontWeight: '700',
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: 30,
        textAlign: 'center',
    },
    form: {
        gap: 20,
    },
    field: {
        gap: 8,
    },
    row: {
        flexDirection: 'row',
        gap: 15,
    },
    halfField: {
        flex: 1,
    },
    label: {
        fontSize: 16,
        fontWeight: '600',
        color: colors.textPrimary,
        marginBottom: 8,
    },
    input: {
        backgroundColor: colors.surface,
        color: colors.textPrimary,
        borderRadius: 12,
        padding: 15,
        fontSize: 16,
        borderWidth: 1,
        borderColor: colors.cardElevated,
    },
    numberInput: {
        textAlign: 'center',
    },
    switchRow: {
        flexDirection: 'row',
        gap: 10,
    },
    daySelector: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    dayButton: {
        minWidth: 42,
        paddingVertical: 11,
        paddingHorizontal: 10,
        borderRadius: 9,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        alignItems: 'center',
    },
    activeDayButton: {
        backgroundColor: colors.primaryPressed,
        borderColor: colors.primary,
    },
    dayButtonText: {
        color: colors.textPrimary,
        fontSize: 13,
        fontWeight: '600',
    },
    activeDayButtonText: {
        color: colors.warning,
    },
    pickerContainer: {
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        borderRadius: 9,
        overflow: 'hidden',
    },
    picker: {
        color: colors.textPrimary,
        height: 48,
    },
    readOnlyValue: {
        color: colors.textPrimary,
        backgroundColor: colors.surface,
        borderRadius: 9,
        padding: 13,
        fontSize: 15,
    },
    skillFocusGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    skillFocusButton: {
        width: '48%',
        padding: 12,
        borderRadius: 9,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        alignItems: 'center',
    },
    activeSkillFocusButton: {
        backgroundColor: colors.primaryPressed,
        borderColor: colors.primary,
    },
    skillFocusText: {
        color: colors.textPrimary,
        fontSize: 13,
        fontWeight: '600',
    },
    activeSkillFocusText: {
        color: colors.warning,
    },
    switchButton: {
        flex: 1,
        padding: 12,
        borderRadius: 8,
        backgroundColor: colors.surface,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.cardElevated,
    },
    activeSwitch: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    switchText: {
        color: colors.textPrimary,
        fontWeight: '600',
        fontSize: 14,
    },
    generateButton: {
        backgroundColor: colors.primary,
        padding: 18,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 20,
    },
    disabledButton: {
        backgroundColor: colors.disabled,
        opacity: 0.6,
    },
    generateButtonText: {
        color: colors.textPrimary,
        fontSize: 18,
        fontWeight: '700',
    },
    loadingOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0,0,0,0.8)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
    },
    loadingText: {
        color: colors.textPrimary,
        fontSize: 18,
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: 10,
    },
    loadingSubtext: {
        color: colors.textSecondary,
        fontSize: 14,
        textAlign: 'center',
    },
    roleNotice: { margin: 20, padding: 18, borderRadius: 12, backgroundColor: colors.surface, gap: 10 },
    notesInput: { minHeight: 92, textAlignVertical: 'top' },
    helperText: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
    errorText: { color: colors.error, fontSize: 13 },
    myProgramsSection: { marginTop: 28, gap: 12 },
    myProgramsHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    sectionTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '700' },
    refreshText: { color: colors.primary, fontWeight: '700' },
    programCard: { backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.cardBorder, padding: 14, gap: 6 },
    programTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
    programMeta: { color: colors.textSecondary, fontSize: 12 },
    openProgram: { color: colors.primary, fontSize: 12, fontWeight: '700', marginTop: 4 },
    positionsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginTop: 10,
    },
})
