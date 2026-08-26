import { Stack } from 'expo-router';
import { mainStackOptions, pushStackOptions, tabStackOptions } from '../../lib/navigation';

export default function MainLayout() {
  return (
    <Stack screenOptions={mainStackOptions}>
      <Stack.Screen name="(tabs)" options={tabStackOptions} />
      <Stack.Screen name="preferences" options={pushStackOptions} />
    </Stack>
  );
}
