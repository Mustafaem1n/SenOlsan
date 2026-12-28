import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';
import type { Slot } from './types';

const CHANNEL = 'gunluk';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false,
  }),
});

export type NotifyState = 'acik' | 'sorulmadi' | 'kapali';

const toState = (p: Notifications.NotificationPermissionsStatus): NotifyState =>
  p.granted ? 'acik' : p.canAskAgain ? 'sorulmadi' : 'kapali';

export const notifyState = async () => toState(await Notifications.getPermissionsAsync());

export async function askNotify(): Promise<NotifyState> {
  // Android 13+ izin penceresini kanal oluşmadan göstermez.
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Günün anı', importance: AndroidImportance.HIGH,
    });
  }
  return toState(await Notifications.requestPermissionsAsync());
}

let last: Promise<void> = Promise.resolve();

/** Eski alarmları silip sunucunun programını kurar. Üst üste çağrılar sıraya girer. */
export function syncNotifications(slots: Slot[]): Promise<void> {
  last = last.catch(() => {}).then(async () => {
    if ((await notifyState()) !== 'acik') return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL, {
        name: 'Günün anı', importance: AndroidImportance.HIGH,
      });
    }
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const { at } of slots) {
      if (at <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        content: { title: 'Vakit bu vakit', body: 'İkinize de aynı anda geldi. Olduğun yerde bir kare çek.', sound: true },
        // 'alarmClock' kullanılmaz: durum çubuğundaki alarm simgesi sürprizi bozar.
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
      });
    }
  });
  return last;
}

export const cancelNotifications = () => Notifications.cancelAllScheduledNotificationsAsync();
