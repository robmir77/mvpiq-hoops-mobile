import apiClient from '@/shared/api/apiClient'

export type OrganizationType = 'CLUB' | 'ACADEMY' | 'SCHOOL' | 'FEDERATION' | 'OTHER'
export type OrganizationMembershipRole = 'OWNER' | 'ADMIN' | 'TRAINER' | 'PLAYER' | 'MEMBER'
export type TeamMembershipRole = 'PLAYER' | 'TRAINER'

export interface Organization {
    id: string
    name: string
    slug: string
    organizationType: OrganizationType
    status: string
    membershipRole?: OrganizationMembershipRole
    createdAt?: string
}

export interface OrganizationTeam {
    id: string
    organizationId: string | null
    organizationName?: string | null
    sportCode: string
    sportName: string
    name: string
    ageGroup?: string | null
    genderCategory?: string | null
    primaryColor?: string
    secondaryColor?: string
    logoUrl?: string | null
    jerseyNumber?: number | null
    status: string
    membershipRole?: TeamMembershipRole
    activeMemberCount?: number
    publiclyDiscoverable?: boolean
}

export interface OrganizationMember {
    id: string
    organizationId: string
    userId: string
    username?: string
    displayName?: string
    avatarUrl?: string | null
    membershipRole: OrganizationMembershipRole
    status: string
}

export interface UserSearchResult {
    id: string
    username: string
    displayName?: string | null
    avatarUrl?: string | null
}

export interface TeamMatch {
    id: string
    teamId: string
    opponentName: string
    startsAt: string
    endsAt?: string | null
    venueName?: string | null
    competitionName?: string | null
    homeAway: 'HOME' | 'AWAY' | 'NEUTRAL'
    status: 'SCHEDULED' | 'CONFIRMED' | 'POSTPONED' | 'CANCELLED' | 'COMPLETED'
    notes?: string | null
}

export interface TeamMember {
    id: string
    teamId: string
    userId: string
    username?: string
    displayName?: string
    avatarUrl?: string | null
    membershipRole: TeamMembershipRole
    jerseyNumber?: number | null
    status: string
}

interface ApiEnvelope<T> {
    data: T
    message?: string
    success?: boolean
}

const unwrap = <T,>(response: any): T => {
    const body = response?.data
    if (body && typeof body === 'object' && Object.prototype.hasOwnProperty.call(body, 'data')) {
        return (body as ApiEnvelope<T>).data
    }
    return body as T
}

export const getMyOrganizations = async (): Promise<Organization[]> =>
    unwrap<Organization[]>(await apiClient.get('/organizations/mine'))

export const createOrganization = async (payload: {
    name: string
    slug?: string
    organizationType?: OrganizationType
}): Promise<Organization> =>
    unwrap<Organization>(await apiClient.post('/organizations', payload))

export const addOrganizationMember = async (
    organizationId: string,
    userId: string,
    membershipRole: OrganizationMembershipRole = 'MEMBER'
): Promise<OrganizationMember> =>
    unwrap<OrganizationMember>(await apiClient.post(
        '/organizations/' + organizationId + '/members',
        { userId, membershipRole }
    ))

export const getOrganizationMembers = async (organizationId: string): Promise<OrganizationMember[]> =>
    unwrap<OrganizationMember[]>(await apiClient.get('/organizations/' + organizationId + '/members'))

export const getOrganizationTeams = async (organizationId: string): Promise<OrganizationTeam[]> =>
    unwrap<OrganizationTeam[]>(await apiClient.get('/organizations/' + organizationId + '/teams'))

export const createOrganizationTeam = async (organizationId: string, payload: {
    name: string
    sportCode: string
    ageGroup?: string
    genderCategory?: string
    primaryColor?: string
    secondaryColor?: string
    logoUrl?: string
}): Promise<OrganizationTeam> =>
    unwrap<OrganizationTeam>(await apiClient.post(
        '/organizations/' + organizationId + '/teams',
        payload
    ))

export const getMyTeams = async (): Promise<OrganizationTeam[]> =>
    unwrap<OrganizationTeam[]>(await apiClient.get('/teams/mine'))

export const addTeamMember = async (
    teamId: string,
    userId: string,
    membershipRole: TeamMembershipRole = 'PLAYER',
    jerseyNumber?: number
): Promise<TeamMember> =>
    unwrap<TeamMember>(await apiClient.post(
        '/teams/' + teamId + '/members',
        { userId, membershipRole, jerseyNumber }
    ))


export const getTeamProfile = async (teamId: string): Promise<OrganizationTeam> =>
    unwrap<OrganizationTeam>(await apiClient.get('/teams/' + teamId))

export const updateTeamProfile = async (teamId: string, payload: {
    name: string
    ageGroup?: string | null
    genderCategory?: string | null
    primaryColor: string
    secondaryColor: string
    publiclyDiscoverable?: boolean
}): Promise<OrganizationTeam> =>
    unwrap<OrganizationTeam>(await apiClient.put('/teams/' + teamId, payload))

export const uploadTeamLogo = async (teamId: string, asset: {
    uri: string
    fileName?: string | null
    mimeType?: string | null
}): Promise<OrganizationTeam> => {
    const form = new FormData()
    const contentType = asset.mimeType || 'image/jpeg'
    const extension = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg'
    form.append('file', { uri: asset.uri, name: asset.fileName || 'team-logo.' + extension, type: contentType } as any)
    form.append('contentType', contentType)
    return unwrap<OrganizationTeam>(await apiClient.post('/teams/' + teamId + '/logo', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
    }))
}

export const getTeamMembers = async (teamId: string): Promise<TeamMember[]> =>
    unwrap<TeamMember[]>(await apiClient.get('/teams/' + teamId + '/members'))

export const updateTeamMember = async (
    teamId: string,
    membershipId: string,
    membershipRole: TeamMembershipRole,
    jerseyNumber?: number
): Promise<TeamMember> => unwrap<TeamMember>(await apiClient.put(
    '/teams/' + teamId + '/members/' + membershipId,
    { membershipRole, jerseyNumber: membershipRole === 'PLAYER' ? jerseyNumber ?? null : null }
))

export const removeTeamMember = async (teamId: string, membershipId: string): Promise<TeamMember> =>
    unwrap<TeamMember>(await apiClient.delete('/teams/' + teamId + '/members/' + membershipId))



// Backend limits results to active accounts with public profiles.
export const searchUsers = async (query: string): Promise<UserSearchResult[]> =>
    unwrap<UserSearchResult[]>(await apiClient.get('/users/search', { params: { q: query } }))


export const getTeamMatches = async (teamId: string, from?: string, to?: string): Promise<TeamMatch[]> => {
    const params: Record<string, string> = {}
    if (from) params.from = from
    if (to) params.to = to
    const path = '/teams/' + teamId + '/matches'
    const response = Object.keys(params).length
        ? await apiClient.get(path, { params })
        : await apiClient.get(path)
    return unwrap<TeamMatch[]>(response)
}

export const createTeamMatch = async (teamId: string, payload: {
    opponentName: string
    startsAt: string
    venueName?: string
    competitionName?: string
    homeAway: TeamMatch['homeAway']
}): Promise<TeamMatch> => unwrap<TeamMatch>(await apiClient.post(
    '/teams/' + teamId + '/matches',
    payload
))

export const updateTeamMatch = async (teamId: string, matchId: string, payload: Partial<TeamMatch>): Promise<TeamMatch> =>
    unwrap<TeamMatch>(await apiClient.put('/teams/' + teamId + '/matches/' + matchId, payload))

export const cancelTeamMatch = async (teamId: string, matchId: string): Promise<TeamMatch> =>
    unwrap<TeamMatch>(await apiClient.delete('/teams/' + teamId + '/matches/' + matchId))


export type CallupStatus = 'NOT_CREATED' | 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
export type CallupLineupRole = 'UNASSIGNED' | 'STARTER' | 'SUBSTITUTE'
export type CallupResponseStatus = 'PENDING' | 'AVAILABLE' | 'UNAVAILABLE'

export interface TeamMatchCallupPlayer {
    id: string
    membershipId: string
    userId: string
    username?: string
    displayName?: string | null
    avatarUrl?: string | null
    jerseyNumber?: number | null
    lineupRole: CallupLineupRole
    responseStatus: CallupResponseStatus
    responseNote?: string | null
    respondedAt?: string | null
}

export interface TeamMatchCallupAuditEvent {
    id: string
    eventType: string
    previousStatus?: string | null
    newStatus?: string | null
    details?: string
    actorName?: string | null
    createdAt: string
}

export interface TeamMatchCallup {
    id: string | null
    teamId: string
    matchId: string
    matchOpponent?: string
    matchStartsAt?: string
    status: CallupStatus
    notes?: string | null
    publishedAt?: string | null
    players: TeamMatchCallupPlayer[]
}

const callupPath = (teamId: string, matchId: string) =>
    '/teams/' + teamId + '/matches/' + matchId + '/callup'

export const getTeamMatchCallup = async (teamId: string, matchId: string): Promise<TeamMatchCallup> =>
    unwrap<TeamMatchCallup>(await apiClient.get(callupPath(teamId, matchId)))

export const createTeamMatchCallup = async (
    teamId: string,
    matchId: string,
    notes?: string
): Promise<TeamMatchCallup> =>
    unwrap<TeamMatchCallup>(await apiClient.post(callupPath(teamId, matchId), { notes }))

export const updateTeamMatchCallup = async (
    teamId: string,
    matchId: string,
    payload: { notes?: string; players: Array<{ membershipId: string; lineupRole: CallupLineupRole }> }
): Promise<TeamMatchCallup> =>
    unwrap<TeamMatchCallup>(await apiClient.put(callupPath(teamId, matchId), payload))

export const publishTeamMatchCallup = async (teamId: string, matchId: string): Promise<TeamMatchCallup> =>
    unwrap<TeamMatchCallup>(await apiClient.post(callupPath(teamId, matchId) + '/publish'))

export const cancelTeamMatchCallup = async (teamId: string, matchId: string): Promise<TeamMatchCallup> =>
    unwrap<TeamMatchCallup>(await apiClient.post(callupPath(teamId, matchId) + '/cancel'))

export const getTeamMatchCallupHistory = async (teamId: string, matchId: string): Promise<TeamMatchCallupAuditEvent[]> =>
    unwrap<TeamMatchCallupAuditEvent[]>(await apiClient.get(callupPath(teamId, matchId) + '/history'))

export const respondToTeamMatchCallup = async (
    teamId: string,
    matchId: string,
    responseStatus: Exclude<CallupResponseStatus, 'PENDING'>,
    responseNote?: string
): Promise<TeamMatchCallupPlayer> =>
    unwrap<TeamMatchCallupPlayer>(await apiClient.patch(callupPath(teamId, matchId) + '/response', {
        responseStatus,
        responseNote,
    }))


export interface PublicTeam {
    id: string
    sportCode: string
    sportName: string
    name: string
    organizationName?: string | null
    primaryColor?: string | null
    secondaryColor?: string | null
    logoUrl?: string | null
    ageGroup?: string | null
    genderCategory?: string | null
}

export const getPublicTeams = async (query?: string): Promise<PublicTeam[]> => {
    const params = query?.trim() ? { q: query.trim() } : undefined
    return unwrap<PublicTeam[]>(await apiClient.get('/teams/public', params ? { params } : undefined))
}


export type TeamMatchReportStatus = 'NOT_CREATED' | 'DRAFT' | 'SUBMITTED' | 'CONFIRMED'
export interface TeamMatchReport {
    id?: string
    teamId: string
    matchId: string
    status: TeamMatchReportStatus
    homeScore?: number | null
    awayScore?: number | null
    periodScores: Array<{ period: number; homeScore: number; awayScore: number }>
    statistics: { home?: Record<string, number>; away?: Record<string, number> }
    notes?: string | null
    officialReportUrl?: string | null
    submittedAt?: string | null
    confirmedAt?: string | null
    history?: Array<{ eventType: string; details?: string | null; actorName?: string | null; createdAt: string }>
    officialReportFileName?: string | null
    officialReportMimeType?: string | null
    officialReportSizeBytes?: number | null
}
const reportPath = (teamId: string, matchId: string) =>
    '/teams/' + teamId + '/matches/' + matchId + '/report'
export const getTeamMatchReport = async (teamId: string, matchId: string): Promise<TeamMatchReport> =>
    unwrap<TeamMatchReport>(await apiClient.get(reportPath(teamId, matchId)))
export const createTeamMatchReport = async (teamId: string, matchId: string, payload: Partial<TeamMatchReport>) =>
    unwrap<TeamMatchReport>(await apiClient.post(reportPath(teamId, matchId), payload))
export const updateTeamMatchReport = async (teamId: string, matchId: string, payload: Partial<TeamMatchReport>) =>
    unwrap<TeamMatchReport>(await apiClient.put(reportPath(teamId, matchId), payload))
export const submitTeamMatchReport = async (teamId: string, matchId: string) =>
    unwrap<TeamMatchReport>(await apiClient.post(reportPath(teamId, matchId) + '/submit'))
export const confirmTeamMatchReport = async (teamId: string, matchId: string) =>
    unwrap<TeamMatchReport>(await apiClient.post(reportPath(teamId, matchId) + '/confirm'))

export const uploadTeamMatchReportAttachment = async (
    teamId: string,
    matchId: string,
    asset: { uri: string; name: string; mimeType: string }
): Promise<TeamMatchReport> => {
    const form = new FormData()
    form.append('file', { uri: asset.uri, name: asset.name, type: asset.mimeType } as any)
    form.append('contentType', asset.mimeType)
    form.append('originalFileName', asset.name)
    return unwrap<TeamMatchReport>(await apiClient.post(
        reportPath(teamId, matchId) + '/attachment',
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } }
    ))
}
