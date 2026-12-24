import React, { useMemo, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { colors } from '@/shared/theme/colors'
import { getTrainingAssignmentSessions, TrainingProgramAssignment, TrainingAssignmentSession } from '@/features/trainer/api/trainer.api'

type Props = { assignments: TrainingProgramAssignment[]; mode: 'trainer' | 'athlete'; loading?: boolean }
type CalendarEntry = { session: TrainingAssignmentSession; assignment: TrainingProgramAssignment }

const DAY_LABELS = ['L', 'M', 'M', 'G', 'V', 'S', 'D']
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate())
const addDays = (date: Date, count: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate()+count)
const mondayIndex = (date: Date) => (date.getDay()+6)%7

export default function TrainingSessionsCalendar({ assignments, mode, loading = false }: Props) {
  const [view, setView] = useState<'month'|'week'>('month')
  const [anchor, setAnchor] = useState(() => startOfDay(new Date()))
  const [selectedDate, setSelectedDate] = useState(() => startOfDay(new Date()))
  const query = useQuery({
    queryKey: ['training-sessions-calendar', mode, assignments.map(item => item.id).sort().join('|')],
    queryFn: async () => {
      // Keep the calendar useful when one assignment is temporarily unavailable.
      // Successful assignments remain visible and failures are surfaced explicitly below.
      const results = await Promise.allSettled(assignments.map(async assignment => ({
        assignment,
        sessions: await getTrainingAssignmentSessions(assignment.id),
      })))
      const fulfilled = results.filter((result): result is PromiseFulfilledResult<{ assignment: TrainingProgramAssignment; sessions: TrainingAssignmentSession[] }> => result.status === 'fulfilled')
      return {
        entries: fulfilled.flatMap(result => result.value.sessions.map(session => ({ session, assignment: result.value.assignment }))),
        failedCount: results.length - fulfilled.length,
      }
    },
    enabled: assignments.length > 0,
    staleTime: 20_000,
  })
  const entries = query.data?.entries || []
  const failedCount = query.data?.failedCount || 0
  // A cancelled assignment must not leave orphaned sessions visible in the shared calendar.
  // Ignore malformed timestamps as well, so one bad record cannot break the whole month grid.
  const visibleEntries = entries.filter(entry =>
    entry.assignment.status !== 'CANCELLED' &&
    entry.session.status !== 'CANCELLED' &&
    Number.isFinite(new Date(entry.session.scheduledAt).getTime())
  )
  const byDay = useMemo(() => {
    const grouped: Record<string, CalendarEntry[]> = {}
    visibleEntries.forEach(entry => {
      const key = dateKey(new Date(entry.session.scheduledAt))
      ;(grouped[key] ||= []).push(entry)
    })
    Object.values(grouped).forEach(items => items.sort((a,b) =>
      a.session.scheduledAt.localeCompare(b.session.scheduledAt) || a.session.title.localeCompare(b.session.title)
    ))
    return grouped
  }, [visibleEntries])
  const monthStart = new Date(anchor.getFullYear(), anchor.getMonth(), 1)
  const gridStart = addDays(monthStart, -mondayIndex(monthStart))
  const monthDays = Array.from({length:42},(_,index)=>addDays(gridStart,index))
  const weekStart = addDays(selectedDate, -mondayIndex(selectedDate))
  const weekDays = Array.from({length:7},(_,index)=>addDays(weekStart,index))
  const days = view === 'month' ? monthDays : weekDays
  const selectedEntries = byDay[dateKey(selectedDate)] || []
  const title = view === 'month'
    ? anchor.toLocaleDateString('it-IT',{month:'long',year:'numeric'})
    : `Settimana del ${weekStart.toLocaleDateString('it-IT',{day:'2-digit',month:'short'})}`
  const move = (direction: number) => {
    if (view === 'month') {
      const next = new Date(anchor.getFullYear(),anchor.getMonth()+direction,1)
      setAnchor(next)
      setSelectedDate(startOfDay(next))
    } else {
      const next = addDays(selectedDate,direction*7)
      setSelectedDate(next)
      setAnchor(next)
    }
  }
  const statusLabel = (session: TrainingAssignmentSession) => {
    if (session.status === 'PLANNED' && new Date(session.scheduledAt).getTime() < Date.now()) return 'In ritardo'
    return session.status === 'PLANNED' ? 'Pianificata' : session.status === 'IN_PROGRESS' ? 'In corso' : 'Completata'
  }

  return <View style={styles.card}>
    <View style={styles.header}>
      <View style={{flex:1}}>
        <Text style={styles.title}>Calendario allenamenti</Text>
        <Text style={styles.subtitle}>{title}</Text>
      </View>
      <View style={styles.navigation}>
        <TouchableOpacity onPress={()=>move(-1)} style={styles.arrow} accessibilityRole="button" accessibilityLabel={view === 'month' ? 'Mese precedente' : 'Settimana precedente'}><Text style={styles.arrowText}>‹</Text></TouchableOpacity>
        <TouchableOpacity onPress={()=>move(1)} style={styles.arrow} accessibilityRole="button" accessibilityLabel={view === 'month' ? 'Mese successivo' : 'Settimana successiva'}><Text style={styles.arrowText}>›</Text></TouchableOpacity>
      </View>
    </View>
    <View style={styles.controls}>
      <TouchableOpacity onPress={()=>{const today=startOfDay(new Date());setAnchor(today);setSelectedDate(today)}} accessibilityRole="button" accessibilityLabel="Vai a oggi"><Text style={styles.today}>Oggi</Text></TouchableOpacity>
      <View style={styles.toggle}>
        <TouchableOpacity onPress={()=>setView('month')} style={[styles.toggleItem,view==='month'&&styles.toggleActive]} accessibilityRole="button" accessibilityLabel="Visualizzazione mensile" accessibilityState={{ selected: view==='month' }}><Text style={[styles.toggleText,view==='month'&&styles.toggleTextActive]}>Mese</Text></TouchableOpacity>
        <TouchableOpacity onPress={()=>setView('week')} style={[styles.toggleItem,view==='week'&&styles.toggleActive]} accessibilityRole="button" accessibilityLabel="Visualizzazione settimanale" accessibilityState={{ selected: view==='week' }}><Text style={[styles.toggleText,view==='week'&&styles.toggleTextActive]}>Settimana</Text></TouchableOpacity>
      </View>
    </View>
    <View style={styles.grid}>
      {DAY_LABELS.map((label,index)=><Text key={index} style={styles.weekday}>{label}</Text>)}
      {days.map((day,index)=>{
        const key=dateKey(day)
        const isSelected=key===dateKey(selectedDate)
        const inMonth=day.getMonth()===anchor.getMonth()
        const count=(byDay[key]||[]).length
        return <TouchableOpacity key={key} onPress={()=>setSelectedDate(startOfDay(day))} style={[styles.day,isSelected&&styles.daySelected,view==='month'&&!inMonth&&styles.outsideDay]} accessibilityRole="button" accessibilityLabel={day.toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long',year:'numeric'}) + (count > 0 ? ', ' + count + ' sessioni' : ', nessuna sessione')} accessibilityState={{ selected: isSelected }}>
          <Text style={[styles.dayText,isSelected&&styles.dayTextSelected,view==='month'&&!inMonth&&styles.outsideText]}>{day.getDate()}</Text>
          {count>0&&<View style={[styles.dot,count>1&&styles.multiDot]} />}
        </TouchableOpacity>
      })}
    </View>
    <View style={styles.agendaHeader}>
      <Text style={styles.agendaTitle}>{selectedDate.toLocaleDateString('it-IT',{weekday:'long',day:'numeric',month:'long'})}</Text>
      <Text style={styles.count}>{loading ? '…' : `${selectedEntries.length} sessioni`}</Text>
    </View>
    {loading ? <ActivityIndicator color={colors.primary} style={{margin:12}} /> : assignments.length === 0 ? <Text style={styles.empty}>{mode === 'trainer' ? 'Non hai ancora programmi assegnati da pianificare.' : 'Non hai ancora sessioni assegnate.'}</Text> :
      query.isLoading ? <ActivityIndicator color={colors.primary} style={{margin:12}}/> :
      query.isError ? <TouchableOpacity onPress={() => void query.refetch()} disabled={query.isFetching}><Text style={styles.empty}>{query.isFetching ? 'Caricamento calendario…' : 'Calendario non disponibile · Tocca per riprovare'}</Text></TouchableOpacity> :
      <>
      {failedCount > 0 && <TouchableOpacity onPress={() => void query.refetch()}><Text style={styles.partialWarning}>Alcuni programmi non sono disponibili ({failedCount}). Mostro le sessioni caricate · Tocca per aggiornare.</Text></TouchableOpacity>}
      {selectedEntries.length===0 ? <Text style={styles.empty}>Nessuna sessione programmata per questo giorno.</Text> :
      selectedEntries.map(({session,assignment})=><View key={session.id} style={styles.event}>
        <View style={styles.time}><Text style={styles.timeText}>{new Date(session.scheduledAt).toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'})}</Text></View>
        <View style={{flex:1}}>
          <Text style={styles.eventTitle}>{session.title}</Text>
          <Text style={styles.eventMeta}>{assignment.program?.title || 'Programma'} · {session.plannedDurationMinutes || '—'} min</Text>
          <Text style={styles.eventMeta}>{mode==='trainer' ? assignment.athleteDisplayName || 'Atleta' : assignment.trainerDisplayName || 'Trainer'} · {statusLabel(session)}</Text>
        </View>
      </View>)
      }
      </>
    }
  </View>
}

const styles=StyleSheet.create({
 card:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.cardBorder,borderRadius:14,padding:13,marginBottom:14},
 header:{flexDirection:'row',alignItems:'center'},
 title:{color:colors.textPrimary,fontSize:15,fontWeight:'900'},
 subtitle:{color:colors.textSecondary,fontSize:12,marginTop:3,textTransform:'capitalize'},
 navigation:{flexDirection:'row',gap:6},
 arrow:{width:32,height:32,borderRadius:9,backgroundColor:colors.card,borderWidth:1,borderColor:colors.cardBorder,alignItems:'center',justifyContent:'center'},
 arrowText:{color:colors.textPrimary,fontSize:22,lineHeight:25},
 controls:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',marginTop:12,marginBottom:10},
 today:{color:colors.primary,fontSize:12,fontWeight:'800'},
 toggle:{flexDirection:'row',backgroundColor:colors.card,borderRadius:8,padding:3},
 toggleItem:{paddingHorizontal:10,paddingVertical:5,borderRadius:6},
 toggleActive:{backgroundColor:colors.primary},
 toggleText:{color:colors.textSecondary,fontSize:11,fontWeight:'700'},
 toggleTextActive:{color:'#fff'},
 grid:{flexDirection:'row',flexWrap:'wrap'},
 weekday:{width:'14.2857%',textAlign:'center',color:colors.textMuted,fontSize:10,fontWeight:'800',paddingVertical:7},
 day:{width:'14.2857%',height:42,alignItems:'center',justifyContent:'center',borderRadius:8},
 daySelected:{backgroundColor:colors.primary},
 outsideDay:{opacity:0.35},
 dayText:{color:colors.textPrimary,fontSize:12,fontWeight:'700'},
 dayTextSelected:{color:'#fff'},
 outsideText:{color:colors.textMuted},
 dot:{width:5,height:5,borderRadius:3,backgroundColor:colors.primary,marginTop:2},
 multiDot:{width:9},
 agendaHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',borderTopWidth:1,borderTopColor:colors.cardBorder,marginTop:10,paddingTop:11},
 agendaTitle:{color:colors.textPrimary,fontSize:12,fontWeight:'800',textTransform:'capitalize'},
 count:{color:colors.textMuted,fontSize:10},
 event:{flexDirection:'row',gap:10,paddingVertical:10,borderBottomWidth:1,borderBottomColor:colors.cardBorder},
 time:{width:48,justifyContent:'flex-start',paddingTop:2},
 timeText:{color:colors.primary,fontSize:12,fontWeight:'900'},
 eventTitle:{color:colors.textPrimary,fontSize:12,fontWeight:'800'},
 eventMeta:{color:colors.textMuted,fontSize:10,marginTop:3},
 partialWarning:{color:colors.warning,fontSize:11,paddingVertical:8},
 empty:{color:colors.textMuted,fontSize:11,paddingVertical:12}
})
