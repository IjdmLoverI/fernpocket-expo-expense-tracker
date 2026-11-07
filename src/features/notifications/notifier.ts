import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export interface NotificationContent {
  title: string;
  body: string;
}

export interface Notifier {
  configure(): void;
  requestPermission(): Promise<boolean>;
  /** Budget alerts: shown right away. */
  notifyNow(content: NotificationContent): Promise<void>;
  /** Replaces the daily reminder; null cancels it. */
  scheduleDailyReminder(hour: number | null, content: NotificationContent): Promise<void>;
}

const REMINDER_ID = 'daily-reminder';
const CHANNEL_ID = 'budget-alerts';

/** Local notifications on iOS and Android. The web build gets a no-op and shows in-app banners instead. */
export function createNotifier(): Notifier {
  if (Platform.OS === 'web') {
    return {
      configure: () => undefined,
      requestPermission: async () => false,
      notifyNow: async () => undefined,
      scheduleDailyReminder: async () => undefined,
    };
  }

  async function granted(): Promise<boolean> {
    const current = await Notifications.getPermissionsAsync();
    return current.granted;
  }

  return {
    configure() {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
      });
      if (Platform.OS === 'android') {
        void Notifications.setNotificationChannelAsync(CHANNEL_ID, {
          name: 'Budget alerts and reminders',
          importance: Notifications.AndroidImportance.DEFAULT,
        });
      }
    },

    async requestPermission() {
      if (await granted()) return true;
      const result = await Notifications.requestPermissionsAsync();
      return result.granted;
    },

    async notifyNow(content) {
      if (!(await granted())) return;
      await Notifications.scheduleNotificationAsync({ content, trigger: null });
    },

    async scheduleDailyReminder(hour, content) {
      await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => undefined);
      if (hour === null || !(await granted())) return;
      await Notifications.scheduleNotificationAsync({
        identifier: REMINDER_ID,
        content,
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0, channelId: CHANNEL_ID },
      });
    },
  };
}
