export type GoalPriority = 'LOW' | 'MEDIUM' | 'HIGH'
export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'CANCELLED'

export interface Goal {
    id: string
    title: string
    description?: string
    completed: boolean
    status: GoalStatus
    priority: GoalPriority
    progressPercentage: number
    targetValue?: number | null
    currentValue?: number | null
    unit?: string | null
    dueDate?: string | null
    createdAt?: string | null
    completedAt?: string | null
}

export interface CreateGoalRequest {
    title: string
    description?: string
    priority?: GoalPriority
    targetValue?: number | null
    currentValue?: number | null
    unit?: string | null
    dueDate?: string | null
    progressPercentage?: number
    status?: GoalStatus
}

export type UpdateGoalRequest = Partial<CreateGoalRequest>
