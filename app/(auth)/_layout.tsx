import { Stack } from 'expo-router';
import { rootStackOptions } from '../../lib/navigation';

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ ...rootStackOptions, animation: 'fade', animationDuration: 280 }}>
      <Stack.Screen name="login" />
    </Stack>
  );
}
