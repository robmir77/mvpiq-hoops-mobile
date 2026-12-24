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
                <ActivityIndicator size="large" color="#ff8c00" />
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
                        tintColor="#ff8c00"
                    />
                }
            >
                <Text style={styles.title}>Training</Text>

                {statsUserId ? (
                    <>
                        <Text style={styles.sectionTitle}>I tuoi progressi</Text>
                        {statsError ? (
                            <View style={styles.errorState}>
                                <Text style={styles.errorText}>
                                    Impossibile caricare le statistiche.
                                </Text>
                                <TouchableOpacity onPress={() => void refetchStats()}>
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
                        <Text style={styles.sectionTitle}>Andamento ultime 8 settimane</Text>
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

                <Text style={styles.sectionTitle}>Programmi</Text>

                {programsError ? (
                    <View style={styles.errorState}>
                        <Text style={styles.errorText}>
                            Impossibile caricare i programmi di allenamento.
                        </Text>
                        <TouchableOpacity onPress={() => void refetchPrograms()}>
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
                            <Text style={styles.pendingAction}>
                                Avvio sessione da programma non ancora disponibile
                            </Text>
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
        backgroundColor: '#0F172A',
    },
    loaderContainer: {
        flex: 1,
        justifyContent: 'center',
        backgroundColor: '#0F172A',
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
        color: '#FFFFFF',
        marginBottom: 20,
    },
    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 24,
    },
    weeklyCard: {
        backgroundColor: '#1E293B',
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
    plannedDot: { backgroundColor: '#64748B' },
    completedDot: { backgroundColor: '#F97316' },
    weekLegend: { color: '#CBD5E1', fontSize: 10, marginRight: 8 },
    weekRow: {
        paddingVertical: 9,
        borderTopWidth: 1,
        borderTopColor: '#334155',
    },
    weekHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    weekLabel: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
    weekSummary: { color: '#CBD5E1', fontSize: 11 },
    barTrack: {
        height: 6,
        backgroundColor: '#334155',
        borderRadius: 4,
        overflow: 'hidden',
        marginBottom: 4,
    },
    plannedBar: { height: 6, backgroundColor: '#64748B', borderRadius: 4 },
    completedBar: { height: 6, backgroundColor: '#F97316', borderRadius: 4 },
    weekMeta: { color: '#94A3B8', fontSize: 10, marginTop: 3 },
    statCard: {
        backgroundColor: '#1E293B',
        flex: 1,
        marginHorizontal: 5,
        padding: 20,
        borderRadius: 18,
        alignItems: 'center',
    },
    statNumber: {
        fontSize: 22,
        fontWeight: '700',
        color: '#F97316',
    },
    statLabel: {
        color: '#94A3B8',
        marginTop: 4,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#FFFFFF',
        marginBottom: 15,
    },
    programCard: {
        backgroundColor: '#1E293B',
        padding: 20,
        borderRadius: 18,
        marginBottom: 15,
    },
    programTitle: {
        color: '#FFFFFF',
        fontWeight: '700',
    },
    programDesc: {
        color: '#94A3B8',
        marginVertical: 8,
    },
    pendingAction: {
        color: '#94A3B8',
        fontSize: 12,
        marginTop: 12,
        fontStyle: 'italic',
    },
    emptyState: {
        backgroundColor: '#1E293B',
        padding: 20,
        borderRadius: 18,
        alignItems: 'center',
        marginBottom: 15,
    },
    emptyText: {
        color: '#94A3B8',
        fontSize: 16,
        textAlign: 'center',
    },
    errorState: {
        backgroundColor: '#1E293B',
        padding: 20,
        borderRadius: 18,
        marginBottom: 15,
    },
    errorText: {
        color: '#FCA5A5',
        fontSize: 14,
        marginBottom: 10,
    },
    retryText: {
        color: '#F97316',
        fontWeight: '700',
    },
})
