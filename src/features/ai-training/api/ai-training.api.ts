// src/features/ai-training/api/ai-training.api.ts

import apiClient from '@/shared/api/apiClient'
import {
    TrainingGenerationRequest,
    TrainingProgram,
    TrainingGenerationResponse,
    TrainingWeek,
    TrainingDay,
    TrainingExercise,
    GenerationStatus,
    SourceType,
} from '../types/ai-training.types'

type ApiEnvelope<T> = { data?: T; success?: boolean; message?: string }

const unwrapApiData = <T,>(value: ApiEnvelope<T> | T): T => {
    if (value && typeof value === 'object' && 'data' in value) {
        return (value as ApiEnvelope<T>).data as T
    }
    return value as T
}

/** Converts the persisted TrainingProgram entity + program_json DTO into the mobile view model. */
export const normalizeTrainingProgram = (raw: any): TrainingProgram => {
    const parameters = raw?.aiGenerationParameters ?? raw?.ai_generation_parameters ?? {}
    const programJson = raw?.programJson ?? raw?.program_json ?? {}
    const rawWeeks = Array.isArray(raw?.weeks) ? raw.weeks : Array.isArray(programJson?.weeks) ? programJson.weeks : []

    const weeks: TrainingWeek[] = rawWeeks.map((week: any, weekIndex: number) => {
        const weekNumber = Number(week?.weekNumber ?? week?.week) || weekIndex + 1
        const rawDays = Array.isArray(week?.days) ? week.days : []
        const days: TrainingDay[] = rawDays.map((day: any, dayIndex: number) => {
            const dayNumber = Number(day?.dayNumber ?? day?.day) || dayIndex + 1
            const rawExercises = Array.isArray(day?.exercises) ? day.exercises : []
            const exercises: TrainingExercise[] = rawExercises.map((exercise: any, exerciseIndex: number) => ({
                id: String(exercise?.id ?? exercise?.exerciseId ?? `${weekNumber}-${dayNumber}-${exerciseIndex + 1}`),
                dayId: String(day?.id ?? `${weekNumber}-${dayNumber}`),
                exerciseId: String(exercise?.exerciseId ?? exercise?.id ?? ''),
                name: exercise?.name ?? exercise?.exerciseName ?? `Esercizio ${exerciseIndex + 1}`,
                orderNumber: Number(exercise?.orderNumber) || exerciseIndex + 1,
                durationMinutes: Number(exercise?.durationMinutes) || 0,
                sets: exercise?.sets == null ? undefined : Number(exercise.sets),
                repetitions: exercise?.repetitions == null ? undefined : Number(exercise.repetitions),
                notes: exercise?.notes ?? undefined,
            }))
            return {
                id: String(day?.id ?? `${weekNumber}-${dayNumber}`),
                weekId: String(week?.id ?? weekNumber),
                dayNumber,
                title: day?.title ?? `Sessione ${dayNumber}`,
                exercises,
            }
        })
        return {
            id: String(week?.id ?? weekNumber),
            programId: String(raw?.id ?? ''),
            weekNumber,
            progressionNote: week?.progressionNote ?? week?.progression_note ?? undefined,
            days,
        }
    })

    const sourceType = raw?.sourceType ?? raw?.source_type
    const generationStatus = raw?.generationStatus ?? raw?.generation_status
    const goal = raw?.goal?.title ?? raw?.goal?.name ?? (typeof raw?.goal === 'string' ? raw.goal : undefined) ?? parameters?.goal ?? ''

    return {
        id: String(raw?.id ?? ''),
        athleteId: String(raw?.athleteId ?? raw?.athlete_id ?? raw?.owner?.id ?? raw?.owner_id ?? ''),
        title: programJson?.title ?? raw?.title ?? 'Programma di allenamento',
        goal,
        weeks,
        sessionsPerWeek: Number(raw?.sessionsPerWeek ?? parameters?.sessionsPerWeek) || Math.max(0, ...weeks.map(week => week.days.length)),
        sessionDurationMinutes: Number(raw?.sessionDurationMinutes ?? parameters?.sessionDurationMinutes) || Number(raw?.estimatedDurationMinutes ?? raw?.estimated_duration_minutes) || 0,
        sourceType: sourceType ?? (raw?.generatedByAi ?? raw?.generated_by_ai ? SourceType.AI_GENERATED : SourceType.MANUAL),
        generatedByAi: Boolean(raw?.generatedByAi ?? raw?.generated_by_ai),
        isActive: Boolean(raw?.isActive ?? raw?.is_active ?? true),
        aiModel: raw?.aiModel ?? raw?.ai_model,
        aiPrompt: raw?.aiPrompt ?? raw?.ai_prompt,
        aiGenerationParameters: parameters,
        generationStatus: generationStatus ?? undefined,
        generatedAt: raw?.generatedAt ?? raw?.generated_at,
        parentProgramId: raw?.parentProgramId ?? raw?.parent_program_id,
        createdAt: raw?.createdAt ?? raw?.created_at ?? '',
        updatedAt: raw?.updatedAt ?? raw?.updated_at ?? raw?.createdAt ?? raw?.created_at ?? '',
    }
}

const normalizeGenerationResponse = (value: any): TrainingGenerationResponse => {
    const payload = unwrapApiData<any>(value)
    const rawProgram = payload?.program ?? payload
    const program = rawProgram?.id ? normalizeTrainingProgram(rawProgram) : null
    return {
        id: String(payload?.id ?? program?.id ?? ''),
        generationStatus: (payload?.generationStatus ?? payload?.generation_status ?? program?.generationStatus ?? GenerationStatus.COMPLETED) as GenerationStatus,
        program,
    }
}

export const generateTrainingProgram = async (
    request: TrainingGenerationRequest
): Promise<TrainingGenerationResponse> => {
    try {
        const response = await apiClient.post<ApiEnvelope<any>>(
            '/ai/training-programs/generate',
            request,
            { timeout: 300000 }
        )
        return normalizeGenerationResponse(response.data)
    } catch (error: any) {
        console.error('Errore generazione programma AI:', error?.response?.data || error.message)
        throw new Error(error?.response?.data?.message || error.message || 'Errore generazione programma AI')
    }
}

export const getAthleteTrainingPrograms = async (athleteId: string): Promise<TrainingProgram[]> => {
    try {
        const response = await apiClient.get<ApiEnvelope<any[]>>(`/ai/training-programs/${athleteId}`)
        const programs = unwrapApiData<any[]>(response.data)
        return Array.isArray(programs) ? programs.map(normalizeTrainingProgram) : []
    } catch (error: any) {
        console.error('Errore caricamento programmi atleta:', error?.response?.data || error.message)
        if (error?.response?.status === 404) return []
        throw new Error(error?.response?.data?.message || error.message || 'Errore caricamento programmi atleta')
    }
}

export const getTrainingProgram = async (programId: string): Promise<TrainingProgram> => {
    try {
        const response = await apiClient.get<ApiEnvelope<any>>(`/ai/training-programs/program/${programId}`)
        return normalizeTrainingProgram(unwrapApiData<any>(response.data))
    } catch (error: any) {
        console.error('Errore caricamento dettaglio programma:', error?.response?.data || error.message)
        throw new Error(error?.response?.data?.message || error.message || 'Errore caricamento dettaglio programma')
    }
}

export const regenerateTrainingProgram = async (programId: string): Promise<TrainingGenerationResponse> => {
    try {
        // The backend regenerates from the stored prompt/parameters and does not accept a request body.
        const response = await apiClient.post<ApiEnvelope<any>>(
            `/ai/training-programs/${programId}/regenerate`,
            undefined,
            { timeout: 300000 }
        )
        return normalizeGenerationResponse(response.data)
    } catch (error: any) {
        console.error('Errore rigenerazione programma:', error?.response?.data || error.message)
        throw new Error(error?.response?.data?.message || error.message || 'Errore rigenerazione programma')
    }
}

export const getGenerationStatus = async (programId: string): Promise<TrainingGenerationResponse> => {
    try {
        const response = await apiClient.get<ApiEnvelope<any>>(`/ai/training-programs/status/${programId}`)
        const payload = unwrapApiData<any>(response.data)
        return {
            id: programId,
            generationStatus: (payload?.generationStatus ?? payload?.status ?? GenerationStatus.PENDING) as GenerationStatus,
            program: null,
        }
    } catch (error: any) {
        console.error('Errore caricamento stato generazione:', error?.response?.data || error.message)
        throw new Error(error?.response?.data?.message || error.message || 'Errore caricamento stato generazione')
    }
}
