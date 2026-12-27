import React from 'react'
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Text, TextStyle, ViewStyle } from 'react-native'
import { colors, radii, spacing, typography } from '@/shared/theme/colors'
export type AppButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
export type AppButtonSize = 'small' | 'medium' | 'large'
interface AppButtonProps {
 label: string; onPress: () => void; variant?: AppButtonVariant; size?: AppButtonSize
 loading?: boolean; disabled?: boolean; fullWidth?: boolean; accessibilityLabel?: string
 style?: StyleProp<ViewStyle>; textStyle?: StyleProp<TextStyle>
}
export const AppButton: React.FC<AppButtonProps> = ({ label,onPress,variant='primary',size='medium',loading=false,disabled=false,fullWidth=true,accessibilityLabel,style,textStyle }) => {
 const inactive=disabled||loading
 const variantStyles={primary:styles.primary,secondary:styles.secondary,outline:styles.outline,ghost:styles.ghost,danger:styles.danger}
 const labelStyles={primary:styles.primaryLabel,secondary:styles.secondaryLabel,outline:styles.outlineLabel,ghost:styles.ghostLabel,danger:styles.dangerLabel}
 return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel||label} accessibilityState={{disabled:inactive,busy:loading}} disabled={inactive} onPress={onPress} style={({pressed})=>[styles.base,styles[size],variantStyles[variant],fullWidth&&styles.fullWidth,inactive&&styles.inactive,pressed&&!inactive&&styles.pressed,style]}>
  {loading?<ActivityIndicator color={variant==='secondary'||variant==='outline'||variant==='ghost'?colors.primary:colors.textPrimary}/>:<Text style={[styles.label,labelStyles[variant],textStyle]}>{label}</Text>}
 </Pressable>
}
const styles=StyleSheet.create({
 base:{minHeight:44,borderRadius:radii.md,alignItems:'center',justifyContent:'center',flexDirection:'row',marginBottom:spacing.sm},
 fullWidth:{alignSelf:'stretch'},small:{minHeight:36,paddingHorizontal:spacing.md,paddingVertical:spacing.xs},
 medium:{minHeight:48,paddingHorizontal:spacing.lg,paddingVertical:spacing.sm},large:{minHeight:54,paddingHorizontal:spacing.xl,paddingVertical:spacing.md},
 primary:{backgroundColor:colors.primary},secondary:{backgroundColor:colors.cardElevated,borderWidth:1,borderColor:colors.cardBorder},
 outline:{backgroundColor:'transparent',borderWidth:1,borderColor:colors.primary},ghost:{backgroundColor:'transparent'},danger:{backgroundColor:colors.error},
 label:{color:colors.textPrimary,fontSize:typography.body,fontWeight:'700'},primaryLabel:{color:colors.textPrimary},secondaryLabel:{color:colors.textPrimary},
 outlineLabel:{color:colors.primary},ghostLabel:{color:colors.primary},dangerLabel:{color:colors.textPrimary},
 inactive:{opacity:0.48},pressed:{opacity:0.82,transform:[{scale:0.99}]},
})
