import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FormField } from '@/components/form/FormField';
import { signIn, signUp } from '@/services/auth';
import { normalizeUsername, USERNAME_MIN } from '@/services/username';
import { colors, fontSize, radius, spacing } from '@/theme';

type Mode = 'signIn' | 'signUp';
type Errors = { username?: string; email?: string; password?: string; form?: string };

const PASSWORD_MIN = 8;

// 🔑 Uygulamanın kapısı: giriş yap, hesabın yoksa hesap oluştur. İkisi aynı form; alttaki bağlantıyla geçilir.
// Giriş başarılı olunca burada bir yere yönlendirmiyoruz: _layout.tsx oturumu görüp haritayı açar.
export default function AuthScreen() {
  const emailRef = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordRef = useRef<ComponentRef<typeof TextInput>>(null);
  const [mode, setMode] = useState<Mode>('signIn');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [confirmEmail, setConfirmEmail] = useState<string | null>(null); // onay e-postası gönderilen adres

  const isSignUp = mode === 'signUp';
  const action = isSignUp ? 'Hesap oluştur' : 'Giriş yap';

  function changeMode(next: Mode) {
    setMode(next);
    setErrors({});
  }

  async function handleSubmit() {
    if (busy) return;
    const address = email.trim().toLowerCase();
    const found: Errors = {};
    if (username.length < USERNAME_MIN)
      found.username = `Kullanıcı adı en az ${USERNAME_MIN} karakter olmalı.`;
    if (isSignUp && !/^\S+@\S+\.\S+$/.test(address)) found.email = 'Geçerli bir e-posta yaz.';
    if (!password) found.password = 'Şifreni yaz.';
    else if (isSignUp && password.length < PASSWORD_MIN)
      found.password = `Şifre en az ${PASSWORD_MIN} karakter olmalı.`;
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setBusy(true);
    try {
      if (isSignUp && (await signUp(address, password, username)) === 'confirm') {
        setPassword('');
        setConfirmEmail(address);
        setBusy(false);
        return;
      }
      if (!isSignUp) await signIn(username, password);
      // Harita açılana kadar düğme "bekle" durumunda kalsın
    } catch (error) {
      setErrors({ form: error instanceof Error ? error.message : String(error) });
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {confirmEmail ? (
        <View style={styles.confirm}>
          <Ionicons name="mail-unread-outline" size={48} color={colors.primary} />
          <Text style={styles.title}>E-postanı onayla</Text>
          <Text style={styles.description}>
            {confirmEmail} adresine bir bağlantı gönderdik. Bağlantıya dokunduktan sonra buraya dönüp
            giriş yap.
          </Text>
          <SubmitButton
            label="Giriş ekranına dön"
            onPress={() => {
              setConfirmEmail(null);
              changeMode('signIn');
            }}
          />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.brand}>
              <View style={styles.logo}>
                <Ionicons name="location" size={40} color={colors.surface} />
              </View>
              <Text style={styles.appName}>Mapsake</Text>
              <Text style={styles.description}>
                {isSignUp ? 'Anılarının haritasını oluşturmaya başla.' : 'Anıların, haritada.'}
              </Text>
            </View>

            <FormField
              label="Kullanıcı adı"
              hint={isSignUp ? 'küçük harf, bitişik' : undefined}
              error={errors.username}>
              <TextInput
                value={username}
                onChangeText={(text) => setUsername(normalizeUsername(text))}
                editable={!busy}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={isSignUp ? 'username-new' : 'username'}
                textContentType="username"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => (isSignUp ? emailRef : passwordRef).current?.focus()}
                style={styles.input}
              />
            </FormField>

            {isSignUp && (
              <FormField label="E-posta" error={errors.email}>
                <TextInput
                  ref={emailRef}
                  value={email}
                  onChangeText={setEmail}
                  editable={!busy}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  returnKeyType="next"
                  submitBehavior="submit"
                  onSubmitEditing={() => passwordRef.current?.focus()}
                  style={styles.input}
                />
              </FormField>
            )}

            <FormField
              label="Şifre"
              hint={isSignUp ? `en az ${PASSWORD_MIN} karakter` : undefined}
              error={errors.password}>
              <View>
                <TextInput
                  ref={passwordRef}
                  value={password}
                  onChangeText={setPassword}
                  editable={!busy}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoCorrect={false}
                  // Telefonun şifre yöneticisi doğru öneriyi yapsın: yeni şifre mi, kayıtlı şifre mi
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  textContentType={isSignUp ? 'newPassword' : 'password'}
                  returnKeyType="go"
                  onSubmitEditing={handleSubmit}
                  style={[styles.input, styles.passwordInput]}
                  
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                  onPress={() => setShowPassword((v) => !v)}
                  hitSlop={8}
                  style={styles.eye}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={22}
                    color={colors.textMuted}
                  />
                </Pressable>
              </View>
            </FormField>

            {errors.form ? <Text style={styles.formError}>{errors.form}</Text> : null}

            <SubmitButton label={action} busy={busy} onPress={handleSubmit} />

            <View style={styles.switchRow}>
              <Text style={styles.switchText}>
                {isSignUp ? 'Zaten hesabın var mı?' : 'Hesabın yok mu?'}
              </Text>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                hitSlop={12}
                onPress={() => changeMode(isSignUp ? 'signIn' : 'signUp')}>
                <Text style={styles.link}>{isSignUp ? 'Giriş yap' : 'Hesap oluştur'}</Text>
              </Pressable>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

function SubmitButton({
  label,
  busy = false,
  onPress,
}: {
  label: string;
  busy?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [styles.submit, (pressed || busy) && styles.pressed]}>
      {busy ? (
        <ActivityIndicator color={colors.surface} />
      ) : (
        <Text style={styles.submitText}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  link: { fontSize: fontSize.body, fontWeight: '700', color: colors.primary },
  content: { flexGrow: 1, justifyContent: 'center', padding: spacing.lg, gap: spacing.lg },
  brand: { alignItems: 'center', gap: spacing.sm, marginBottom: spacing.sm },
  logo: {
    width: 76,
    height: 76,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  appName: { fontSize: fontSize.display, fontWeight: '700', color: colors.text },
  switchRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.sm },
  switchText: { fontSize: fontSize.body, color: colors.textMuted },
  title: { fontSize: fontSize.title, fontWeight: '700', color: colors.text },
  description: {
    fontSize: fontSize.body,
    lineHeight: 23,
    textAlign: 'center',
    color: colors.textMuted,
  },
  input: {
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    fontSize: fontSize.body,
    color: colors.text,
  },
  passwordInput: { paddingRight: 52 }, // uzun şifre göz simgesinin altına girmesin
  // Kutunun içinde, sağda ve dikeyde ortada
  eye: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formError: { fontSize: fontSize.body, color: '#C0392B' },
  submit: {
    alignSelf: 'stretch',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  pressed: { opacity: 0.7 },
  submitText: { fontSize: fontSize.body, fontWeight: '700', color: colors.surface },
  confirm: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
});
