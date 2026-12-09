import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import type { ColorValue } from 'react-native';
import { useCapabilities } from '@/features/accounts/hooks';
import { useT } from '@/i18n';
import { usePreferencesStore } from '@/stores/preferences.store';
import { useTheme } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

function icon(name: IconName, focusedName: IconName) {
  return function TabIcon({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
    return <Ionicons name={focused ? focusedName : name} size={size} color={typeof color === 'string' ? color : undefined} />;
  };
}

export default function TabsLayout() {
  const t = useT();
  const { colors } = useTheme();
  const onboardingDone = usePreferencesStore((s) => s.onboardingDone);
  const { canWrite } = useCapabilities();

  if (!onboardingDone) return <Redirect href="/(onboarding)/edition" />;

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        headerTitleStyle: { fontWeight: '700' },
      }}>
      <Tabs.Screen name="index" options={{ title: t('tabHome'), headerTitle: t('appName'), tabBarIcon: icon('home-outline', 'home') }} />
      <Tabs.Screen name="categories" options={{ title: t('tabCategories'), tabBarIcon: icon('grid-outline', 'grid') }} />
      <Tabs.Screen name="search" options={{ title: t('tabSearch'), tabBarIcon: icon('search-outline', 'search') }} />
      {/* Reporters and the superadmin only; readers never see the tab (the server still checks every call). */}
      <Tabs.Screen
        name="newsroom"
        options={{ title: t('tabNewsroom'), href: canWrite ? undefined : null, tabBarIcon: icon('create-outline', 'create') }}
      />
      <Tabs.Screen name="more" options={{ title: t('tabMore'), tabBarIcon: icon('person-circle-outline', 'person-circle') }} />
    </Tabs>
  );
}
