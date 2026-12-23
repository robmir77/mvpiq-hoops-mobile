import apiClient from '@/shared/api/apiClient'
import { getTrainingStats } from '../api/training.api'

jest.mock('@/shared/api/apiClient')

const mockApi = apiClient as jest.Mocked<typeof apiClient>

describe('training.api', () => {
    beforeEach(() => jest.clearAllMocks())

    it('reads TrainingStats from the direct backend DTO response', async () => {
        const stats = { sessions: 8, minutes: 240, points: 120 }
        mockApi.get.mockResolvedValue({ data: stats })

        await expect(getTrainingStats('athlete-1')).resolves.toEqual(stats)
        expect(mockApi.get).toHaveBeenCalledWith('/training/stats/athlete-1')
    })
})
