import apiClient from '@/shared/api/apiClient'
import { Goal, CreateGoalRequest, UpdateGoalRequest, GoalStatus, GoalPriority } from '../types/goals.types'

type GoalApiResponse = {
    id: string
    title: string
    description?: string | null
    status?: string | null
    priority?: string | null
    progress_percentage?: number | string | null
    target_value?: number | string | null
    current_value?: number | string | null
    unit?: string | null
    due_date?: string | null
    created_at?: string | null
    completed_at?: string | null
}

const asNumber = (value?: number | string | null): number | null =>
    value === null || value === undefined || value === '' ? null : Number(value)

const normalizeGoal = (raw: GoalApiResponse): Goal => {
    const status = (raw.status || 'ACTIVE').toUpperCase() as GoalStatus
    const priority = (raw.priority || 'MEDIUM').toUpperCase() as GoalPriority
    return {
        id: raw.id,
        title: raw.title,
        description: raw.description || '',
        status,
        completed: status === 'COMPLETED',
        priority: ['LOW', 'MEDIUM', 'HIGH'].includes(priority) ? priority : 'MEDIUM',
        progressPercentage: Math.max(0, Math.min(100, Number(raw.progress_percentage ?? 0))),
        targetValue: asNumber(raw.target_value),
        currentValue: asNumber(raw.current_value),
        unit: raw.unit || '',
        dueDate: raw.due_date || null,
        createdAt: raw.created_at || null,
        completedAt: raw.completed_at || null,
    }
}

const toApiPayload = (data: CreateGoalRequest | UpdateGoalRequest) => ({
    title: data.title,
    description: data.description ?? '',
    target_value: data.targetValue ?? null,
    current_value: data.currentValue ?? 0,
    unit: data.unit ?? '',
    due_date: data.dueDate || null,
    status: data.status || 'ACTIVE',
    priority: data.priority || 'MEDIUM',
    progress_percentage: data.progressPercentage ?? 0,
})

export const getGoalsByAthlete = async (athleteId: string): Promise<Goal[]> => {
    const response = await apiClient.get<GoalApiResponse[]>(`/goals/${athleteId}`)
    return (response.data || []).map(normalizeGoal)
}

export const createGoal = async ({ athleteId, data }: {
    athleteId: string
    data: CreateGoalRequest
}): Promise<Goal> => {
    const response = await apiClient.post<GoalApiResponse>(`/goals/${athleteId}`, toApiPayload(data))
    return normalizeGoal(response.data)
}

export const updateGoal = async (goalId: string, data: UpdateGoalRequest): Promise<Goal> => {
    const response = await apiClient.put<GoalApiResponse>(`/goals/${goalId}`, toApiPayload(data))
    return normalizeGoal(response.data)
}

export const deleteGoal = async (goalId: string): Promise<void> => {
    await apiClient.delete(`/goals/${goalId}`)
}
