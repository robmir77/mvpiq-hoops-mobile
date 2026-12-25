// src/features/auth/types/auth.types.ts

export enum UserRole {
    ADMIN = 'ADMIN',
    CREATOR = 'CREATOR',
    GUEST = 'GUEST',
    PLAYER = 'PLAYER',
    SCOUT = 'SCOUT',
    TRAINER = 'TRAINER'
}

export enum UserStatus {
    ACTIVE = 'ACTIVE',
    SUSPENDED = 'SUSPENDED',
    DELETED = 'DELETED'
}

export interface UserRoleAssignment {
    id: string
    userId: string
    role: UserRole
    assignedAt?: string
    assignedBy?: string
}

export interface User {
    id: string
    username: string
    displayName?: string
    email?: string
    verified?: boolean
    hasGoals?: boolean
    publicProfile?: boolean
    bio?: string
    mainPosition?: string
    /** All roles assigned by the backend RBAC system. */
    roles?: UserRole[]
    /** Current UI context; it does not grant authorization. */
    activeRole?: UserRole
    /** Legacy field retained while older clients are phased out. */
    role?: UserRole
    status?: UserStatus
    updatedAt?: string
    deletedAt?: string
}

export interface LoginResponse {
    token: string
    id: string
    username: string
    displayName?: string
    email?: string
    verified?: boolean
    hasGoals?: boolean
    role?: UserRole
    roles?: UserRole[]
    activeRole?: UserRole
}

export interface RegisterRequest {
    username: string
    email: string
    password: string
    displayName?: string
    birthDate: string
}

export interface AuthContextType {
    user: User | null
    activeRole: UserRole | null
    setUser: (user: User | null) => void
    setActiveRole: (role: UserRole) => Promise<void>
    logout: () => Promise<void>
    isLoading: boolean
}

export interface NavigationSection {
    id: string
    title: string
    description: string
    icon: string | null
    iconColor?: string | null
    accessible: boolean
    sortOrder: number
    sectionKey?: string
}

export interface NavigationResponse {
    success: boolean
    data: NavigationSection[]
}

export interface AccessResponse {
    success: boolean
    data: boolean
}
