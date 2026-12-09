import type { OblNotificationService } from './obl-notification.service';

export function mockOblNotifications(objectId: string | null = null): {
  service: OblNotificationService;
  emit: jest.Mock;
  offerObjectId: jest.Mock;
} {
  const emit = jest.fn();
  const offerObjectId = jest.fn().mockResolvedValue(objectId);
  return {
    emit,
    offerObjectId,
    service: { emit, offerObjectId } as unknown as OblNotificationService,
  };
}
