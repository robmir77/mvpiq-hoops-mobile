import React, { useContext, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native'
import { useTrainer } from '../hooks/useTrainer'
import { AuthContext } from '@/features/auth/context/AuthContext'
import { TrainerProfile, TrainerSpecialization } from '../types/trainer.types'
import { SPECIALIZATION_LABELS } from '../api/trainer.api'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { colors } from '@/shared/theme/colors'

const SPECIALIZATIONS = Object.keys(SPECIALIZATION_LABELS) as TrainerSpecialization[]

export default function TrainerProfileScreen() {
  const auth = useContext(AuthContext)
  const { profile, loading, loadError, profileMissing, createProfile, updateProfile, refresh, retry } = useTrainer()
  const [refreshing, setRefreshing] = useState(false)
  const [formData, setFormData] = useState<Partial<TrainerProfile>>({})
  const [isEditing, setIsEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const { showError, showSuccess } = useGlobalAlert()

  useEffect(() => {
    if (!profile) {
      setFormData({
        headline: '',
        bio: '',
        experienceYears: null,
        specializations: [],
        certificationSummary: '',
        methodology: '',
        visibility: 'PRIVATE',
      })
      setIsEditing(profileMissing && !loadError)
      return
    }
    setFormData({
      headline: profile.headline || '',
      bio: profile.bio || '',
      experienceYears: profile.experienceYears ?? null,
      specializations: profile.specializations || [],
      certificationSummary: profile.certificationSummary || '',
      methodology: profile.methodology || '',
      visibility: profile.visibility || 'PRIVATE',
    })
    setIsEditing(!profile.headline && !profile.bio && !profile.specializations?.length)
  }, [profile, profileMissing])

  const toggleSpecialization = (value: TrainerSpecialization) => {
    setFormData(current => {
      const selected = current.specializations || []
      return {
        ...current,
        specializations: selected.includes(value)
          ? selected.filter(item => item !== value)
          : [...selected, value],
      }
    })
  }

  const save = async () => {
    if (saving) return
    setSaving(true)
    try {
      const payload = {
        ...formData,
        experienceYears: formData.experienceYears ?? null,
        specializations: formData.specializations || [],
        visibility: formData.visibility || 'PRIVATE',
      }
      if (profile) {
        await updateProfile(payload)
      } else {
        await createProfile(payload)
      }
      setIsEditing(false)
      showSuccess('Profilo salvato', profile ? 'Le informazioni del tuo profilo Trainer sono state aggiornate.' : 'Il tuo profilo professionale è stato creato.')
    } catch (error) {
      const message = error && typeof error === 'object' && 'response' in error
        ? (error as any).response?.data?.message
        : error instanceof Error ? error.message : null
      showError('Salvataggio non riuscito', message || 'Non è stato possibile salvare il profilo. Riprova.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color="#F97316" /></View>
  }

  const onRefresh = async () => {
    setRefreshing(true)
    try {
      await refresh()
    } finally {
      setRefreshing(false)
    }
  }

  if (loadError && !profile) {
    return (
      <View style={styles.center}>
        <Text style={styles.body}>Non è stato possibile caricare il profilo Trainer. Controlla la connessione e riprova.</Text>
        <TouchableOpacity style={styles.primaryButton} onPress={() => { void retry() }}>
          <Text style={styles.primaryButtonText}>Riprova</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F97316" />}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(profile?.displayName || auth?.user?.displayName || auth?.user?.username || 'T').trim().charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={styles.title}>{profile ? 'Profilo Allenatore' : 'Completa il profilo Trainer'}</Text>
          {!profile ? <Text style={styles.hint}>Inserisci le informazioni professionali per presentarti ad atleti e società.</Text> : null}
          <Text style={styles.subtitle}>{profile?.displayName || auth?.user?.displayName || auth?.user?.username || 'Il tuo profilo professionale'}</Text>
          {loadError && profile ? <Text style={styles.hint}>Non è stato possibile aggiornare i dati. Stai visualizzando l'ultima versione salvata; trascina verso il basso per riprovare.</Text> : null}
          <View style={[styles.visibility, formData.visibility === 'PUBLIC' ? styles.publicVisibility : styles.privateVisibility]}>
            <Text style={styles.visibilityText}>{formData.visibility === 'PUBLIC' ? 'Visibile pubblicamente' : 'Visibile solo a te'}</Text>
          </View>
        </View>

        {isEditing || !profile ? (
          <>
            {!profile ? <Text style={styles.hint}>I campi sono facoltativi: puoi completare e aggiornare il profilo in qualsiasi momento.</Text> : null}
            <Text style={styles.sectionTitle}>Presentazione</Text>
            <Text style={styles.label}>Titolo professionale</Text>
            <TextInput
              style={styles.input}
              value={formData.headline || ''}
              onChangeText={headline => setFormData(current => ({ ...current, headline }))}
              placeholder="Es. Allenatore giovanile e sviluppo individuale"
              placeholderTextColor="#6B7280"
              maxLength={120}
            />
            <Text style={styles.label}>Biografia</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={formData.bio || ''}
              onChangeText={bio => setFormData(current => ({ ...current, bio }))}
              placeholder="Racconta il tuo approccio e la tua esperienza..."
              placeholderTextColor="#6B7280"
              multiline
              maxLength={4000}
            />
            <Text style={styles.label}>Anni di esperienza</Text>
            <TextInput
              style={styles.input}
              value={formData.experienceYears == null ? '' : String(formData.experienceYears)}
              onChangeText={value => setFormData(current => ({
                ...current,
                experienceYears: value.trim() === '' ? null : Math.max(0, Math.min(60, Number.parseInt(value, 10) || 0)),
              }))}
              keyboardType="number-pad"
              placeholder="Es. 5"
              placeholderTextColor="#6B7280"
            />

            <Text style={styles.sectionTitle}>Specializzazioni</Text>
            <View style={styles.chips}>
              {SPECIALIZATIONS.map(value => {
                const selected = formData.specializations?.includes(value) || false
                return (
                  <TouchableOpacity
                    key={value}
                    onPress={() => toggleSpecialization(value)}
                    style={[styles.chip, selected && styles.chipSelected]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{SPECIALIZATION_LABELS[value]}</Text>
                  </TouchableOpacity>
                )
              })}
            </View>

            <Text style={styles.label}>Certificazioni (descrizione)</Text>
            <TextInput
              style={[styles.input, styles.multilineSmall]}
              value={formData.certificationSummary || ''}
              onChangeText={certificationSummary => setFormData(current => ({ ...current, certificationSummary }))}
              placeholder="Indica certificazioni e qualifiche; non sono verificate automaticamente."
              placeholderTextColor="#6B7280"
              multiline
              maxLength={1000}
            />
            <Text style={styles.label}>Metodo di allenamento</Text>
            <TextInput
              style={[styles.input, styles.multilineSmall]}
              value={formData.methodology || ''}
              onChangeText={methodology => setFormData(current => ({ ...current, methodology }))}
              placeholder="Descrivi il tuo metodo di lavoro..."
              placeholderTextColor="#6B7280"
              multiline
              maxLength={2000}
            />

            <Text style={styles.sectionTitle}>Visibilità</Text>
            <View style={styles.visibilityChoices}>
              <TouchableOpacity
                onPress={() => setFormData(current => ({ ...current, visibility: 'PRIVATE' }))}
                style={[styles.choice, formData.visibility !== 'PUBLIC' && styles.choiceSelected]}
              >
                <Text style={styles.choiceText}>Privato</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setFormData(current => ({ ...current, visibility: 'PUBLIC' }))}
                style={[styles.choice, formData.visibility === 'PUBLIC' && styles.choiceSelected]}
              >
                <Text style={styles.choiceText}>Pubblico</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.hint}>Se pubblico, la scheda professionale potrà essere trovata e consultata. I dati dell'account e le relazioni private restano separati.</Text>

            <TouchableOpacity style={styles.primaryButton} onPress={save} disabled={saving}>
              {saving ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.primaryButtonText}>{profile ? 'Salva modifiche' : 'Crea profilo'}</Text>}
            </TouchableOpacity>
            {profile ? (
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={() => {
                  if (!profile) return
                  setFormData({
                    headline: profile.headline || '',
                    bio: profile.bio || '',
                    experienceYears: profile.experienceYears ?? null,
                    specializations: profile.specializations || [],
                    certificationSummary: profile.certificationSummary || '',
                    methodology: profile.methodology || '',
                    visibility: profile.visibility || 'PRIVATE',
                  })
                  setIsEditing(false)
                }}
                disabled={saving}
              >
                <Text style={styles.cancelButtonText}>Annulla modifiche</Text>
              </TouchableOpacity>
            ) : null}
          </>
        ) : (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Presentazione</Text>
              <Text style={styles.headline}>{profile.headline || 'Titolo non inserito'}</Text>
              <Text style={styles.body}>{profile.bio || 'Aggiungi una biografia per presentare il tuo percorso.'}</Text>
              <Text style={styles.meta}>Esperienza: {profile.experienceYears ?? 'Non indicata'} {profile.experienceYears === 1 ? 'anno' : 'anni'}</Text>
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Specializzazioni</Text>
              <View style={styles.chips}>
                {(profile.specializations || []).map(value => (
                  <View key={value} style={styles.chip}><Text style={styles.chipText}>{SPECIALIZATION_LABELS[value]}</Text></View>
                ))}
                {!profile.specializations?.length && <Text style={styles.body}>Nessuna specializzazione indicata.</Text>}
              </View>
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Qualifiche e metodo</Text>
              <Text style={styles.label}>Certificazioni</Text>
              <Text style={styles.body}>{profile.certificationSummary || 'Non indicate'}</Text>
              <Text style={styles.label}>Metodo di allenamento</Text>
              <Text style={styles.body}>{profile.methodology || 'Non indicato'}</Text>
            </View>
            <TouchableOpacity style={styles.primaryButton} onPress={() => setIsEditing(true)}>
              <Text style={styles.primaryButtonText}>Modifica profilo</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 40 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  header: { alignItems: 'center', paddingVertical: 18, marginBottom: 16 },
  avatar: { width: 76, height: 76, borderRadius: 38, backgroundColor: colors.cardElevated, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  avatarText: { color: colors.primary, fontSize: 30, fontWeight: '800' },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800' },
  subtitle: { color: colors.textSecondary, marginTop: 5 },
  visibility: { marginTop: 10, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  publicVisibility: { backgroundColor: colors.successBorder },
  privateVisibility: { backgroundColor: colors.disabled },
  visibilityText: { color: colors.textPrimary, fontSize: 12, fontWeight: '600' },
  section: { backgroundColor: colors.surface, borderRadius: 14, padding: 16, marginBottom: 16 },
  sectionTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '700', marginTop: 16, marginBottom: 12 },
  label: { color: colors.textSecondary, fontSize: 13, marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: colors.cardElevated, color: colors.textPrimary, borderRadius: 10, padding: 13, fontSize: 15 },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  multilineSmall: { minHeight: 76, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { backgroundColor: colors.cardElevated, borderWidth: 1, borderColor: colors.disabled, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
  chipSelected: { backgroundColor: colors.primaryPressed, borderColor: colors.primary },
  chipText: { color: colors.textSecondary, fontSize: 13 },
  chipTextSelected: { color: colors.textPrimary, fontWeight: '700' },
  visibilityChoices: { flexDirection: 'row', gap: 10 },
  choice: { flex: 1, padding: 12, borderRadius: 10, alignItems: 'center', backgroundColor: colors.cardElevated, borderWidth: 1, borderColor: colors.disabled },
  choiceSelected: { borderColor: colors.primary, backgroundColor: colors.primaryPressed },
  choiceText: { color: colors.textPrimary, fontWeight: '600' },
  hint: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 10 },
  primaryButton: { backgroundColor: colors.primary, borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 16 },
  primaryButtonText: { color: colors.textPrimary, fontWeight: '700', fontSize: 15 },
  cancelButton: { borderWidth: 1, borderColor: colors.disabled, borderRadius: 10, padding: 13, alignItems: 'center', marginTop: 10 },
  cancelButtonText: { color: colors.textSecondary, fontWeight: '600', fontSize: 14 },
  headline: { color: colors.textPrimary, fontSize: 16, fontWeight: '700', marginBottom: 8 },
  body: { color: colors.textSecondary, fontSize: 14, lineHeight: 21 },
  meta: { color: colors.textSecondary, fontSize: 13, marginTop: 12 },
})
