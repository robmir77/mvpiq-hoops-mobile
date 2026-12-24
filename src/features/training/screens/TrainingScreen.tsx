import React, { useContext } from 'react'
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    RefreshControl,
    ActivityIndicator,
    TouchableOpacity,
} from 'react-native'

import { AuthContext } from '@/features/auth/context/AuthContext'
import { colors } from '@/shared/theme/colors'
import { useTrainingStats, useTrainingPrograms } from '../hooks/useTraining'

export default function TrainingScreen() {
    const auth = useContext(AuthContext)
    const user = auth?.user
    const activeRole = auth?.activeRole

    // Training stats endpoint is currently scoped to PLAYER/ADMIN.
    // Trainer view uses the public catalogue without issuing a forbidden stats request.
    const statsUserId =
        activeRole === 'PLAYER' || activeRole === 'ADMIN' ? user?.id : undefined

    const {
        data: stats,
        isLoading: statsLoading,
        isFetching: statsFetching,
        isError: statsError,
        refetch: refetchStats,
    } = useTrainingStats(statsUserId)

    const {
        data: programs,
        isLoading: programsLoading,
        isFetching: programsFetching,
        isError: programsError,
        refetch: refetchPrograms,
    } = useTrainingPrograms()

    if (!auth) return null

    const isLoading = statsLoading || programsLoading
    const isRefreshing = statsFetching || programsFetching

    const handleRefresh = () => {
        if (statsUserId) void refetchStats()
        void refetchPrograms()
    }

    if (isLoading) {
        return (
            <View style={styles.loaderContainer}>
                <ActivityIndicator size="large" color={colors.primary} />
            </View>
        )
    }

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={{ padding: 20 }}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={handleRefresh}
                        tintColor={colors.primary}
                    />
                }
            >
                <Text accessibilityRole="header" style={styles.title}>Training</Text>

                {statsUserId ? (
                    <>
                        <Text accessibilityRole="header" style={styles.sectionTitle}>I tuoi progressi</Text>
                        {statsError ? (
                            <View style={styles.errorState}>
                                <Text style={styles.errorText}>
                                    Impossibile caricare le statistiche.
                                </Text>
                                <TouchableOpacity onPress={() => void refetchStats()} accessibilityRole="button" accessibilityLabel="Riprova a caricare le statistiche" accessibilityHint="Aggiorna i dati dei tuoi progressi di allenamento">
                                    <Text style={styles.retryText}>Riprova</Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <View style={styles.statsRow}>
                                <View style={styles.statCard}>
                                    <Text style={styles.statNumber}>{stats?.sessions ?? 0}</Text>
                                    <Text style={styles.statLabel}>Sessioni</Text>
                                </View>
                                <View style={styles.statCard}>
                                    <Text style={styles.statNumber}>{stats?.minutes ?? 0}</Text>
                                    <Text style={styles.statLabel}>Minuti</Text>
                                </View>
                                <View style={styles.statCard}>
                                    <Text style={styles.statNumber}>+{stats?.points ?? 0}</Text>
                                    <Text style={styles.statLabel}>Punti</Text>
                                </View>
                            </View>
                        )}
                        <Text accessibilityRole="header" style={styles.sectionTitle}>Andamento ultime 8 settimane</Text>
                        {stats?.weeklyProgress?.length ? (
                            <View style={styles.weeklyCard}>
                                <View style={styles.legendRow}>
                                    <View style={[styles.legendDot, styles.plannedDot]} />
                                    <Text style={styles.weekLegend}>Pianificate</Text>
                                    <View style={[styles.legendDot, styles.completedDot]} />
                                    <Text style={styles.weekLegend}>Completate</Text>
                                </View>
                                {stats.weeklyProgress.map((week) => {
                                    const maxSessions = Math.max(week.plannedSessions, week.completedSessions, 1)
                                    const completionRate = week.plannedSessions > 0
                                        ? Math.round((week.completedSessions / week.plannedSessions) * 100)
                                        : 0
                                    return (
                                        <View key={week.weekStart} style={styles.weekRow}>
                                            <View style={styles.weekHeader}>
                                                <Text style={styles.weekLabel}>
                                                    {new Date(`${week.weekStart}T12:00:00Z`).toLocaleDateString('it-IT', { day: '2-digit', month: 'short' })}
                                                </Text>
                                                <Text style={styles.weekSummary}>
                                                    {week.completedSessions}/{week.plannedSessions} · {completionRate}%
                                                </Text>
                                            </View>
                                            <View style={styles.barTrack}>
                                                <View style={[styles.plannedBar, { width: `${Math.min(100, (week.plannedSessions / maxSessions) * 100)}%` }]} />
                                            </View>
                                            <View style={styles.barTrack}>
                                                <View style={[styles.completedBar, { width: `${Math.min(100, (week.completedSessions / maxSessions) * 100)}%` }]} />
                                            </View>
                                            <Text style={styles.weekMeta}>
                                                {week.actualMinutes} min effettivi · {week.plannedMinutes} min previsti
                                                {(week.otherCompletedSessions || 0) > 0 ? ` · ${week.otherCompletedSessions} extra` : ''}
                                            </Text>
                                        </View>
                                    )
                                })}
                            </View>
                        ) : (
                            <View style={styles.weeklyCard}>
                                <Text style={styles.weekMeta}>Non ci sono ancora dati sufficienti per mostrare l’andamento settimanale.</Text>
                            </View>
                        )}
                    </>
                ) : null}

                <Text accessibilityRole="header" style={styles.sectionTitle}>Programmi</Text>
                <Text style={styles.programsHint}>Qui trovi il catalogo pubblico. Per richiedere informazioni su un programma, apri Scouting, seleziona Trainer e consulta il profilo pubblico. Le richieste accettate non diventano assegnazioni automaticamente.</Text>

                {programsError ? (
                    <View style={styles.errorState}>
                        <Text style={styles.errorText}>
                            Impossibile caricare i programmi di allenamento.
                        </Text>
                        <TouchableOpacity onPress={() => void refetchPrograms()} accessibilityRole="button" accessibilityLabel="Riprova a caricare i programmi" accessibilityHint="Aggiorna il catalogo dei programmi di allenamento">
                            <Text style={styles.retryText}>Riprova</Text>
                        </TouchableOpacity>
                    </View>
                ) : !programs || programs.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>Nessun programma disponibile</Text>
                    </View>
                ) : (
                    programs.map((program) => (
                        <View key={program.id} style={styles.programCard}>
                            <Text style={styles.programTitle}>{program.title}</Text>
                            <Text style={styles.programDesc}>{program.description}</Text>
                        </View>
                    ))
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
    loaderContainer: {
        flex: 1,
        justifyContent: 'center',
        backgroundColor: colors.background,
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: 20,
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 24,
    },
    weeklyCard: {
        backgroundColor: colors.surface,
        borderRadius: 16,
        padding: 14,
        marginBottom: 28,
    },
    legendRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
        gap: 7,
    },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    plannedDot: { backgroundColor: colors.textMuted },
    completedDot: { backgroundColor: colors.primary },
    weekLegend: { color: colors.textSecondary, fontSize: 10, marginRight: 8 },
    weekRow: {
        paddingVertical: 9,
        borderTopWidth: 1,
        borderTopColor: colors.cardBorder,
    },
    weekHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    weekLabel: { color: colors.textPrimary, fontSize: 12, fontWeight: '700' },
    weekSummary: { color: colors.textSecondary, fontSize: 11 },
    barTrack: {
        height: 6,
        backgroundColor: colors.cardBorder,
        borderRadius: 4,
        overflow: 'hidden',
        marginBottom: 4,
    },
    plannedBar: { height: 6, backgroundColor: colors.textMuted, borderRadius: 4 },
    completedBar: { height: 6, backgroundColor: colors.primary, borderRadius: 4 },
    weekMeta: { color: colors.textMuted, fontSize: 10, marginTop: 3 },
    statCard: {
        backgroundColor: colors.surface,
        flex: 1,
        marginHorizontal: 5,
        padding: 20,
        borderRadius: 18,
        alignItems: 'center',
    },
    statNumber: {
        fontSize: 22,
        fontWeight: '700',
        color: colors.primary,
    },
    statLabel: {
        color: colors.textMuted,
        marginTop: 4,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: colors.textPrimary,
        marginBottom: 15,
    },
    programsHint: {
        color: colors.textMuted,
        fontSize: 12,
        lineHeight: 18,
        marginTop: -7,
        marginBottom: 14,
    },
    programCard: {
        backgroundColor: colors.surface,
        padding: 20,
        borderRadius: 18,
        marginBottom: 15,
    },
    programTitle: {
        color: colors.textPrimary,
        fontWeight: '700',
    },
    programDesc: {
        color: colors.textMuted,
        marginVertical: 8,
    },
    emptyState: {
        backgroundColor: colors.surface,
        padding: 20,
        borderRadius: 18,
        alignItems: 'center',
        marginBottom: 15,
    },
    emptyText: {
        color: colors.textMuted,
        fontSize: 16,
        textAlign: 'center',
    },
    errorState: {
        backgroundColor: colors.surface,
        padding: 20,
        borderRadius: 18,
        marginBottom: 15,
    },
    errorText: {
        color: colors.error,
        fontSize: 14,
        marginBottom: 10,
    },
    retryText: {
        color: colors.primary,
        fontWeight: '700',
    },
})
