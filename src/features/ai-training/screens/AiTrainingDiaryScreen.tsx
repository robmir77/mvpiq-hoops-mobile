import React, { useMemo, useState } from 'react'
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { colors } from '@/shared/theme/colors'
import { useAiTrainingCalendar } from '../hooks/useAiTrainingCalendar'
import { AiTrainingScheduledSession } from '../api/ai-training-calendar.api'

const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
const HISTORY_PAGE_DAYS = 90

export default function AiTrainingDiaryScreen() {
  const navigation = useNavigation<any>()
  const [historyDays, setHistoryDays] = useState(HISTORY_PAGE_DAYS)
  const from = useMemo(() => addDays(new Date(), -historyDays), [historyDays])
  const to = useMemo(() => addDays(new Date(), 1), [])
  const query = useAiTrainingCalendar(from, to)
  const completed = (query.data ?? [])
    .filter((session): session is AiTrainingScheduledSession => session.status === 'COMPLETED')
    .sort((a,b) => new Date(b.completedAt ?? b.scheduledAt).getTime() - new Date(a.completedAt ?? a.scheduledAt).getTime())
  const totalMinutes = completed.reduce((sum,item) => sum + (item.actualDurationMinutes ?? 0), 0)
  const effortValues = completed.map(item => item.perceivedEffort).filter((value): value is number => typeof value === 'number')
  const averageEffort = effortValues.length ? (effortValues.reduce((sum,value)=>sum+value,0)/effortValues.length).toFixed(1) : '—'

  return <ScrollView style={styles.container} contentContainerStyle={styles.content}>
    <View style={styles.header}>
      <Text style={styles.eyebrow}>IL TUO PERCORSO</Text>
      <Text style={styles.title}>Diario allenamenti</Text>
      <Text style={styles.subtitle}>Le sessioni completate negli ultimi {historyDays} giorni.</Text>
    </View>
    {query.isLoading ? <ActivityIndicator color={colors.primary} style={{margin:24}} /> : query.isError ?
      <TouchableOpacity onPress={()=>void query.refetch()}><Text style={styles.empty}>Diario non disponibile · Tocca per riprovare</Text></TouchableOpacity> :
      <>
        <View style={styles.stats}>
          <View style={styles.stat}><Text style={styles.statValue}>{completed.length}</Text><Text style={styles.statLabel}>Sessioni</Text></View>
          <View style={styles.stat}><Text style={styles.statValue}>{totalMinutes}</Text><Text style={styles.statLabel}>Minuti</Text></View>
          <View style={styles.stat}><Text style={styles.statValue}>{averageEffort}</Text><Text style={styles.statLabel}>Sforzo medio</Text></View>
        </View>
        {completed.length === 0 ? <Text style={styles.empty}>Non hai ancora sessioni completate in questo periodo. Puoi caricare lo storico precedente.</Text> :
          completed.map(session => <TouchableOpacity key={session.id} style={styles.card} onPress={()=>navigation.navigate('AiTrainingWorkout',{sessionId:session.id,scheduledAt:session.scheduledAt})}>
            <View style={styles.cardTop}>
              <Text style={styles.date}>{new Date(session.completedAt ?? session.scheduledAt).toLocaleDateString('it-IT',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</Text>
              <Text style={styles.duration}>{session.actualDurationMinutes ?? '—'} min</Text>
            </View>
            <Text style={styles.cardTitle}>{session.title}</Text>
            <Text style={styles.meta}>Settimana {session.weekNumber} · Sforzo percepito {session.perceivedEffort ?? '—'}/10 · {session.completedExerciseIds?.length ?? 0}/{session.exercises?.length ?? 0} esercizi</Text>
            {session.athleteNotes ? <Text style={styles.notes}>{session.athleteNotes}</Text> : null}
          </TouchableOpacity>)
        }
        <TouchableOpacity style={styles.loadMore} onPress={()=>setHistoryDays(days => days + HISTORY_PAGE_DAYS)} disabled={query.isFetching}>
          <Text style={styles.loadMoreText}>{query.isFetching ? 'Caricamento storico…' : 'Carica altri 90 giorni'}</Text>
        </TouchableOpacity>
      </>
    }
    <TouchableOpacity style={styles.secondary} onPress={()=>navigation.navigate('AiTrainingCalendar')}><Text style={styles.secondaryText}>Torna al calendario</Text></TouchableOpacity>
  </ScrollView>
}
const styles=StyleSheet.create({
 container:{flex:1,backgroundColor:colors.background},content:{padding:16,paddingBottom:32},header:{marginBottom:18},eyebrow:{color:colors.primary,fontSize:10,fontWeight:'900',letterSpacing:1},title:{color:colors.textPrimary,fontSize:22,fontWeight:'900',marginTop:5},subtitle:{color:colors.textMuted,fontSize:12,marginTop:5},
 stats:{flexDirection:'row',gap:8,marginBottom:18},stat:{flex:1,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.cardBorder,borderRadius:12,padding:12,alignItems:'center'},statValue:{color:colors.textPrimary,fontSize:22,fontWeight:'900'},statLabel:{color:colors.textMuted,fontSize:10,marginTop:3},
 card:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.cardBorder,borderRadius:12,padding:14,marginBottom:10},cardTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center'},date:{color:colors.textMuted,fontSize:11,fontWeight:'700'},duration:{color:colors.primary,fontSize:12,fontWeight:'900'},cardTitle:{color:colors.textPrimary,fontSize:14,fontWeight:'900',marginTop:8},meta:{color:colors.textMuted,fontSize:10,marginTop:5},notes:{color:colors.textSecondary,fontSize:11,marginTop:9,lineHeight:16},
 empty:{color:colors.textMuted,fontSize:12,textAlign:'center',lineHeight:18,marginTop:24},loadMore:{borderWidth:1,borderColor:colors.primary,borderRadius:10,padding:13,alignItems:'center',marginTop:8},loadMoreText:{color:colors.primary,fontWeight:'900',fontSize:12},secondary:{borderWidth:1,borderColor:colors.cardBorder,borderRadius:10,padding:13,alignItems:'center',marginTop:14},secondaryText:{color:colors.textPrimary,fontWeight:'800',fontSize:12}
})
