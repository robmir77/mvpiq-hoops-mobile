import { canLoadAdminOnlineUsers, getAvailableActions } from '../RoleDashboard'
import { NavigationSection, UserRole } from '@/features/auth/types/auth.types'

const section = (id: string, accessible = true): NavigationSection => ({
  id,
  title: id,
  description: '',
  icon: null,
  accessible,
  sortOrder: 0,
})

describe('role dashboard action access', () => {
  it('shows only actions backed by accessible sections', () => {
    const actions = getAvailableActions(UserRole.TRAINER, [
      section('trainer_clients'),
      section('trainer_programs', false),
      section('player_training'),
    ])

    expect(actions.map(action => action.route)).toEqual(['trainer_clients'])
  })

  it('keeps Player actions separate from Trainer and Scout tools', () => {
    const actions = getAvailableActions(UserRole.PLAYER, [
      section('player_workouts'),
      section('trainer_clients'),
      section('scout_search'),
      section('player_events'),
    ])

    expect(actions.map(action => action.route)).toEqual(['player_workouts', 'player_events'])
  })

  it('keeps Trainer actions focused on managed athletes and training', () => {
    const actions = getAvailableActions(UserRole.TRAINER, [
      section('trainer_clients'),
      section('trainer_programs'),
      section('trainer_exercises'),
      section('trainer_ai'),
      section('admin_users'),
    ])

    expect(actions.map(action => action.route)).toEqual([
      'trainer_clients',
      'trainer_programs',
      'trainer_exercises',
      'trainer_ai',
    ])
  })

  it('does not expose placeholder Creator tools or unrelated role actions', () => {
    const actions = getAvailableActions(UserRole.CREATOR, [
      section('creator_content'),
      section('creator_templates'),
      section('creator_analytics'),
      section('admin_users'),
      section('player_training'),
    ])

    expect(actions.map(action => action.route)).toEqual(['creator_content'])
  })

  it('limits Guest actions to public events and media', () => {
    const actions = getAvailableActions(UserRole.GUEST, [
      section('player_events'),
      section('player_media'),
      section('player_cv'),
      section('messages'),
      section('settings'),
    ])

    expect(actions.map(action => action.route)).toEqual(['player_events', 'player_media'])
  })

  it('uses the Admin notification section without requiring the generic notification route', () => {
    const actions = getAvailableActions(UserRole.ADMIN, [
      section('admin_users'),
      section('admin_subscriptions'),
      section('admin_notifications'),
      section('admin_checklist'),
      section('admin_gamification'),
      section('player_training'),
    ])

    expect(actions.map(action => action.route)).toEqual([
      'admin_users',
      'admin_subscriptions',
      'admin_notifications',
      'admin_checklist',
      'admin_gamification',
    ])
  })


  it('loads the Admin online-user overview only when admin_users is explicitly accessible', () => {
    expect(canLoadAdminOnlineUsers(UserRole.ADMIN, [section('admin_users')])).toBe(true)
    expect(canLoadAdminOnlineUsers(UserRole.ADMIN, [section('admin_users', false)])).toBe(false)
    expect(canLoadAdminOnlineUsers(UserRole.ADMIN, [section('notifications')])).toBe(false)
    expect(canLoadAdminOnlineUsers(UserRole.PLAYER, [section('admin_users')])).toBe(false)
    expect(canLoadAdminOnlineUsers(UserRole.TRAINER, [section('admin_users')])).toBe(false)
    expect(canLoadAdminOnlineUsers(UserRole.SCOUT, [section('admin_users')])).toBe(false)
    expect(canLoadAdminOnlineUsers(UserRole.CREATOR, [section('admin_users')])).toBe(false)
    expect(canLoadAdminOnlineUsers(UserRole.GUEST, [section('admin_users')])).toBe(false)
  })

  it('keeps Scout discovery and ranking separate from Player features', () => {
    const actions = getAvailableActions(UserRole.SCOUT, [
      section('scout_search'),
      section('ranking'),
      section('player_workouts'),
      section('creator_content'),
    ])

    expect(actions.map(action => action.route)).toEqual(['scout_search', 'ranking'])
  })
})
