export interface DeliverySettings {
  fee: number;
  freeFrom: number;
}

export const DEFAULT_DELIVERY: DeliverySettings = { fee: 2000, freeFrom: 100_000 };

export function deliveryFeeFor(subtotal: number, settings: DeliverySettings): number {
  return subtotal >= settings.freeFrom ? 0 : settings.fee;
}
