import apiClient from '@/shared/api/apiClient'
import {
    addTeamMember,
    createOrganization,
    getMyOrganizations,
} from '../api/organizationTeams.api'

jest.mock('@/shared/api/apiClient', () => ({
    __esModule: true,
    default: {
        get: jest.fn(),
        post: jest.fn(),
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
})
