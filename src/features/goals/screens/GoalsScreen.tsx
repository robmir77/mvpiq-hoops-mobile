import React, { useContext, useMemo, useState } from 'react'
import {
    View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator,
    RefreshControl, Modal, TextInput, KeyboardAvoidingView, Platform, Alert,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { MainStackParamList } from '@/app/navigation/types'
import { useGoals, useCreateGoal, useUpdateGoal, useDeleteGoal } from '../hooks/useGoals'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { Goal, GoalPriority, CreateGoalRequest } from '../types/goals.types'

type NavigationProp = NativeStackNavigationProp<MainStackParamList>
type Draft = {
    title: string; description: string; priority: GoalPriority
    targetValue: string; currentValue: string; unit: string; dueDate: string; progressPercentage: string
}
const emptyDraft: Draft = {
    title: '', description: '', priority: 'MEDIUM', targetValue: '',
    currentValue: '0', unit: '', dueDate: '', progressPercentage: '0',
}
const clamp = (n: number) => Math.max(0, Math.min(100, n))
const pct = (goal: Goal) => clamp(Number(goal.progressPercentage || 0))
const priorityLabel = (p: GoalPriority) => p === 'HIGH' ? 'ALTA' : p === 'LOW' ? 'BASSA' : 'MEDIA'

export default function GoalsScreen() {
    const navigation = useNavigation<NavigationProp>()
    const auth = useContext(AuthContext)
    const athleteId = auth?.user?.id
    const { data: goals = [], isLoading, isError, refetch, isRefetching } = useGoals(athleteId)
    const createMutation = useCreateGoal()
    const updateMutation = useUpdateGoal()
    const deleteMutation = useDeleteGoal()
    const [editorVisible, setEditorVisible] = useState(false)
    const [editingGoal, setEditingGoal] = useState<Goal | null>(null)
    const [draft, setDraft] = useState<Draft>(emptyDraft)
    const [filter, setFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ACTIVE')
    const [saving, setSaving] = useState(false)

    const active = goals.filter(g => g.status === 'ACTIVE' && !g.completed)
    const completed = goals.filter(g => g.completed || g.status === 'COMPLETED')
    const visibleGoals = useMemo(() => goals.filter(g =>
        filter === 'ALL' || (filter === 'ACTIVE' ? g.status === 'ACTIVE' && !g.completed : g.completed || g.status === 'COMPLETED')
    ).sort((a, b) => {
        const order: Record<GoalPriority, number> = { HIGH: 0, MEDIUM: 1, LOW: 2 }
        return order[a.priority] - order[b.priority] || pct(b) - pct(a)
    }), [goals, filter])

    const openCreate = () => {
        setEditingGoal(null)
        setDraft(emptyDraft)
        setEditorVisible(true)
    }
    const openEdit = (goal: Goal) => {
        setEditingGoal(goal)
        setDraft({
            title: goal.title, description: goal.description || '', priority: goal.priority || 'MEDIUM',
            targetValue: goal.targetValue == null ? '' : String(goal.targetValue),
            currentValue: goal.currentValue == null ? '0' : String(goal.currentValue),
            unit: goal.unit || '', dueDate: goal.dueDate || '',
            progressPercentage: String(pct(goal)),
        })
        setEditorVisible(true)
    }
    const setField = (key: keyof Draft, value: string) => setDraft(prev => ({ ...prev, [key]: value }))

    const save = async () => {
        if (!athleteId || !draft.title.trim()) {
            Alert.alert('Titolo richiesto', 'Inserisci un titolo per il tuo obiettivo.')
            return
        }
        const target = draft.targetValue.trim() ? Number(draft.targetValue.replace(',', '.')) : null
        const current = draft.currentValue.trim() ? Number(draft.currentValue.replace(',', '.')) : 0
        if ((target !== null && (!Number.isFinite(target) || target <= 0)) || !Number.isFinite(current) || current < 0) {
            Alert.alert('Valori non validi', 'Inserisci valori numerici validi. Il target deve essere maggiore di zero.')
            return
        }
        if (draft.dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(draft.dueDate)) {
            Alert.alert('Data non valida', 'Usa il formato AAAA-MM-GG, ad esempio 2027-03-31.')
            return
        }
        const progress = target ? clamp(Math.round(current / target * 100)) : clamp(Number(draft.progressPercentage) || 0)
        const data: CreateGoalRequest = {
            title: draft.title.trim(), description: draft.description.trim(),
            priority: draft.priority, targetValue: target, currentValue: current,
            unit: draft.unit.trim(), dueDate: draft.dueDate || null,
            progressPercentage: progress, status: progress >= 100 ? 'COMPLETED' : 'ACTIVE',
        }
        setSaving(true)
        try {
            if (editingGoal) await updateMutation.mutateAsync({ goalId: editingGoal.id, data })
            else await createMutation.mutateAsync({ athleteId, data })
            setEditorVisible(false)
        } catch {
            Alert.alert('Salvataggio non riuscito', 'Non è stato possibile salvare il goal. Riprova.')
        } finally {
            setSaving(false)
        }
    }

    const updateProgress = async (goal: Goal, delta: number) => {
        const next = clamp(pct(goal) + delta)
        const target = goal.targetValue ?? null
        const current = target && target > 0 ? Number((target * next / 100).toFixed(2)) : (goal.currentValue || 0)
        try {
            await updateMutation.mutateAsync({
                goalId: goal.id,
                data: {
                    title: goal.title, description: goal.description || '',
                    priority: goal.priority, targetValue: target, currentValue: current,
                    unit: goal.unit || '', dueDate: goal.dueDate || null,
                    progressPercentage: next, status: next >= 100 ? 'COMPLETED' : 'ACTIVE',
                },
            })
        } catch {
            Alert.alert('Aggiornamento non riuscito', 'Non è stato possibile aggiornare il progresso.')
        }
    }

    const completeGoal = async (goal: Goal) => {
        try {
            await updateMutation.mutateAsync({
                goalId: goal.id,
                data: {
                    title: goal.title, description: goal.description || '',
                    priority: goal.priority, targetValue: goal.targetValue ?? null,
                    currentValue: goal.targetValue ?? goal.currentValue ?? 0,
                    unit: goal.unit || '', dueDate: goal.dueDate || null,
                    progressPercentage: 100, status: 'COMPLETED',
                },
            })
        } catch {
            Alert.alert('Operazione non riuscita', 'Non è stato possibile completare il goal.')
        }
    }

    const removeGoal = (goal: Goal) => Alert.alert(
        'Eliminare questo obiettivo?',
        'Il goal verrà eliminato definitivamente.',
        [
            { text: 'Annulla', style: 'cancel' },
            { text: 'Elimina', style: 'destructive', onPress: () => deleteMutation.mutate(goal.id) },
        ],
    )

    if (!auth) return null
    if (isLoading) return <View style={styles.center}><ActivityIndicator size="large" color="#ff8c00" /></View>
    if (isError) return <View style={styles.center}><Text style={styles.error}>Non riesco a caricare gli obiettivi.</Text><TouchableOpacity onPress={() => refetch()}><Text style={styles.action}>Riprova</Text></TouchableOpacity></View>

    return (
        <View style={styles.container}>
            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor="#ff8c00" />}
            >
                <View style={styles.header}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.eyebrow}>IL TUO PIANO DI CRESCITA</Text>
                        <Text style={styles.title}>I miei obiettivi</Text>
                        <Text style={styles.subtitle}>Trasforma ciò che vuoi migliorare in risultati concreti.</Text>
                    </View>
                    <TouchableOpacity onPress={() => navigation.goBack()} style={styles.close}><Text style={styles.closeText}>✕</Text></TouchableOpacity>
                </View>

                <View style={styles.stats}>
                    <View style={styles.stat}><Text style={styles.statValue}>{active.length}</Text><Text style={styles.statLabel}>Attivi</Text></View>
                    <View style={styles.separator} />
                    <View style={styles.stat}><Text style={styles.statValue}>{completed.length}</Text><Text style={styles.statLabel}>Completati</Text></View>
                    <View style={styles.separator} />
                    <View style={styles.stat}><Text style={styles.statValue}>{goals.length}</Text><Text style={styles.statLabel}>Totali</Text></View>
                </View>

                <TouchableOpacity style={styles.createButton} onPress={openCreate}>
                    <Text style={styles.createButtonText}>＋  Nuovo obiettivo</Text>
                </TouchableOpacity>

                <View style={styles.filters}>
                    {(['ACTIVE', 'ALL', 'COMPLETED'] as const).map(value => (
                        <TouchableOpacity key={value} onPress={() => setFilter(value)} style={[styles.filter, filter === value && styles.filterActive]}>
                            <Text style={[styles.filterText, filter === value && styles.filterTextActive]}>
                                {value === 'ACTIVE' ? 'In corso' : value === 'COMPLETED' ? 'Completati' : 'Tutti'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {visibleGoals.length === 0 ? (
                    <View style={styles.empty}>
                        <Text style={styles.emptyEmoji}>{filter === 'COMPLETED' ? '🏆' : '🎯'}</Text>
                        <Text style={styles.emptyTitle}>{filter === 'COMPLETED' ? 'Ancora nessun traguardo' : 'Qui inizia il tuo percorso'}</Text>
                        <Text style={styles.emptyText}>{filter === 'COMPLETED' ? 'Completa i tuoi obiettivi e li ritroverai qui.' : 'Definisci un obiettivo concreto, misura i progressi e celebra ogni miglioramento.'}</Text>
                        {filter !== 'COMPLETED' && <TouchableOpacity style={styles.createButton} onPress={openCreate}><Text style={styles.createButtonText}>Crea il primo obiettivo</Text></TouchableOpacity>}
                    </View>
                ) : visibleGoals.map(goal => (
                    <View key={goal.id} style={styles.goalCard}>
                        <TouchableOpacity onPress={() => openEdit(goal)} activeOpacity={0.8}>
                            <View style={styles.goalHeader}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.goalTitle}>{goal.title}</Text>
                                    <Text style={styles.goalMeta}>{priorityLabel(goal.priority)} PRIORITÀ{goal.dueDate ? `  ·  ${goal.dueDate}` : ''}</Text>
                                </View>
                                <Text style={styles.percent}>{pct(goal)}%</Text>
                            </View>
                            {!!goal.description && <Text style={styles.description}>{goal.description}</Text>}
                            <View style={styles.track}><View style={[styles.fill, { width: `${pct(goal)}%` }]} /></View>
                            <Text style={styles.measure}>
                                {goal.targetValue != null
                                    ? `${goal.currentValue ?? 0} / ${goal.targetValue} ${goal.unit || ''}`
                                    : 'Progresso aggiornato manualmente'}
                            </Text>
                        </TouchableOpacity>
                        {goal.status === 'ACTIVE' && !goal.completed && (
                            <View style={styles.actions}>
                                <TouchableOpacity style={styles.smallAction} onPress={() => updateProgress(goal, -10)}><Text style={styles.smallActionText}>−10%</Text></TouchableOpacity>
                                <TouchableOpacity style={styles.smallAction} onPress={() => updateProgress(goal, 10)}><Text style={styles.smallActionText}>＋10%</Text></TouchableOpacity>
                                <TouchableOpacity style={styles.completeAction} onPress={() => completeGoal(goal)}><Text style={styles.completeText}>✓ Completa</Text></TouchableOpacity>
                                <TouchableOpacity style={styles.deleteAction} onPress={() => removeGoal(goal)}><Text style={styles.deleteText}>Elimina</Text></TouchableOpacity>
                            </View>
                        )}
                        {(goal.completed || goal.status === 'COMPLETED') && <Text style={styles.done}>🏆 Obiettivo raggiunto</Text>}
                    </View>
                ))}
            </ScrollView>

            <Modal visible={editorVisible} transparent animationType="slide" onRequestClose={() => setEditorVisible(false)}>
                <KeyboardAvoidingView style={styles.modalBackdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
                    <View style={styles.modal}>
                        <ScrollView keyboardShouldPersistTaps="handled">
                            <Text style={styles.modalTitle}>{editingGoal ? 'Modifica obiettivo' : 'Crea un obiettivo'}</Text>
                            <Text style={styles.fieldLabel}>Titolo *</Text>
                            <TextInput style={styles.input} placeholder="Es. Portare i tiri liberi all'80%" placeholderTextColor="#718096" value={draft.title} onChangeText={v => setField('title', v)} maxLength={200} />
                            <Text style={styles.fieldLabel}>Descrizione</Text>
                            <TextInput style={[styles.input, styles.multiline]} placeholder="Descrivi cosa vuoi migliorare e come..." placeholderTextColor="#718096" value={draft.description} onChangeText={v => setField('description', v)} multiline />
                            <Text style={styles.fieldLabel}>Priorità</Text>
                            <View style={styles.priorityRow}>
                                {(['LOW', 'MEDIUM', 'HIGH'] as const).map(p => (
                                    <TouchableOpacity key={p} style={[styles.priority, draft.priority === p && styles.prioritySelected]} onPress={() => setField('priority', p)}>
                                        <Text style={[styles.priorityText, draft.priority === p && styles.priorityTextSelected]}>{priorityLabel(p)}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                            <Text style={styles.fieldLabel}>Misura del risultato (facoltativa)</Text>
                            <View style={styles.measureRow}>
                                <TextInput style={[styles.input, styles.measureInput]} placeholder="Attuale" placeholderTextColor="#718096" keyboardType="decimal-pad" value={draft.currentValue} onChangeText={v => setField('currentValue', v)} />
                                <TextInput style={[styles.input, styles.measureInput]} placeholder="Target" placeholderTextColor="#718096" keyboardType="decimal-pad" value={draft.targetValue} onChangeText={v => setField('targetValue', v)} />
                                <TextInput style={[styles.input, styles.unitInput]} placeholder="Unità" placeholderTextColor="#718096" value={draft.unit} onChangeText={v => setField('unit', v)} />
                            </View>
                            <Text style={styles.fieldLabel}>Scadenza (AAAA-MM-GG)</Text>
                            <TextInput style={styles.input} placeholder="2027-03-31" placeholderTextColor="#718096" value={draft.dueDate} onChangeText={v => setField('dueDate', v)} />
                            {!draft.targetValue.trim() && <>
                                <Text style={styles.fieldLabel}>Progresso attuale (%)</Text>
                                <TextInput style={styles.input} keyboardType="number-pad" value={draft.progressPercentage} onChangeText={v => setField('progressPercentage', v)} />
                            </>}
                            <TouchableOpacity style={[styles.createButton, saving && { opacity: 0.6 }]} onPress={save} disabled={saving}>
                                {saving ? <ActivityIndicator color="#111827" /> : <Text style={styles.createButtonText}>Salva obiettivo</Text>}
                            </TouchableOpacity>
                            <TouchableOpacity style={styles.cancel} onPress={() => setEditorVisible(false)}><Text style={styles.cancelText}>Annulla</Text></TouchableOpacity>
                        </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </Modal>
        </View>
    )
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#0b0f1a' },
    content: { padding: 20, paddingTop: 38, paddingBottom: 50 },
    center: { flex: 1, backgroundColor: '#0b0f1a', alignItems: 'center', justifyContent: 'center' },
    error: { color: '#fca5a5', marginBottom: 14 },
    action: { color: '#ff9d26', fontWeight: '800' },
    header: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 22 },
    eyebrow: { color: '#ff9d26', fontSize: 10, fontWeight: '800', letterSpacing: 1.6, marginBottom: 7 },
    title: { color: '#fff', fontSize: 27, fontWeight: '900' },
    subtitle: { color: '#91a0b5', fontSize: 12, lineHeight: 18, marginTop: 6 },
    close: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#1b2638', alignItems: 'center', justifyContent: 'center' },
    closeText: { color: '#dbe4f0', fontSize: 16, fontWeight: '700' },
    stats: { flexDirection: 'row', backgroundColor: '#121c2c', borderRadius: 16, paddingVertical: 17, marginBottom: 17, borderWidth: 1, borderColor: '#26354b' },
    stat: { flex: 1, alignItems: 'center' },
    statValue: { color: '#ff9d26', fontSize: 23, fontWeight: '900' },
    statLabel: { color: '#91a0b5', fontSize: 11, marginTop: 4 },
    separator: { width: 1, backgroundColor: '#2b3a50' },
    createButton: { backgroundColor: '#ff8c00', borderRadius: 12, padding: 14, alignItems: 'center', marginBottom: 18 },
    createButtonText: { color: '#111827', fontWeight: '900', fontSize: 14 },
    filters: { flexDirection: 'row', backgroundColor: '#121c2c', padding: 4, borderRadius: 12, marginBottom: 16 },
    filter: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 9 },
    filterActive: { backgroundColor: '#29364a' },
    filterText: { color: '#8795aa', fontSize: 12, fontWeight: '700' },
    filterTextActive: { color: '#fff' },
    empty: { backgroundColor: '#121c2c', borderRadius: 18, padding: 25, alignItems: 'center', borderWidth: 1, borderColor: '#26354b' },
    emptyEmoji: { fontSize: 36, marginBottom: 10 },
    emptyTitle: { color: '#fff', fontSize: 17, fontWeight: '800', textAlign: 'center' },
    emptyText: { color: '#91a0b5', fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 8, marginBottom: 17 },
    goalCard: { backgroundColor: '#121c2c', borderWidth: 1, borderColor: '#26354b', borderRadius: 16, padding: 16, marginBottom: 12 },
    goalHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
    goalTitle: { color: '#fff', fontSize: 15, fontWeight: '800' },
    goalMeta: { color: '#8492a8', fontSize: 10, fontWeight: '700', marginTop: 5, letterSpacing: 0.5 },
    percent: { color: '#ff9d26', fontSize: 21, fontWeight: '900' },
    description: { color: '#9aa8bb', fontSize: 12, lineHeight: 18, marginBottom: 12 },
    track: { height: 8, backgroundColor: '#29364a', borderRadius: 8, overflow: 'hidden' },
    fill: { height: 8, backgroundColor: '#ff8c00', borderRadius: 8 },
    measure: { color: '#8795aa', fontSize: 10, marginTop: 8 },
    actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 14 },
    smallAction: { paddingHorizontal: 11, paddingVertical: 8, backgroundColor: '#26354b', borderRadius: 9 },
    smallActionText: { color: '#dbe4f0', fontWeight: '800', fontSize: 11 },
    completeAction: { paddingHorizontal: 11, paddingVertical: 8, backgroundColor: '#164e3d', borderRadius: 9 },
    completeText: { color: '#a7f3d0', fontWeight: '800', fontSize: 11 },
    deleteAction: { paddingHorizontal: 9, paddingVertical: 8 },
    deleteText: { color: '#fca5a5', fontSize: 11, fontWeight: '700' },
    done: { color: '#86efac', fontSize: 12, fontWeight: '800', marginTop: 12 },
    modalBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.72)' },
    modal: { maxHeight: '92%', backgroundColor: '#111b2b', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 30 },
    modalTitle: { color: '#fff', fontSize: 21, fontWeight: '900', marginBottom: 18 },
    fieldLabel: { color: '#b8c4d6', fontSize: 12, fontWeight: '700', marginBottom: 7, marginTop: 9 },
    input: { backgroundColor: '#1d2a3e', borderWidth: 1, borderColor: '#30415a', borderRadius: 10, color: '#fff', paddingHorizontal: 12, paddingVertical: 11, marginBottom: 4, fontSize: 13 },
    multiline: { minHeight: 75, textAlignVertical: 'top' },
    priorityRow: { flexDirection: 'row', gap: 8 },
    priority: { flex: 1, borderWidth: 1, borderColor: '#30415a', borderRadius: 9, paddingVertical: 10, alignItems: 'center' },
    prioritySelected: { backgroundColor: '#57340f', borderColor: '#ff8c00' },
    priorityText: { color: '#91a0b5', fontWeight: '800', fontSize: 11 },
    priorityTextSelected: { color: '#ffb454' },
    measureRow: { flexDirection: 'row', gap: 7 },
    measureInput: { flex: 1 },
    unitInput: { width: 74 },
    cancel: { padding: 12, alignItems: 'center' },
    cancelText: { color: '#91a0b5', fontWeight: '700' },
})
