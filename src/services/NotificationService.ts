import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFS_KEY  = 'driveintel_prefs';
const NOTIF_LOG  = 'driveintel_notif_log';
const MAX_LOG    = 50;

export type NotifSeverity = 'info' | 'warning' | 'critical';

export interface AppNotification {
  id:        string;
  title:     string;
  body:      string;
  severity:  NotifSeverity;
  timestamp: number;
}

type Listener = (notif: AppNotification) => void;

class NotificationService {
  private listeners: Listener[] = [];
  private alertQueue: AppNotification[] = [];
  private alertTimer: ReturnType<typeof setTimeout> | null = null;

  subscribe(fn: Listener) {
    this.listeners.push(fn);
    return () => { this.listeners = this.listeners.filter(l => l !== fn); };
  }

  private emit(notif: AppNotification) {
    this.listeners.forEach(fn => fn(notif));
    this.persist(notif);
    if (notif.severity === 'warning' || notif.severity === 'critical') {
      this.schedulePopupAlert(notif);
    }
  }

  private schedulePopupAlert(notif: AppNotification) {
    this.alertQueue.push(notif);
    if (this.alertTimer) clearTimeout(this.alertTimer);
    this.alertTimer = setTimeout(() => this.flushPopupAlerts(), 600);
  }

  private flushPopupAlerts() {
    const queue = [...this.alertQueue];
    this.alertQueue = [];
    this.alertTimer = null;
    if (queue.length === 0) return;

    const critical = queue.filter(n => n.severity === 'critical');
    const toShow   = critical.length > 0 ? critical : queue;

    if (toShow.length === 1) {
      Alert.alert(toShow[0].title, toShow[0].body, [{ text: 'OK' }]);
    } else {
      const title = critical.length > 0
        ? `${critical.length} Critical Alert${critical.length > 1 ? 's' : ''}`
        : `${toShow.length} Warning${toShow.length > 1 ? 's' : ''}`;
      Alert.alert(title, toShow.map(n => `• ${n.title}`).join('\n'), [{ text: 'OK' }]);
    }
  }

  private async persist(notif: AppNotification) {
    try {
      const raw = await AsyncStorage.getItem(NOTIF_LOG);
      const log: AppNotification[] = raw ? JSON.parse(raw) : [];
      log.unshift(notif);
      await AsyncStorage.setItem(NOTIF_LOG, JSON.stringify(log.slice(0, MAX_LOG)));
    } catch { /* ignore */ }
  }

  private async isEnabled(pref: 'notifications' | 'faultAlerts'): Promise<boolean> {
    try {
      const raw = await AsyncStorage.getItem(PREFS_KEY);
      if (!raw) return true;
      const p = JSON.parse(raw);
      return p[pref] !== false;
    } catch { return true; }
  }

  async notifyFault(code: string, description: string, severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_CRITICAL') {
    if (!(await this.isEnabled('faultAlerts'))) return;
    if (!(await this.isEnabled('notifications'))) return;

    const sev: NotifSeverity =
      severity === 'VERY_CRITICAL' || severity === 'HIGH' ? 'critical' :
      severity === 'MEDIUM' ? 'warning' : 'info';

    this.emit({
      id:        `fault-${code}-${Date.now()}`,
      title:     severity === 'VERY_CRITICAL' || severity === 'HIGH'
                   ? `Critical Fault: ${code}`
                   : `Fault Detected: ${code}`,
      body:      description || `DTC code ${code} has been detected on your vehicle.`,
      severity:  sev,
      timestamp: Date.now(),
    });
  }

  async notifyMultipleFaults(count: number, highestSeverity: string) {
    if (!(await this.isEnabled('faultAlerts'))) return;
    if (!(await this.isEnabled('notifications'))) return;

    const isCritical = highestSeverity === 'VERY_CRITICAL' || highestSeverity === 'HIGH';
    this.emit({
      id:        `faults-${Date.now()}`,
      title:     isCritical ? `${count} Critical Fault(s) Found` : `${count} Fault(s) Detected`,
      body:      isCritical
                   ? 'Your vehicle has critical faults. Visit a workshop immediately.'
                   : `${count} fault code(s) were found. Run AI diagnostics for details.`,
      severity:  isCritical ? 'critical' : 'warning',
      timestamp: Date.now(),
    });
  }

  async notifyMaintenanceDue(service: string, remainingKm: number) {
    if (!(await this.isEnabled('notifications'))) return;

    const isOverdue = remainingKm <= 0;
    this.emit({
      id:        `maint-${service}-${Date.now()}`,
      title:     isOverdue ? `${service} Overdue` : `${service} Due Soon`,
      body:      isOverdue
                   ? `${service} is overdue by ${Math.abs(remainingKm)} km. Schedule service now.`
                   : `${service} is due in ${remainingKm} km.`,
      severity:  isOverdue ? 'critical' : 'warning',
      timestamp: Date.now(),
    });
  }

  async checkMaintenanceSchedule(upcoming: { service: string; remaining_km: number }[]) {
    if (!(await this.isEnabled('notifications'))) return;

    const urgent = upcoming.filter(u => u.remaining_km <= 500);
    for (const item of urgent) {
      await this.notifyMaintenanceDue(item.service, item.remaining_km);
    }
  }

  async getLog(): Promise<AppNotification[]> {
    try {
      const raw = await AsyncStorage.getItem(NOTIF_LOG);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  async clearLog() {
    try { await AsyncStorage.removeItem(NOTIF_LOG); } catch { /* ignore */ }
  }
}

export default new NotificationService();
