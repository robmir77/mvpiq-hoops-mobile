// src/features/navigation/components/DynamicTabNavigator.tsx

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Text, View, TouchableOpacity, ScrollView } from 'react-native'
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { useNavigation, useNavigationState, useFocusEffect } from '@react-navigation/native'
import * as LucideIcons from 'lucide-react-native'

import { useNavigationSections } from '@/features/navigation/hooks/useNavigationSections'
import { NavigationSection } from '@/features/auth/types/auth.types'
import { colors } from '@/shared/theme/colors'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

// ─── Schermate ───────────────────────────────────────────────
import HomeScreen from '@/features/home/screens/HomeScreen'
import ProfileScreen from '@/features/profile/screens/ProfileScreen'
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

import ScoutingScreen from '@/features/scouting/screens/ScoutingScreen'
import StatsScreen from '@/features/workouts/screens/StatsScreen'
import ManualWorkoutScreen from '@/features/workouts/screens/ManualWorkoutScreen'
import ScoreboardScreen from '@/features/workouts/screens/ScoreboardScreen'
import BadgesScreen from '@/features/badges/screens/BadgesScreen'
import TrainerClientsScreen from '@/features/trainer/screens/TrainerClientsScreen'
import TrainingScreen from '@/features/training/screens/TrainingScreen'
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
    profile:              ProfileScreen,
    player_profile:       ProfileScreen,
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
    trainer_programs:     TrainingScreen,
    trainer_clients:      TrainerClientsScreen,
    trainer_exercises:    ExercisesScreen,
    trainer_ai:           AiTrainingNavigator,
    creator_content:      CreatorContentScreen,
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

const LucideIcon: React.FC<LucideIconProps> = ({ name, size = 22, color = '#888' }) => {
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
interface MoreTabProps {
    sections: NavigationSection[]
    previousTab: string
}

const MoreTabScreen: React.FC<MoreTabProps> = ({ sections, previousTab }) => {
    const navigation = useNavigation()
    const focusCountRef = useRef(0)

    useFocusEffect(
        useCallback(() => {
            focusCountRef.current += 1
            if (focusCountRef.current > 1) {
                navigation.navigate(previousTab as never)
            }
            return () => { focusCountRef.current = 0 }
        }, [previousTab, navigation])
    )

    return (
        <View style={{ flex: 1, backgroundColor: colors.background, padding: 20 }}>
            <Text style={{ fontSize: 22, fontWeight: '700', color: colors.textPrimary, marginBottom: 16 }}>
                Altre sezioni
            </Text>
            <ScrollView showsVerticalScrollIndicator={false}>
                {sections.map((section) => (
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
            </ScrollView>
        </View>
    )
}

// ─── Navigator principale ─────────────────────────────────────
const Tab = createBottomTabNavigator()
const MAX_VISIBLE_TABS = 5
// Do not advertise routes that still render placeholders or have no screen mapping.
const UNIMPLEMENTED_SECTION_IDS = new Set([
    'scout_reports',
    'creator_content',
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
    const { accessibleSections, isLoading } = useNavigationSections()
    const navigation = useNavigation()
    const navigationState = useNavigationState(state => state)
    const [previousTab, setPreviousTab] = useState('home')
    const isMoreTabActiveRef = useRef(false)

    const currentTab = navigationState?.routes[navigationState.index]?.name || 'home'

    useEffect(() => {
        if (currentTab === 'more') {
            isMoreTabActiveRef.current = true
        } else {
            isMoreTabActiveRef.current = false
            setPreviousTab(currentTab)
        }
    }, [currentTab])

    // When the active role changes, the previous role's route may no longer exist.
    useEffect(() => {
        if (isLoading || currentTab === 'home' || currentTab === 'more') return
        const stillAvailable = accessibleSections.some(section => section.id === currentTab)
        if (!stillAvailable) navigation.navigate('home' as never)
    }, [isLoading, currentTab, accessibleSections, navigation])

    if (isLoading) return null

    // Home sempre prima, poi le altre ordinate per sortOrder
    const allTabs: NavigationSection[] = [
        HOME_SECTION,
        ...accessibleSections.filter((s: NavigationSection) =>
            s.id !== 'home' &&
            !!SCREEN_MAP[s.id] &&
            !UNIMPLEMENTED_SECTION_IDS.has(s.id)
        ),
    ].sort((a, b) => {
        if (a.id === 'home') return -1
        if (b.id === 'home') return 1
        return a.sortOrder - b.sortOrder
    })

    const visibleTabs = allTabs.slice(0, MAX_VISIBLE_TABS)
    const hiddenTabs  = allTabs.slice(MAX_VISIBLE_TABS)

    return (
        <Tab.Navigator
            initialRouteName="home"
            screenOptions={({ route }) => {
                const section = allTabs.find(s => s.id === route.name)
                return {
                    headerShown: false,
                    unmountOnBlur: false,
                    lazy: true,
                    tabBarActiveTintColor: colors.primary,
                    tabBarInactiveTintColor: '#555',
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
                }
            }}
        >
            {visibleTabs.map((section) => (
                <Tab.Screen
                    key={section.id}
                    name={section.id}
                    component={SCREEN_MAP[section.id] ?? ComingSoonScreen}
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
                    listeners={{
                        tabPress: (e) => {
                            if (isMoreTabActiveRef.current) {
                                e.preventDefault()
                                navigation.navigate(previousTab as never)
                            }
                        },
                    }}
                >
                    {() => (
                        <MoreTabScreen
                            sections={hiddenTabs}
                            previousTab={previousTab}
                        />
                    )}
                </Tab.Screen>
            )}
        </Tab.Navigator>
    )
}
