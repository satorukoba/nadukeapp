import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LoginHero } from '../../components/LoginHero';
import { useAuth } from '../../contexts/AuthContext';
import { isSupabaseConfigured } from '../../lib/supabase';
import { colors, radius, spacing, typography } from '../../lib/theme';

type AuthMode = 'welcome' | 'login' | 'register';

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
  const { session, profile, enterGuestMode, signIn, signUp } = useAuth();
  const { height: windowHeight } = useWindowDimensions();
  const [mode, setMode] = useState<AuthMode>('welcome');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const heroHeight = Math.min(Math.round(windowHeight * 0.48), 420);
  const isRegister = mode === 'register';

  useEffect(() => {
    if (session) {
      if (profile?.preferred_gender) {
        router.replace('/(main)/(tabs)/swipe');
      } else {
        router.replace('/onboarding');
      }
    }
  }, [session, profile?.preferred_gender]);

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
    } catch (error: unknown) {
      console.log('[auth error]', error);
      setErrorMsg(translateAuthError(error));
    } finally {
      setLoading(false);
    }
  };

  const handleGuestStart = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await enterGuestMode();
      router.replace('/onboarding');
    } catch (error: unknown) {
      setErrorMsg(error instanceof Error ? error.message : 'ゲストモードの開始に失敗しました');
    } finally {
      setLoading(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.setupContainer}>
          <Text style={styles.logoDark}>名付け</Text>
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
    <View style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <LoginHero height={heroHeight} />

          <View style={styles.formPanel}>
            {mode === 'welcome' ? (
              <>
                <Text style={styles.formTitle}>名付け</Text>
                <Text style={styles.formSubtitle}>
                  ふたりで赤ちゃんの名前を選ぶアプリ
                </Text>

                <View style={styles.form}>
                  <Button
                    title="新規登録"
                    onPress={() => {
                      setErrorMsg('');
                      setMode('register');
                    }}
                    style={styles.primaryAction}
                  />
                  <Button
                    title="ログイン"
                    onPress={() => {
                      setErrorMsg('');
                      setMode('login');
                    }}
                    variant="secondary"
                  />
                  <Button
                    title="ゲストで始める"
                    onPress={() => void handleGuestStart()}
                    variant="ghost"
                    loading={loading}
                  />
                  <Text style={styles.guestHint}>
                    ゲストモードでは端末内だけで好き・イマイチを記録します。ペア機能は使えません。
                  </Text>
                </View>
              </>
            ) : (
              <>
                <Text style={styles.formTitle}>
                  {isRegister ? 'はじめる' : 'おかえりなさい'}
                </Text>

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
                    style={styles.primaryAction}
                  />

                  <Button
                    title="← 戻る"
                    onPress={() => {
                      setErrorMsg('');
                      setMode('welcome');
                    }}
                    variant="ghost"
                  />
                </View>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
  },
  formPanel: {
    marginTop: -spacing.xl,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  formTitle: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 26,
    color: colors.text,
    letterSpacing: 3,
    marginTop: spacing.lg,
    marginBottom: spacing.xs,
  },
  formSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
    letterSpacing: 0.5,
  },
  logoDark: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 48,
    color: colors.primary,
    letterSpacing: 12,
  },
  form: {
    gap: spacing.md,
  },
  primaryAction: {
    marginTop: spacing.sm,
  },
  guestHint: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: spacing.sm,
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
