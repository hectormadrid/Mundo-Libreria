import { Banknote, CreditCard, Landmark, type LucideIcon } from 'lucide-react';
import type { PaymentMethod } from '../lib/types';
import { PAYMENT_METHOD } from '../lib/format';
import { useStoreSettings } from './useSettings';

const ICONS: Record<PaymentMethod, LucideIcon> = { transferencia: Landmark, tarjeta: CreditCard, efectivo: Banknote };

/** Medios de pago que acepta el servidor, para no ofrecer uno que luego rechace. */
export function usePaymentMethods() {
  const { data: settings } = useStoreSettings();
  const ids = settings?.mediosPago ?? ['transferencia', 'efectivo'];
  const labels = ids.map((id) => PAYMENT_METHOD[id]);
  const text = labels.join(', ').replace(/, ([^,]*)$/, ' o $1').toLowerCase();
  return { methods: ids.map((id) => ({ id, label: PAYMENT_METHOD[id], icon: ICONS[id] })), text };
}

export const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
