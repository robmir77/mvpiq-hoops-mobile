import { getAvailableActions, summarizeCallups } from '../components/RoleDashboard'
import { NavigationSection, UserRole } from '@/features/auth/types/auth.types'
import { TeamMatchCallup } from '@/features/teams/api/organizationTeams.api'

const makeCallup = (status: TeamMatchCallup['status'], players: TeamMatchCallup['players'] = []): TeamMatchCallup => ({
    id: 'callup-1', teamId: 'team-1', matchId: 'match-1', status, players,
})

describe('summarizeCallups', () => {
    it('counts only published call-ups awaiting the active player response', () => {
        const callups = [
            makeCallup('PUBLISHED', [
                { id: 'p1', membershipId: 'm1', userId: 'player-1', lineupRole: 'STARTER', responseStatus: 'PENDING' },
                { id: 'p2', membershipId: 'm2', userId: 'player-2', lineupRole: 'SUBSTITUTE', responseStatus: 'PENDING' },
            ]),
            makeCallup('DRAFT', [{ id: 'p3', membershipId: 'm3', userId: 'player-1', lineupRole: 'STARTER', responseStatus: 'PENDING' }]),
        ]
        expect(summarizeCallups(callups, 'player-1').playerPending).toBe(1)
    })

    it('counts uncreated and draft call-ups for trainers', () => {
        const callups = [makeCallup('NOT_CREATED'), makeCallup('DRAFT'), makeCallup('PUBLISHED'), makeCallup('CANCELLED')]
        expect(summarizeCallups(callups, 'trainer-1').trainerDrafts).toBe(2)
    })

    it('counts pending responses only for published call-ups', () => {
        const callups = [
            makeCallup('PUBLISHED', [
                { id: 'p1', membershipId: 'm1', userId: 'player-1', lineupRole: 'STARTER', responseStatus: 'PENDING' },
                { id: 'p2', membershipId: 'm2', userId: 'player-2', lineupRole: 'SUBSTITUTE', responseStatus: 'AVAILABLE' },
            ]),
            makeCallup('DRAFT', [{ id: 'p3', membershipId: 'm3', userId: 'player-3', lineupRole: 'STARTER', responseStatus: 'PENDING' }]),
        ]
        expect(summarizeCallups(callups, 'trainer-1').trainerPendingResponses).toBe(1)
    })
})


const navigationSection = (id: string, accessible = true): NavigationSection => ({
    id,
    title: id,
    description: '',
    icon: null,
    accessible,
    sortOrder: 0,
})

describe('getAvailableActions', () => {
    it.each([
        [UserRole.PLAYER, ['player_workouts', 'manual_workout', 'game_scoreboard', 'player_training', 'organizations_teams', 'notifications', 'player_stats', 'ranking', 'player_friends', 'player_cv', 'player_journal', 'player_events', 'player_media']],
        [UserRole.TRAINER, ['trainer_clients', 'scout_search', 'trainer_programs', 'trainer_exercises', 'trainer_ai', 'organizations_teams', 'ranking', 'player_events', 'player_media', 'player_friends', 'notifications']],
        [UserRole.SCOUT, ['scout_search', 'scout_rankings', 'notifications']],
        [UserRole.CREATOR, ['creator_content', 'notifications']],
        [UserRole.ADMIN, ['admin_users', 'admin_subscriptions', 'admin_notifications', 'admin_checklist', 'admin_gamification']],
        [UserRole.GUEST, ['player_events', 'player_media']],
    ] as Array<[UserRole, string[]]>)('exposes only the configured quick actions for %s', (role, sectionIds) => {
        const actions = getAvailableActions(role, sectionIds.map(id => navigationSection(id)))
        expect(actions.map(action => action.route)).toEqual(sectionIds)
    })

    it('never exposes a quick action when the backend marks its section inaccessible', () => {
        const sections = [
            navigationSection('scout_search'),
            navigationSection('scout_reports', false),
            navigationSection('notifications', false),
        ]

        expect(getAvailableActions(UserRole.SCOUT, sections).map(action => action.route)).toEqual(['scout_search'])
    })

    it('does not expose actions belonging to another role', () => {
        const sections = [
            navigationSection('admin_users'),
            navigationSection('creator_content'),
            navigationSection('player_workouts'),
        ]

        expect(getAvailableActions(UserRole.GUEST, sections)).toHaveLength(0)
    })

    it('does not advertise Scout and Creator placeholder routes', () => {
        const sections = [
            navigationSection('scout_reports'),
            navigationSection('creator_templates'),
            navigationSection('creator_analytics'),
        ]

        expect(getAvailableActions(UserRole.SCOUT, sections)).toHaveLength(0)
        expect(getAvailableActions(UserRole.CREATOR, sections)).toHaveLength(0)
    })
})
