import React from 'react'
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native'
import { colors, radii, spacing } from '@/shared/theme/colors'
interface AppCardProps { children:React.ReactNode; variant?:'default'|'elevated'|'outlined'; padding?:keyof typeof spacing|number; style?:StyleProp<ViewStyle> }
export const AppCard:React.FC<AppCardProps>=({children,variant='default',padding='lg',style})=>{
 const resolvedPadding=typeof padding==='number'?padding:spacing[padding]
 return <View style={[styles.base,styles[variant],{padding:resolvedPadding},style]}>{children}</View>
}
const styles=StyleSheet.create({base:{borderRadius:radii.lg},default:{backgroundColor:colors.card},elevated:{backgroundColor:colors.cardElevated},outlined:{backgroundColor:colors.surface,borderWidth:1,borderColor:colors.cardBorder}})
