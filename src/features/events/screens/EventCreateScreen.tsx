import React, { useContext, useState, useEffect } from 'react'
import {
    View, Text, StyleSheet, ScrollView, TextInput,
    TouchableOpacity, ActivityIndicator, Switch, Platform,
} from 'react-native'
import DateTimePicker from '@react-native-community/datetimepicker'
import { Picker } from '@react-native-picker/picker'
import { colors } from '@/shared/theme/colors'
import { globalStyles } from '@/shared/theme/globalStyles'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { useCreateEvent, useUpdateEvent, useLocations, useEvent, useCreateLocation } from '../hooks/useEvents'
import { EventType, EventVisibility, CreateEventPayload } from '../types/events.types'
import { useCustomAlert, CustomAlert } from '@/shared/components/CustomAlert'

const EVENT_TYPES: { value: EventType; label: string; emoji: string }[] = [
    { value: 'PICKUP',     label: 'Partita al campetto', emoji: '🏀' },
    { value: 'TRAINING',   label: 'Allenamento gruppo',  emoji: '💪' },
    { value: 'TOURNAMENT', label: 'Torneo',               emoji: '🏆' },
    { value: 'SOCIAL',     label: 'Ritrovo',              emoji: '🤝' },
]

const VISIBILITY_OPTIONS: { value: EventVisibility; label: string; desc: string }[] = [
    { value: 'PUBLIC',  label: 'Pubblico',  desc: 'Visibile a tutti' },
    { value: 'PRIVATE', label: 'Privato',   desc: 'Solo invitati' },
]

const updateCalendarDate = (current: Date, selected: Date) => {
    const next = new Date(current)
    next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate())
    return next
}

const TimeSelectors: React.FC<{ value: Date; onChange: (next: Date) => void }> = ({ value, onChange }) => {
    const updateTime = (part: 'hour' | 'minute', selected: number) => {
        const next = new Date(value)
        if (part === 'hour') next.setHours(selected)
        else next.setMinutes(selected)
        onChange(next)
    }

    return (
        <View style={styles.timeRow}>
            <View style={styles.timePickerCell}>
                <Text style={styles.timePickerLabel}>Ora</Text>
                <Picker selectedValue={value.getHours()} onValueChange={selected => updateTime('hour', Number(selected))} style={styles.timePicker} dropdownIconColor={colors.primary} accessibilityLabel="Seleziona l'ora">
                    {Array.from({ length: 24 }, (_, hour) => <Picker.Item key={hour} label={String(hour).padStart(2, '0')} value={hour} />)}
                </Picker>
            </View>
            <View style={styles.timePickerCell}>
                <Text style={styles.timePickerLabel}>Minuti</Text>
                <Picker selectedValue={value.getMinutes()} onValueChange={selected => updateTime('minute', Number(selected))} style={styles.timePicker} dropdownIconColor={colors.primary} accessibilityLabel="Seleziona i minuti">
                    {Array.from({ length: 60 }, (_, minute) => <Picker.Item key={minute} label={String(minute).padStart(2, '0')} value={minute} />)}
                </Picker>
            </View>
        </View>
    )
}

export default function EventCreateScreen({ route, navigation }: any) {
    const editEventId: string | undefined = route?.params?.eventId
    const isEdit = !!editEventId

    const auth = useContext(AuthContext)
    const userId = auth?.user?.id ?? ''
    const { alert, showError, showSuccess } = useCustomAlert()

    // Form state
    const [type, setType]                     = useState<EventType>('PICKUP')
    const [title, setTitle]                   = useState('')
    const [description, setDescription]       = useState('')
    const [startsAt, setStartsAt]             = useState(new Date(Date.now() + 3600_000))
    const [hasEndDate, setHasEndDate]         = useState(false)
    const [endsAt, setEndsAt]                 = useState(new Date(Date.now() + 7200_000))
    const [maxParticipants, setMaxParticipants] = useState('')
    const [entryFee, setEntryFee] = useState('')
    const [prizeDescription, setPrizeDescription] = useState('')
    const [allowWaitlist, setAllowWaitlist] = useState(true)
    const [visibility, setVisibility]         = useState<EventVisibility>('PUBLIC')
    const [locationId, setLocationId]         = useState<string | undefined>()
    const [newLocationName, setNewLocationName] = useState('')
    const [newLocationAddress, setNewLocationAddress] = useState('')
    const [newLocationCity, setNewLocationCity] = useState('')

    // Date picker
    const [showStartPicker, setShowStartPicker] = useState(false)
    const [showEndPicker, setShowEndPicker]     = useState(false)

    // Locations
    const locationsQuery = useLocations()
    const locations = locationsQuery.data ?? []
    const eventQuery = useEvent(editEventId ?? '', userId)
    const existingEvent = eventQuery.data

    // Mutations
    const createMutation = useCreateEvent(userId)
    const updateMutation = useUpdateEvent(userId, editEventId ?? '')
    const createLocationMutation = useCreateLocation(userId)

    // Pre-fill form in edit mode
    useEffect(() => {
        if (isEdit && existingEvent) {
            setType(existingEvent.type)
            setTitle(existingEvent.title)
            setDescription(existingEvent.description ?? '')
            setStartsAt(new Date(existingEvent.startsAt))
            if (existingEvent.endsAt) {
                setHasEndDate(true)
                setEndsAt(new Date(existingEvent.endsAt))
            }
            setMaxParticipants(existingEvent.maxParticipants?.toString() ?? '')
            setEntryFee(existingEvent.entryFeeAmount?.toString() ?? '')
            setPrizeDescription(existingEvent.prizeDescription ?? '')
            setAllowWaitlist(existingEvent.allowWaitlist !== false)
            setVisibility(existingEvent.visibility)
            setLocationId(existingEvent.locationId)
        }
    }, [existingEvent])

    const handleCreateLocation = async () => {
        if (!newLocationName.trim()) {
            showError('Luogo mancante', 'Inserisci il nome del campetto o della struttura.')
            return
        }
        try {
            const location = await createLocationMutation.mutateAsync({
                name: newLocationName.trim(),
                address: newLocationAddress.trim() || undefined,
                city: newLocationCity.trim() || undefined,
                courtType: 'OUTDOOR',
                isIndoor: false,
                isPublic: true,
            })
            setLocationId(location.id)
            setNewLocationName('')
            setNewLocationAddress('')
            setNewLocationCity('')
            showSuccess('Luogo creato', 'Il luogo è stato aggiunto e selezionato per questo evento.')
        } catch (e: any) {
            showError('Errore', e.message || 'Impossibile creare il luogo.')
        }
    }

    const handleSave = async () => {
        if (!title.trim()) {
            showError('Titolo mancante', 'Inserisci un titolo per l\'evento.')
            return
        }

        const feeValue = entryFee.trim() ? Number(entryFee.replace(',', '.')) : undefined
        if (feeValue !== undefined && (!Number.isFinite(feeValue) || feeValue < 0)) {
            showError('Quota non valida', 'Inserisci un importo valido maggiore o uguale a zero.')
            return
        }
        if (hasEndDate && endsAt <= startsAt) {
            showError('Data fine non valida', 'La data e l’ora di fine devono essere successive a quelle di inizio.')
            return
        }
        if (maxParticipants.trim() && (!Number.isSafeInteger(Number(maxParticipants)) || Number(maxParticipants) < 1)) {
            showError('Posti non validi', 'Il numero massimo di partecipanti deve essere almeno 1.')
            return
        }

        const payload: CreateEventPayload = {
            type,
            title: title.trim(),
            description: description.trim() || undefined,
            startsAt: startsAt.toISOString(),
            endsAt: hasEndDate ? endsAt.toISOString() : undefined,
            maxParticipants: maxParticipants ? parseInt(maxParticipants, 10) : undefined,
            entryFeeAmount: feeValue,
            entryFeeCurrency: 'EUR',
            prizeDescription: prizeDescription.trim() || undefined,
            allowWaitlist,
            visibility,
            locationId,
        }

        try {
            if (isEdit) {
                await updateMutation.mutateAsync(payload)
                showSuccess('Salvato!', 'Evento aggiornato con successo.')
                setTimeout(() => navigation.goBack(), 800)
            } else {
                const created = await createMutation.mutateAsync(payload)
                navigation.replace('EventDetail', { id: created.id })
            }
        } catch (e: any) {
            showError('Errore', e?.response?.data?.message || e?.message || 'Non è stato possibile salvare l’evento.')
        }
    }

    const isSaving = createMutation.isPending || updateMutation.isPending

    const formatDate = (d: Date) =>
        d.toLocaleDateString('it-IT', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })

    if (isEdit && eventQuery.isLoading) {
        return <View style={[globalStyles.container, { flex: 1, justifyContent: 'center', alignItems: 'center' }]}><ActivityIndicator color={colors.primary} /><Text style={{ color: colors.textSecondary, marginTop: 10 }}>Caricamento evento…</Text></View>
    }

    if (isEdit && eventQuery.isError) {
        return <View style={[globalStyles.container, { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }]}>
            <Text style={{ color: colors.textPrimary, textAlign: 'center', marginBottom: 14 }}>Non è stato possibile caricare l’evento da modificare.</Text>
            <TouchableOpacity onPress={() => { void eventQuery.refetch() }} accessibilityRole="button" accessibilityLabel="Riprova a caricare l’evento"><Text style={{ color: colors.primary, fontWeight: '700' }}>Riprova</Text></TouchableOpacity>
        </View>
    }

    return (
        <View style={globalStyles.container}>
            <CustomAlert {...alert} />
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }}>
                <Text style={styles.screenTitle} accessibilityRole="header">{isEdit ? 'Modifica evento' : 'Crea evento'}</Text>

                {/* Tipo */}
                <Text style={styles.label}>Tipo evento *</Text>
                <View style={styles.typeGrid}>
                    {EVENT_TYPES.map(t => (
                        <TouchableOpacity
                            key={t.value}
                            style={[styles.typeCard, type === t.value && styles.typeCardActive]}
                            onPress={() => setType(t.value)}
                            accessibilityRole="radio"
                            accessibilityLabel={t.label}
                            accessibilityState={{ selected: type === t.value }}
                            activeOpacity={0.75}
                        >
                            <Text style={styles.typeEmoji}>{t.emoji}</Text>
                            <Text style={[styles.typeLabel, type === t.value && styles.typeLabelActive]}>
                                {t.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Titolo */}
                <Text style={styles.label}>Titolo *</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Es. 5vs5 domenica mattina"
                    placeholderTextColor={colors.textSecondary}
                    value={title}
                    onChangeText={setTitle}
                    maxLength={200}
                />

                {/* Descrizione */}
                <Text style={styles.label}>Descrizione</Text>
                <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Regole, livello richiesto, cosa portare..."
                    placeholderTextColor={colors.textSecondary}
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    numberOfLines={3}
                />

                {/* Data inizio */}
                <Text style={styles.label}>Data inizio *</Text>
                <TouchableOpacity
                    style={styles.datePicker}
                    onPress={() => setShowStartPicker(true)}
                    accessibilityRole="button"
                    accessibilityLabel={`Data inizio: ${formatDate(startsAt)}`}
                >
                    <Text style={styles.datePickerText}>{formatDate(startsAt)}</Text>
                </TouchableOpacity>
                {showStartPicker && (
                    <DateTimePicker
                        value={startsAt}
                        mode="date"
                        display={Platform.OS === 'ios' ? 'inline' : 'default'}
                        minimumDate={new Date()}
                        onChange={(_, date) => {
                            if (Platform.OS === 'android') {
                                setTimeout(() => setShowStartPicker(false), 100)
                            } else {
                                setShowStartPicker(false)
                            }
                            if (date) setStartsAt(current => updateCalendarDate(current, date))
                        }}
                    />
                )}
                <TimeSelectors value={startsAt} onChange={setStartsAt} />

                {/* Data fine */}
                <View style={styles.switchRow}>
                    <Text style={styles.label}>Data fine</Text>
                    <Switch
                        value={hasEndDate}
                        onValueChange={setHasEndDate}
                        trackColor={{ false: colors.cardBorder, true: colors.primary }}
                        thumbColor="#fff"
                    />
                </View>
                {hasEndDate && (
                    <>
                        <TouchableOpacity
                            style={styles.datePicker}
                            onPress={() => setShowEndPicker(true)}
                            accessibilityRole="button"
                            accessibilityLabel={`Data fine: ${formatDate(endsAt)}`}
                        >
                            <Text style={styles.datePickerText}>{formatDate(endsAt)}</Text>
                        </TouchableOpacity>
                        {showEndPicker && (
                            <DateTimePicker
                                value={endsAt}
                                mode="date"
                                display={Platform.OS === 'ios' ? 'inline' : 'default'}
                                minimumDate={startsAt}
                                onChange={(_, date) => {
                                    if (Platform.OS === 'android') {
                                        setTimeout(() => setShowEndPicker(false), 100)
                                    } else {
                                        setShowEndPicker(false)
                                    }
                                    if (date) setEndsAt(current => updateCalendarDate(current, date))
                                }}
                            />
                        )}
                        <TimeSelectors value={endsAt} onChange={setEndsAt} />
                    </>
                )}

                {/* Max partecipanti */}
                <Text style={styles.label}>Max partecipanti (lascia vuoto = nessun limite)</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Es. 10"
                    placeholderTextColor={colors.textSecondary}
                    value={maxParticipants}
                    onChangeText={v => setMaxParticipants(v.replace(/\D/g, ''))}
                    keyboardType="number-pad"
                />

                <Text style={styles.label}>Quota di partecipazione (€) · facoltativa</Text>
                <TextInput
                    style={styles.input}
                    placeholder="Es. 5,00"
                    placeholderTextColor={colors.textSecondary}
                    value={entryFee}
                    onChangeText={setEntryFee}
                    keyboardType="decimal-pad"
                />

                <Text style={styles.label}>Premi in palio · facoltativo</Text>
                <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Descrivi eventuali premi o riconoscimenti..."
                    placeholderTextColor={colors.textSecondary}
                    value={prizeDescription}
                    onChangeText={setPrizeDescription}
                    multiline
                />

                <View style={styles.switchRow}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.label}>Consenti lista d’attesa</Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 11 }}>Quando i posti sono esauriti, gli altri possono accodarsi.</Text>
                    </View>
                    <Switch value={allowWaitlist} onValueChange={setAllowWaitlist} trackColor={{ false: colors.cardBorder, true: colors.primary }} thumbColor="#fff" />
                </View>

                {/* Visibilità */}
                <Text style={styles.label}>Visibilità</Text>
                <View style={styles.visibilityRow}>
                    {VISIBILITY_OPTIONS.map(v => (
                        <TouchableOpacity
                            key={v.value}
                            style={[styles.visibilityCard, visibility === v.value && styles.visibilityCardActive]}
                            onPress={() => setVisibility(v.value)}
                            accessibilityRole="radio"
                            accessibilityLabel={v.label}
                            accessibilityState={{ selected: visibility === v.value }}
                            activeOpacity={0.75}
                        >
                            <Text style={[styles.visibilityLabel, visibility === v.value && styles.visibilityLabelActive]}>
                                {v.label}
                            </Text>
                            <Text style={styles.visibilityDesc}>{v.desc}</Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {/* Location */}
                <Text style={styles.label}>Luogo dell'evento</Text>
                {locationsQuery.isError ? <View accessibilityRole="alert"><Text style={styles.visibilityDesc}>Non è stato possibile caricare i luoghi salvati.</Text><TouchableOpacity onPress={() => { void locationsQuery.refetch() }} accessibilityRole="button" accessibilityLabel="Riprova a caricare i luoghi"><Text style={styles.locationCreateButtonText}>Riprova</Text></TouchableOpacity></View> : null}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
                    <TouchableOpacity style={[styles.locationChip, !locationId && styles.locationChipActive]} onPress={() => setLocationId(undefined)} accessibilityRole="radio" accessibilityLabel="Luogo da definire" accessibilityState={{ selected: !locationId }}>
                        <Text style={[styles.locationChipText, !locationId && styles.locationChipTextActive]}>Da definire</Text>
                    </TouchableOpacity>
                    {locations.map(loc => (
                        <TouchableOpacity key={loc.id} style={[styles.locationChip, locationId === loc.id && styles.locationChipActive]} onPress={() => setLocationId(loc.id)} accessibilityRole="radio" accessibilityLabel={`Luogo ${loc.name}`} accessibilityState={{ selected: locationId === loc.id }}>
                            <Text style={[styles.locationChipText, locationId === loc.id && styles.locationChipTextActive]}>
                                📍 {loc.name}{loc.city ? ` · ${loc.city}` : ''}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
                <Text style={styles.label}>Oppure aggiungi un nuovo campetto / struttura</Text>
                <TextInput style={styles.input} placeholder="Nome del luogo" placeholderTextColor={colors.textSecondary} value={newLocationName} onChangeText={setNewLocationName} />
                <TextInput style={styles.input} placeholder="Indirizzo (facoltativo)" placeholderTextColor={colors.textSecondary} value={newLocationAddress} onChangeText={setNewLocationAddress} />
                <TextInput style={styles.input} placeholder="Città (facoltativa)" placeholderTextColor={colors.textSecondary} value={newLocationCity} onChangeText={setNewLocationCity} />
                <TouchableOpacity style={styles.locationCreateButton} onPress={handleCreateLocation} disabled={createLocationMutation.isPending} accessibilityRole="button" accessibilityLabel="Crea e seleziona nuovo luogo">
                    <Text style={styles.locationCreateButtonText}>{createLocationMutation.isPending ? 'Salvataggio...' : '＋ Crea e seleziona luogo'}</Text>
                </TouchableOpacity>

                {/* Save button */}
                <TouchableOpacity
                    style={[styles.saveButton, isSaving && { opacity: 0.6 }]}
                    onPress={handleSave}
                    disabled={isSaving}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={isEdit ? 'Salva modifiche evento' : 'Crea evento'}
                >
                    {isSaving
                        ? <ActivityIndicator color="#fff" />
                        : <Text style={styles.saveButtonText}>{isEdit ? 'Salva modifiche' : 'Crea evento'}</Text>
                    }
                </TouchableOpacity>
            </ScrollView>
        </View>
    )
}

const styles = StyleSheet.create({
    screenTitle: {
        fontSize: 22,
        fontWeight: '800',
        color: colors.textPrimary,
        marginBottom: 20,
    },
    label: {
        color: colors.textSecondary,
        fontSize: 13,
        fontWeight: '600',
        marginBottom: 6,
        marginTop: 4,
    },
    input: {
        backgroundColor: colors.card,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        color: colors.textPrimary,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 15,
        marginBottom: 14,
    },
    textArea: {
        height: 80,
        textAlignVertical: 'top',
    },
    typeGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
        marginBottom: 16,
    },
    typeCard: {
        width: '47%',
        backgroundColor: colors.card,
        borderRadius: 12,
        padding: 14,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        alignItems: 'center',
    },
    typeCardActive: {
        borderColor: colors.primary,
        backgroundColor: '#1a2540',
    },
    typeEmoji: {
        fontSize: 24,
        marginBottom: 6,
    },
    typeLabel: {
        color: colors.textSecondary,
        fontSize: 13,
        fontWeight: '600',
        textAlign: 'center',
    },
    typeLabelActive: {
        color: colors.primary,
    },
    datePicker: {
        backgroundColor: colors.card,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        paddingHorizontal: 14,
        paddingVertical: 12,
        marginBottom: 14,
    },
    datePickerText: {
        color: colors.textPrimary,
        fontSize: 15,
    },
    timeRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
    timePickerCell: { flex: 1, backgroundColor: colors.card, borderRadius: 10, borderWidth: 1, borderColor: colors.cardBorder, paddingHorizontal: 8 },
    timePickerLabel: { color: colors.textSecondary, fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingTop: 8 },
    timePicker: { color: colors.textPrimary, height: 48, marginTop: -4 },
    switchRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 6,
    },
    visibilityRow: {
        flexDirection: 'row',
        gap: 8,
        marginBottom: 16,
    },
    visibilityCard: {
        flex: 1,
        backgroundColor: colors.card,
        borderRadius: 10,
        padding: 10,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        alignItems: 'center',
    },
    visibilityCardActive: {
        borderColor: colors.primary,
        backgroundColor: '#1a2540',
    },
    visibilityLabel: {
        color: colors.textSecondary,
        fontWeight: '700',
        fontSize: 13,
        marginBottom: 2,
    },
    visibilityLabelActive: {
        color: colors.primary,
    },
    visibilityDesc: {
        color: colors.textSecondary,
        fontSize: 10,
        textAlign: 'center',
    },
    locationCreateButton: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.primary, borderRadius: 10, padding: 12, alignItems: 'center', marginBottom: 16 },
    locationCreateButtonText: { color: colors.primary, fontWeight: '700' },
    locationChip: {
        backgroundColor: colors.card,
        borderRadius: 20,
        paddingHorizontal: 14,
        paddingVertical: 8,
        marginRight: 8,
        borderWidth: 1,
        borderColor: colors.cardBorder,
    },
    locationChipActive: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    locationChipText: {
        color: colors.textSecondary,
        fontSize: 13,
        fontWeight: '600',
    },
    locationChipTextActive: {
        color: '#fff',
    },
    saveButton: {
        backgroundColor: colors.primary,
        borderRadius: 14,
        paddingVertical: 16,
        alignItems: 'center',
        marginTop: 8,
    },
    saveButtonText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 17,
    },
})
