import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';

import { ProfileIcon, ProgressIcon, TodayIcon } from '@/components/icons';
import { TabBar } from '@/components/tab-bar';

const ICONS = { today: TodayIcon, progress: ProgressIcon, profile: ProfileIcon } as const;
type TabName = keyof typeof ICONS;

/** "Hoy", "Progreso" and "Perfil" under the floating bar of docs/estilos; the rest of the app stacks on top. */
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <AppTabBar {...props} />}>
      <Tabs.Screen name="today" />
      <Tabs.Screen name="progress" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}

function AppTabBar({ state, navigation }: BottomTabBarProps) {
  const { t } = useTranslation();
  return (
    <TabBar
      items={state.routes.map((route, index) => {
        const name = route.name as TabName;
        const Icon = ICONS[name];
        const selected = state.index === index;
        return {
          key: route.key,
          label: t(`tabs.${name}`),
          icon: (color: string) => <Icon color={color} size={20} />,
          selected,
          onPress: () => {
            // The same event the default bar sends, so a screen can react to a tap on its tab.
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!selected && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          },
        };
      })}
    />
  );
}
