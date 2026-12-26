// src/features/navigation/components/DynamicTabNavigator.tsx

import React, { useState, useEffect } from 'react'
import { Text, View, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { useNavigation } from '@react-navigation/native'
import * as LucideIcons from 'lucide-react-native'

import { useNavigationSections } from '@/features/navigation/hooks/useNavigationSections'
import { NavigationSection } from '@/features/auth/types/auth.types'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { colors } from '@/shared/theme/colors'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useFirebaseNotifications } from '@/features/notifications/hooks/useFirebaseNotifications'

// ─── Schermate ───────────────────────────────────────────────
import HomeScreen from '@/features/home/screens/HomeScreen'
import RoleProfileScreen from '@/features/profile/screens/RoleProfileScreen'
import CvScreen from '@/features/cv/screens/CvScreen'
import NotificationsScreen from '@/features/notifications/screens/NotificationsScreen'
import AiTrainingNavigator from '@/features/ai-training/navigation/AiTrainingNavigator'
import JournalNavigator from '@/features/journal/navigation/JournalNavigator'
import WorkoutNavigator from '@/features/workouts/navigation/WorkoutNavigator'
import ChecklistTemplatesNavigator from '@/features/checklist-templates/navigation/ChecklistTemplatesNavigator'
import OnlineUsersScreen from '@/features/users/screens/OnlineUsersScreen'
import MessagingHomeScreen from '@/features/messaging/screens/MessagingHomeScreen'
import RankingScreen from '@/features/ranking/screens/RankingScreen'
import EventsNavigator from '@/features/events/navigation/EventsNavigator'
import MediaScreen from '@/features/media/screens/MediaScreen'
import FriendsScreen from '@/features/friends/screens/FriendsScreen'
import TeamsHomeScreen from '@/features/teams/screens/TeamsHomeScreen'

import ScoutingScreen from '@/features/scouting/screens/ScoutingScreen'
import StatsScreen from '@/features/workouts/screens/StatsScreen'
import ManualWorkoutScreen from '@/features/workouts/screens/ManualWorkoutScreen'
import ScoreboardScreen from '@/features/workouts/screens/ScoreboardScreen'
import BadgesScreen from '@/features/badges/screens/BadgesScreen'
import TrainerClientsScreen from '@/features/trainer/screens/TrainerClientsScreen'
import TrainerProgramsScreen from '@/features/trainer/screens/TrainerProgramsScreen'
import ExercisesScreen from '@/features/exercises/screens/ExercisesScreen'
import SubscriptionsScreen from '@/features/subscriptions/screens/SubscriptionsScreen'
import SettingsScreen from '@/features/profile/screens/SettingsScreen'

// ─── Placeholder stabile per sezioni non ancora implementate ─
const makePlaceholder = (label: string): React.FC => {
    const Screen: React.FC = () => (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
            <Text style={{ color: colors.textPrimary, fontSize: 18, fontWeight: 'bold' }}>{label}</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 6 }}>Coming Soon</Text>
        </View>
    )
    Screen.displayName = `Placeholder_${label}`
    return Screen
}

const CreatorContentScreen     = makePlaceholder('Contenuti')
const CreatorTemplatesScreen   = makePlaceholder('Template')
const CreatorAnalyticsScreen   = makePlaceholder('Analytics')
const ComingSoonScreen         = makePlaceholder('Coming Soon')

// Mappa section_key → componente (referenze stabili)
const SCREEN_MAP: Record<string, React.ComponentType<any>> = {
    home:                 HomeScreen,
    profile:              RoleProfileScreen,
    player_profile:       RoleProfileScreen,
    player_stats:         StatsScreen,
    player_journal:       JournalNavigator,
    player_training:      AiTrainingNavigator,
    player_workouts:      WorkoutNavigator,
    manual_workout:       ManualWorkoutScreen,
    game_scoreboard:      ScoreboardScreen,
    player_media:         MediaScreen,
    player_cv:            CvScreen,
    ai_training_tools:    AiTrainingNavigator,
    scout_search:         ScoutingScreen,
    scout_rankings:       RankingScreen,
    ranking:              RankingScreen,
    scout_reports:        ComingSoonScreen,
    trainer_programs:     TrainerProgramsScreen,
    trainer_clients:      TrainerClientsScreen,
    trainer_exercises:    ExercisesScreen,
    trainer_ai:           AiTrainingNavigator,
    creator_content:      MediaScreen,
    creator_templates:    CreatorTemplatesScreen,
    creator_analytics:    CreatorAnalyticsScreen,
    admin_users:          OnlineUsersScreen,
    admin_subscriptions:  SubscriptionsScreen,
    admin_gamification:   BadgesScreen,
    admin_notifications:  NotificationsScreen,
    admin_checklist:      ChecklistTemplatesNavigator,
    messages:             MessagingHomeScreen,
    notifications:        NotificationsScreen,
    settings:             SettingsScreen,
    player_events:        EventsNavigator,
    player_friends:       FriendsScreen,
    organizations_teams:  TeamsHomeScreen,
}


// ─── Icona Lucide dinamica ────────────────────────────────────
// I nomi nel DB sono kebab-case (es. "notebook-pen").
// Lucide esporta in PascalCase (es. "NotebookPen").
// Convertiamo al volo e rendiamo il componente corretto.

const toPascalCase = (kebab: string): string =>
    kebab
        .split('-')
        .map(w => w.charAt(0).toUpperCase() + w.slice(1))
        .join('')

interface LucideIconProps {
    name: string | null
    size?: number
    color?: string
}

const LucideIcon: React.FC<LucideIconProps> = ({ name, size = 22, color = colors.textMuted }) => {
    if (!name) return <Text style={{ fontSize: size }}>📱</Text>

    const pascal = toPascalCase(name)
    const Icon = (LucideIcons as any)[pascal]

    if (!Icon) {
        // Icona non trovata in Lucide → fallback testo
        console.warn(`Lucide icon not found: "${name}" (tried "${pascal}")`)
        return <Text style={{ fontSize: size - 2 }}>📱</Text>
    }

    return <Icon size={size} color={color} strokeWidth={2} />
}

// ─── Tab "Altro" ──────────────────────────────────────────────
// Raggruppamento del menu secondario: le sezioni non elencate restano
// comunque disponibili nel gruppo finale, sempre dopo il filtro permessi.
const MORE_GROUPS: Record<string, Array<{ title: string; ids: string[] }>> = {
    PLAYER: [
        { title: 'Allenamento', ids: ['player_training', 'player_workouts', 'manual_workout'] },
        { title: 'Squadra e competizioni', ids: ['organizations_teams', 'game_scoreboard', 'player_events'] },
        { title: 'Progressi personali', ids: ['player_stats', 'ranking', 'player_journal', 'player_cv'] },
        { title: 'Community', ids: ['player_media', 'player_friends', 'messages'] },
        { title: 'Account', ids: ['notifications', 'profile', 'settings'] },
    ],
    TRAINER: [
        { title: 'Gestione squadra', ids: ['organizations_teams', 'trainer_clients'] },
        { title: 'Scouting e classifiche', ids: ['scout_search', 'ranking'] },
        { title: 'Programmazione', ids: ['trainer_programs', 'trainer_exercises', 'trainer_ai'] },
        { title: 'Eventi e community', ids: ['player_events', 'player_media', 'player_friends'] },
        { title: 'Comunicazioni', ids: ['notifications', 'messages'] },
        { title: 'Account', ids: ['profile', 'settings'] },
    ],
    SCOUT: [
        { title: 'Scouting', ids: ['scout_search', 'scout_rankings', 'ranking'] },
        { title: 'Comunicazioni', ids: ['notifications', 'messages'] },
        { title: 'Account', ids: ['profile', 'settings'] },
    ],
    CREATOR: [
        { title: 'Contenuti', ids: ['creator_content'] },
        { title: 'Comunicazioni', ids: ['notifications', 'messages'] },
        { title: 'Account', ids: ['profile', 'settings'] },
    ],
    ADMIN: [
        { title: 'Amministrazione', ids: ['admin_users', 'admin_subscriptions', 'admin_checklist', 'admin_gamification'] },
        { title: 'Controllo piattaforma', ids: ['admin_notifications', 'notifications', 'messages'] },
        { title: 'Account', ids: ['profile', 'settings'] },
    ],
    GUEST: [
        { title: 'Community', ids: ['player_events', 'player_media'] },
    ],
}

interface MoreTabProps {
    sections: NavigationSection[]
    previousTab: string
    role: string
}

const MoreTabScreen: React.FC<MoreTabProps> = ({ sections, previousTab, role }) => {
    const navigation = useNavigation<any>()

    useEffect(() => {
        const unsubscribe = navigation.addListener('tabPress', (event: any) => {
            if (navigation.isFocused()) {
                event.preventDefault()
                navigation.navigate(previousTab)
            }
        })
        return unsubscribe
    }, [navigation, previousTab])

    const groups = MORE_GROUPS[role.toUpperCase()] ?? []
    const assigned = new Set<string>()
    const groupedSections = groups.map(group => ({
        title: group.title,
        items: group.ids
            .map(id => sections.find(section => section.id === id))
            .filter((section): section is NavigationSection => {
                if (!section || assigned.has(section.id)) return false
                assigned.add(section.id)
                return true
            }),
    })).filter(group => group.items.length > 0)
    const remaining = sections.filter(section => !assigned.has(section.id))
    if (remaining.length) groupedSections.push({ title: 'Altre funzioni', items: remaining })

    return (
        <View style={{ flex: 1, backgroundColor: colors.background, padding: 20 }}>
            <Text style={{ fontSize: 22, fontWeight: '700', color: colors.textPrimary, marginBottom: 16 }}>
                Menu · {role === 'anonymous' ? 'Account' : role.charAt(0) + role.slice(1).toLowerCase()}
            </Text>
            <ScrollView showsVerticalScrollIndicator={false}>
                {groupedSections.map(group => (
                    <View key={group.title} style={{ marginBottom: 18 }}>
                        <Text accessibilityRole="header" style={{ color: colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginBottom: 9, textTransform: 'uppercase' }}>{group.title}</Text>
                        {group.items.map((section) => (
                    <TouchableOpacity
                        key={section.id}
                        style={{
                            backgroundColor: colors.card,
                            borderRadius: 12,
                            padding: 16,
                            marginBottom: 10,
                            flexDirection: 'row',
                            alignItems: 'center',
                            borderWidth: 1,
                            borderColor: colors.cardBorder,
                        }}
                        onPress={() => navigation.navigate(section.id as never)}
                        activeOpacity={0.7}
                        accessibilityRole="button"
                        accessibilityLabel={`${section.title}${section.description ? `. ${section.description}` : ''}`}
                    >
                        <View style={{ width: 36, alignItems: 'center', marginRight: 14 }}>
                            <LucideIcon name={section.icon} size={22} color={colors.primary} />
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textPrimary, marginBottom: 2 }}>
                                {section.title}
                            </Text>
                            {section.description ? (
                                <Text style={{ fontSize: 12, color: colors.textSecondary }} numberOfLines={1}>
                                    {section.description}
                                </Text>
                            ) : null}
                        </View>
                        <Text style={{ fontSize: 18, color: colors.primary }}>›</Text>
                    </TouchableOpacity>
                        ))}
                    </View>
                ))}
            </ScrollView>
        </View>
    )
}

// ─── Navigator principale ─────────────────────────────────────
const Tab = createBottomTabNavigator()
const MAX_VISIBLE_TABS = 4

// Priorità di navigazione per profilo: i permessi arrivano sempre dal backend;
// questa mappa cambia soltanto la gerarchia e la posizione delle voci.
const ROLE_SECTION_ORDER: Record<string, string[]> = {
    PLAYER: [
        'player_workouts', 'manual_workout', 'game_scoreboard', 'player_training',
        'organizations_teams', 'player_events', 'player_stats', 'ranking',
        'player_journal', 'player_cv', 'player_media', 'player_friends',
        'notifications', 'messages', 'profile', 'settings',
    ],
    TRAINER: [
        'trainer_clients', 'scout_search', 'ranking', 'trainer_programs',
        'organizations_teams', 'trainer_exercises', 'trainer_ai',
        'player_events', 'player_media', 'player_friends',
        'notifications', 'messages', 'profile', 'settings',
    ],
    SCOUT: [
        'scout_search', 'scout_rankings', 'ranking', 'notifications',
        'messages', 'profile', 'settings',
    ],
    CREATOR: [
        'creator_content', 'notifications', 'messages',
        'profile', 'settings',
    ],
    ADMIN: [
        'admin_users', 'admin_notifications', 'admin_subscriptions',
        'admin_checklist', 'admin_gamification', 'notifications',
        'messages', 'profile', 'settings',
    ],
    GUEST: [
        'player_events', 'player_media',
    ],
}
// Do not advertise routes that still render placeholders or have no screen mapping.
const UNIMPLEMENTED_SECTION_IDS = new Set([
    'scout_reports',
    'creator_templates',
    'creator_analytics',
])

const HOME_SECTION: NavigationSection = {
    id: 'home',
    title: 'Home',
    description: 'Pagina principale',
    icon: 'house',   // nome Lucide
    accessible: true,
    sortOrder: 0,
}

export const DynamicTabNavigator: React.FC = () => {
    const insets = useSafeAreaInsets()
    const { accessibleSections, isLoading, isError, refetch } = useNavigationSections()
    const auth = React.useContext(AuthContext)
    useFirebaseNotifications()
    const activeRole = auth?.activeRole ?? 'anonymous'
    const [previousTab, setPreviousTab] = useState('home')

    if (isLoading) {
        return (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, gap: 12 }}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>Caricamento del menu…</Text>
            </View>
        )
    }

    if (isError && accessibleSections.length === 0) {
        return (
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: 24 }}>
                <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>Non è stato possibile caricare il menu</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center', marginTop: 8 }}>Controlla la connessione e riprova.</Text>
                <TouchableOpacity onPress={() => refetch()} activeOpacity={0.75} accessibilityRole="button" style={{ marginTop: 16, paddingHorizontal: 22, paddingVertical: 11, borderRadius: 10, backgroundColor: colors.primary }}>
                    <Text style={{ color: colors.background, fontWeight: '800' }}>Riprova</Text>
                </TouchableOpacity>
            </View>
        )
    }

    // Home sempre prima. Le sezioni autorizzate seguono la priorità del
    // profilo attivo; voci non ancora mappate nella priorità restano visibili
    // in coda secondo l'ordinamento configurato dal backend.
    const roleOrder = ROLE_SECTION_ORDER[String(activeRole).toUpperCase()] ?? []
    const rolePriority = new Map(roleOrder.map((id, index) => [id, index]))
    const sortedRoleSections = accessibleSections
        .filter((s: NavigationSection) =>
            s.id !== 'home' &&
            !!SCREEN_MAP[s.id] &&
            !UNIMPLEMENTED_SECTION_IDS.has(s.id)
        )
        .sort((a, b) => {
            const aPriority = rolePriority.get(a.id) ?? Number.MAX_SAFE_INTEGER
            const bPriority = rolePriority.get(b.id) ?? Number.MAX_SAFE_INTEGER
            if (aPriority !== bPriority) return aPriority - bPriority
            return a.sortOrder - b.sortOrder
        })

    // Evita doppie voci che puntano alla stessa schermata (es. ranking/ranking scout
    // o profilo generico/profilo atleta), mantenendo la prima voce prioritaria.
    const seenScreens = new Set<React.ComponentType<any>>()
    const roleSections = sortedRoleSections.filter(section => {
        const screen = SCREEN_MAP[section.id]
        if (seenScreens.has(screen)) return false
        seenScreens.add(screen)
        return true
    })

    const allTabs: NavigationSection[] = [HOME_SECTION, ...roleSections]

    const visibleTabs = allTabs.slice(0, MAX_VISIBLE_TABS)
    const hiddenTabs  = allTabs.slice(MAX_VISIBLE_TABS)

    return (
        <Tab.Navigator
            key={activeRole}
            initialRouteName="home"
            screenOptions={({ route }) => {
                const section = allTabs.find(s => s.id === route.name)
                return {
                    headerShown: false,
                    unmountOnBlur: false,
                    lazy: true,
                    tabBarActiveTintColor: colors.primary,
                    tabBarInactiveTintColor: colors.textMuted,
                    tabBarStyle: {
                        backgroundColor: colors.background,
                        borderTopColor: colors.cardBorder,
                        borderTopWidth: 1,
                        // Lo spazio inferiore segue l'inset reale del sistema (gesture o 3 tasti).
                        paddingBottom: Math.max(insets.bottom, 9),
                        paddingTop: 9,
                        height: 66 + insets.bottom,
                    },
                    tabBarLabelStyle: {
                        fontSize: 10,
                        fontWeight: '600',
                        marginTop: 2,
                    },
                    // Icona: usa il nome Lucide dal DB
                    tabBarIcon: ({ focused, color }) => (
                        <LucideIcon
                            name={section?.icon ?? null}
                            size={22}
                            color={color}
                        />
                    ),
                    // Label: usa il title dal DB (già breve)
                    tabBarLabel: section?.title ?? route.name,
                    tabBarAccessibilityLabel: section?.title ?? route.name,
                }
            }}
        >
            {visibleTabs.map((section) => (
                <Tab.Screen
                    key={section.id}
                    name={section.id}
                    component={SCREEN_MAP[section.id] ?? ComingSoonScreen}
                    listeners={{ focus: () => setPreviousTab(section.id) }}
                />
            ))}

            {/* Le sezioni oltre le prime quattro restano route del Tab Navigator,
                ma senza un pulsante dedicato: così sono raggiungibili da "Altro"
                e mantengono visibile la barra inferiore durante la navigazione. */}
            {hiddenTabs.map((section) => (
                <Tab.Screen
                    key={section.id}
                    name={section.id}
                    component={SCREEN_MAP[section.id] ?? ComingSoonScreen}
                    options={{ tabBarButton: () => null, tabBarItemStyle: { display: 'none' } }}
                    listeners={{ focus: () => setPreviousTab(section.id) }}
                />
            ))}

            {hiddenTabs.length > 0 && (
                <Tab.Screen
                    name="more"
                    options={{
                        tabBarLabel: 'Altro',
                        tabBarIcon: ({ color }) => (
                            <LucideIcon name="ellipsis" size={22} color={color} />
                        ),
                    }}
                >
                    {() => (
                        <MoreTabScreen
                            sections={hiddenTabs}
                            previousTab={previousTab}
                            role={String(activeRole)}
                        />
                    )}
                </Tab.Screen>
            )}
        </Tab.Navigator>
    )
}
