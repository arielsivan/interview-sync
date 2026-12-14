import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Colors } from '../src/theme/colors';
import { useApp } from '../src/context/AppContext';

export default function LoginScreen() {
  const router = useRouter();
  const { loginWithEmail } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const mapAuthError = (code?: string) => {
    switch (code) {
      case 'auth/invalid-email':
        return 'כתובת האימייל אינה תקינה.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'אימייל או סיסמה שגויים.';
      case 'auth/too-many-requests':
        return 'יותר מדי ניסיונות. נסה שוב בעוד כמה דקות.';
      default:
        return 'אירעה שגיאה בתהליך ההתחברות. נסה שוב.';
    }
  };

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      Alert.alert('פרטים חסרים', 'יש להזין אימייל וסיסמה.');
      return;
    }

    try {
      setSubmitting(true);
      await loginWithEmail(email, password);
      router.replace('/(tabs)');
    } catch (err: any) {
      Alert.alert('שגיאה', mapAuthError(err?.code));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.title}>כניסה למערכת</Text>
        <Text style={styles.subtitle}>התחבר עם האימייל והסיסמה שלך</Text>

        <View style={styles.field}>
          <Text style={styles.label}>אימייל:</Text>
          <TextInput
            style={[styles.input, styles.inputLtr]}
            value={email}
            onChangeText={setEmail}
            placeholder="name@example.com"
            placeholderTextColor={Colors.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textAlign="right"
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>סיסמה:</Text>
          <TextInput
            style={[
              styles.input,
              // כשהשדה ריק מציגים פלייסהולדר בעברית (RTL), כשמקלידים התוכן LTR
              password.length > 0 ? styles.inputLtr : null,
            ]}
            value={password}
            onChangeText={setPassword}
            placeholder="הזן סיסמה"
            placeholderTextColor={Colors.textMuted}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            textAlign="right"
          />
        </View>

        <TouchableOpacity
          style={[styles.submitBtn, submitting && styles.disabledBtn]}
          disabled={submitting}
          onPress={handleSubmit}
        >
          <Text style={styles.submitBtnText}>
            {submitting ? 'מעבד...' : 'התחברות'}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    direction: 'rtl',
    backgroundColor: Colors.background,
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    direction: 'rtl',
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.navy,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  subtitle: {
    fontSize: 12,
    color: Colors.brown,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  field: {
    gap: 4,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.navy,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  input: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: Colors.textDark,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  // אימייל/סיסמה שהוקלדו: תוכן באנגלית נכתב משמאל לימין, אבל נשאר מיושר לימין
  inputLtr: {
    writingDirection: 'ltr',
  },
  submitBtn: {
    backgroundColor: Colors.navy,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  disabledBtn: {
    opacity: 0.6,
  },
  submitBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '800',
  },
});