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
        marginBottom: 30,
    },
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
