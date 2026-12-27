import React, { useContext } from 'react'
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    RefreshControl,
    TouchableOpacity,
    ActivityIndicator,
} from 'react-native'

import { AuthContext } from '@/features/auth/context/AuthContext'
import { colors } from '@/shared/theme/colors'
import { useGlobalRanking, useRoleRanking } from '../hooks/useRanking'

export default function RankingScreen() {
    const auth = useContext(AuthContext)
    const user = auth?.user
    const [scope, setScope] = React.useState<'GLOBAL' | 'ROLE'>('GLOBAL')
    
    const { data: globalRanking, isLoading: globalLoading, isFetching: globalFetching, isError: globalError, refetch: refetchGlobal } = useGlobalRanking()
    const { data: roleRanking, isLoading: roleLoading, isFetching: roleFetching, isError: roleError, refetch: refetchRole } = useRoleRanking(user?.mainPosition)
    
    const isLoading = globalLoading || roleLoading
    const isRefreshing = globalFetching || roleFetching
    const hasError = scope === 'ROLE' ? roleError : globalError
    const ranking = scope === 'ROLE' ? (Array.isArray(roleRanking) ? roleRanking : []) : (Array.isArray(globalRanking) ? globalRanking : [])
    
    const handleRefresh = () => {
        void refetchGlobal()
        void refetchRole()
    }

    const hasRole = !!user?.mainPosition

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
                    <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
                }
            >
                <Text style={styles.title} accessibilityRole="header">Ranking</Text>

                {/* Scope Switch */}
                <View style={styles.switchRow}>
                    <TouchableOpacity
                        accessibilityRole="tab"
                        accessibilityState={{ selected: scope === 'GLOBAL' }}
                        accessibilityLabel="Ranking globale"
                        style={[
                            styles.switchButton,
                            scope === 'GLOBAL' && styles.activeSwitch,
                        ]}
                        onPress={() => setScope('GLOBAL')}
                    >
                        <Text style={styles.switchText}>Global</Text>
                    </TouchableOpacity>

                    {hasRole && (
                        <TouchableOpacity
                            accessibilityRole="tab"
                            accessibilityState={{ selected: scope === 'ROLE' }}
                            accessibilityLabel="Ranking del mio ruolo"
                            style={[
                                styles.switchButton,
                                scope === 'ROLE' && styles.activeSwitch,
                            ]}
                            onPress={() => setScope('ROLE')}
                        >
                            <Text style={styles.switchText}>My Role</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {hasError ? <View style={styles.emptyState} accessibilityRole="alert"><Text style={styles.emptyText}>Impossibile caricare il ranking.</Text><TouchableOpacity onPress={() => { void (scope === 'ROLE' ? refetchRole() : refetchGlobal()) }} accessibilityRole="button" accessibilityLabel="Riprova a caricare il ranking"><Text style={styles.switchText}>Riprova</Text></TouchableOpacity></View> : null}

                {/* Ranking List */}
                {!hasError && ranking.length === 0 ? <View style={styles.emptyState}><Text style={styles.emptyText}>Nessun dato disponibile per questo ranking.</Text></View> : null}
                {!hasError && ranking.map((item, index) => {
                    const isCurrentUser = user ? item.playerId === user.id : false

                    return (
                        <View
                            key={item.playerId}
                            style={[
                                styles.rankCard,
                                isCurrentUser && styles.currentUserCard,
                            ]}
                        >
                            <Text style={styles.rankPosition}>
                                #{item.rankPosition ?? index + 1}
                            </Text>

                            <View style={{ flex: 1 }}>
                                <Text style={styles.playerName}>
                                    {item.playerName ?? 'Player'}
                                </Text>
                                <Text style={styles.score}>
                                    Score: {item.score}
                                </Text>
                            </View>
                        </View>
                    )
                })}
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
        alignItems: 'center',
        backgroundColor: colors.background,
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
        color: colors.textPrimary,
        marginBottom: 20,
    },
    switchRow: {
        flexDirection: 'row',
        marginBottom: 20,
    },
    switchButton: {
        flex: 1,
        padding: 10,
        borderRadius: 12,
        backgroundColor: colors.surface,
        alignItems: 'center',
        marginHorizontal: 5,
    },
    activeSwitch: {
        backgroundColor: colors.primary,
    },
    switchText: {
        color: colors.textPrimary,
        fontWeight: '600',
    },
    rankCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.surface,
        padding: 16,
        borderRadius: 18,
        marginBottom: 12,
    },
    currentUserCard: {
        borderWidth: 2,
        borderColor: colors.primary,
    },
    rankPosition: {
        fontSize: 18,
        fontWeight: '700',
        color: colors.primary,
        marginRight: 15,
    },
    playerName: {
        color: colors.textPrimary,
        fontWeight: '600',
    },
    score: {
        color: colors.textSecondary,
        marginTop: 4,
    },
    emptyState: {
        backgroundColor: colors.surface,
        padding: 20,
        borderRadius: 18,
        alignItems: 'center',
        marginBottom: 15,
    },
    emptyText: {
        color: colors.textSecondary,
        fontSize: 16,
        textAlign: 'center',
    },
})