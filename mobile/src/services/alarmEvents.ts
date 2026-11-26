import { acknowledgeAlarmEvent, getPendingAlarmEvents } from './alarmEngine';
import { MeadApiError, recordOccurrenceEvent } from './api';

export async function syncPendingAlarmEvents(token: string): Promise<void> {
  const events = await getPendingAlarmEvents();
  for (const event of events) {
    try {
      await recordOccurrenceEvent(token, event);
    } catch (error) {
      if (!(error instanceof MeadApiError) ||
        !['DUPLICATE_EVENT', 'ALARM_NOT_SCHEDULED', 'ALARM_NOT_FOUND'].includes(error.code)) {
        throw error;
      }
    }
    await acknowledgeAlarmEvent(event.eventKey);
  }
}
