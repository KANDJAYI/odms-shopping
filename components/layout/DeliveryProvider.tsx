"use client";

import { createContext, useContext } from "react";
import { DEFAULT_DELIVERY, type DeliverySettings } from "@/lib/catalog/delivery";

const DeliveryContext = createContext<DeliverySettings>(DEFAULT_DELIVERY);

export function DeliveryProvider({ settings, children }: { settings: DeliverySettings; children: React.ReactNode }) {
  return <DeliveryContext.Provider value={settings}>{children}</DeliveryContext.Provider>;
}

export const useDelivery = () => useContext(DeliveryContext);
