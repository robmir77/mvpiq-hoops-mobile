import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getGoalsByAthlete, createGoal, updateGoal, deleteGoal } from '../api/goals.api'
import { CreateGoalRequest, UpdateGoalRequest } from '../types/goals.types'

export const useGoals = (athleteId?: string) =>
    useQuery({
        queryKey: ['goals', athleteId],
        queryFn: () => getGoalsByAthlete(athleteId!),
        enabled: !!athleteId,
    })

export const useCreateGoal = () => {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ athleteId, data }: { athleteId: string; data: CreateGoalRequest }) =>
            createGoal({ athleteId, data }),
        onSuccess: (_, variables) => queryClient.invalidateQueries({ queryKey: ['goals', variables.athleteId] }),
    })
}

export const useUpdateGoal = () => {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: ({ goalId, data }: { goalId: string; data: UpdateGoalRequest }) =>
            updateGoal(goalId, data),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['goals'] }),
    })
}

export const useDeleteGoal = () => {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: (goalId: string) => deleteGoal(goalId),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['goals'] }),
    })
}
