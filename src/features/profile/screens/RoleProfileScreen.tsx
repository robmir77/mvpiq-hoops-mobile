import React, { useContext } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { UserRole } from '@/features/auth/types/auth.types'
import ProfileScreen from './ProfileScreen'
import TrainerProfileScreen from '@/features/trainer/screens/TrainerProfileScreen'
import ScoutProfileScreen from '@/features/scouting/screens/ScoutProfileScreen'
import CreatorProfileScreen from '@/features/creator/screens/CreatorProfileScreen'

const ROLE_LABELS: Record<UserRole, string> = {
    [UserRole.PLAYER]: 'Giocatore',
    [UserRole.TRAINER]: 'Allenatore',
    [UserRole.SCOUT]: 'Scout',
    [UserRole.CREATOR]: 'Creator',
    [UserRole.GUEST]: 'Guest',
    [UserRole.ADMIN]: 'Amministratore',
}

function AccountRoleProfileScreen({ role }: { role: UserRole }) {
    const auth = useContext(AuthContext)
    const user = auth?.user
    const roleLabel = ROLE_LABELS[role]

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <View style={styles.avatar}>
                    <Text style={styles.avatarText}>
                        {(user?.displayName || user?.username || roleLabel).trim().charAt(0).toUpperCase()}
                    </Text>
                </View>
                <Text accessibilityRole="header" style={styles.name}>
                    {user?.displayName || user?.username || 'Profilo'}
                </Text>
                <Text style={styles.role}>{roleLabel}</Text>
            </View>

            <View style={styles.section}>
                <Text style={styles.sectionTitle}>Account</Text>
                <Text style={styles.label}>Username</Text>
                <Text style={styles.value}>{user?.username || '—'}</Text>
                <Text style={styles.label}>Email</Text>
                <Text style={styles.value}>{user?.email || '—'}</Text>
            </View>

            <View style={styles.notice}>
                <Text style={styles.noticeTitle}>Profilo {roleLabel}</Text>
                <Text style={styles.noticeText}>
                    La scheda dedicata a questo ruolo è in fase di progettazione. I dati dell’account restano disponibili qui e non vengono mostrati come se fossero informazioni sportive o professionali.
                </Text>
            </View>
        </View>
    )
}

export default function RoleProfileScreen() {
    const auth = useContext(AuthContext)
    const role = auth?.activeRole

    if (role === UserRole.PLAYER) return <ProfileScreen />
    if (role === UserRole.TRAINER) return <TrainerProfileScreen />
    if (role === UserRole.SCOUT) return <ScoutProfileScreen />
    if (role === UserRole.CREATOR) return <CreatorProfileScreen />
    if (role) return <AccountRoleProfileScreen role={role} />

    return <AccountRoleProfileScreen role={UserRole.GUEST} />
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0B0F1A',
        padding: 20,
    },
    header: {
        alignItems: 'center',
        paddingVertical: 28,
    },
    avatar: {
        width: 88,
        height: 88,
        borderRadius: 44,
        backgroundColor: '#1F2937',
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
    },
    avatarText: {
        color: '#F97316',
        fontSize: 36,
        fontWeight: '800',
    },
    name: {
        color: '#FFFFFF',
        fontSize: 23,
        fontWeight: '700',
    },
    role: {
        color: '#F97316',
        fontSize: 14,
        fontWeight: '600',
        marginTop: 6,
    },
    section: {
        backgroundColor: '#111827',
        borderRadius: 14,
        padding: 18,
        marginBottom: 16,
    },
    sectionTitle: {
        color: '#FFFFFF',
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 16,
    },
    label: {
        color: '#9CA3AF',
        fontSize: 12,
        marginTop: 10,
    },
    value: {
        color: '#FFFFFF',
        fontSize: 15,
        marginTop: 4,
    },
    notice: {
        borderWidth: 1,
        borderColor: '#374151',
        borderRadius: 14,
        padding: 16,
    },
    noticeTitle: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 8,
    },
    noticeText: {
        color: '#9CA3AF',
        fontSize: 13,
        lineHeight: 20,
    },
})
