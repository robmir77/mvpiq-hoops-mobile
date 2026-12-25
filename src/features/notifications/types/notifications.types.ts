// src/features/notifications/types/notifications.types.ts

export enum NotificationType {
    TRAINING_PROGRAM_GENERATED = 'TRAINING_PROGRAM_GENERATED',
    TRAINING_REMINDER = 'TRAINING_REMINDER',
    GOAL_ACHIEVED = 'GOAL_ACHIEVED',
    PROFILE_UPDATED = 'PROFILE_UPDATED',
    TEAM_INVITATION = 'TEAM_INVITATION',
    VIDEO_ANALYSIS_COMPLETED = 'VIDEO_ANALYSIS_COMPLETED',
    SYSTEM_ANNOUNCEMENT = 'SYSTEM_ANNOUNCEMENT',
    EVENT_INVITATION = 'EVENT_INVITATION',
    EVENT_WAITLIST_PROMOTED = 'EVENT_WAITLIST_PROMOTED',
    EVENT_CANCELLED = 'EVENT_CANCELLED',
    FRIEND_REQUEST = 'FRIEND_REQUEST',
    FRIEND_REQUEST_ACCEPTED = 'FRIEND_REQUEST_ACCEPTED',
    TEAM_MATCH_REPORT = 'TEAM_MATCH_REPORT',
    TEAM_MATCH_CALLUP = 'TEAM_MATCH_CALLUP',
    TRAINING_PROGRAM_ASSIGNED = 'TRAINING_PROGRAM_ASSIGNED',
    TRAINER_DATA_ACCESS_GRANTED = 'TRAINER_DATA_ACCESS_GRANTED',
    TRAINER_DATA_ACCESS_REVOKED = 'TRAINER_DATA_ACCESS_REVOKED',
    GUARDIAN_RELATIONSHIP_UPDATED = 'GUARDIAN_RELATIONSHIP_UPDATED'
}

export enum DevicePlatform {
    ANDROID = 'ANDROID',
    IOS = 'IOS'
}

export interface Notification {
    id: string
    userId: string
    type: NotificationType
    title: string
    body: string
    data?: Record<string, any>
    isRead: boolean
    createdAt: string
    updatedAt: string
}

export interface DeviceToken {
    id: string
    userId: string
    token: string
    platform: DevicePlatform
    isActive: boolean
    createdAt: string
    updatedAt: string
}

export interface RegisterDeviceTokenRequest {
    token: string
    platform: DevicePlatform
}

export interface NotificationResponse {
    id: string
    userId: string
    type: NotificationType
    title: string
    body: string
    data?: Record<string, any>
    isRead: boolean
    createdAt: string
    updatedAt: string
}

export interface UnreadCountResponse {
    count: number
}

export interface TestNotificationRequest {
    title?: string
    body?: string
    data?: Record<string, any>
}
