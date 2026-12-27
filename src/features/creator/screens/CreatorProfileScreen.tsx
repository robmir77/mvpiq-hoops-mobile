import React, { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { useGlobalAlert } from '@/shared/context/AlertContext'
import { colors } from '@/shared/theme/colors'
import { AppTextField } from '@/shared/components/AppTextField'
import { AppButton } from '@/shared/components/AppButton'
import { ScreenHeader } from '@/shared/components/ScreenHeader'
import {
  CreatorProfile,
  CreatorProfileInput,
  getMyCreatorProfile,
  updateMyCreatorProfile,
} from '../api/creator.api'

const CATEGORIES = [
  ['BASKETBALL_TUTORIALS', 'Tutorial basket'],
  ['SKILL_DEVELOPMENT', 'Sviluppo abilità'],
  ['TACTICAL_ANALYSIS', 'Analisi tattica'],
  ['TRAINING_DRILLS', 'Esercizi e allenamenti'],
  ['GAME_HIGHLIGHTS', 'Highlights partite'],
  ['SPORTS_EDUCATION', 'Formazione sportiva'],
  ['INTERVIEWS', 'Interviste'],
  ['NEWS', 'News'],
  ['GENERAL', 'Generale'],
] as const

const splitTags = (value: string) => value.split(',').map(item => item.trim()).filter(Boolean)

export default function CreatorProfileScreen() {
  const [profile, setProfile] = useState<CreatorProfile | null>(null)
  const [form, setForm] = useState<CreatorProfileInput>({
    headline: '',
    bio: '',
    organizationName: '',
    websiteUrl: '',
    contentCategories: [],
    languages: [],
    visibility: 'PRIVATE',
  })
  const [languagesText, setLanguagesText] = useState('')
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { showError, showSuccess } = useGlobalAlert()

  const loadProfile = async () => {
    setLoading(true)
    try {
      const current = await getMyCreatorProfile()
      setProfile(current)
      setForm({
        headline: current.headline || '',
        bio: current.bio || '',
        organizationName: current.organizationName || '',
        websiteUrl: current.websiteUrl || '',
        contentCategories: current.contentCategories || [],
        languages: current.languages || [],
        visibility: current.visibility || 'PRIVATE',
      })
      setLanguagesText((current.languages || []).join(', '))
      setEditing(!current.headline && !current.bio && !current.contentCategories?.length)
    } catch {
      showError('Profilo non disponibile', 'Non è stato possibile caricare il profilo Creator.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadProfile() }, [])

  const toggleCategory = (value: string) => {
    setForm(current => ({
      ...current,
      contentCategories: current.contentCategories.includes(value)
        ? current.contentCategories.filter(item => item !== value)
        : [...current.contentCategories, value],
    }))
  }

  const save = async () => {
    if (saving) return
    const input: CreatorProfileInput = {
      ...form,
      languages: splitTags(languagesText),
      contentCategories: form.contentCategories || [],
      visibility: form.visibility || 'PRIVATE',
    }
    setSaving(true)
    try {
      const saved = await updateMyCreatorProfile(input)
      setProfile(saved)
      setForm({
        headline: saved.headline || '',
        bio: saved.bio || '',
        organizationName: saved.organizationName || '',
        websiteUrl: saved.websiteUrl || '',
        contentCategories: saved.contentCategories || [],
        languages: saved.languages || [],
        visibility: saved.visibility || 'PRIVATE',
      })
      setLanguagesText((saved.languages || []).join(', '))
      setEditing(false)
      showSuccess('Profilo salvato', 'Le informazioni professionali Creator sono state aggiornate.')
    } catch (error: any) {
      showError('Salvataggio non riuscito', error?.message || 'Non è stato possibile salvare il profilo. Riprova.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <View style={styles.center}><ActivityIndicator size="large" color="#F97316" /></View>
  if (!profile) return (
    <View style={styles.center}>
      <Text style={styles.body}>Impossibile caricare il profilo Creator.</Text>
      <AppButton label="Riprova" onPress={() => void loadProfile()} variant="outline" size="small" fullWidth={false} />
    </View>
  )

  return (
    <View style={styles.container}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(profile.displayName || 'C').trim().charAt(0).toUpperCase()}</Text>
          </View>
          <ScreenHeader title="Profilo Creator" subtitle={profile.displayName || 'Il tuo profilo professionale'} align="center" />
          <View style={[styles.visibility, form.visibility === 'PUBLIC' ? styles.publicVisibility : styles.privateVisibility]}>
            <Text style={styles.visibilityText}>{form.visibility === 'PUBLIC' ? 'Visibile pubblicamente' : 'Visibile solo a te'}</Text>
          </View>
        </View>

        {editing ? (
          <>
            <Text style={styles.sectionTitle}>Presentazione editoriale</Text>
            <AppTextField label="Titolo / ruolo" value={form.headline || ''} onChangeText={headline => setForm(current => ({ ...current, headline }))} placeholder="Es. Video creator e formatore basket" maxLength={120} />
            <AppTextField label="Biografia" value={form.bio || ''} onChangeText={bio => setForm(current => ({ ...current, bio }))} placeholder="Descrivi il tuo progetto editoriale e i contenuti che realizzi..." multiline inputStyle={styles.multiline} maxLength={4000} />
            <AppTextField label="Società / organizzazione (facoltativo)" value={form.organizationName || ''} onChangeText={organizationName => setForm(current => ({ ...current, organizationName }))} placeholder="Nome organizzazione" maxLength={160} />
            <AppTextField label="Sito web / portfolio (facoltativo)" value={form.websiteUrl || ''} onChangeText={websiteUrl => setForm(current => ({ ...current, websiteUrl }))} placeholder="https://..." autoCapitalize="none" keyboardType="url" maxLength={500} />

            <Text style={styles.sectionTitle}>Tipologie di contenuto</Text>
            <View style={styles.chips}>
              {CATEGORIES.map(([value, label]) => {
                const selected = form.contentCategories.includes(value)
                return (
                  <TouchableOpacity key={value} onPress={() => toggleCategory(value)} style={[styles.chip, selected && styles.chipSelected]} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}>
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{label}</Text>
                  </TouchableOpacity>
                )
              })}
            </View>

            <AppTextField label="Lingue dei contenuti" value={languagesText} onChangeText={setLanguagesText} placeholder="Es. Italiano, English (separate da virgola)" maxLength={300} />

            <Text style={styles.sectionTitle}>Visibilità</Text>
            <View style={styles.visibilityChoices}>
              <TouchableOpacity onPress={() => setForm(current => ({ ...current, visibility: 'PRIVATE' }))} style={[styles.choice, form.visibility === 'PRIVATE' && styles.choiceSelected]}>
                <Text style={styles.choiceText}>Privato</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setForm(current => ({ ...current, visibility: 'PUBLIC' }))} style={[styles.choice, form.visibility === 'PUBLIC' && styles.choiceSelected]}>
                <Text style={styles.choiceText}>Pubblico</Text>
              </TouchableOpacity>
            </View>
            <AppButton label="Salva profilo" onPress={() => void save()} loading={saving} />
          </>
        ) : (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{profile.headline || 'Presentazione professionale'}</Text>
              <Text style={styles.body}>{profile.bio || 'Aggiungi una presentazione per raccontare i tuoi contenuti.'}</Text>
              {!!profile.organizationName && <Text style={styles.meta}>{profile.organizationName}</Text>}
              {!!profile.websiteUrl && <Text style={styles.meta}>{profile.websiteUrl}</Text>}
              {!!profile.languages?.length && <Text style={styles.meta}>Lingue: {profile.languages.join(', ')}</Text>}
            </View>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Portfolio pubblico</Text>
              <Text style={styles.body}>{profile.portfolio?.length || 0} contenuti pubblici collegati al tuo account.</Text>
            </View>
            <AppButton label="Modifica profilo" onPress={() => setEditing(true)} variant="outline" />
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
  header: { alignItems: 'center', paddingVertical: 24 },
  avatar: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.cardElevated, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  avatarText: { color: colors.primary, fontSize: 34, fontWeight: '800' },
  title: { color: colors.textPrimary, fontSize: 22, fontWeight: '700' },
  subtitle: { color: colors.textSecondary, fontSize: 14, marginTop: 6 },
  visibility: { borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, marginTop: 12 },
  publicVisibility: { backgroundColor: colors.successBorder },
  privateVisibility: { backgroundColor: colors.disabled },
  visibilityText: { color: colors.textPrimary, fontSize: 12, fontWeight: '600' },
  section: { backgroundColor: colors.surface, borderRadius: 14, padding: 18, marginBottom: 16 },
  sectionTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '700', marginTop: 12, marginBottom: 12 },
  label: { color: colors.textSecondary, fontSize: 13, marginTop: 12, marginBottom: 6 },
  input: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.disabled, borderRadius: 10, padding: 12, color: colors.textPrimary, fontSize: 14 },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  body: { color: colors.textSecondary, fontSize: 14, lineHeight: 21 },
  meta: { color: colors.textSecondary, fontSize: 13, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { borderWidth: 1, borderColor: colors.disabled, borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 },
  chipSelected: { backgroundColor: colors.primaryPressed, borderColor: colors.primary },
  chipText: { color: colors.textSecondary, fontSize: 12 },
  chipTextSelected: { color: colors.textPrimary, fontWeight: '700' },
  visibilityChoices: { flexDirection: 'row', gap: 10, marginTop: 8 },
  choice: { flex: 1, borderWidth: 1, borderColor: colors.disabled, borderRadius: 10, padding: 12, alignItems: 'center' },
  choiceSelected: { borderColor: colors.primary, backgroundColor: colors.primaryPressed },
  choiceText: { color: colors.textPrimary, fontWeight: '600' },
  primaryButton: { backgroundColor: colors.primaryPressed, borderRadius: 12, padding: 15, alignItems: 'center', marginTop: 16 },
  primaryButtonText: { color: colors.textPrimary, fontWeight: '700', fontSize: 15 },
})
