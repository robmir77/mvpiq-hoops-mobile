import apiClient from '@/shared/api/apiClient'
import { GameMatch, updateGameMatch } from '../api/manualFeatures.api'

jest.mock('@/shared/api/apiClient')

const mockApi = apiClient as jest.Mocked<typeof apiClient>

describe('manualFeatures.api', () => {
  beforeEach(() => jest.clearAllMocks())

  it('sends only fields accepted by the GameMatch update DTO', async () => {
    const match: GameMatch = {
      id: 'match-1',
      homeTeam: 'Casa',
      awayTeam: 'Ospiti',
      homeScore: 42,
      awayScore: 39,
      period: 3,
      periodSeconds: 600,
      remainingSeconds: 215,
      clockRunning: true,
      clockStartedAt: '2026-12-21T20:00:00Z',
      status: 'IN_PROGRESS',
      homeFoulsQ1: 1, homeFoulsQ2: 2, homeFoulsQ3: 0, homeFoulsQ4: 0,
      awayFoulsQ1: 0, awayFoulsQ2: 1, awayFoulsQ3: 2, awayFoulsQ4: 0,
    }
    mockApi.put.mockResolvedValue({ data: match })

    await updateGameMatch('player-1', match)

    expect(mockApi.put).toHaveBeenCalledTimes(1)
    const [url, payload] = mockApi.put.mock.calls[0]
    expect(url).toBe('/game-matches/match-1?userId=player-1')
    expect(payload).toEqual({
      homeTeam: 'Casa', awayTeam: 'Ospiti',
      homeScore: 42, awayScore: 39,
      period: 3, periodSeconds: 600, remainingSeconds: 215,
      status: 'IN_PROGRESS',
      homeFoulsQ1: 1, homeFoulsQ2: 2, homeFoulsQ3: 0, homeFoulsQ4: 0,
      awayFoulsQ1: 0, awayFoulsQ2: 1, awayFoulsQ3: 2, awayFoulsQ4: 0,
    })
    expect(payload).not.toHaveProperty('id')
    expect(payload).not.toHaveProperty('clockRunning')
    expect(payload).not.toHaveProperty('clockStartedAt')
  })
})
