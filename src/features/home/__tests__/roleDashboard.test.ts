import { summarizeCallups } from '../components/RoleDashboard'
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
