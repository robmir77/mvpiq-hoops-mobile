// src/features/notifications/screens/NotificationsScreen.tsx

import React, { useContext } from 'react'
import {
    View,
    Text,
    StyleSheet,
    ScrollView,
    RefreshControl,
    TouchableOpacity,
} from 'react-native'

import { useNavigation } from '@react-navigation/native'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { colors } from '@/shared/theme/colors'
import { 
    useUserNotifications, 
    useUnreadNotificationsCount,
    useMarkNotificationAsRead,
    useMarkAllNotificationsAsRead,
    useDeleteAllNotifications
} from '../hooks/useNotifications'
import { Notification, NotificationType } from '../types/notifications.types'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { EmptyState } from '@/shared/components/EmptyState'

export default function NotificationsScreen() {
    const navigation = useNavigation<any>()
    const { showWarning } = useGlobalAlert()
    const auth = useContext(AuthContext)
    
    if (!auth) return null

    const { user } = auth
    if (!user) return null

    const { data: notifications, isLoading, isFetching, isError, refetch } = useUserNotifications(user.id)
    const { data: unreadCount, refetch: refetchUnreadCount } = useUnreadNotificationsCount(user.id)
    
    const markAsReadMutation = useMarkNotificationAsRead()
    const markAllAsReadMutation = useMarkAllNotificationsAsRead()
    const deleteAllMutation = useDeleteAllNotifications()
    

    const handleMarkAsRead = (notificationId: string) => {
        markAsReadMutation.mutate(notificationId)
    }

    const handleNotificationPress = (notification: Notification) => {
        handleMarkAsRead(notification.id)
        if (notification.type === NotificationType.TRAINING_REMINDER
            || notification.data?.action === 'OPEN_TRAINING_SESSION') {
            const sessionId = notification.data?.sessionId
            const programId = notification.data?.programId
            if (sessionId) {
                navigation.navigate('ai_training_tools', {
                    screen: 'AiTrainingCalendar',
                    params: { sessionId, scheduledAt: notification.data?.scheduledAt },
                })
            } else if (programId) {
                navigation.navigate('ai_training_tools', {
                    screen: 'AiTrainingProgram',
                    params: { programId },
                })
            } else {
                navigation.navigate('ai_training_tools', { screen: 'AiTrainingCalendar' })
            }
            return
        }
        if (notification.type === NotificationType.TRAINING_PROGRAM_GENERATED
            || notification.data?.action === 'OPEN_TRAINING_PROGRAM') {
            const programId = notification.data?.programId
            if (programId) {
                navigation.navigate('ai_training_tools', {
                    screen: 'AiTrainingProgram',
                    params: { programId },
                })
            } else {
                navigation.navigate('ai_training_tools')
            }
            return
        }
        const isReportNotification = notification.type === NotificationType.TEAM_MATCH_REPORT
            || notification.data?.action === 'OPEN_TEAM_MATCH_REPORT'
        const isCallupNotification = notification.type === NotificationType.TEAM_MATCH_CALLUP
            || notification.data?.action === 'OPEN_TEAM_MATCH_CALLUP'
        if (isReportNotification || isCallupNotification) {
            const teamId = notification.data?.teamId
            const matchId = notification.data?.matchId
            if (teamId && matchId) {
                navigation.navigate('Main', {
                    screen: 'organizations_teams',
                    params: {
                        teamId,
                        matchId,
                        focus: isCallupNotification ? 'callup' : 'report',
                        notificationId: notification.id,
                        openKey: notification.id + '-' + Date.now(),
                    },
                })
            } else {
                navigation.navigate('Main', { screen: 'organizations_teams' })
            }
            return
        }
        if (notification.type === NotificationType.GUARDIAN_RELATIONSHIP_UPDATED
            || notification.data?.action === 'OPEN_GUARDIAN_SETTINGS') {
            navigation.navigate('Main', { screen: 'settings' })
            return
        }
        if (notification.type === NotificationType.TRAINER_DATA_ACCESS_GRANTED
            || notification.type === NotificationType.TRAINER_DATA_ACCESS_REVOKED
            || notification.data?.action === 'OPEN_TRAINER_PROGRAMS') {
            navigation.navigate('Main', { screen: 'trainer_programs' })
            return
        }
        if (notification.type === NotificationType.TRAINING_PROGRAM_ASSIGNED
            || notification.data?.action === 'OPEN_TRAINING_ASSIGNMENT') {
            navigation.navigate('Main', {
                screen: 'player_training',
                params: { screen: 'AssignedTrainingPrograms' },
            })
            return
        }
        if (notification.type === NotificationType.FRIEND_REQUEST || notification.type === NotificationType.FRIEND_REQUEST_ACCEPTED) {
            navigation.navigate('Main', { screen: 'player_friends' })
            return
        }
        if (notification.type === NotificationType.EVENT_INVITATION
            || notification.type === NotificationType.EVENT_WAITLIST_PROMOTED
            || notification.type === NotificationType.EVENT_CANCELLED) {
            if (notification.type === NotificationType.EVENT_CANCELLED) {
                navigation.navigate('player_events')
            } else {
                const eventId = notification.data?.eventId
                if (eventId) navigation.navigate('player_events', { screen: 'EventDetail', params: { id: eventId } })
            }
        }
    }

    const handleMarkAllAsRead = () => {
        showWarning(
            'Conferma',
            'Sei sicuro di voler segnare tutte le notifiche come lette?',
            () => markAllAsReadMutation.mutate(user.id)
        )
    }

    const handleDeleteAll = () => {
        showWarning(
            'Conferma',
            'Sei sicuro di voler eliminare tutte le notifiche?',
            () => deleteAllMutation.mutate(user.id)
        )
    }

    const getNotificationIcon = (type: NotificationType) => {
        switch (type) {
            case NotificationType.TRAINING_PROGRAM_GENERATED:
                return '🏋️'
            case NotificationType.TRAINING_PROGRAM_ASSIGNED:
                return '📘'
            case NotificationType.TRAINER_DATA_ACCESS_GRANTED:
                return '🔓'
            case NotificationType.TRAINER_DATA_ACCESS_REVOKED:
                return '🔒'
            case NotificationType.GUARDIAN_RELATIONSHIP_UPDATED:
                return '🛡️'
            case NotificationType.TRAINING_REMINDER:
                return '⏰'
            case NotificationType.GOAL_ACHIEVED:
                return '🎯'
            case NotificationType.PROFILE_UPDATED:
                return '👤'
            case NotificationType.TEAM_INVITATION:
                return '👥'
            case NotificationType.VIDEO_ANALYSIS_COMPLETED:
                return '🎥'
            case NotificationType.SYSTEM_ANNOUNCEMENT:
                return '📢'
            case NotificationType.EVENT_INVITATION:
                return '🏀'
            case NotificationType.EVENT_WAITLIST_PROMOTED:
                return '⏳'
            case NotificationType.EVENT_CANCELLED:
                return '❌'
            case NotificationType.FRIEND_REQUEST:
                return '👋'
            case NotificationType.FRIEND_REQUEST_ACCEPTED:
                return '🤝'
            case NotificationType.TEAM_MATCH_REPORT:
            case NotificationType.TEAM_MATCH_CALLUP:
                return '🏀'
            default:
                return '📬'
        }
    }

    const getNotificationColor = (type: NotificationType) => {
        switch (type) {
            case NotificationType.TRAINING_PROGRAM_GENERATED:
                return colors.primary
            case NotificationType.TRAINING_PROGRAM_ASSIGNED:
                return colors.primary
            case NotificationType.TRAINER_DATA_ACCESS_GRANTED:
                return colors.success
            case NotificationType.TRAINER_DATA_ACCESS_REVOKED:
                return colors.warning
            case NotificationType.GUARDIAN_RELATIONSHIP_UPDATED:
                return colors.info
            case NotificationType.TRAINING_REMINDER:
                return colors.success
            case NotificationType.GOAL_ACHIEVED:
                return colors.info
            case NotificationType.PROFILE_UPDATED:
                return colors.info
            case NotificationType.TEAM_INVITATION:
                return colors.warning
            case NotificationType.VIDEO_ANALYSIS_COMPLETED:
                return colors.error
            case NotificationType.SYSTEM_ANNOUNCEMENT:
                return colors.textMuted
            case NotificationType.TEAM_MATCH_REPORT:
            case NotificationType.TEAM_MATCH_CALLUP:
                return colors.info
            default:
                return colors.textMuted
        }
    }

    const formatDate = (dateString: string) => {
        const date = new Date(dateString)
        const now = new Date()
        const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60)

        if (diffInHours < 1) {
            return 'Pochi minuti fa'
        } else if (diffInHours < 24) {
            return `${Math.floor(diffInHours)} ore fa`
        } else if (diffInHours < 48) {
            return 'Ieri'
        } else {
            return date.toLocaleDateString('it-IT')
        }
    }

    const renderNotification = (notification: Notification) => {
        const isUnread = !notification.isRead
        const iconColor = getNotificationColor(notification.type)

        return (
            <TouchableOpacity
                key={notification.id}
                style={[styles.notificationCard, isUnread && styles.unreadCard]}
                onPress={() => handleNotificationPress(notification)}
                accessibilityRole="button"
                accessibilityLabel={`${isUnread ? 'Notifica non letta' : 'Notifica letta'}: ${notification.title}. ${notification.body}. ${formatDate(notification.createdAt)}`}
                accessibilityHint="Apri la sezione collegata alla notifica"
            >
                <View style={styles.notificationHeader}>
                    <View style={styles.notificationIconContainer}>
                        <Text style={[styles.notificationIcon, { color: iconColor }]}>
                            {getNotificationIcon(notification.type)}
                        </Text>
                    </View>
                    <View style={styles.notificationContent}>
                        <Text style={[styles.notificationTitle, isUnread && styles.unreadTitle]}>
                            {notification.title}
                        </Text>
                        <Text style={styles.notificationBody}>
                            {notification.body}
                        </Text>
                        <Text style={styles.notificationTime}>
                            {formatDate(notification.createdAt)}
                        </Text>
                    </View>
                    {isUnread && (
                        <View style={styles.unreadDot} />
                    )}
                </View>
            </TouchableOpacity>
        )
    }

    const handleRefresh = async () => {
        await Promise.all([refetch(), refetchUnreadCount()])
    }

    if (isLoading) {
        return (
            <View style={styles.loadingContainer}>
                <Text style={styles.loadingText}>Caricamento notifiche...</Text>
            </View>
        )
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <Text accessibilityRole="header" style={styles.title}>Notifiche</Text>
                {unreadCount?.count && unreadCount.count > 0 && (
                    <View style={styles.badge}>
                        <Text style={styles.badgeText}>{unreadCount.count}</Text>
                    </View>
                )}
            </View>

            <View style={styles.actions}>
                {unreadCount?.count && unreadCount.count > 0 && (
                    <TouchableOpacity
                        style={styles.actionButton}
                        onPress={handleMarkAllAsRead}
                        disabled={markAllAsReadMutation.isPending}
                        accessibilityRole="button"
                        accessibilityLabel="Segna tutte le notifiche come lette"
                    >
                        <Text style={styles.actionButtonText}>
                            {markAllAsReadMutation.isPending ? 'Elaborazione...' : 'Segna tutte come lette'}
                        </Text>
                    </TouchableOpacity>
                )}
                
                {notifications && notifications.length > 0 && (
                    <TouchableOpacity
                        style={[styles.actionButton, styles.deleteButton]}
                        onPress={handleDeleteAll}
                        disabled={deleteAllMutation.isPending}
                        accessibilityRole="button"
                        accessibilityLabel="Elimina tutte le notifiche"
                    >
                        <Text style={[styles.actionButtonText, styles.deleteButtonText]}>
                            {deleteAllMutation.isPending ? 'Eliminazione...' : 'Elimina tutte'}
                        </Text>
                    </TouchableOpacity>
                )}
            </View>

            <ScrollView
                contentContainerStyle={{ padding: 20 }}
                refreshControl={
                    <RefreshControl refreshing={isFetching} onRefresh={handleRefresh} tintColor={colors.primary} colors={[colors.primary]} />
                }
            >
                {isError ? (
                    <View style={styles.emptyState}>
                        <Text style={styles.emptyText}>Notifiche non disponibili</Text>
                        <Text style={styles.emptySubtext}>Non è stato possibile recuperare le notifiche. Controlla la connessione e riprova.</Text>
                        <TouchableOpacity style={styles.actionButton} onPress={handleRefresh} accessibilityRole="button" accessibilityLabel="Riprova a caricare le notifiche">
                            <Text style={styles.actionButtonText}>Riprova</Text>
                        </TouchableOpacity>
                    </View>
                ) : !notifications || notifications.length === 0 ? (
                    <EmptyState variant="screen" icon="🔔" title="Nessuna notifica" description="Le tue notifiche appariranno qui" />
                ) : (
                    Array.isArray(notifications) ? notifications.map(renderNotification) : []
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
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: colors.background,
    },
    loadingText: {
        color: colors.textPrimary,
        fontSize: 18,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: colors.cardBorder,
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: colors.textPrimary,
    },
    badge: {
        backgroundColor: colors.primary,
        borderRadius: 12,
        paddingHorizontal: 8,
        paddingVertical: 4,
        minWidth: 24,
        alignItems: 'center',
    },
    badgeText: {
        color: colors.textPrimary,
        fontSize: 12,
        fontWeight: '600',
    },
    actions: {
        flexDirection: 'row',
        paddingHorizontal: 20,
        paddingVertical: 10,
        gap: 10,
    },
    actionButton: {
        backgroundColor: colors.cardElevated,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
        flex: 1,
        alignItems: 'center',
    },
    deleteButton: {
        backgroundColor: colors.error,
    },
    actionButtonText: {
        color: colors.textPrimary,
        fontSize: 14,
        fontWeight: '600',
    },
    deleteButtonText: {
        color: colors.textPrimary,
    },
    emptyState: {
        alignItems: 'center',
        marginTop: 100,
    },
    emptyText: {
        color: colors.textPrimary,
        fontSize: 18,
        fontWeight: '600',
        marginBottom: 8,
    },
    emptySubtext: {
        color: colors.textSecondary,
        fontSize: 14,
    },
    notificationCard: {
        backgroundColor: colors.cardElevated,
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
        borderLeftWidth: 3,
        borderLeftColor: colors.cardBorder,
    },
    unreadCard: {
        backgroundColor: colors.surface,
        borderLeftColor: colors.primary,
    },
    notificationHeader: {
        flexDirection: 'row',
        alignItems: 'flex-start',
    },
    notificationIconContainer: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: colors.background,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    notificationIcon: {
        fontSize: 20,
    },
    notificationContent: {
        flex: 1,
    },
    notificationTitle: {
        color: colors.textPrimary,
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 4,
    },
    unreadTitle: {
        fontWeight: '700',
    },
    notificationBody: {
        color: colors.textSecondary,
        fontSize: 14,
        marginBottom: 8,
        lineHeight: 20,
    },
    notificationTime: {
        color: colors.textMuted,
        fontSize: 12,
    },
    unreadDot: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: colors.primary,
        marginLeft: 8,
        marginTop: 4,
    },
})
