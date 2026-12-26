import {
  canConfirmTeamMatchReportForActiveRole,
  canManageOrganizationForActiveRole,
  canManageTeamForActiveRole,
} from '../teamPermissions'

describe('team permissions follow the active application role', () => {
  it('allows organization administration to an active Trainer who owns or administers the organization', () => {
    expect(canManageOrganizationForActiveRole('TRAINER', 'OWNER')).toBe(true)
    expect(canManageOrganizationForActiveRole('TRAINER', 'ADMIN')).toBe(true)
  })

  it('does not expose organization management in the Player context', () => {
    expect(canManageOrganizationForActiveRole('PLAYER', 'OWNER')).toBe(false)
    expect(canManageOrganizationForActiveRole('PLAYER', 'ADMIN')).toBe(false)
  })

  it('allows an active Trainer to manage a team through an active Trainer membership', () => {
    expect(canManageTeamForActiveRole('TRAINER', undefined, true)).toBe(true)
  })

  it('does not expose Trainer team controls while the same multi-role account is in Player context', () => {
    expect(canManageTeamForActiveRole('PLAYER', undefined, true)).toBe(false)
  })

  it('requires an active Trainer or Admin context to confirm a match report', () => {
    expect(canConfirmTeamMatchReportForActiveRole('TRAINER', 'OWNER')).toBe(true)
    expect(canConfirmTeamMatchReportForActiveRole('TRAINER', 'ADMIN')).toBe(true)
    expect(canConfirmTeamMatchReportForActiveRole('PLAYER', 'OWNER')).toBe(false)
    expect(canConfirmTeamMatchReportForActiveRole('TRAINER', 'MEMBER')).toBe(false)
  })

  it('reserves platform administration controls for the Admin context', () => {
    expect(canManageOrganizationForActiveRole('ADMIN')).toBe(true)
    expect(canManageTeamForActiveRole('ADMIN', undefined, false)).toBe(true)
    expect(canConfirmTeamMatchReportForActiveRole('ADMIN', undefined)).toBe(true)
    expect(canManageOrganizationForActiveRole('PLAYER', undefined)).toBe(false)
  })
})
