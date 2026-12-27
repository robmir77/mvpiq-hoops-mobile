import React, { useContext, useMemo } from 'react'
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
    RefreshControl,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { colors } from '@/shared/theme/colors'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { UserRole } from '@/features/auth/types/auth.types'
import { useRolePermissions } from '@/features/auth/hooks/useRolePermissions'
import { useProfile } from '@/features/profile/hooks/useProfile'
import { useGoals, useUpdateGoal, useDeleteGoal } from '@/features/goals/hooks/useGoals'
import { useOnlineUsers } from '@/features/users/hooks/useOnlineUsers'
import { MainStackParamList } from '@/app/navigation/types'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { Goal } from '@/features/goals/types/goals.types'
import { useNavigationSections } from '@/features/navigation/hooks/useNavigationSections'
import { RoleDashboard, RoleQuickActions, RoleScheduleWidget, RoleRecentNotifications, summarizeCallups, canLoadAdminOnlineUsers } from '@/features/home/components/RoleDashboard'
import { useUnreadNotificationsCount, useUserNotifications } from '@/features/notifications/hooks/useNotifications'
import { getMyTeams, getMyOrganizations, getOrganizationTeams, getTeamMatches, getTeamMatchCallup } from '@/features/teams/api/organizationTeams.api'
import { useGlobalRanking } from '@/features/ranking/hooks/useRanking'
import { getTrainerPlayersProgress } from '@/features/trainerFollow/api/trainerFollow.api'
import { getTrainerPrograms } from '@/features/trainer/api/trainer.api'

type NavigationProp = NativeStackNavigationProp<MainStackParamList>
const percent = (goal: Goal) => Math.max(0, Math.min(100, Number(goal.progressPercentage || 0)))
const priorityRank = { HIGH: 0, MEDIUM: 1, LOW: 2 }
const roleNames: Record<UserRole, string> = {
    [UserRole.ADMIN]: 'Admin',
    [UserRole.CREATOR]: 'Creator',
    [UserRole.GUEST]: 'Guest',
    [UserRole.PLAYER]: 'Player',
    [UserRole.SCOUT]: 'Scout',
    [UserRole.TRAINER]: 'Trainer',
}

export default function HomeScreen() {
    const auth = useContext(AuthContext)
    const { showError, showConfirm } = useGlobalAlert()
    const navigation = useNavigation<NavigationProp>()
    const { getRoleLabel, getRoleColor } = useRolePermissions()
    const queryClient = useQueryClient()
    const updateGoalMutation = useUpdateGoal()
    const deleteGoalMutation = useDeleteGoal()

    const user = auth?.user
    const isAdmin = auth?.activeRole === UserRole.ADMIN
    const isPlayer = auth?.activeRole === UserRole.PLAYER
    const isTrainer = auth?.activeRole === UserRole.TRAINER
    const isScout = auth?.activeRole === UserRole.SCOUT
    const { accessibleSections, isLoading: navigationLoading } = useNavigationSections()
    const hasAdminUsersAccess = canLoadAdminOnlineUsers(auth?.activeRole, accessibleSections)
    const canReadNotifications = accessibleSections.some(section => section.id === 'notifications' || section.id === 'admin_notifications')
    const { data: unreadNotifications } = useUnreadNotificationsCount(canReadNotifications ? user?.id : undefined)
    const { data: userNotifications = [], isLoading: notificationsLoading, isError: notificationsError } = useUserNotifications(canReadNotifications ? user?.id : undefined)
    const notificationRoute = accessibleSections.find(section => section.id === 'notifications' || section.id === 'admin_notifications')?.id
    const unreadCount = unreadNotifications?.count ?? 0
    const hasTeamCalendar = accessibleSections.some(section => section.id === 'organizations_teams') && (isPlayer || auth?.activeRole === UserRole.TRAINER)
    const scheduleWindow = useMemo(() => {
        const today = new Date()
        const from = new Date(today.getFullYear(), today.getMonth(), today.getDate())
        const to = new Date(today.getFullYear(), today.getMonth() + 2, 0, 23, 59, 59, 999)
        return { from: from.toISOString(), to: to.toISOString(), key: `${today.getFullYear()}-${today.getMonth()}` }
    }, [user?.id, auth?.activeRole])
    const myTeamsQuery = useQuery({
        queryKey: ['dashboard-teams', 'mine', user?.id, auth?.activeRole],
        queryFn: getMyTeams,
        enabled: hasTeamCalendar && !!user?.id,
        staleTime: 60_000,
        retry: 1,
    })
    const organizationsQuery = useQuery({
        queryKey: ['dashboard-organizations', 'mine', user?.id, auth?.activeRole],
        queryFn: getMyOrganizations,
        enabled: hasTeamCalendar && isTrainer && !!user?.id,
        staleTime: 60_000,
        retry: 1,
    })
    const managedOrganizations = (organizationsQuery.data ?? []).filter(organization => organization.membershipRole === 'OWNER' || organization.membershipRole === 'ADMIN')
    const organizationTeamQueries = useQueries({
        queries: managedOrganizations.map(organization => ({
            queryKey: ['dashboard-organization-teams', user?.id, auth?.activeRole, organization.id],
            queryFn: () => getOrganizationTeams(organization.id),
            enabled: hasTeamCalendar,
            staleTime: 60_000,
            retry: 1,
        })),
    })
    const organizationTeams = organizationTeamQueries.flatMap(query => query.data ?? [])
    const teamMap = new Map(organizationTeams.map(team => [team.id, team]))
    ;(myTeamsQuery.data ?? []).forEach(team => teamMap.set(team.id, team))
    const dashboardTeams = Array.from(teamMap.values())
    const trainerManagedTeamIds = new Set([
        ...organizationTeams.map(team => team.id),
        ...dashboardTeams.filter(team => team.membershipRole === 'TRAINER').map(team => team.id),
    ])
    const matchQueries = useQueries({
        queries: dashboardTeams.map(team => ({
            queryKey: ['dashboard-team-matches', user?.id, auth?.activeRole, team.id, scheduleWindow.key],
            queryFn: () => getTeamMatches(team.id, scheduleWindow.from, scheduleWindow.to),
            enabled: hasTeamCalendar,
            staleTime: 60_000,
            retry: 1,
        })),
    })
    const now = Date.now()
    const upcomingMatches = matchQueries.flatMap((query, index) =>
        (query.data ?? [])
            .filter(match => (match.status === 'SCHEDULED' || match.status === 'CONFIRMED') && new Date(match.startsAt).getTime() >= now)
            .map(match => ({ ...match, teamName: dashboardTeams[index]?.name ?? 'Squadra' }))
    ).sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())
    const matchesLoading = hasTeamCalendar && (myTeamsQuery.isLoading || (isTrainer && organizationsQuery.isLoading) || organizationTeamQueries.some(query => query.isLoading) || matchQueries.some(query => query.isLoading))
    const matchesError = hasTeamCalendar && (myTeamsQuery.isError || (isTrainer && organizationsQuery.isError) || organizationTeamQueries.some(query => query.isError) || matchQueries.some(query => query.isError))
    const callupTargets = upcomingMatches.filter(match => isPlayer || trainerManagedTeamIds.has(match.teamId)).slice(0, 5)
    const callupQueries = useQueries({
        queries: callupTargets.map(match => ({
            queryKey: ['dashboard-callup', user?.id, auth?.activeRole, match.teamId, match.id],
            queryFn: () => getTeamMatchCallup(match.teamId, match.id),
            enabled: hasTeamCalendar,
            staleTime: 30_000,
            retry: false,
        })),
    })
    const callups = callupQueries.flatMap(query => query.data ? [query.data] : [])
    const callupCounts = summarizeCallups(callups, user?.id ?? '')
    const callupsLoading = hasTeamCalendar && callupQueries.some(query => query.isLoading)
    const callupsError = hasTeamCalendar && callupQueries.some(query => query.isError)
    const callupSummary = { ...callupCounts, loading: callupsLoading, error: callupsError }
    const dashboardFetching = myTeamsQuery.isFetching || organizationsQuery.isFetching ||
        organizationTeamQueries.some(query => query.isFetching) ||
        matchQueries.some(query => query.isFetching) || callupQueries.some(query => query.isFetching)
    const { data: profile, isLoading: profileLoading } = useProfile(isPlayer ? user?.id : undefined)
    const { data: goals = [], isLoading: goalsLoading, isError: goalsError, refetch, isRefetching } = useGoals(isPlayer ? user?.id : undefined)
    const { data: onlineUsers = [], isLoading: onlineUsersLoading, isError: onlineUsersError, isFetching: onlineUsersFetching, refetch: refetchOnlineUsers } = useOnlineUsers(hasAdminUsersAccess ? 15 : undefined)
    const hasTrainerClientsAccess = accessibleSections.some(section => section.id === 'trainer_clients')
    const { data: trainerClients = [], isLoading: trainerClientsLoading, isError: trainerClientsError, isFetching: trainerClientsFetching } = useQuery({
        queryKey: ['dashboard-trainer-clients', user?.id],
        queryFn: () => getTrainerPlayersProgress(user!.id),
        enabled: isTrainer && hasTrainerClientsAccess && !!user?.id,
        staleTime: 60_000,
        retry: 1,
    })
    const hasTrainerProgramsAccess = accessibleSections.some(section => section.id === 'trainer_programs')
    const { data: trainerPrograms = [], isLoading: trainerProgramsLoading, isFetching: trainerProgramsFetching, isError: trainerProgramsError } = useQuery({
        queryKey: ['dashboard-trainer-programs', user?.id],
        queryFn: () => getTrainerPrograms(user!.id),
        enabled: isTrainer && hasTrainerProgramsAccess && !!user?.id,
        staleTime: 60_000,
        retry: 1,
    })
    const hasRankingAccess = accessibleSections.some(section => section.id === 'scout_rankings' || section.id === 'ranking')
    const { data: scoutRanking = [], isLoading: scoutRankingLoading, isError: scoutRankingError } = useGlobalRanking(isScout && hasRankingAccess)
    const activeGoals = goals.filter(g => g.status === 'ACTIVE' && !g.completed)
    const completedGoals = goals.filter(g => g.completed || g.status === 'COMPLETED')
    const averageProgress = activeGoals.length
        ? Math.round(activeGoals.reduce((sum, goal) => sum + percent(goal), 0) / activeGoals.length)
        : 0
    const nextGoals = [...activeGoals].sort((a, b) =>
        priorityRank[a.priority] - priorityRank[b.priority] || percent(b) - percent(a)
    )
    const loading = !auth || auth.isLoading || (isPlayer && (profileLoading || goalsLoading)) || (!isPlayer && !isAdmin && navigationLoading)

    const changeGoalProgress = async (goal: Goal, delta: number) => {
        const next = Math.max(0, Math.min(100, percent(goal) + delta))
        const target = goal.targetValue ?? null
        const current = target && target > 0 ? Number((target * next / 100).toFixed(2)) : (goal.currentValue || 0)
        try {
            await updateGoalMutation.mutateAsync({ goalId: goal.id, data: {
                title: goal.title, description: goal.description || '', priority: goal.priority,
                targetValue: target, currentValue: current, unit: goal.unit || '',
                dueDate: goal.dueDate || null, progressPercentage: next,
                status: next >= 100 ? 'COMPLETED' : 'ACTIVE',
            } })
        } catch {
            showError('Aggiornamento non riuscito', 'Non è stato possibile aggiornare il progresso.')
        }
    }

    const completeGoal = async (goal: Goal) => {
        try {
            await updateGoalMutation.mutateAsync({ goalId: goal.id, data: {
                title: goal.title, description: goal.description || '', priority: goal.priority,
                targetValue: goal.targetValue ?? null, currentValue: goal.targetValue ?? goal.currentValue ?? 0,
                unit: goal.unit || '', dueDate: goal.dueDate || null,
                progressPercentage: 100, status: 'COMPLETED',
            } })
        } catch {
            showError('Operazione non riuscita', 'Non è stato possibile completare il goal.')
        }
    }

    const removeGoal = (goal: Goal) => showConfirm(
        'Eliminare questo obiettivo?',
        'Il goal verrà eliminato definitivamente.',
        'Elimina',
        () => deleteGoalMutation.mutate(goal.id),
        'Annulla',
        'error'
    )

    const refresh = async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['profile'] }),
            queryClient.invalidateQueries({ queryKey: ['goals'] }),
            queryClient.invalidateQueries({ queryKey: ['onlineUsers'] }),
            queryClient.invalidateQueries({ queryKey: ['ranking-global'] }),
            queryClient.invalidateQueries({ queryKey: ['notifications'] }),
            queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] }),
            queryClient.invalidateQueries({ queryKey: ['dashboard-trainer-clients', user?.id] }),
            queryClient.invalidateQueries({ queryKey: ['dashboard-trainer-programs', user?.id] }),
            queryClient.invalidateQueries({ queryKey: ['dashboard-teams'] }),
            queryClient.invalidateQueries({ queryKey: ['dashboard-organizations'] }),
            queryClient.invalidateQueries({ queryKey: ['dashboard-organization-teams'] }),
            queryClient.invalidateQueries({ queryKey: ['dashboard-team-matches'] }),
            queryClient.invalidateQueries({ queryKey: ['dashboard-callup'] }),
        ])
    }

    if (!auth) return null

    if (loading) {
        return <View style={styles.loading}><ActivityIndicator size="large" color={colors.primary} /></View>
    }

    return (
        <ScrollView
            style={styles.container}
            contentContainerStyle={styles.content}
            refreshControl={<RefreshControl refreshing={isAdmin ? onlineUsersFetching : isTrainer ? (trainerClientsFetching || trainerProgramsFetching || dashboardFetching) : isPlayer ? (isRefetching || dashboardFetching) : dashboardFetching} onRefresh={refresh} tintColor={colors.primary} />}
        >
            <View style={styles.header}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.eyebrow}>MVPiQ HOOPS</Text>
                    <Text style={styles.greeting}>Bentornato,</Text>
                    <Text style={styles.username}>{user?.displayName || user?.username || 'Atleta'}</Text>
                    <Text style={[styles.role, { color: getRoleColor() }]}>{getRoleLabel()}</Text>
                    {user?.roles && user.roles.length > 1 && (
                        <View style={styles.roleSwitcher}>
                            {user.roles.map(role => (
                                <TouchableOpacity
                                    key={role}
                                    onPress={() => auth?.setActiveRole(role)}
                                    style={[styles.roleChip, auth?.activeRole === role && styles.roleChipActive]}
                                    activeOpacity={0.75}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Passa al profilo ${roleNames[role]}`}
                                    accessibilityState={{ selected: auth?.activeRole === role }}
                                >
                                    <Text style={[styles.roleChipText, auth?.activeRole === role && styles.roleChipTextActive]}>
                                        {roleNames[role]}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}
                </View>
                <TouchableOpacity style={styles.logout} onPress={() => showConfirm('Uscire da MVPiQ Hoops?', 'Vuoi davvero terminare la sessione?', 'Esci', () => auth.logout(), 'Annulla', 'warning')}>
                    <Text style={styles.logoutText}>Esci</Text>
                </TouchableOpacity>
            </View>

            {isPlayer ? (
                <>
                    <RoleQuickActions role={UserRole.PLAYER} sections={accessibleSections} unreadCount={unreadCount} onNavigate={(route) => navigation.navigate(route as never)} />
                    {canReadNotifications && <RoleRecentNotifications notifications={userNotifications} loading={notificationsLoading} error={notificationsError} onRetry={refresh} onNavigate={() => notificationRoute && navigation.navigate(notificationRoute as never)} />}
                    {hasTeamCalendar && <RoleScheduleWidget role={UserRole.PLAYER} matches={upcomingMatches} callupSummary={callupSummary} loading={matchesLoading} error={matchesError} onRetry={refresh} onNavigate={() => navigation.navigate('organizations_teams' as never)} />}
                    <View style={styles.hero}>
                        <View style={styles.heroTop}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.heroEyebrow}>IL TUO PERCORSO</Text>
                                <Text style={styles.heroTitle}>Ogni allenamento conta.</Text>
                                <Text style={styles.heroSubtitle}>Piccoli progressi, grandi risultati. Oggi fai un passo avanti.</Text>
                            </View>
                            <Text style={styles.heroBall}>🏀</Text>
                        </View>
                        <View style={styles.heroStats}>
                            <View style={styles.heroStat}>
                                <Text style={styles.heroValue}>{profile?.level || '—'}</Text>
                                <Text style={styles.heroLabel}>Livello</Text>
                            </View>
                            <View style={styles.statDivider} />
                            <View style={styles.heroStat}>
                                <Text style={styles.heroValue}>{activeGoals.length}</Text>
                                <Text style={styles.heroLabel}>In corso</Text>
                            </View>
                            <View style={styles.statDivider} />
                            <View style={styles.heroStat}>
                                <Text style={styles.heroValue}>{completedGoals.length}</Text>
                                <Text style={styles.heroLabel}>Raggiunti</Text>
                            </View>
                        </View>
                    </View>

                    <View style={styles.sectionHeader}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.sectionTitle}>La tua crescita</Text>
                            <Text style={styles.sectionSubtitle}>Il riepilogo dei tuoi obiettivi</Text>
                        </View>
                        <Text style={styles.link}>{activeGoals.length} attivi</Text>
                    </View>

                    <View style={styles.progressSummary}>
                        <View style={styles.progressSummaryTop}>
                            <Text style={styles.progressSummaryTitle}>Avanzamento medio</Text>
                            <Text style={styles.progressSummaryValue}>{averageProgress}%</Text>
                        </View>
                        <View style={styles.track}><View style={[styles.fill, { width: `${averageProgress}%` }]} /></View>
                        <Text style={styles.progressHint}>
                            {activeGoals.length === 0
                                ? 'Imposta un obiettivo e inizia a costruire il tuo percorso.'
                                : 'La costanza è il tuo vantaggio: continua così.'}
                        </Text>
                    </View>

                    <View style={styles.sectionHeader}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.sectionTitle}>Obiettivi in evidenza</Text>
                            <Text style={styles.sectionSubtitle}>Le prossime sfide da affrontare</Text>
                        </View>
                        <TouchableOpacity style={styles.addSmall} onPress={() => navigation.navigate('GoalWizard')}>
                            <Text style={styles.addSmallText}>+ Crea</Text>
                        </TouchableOpacity>
                    </View>

                    {goalsError ? (
                        <View style={styles.emptyCard}>
                            <Text style={styles.emptyTitle}>Non riesco a caricare gli obiettivi</Text>
                            <TouchableOpacity onPress={() => refetch()}><Text style={styles.link}>Riprova</Text></TouchableOpacity>
                        </View>
                    ) : nextGoals.length === 0 ? (
                        <View style={styles.emptyCard}>
                            <Text style={styles.emptyEmoji}>🎯</Text>
                            <Text style={styles.emptyTitle}>La prossima sfida parte da te</Text>
                            <Text style={styles.emptyText}>Crea il tuo primo obiettivo: scegli cosa migliorare e trasformalo in un traguardo concreto.</Text>
                            <TouchableOpacity style={styles.primaryButton} onPress={() => navigation.navigate('GoalWizard')}>
                                <Text style={styles.primaryButtonText}>Crea il mio primo obiettivo</Text>
                            </TouchableOpacity>
                        </View>
                    ) : nextGoals.map(goal => (
                        <View key={goal.id} style={styles.goalCard}>
                            <View style={styles.goalTop}>
                                <View style={styles.goalTitleWrap}>
                                    <Text style={styles.goalTitle}>{goal.title}</Text>
                                    <Text style={styles.goalMeta}>
                                        {goal.priority === 'HIGH' ? 'Priorità alta' : goal.priority === 'LOW' ? 'Priorità bassa' : 'Priorità media'}
                                        {goal.dueDate ? ` · Scadenza ${goal.dueDate}` : ''}
                                    </Text>
                                </View>
                                <Text style={styles.goalPercent}>{percent(goal)}%</Text>
                            </View>
                            <View style={styles.track}><View style={[styles.fill, { width: `${percent(goal)}%` }]} /></View>
                            {!!goal.description && <Text style={styles.goalDescription} numberOfLines={2}>{goal.description}</Text>}
                            <View style={styles.goalActions}>
                                <TouchableOpacity style={styles.goalAction} onPress={() => changeGoalProgress(goal, -10)} disabled={updateGoalMutation.isPending}><Text style={styles.goalActionText}>−10%</Text></TouchableOpacity>
                                <TouchableOpacity style={styles.goalAction} onPress={() => changeGoalProgress(goal, 10)} disabled={updateGoalMutation.isPending}><Text style={styles.goalActionText}>＋10%</Text></TouchableOpacity>
                                <TouchableOpacity style={styles.goalComplete} onPress={() => completeGoal(goal)} disabled={updateGoalMutation.isPending}><Text style={styles.goalCompleteText}>✓ Completa</Text></TouchableOpacity>
                                <TouchableOpacity style={styles.goalDelete} onPress={() => removeGoal(goal)} disabled={deleteGoalMutation.isPending}><Text style={styles.goalDeleteText}>Elimina</Text></TouchableOpacity>
                            </View>
                        </View>
                    ))}

                    {completedGoals.length > 0 && (
                        <View style={styles.completedBanner}>
                            <Text style={styles.completedIcon}>🏆</Text>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.completedTitle}>{completedGoals.length} traguard{completedGoals.length === 1 ? 'o raggiunto' : 'i raggiunti'}</Text>
                                <Text style={styles.completedText}>Ogni obiettivo completato è un passo avanti.</Text>
                            </View>
                            <Text style={styles.link}>Ottimo lavoro!</Text>
                        </View>
                    )}
                </>
            ) : isAdmin ? (
                <>
                    <RoleQuickActions role={UserRole.ADMIN} sections={accessibleSections} unreadCount={unreadCount} onNavigate={(route) => navigation.navigate(route as never)} />
                    {canReadNotifications && <RoleRecentNotifications notifications={userNotifications} loading={notificationsLoading} error={notificationsError} onRetry={refresh} onNavigate={() => notificationRoute && navigation.navigate(notificationRoute as never)} />}
{hasAdminUsersAccess && (
                    <View style={styles.adminCard}>
                        <View style={styles.adminHeader}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.sectionTitle}>Panoramica piattaforma</Text>
                                <Text style={styles.sectionSubtitle}>Attività rilevata negli ultimi 15 minuti</Text>
                            </View>
                            <TouchableOpacity onPress={() => refetchOnlineUsers()} accessibilityRole="button">
                                <Text style={styles.link}>Aggiorna</Text>
                            </TouchableOpacity>
                        </View>
                        <View style={styles.adminMetrics}>
                            <View style={styles.adminMetric}>
                                <Text style={styles.adminMetricValue}>{onlineUsersLoading ? '—' : onlineUsers.length}</Text>
                                <Text style={styles.adminMetricLabel}>Utenti attivi</Text>
                            </View>
                            {canReadNotifications && (
                                <View style={styles.adminMetric}>
                                    <Text style={styles.adminMetricValue}>{unreadCount}</Text>
                                    <Text style={styles.adminMetricLabel}>Notifiche da leggere</Text>
                                </View>
                            )}
                        </View>
                        {onlineUsersLoading ? <ActivityIndicator color={colors.primary} /> : onlineUsersError ? (
                            <View style={styles.adminEmpty}>
                                <Text style={styles.emptyText}>Non è stato possibile caricare gli utenti attivi.</Text>
                                <TouchableOpacity onPress={() => refetchOnlineUsers()}><Text style={styles.link}>Riprova</Text></TouchableOpacity>
                            </View>
                        ) : onlineUsers.length === 0 ? (
                            <View style={styles.adminEmpty}>
                                <Text style={styles.emptyText}>Nessun utente online negli ultimi 15 minuti.</Text>
                            </View>
                        ) : (
                            <>
                                <Text style={styles.adminListTitle}>Ultimi utenti attivi</Text>
                                {onlineUsers.slice(0, 6).map(item => (
                                    <View key={item.userId} style={styles.onlineRow}>
                                        <View style={{ flex: 1 }}>
                                            <Text style={styles.goalTitle}>{item.displayName || item.username}</Text>
                                            <Text style={styles.goalMeta}>{item.roles?.[0] || 'Utente'}</Text>
                                        </View>
                                        <Text style={styles.onlineStatus}>{item.activityType || 'Attivo'}</Text>
                                    </View>
                                ))}
                                {onlineUsers.length > 6 && <TouchableOpacity onPress={() => navigation.navigate('admin_users' as never)}><Text style={styles.link}>Vedi tutti ({onlineUsers.length})</Text></TouchableOpacity>}
                            </>
                        )}
                    </View>
                    )}
                </>
            ) : (
                <RoleDashboard
                    role={auth.activeRole ?? UserRole.GUEST}
                    sections={accessibleSections}
                    unreadCount={unreadCount}
                    upcomingMatches={upcomingMatches}
                    matchesLoading={matchesLoading}
                    matchesError={matchesError}
                    callupSummary={callupSummary}
                    recentNotifications={userNotifications}
                    notificationsLoading={notificationsLoading}
                    notificationsError={notificationsError}
                    onRetry={refresh}
                    notificationRoute={notificationRoute}
                    scoutRanking={scoutRanking}
                    scoutRankingLoading={scoutRankingLoading}
                    scoutRankingError={scoutRankingError}
                    trainerClients={trainerClients}
                    trainerClientsLoading={trainerClientsLoading}
                    trainerClientsError={trainerClientsError}
                    trainerPrograms={trainerPrograms}
                    trainerProgramsLoading={trainerProgramsLoading}
                    trainerProgramsError={trainerProgramsError}
                    onNavigate={(route) => navigation.navigate(route as never)}
                />
            )}
        </ScrollView>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { paddingHorizontal: 20, paddingTop: 38, paddingBottom: 36 },
    loading: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
    header: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
    eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 2, marginBottom: 5 },
    greeting: { color: colors.textSecondary, fontSize: 16 },
    username: { color: colors.textPrimary, fontSize: 28, fontWeight: '800', marginTop: 1 },
    role: { fontSize: 12, fontWeight: '700', marginTop: 5 },
    roleSwitcher: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
    roleChip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, backgroundColor: colors.cardElevated, borderWidth: 1, borderColor: colors.cardBorder },
    roleChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
    roleChipText: { color: colors.textPrimary, fontSize: 10, fontWeight: '700' },
    roleChipTextActive: { color: colors.background },
    logout: { backgroundColor: colors.cardElevated, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10, borderWidth: 1, borderColor: colors.cardBorder },
    logoutText: { color: colors.textPrimary, fontWeight: '700', fontSize: 12 },
    hero: { backgroundColor: colors.surface, borderRadius: 22, padding: 20, marginBottom: 27, borderWidth: 1, borderColor: colors.cardBorder },
    heroTop: { flexDirection: 'row', alignItems: 'center' },
    heroEyebrow: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.8, marginBottom: 9 },
    heroTitle: { color: colors.textPrimary, fontSize: 22, fontWeight: '800', lineHeight: 28 },
    heroSubtitle: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 7, maxWidth: 250 },
    heroBall: { fontSize: 48, marginLeft: 8 },
    heroStats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', marginTop: 22, paddingTop: 17, borderTopWidth: 1, borderTopColor: colors.cardBorder },
    heroStat: { alignItems: 'center', flex: 1 },
    heroValue: { color: colors.primary, fontSize: 22, fontWeight: '800' },
    heroLabel: { color: colors.textSecondary, fontSize: 11, marginTop: 4 },
    statDivider: { height: 30, width: 1, backgroundColor: colors.cardBorder },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 13, marginTop: 3 },
    sectionTitle: { color: colors.textPrimary, fontSize: 19, fontWeight: '800' },
    sectionSubtitle: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
    link: { color: colors.primary, fontSize: 13, fontWeight: '800' },
    progressSummary: { backgroundColor: colors.surface, borderRadius: 16, padding: 17, marginBottom: 25, borderWidth: 1, borderColor: colors.cardBorder },
    progressSummaryTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    progressSummaryTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
    progressSummaryValue: { color: colors.primary, fontSize: 22, fontWeight: '800' },
    track: { height: 8, backgroundColor: colors.cardBorder, borderRadius: 10, overflow: 'hidden' },
    fill: { height: 8, backgroundColor: colors.primary, borderRadius: 10 },
    progressHint: { color: colors.textMuted, fontSize: 11, marginTop: 10, lineHeight: 16 },
    addSmall: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 10 },
    addSmallText: { color: colors.background, fontWeight: '800', fontSize: 12 },
    goalCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 16, padding: 16, marginBottom: 11 },
    goalTop: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
    goalTitleWrap: { flex: 1, paddingRight: 10 },
    goalTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
    goalMeta: { color: colors.textMuted, fontSize: 11, marginTop: 5 },
    goalPercent: { color: colors.primary, fontSize: 18, fontWeight: '800' },
    goalDescription: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 10 },
    goalActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7, marginTop: 13 },
    goalAction: { paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.cardBorder, borderRadius: 9 },
    goalActionText: { color: colors.textPrimary, fontWeight: '800', fontSize: 11 },
    goalComplete: { paddingHorizontal: 10, paddingVertical: 8, backgroundColor: colors.successBorder, borderRadius: 9 },
    goalCompleteText: { color: colors.textPrimary, fontWeight: '800', fontSize: 11 },
    goalDelete: { paddingHorizontal: 8, paddingVertical: 8 },
    goalDeleteText: { color: colors.error, fontWeight: '700', fontSize: 11 },
    emptyCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 18, padding: 22, alignItems: 'center', marginBottom: 16 },
    emptyEmoji: { fontSize: 34, marginBottom: 9 },
    emptyTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', textAlign: 'center' },
    emptyText: { color: colors.textMuted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8, marginBottom: 16 },
    primaryButton: { backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 12, borderRadius: 12 },
    primaryButtonText: { color: colors.background, fontWeight: '800', fontSize: 13 },
    completedBanner: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.successBorder, borderWidth: 1, borderRadius: 15, padding: 14, marginTop: 14 },
    completedIcon: { fontSize: 27, marginRight: 12 },
    completedTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
    completedText: { color: colors.textSecondary, fontSize: 11, marginTop: 4 },
    adminCard: { backgroundColor: colors.surface, borderRadius: 18, padding: 18, borderWidth: 1, borderColor: colors.cardBorder },
    adminHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
    adminMetrics: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    adminMetric: { flex: 1, backgroundColor: colors.background, borderRadius: 12, padding: 14, borderWidth: 1, borderColor: colors.cardBorder },
    adminMetricValue: { color: colors.primary, fontSize: 28, fontWeight: '900' },
    adminMetricLabel: { color: colors.textSecondary, fontSize: 11, marginTop: 4 },
    adminListTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800', marginBottom: 4 },
    adminEmpty: { paddingVertical: 12 },
    onlineRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.cardBorder },
    onlineStatus: { color: colors.success, fontSize: 11, fontWeight: '700' },
})
