import React, { useContext } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { UserRole } from '@/features/auth/types/auth.types'
import { colors } from '@/shared/theme/colors'
import { ScreenHeader } from '@/shared/components/ScreenHeader'
import { AppCard } from '@/shared/components/AppCard'
import ProfileScreen from './ProfileScreen'
import TrainerProfileScreen from '@/features/trainer/screens/TrainerProfileScreen'
import ScoutProfileScreen from '@/features/scouting/screens/ScoutProfileScreen'
import CreatorProfileScreen from '@/features/creator/screens/CreatorProfileScreen'

const ROLE_LABELS: Record<UserRole, string> = {
    [UserRole.PLAYER]: 'Giocatore',
    [UserRole.TRAINER]: 'Allenatore',
    [UserRole.SCOUT]: 'Scout',
    [UserRole.CREATOR]: 'Creator',
    [UserRole.GUEST]: 'Ospite',
    [UserRole.ADMIN]: 'Amministratore',
}

const ACCOUNT_ROLE_DESCRIPTIONS: Partial<Record<UserRole, string>> = {
    [UserRole.ADMIN]: 'Questo account dispone delle funzioni amministrative abilitate. Puoi gestire la piattaforma dalla dashboard e dalle sezioni presenti nel menu; qui trovi i soli dati identificativi dell’account.',
    [UserRole.GUEST]: 'Questo è il tuo profilo ospite. Puoi esplorare gli eventi e i contenuti pubblici disponibili; le informazioni private degli altri utenti restano protette.',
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
                <ScreenHeader
                    eyebrow="PROFILO"
                    title={user?.displayName || user?.username || 'Profilo'}
                    subtitle={roleLabel}
                    align="center"
                />
            </View>

            <AppCard style={styles.section}>
                <Text style={styles.sectionTitle}>Dati account</Text>
                <Text style={styles.label}>Username</Text>
                <Text style={styles.value}>{user?.username || '—'}</Text>
                <Text style={styles.label}>Email</Text>
                <Text style={styles.value}>{user?.email || '—'}</Text>
            </AppCard>

            <AppCard variant="outlined" style={styles.notice}>
                <Text style={styles.noticeTitle}>{role === UserRole.ADMIN ? 'Area amministrativa' : 'Profilo ospite'}</Text>
                <Text style={styles.noticeText}>{ACCOUNT_ROLE_DESCRIPTIONS[role] || `Questa è la scheda account del ruolo ${roleLabel}.`}</Text>
            </AppCard>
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
        backgroundColor: colors.background,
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
        backgroundColor: colors.cardElevated,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
    },
    avatarText: {
        color: colors.primary,
        fontSize: 36,
        fontWeight: '800',
    },
    name: {
        color: colors.textPrimary,
        fontSize: 23,
        fontWeight: '700',
    },
    role: {
        color: colors.primary,
        fontSize: 14,
        fontWeight: '600',
        marginTop: 6,
    },
    section: {
        backgroundColor: colors.surface,
        borderRadius: 14,
        padding: 18,
        marginBottom: 16,
    },
    sectionTitle: {
        color: colors.textPrimary,
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 16,
    },
    label: {
        color: colors.textSecondary,
        fontSize: 12,
        marginTop: 10,
    },
    value: {
        color: colors.textPrimary,
        fontSize: 15,
        marginTop: 4,
    },
    notice: {
        borderWidth: 1,
        borderColor: colors.cardBorder,
        borderRadius: 14,
        padding: 16,
    },
    noticeTitle: {
        color: colors.textPrimary,
        fontSize: 15,
        fontWeight: '700',
        marginBottom: 8,
    },
    noticeText: {
        color: colors.textSecondary,
        fontSize: 13,
        lineHeight: 20,
    },
})
