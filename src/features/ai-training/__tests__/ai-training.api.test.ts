import apiClient from '@/shared/api/apiClient'
import {
    generateTrainingProgram,
    getAthleteTrainingPrograms,
    getTrainingProgram,
    regenerateTrainingProgram,
    getGenerationStatus,
} from '../api/ai-training.api'

jest.mock('@/shared/api/apiClient')

const mockApi = apiClient as jest.Mocked<typeof apiClient>

const backendProgram = {
    id: 'program-1',
    owner: { id: 'player-1' },
    title: 'Tiro e finalizzazione',
    source_type: 'AI_GENERATED',
    generated_by_ai: true,
    generation_status: 'COMPLETED',
    created_at: '2026-12-26T10:00:00Z',
    ai_generation_parameters: {
        goal: 'Migliorare il tiro',
        sessionsPerWeek: 3,
        sessionDurationMinutes: 60,
        weeks: 4,
    },
    program_json: {
        title: 'Tiro e finalizzazione',
        weeks: [{
            week: 1,
            progressionNote: 'Consolidamento della tecnica e del controllo.',
            days: [{
                day: 1,
                title: 'Tecnica di tiro',
                exercises: [{
                    exerciseId: 'exercise-1',
                    name: 'Catch and shoot',
                    durationMinutes: 20,
                    sets: 3,
                    repetitions: 30,
                    notes: 'Mantieni equilibrio',
                }],
            }],
        }],
    },
}

describe('ai-training.api', () => {
    beforeEach(() => jest.clearAllMocks())

    it('normalizes the backend entity returned by self-service generation', async () => {
        mockApi.post.mockResolvedValue({ data: { success: true, data: backendProgram } } as any)

        const result = await generateTrainingProgram({
            goal: 'Migliorare il tiro',
            skillFocus: 'SHOOTING' as any,
            skillLevel: 'INTERMEDIATE' as any,
            sessionsPerWeek: 3,
            trainingDaysOfWeek: [1, 3, 5],
            preferredTrainingTime: '18:30',
            timeZoneId: 'Europe/Rome',
            sessionDurationMinutes: 60,
            weeks: 4,
        })

        expect(result.program?.id).toBe('program-1')
        expect(result.program?.athleteId).toBe('player-1')
        expect(result.program?.goal).toBe('Migliorare il tiro')
        expect(result.program?.weeks[0].days[0].exercises[0].name).toBe('Catch and shoot')
        expect(result.program?.weeks[0].progressionNote).toContain('Consolidamento')
        expect(result.program?.weeks[0].days[0].exercises[0].sets).toBe(3)
        expect(result.generationStatus).toBe('COMPLETED')
        expect(mockApi.post).toHaveBeenCalledWith(
            '/ai/training-programs/generate',
            expect.objectContaining({
                skillFocus: 'SHOOTING',
                trainingDaysOfWeek: [1, 3, 5],
                preferredTrainingTime: '18:30',
                timeZoneId: expect.any(String),
            }),
            expect.anything()
        )
    })

    it('unwraps the ApiResponse envelope and normalizes the player program list', async () => {
        mockApi.get.mockResolvedValue({ data: { success: true, data: [backendProgram] } } as any)

        const result = await getAthleteTrainingPrograms('player-1')

        expect(result).toHaveLength(1)
        expect(result[0].id).toBe('program-1')
        expect(mockApi.get).toHaveBeenCalledWith('/ai/training-programs/player-1')
    })

    it('normalizes program detail with weeks stored inside program_json', async () => {
        mockApi.get.mockResolvedValue({ data: { success: true, data: backendProgram } } as any)

        const result = await getTrainingProgram('program-1')

        expect(result.weeks).toHaveLength(1)
        expect(result.weeks[0].weekNumber).toBe(1)
        expect(result.weeks[0].days[0].dayNumber).toBe(1)
    })

    it('regenerates using the stored prompt without sending a mismatched request body', async () => {
        mockApi.post.mockResolvedValue({ data: { success: true, data: backendProgram } } as any)

        const result = await regenerateTrainingProgram('program-1')

        expect(result.program?.id).toBe('program-1')
        expect(mockApi.post).toHaveBeenCalledWith(
            '/ai/training-programs/program-1/regenerate',
            undefined,
            { timeout: 300000 }
        )
    })

    it('maps the backend generation status field', async () => {
        mockApi.get.mockResolvedValue({ data: { success: true, data: { status: 'COMPLETED' } } } as any)

        const result = await getGenerationStatus('program-1')

        expect(result.generationStatus).toBe('COMPLETED')
        expect(result.id).toBe('program-1')
    })
})
