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
} from '../api/organizationTeams.api'

jest.mock('@/shared/api/apiClient', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
        put: jest.fn(),
        delete: jest.fn(),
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
