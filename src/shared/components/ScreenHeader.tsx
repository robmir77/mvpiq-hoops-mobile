import React from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, spacing, typography } from '@/shared/theme/colors'
interface ScreenHeaderProps { title:string; subtitle?:string; eyebrow?:string; onBack?:()=>void; backLabel?:string; align?:'left'|'center' }
export const ScreenHeader:React.FC<ScreenHeaderProps>=({title,subtitle,eyebrow,onBack,backLabel='Indietro',align='left'})=>(
 <View style={[styles.container,align==='center'&&styles.center]}>
  {onBack?<Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} style={styles.back}><Text style={styles.backText}>‹ {backLabel}</Text></Pressable>:null}
  {eyebrow?<Text style={[styles.eyebrow,align==='center'&&styles.centerText]}>{eyebrow}</Text>:null}
  <Text style={[styles.title,align==='center'&&styles.centerText]}>{title}</Text>
  {subtitle?<Text style={[styles.subtitle,align==='center'&&styles.centerText]}>{subtitle}</Text>:null}
 </View>
)
const styles=StyleSheet.create({container:{marginBottom:spacing.xl},center:{alignItems:'center'},back:{alignSelf:'flex-start',paddingVertical:spacing.xs,marginBottom:spacing.md},backText:{color:colors.primary,fontSize:typography.bodySmall,fontWeight:'700'},eyebrow:{color:colors.primary,fontSize:typography.caption,fontWeight:'700',letterSpacing:1,marginBottom:spacing.xs,textTransform:'uppercase'},title:{color:colors.textPrimary,fontSize:typography.title,fontWeight:'800'},subtitle:{color:colors.textSecondary,fontSize:typography.bodySmall,lineHeight:typography.lineBody,marginTop:spacing.sm},centerText:{textAlign:'center'}})
