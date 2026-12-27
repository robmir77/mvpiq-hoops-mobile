import React, { useState } from 'react'
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    ActivityIndicator,
    RefreshControl,
} from 'react-native'
import { useOnlineUsers } from '../hooks/useOnlineUsers'
import { colors } from '@/shared/theme/colors'
import { OnlineUserDTO } from '../types/users.types'

const UserCard = ({ user }: { user: OnlineUserDTO }) => {
    const getRoleColor = (role: string) => {
        const colors: Record<string, string> = {
            ADMIN: '#ef4444',
            PLAYER: '#3b82f6',
            TRAINER: '#10b981',
            SCOUT: '#f59e0b',
            CREATOR: '#8b5cf6',
            GUEST: '#6b7280',
        }
        return colors[role] || '#6b7280'
    }

    const getRoleLabel = (role: string) => {
        const labels: Record<string, string> = {
            ADMIN: 'Admin',
            PLAYER: 'Giocatore',
            TRAINER: 'Allenatore',
            SCOUT: 'Scout',
            CREATOR: 'Creator',
            GUEST: 'Ospite',
        }
        return labels[role] || role
    }

    const formatLastActivity = (dateString: string) => {
        const date = new Date(dateString)
        const now = new Date()
        const diffMs = now.getTime() - date.getTime()
        const diffMins = Math.floor(diffMs / 60000)

        if (diffMins < 1) return 'Adesso'
        if (diffMins < 60) return `${diffMins} min fa`
        if (diffMins < 1440) return `${Math.floor(diffMins / 60)} ore fa`
        return `${Math.floor(diffMins / 1440)} giorni fa`
    }

    return (
        <View style={styles.userCard}>
            <View style={styles.userHeader}>
                <View style={styles.avatarContainer}>
                    {user.avatarUrl ? (
                        <Text style={styles.avatarText}>👤</Text>
                    ) : (
                        <Text style={styles.avatarPlaceholder}>
                            {user.displayName?.charAt(0).toUpperCase() || user.username.charAt(0).toUpperCase()}
                        </Text>
                    )}
                </View>
                <View style={styles.userInfo}>
                    <Text style={styles.userName}>{user.displayName || user.username}</Text>
                    <Text style={styles.userEmail}>{user.email}</Text>
                </View>
                <View style={[styles.roleBadge, { backgroundColor: getRoleColor(user.roles?.[0]) }]}>
                    <Text style={styles.roleText}>{getRoleLabel(user.roles?.[0])}</Text>
                </View>
            </View>
            <View style={styles.userFooter}>
                <Text style={styles.activityLabel}>Attività: {user.activityType || 'N/A'}</Text>
                <Text style={styles.lastActivity}>{formatLastActivity(user.lastActivityAt)}</Text>
            </View>
        </View>
    )
}

export default function OnlineUsersScreen() {
    const [minutesAgo, setMinutesAgo] = useState(15)
    const { data: users, isLoading, isError, refetch } = useOnlineUsers(minutesAgo)

    const timeOptions = [
        { value: 5, label: '5 min' },
        { value: 15, label: '15 min' },
        { value: 30, label: '30 min' },
        { value: 60, label: '1 ora' },
    ]

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text style={styles.headerTitle}>Utenti Online</Text>
            </View>

            <View style={styles.filterContainer}>
                {timeOptions.map((option) => (
                    <TouchableOpacity
                        key={option.value}
                        style={[
                            styles.filterButton,
                            minutesAgo === option.value && styles.filterButtonActive
                        ]}
                        onPress={() => setMinutesAgo(option.value)}
                    >
                        <Text style={[
                            styles.filterButtonText,
                            minutesAgo === option.value && styles.filterButtonTextActive
                        ]}>
                            {option.label}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            <ScrollView
                style={styles.scrollView}
                refreshControl={
                    <RefreshControl refreshing={isLoading} onRefresh={refetch} />
                }
            >
                {isLoading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color="#ff8c00" />
                        <Text style={styles.loadingText}>Caricamento utenti...</Text>
                    </View>
                ) : isError ? (
                    <View style={styles.center}>
                        <Text style={styles.errorText}>Errore caricamento utenti</Text>
                    </View>
                ) : !users || users.length === 0 ? (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyIcon}>👥</Text>
                        <Text style={styles.emptyTitle}>Nessun utente online</Text>
                        <Text style={styles.emptyDescription}>
                            Nessuna attività rilevata negli ultimi {minutesAgo} minuti
                        </Text>
                    </View>
                ) : (
                    <>
                        <Text style={styles.countLabel}>
                            {users.length} utent{users.length === 1 ? 'e' : 'i'} online
                        </Text>
                        {users.map((user) => (
                            <UserCard key={user.userId} user={user} />
                        ))}
                    </>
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
    header: {
        padding: 20,
        borderBottomWidth: 1,
        borderBottomColor: colors.cardBorder,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: colors.textPrimary,
    },
    filterContainer: {
        flexDirection: 'row',
        padding: 20,
        gap: 8,
        borderBottomWidth: 1,
        borderBottomColor: colors.cardBorder,
    },
    filterButton: {
        flex: 1,
        paddingVertical: 10,
        paddingHorizontal: 15,
        borderRadius: 8,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        alignItems: 'center',
    },
    filterButtonActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    filterButtonText: {
        color: colors.textMuted,
        fontSize: 12,
        fontWeight: '600',
    },
    filterButtonTextActive: {
        color: colors.textPrimary,
    },
    scrollView: {
        flex: 1,
    },
    center: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 40,
    },
    loadingText: {
        color: colors.textPrimary,
        marginTop: 10,
    },
    errorText: {
        color: colors.error,
        fontSize: 16,
    },
    emptyState: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingVertical: 60,
    },
    emptyIcon: {
        fontSize: 48,
        marginBottom: 15,
    },
    emptyTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: 8,
    },
    emptyDescription: {
        color: colors.textMuted,
        textAlign: 'center',
        paddingHorizontal: 40,
    },
    countLabel: {
        fontSize: 14,
        color: colors.textMuted,
        textAlign: 'center',
        marginBottom: 15,
        marginTop: 10,
    },
    userCard: {
        backgroundColor: colors.card,
        marginHorizontal: 10,
        marginVertical: 6,
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.cardBorder,
    },
    userHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    avatarContainer: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: colors.cardBorder,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    avatarPlaceholder: {
        fontSize: 20,
        fontWeight: 'bold',
        color: colors.primary,
    },
    avatarText: {
        fontSize: 24,
    },
    userInfo: {
        flex: 1,
    },
    userName: {
        fontSize: 16,
        fontWeight: 'bold',
        color: colors.textPrimary,
        marginBottom: 4,
    },
    userEmail: {
        fontSize: 12,
        color: colors.textMuted,
    },
    roleBadge: {
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
    roleText: {
        color: colors.textPrimary,
        fontSize: 11,
        fontWeight: 'bold',
    },
    userFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        borderTopWidth: 1,
        borderTopColor: colors.cardBorder,
        paddingTop: 10,
    },
    activityLabel: {
        fontSize: 12,
        color: colors.textMuted,
    },
    lastActivity: {
        fontSize: 12,
        color: colors.primary,
        fontWeight: '600',
    },
})
