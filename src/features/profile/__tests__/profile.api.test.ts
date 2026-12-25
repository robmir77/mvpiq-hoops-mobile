import apiClient from '@/shared/api/apiClient'
import { getAllAthletes, getAthleteById, getAthleteByUserId } from '../api/profile.api'

jest.mock('@/shared/api/apiClient')
jest.mock('expo-file-system/legacy', () => ({}))

const mockApi = apiClient as jest.Mocked<typeof apiClient>

describe('profile.api backend DTO contracts', () => {
    beforeEach(() => jest.clearAllMocks())

    it('reads the direct athlete list response', async () => {
        const athletes = [{ id: 'athlete-1', username: 'player' }]
        mockApi.get.mockResolvedValue({ data: athletes })

        await expect(getAllAthletes()).resolves.toEqual(athletes)
        expect(mockApi.get).toHaveBeenCalledWith('/athletes')
    })

    it('reads athlete-by-id as a direct DTO', async () => {
        const athlete = { id: 'athlete-1', username: 'player' }
        mockApi.get.mockResolvedValue({ data: athlete })

        await expect(getAthleteById('athlete-1')).resolves.toMatchObject({
            ...athlete,
            userId: 'athlete-1',
            displayName: 'player',
        })
        expect(mockApi.get).toHaveBeenCalledWith('/players/athlete-1')
    })

    it('reads athlete-by-user-id as a direct DTO', async () => {
        const athlete = { id: 'athlete-1', username: 'player' }
        mockApi.get.mockResolvedValue({ data: athlete })

        await expect(getAthleteByUserId('athlete-1')).resolves.toMatchObject({
            ...athlete,
            userId: 'athlete-1',
            displayName: 'player',
        })
        expect(mockApi.get).toHaveBeenCalledWith('/players/athlete-1')
    })
})
