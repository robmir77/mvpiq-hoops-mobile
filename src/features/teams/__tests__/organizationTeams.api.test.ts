import apiClient from '@/shared/api/apiClient'
import {
    addTeamMember,
    updateTeamMember,
    removeTeamMember,
    createOrganization,
    getMyOrganizations,
    getTeamMatches,
    createTeamMatch,
    updateTeamMatch,
    cancelTeamMatch,
    getTeamMatchCallup,
    createTeamMatchCallup,
    updateTeamMatchCallup,
    publishTeamMatchCallup,
    cancelTeamMatchCallup,
    getTeamMatchCallupHistory,
    respondToTeamMatchCallup,
} from '../api/organizationTeams.api'

jest.mock('@/shared/api/apiClient', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
        delete: jest.fn(),
        patch: jest.fn(),
    },
}))

const mockedApi = jest.mocked(apiClient)

describe('organizationTeams.api', () => {
    beforeEach(() => jest.clearAllMocks())

    it('loads the calendar for a team', async () => {
        const matches = [{ id: 'match-1', teamId: 'team-1', opponentName: 'Falcons', startsAt: '2027-01-15T17:30:00Z', homeAway: 'HOME', status: 'SCHEDULED' }]
        mockedApi.get.mockResolvedValueOnce({ data: { success: true, data: matches } } as any)

        await expect(getTeamMatches('team-1')).resolves.toEqual(matches)
        expect(mockedApi.get).toHaveBeenCalledWith('/teams/team-1/matches')
    })

    it('creates a team match with timezone-aware timestamp', async () => {
        const match = { id: 'match-1', teamId: 'team-1', opponentName: 'Falcons', startsAt: '2027-01-15T17:30:00Z', homeAway: 'HOME', status: 'SCHEDULED' }
        const payload = { opponentName: 'Falcons', startsAt: '2027-01-15T17:30:00Z', homeAway: 'HOME' as const }
        mockedApi.post.mockResolvedValueOnce({ data: { data: match } } as any)

        await expect(createTeamMatch('team-1', payload)).resolves.toEqual(match)
        expect(mockedApi.post).toHaveBeenCalledWith('/teams/team-1/matches', payload)
    })

    it('loads team matches with a date range', async () => {
        const matches = [{ id: 'match-1', opponentName: 'Falcons' }]
        mockedApi.get.mockResolvedValueOnce({ data: { data: matches } } as any)

        await expect(getTeamMatches('team-1', '2027-01-01T00:00:00Z', '2027-01-31T23:59:59Z')).resolves.toEqual(matches)
        expect(mockedApi.get).toHaveBeenCalledWith('/teams/team-1/matches', {
            params: { from: '2027-01-01T00:00:00Z', to: '2027-01-31T23:59:59Z' },
        })
    })

    it('updates a scheduled team match', async () => {
        const match = { id: 'match-1', opponentName: 'Falcons', status: 'SCHEDULED' }
        const payload = { opponentName: 'Eagles' }
        mockedApi.put.mockResolvedValueOnce({ data: { data: match } } as any)

        await expect(updateTeamMatch('team-1', 'match-1', payload)).resolves.toEqual(match)
        expect(mockedApi.put).toHaveBeenCalledWith('/teams/team-1/matches/match-1', payload)
    })

    it('cancels a team match through the calendar endpoint', async () => {
        const match = { id: 'match-1', teamId: 'team-1', status: 'CANCELLED' }
        mockedApi.delete.mockResolvedValueOnce({ data: { data: match } } as any)

        await expect(cancelTeamMatch('team-1', 'match-1')).resolves.toEqual(match)
        expect(mockedApi.delete).toHaveBeenCalledWith('/teams/team-1/matches/match-1')
    })


    it('loads a match call-up and creates its draft', async () => {
        const callup = { id: null, teamId: 'team-1', matchId: 'match-1', status: 'NOT_CREATED', players: [] }
        mockedApi.get.mockResolvedValueOnce({ data: callup } as any)
        await expect(getTeamMatchCallup('team-1', 'match-1')).resolves.toEqual(callup)
        expect(mockedApi.get).toHaveBeenCalledWith('/teams/team-1/matches/match-1/callup')

        const draft = { ...callup, id: 'callup-1', status: 'DRAFT' }
        mockedApi.post.mockResolvedValueOnce({ data: draft } as any)
        await expect(createTeamMatchCallup('team-1', 'match-1', 'Ritrovo alle 17')).resolves.toEqual(draft)
        expect(mockedApi.post).toHaveBeenCalledWith('/teams/team-1/matches/match-1/callup', { notes: 'Ritrovo alle 17' })
    })

    it('saves and publishes a draft call-up', async () => {
        const payload = { notes: 'Ritrovo', players: [{ membershipId: 'membership-1', lineupRole: 'STARTER' as const }] }
        const draft = { id: 'callup-1', teamId: 'team-1', matchId: 'match-1', status: 'DRAFT', players: [] }
        mockedApi.put.mockResolvedValueOnce({ data: draft } as any)
        await expect(updateTeamMatchCallup('team-1', 'match-1', payload)).resolves.toEqual(draft)
        expect(mockedApi.put).toHaveBeenCalledWith('/teams/team-1/matches/match-1/callup', payload)

        const published = { ...draft, status: 'PUBLISHED' }
        mockedApi.post.mockResolvedValueOnce({ data: published } as any)
        await expect(publishTeamMatchCallup('team-1', 'match-1')).resolves.toEqual(published)
        expect(mockedApi.post).toHaveBeenCalledWith('/teams/team-1/matches/match-1/callup/publish')
    })

    it('cancels a call-up and loads its audit history', async () => {
        const cancelled = { id: 'callup-1', teamId: 'team-1', matchId: 'match-1', status: 'CANCELLED', players: [] }
        mockedApi.post.mockResolvedValueOnce({ data: cancelled } as any)
        await expect(cancelTeamMatchCallup('team-1', 'match-1')).resolves.toEqual(cancelled)
        expect(mockedApi.post).toHaveBeenCalledWith('/teams/team-1/matches/match-1/callup/cancel')

        const history = [{ id: 'event-1', eventType: 'PUBLISHED', createdAt: '2026-12-24T08:00:00Z' }]
        mockedApi.get.mockResolvedValueOnce({ data: history } as any)
        await expect(getTeamMatchCallupHistory('team-1', 'match-1')).resolves.toEqual(history)
        expect(mockedApi.get).toHaveBeenCalledWith('/teams/team-1/matches/match-1/callup/history')
    })

    it('submits the current player availability response', async () => {
        const response = { id: 'entry-1', membershipId: 'membership-1', responseStatus: 'AVAILABLE' }
        mockedApi.patch.mockResolvedValueOnce({ data: response } as any)
        await expect(respondToTeamMatchCallup('team-1', 'match-1', 'AVAILABLE')).resolves.toEqual(response)
        expect(mockedApi.patch).toHaveBeenCalledWith('/teams/team-1/matches/match-1/callup/response', {
            responseStatus: 'AVAILABLE',
            responseNote: undefined,
        })
    })

    it('unwraps the standard ApiResponse envelope when listing organizations', async () => {
        const organizations = [{ id: 'org-1', name: 'Test Club', slug: 'test-club', organizationType: 'CLUB', status: 'ACTIVE', membershipRole: 'OWNER' }]
        mockedApi.get.mockResolvedValueOnce({ data: { success: true, data: organizations, message: 'ok' } } as any)

        await expect(getMyOrganizations()).resolves.toEqual(organizations)
        expect(mockedApi.get).toHaveBeenCalledWith('/organizations/mine')
    })

    it('creates an organization using the current backend contract', async () => {
        const organization = { id: 'org-1', name: 'Test Club', slug: 'test-club', organizationType: 'CLUB', status: 'ACTIVE' }
        mockedApi.post.mockResolvedValueOnce({ data: { data: organization } } as any)

        await expect(createOrganization({ name: 'Test Club', organizationType: 'CLUB' })).resolves.toEqual(organization)
        expect(mockedApi.post).toHaveBeenCalledWith('/organizations', { name: 'Test Club', organizationType: 'CLUB' })
    })

    it('sends the team membership payload expected by the backend', async () => {
        const member = { id: 'membership-1', teamId: 'team-1', userId: 'user-1', membershipRole: 'PLAYER', status: 'ACTIVE' }
        mockedApi.post.mockResolvedValueOnce({ data: { data: member } } as any)

        await expect(addTeamMember('team-1', 'user-1', 'PLAYER')).resolves.toEqual(member)
        expect(mockedApi.post).toHaveBeenCalledWith('/teams/team-1/members', {
            userId: 'user-1',
            membershipRole: 'PLAYER',
        })
    })

    it('updates a team member role and jersey number', async () => {
        const member = { id: 'membership-1', teamId: 'team-1', userId: 'user-1', membershipRole: 'PLAYER', jerseyNumber: 24, status: 'ACTIVE' }
        mockedApi.put.mockResolvedValueOnce({ data: { data: member } } as any)

        await expect(updateTeamMember('team-1', 'membership-1', 'PLAYER', 24)).resolves.toEqual(member)
        expect(mockedApi.put).toHaveBeenCalledWith('/teams/team-1/members/membership-1', {
            membershipRole: 'PLAYER',
            jerseyNumber: 24,
        })
    })

    it('removes a team member through the membership endpoint', async () => {
        const member = { id: 'membership-1', teamId: 'team-1', userId: 'user-1', membershipRole: 'PLAYER', status: 'INACTIVE' }
        mockedApi.delete.mockResolvedValueOnce({ data: { data: member } } as any)

        await expect(removeTeamMember('team-1', 'membership-1')).resolves.toEqual(member)
        expect(mockedApi.delete).toHaveBeenCalledWith('/teams/team-1/members/membership-1')
    })
})
