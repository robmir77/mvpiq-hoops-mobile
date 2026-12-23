import React, { useContext } from 'react'
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    RefreshControl, ActivityIndicator,
} from 'react-native'

import { AuthContext } from '@/features/auth/context/AuthContext'
import { useTrainingStats, useTrainingPrograms } from '../hooks/useTraining'
import { TrainingStats, TrainingProgram } from '../types/training.types'

export default function TrainingScreen() {
    const auth = useContext(AuthContext)
    
    if (!auth) return null

    const { user } = auth
    const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useTrainingStats(user?.id)
    const { data: programs, isLoading: programsLoading, refetch: refetchPrograms } = useTrainingPrograms()

    const isLoading = statsLoading || programsLoading
    const handleRefresh = () => {
        refetchStats()
        refetchPrograms()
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
                    <RefreshControl refreshing={isLoading} onRefresh={handleRefresh} />
                }
            >
                <Text style={styles.title}>Training</Text>

                {/* STATS */}

                <View style={styles.statsRow}>
                    <View style={styles.statCard}>
                        <Text style={styles.statNumber}>
                            {stats?.sessions ?? 0}
                        </Text>
                        <Text style={styles.statLabel}>Sessioni</Text>
                    </View>

                    <View style={styles.statCard}>
                        <Text style={styles.statNumber}>
                            {stats?.minutes ?? 0}
                        </Text>
                        <Text style={styles.statLabel}>Minuti</Text>
                    </View>

                    <View style={styles.statCard}>
                        <Text style={styles.statNumber}>
                            +{stats?.points ?? 0}
                        </Text>
                        <Text style={styles.statLabel}>Punti</Text>
                    </View>
                </View>

                {/* PROGRAMMI */}

                <Text style={styles.sectionTitle}>Programmi</Text>

                {!programs || programs.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>Nessun programma disponibile</Text>
                    </View>
                ) : (
                    programs.map((program) => (
                        <View key={program.id} style={styles.programCard}>
                            <Text style={styles.programTitle}>
                                {program.title}
                            </Text>

                            <Text style={styles.programDesc}>
                                {program.description}
                            </Text>

                            <Text style={styles.pendingAction}>
                                Avvio sessione non ancora disponibile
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
})