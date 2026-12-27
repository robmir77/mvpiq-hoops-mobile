// C:\MVPiQHoopsMobile\src\features\auth\screens\RegisterScreen.tsx
import React, { useState, useContext } from 'react';
import DateTimePicker from '@react-native-community/datetimepicker';
import {
    View,
    Text,
    StyleSheet,
    Image,
    KeyboardAvoidingView,
    Platform,
    TouchableOpacity,
    ScrollView,
} from 'react-native';
import { register } from '../api/auth';
import { saveAuth } from '@/shared/storage/authStorage';
import { AuthContext } from '@/features/auth/context/AuthContext';
import { useGlobalAlert } from '@/shared/context/AlertContext';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '@/app/navigation/types';
import { AppButton } from '@/shared/components/AppButton'
import { AppCard } from '@/shared/components/AppCard'
import { AppTextField } from '@/shared/components/AppTextField'
import { ScreenHeader } from '@/shared/components/ScreenHeader'
import { colors } from '@/shared/theme/colors'

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

const RegisterScreen = ({ navigation }: Props) => {
    const auth = useContext(AuthContext);
    if (!auth) return null;

    const { setUser } = auth;
    const { showError, showSuccess, showWarning } = useGlobalAlert();

    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [displayName, setDisplayName] = useState('');
    const [birthDate, setBirthDate] = useState('');
    const [showBirthDatePicker, setShowBirthDatePicker] = useState(false);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const handleRegister = async () => {
        const normalizedUsername = username.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (!normalizedUsername || !normalizedEmail || !birthDate || !password || !confirmPassword) {
            showError('Errore', 'Compila username, email, data di nascita e password');
            return;
        }

        if (!/^[A-Za-z0-9._-]{3,30}$/.test(normalizedUsername)) {
            showError('Username non valido', 'Usa da 3 a 30 caratteri: lettere, numeri, punto, trattino o underscore.');
            return;
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 100) {
            showError('Email non valida', 'Inserisci un indirizzo email valido.');
            return;
        }

        if (displayName.trim().length > 100) {
            showError('Nome non valido', 'Il nome visualizzato non può superare 100 caratteri.');
            return;
        }

        if (password !== confirmPassword) {
            showError('Errore', 'Le password non coincidono');
            return;
        }

        if (password.length < 8 || password.length > 128) {
            showError('Password non valida', 'La password deve contenere da 8 a 128 caratteri.');
            return;
        }

        setLoading(true);

        try {
            const userData = await register(normalizedUsername, normalizedEmail, password, displayName.trim(), birthDate);
            const token = userData?.token;

            if (!token) {
                // Registrazione riuscita ma senza token - reindirizza al login
                showSuccess(
                    'Registrazione completata!',
                    'Account creato. Inserisci il codice ricevuto via email per attivarlo.',
                    () => navigation.navigate('VerifyEmail', { email: normalizedEmail })
                );
                return;
            }

            await saveAuth(token, userData);
            setUser(userData);
        } catch (error: any) {
            console.error('Errore registrazione:', error);
            
            let errorMessage = 'Registrazione fallita';
            
            if (error?.message?.toLowerCase().includes('email already in use')) {
                errorMessage = 'Questa email è già registrata. Prova con un\'altra email o accedi.';
            } else if (error?.message?.toLowerCase().includes('username already exists') || error?.message?.toLowerCase().includes('users_username_key')) {
                errorMessage = 'Questo username è già in uso. Scegline un altro.';
            } else if (error?.message?.toLowerCase().includes('password')) {
                errorMessage = 'La password non è valida. Scegli una password più sicura.';
            } else if (error?.message?.toLowerCase().includes('email')) {
                errorMessage = 'L\'email inserita non è valida.';
            } else if (error?.message) {
                errorMessage = error.message;
            }
            
            showError(
                'Errore di registrazione',
                errorMessage
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={{ flex: 1, backgroundColor: colors.background }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <ScrollView
                contentContainerStyle={styles.container}
                keyboardShouldPersistTaps="handled"
            >
                <Image
                    source={require('../../../../assets/logo.png')}
                    style={styles.logo}
                    resizeMode="contain"
                />

                <ScreenHeader title="Crea Account" subtitle="Unisciti per iniziare la tua crescita" align="center" />

                <AppCard variant="elevated" padding="xl">
                    <AppTextField label="Username" placeholder="Scegli uno username" maxLength={30} value={username} onChangeText={setUsername} autoCapitalize="none" autoCorrect={false} />

                    <AppTextField label="Email" placeholder="nome@esempio.it" maxLength={100} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" />

                    <TouchableOpacity
                        style={styles.input}
                        onPress={() => setShowBirthDatePicker(true)}
                        accessibilityRole="button"
                        accessibilityLabel="Seleziona data di nascita"
                    >
                        <Text style={{ color: birthDate ? colors.textPrimary : colors.textMuted }}>
                            {birthDate ? new Date(birthDate + 'T12:00:00').toLocaleDateString('it-IT') : 'Data di nascita (obbligatoria)'}
                        </Text>
                    </TouchableOpacity>
                    {showBirthDatePicker && (
                        <DateTimePicker
                            value={birthDate ? new Date(birthDate + 'T12:00:00') : new Date(2000, 0, 1)}
                            mode="date"
                            display={Platform.OS === 'ios' ? 'compact' : 'default'}
                            maximumDate={new Date()}
                            onChange={(event, selectedDate) => {
                                setShowBirthDatePicker(false);
                                if (event.type === 'dismissed' || !selectedDate) {
                                    setShowBirthDatePicker(false);
                                    return;
                                }
                                const year = selectedDate.getFullYear();
                                const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
                                const day = String(selectedDate.getDate()).padStart(2, '0');
                                setBirthDate(year + '-' + month + '-' + day);
                            }}
                        />
                    )}
                    <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 14 }}>
                        La data di nascita serve a determinare le tutele e i consensi applicabili agli utenti minorenni.
                    </Text>

                    <AppTextField label="Nome visualizzato (opzionale)" placeholder="Come vuoi essere chiamato" maxLength={100} value={displayName} onChangeText={setDisplayName} autoCapitalize="words" />

                    <AppTextField label="Password" placeholder="Crea una password" maxLength={128} value={password} onChangeText={setPassword} secureTextEntry={!showPassword} autoComplete="new-password" rightAccessory={<TouchableOpacity accessibilityRole="button" accessibilityLabel={showPassword ? 'Nascondi password' : 'Mostra password'} onPress={() => setShowPassword(!showPassword)}><Text style={styles.eyeText}>{showPassword ? '🙈' : '👁️'}</Text></TouchableOpacity>} />

                    <AppTextField label="Conferma password" placeholder="Ripeti la password" maxLength={128} value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry={!showConfirmPassword} autoComplete="new-password" rightAccessory={<TouchableOpacity accessibilityRole="button" accessibilityLabel={showConfirmPassword ? 'Nascondi password' : 'Mostra password'} onPress={() => setShowConfirmPassword(!showConfirmPassword)}><Text style={styles.eyeText}>{showConfirmPassword ? '🙈' : '👁️'}</Text></TouchableOpacity>} />

                    <AppButton label="Crea Account" onPress={handleRegister} loading={loading} />

                    <AppButton label="Hai già un account? Accedi" onPress={() => navigation.navigate('Login')} variant="ghost" size="small" />
                </AppCard>
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

const styles = StyleSheet.create({
    container: {
        flexGrow: 1,
        justifyContent: 'center',
        padding: 24,
    },
    logo: {
        width: 120,
        height: 120,
        alignSelf: 'center',
        marginBottom: 30,
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
        color: colors.textPrimary,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 14,
        color: colors.textSecondary,
        textAlign: 'center',
        marginBottom: 30,
    },
    card: {
        backgroundColor: colors.cardElevated,
        padding: 24,
        borderRadius: 20,
    },
    input: {
        backgroundColor: colors.cardBorder,
        borderRadius: 12,
        padding: 14,
        color: colors.textPrimary,
        marginBottom: 16,
    },
    inputContainer: {
        position: 'relative',
        marginBottom: 16,
    },
    inputWithIcon: {
        backgroundColor: colors.cardBorder,
        borderRadius: 12,
        padding: 14,
        color: colors.textPrimary,
        paddingRight: 45,
    },
    eyeIcon: {
        position: 'absolute',
        right: 15,
        top: 14,
        padding: 5,
    },
    eyeText: {
        fontSize: 16,
        color: colors.textSecondary,
    },
    roleContainer: {
        marginBottom: 16,
    },
    roleLabel: {
        color: colors.textPrimary,
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 8,
    },
    roleSelector: {
        backgroundColor: colors.cardBorder,
        borderRadius: 12,
        padding: 14,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    roleText: {
        color: colors.textPrimary,
        fontSize: 16,
    },
    dropdownIcon: {
        color: colors.textSecondary,
        fontSize: 12,
    },
    roleDropdown: {
        backgroundColor: colors.cardBorder,
        borderRadius: 12,
        marginTop: 8,
        borderWidth: 1,
        borderColor: colors.disabled,
    },
    roleOption: {
        padding: 14,
        borderBottomWidth: 1,
        borderBottomColor: colors.disabled,
    },
    roleOptionSelected: {
        backgroundColor: colors.primary,
    },
    roleOptionText: {
        color: colors.textPrimary,
        fontSize: 16,
    },
    roleOptionTextSelected: {
        color: colors.textPrimary,
        fontWeight: '600',
    },
        linkButton: {
        marginTop: 20,
        alignItems: 'center',
    },
    linkText: {
        color: colors.primary,
        fontSize: 14,
        fontWeight: '500',
    },
});

export default RegisterScreen;
