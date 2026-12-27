import React from 'react'
import { ActivityIndicator, Text, TouchableOpacity, View, StyleSheet } from 'react-native'
import { NavigationSection, UserRole } from '@/features/auth/types/auth.types'
import { TeamMatch, TeamMatchCallup } from '@/features/teams/api/organizationTeams.api'
import { Notification } from '@/features/notifications/types/notifications.types'
import { RankingItem } from '@/features/ranking/types/ranking.types'
import { TrainingProgram } from '@/features/trainer/api/trainer.api'
import { colors } from '@/shared/theme/colors'

export type CallupDashboardSummary = {
    playerPending: number
    trainerDrafts: number
    trainerPendingResponses: number
    loading: boolean
    error: boolean
}

export const summarizeCallups = (callups: TeamMatchCallup[], userId: string) => ({
    playerPending: callups.filter(callup => callup.status === 'PUBLISHED' && callup.players.some(player => player.userId === userId && player.responseStatus === 'PENDING')).length,
    trainerDrafts: callups.filter(callup => callup.status === 'DRAFT' || callup.status === 'NOT_CREATED').length,
    trainerPendingResponses: callups.filter(callup => callup.status === 'PUBLISHED').reduce((total, callup) => total + callup.players.filter(player => player.responseStatus === 'PENDING').length, 0),
})

type DashboardAction = {
    sectionIds: string[]
    title: string
    description: string
}

type RoleDashboardProps = {
    role: UserRole
    sections: NavigationSection[]
    unreadCount?: number
    upcomingMatches?: Array<TeamMatch & { teamName: string }>
    matchesLoading?: boolean
    matchesError?: boolean
    callupSummary?: CallupDashboardSummary
    recentNotifications?: Notification[]
    notificationsLoading?: boolean
    notificationsError?: boolean
    notificationRoute?: string
    scoutRanking?: RankingItem[]
    scoutRankingLoading?: boolean
    scoutRankingError?: boolean
    trainerClients?: any[]
    trainerClientsLoading?: boolean
    trainerClientsError?: boolean
    trainerPrograms?: TrainingProgram[]
    trainerProgramsLoading?: boolean
    trainerProgramsError?: boolean
    onNavigate: (route: string) => void
    onRetry?: () => void
}

const ROLE_COPY: Record<UserRole, { eyebrow: string; title: string; description: string }> = {
    [UserRole.PLAYER]: {
        eyebrow: 'IL TUO PERCORSO',
        title: 'La tua crescita, un passo alla volta.',
        description: 'Allenamenti, progressi e attività della tua squadra in un unico spazio.',
    },
    [UserRole.TRAINER]: {
        eyebrow: 'AREA TRAINER',
        title: 'La tua squadra parte da qui.',
        description: 'Gestisci atleti, programmi e attività delle squadre per cui sei autorizzato.',
    },
    [UserRole.SCOUT]: {
        eyebrow: 'AREA SCOUT',
        title: 'Scopri nuovi talenti.',
        description: 'Cerca atleti e consulta classifiche e profili in base alle autorizzazioni disponibili.',
    },
    [UserRole.CREATOR]: {
        eyebrow: 'AREA CREATOR',
        title: 'Il tuo spazio editoriale.',
        description: 'Qui troverai gli strumenti per organizzare e pubblicare contenuti autorizzati.',
    },
    [UserRole.ADMIN]: {
        eyebrow: 'AREA AMMINISTRAZIONE',
        title: 'Controllo e gestione della piattaforma.',
        description: 'Accedi agli strumenti amministrativi consentiti dal tuo ruolo.',
    },
    [UserRole.GUEST]: {
        eyebrow: 'SCOPRI MVPIQ HOOPS',
        title: 'Entra nel mondo del basket.',
        description: 'Scopri eventi e video pubblici della community, senza accedere a informazioni private.',
    },
}

const ROLE_ACTIONS: Record<UserRole, DashboardAction[]> = {
    [UserRole.PLAYER]: [
        { sectionIds: ['player_workouts'], title: 'Workout', description: 'Sessioni e attività' },
        { sectionIds: ['manual_workout'], title: 'Workout manuale', description: 'Registra una sessione' },
        { sectionIds: ['game_scoreboard'], title: 'Tabellone', description: 'Segui il punteggio delle partite' },
        { sectionIds: ['player_training'], title: 'Allenamenti', description: 'Percorsi di allenamento' },
        { sectionIds: ['organizations_teams'], title: 'Squadre', description: 'Squadra, partite e convocazioni' },
        { sectionIds: ['notifications'], title: 'Notifiche', description: 'Aggiornamenti e avvisi' },
        { sectionIds: ['player_stats'], title: 'Statistiche', description: 'Progressi e prestazioni' },
        { sectionIds: ['ranking'], title: 'Ranking', description: 'Consulta le classifiche' },
        { sectionIds: ['player_friends'], title: 'Community', description: 'Contatti e connessioni' },
        { sectionIds: ['player_cv'], title: 'CV atleta', description: 'Il tuo profilo sportivo' },
        { sectionIds: ['player_journal'], title: 'Diario', description: 'Note e percorso personale' },
        { sectionIds: ['player_events'], title: 'Eventi', description: 'Eventi e appuntamenti' },
        { sectionIds: ['player_media'], title: 'Media', description: 'Video e contenuti disponibili' },
    ],
    [UserRole.TRAINER]: [
        { sectionIds: ['trainer_clients'], title: 'Atleti', description: 'Atleti e gruppi autorizzati' },
        { sectionIds: ['scout_search'], title: 'Scopri atleti', description: 'Ricerca profili pubblici' },
        { sectionIds: ['trainer_programs'], title: 'Programmi', description: 'Programmi di allenamento' },
        { sectionIds: ['trainer_exercises'], title: 'Esercizi', description: 'Catalogo e schede' },
        { sectionIds: ['trainer_ai'], title: 'AI Training', description: 'Supporto alla preparazione' },
        { sectionIds: ['organizations_teams'], title: 'Squadre', description: 'Roster, calendario e convocazioni' },
        { sectionIds: ['ranking'], title: 'Ranking', description: 'Consulta le classifiche' },
        { sectionIds: ['player_events'], title: 'Eventi', description: 'Eventi e appuntamenti' },
        { sectionIds: ['player_media'], title: 'Media', description: 'Video e contenuti disponibili' },
        { sectionIds: ['player_friends'], title: 'Community', description: 'Contatti e connessioni' },
        { sectionIds: ['notifications'], title: 'Notifiche', description: 'Aggiornamenti e risposte' },
    ],
    [UserRole.SCOUT]: [
        { sectionIds: ['scout_search'], title: 'Cerca atleti', description: 'Discovery e filtri' },
        { sectionIds: ['scout_rankings', 'ranking'], title: 'Ranking', description: 'Classifiche disponibili' },
        { sectionIds: ['notifications'], title: 'Notifiche', description: 'Aggiornamenti e avvisi' },
    ],
    [UserRole.CREATOR]: [
        { sectionIds: ['creator_content'], title: 'Contenuti', description: 'Carica e condividi video' },
        { sectionIds: ['notifications'], title: 'Notifiche', description: 'Aggiornamenti e avvisi' },
    ],
    [UserRole.ADMIN]: [
        { sectionIds: ['admin_users'], title: 'Utenti', description: 'Account e attività' },
        { sectionIds: ['admin_subscriptions'], title: 'Abbonamenti', description: 'Gestione abbonamenti' },
        { sectionIds: ['admin_notifications'], title: 'Notifiche', description: 'Gestione comunicazioni' },
        { sectionIds: ['admin_checklist'], title: 'Checklist', description: 'Strumenti di controllo' },
        { sectionIds: ['admin_gamification'], title: 'Gamification', description: 'Gestione delle dinamiche di gioco' },
    ],
    [UserRole.GUEST]: [
        { sectionIds: ['player_events'], title: 'Eventi', description: 'Scopri gli eventi pubblici' },
        { sectionIds: ['player_media'], title: 'Media', description: 'Video pubblici della community' },
    ],
}

export const getAvailableActions = (role: UserRole, sections: NavigationSection[]) =>
    ROLE_ACTIONS[role].flatMap(action => {
        const match = sections.find(section => action.sectionIds.includes(section.id) && section.accessible)
        return match ? [{ ...action, route: match.id }] : []
    })

/** Prevent Admin-only dashboard requests when the backend has not granted the section. */
export const canLoadAdminOnlineUsers = (role: UserRole | null | undefined, sections: NavigationSection[]) =>
    role === UserRole.ADMIN && sections.some(section => section.id === 'admin_users' && section.accessible)


const RetryAction: React.FC<{ onRetry?: () => void }> = ({ onRetry }) => onRetry ? (
    <TouchableOpacity onPress={onRetry} style={styles.scheduleLink} activeOpacity={0.75} accessibilityRole="button">
        <Text style={styles.scheduleLinkText}>Riprova</Text>
    </TouchableOpacity>
) : null

export const RoleQuickActions: React.FC<RoleDashboardProps> = ({ role, sections, unreadCount = 0, onNavigate }) => {
    const actions = getAvailableActions(role, sections)
    if (!actions.length) return null

    return (
        <View style={styles.section}>
            <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.sectionTitle}>Accesso rapido</Text>
                    <Text style={styles.sectionSubtitle}>Le funzioni principali del tuo ruolo</Text>
                </View>
            </View>
            <View style={styles.grid}>
                {actions.map(action => (
                    <TouchableOpacity
                        key={action.route}
                        style={styles.actionCard}
                        onPress={() => onNavigate(action.route)}
                        activeOpacity={0.75}
                        accessibilityRole="button"
                        accessibilityLabel={`${action.title}. ${action.description}`}
                        accessibilityHint={`Apre la sezione ${action.title}.`}
                    >
                        <Text style={styles.actionTitle}>{action.title}</Text>
                        <Text style={styles.actionDescription}>{(action.sectionIds.includes('notifications') || action.sectionIds.includes('admin_notifications')) && unreadCount > 0 ? `${unreadCount} ${unreadCount === 1 ? 'notifica da leggere' : 'notifiche da leggere'}` : action.description}</Text>
                        <Text style={styles.actionArrow}>›</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    )
}

export const RoleDashboard: React.FC<RoleDashboardProps> = ({ role, sections, unreadCount = 0, upcomingMatches = [], matchesLoading = false, matchesError = false, callupSummary, recentNotifications = [], notificationsLoading = false, notificationsError = false, notificationRoute, onRetry, scoutRanking = [], scoutRankingLoading = false, scoutRankingError = false, trainerClients = [], trainerClientsLoading = false, trainerClientsError = false, trainerPrograms = [], trainerProgramsLoading = false, trainerProgramsError = false, onNavigate }) => {
    const copy = ROLE_COPY[role]
    const actions = getAvailableActions(role, sections)
    const emptyMessage = role === UserRole.GUEST
        ? 'Consulta gli eventi e i video pubblici disponibili. I contenuti privati restano protetti.'
        : role === UserRole.CREATOR
            ? 'La sezione Contenuti non è al momento abilitata per questo profilo. Le funzioni disponibili compariranno qui quando saranno attive.'
            : role === UserRole.SCOUT
                ? 'Non risultano strumenti di scouting abilitati per il profilo attivo. Verifica le autorizzazioni del tuo account.'
                : role === UserRole.TRAINER
                    ? 'Non risultano funzioni Trainer abilitate per il profilo attivo. Verifica le autorizzazioni del tuo account.'
                    : 'Non risultano funzioni disponibili per il ruolo attivo. Verifica le autorizzazioni del tuo account.'

    return (
        <View style={styles.container}>
            <View style={styles.hero}>
                <Text style={styles.eyebrow}>{copy.eyebrow}</Text>
                <Text style={styles.heroTitle}>{copy.title}</Text>
                <Text style={styles.heroDescription}>{copy.description}</Text>
            </View>
            <View style={styles.section}>
                <View style={styles.sectionHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.sectionTitle}>Accesso rapido</Text>
                        <Text style={styles.sectionSubtitle}>Solo funzioni abilitate per il ruolo attivo</Text>
                    </View>
                </View>
                {actions.length ? (
                    <View style={styles.grid}>
                        {actions.map(action => (
                            <TouchableOpacity
                                key={action.route}
                                style={styles.actionCard}
                                onPress={() => onNavigate(action.route)}
                                activeOpacity={0.75}
                                accessibilityRole="button"
                                accessibilityLabel={`${action.title}. ${action.description}`}
                                accessibilityHint={`Apre la sezione ${action.title}.`}
                            >
                                <Text style={styles.actionTitle}>{action.title}</Text>
                                <Text style={styles.actionDescription}>{(action.sectionIds.includes('notifications') || action.sectionIds.includes('admin_notifications')) && unreadCount > 0 ? `${unreadCount} ${unreadCount === 1 ? 'notifica da leggere' : 'notifiche da leggere'}` : action.description}</Text>
                                <Text style={styles.actionArrow}>›</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                ) : (
                    <View style={styles.emptyCard}>
                        <Text style={styles.emptyTitle}>{role === UserRole.GUEST ? 'Scopri la community' : 'Nessuna funzione disponibile'}</Text>
                        <Text style={styles.emptyText}>{emptyMessage}</Text>
                    </View>
                )}
            </View>
            {role === UserRole.SCOUT && sections.some(section => section.id === 'scout_rankings' || section.id === 'ranking') && (
                <RoleScoutRanking items={scoutRanking} loading={scoutRankingLoading} error={scoutRankingError} onRetry={onRetry} onNavigate={() => onNavigate(sections.find(section => section.id === 'scout_rankings' || section.id === 'ranking')!.id)} />
            )}
            {(sections.some(section => section.id === 'notifications' || section.id === 'admin_notifications')) && notificationRoute && (
                <RoleRecentNotifications notifications={recentNotifications} loading={notificationsLoading} error={notificationsError} onRetry={onRetry} onNavigate={() => onNavigate(notificationRoute)} />
            )}
            {role === UserRole.TRAINER && sections.some(section => section.id === 'trainer_clients') && (
                <RoleTrainerClients items={trainerClients} loading={trainerClientsLoading} error={trainerClientsError} onRetry={onRetry} onNavigate={() => onNavigate('trainer_clients')} />
            )}
            {role === UserRole.TRAINER && sections.some(section => section.id === 'trainer_programs') && (
                <RoleTrainerPrograms items={trainerPrograms} loading={trainerProgramsLoading} error={trainerProgramsError} onRetry={onRetry} onNavigate={() => onNavigate('trainer_programs')} />
            )}
            {role === UserRole.TRAINER && sections.some(section => section.id === 'organizations_teams') && (
                <RoleScheduleWidget role={role} matches={upcomingMatches} callupSummary={callupSummary} loading={matchesLoading} error={matchesError} onRetry={onRetry} onNavigate={() => onNavigate('organizations_teams')} />
            )}
        </View>
    )
}

export const RoleScoutRanking: React.FC<{
    items: RankingItem[]
    loading: boolean
    error: boolean
    onNavigate: () => void
    onRetry?: () => void
}> = ({ items, loading, error, onNavigate, onRetry }) => {
    const topPlayers = [...items].sort((a, b) => (a.rankPosition ?? 9999) - (b.rankPosition ?? 9999)).slice(0, 5)
    return (
        <View style={styles.section}>
            <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.sectionTitle}>Talenti in evidenza</Text>
                    <Text style={styles.sectionSubtitle}>Prime posizioni del ranking globale</Text>
                </View>
            </View>
            <View style={styles.scheduleCard}>
                {loading ? <ActivityIndicator color={colors.primary} /> : error ? (
                    <><Text style={styles.emptyText}>Il ranking non è al momento disponibile.</Text><RetryAction onRetry={onRetry} /></>
                ) : topPlayers.length === 0 ? (
                    <Text style={styles.emptyText}>Non ci sono ancora posizioni disponibili nel ranking.</Text>
                ) : topPlayers.map((player, index) => (
                    <View key={player.playerId || player.id} style={styles.matchRow}>
                        <Text style={styles.rankPosition}>#{player.rankPosition ?? index + 1}</Text>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.matchOpponent}>{player.playerName || 'Atleta'}</Text>
                            <Text style={styles.matchMeta}>{player.roleCode || 'Ruolo non indicato'} · Score {player.score}</Text>
                        </View>
                    </View>
                ))}
                <TouchableOpacity onPress={onNavigate} style={styles.scheduleLink} accessibilityRole="button">
                    <Text style={styles.scheduleLinkText}>Apri ranking completo</Text>
                </TouchableOpacity>
            </View>
        </View>
    )
}

export const RoleRecentNotifications: React.FC<{
    notifications: Notification[]
    loading: boolean
    error: boolean
    onNavigate: () => void
    onRetry?: () => void
}> = ({ notifications, loading, error, onNavigate, onRetry }) => {
    const recent = [...notifications].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 3)
    return (
        <View style={styles.section}>
            <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.sectionTitle}>Attività recenti</Text>
                    <Text style={styles.sectionSubtitle}>Gli ultimi aggiornamenti del tuo account</Text>
                </View>
            </View>
            <View style={styles.scheduleCard}>
                {loading ? <ActivityIndicator color={colors.primary} /> : error ? (
                    <><Text style={styles.emptyText}>Le attività recenti non sono al momento disponibili.</Text><RetryAction onRetry={onRetry} /></>
                ) : recent.length === 0 ? (
                    <Text style={styles.emptyText}>Non ci sono aggiornamenti recenti.</Text>
                ) : recent.map(notification => {
                    const date = new Date(notification.createdAt)
                    const dateLabel = Number.isNaN(date.getTime()) ? '' : date.toLocaleDateString('it-IT', { day: '2-digit', month: 'short' })
                    return (
                        <View key={notification.id} style={styles.matchRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.matchOpponent}>{notification.title}</Text>
                                <Text style={styles.matchMeta} numberOfLines={2}>{notification.body}</Text>
                            </View>
                            <View style={styles.notificationMeta}>
                                {!notification.isRead && <Text style={styles.notificationUnread}>NUOVA</Text>}
                                <Text style={styles.matchMeta}>{dateLabel}</Text>
                            </View>
                        </View>
                    )
                })}
                <TouchableOpacity onPress={onNavigate} style={styles.scheduleLink} accessibilityRole="button">
                    <Text style={styles.scheduleLinkText}>Apri tutte le notifiche</Text>
                </TouchableOpacity>
            </View>
        </View>
    )
}

export const RoleTrainerClients: React.FC<{
    items: any[]
    loading: boolean
    error: boolean
    onNavigate: () => void
    onRetry?: () => void
}> = ({ items, loading, error, onNavigate, onRetry }) => (
    <View style={styles.section}>
        <View style={styles.sectionHeader}>
            <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>I tuoi atleti</Text>
                <Text style={styles.sectionSubtitle}>Atleti che segui e di cui monitori i progressi</Text>
            </View>
        </View>
        <View style={styles.scheduleCard}>
            {loading ? <ActivityIndicator color={colors.primary} /> : error ? (
                <><Text style={styles.emptyText}>Il riepilogo degli atleti non è al momento disponibile.</Text><RetryAction onRetry={onRetry} /></>
            ) : items.length === 0 ? (
                <Text style={styles.emptyText}>Non segui ancora atleti. Puoi iniziare dalla sezione Atleti.</Text>
            ) : (
                <>
                    <Text style={styles.callupText}>{items.length} {items.length === 1 ? 'atleta seguito' : 'atleti seguiti'}</Text>
                    {items.slice(0, 3).map((item, index) => {
                        const name = item.displayName || item.playerName || item.username || 'Atleta'
                        return (
                            <View key={item.playerId || item.id || index} style={styles.matchRow}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.matchOpponent}>{name}</Text>
                                    <Text style={styles.matchMeta}>{item.preferredPosition || item.roleCode || 'Giocatore'}</Text>
                                </View>
                                <Text style={styles.matchType}>{item.totalSessions ?? item.sessionsCount ?? 0} sessioni</Text>
                            </View>
                        )
                    })}
                </>
            )}
            <TouchableOpacity onPress={onNavigate} style={styles.scheduleLink} accessibilityRole="button">
                <Text style={styles.scheduleLinkText}>Apri gestione atleti</Text>
            </TouchableOpacity>
        </View>
    </View>
)

export const RoleTrainerPrograms: React.FC<{
    items: TrainingProgram[]
    loading: boolean
    error: boolean
    onNavigate: () => void
    onRetry?: () => void
}> = ({ items, loading, error, onNavigate, onRetry }) => (
    <View style={styles.section}>
        <View style={styles.sectionHeader}>
            <View style={{ flex: 1 }}>
                <Text style={styles.sectionTitle}>Programmi di allenamento</Text>
                <Text style={styles.sectionSubtitle}>I programmi creati per i tuoi atleti</Text>
            </View>
        </View>
        <View style={styles.scheduleCard}>
            {loading ? <ActivityIndicator color={colors.primary} /> : error ? (
                <><Text style={styles.emptyText}>I programmi non sono al momento disponibili.</Text><RetryAction onRetry={onRetry} /></>
            ) : items.length === 0 ? (
                <Text style={styles.emptyText}>Non hai ancora programmi. Apri Programmi per crearne uno.</Text>
            ) : (
                <>
                    <Text style={styles.callupText}>{items.length} {items.length === 1 ? 'programma' : 'programmi'}</Text>
                    {items.slice(0, 3).map(program => (
                        <View key={program.id} style={styles.matchRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.matchOpponent}>{program.title}</Text>
                                <Text style={styles.matchMeta}>{program.tags?.[0] || 'Generale'} · {program.difficulty || 'Livello non indicato'}</Text>
                            </View>
                            <Text style={styles.matchType}>{program.isPublic ? 'PUBBLICO' : 'PRIVATO'}</Text>
                        </View>
                    ))}
                </>
            )}
            <TouchableOpacity onPress={onNavigate} style={styles.scheduleLink} accessibilityRole="button">
                <Text style={styles.scheduleLinkText}>Apri programmi</Text>
            </TouchableOpacity>
        </View>
    </View>
)

export const RoleScheduleWidget: React.FC<{
    role: UserRole.PLAYER | UserRole.TRAINER
    matches: Array<TeamMatch & { teamName: string }>
    callupSummary?: CallupDashboardSummary
    loading: boolean
    error: boolean
    onNavigate: () => void
    onRetry?: () => void
}> = ({ role, matches, callupSummary, loading, error, onNavigate, onRetry }) => {
    const title = role === UserRole.TRAINER ? 'Calendario delle squadre' : 'Le tue prossime partite'
    return (
        <View style={styles.section}>
            <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                    <Text style={styles.sectionTitle}>{title}</Text>
                    <Text style={styles.sectionSubtitle}>Partite programmate nei prossimi due mesi</Text>
                </View>
                <TouchableOpacity onPress={onNavigate} accessibilityRole="button">
                    <Text style={styles.actionArrow}>›</Text>
                </TouchableOpacity>
            </View>
            <View style={styles.scheduleCard}>
                {loading ? <ActivityIndicator color={colors.primary} /> : error ? (
                    <><Text style={styles.emptyText}>Il calendario non è al momento disponibile.</Text><RetryAction onRetry={onRetry} /></>
                ) : matches.length === 0 ? (
                    <Text style={styles.emptyText}>Non ci sono partite programmate in questo periodo.</Text>
                ) : matches.slice(0, 3).map(match => {
                    const date = new Date(match.startsAt)
                    const dateLabel = Number.isNaN(date.getTime()) ? 'Data da verificare' : `${date.toLocaleDateString('it-IT', { weekday: 'short', day: '2-digit', month: 'short' })} · ${date.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}`
                    return (
                        <View key={match.id} style={styles.matchRow}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.matchOpponent}>vs {match.opponentName}</Text>
                                <Text style={styles.matchMeta}>{match.teamName} · {dateLabel}</Text>
                            </View>
                            <Text style={styles.matchType}>{match.homeAway === 'HOME' ? 'CASA' : match.homeAway === 'AWAY' ? 'FUORI' : 'NEUTRALE'}</Text>
                        </View>
                    )
                })}
                <TouchableOpacity onPress={onNavigate} style={styles.scheduleLink} accessibilityRole="button">
                    <Text style={styles.scheduleLinkText}>Apri calendario e convocazioni</Text>
                </TouchableOpacity>
            </View>
            <View style={styles.callupCard}>
                <Text style={styles.callupTitle}>{role === UserRole.PLAYER ? 'Convocazioni da confermare' : 'Convocazioni da gestire'}</Text>
                {callupSummary?.loading ? <ActivityIndicator color={colors.primary} /> : callupSummary?.error ? (
                    <><Text style={styles.emptyText}>Le informazioni sulle convocazioni non sono al momento disponibili.</Text><RetryAction onRetry={onRetry} /></>
                ) : role === UserRole.PLAYER ? (
                    <Text style={styles.callupText}>{callupSummary?.playerPending ? `Hai ${callupSummary.playerPending} convocazioni in attesa di risposta.` : 'Non hai convocazioni in attesa di risposta per le prossime partite.'}</Text>
                ) : (
                    <Text style={styles.callupText}>{callupSummary?.trainerDrafts || 0} da preparare · {callupSummary?.trainerPendingResponses || 0} risposte dei giocatori in attesa</Text>
                )}
            </View>
        </View>
    )
}

const styles = StyleSheet.create({
    container: { gap: 20 },
    section: { marginBottom: 22 },
    hero: {
        backgroundColor: colors.cardElevated,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        padding: 20,
        marginBottom: 2,
    },
    eyebrow: { color: colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.6, marginBottom: 9 },
    heroTitle: { color: colors.textPrimary, fontSize: 22, fontWeight: '800', lineHeight: 28 },
    heroDescription: { color: colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 8 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
    sectionTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
    sectionSubtitle: { color: colors.textMuted, fontSize: 12, marginTop: 3 },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    actionCard: {
        width: '48%',
        minHeight: 102,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        borderRadius: 14,
        padding: 14,
    },
    actionTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800', marginBottom: 5 },
    actionDescription: { color: colors.textSecondary, fontSize: 11, lineHeight: 16, paddingRight: 8 },
    actionArrow: { color: colors.primary, fontSize: 22, fontWeight: '700', position: 'absolute', right: 12, bottom: 8 },
    emptyCard: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.cardBorder, padding: 18 },
    emptyTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', textAlign: 'center' },
    emptyText: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8 },
    scheduleCard: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.cardBorder, padding: 14, gap: 10 },
    matchRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: colors.cardBorder },
    matchOpponent: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
    matchMeta: { color: colors.textSecondary, fontSize: 11, marginTop: 4 },
    matchType: { color: colors.primary, fontSize: 9, fontWeight: '800', marginLeft: 8 },
    scheduleLink: { alignSelf: 'flex-start', paddingTop: 3 },
    scheduleLinkText: { color: colors.primary, fontSize: 12, fontWeight: '800' },
    notificationMeta: { alignItems: 'flex-end', marginLeft: 8, gap: 5 },
    notificationUnread: { color: colors.primary, fontSize: 8, fontWeight: '900', letterSpacing: 0.6 },
    rankPosition: { color: colors.primary, fontSize: 16, fontWeight: '900', width: 42 },
    callupCard: { backgroundColor: colors.cardElevated, borderRadius: 14, borderWidth: 1, borderColor: colors.cardBorder, padding: 14, marginTop: 10, gap: 7 },
    callupTitle: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
    callupText: { color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
})
