import apiClient from '@/shared/api/apiClient'
import {
    addTeamMember,
    updateTeamMember,
    removeTeamMember,
    createOrganization,
    getMyOrganizations,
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
