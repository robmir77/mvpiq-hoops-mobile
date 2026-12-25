import React, { useContext, useEffect, useState } from 'react'
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { colors } from '@/shared/theme/colors'
import { AuthContext } from '@/features/auth/context/AuthContext'
import TrainingAssignmentSessionsPanel from '@/features/training/components/TrainingAssignmentSessionsPanel'
import TrainingSessionsCalendar from '@/features/training/components/TrainingSessionsCalendar'
import { useCustomAlert, CustomAlert } from '@/shared/components/CustomAlert'
import {
    getMyTrainingProgramAssignments,
    updateTrainingProgramAssignmentStatus,
    TrainingProgramAssignment,
    TrainingProgramAssignmentStatus,
    getMyTrainingProgramInterestRequests,
    withdrawTrainingProgramInterestRequest,
    getTrainerDataAccessConsent,
    recordTrainerDataAccessConsent,
    TrainerDataAccessConsent,
} from '@/features/trainer/api/trainer.api'

const STATUS_LABELS: Record<TrainingProgramAssignmentStatus, string> = {
    ASSIGNED: 'Assegnato',
    IN_PROGRESS: 'In corso',
    COMPLETED: 'Completato',
    CANCELLED: 'Annullato',
}

function getProgramDays(assignment: TrainingProgramAssignment): any[] {
    const json = assignment.program?.programJson as any
    const weeks = Array.isArray(json?.weeks) ? json.weeks : []
    return weeks.flatMap((week: any, weekIndex: number) =>
        (Array.isArray(week?.days) ? week.days : []).map((day: any, dayIndex: number) => ({
            ...day,
            weekNumber: Number(week?.week) || weekIndex + 1,
            sessionNumber: Number(day?.day) || dayIndex + 1,
        }))
    )
}

export default function AssignedTrainingProgramsScreen() {
    const queryClient = useQueryClient()
    const { alert, showError, showSuccess } = useCustomAlert()
    const auth = useContext(AuthContext)
    const [consentByTrainer, setConsentByTrainer] = useState<Record<string, TrainerDataAccessConsent | null | undefined>>({})
    const [consentLoadingByTrainer, setConsentLoadingByTrainer] = useState<Record<string, boolean>>({})
    const assignmentsQuery = useQuery({
        queryKey: ['my-training-program-assignments'],
        queryFn: getMyTrainingProgramAssignments,
        staleTime: 30_000,
    })

    const interestRequestsQuery = useQuery({
        queryKey: ['my-training-program-interest-requests'],
        queryFn: getMyTrainingProgramInterestRequests,
        staleTime: 30_000,
    })

    useEffect(() => {
        const athleteId = auth?.user?.id
        const acceptedTrainerIds = [...new Set(
            (interestRequestsQuery.data || [])
                .filter(request => request.status === 'ACCEPTED')
                .map(request => request.trainerId)
                .filter(Boolean)
        )]
        if (!athleteId || acceptedTrainerIds.length === 0) {
            setConsentByTrainer({})
            return
        }

        let active = true
        setConsentLoadingByTrainer(current => ({
            ...current,
            ...Object.fromEntries(acceptedTrainerIds.map(id => [id, true])),
        }))
        void Promise.all(acceptedTrainerIds.map(async trainerId => {
            try {
                const consent = await getTrainerDataAccessConsent(athleteId, trainerId)
                return [trainerId, consent] as const
            } catch {
                return [trainerId, undefined] as const
            }
        })).then(results => {
            if (!active) return
            setConsentByTrainer(current => ({
                ...current,
                ...Object.fromEntries(results),
            }))
            setConsentLoadingByTrainer(current => ({
                ...current,
                ...Object.fromEntries(acceptedTrainerIds.map(id => [id, false])),
            }))
        })

        return () => { active = false }
    }, [auth?.user?.id, interestRequestsQuery.data])

    const consentMutation = useMutation({
        mutationFn: (input: { trainerId: string; requestId: string; status: 'GRANTED' | 'REVOKED' }) => {
            if (!auth?.user?.id) throw new Error('Sessione atleta non disponibile')
            return recordTrainerDataAccessConsent(
                auth.user.id,
                input.trainerId,
                input.status,
                `training-program-interest:${input.requestId}`
            )
        },
        onSuccess: (consent, variables) => {
            setConsentByTrainer(current => ({ ...current, [variables.trainerId]: consent }))
            showSuccess(
                variables.status === 'GRANTED' ? 'Consenso registrato' : 'Consenso revocato',
                variables.status === 'GRANTED'
                    ? 'Hai autorizzato soltanto questo Trainer. È stato attivato l’incarico Trainer-atleta; il Trainer dovrà comunque assegnarti il programma separatamente.'
                    : 'Il consenso è revocato e l’incarico Trainer-atleta è terminato. Il Trainer non potrà più accedere ai dati privati coperti dal consenso.'
            )
        },
        onError: (error: any) => showError('Consenso non aggiornato', error?.message || 'Non è stato possibile registrare la scelta.'),
    })

    const confirmTrainerConsent = (requestId: string, trainerId: string, status: 'GRANTED' | 'REVOKED') => {
        const granting = status === 'GRANTED'
        Alert.alert(
            granting ? 'Autorizzare questo Trainer?' : 'Revocare il consenso?',
            granting
                ? 'Autorizzi esclusivamente questo Trainer ad accedere ai dati privati previsti dal consenso TRAINER_DATA_ACCESS. La conferma attiverà l’incarico Trainer-atleta; non assegnerà automaticamente il programma e non autorizzerà altri Trainer.'
                : 'La revoca blocca l’accesso di questo Trainer ai dati privati coperti dal consenso e termina l’incarico Trainer-atleta. Potrai concedere nuovamente il consenso in seguito.',
            [
                { text: 'Annulla', style: 'cancel' },
                { text: granting ? 'Autorizza' : 'Revoca', style: granting ? 'default' : 'destructive', onPress: () => consentMutation.mutate({ trainerId, requestId, status }) },
            ]
        )
    }

    const withdrawInterestMutation = useMutation({
        mutationFn: withdrawTrainingProgramInterestRequest,
        onSuccess: async () => {
            await queryClient.invalidateQueries({ queryKey: ['my-training-program-interest-requests'] })
            showSuccess('Richiesta ritirata', 'La richiesta non è più in attesa del Trainer.')
        },
        onError: (error: any) => showError('Ritiro non riuscito', error?.message || 'Impossibile ritirare la richiesta.'),
    })

    const statusMutation = useMutation({
        mutationFn: ({ id, status }: { id: string; status: TrainingProgramAssignmentStatus }) =>
            updateTrainingProgramAssignmentStatus(id, status),
        onSuccess: async (_result, variables) => {
            await queryClient.invalidateQueries({ queryKey: ['my-training-program-assignments'] })
            showSuccess(variables.status === 'IN_PROGRESS' ? 'Programma avviato' : 'Programma completato',
                variables.status === 'IN_PROGRESS' ? 'Buon allenamento!' : 'Il tuo percorso è stato aggiornato.')
        },
        onError: (error: any) => showError('Aggiornamento non riuscito', error?.message || 'Riprova più tardi.'),
    })

    const assignmentStats = {
        active: (assignmentsQuery.data || []).filter(item => ['ASSIGNED', 'IN_PROGRESS'].includes(item.status)).length,
        inProgress: (assignmentsQuery.data || []).filter(item => item.status === 'IN_PROGRESS').length,
        completed: (assignmentsQuery.data || []).filter(item => item.status === 'COMPLETED').length,
        overdue: (assignmentsQuery.data || []).filter(item => {
            if (!['ASSIGNED', 'IN_PROGRESS'].includes(item.status) || !item.targetEndAt) return false
            const date = new Date(item.targetEndAt)
            if (Number.isNaN(date.getTime())) return false
            return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999).getTime() < Date.now()
        }).length,
    }

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={assignmentsQuery.isFetching || interestRequestsQuery.isFetching} onRefresh={() => { void Promise.all([assignmentsQuery.refetch(), interestRequestsQuery.refetch()]) }} tintColor={colors.primary} />}
            >
                <Text accessibilityRole="header" style={styles.title}>Programmi assegnati</Text>
                <Text style={styles.subtitle}>I programmi condivisi con te dai Trainer autorizzati.</Text>

                <View style={styles.interestSection}>
                    <Text style={styles.overviewTitle}>Le tue richieste ai Trainer</Text>
                    {interestRequestsQuery.isLoading ? (
                        <ActivityIndicator size="small" color={colors.primary} />
                    ) : interestRequestsQuery.isError ? (
                        <View>
                            <Text style={styles.stateText}>Non è stato possibile caricare le richieste.</Text>
                            <TouchableOpacity onPress={() => void interestRequestsQuery.refetch()} accessibilityRole="button">
                                <Text style={styles.linkText}>Riprova</Text>
                            </TouchableOpacity>
                        </View>
                    ) : interestRequestsQuery.data?.length ? (
                        interestRequestsQuery.data.map(request => (
                            <View key={request.id} style={styles.interestCard}>
                                <Text style={styles.programTitle}>{request.programTitle}</Text>
                                <Text style={styles.meta}>Trainer: {request.trainerDisplayName || 'Trainer'}</Text>
                                <Text style={styles.meta}>
                                    Stato: {{
                                        PENDING: 'In attesa',
                                        ACCEPTED: 'Accettata',
                                        DECLINED: 'Rifiutata',
                                        WITHDRAWN: 'Ritirata',
                                    }[request.status]}
                                </Text>
                                {request.status === 'PENDING' ? (
                                    <TouchableOpacity
                                        onPress={() => withdrawInterestMutation.mutate(request.id)}
                                        disabled={withdrawInterestMutation.isPending}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Ritira la richiesta per ${request.programTitle}`}
                                    >
                                        <Text style={styles.linkText}>
                                            {withdrawInterestMutation.isPending ? 'Ritiro…' : 'Ritira richiesta'}
                                        </Text>
                                    </TouchableOpacity>
                                ) : null}
                                {request.status === 'ACCEPTED' ? (
                                    <View>
                                        <Text style={styles.meta}>Il Trainer ha accettato la richiesta. Il tuo consenso esplicito attiverà l’incarico Trainer-atleta solo con lui; il programma verrà assegnato separatamente dal Trainer. Se l’atleta ha meno di 18 anni, il consenso deve essere rilasciato da un tutore verificato nella sezione Impostazioni.</Text>
                                        {consentLoadingByTrainer[request.trainerId] ? (
                                            <ActivityIndicator size="small" color={colors.primary} style={{ marginTop: 10 }} />
                                        ) : consentByTrainer[request.trainerId] === undefined ? (
                                            <TouchableOpacity
                                                onPress={() => {
                                                    if (!auth?.user?.id) return
                                                    setConsentLoadingByTrainer(current => ({ ...current, [request.trainerId]: true }))
                                                    void getTrainerDataAccessConsent(auth.user.id, request.trainerId).then(value => {
                                                        setConsentByTrainer(current => ({ ...current, [request.trainerId]: value }))
                                                    }).catch(() => showError('Consenso non disponibile', 'Non è stato possibile verificare lo stato del consenso. Riprova.'))
                                                        .finally(() => setConsentLoadingByTrainer(current => ({ ...current, [request.trainerId]: false })))
                                                }}
                                                accessibilityRole="button"
                                                accessibilityLabel="Verifica lo stato del consenso per questo Trainer"
                                            >
                                                <Text style={styles.linkText}>Verifica consenso</Text>
                                            </TouchableOpacity>
                                        ) : consentByTrainer[request.trainerId]?.status === 'GRANTED' ? (
                                            <View>
                                                <Text style={styles.consentGranted}>Incarico attivo e consenso valido per questo Trainer</Text>
                                                <TouchableOpacity
                                                    disabled={consentMutation.isPending}
                                                    onPress={() => confirmTrainerConsent(request.id, request.trainerId, 'REVOKED')}
                                                    accessibilityRole="button"
                                                    accessibilityLabel="Revoca il consenso per questo Trainer"
                                                >
                                                    <Text style={styles.linkText}>Revoca consenso</Text>
                                                </TouchableOpacity>
                                            </View>
                                        ) : (
                                            <TouchableOpacity
                                                style={styles.consentButton}
                                                disabled={consentMutation.isPending}
                                                onPress={() => confirmTrainerConsent(request.id, request.trainerId, 'GRANTED')}
                                                accessibilityRole="button"
                                                accessibilityLabel="Autorizza questo Trainer ad accedere ai dati privati"
                                            >
                                                {consentMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.actionText}>Autorizza questo Trainer</Text>}
                                            </TouchableOpacity>
                                        )}
                                    </View>
                                ) : null}
                            </View>
                        ))
                    ) : (
                        <Text style={styles.meta}>Non hai ancora inviato richieste di interesse.</Text>
                    )}
                </View>

                {!assignmentsQuery.isLoading && !assignmentsQuery.isError && assignmentsQuery.data?.length ? (
                    <View style={styles.overviewCard}>
                        <Text style={styles.overviewTitle}>Il tuo percorso</Text>
                        <View style={styles.overviewGrid}>
                            <View style={styles.overviewItem}><Text style={styles.overviewValue}>{assignmentStats.active}</Text><Text style={styles.overviewLabel}>Attivi</Text></View>
                            <View style={styles.overviewItem}><Text style={styles.overviewValue}>{assignmentStats.inProgress}</Text><Text style={styles.overviewLabel}>In corso</Text></View>
                            <View style={styles.overviewItem}><Text style={styles.overviewValue}>{assignmentStats.completed}</Text><Text style={styles.overviewLabel}>Completati</Text></View>
                        </View>
                        {assignmentStats.overdue > 0 && <Text style={styles.overdueSummary}>{assignmentStats.overdue} programmi oltre la scadenza</Text>}
                    </View>
                ) : null}
                {!assignmentsQuery.isLoading && !assignmentsQuery.isError && <TrainingSessionsCalendar assignments={assignmentsQuery.data || []} mode="athlete" />}

                {assignmentsQuery.isLoading ? (
                    <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 40 }} />
                ) : assignmentsQuery.isError ? (
                    <View style={styles.stateCard}>
                        <Text style={styles.stateTitle}>Programmi non disponibili</Text>
                        <Text style={styles.stateText}>Non è stato possibile caricare i programmi assegnati.</Text>
                        <TouchableOpacity onPress={() => void assignmentsQuery.refetch()} accessibilityRole="button" accessibilityLabel="Riprova a caricare i programmi assegnati"><Text style={styles.linkText}>Riprova</Text></TouchableOpacity>
                    </View>
                ) : assignmentsQuery.data?.length ? (
                    assignmentsQuery.data.map(assignment => {
                        const program = assignment.program
                        const days = getProgramDays(assignment)
                        const canStart = assignment.status === 'ASSIGNED'
                        const canComplete = assignment.status === 'IN_PROGRESS'
                        const targetDate = assignment.targetEndAt ? new Date(assignment.targetEndAt) : null
                        const targetDateEnd = targetDate ? new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999) : null
                        const isOverdue = !!targetDateEnd && targetDateEnd.getTime() < Date.now() && ['ASSIGNED', 'IN_PROGRESS'].includes(assignment.status)
                        return (
                            <View key={assignment.id} style={styles.card}>
                                <View style={styles.cardTop}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.programTitle}>{program?.title || 'Programma di allenamento'}</Text>
                                        <Text style={styles.trainerName}>Trainer: {assignment.trainerDisplayName || 'Trainer'}</Text>
                                    </View>
                                    <View style={[styles.statusPill, assignment.status === 'COMPLETED' ? styles.completedPill : assignment.status === 'IN_PROGRESS' ? styles.progressPill : styles.assignedPill]}>
                                        <Text style={styles.statusText}>{STATUS_LABELS[assignment.status]}</Text>
                                    </View>
                                </View>
                                {!!program?.description && <Text style={styles.description}>{program.description}</Text>}
                                <Text style={styles.meta}>{program?.difficulty || 'Livello non indicato'} · {program?.estimatedDurationMinutes || '—'} min stimati</Text>
                                {!!assignment.startsAt && !Number.isNaN(new Date(assignment.startsAt).getTime()) && <Text style={styles.meta}>Inizio: {new Date(assignment.startsAt).toLocaleDateString('it-IT')}</Text>}
                                {!!assignment.targetEndAt && !Number.isNaN(new Date(assignment.targetEndAt).getTime()) && <Text style={[styles.meta, isOverdue && styles.overdueMeta]}>Da completare entro: {new Date(assignment.targetEndAt).toLocaleDateString('it-IT')}{isOverdue ? ' · Scadenza superata' : ''}</Text>}
                                {days.map((day: any, index: number) => (
                                    <View key={`${day.weekNumber}-${day.sessionNumber}-${index}`} style={styles.dayCard}>
                                        <Text style={styles.dayTitle}>S{day.weekNumber} · {day?.title || `Sessione ${day.sessionNumber}`}</Text>
                                        {(Array.isArray(day?.exercises) ? day.exercises : []).map((exercise: any, exerciseIndex: number) => (
                                            <View key={exercise?.id ?? exerciseIndex} style={styles.exerciseRow}>
                                                <Text style={styles.exerciseName}>{exercise?.name || exercise?.exerciseName || 'Esercizio'}</Text>
                                                <Text style={styles.exerciseMeta}>{exercise?.durationMinutes ? `${exercise.durationMinutes} min` : ''}{exercise?.repetitions ? ` · ${exercise.repetitions} rip.` : ''}</Text>
                                                {!!exercise?.notes && <Text style={styles.exerciseNotes}>{exercise.notes}</Text>}
                                            </View>
                                        ))}
                                    </View>
                                ))}
                                <TrainingAssignmentSessionsPanel assignmentId={assignment.id} mode="athlete" assignmentStatus={assignment.status} programJson={program?.programJson} />
                                {!!assignment.notes && <Text style={styles.coachNote}>Nota del Trainer: {assignment.notes}</Text>}
                                {canStart && (
                                    <TouchableOpacity style={styles.actionButton} disabled={statusMutation.isPending} onPress={() => statusMutation.mutate({ id: assignment.id, status: 'IN_PROGRESS' })} accessibilityRole="button" accessibilityLabel={`Avvia il programma ${program?.title || 'di allenamento'}`}>
                                        {statusMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.actionText}>Avvia programma</Text>}
                                    </TouchableOpacity>
                                )}
                                {canComplete && (
                                    <TouchableOpacity style={styles.actionButton} disabled={statusMutation.isPending} onPress={() => statusMutation.mutate({ id: assignment.id, status: 'COMPLETED' })} accessibilityRole="button" accessibilityLabel={`Segna come completato il programma ${program?.title || 'di allenamento'}`}>
                                        {statusMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.actionText}>Segna come completato</Text>}
                                    </TouchableOpacity>
                                )}
                            </View>
                        )
                    })
                ) : (
                    <View style={styles.stateCard}>
                        <Text style={styles.stateTitle}>Nessun programma assegnato</Text>
                        <Text style={styles.stateText}>Quando un Trainer con incarico attivo e consenso valido condividerà un programma, lo troverai qui.</Text>
                    </View>
                )}
            </ScrollView>
            <CustomAlert {...alert} />
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { padding: 20, paddingBottom: 40 },
    title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
    subtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 6, marginBottom: 20 },
    interestSection: { backgroundColor: colors.surface, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 16 },
    interestCard: { backgroundColor: colors.background, borderColor: colors.cardBorder, borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 10 },
    overviewCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 14, padding: 14, marginBottom: 16 },
    overviewTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', marginBottom: 12 },
    overviewGrid: { flexDirection: 'row', justifyContent: 'space-between' },
    overviewItem: { flex: 1, alignItems: 'center' },
    overviewValue: { color: colors.primary, fontSize: 21, fontWeight: '800' },
    overviewLabel: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
    overdueSummary: { color: colors.warning, fontSize: 12, fontWeight: '700', marginTop: 10 },
    stateCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 16, padding: 20, alignItems: 'center' },
    stateTitle: { color: colors.textPrimary, fontWeight: '800', fontSize: 17 },
    stateText: { color: colors.textSecondary, textAlign: 'center', lineHeight: 19, marginTop: 8, fontSize: 13 },
    linkText: { color: colors.primary, fontWeight: '700', marginTop: 12 },
    consentGranted: { color: colors.success, fontSize: 12, fontWeight: '700', marginTop: 10 },
    consentButton: { backgroundColor: colors.primary, borderRadius: 10, padding: 11, alignItems: 'center', marginTop: 10 },
    card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 16, padding: 16, marginBottom: 14 },
    cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
    programTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
    trainerName: { color: colors.textMuted, fontSize: 12, marginTop: 5 },
    statusPill: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
    assignedPill: { backgroundColor: '#334155' },
    progressPill: { backgroundColor: '#7c2d12' },
    completedPill: { backgroundColor: '#065f46' },
    statusText: { color: '#fff', fontSize: 10, fontWeight: '800' },
    description: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 10 },
    meta: { color: colors.textMuted, fontSize: 11, marginTop: 6 },
    overdueMeta: { color: colors.warning, fontWeight: '800' },
    dayCard: { backgroundColor: colors.surface, borderRadius: 11, padding: 12, marginTop: 12 },
    dayTitle: { color: colors.primary, fontWeight: '800', marginBottom: 7 },
    exerciseRow: { paddingVertical: 7, borderTopWidth: 1, borderTopColor: colors.cardBorder },
    exerciseName: { color: colors.textPrimary, fontSize: 13, fontWeight: '600' },
    exerciseMeta: { color: colors.textMuted, fontSize: 11, marginTop: 3 },
    exerciseNotes: { color: colors.textSecondary, fontSize: 11, marginTop: 3 },
    coachNote: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 12, fontStyle: 'italic' },
    actionButton: { backgroundColor: colors.primary, borderRadius: 11, padding: 13, alignItems: 'center', marginTop: 16 },
    actionText: { color: '#fff', fontWeight: '800' },
})
