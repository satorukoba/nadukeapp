import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { colors } from '../lib/theme';

export default function Index() {
  const { session, profile, loading, isGuest } = useAuth();

  if (loading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!session && !isGuest) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!profile?.preferred_gender) {
    return <Redirect href="/onboarding" />;
  }

  return <Redirect href="/(main)/(tabs)/swipe" />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
  },
});
