import React, { useState } from 'react'
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { colors } from '@/shared/theme/colors'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import {
    AdminUserDTO,
    getAdminAudit,
    getAdminUsers,
    updateAdminUserStatus,
    assignAdminManagedRole,
    revokeAdminManagedRole,
} from '../api/users.api'

const MANAGED_ROLES = ['TRAINER', 'SCOUT', 'CREATOR', 'GUEST'] as const

export default function AdminUserManagementSection() {
    const queryClient = useQueryClient()
    const { showError, showConfirm } = useGlobalAlert()
    const [query, setQuery] = useState('')
    const [status, setStatus] = useState<'ACTIVE' | 'SUSPENDED'>('ACTIVE')
    const [reasons, setReasons] = useState<Record<string, string>>({})

    const usersQuery = useQuery({
        queryKey: ['admin-users', status, query],
        queryFn: () => getAdminUsers({ q: query.trim(), status, limit: 100 }),
        retry: 1,
    })
    const auditQuery = useQuery({
        queryKey: ['admin-audit'],
        queryFn: () => getAdminAudit(30),
        retry: 1,
    })

    const refresh = async () => {
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
            queryClient.invalidateQueries({ queryKey: ['admin-audit'] }),
        ])
    }
    const statusMutation = useMutation({
        mutationFn: ({ user, nextStatus }: { user: AdminUserDTO; nextStatus: 'ACTIVE' | 'SUSPENDED' }) =>
            updateAdminUserStatus(user.id, nextStatus, (reasons[user.id] || '').trim()),
        onSuccess: refresh,
        onError: (error: any) => showError('Operazione non riuscita', error?.response?.data?.message || error?.message || 'Impossibile aggiornare lo stato account'),
    })
    const roleMutation = useMutation({
        mutationFn: ({ user, role, revoke }: { user: AdminUserDTO; role: string; revoke: boolean }) =>
            revoke
                ? revokeAdminManagedRole(user.id, role, (reasons[user.id] || '').trim())
                : assignAdminManagedRole(user.id, role, (reasons[user.id] || '').trim()),
        onSuccess: refresh,
        onError: (error: any) => showError('Operazione non riuscita', error?.response?.data?.message || error?.message || 'Impossibile aggiornare il ruolo'),
    })

    const confirmStatus = (user: AdminUserDTO) => {
        if ((reasons[user.id] || '').trim().length < 5) {
            showError('Motivazione richiesta', 'Inserisci una motivazione di almeno 5 caratteri.')
            return
        }
        const nextStatus = user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE'
        showConfirm(
            nextStatus === 'SUSPENDED' ? 'Sospendere account?' : 'Riattivare account?',
            `Confermi la modifica per ${user.displayName || user.username}?`,
            'Conferma',
            () => statusMutation.mutate({ user, nextStatus }),
            'Annulla',
            nextStatus === 'SUSPENDED' ? 'error' : 'success'
        )
    }

    const changeRole = (user: AdminUserDTO, role: string) => {
        if ((reasons[user.id] || '').trim().length < 5) {
            Alert.alert('Motivazione richiesta', 'Inserisci una motivazione di almeno 5 caratteri.')
            return
        }
        const revoke = user.roles.includes(role)
        showConfirm(
            revoke ? 'Revocare ruolo?' : 'Assegnare ruolo?',
            `${revoke ? 'Revocare' : 'Assegnare'} ${role} a ${user.displayName || user.username}?`,
            'Conferma',
            () => roleMutation.mutate({ user, role, revoke }),
            'Annulla',
            revoke ? 'error' : 'success'
        )
    }

    return (
        <View style={{ backgroundColor: '#1F2937', borderRadius: 16, marginBottom: 20, borderWidth: 1, borderColor: '#374151', padding: 14 }}>
            <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 10 }}>
                Gestione riservata ad ADMIN. Ogni modifica richiede una motivazione e viene registrata. ADMIN e PLAYER non sono assegnabili da questa schermata: l'attivazione ADMIN richiede bootstrap controllato.
            </Text>
            <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Cerca username, nome o email"
                placeholderTextColor={colors.textMuted}
                style={{ backgroundColor: colors.background, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, color: colors.textPrimary, padding: 11, marginBottom: 10 }}
                autoCapitalize="none"
                accessibilityLabel="Cerca account"
            />
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                {(['ACTIVE', 'SUSPENDED'] as const).map(value => (
                    <TouchableOpacity key={value} onPress={() => setStatus(value)} style={{ flex: 1, padding: 9, borderRadius: 8, borderWidth: 1, borderColor: status === value ? colors.primary : colors.cardBorder, backgroundColor: status === value ? '#3A2614' : colors.background, alignItems: 'center' }}>
                        <Text style={{ color: status === value ? colors.primary : colors.textSecondary, fontWeight: '700', fontSize: 12 }}>{value === 'ACTIVE' ? 'Attivi' : 'Sospesi'}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {usersQuery.isLoading ? <ActivityIndicator color={colors.primary} /> :
                usersQuery.isError ? (
                    <TouchableOpacity onPress={() => usersQuery.refetch()}><Text style={{ color: colors.warning, fontSize: 12 }}>Errore caricamento utenti. Tocca per riprovare.</Text></TouchableOpacity>
                ) : (usersQuery.data || []).length === 0 ? (
                    <Text style={{ color: colors.textMuted, fontSize: 12 }}>Nessun account trovato.</Text>
                ) : (usersQuery.data || []).map(user => (
                    <View key={user.id} style={{ borderTopWidth: 1, borderTopColor: colors.cardBorder, paddingTop: 12, marginTop: 10 }}>
                        <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '800' }}>{user.displayName || user.username}</Text>
                        <Text style={{ color: colors.textMuted, fontSize: 11, marginTop: 3 }}>{user.email} · {user.status}</Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 4 }}>Ruoli: {user.roles.join(', ') || 'nessuno'}</Text>
                        <TextInput
                            value={reasons[user.id] || ''}
                            onChangeText={value => setReasons(current => ({ ...current, [user.id]: value }))}
                            placeholder="Motivazione obbligatoria (minimo 5 caratteri)"
                            placeholderTextColor={colors.textMuted}
                            style={{ backgroundColor: colors.background, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 9, color: colors.textPrimary, padding: 10, marginTop: 8, fontSize: 12 }}
                            accessibilityLabel={`Motivazione modifica account ${user.username}`}
                        />
                        <TouchableOpacity
                            onPress={() => confirmStatus(user)}
                            disabled={statusMutation.isPending || roleMutation.isPending}
                            style={{ backgroundColor: user.status === 'ACTIVE' ? '#7F1D1D' : '#14532D', borderRadius: 8, padding: 9, alignItems: 'center', marginTop: 8, opacity: statusMutation.isPending ? 0.5 : 1 }}
                        >
                            <Text style={{ color: '#fff', fontSize: 12, fontWeight: '700' }}>{user.status === 'ACTIVE' ? 'Sospendi account' : 'Riattiva account'}</Text>
                        </TouchableOpacity>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                            {MANAGED_ROLES.map(role => {
                                const assigned = user.roles.includes(role)
                                return (
                                    <TouchableOpacity key={role} onPress={() => changeRole(user, role)} disabled={statusMutation.isPending || roleMutation.isPending} style={{ borderRadius: 7, borderWidth: 1, borderColor: assigned ? '#B91C1C' : colors.primary, paddingHorizontal: 9, paddingVertical: 7 }}>
                                        <Text style={{ color: assigned ? '#FCA5A5' : colors.primary, fontSize: 11, fontWeight: '700' }}>{assigned ? `Revoca ${role}` : `Assegna ${role}`}</Text>
                                    </TouchableOpacity>
                                )
                            })}
                        </View>
                    </View>
                ))}

            <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '800', marginTop: 18, marginBottom: 6 }}>Registro attività amministrative</Text>
            {auditQuery.isLoading ? <ActivityIndicator color={colors.primary} /> :
                auditQuery.isError ? <Text style={{ color: colors.textMuted, fontSize: 11 }}>Registro non disponibile.</Text> :
                    (auditQuery.data || []).slice(0, 10).map(item => (
                        <View key={item.id} style={{ borderTopWidth: 1, borderTopColor: colors.cardBorder, paddingVertical: 8 }}>
                            <Text style={{ color: colors.textPrimary, fontSize: 11, fontWeight: '700' }}>{item.actionCode} {item.roleCode || ''}</Text>
                            <Text style={{ color: colors.textMuted, fontSize: 10 }}>Account {item.targetUserId} · {new Date(item.createdAt).toLocaleString()}</Text>
                            <Text style={{ color: colors.textSecondary, fontSize: 10 }}>{item.reason}</Text>
                        </View>
                    ))}
        </View>
    )
}
