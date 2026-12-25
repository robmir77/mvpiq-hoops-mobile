import apiClient from '@/shared/api/apiClient'
import { getAllAthletes, getAthleteById, getAthleteByUserId, updateAthleteProfile } from '../api/profile.api'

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

    it('updates athlete profile through the owner-only PlayerResource route', async () => {
        const updated = { id: 'athlete-1', username: 'player', birthDate: '2009-06-14' }
        mockApi.put.mockResolvedValue({ data: updated })

        await expect(updateAthleteProfile('athlete-1', { birthDate: '2009-06-14' })).resolves.toMatchObject({
            id: 'athlete-1',
            userId: 'athlete-1',
            birthDate: '2009-06-14',
        })
        expect(mockApi.put).toHaveBeenCalledWith('/players/athlete-1', { birthDate: '2009-06-14' })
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
