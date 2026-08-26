import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../contexts/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { colors, radius, spacing, typography } from '../../lib/theme';

function extractRawMessage(error: unknown): { message: string; status?: number } {
  if (!error) return { message: '' };
  if (typeof error === 'string') return { message: error };

  const anyErr = error as {
    message?: unknown;
    error_description?: unknown;
    msg?: unknown;
    status?: number;
    code?: string;
    name?: string;
  };

  const status = typeof anyErr.status === 'number' ? anyErr.status : undefined;

  const candidate =
    (typeof anyErr.message === 'string' && anyErr.message && anyErr.message !== '{}'
      ? anyErr.message
      : '') ||
    (typeof anyErr.error_description === 'string' && anyErr.error_description) ||
    (typeof anyErr.msg === 'string' && anyErr.msg) ||
    '';

  return { message: candidate, status };
}

function translateAuthError(error: unknown): string {
  const { message, status } = extractRawMessage(error);
  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name?: string }).name ?? '')
      : '';
  const m = message.toLowerCase();

  if (name === 'AuthRetryableFetchError' && status === 500) {
    return 'データベースエラー：新規登録時にプロフィールを作成できません。SupabaseのSQL Editorで schema.sql を実行してください（下記手順参照）。';
  }
  if (name === 'AuthRetryableFetchError' || status === 0) {
    return 'Supabaseへの通信に失敗しました。ネットワーク接続を確認して再試行してください。';
  }

  if (m.includes('invalid login credentials')) {
    return 'メールアドレスまたはパスワードが正しくありません';
  }
  if (m.includes('email not confirmed')) {
    return 'メール確認が完了していません。Supabaseでメール確認をオフにするか、確認メールを開いてください';
  }
  if (m.includes('user already registered') || m.includes('already been registered')) {
    return 'このメールアドレスは既に登録されています';
  }
  if (m.includes('password should be at least')) {
    return 'パスワードは6文字以上にしてください';
  }
  if (m.includes('unable to validate email') || m.includes('invalid email')) {
    return 'メールアドレスの形式が正しくありません';
  }
  if (m.includes('database error') || m.includes('saving new user')) {
    return 'データベースエラー：Supabaseのスキーマ（テーブル/トリガー）がまだ正しく作られていない可能性があります。schema.sqlを実行してください。';
  }
  if (m.includes('network') || m.includes('fetch') || m.includes('load failed')) {
    return '通信エラーです。ネットワーク接続やSupabaseのURL/キーを確認してください';
  }

  if (!message) {
    return `登録に失敗しました（サーバーから詳細が返りませんでした${
      status ? `：HTTP ${status}` : ''
    }）。多くの場合、Supabaseのschema.sql未実行が原因です。`;
  }

  return message;
}

export default function LoginScreen() {
  const { session, signIn, signUp } = useAuth();
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (session) {
      router.replace('/(main)/(tabs)/swipe');
    }
  }, [session]);

  const handleSubmit = async () => {
    setErrorMsg('');

    if (!email || !password) {
      setErrorMsg('メールアドレスとパスワードを入力してください');
      return;
    }

    if (isRegister && !displayName) {
      setErrorMsg('お名前を入力してください');
      return;
    }

    setLoading(true);
    try {
      if (isRegister) {
        await signUp(email, password, displayName);
      } else {
        await signIn(email, password);
      }
      // On success the session effect above handles navigation.
    } catch (error: unknown) {
      console.log('[auth error]', error);
      setErrorMsg(translateAuthError(error));
    } finally {
      setLoading(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.setupContainer}>
          <Text style={styles.logo}>名付け</Text>
          <Text style={styles.setupTitle}>セットアップが必要です</Text>
          <Text style={styles.setupText}>
            Supabase の環境変数を設定してください。{'\n'}
            .env.example を参照し、.env ファイルを作成してください。
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <LinearGradient colors={['#FAF8F5', '#F0EBE3']} style={styles.gradient}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.flex}
        >
          <ScrollView
            contentContainerStyle={styles.scroll}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.header}>
              <Text style={styles.logo}>名付け</Text>
              <Text style={styles.tagline}>ふたりで、大切な名前を。</Text>
            </View>

            <View style={styles.form}>
              {isRegister && (
                <Input
                  label="お名前"
                  placeholder="たろう"
                  value={displayName}
                  onChangeText={setDisplayName}
                  autoComplete="name"
                />
              )}
              <Input
                label="メールアドレス"
                placeholder="email@example.com"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoComplete="email"
              />
              <Input
                label="パスワード"
                placeholder="8文字以上"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoComplete={isRegister ? 'new-password' : 'current-password'}
              />

              {errorMsg !== '' && (
                <View style={styles.errorBanner}>
                  <Text style={styles.errorText}>{errorMsg}</Text>
                </View>
              )}

              <Button
                title={isRegister ? '新規登録' : 'ログイン'}
                onPress={handleSubmit}
                loading={loading}
                style={styles.submitButton}
              />

              <Button
                title={isRegister ? 'ログインはこちら' : '新規登録はこちら'}
                onPress={() => {
                  setErrorMsg('');
                  setIsRegister(!isRegister);
                }}
                variant="ghost"
              />
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </LinearGradient>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  gradient: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  logo: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 48,
    color: colors.primary,
    letterSpacing: 12,
  },
  tagline: {
    ...typography.subtitle,
    color: colors.textSecondary,
    marginTop: spacing.sm,
    letterSpacing: 2,
  },
  form: {
    gap: spacing.md,
  },
  submitButton: {
    marginTop: spacing.sm,
  },
  errorBanner: {
    backgroundColor: colors.dislikeBg,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.dislike + '40',
  },
  errorText: {
    ...typography.body,
    color: colors.dislike,
    textAlign: 'center',
  },
  setupContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  setupTitle: {
    ...typography.title,
    color: colors.text,
    marginTop: spacing.lg,
    marginBottom: spacing.md,
  },
  setupText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});
