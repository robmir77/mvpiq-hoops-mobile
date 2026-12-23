import { useState, useEffect, useContext } from 'react'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { getUserBadges, UserBadge } from '../api/badges.api'

export const useBadges = () => {
  const auth = useContext(AuthContext)
  const [badges, setBadges] = useState<UserBadge[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (auth?.user?.id) {
      loadBadges()
    } else {
      setBadges([])
      setLoading(false)
    }
  }, [auth?.user?.id])

  const loadBadges = async () => {
    if (!auth?.user?.id) return
    try {
      setLoading(true)
      setBadges(await getUserBadges(auth.user.id))
    } finally {
      setLoading(false)
    }
  }

  const totalPoints = badges.reduce((sum, badge) => sum + badge.points, 0)
  const unlockedCount = badges.length

  return {
    badges,
    loading,
    totalPoints,
    unlockedCount,
    refetch: loadBadges
  }
}
