type OrganizationRole = 'OWNER' | 'ADMIN' | 'TRAINER' | 'PLAYER' | 'MEMBER' | undefined

const isOrganizationAdministrator = (role: OrganizationRole) =>
  role === 'OWNER' || role === 'ADMIN'

export const canManageOrganizationForActiveRole = (
  activeRole: string,
  membershipRole?: OrganizationRole,
): boolean => activeRole === 'ADMIN' ||
  (activeRole === 'TRAINER' && isOrganizationAdministrator(membershipRole))

export const canManageTeamForActiveRole = (
  activeRole: string,
  organizationRole: OrganizationRole,
  isActiveTeamTrainer: boolean,
): boolean => activeRole === 'ADMIN' ||
  (activeRole === 'TRAINER' && (isOrganizationAdministrator(organizationRole) || isActiveTeamTrainer))

export const canConfirmTeamMatchReportForActiveRole = (
  activeRole: string,
  organizationRole: OrganizationRole,
): boolean => activeRole === 'ADMIN' ||
  (activeRole === 'TRAINER' && isOrganizationAdministrator(organizationRole))
