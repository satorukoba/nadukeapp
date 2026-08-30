import { Tabs, Redirect } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../../contexts/AuthContext';
import { tabScreenOptions } from '../../../lib/navigation';
import { colors } from '../../../lib/theme';

function TabIcon({ label, focused }: { label: string; focused: boolean }) {
  const icons: Record<string, string> = {
    swipe: '✦',
    matches: '♡',
    pair: '◎',
    profile: '◯',
  };

  return (
    <View style={styles.tabIcon}>
      <Text style={[styles.icon, focused && styles.iconFocused]}>{icons[label]}</Text>
    </View>
  );
}

export default function TabsLayout() {
  const { session, isGuest } = useAuth();

  if (!session && !isGuest) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        ...tabScreenOptions,
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tabs.Screen
        name="swipe"
        options={{
          title: 'スワイプ',
          tabBarIcon: ({ focused }) => <TabIcon label="swipe" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="matches"
        options={{
          title: '好み',
          tabBarIcon: ({ focused }) => <TabIcon label="matches" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="pair"
        options={{
          title: 'ペア',
          href: isGuest ? null : undefined,
          tabBarIcon: ({ focused }) => <TabIcon label="pair" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: '設定',
          tabBarIcon: ({ focused }) => <TabIcon label="profile" focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.surface,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    height: 84,
    paddingTop: 8,
    paddingBottom: 28,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  tabIcon: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    fontSize: 20,
    color: colors.textMuted,
  },
  iconFocused: {
    color: colors.primary,
  },
});
