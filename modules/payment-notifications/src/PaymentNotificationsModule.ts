import { requireOptionalNativeModule } from 'expo';

export interface DetectedPayment {
  id: string;
  /** Paise. */
  amount: number;
  payee: string;
  /** Epoch ms the notification was posted. */
  postedAt: number;
  /** Package that posted it (SMS app, BHIM, Gmail…). */
  source: string;
  text: string;
}

interface Native {
  hasAccess(): boolean;
  openAccessSettings(): void;
  getPending(): string;
  remove(id: string): void;
}

/** Android only; null elsewhere (or in a build without the module). */
const native = requireOptionalNativeModule<Native>('PaymentNotifications');

export const paymentDetection = {
  available: native !== null,
  hasAccess: () => native?.hasAccess() ?? false,
  openAccessSettings: () => native?.openAccessSettings(),
  getPending: (): DetectedPayment[] => (native ? JSON.parse(native.getPending()) : []),
  remove: (id: string) => native?.remove(id),
};
