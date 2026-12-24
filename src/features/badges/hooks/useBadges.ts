import { useState, useEffect, useContext } from 'react'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { getUserBadges, UserBadge } from '../api/badges.api'

export const useBadges = () => {
  const auth = useContext(AuthContext)
  const [badges, setBadges] = useState<UserBadge[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (auth?.user?.id) {
      loadBadges()
    } else {
      setBadges([])
      setError(false)
      setLoading(false)
    }
  }, [auth?.user?.id])

  const loadBadges = async () => {
    if (!auth?.user?.id) return
    try {
      setLoading(true)
      setError(false)
      setBadges(await getUserBadges(auth.user.id))
    } catch {
      setError(true)
      throw new Error('Impossibile caricare le medaglie')
    } finally {
      setLoading(false)
    }
  }

  const totalPoints = badges.reduce((sum, badge) => sum + badge.points, 0)
  const unlockedCount = badges.length

  return {
    badges,
    loading,
    error,
    totalPoints,
    unlockedCount,
    refetch: loadBadges
  }
}
