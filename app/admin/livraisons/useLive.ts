"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { AgentPosition, DeliveryAgent } from "@/lib/delivery/couriers";
import { createClient } from "@/lib/supabase/client";

/**
 * Suivi instantané par Supabase Realtime : une position arrive, le livreur bouge.
 * Sans connexion instantanée, la page se relit toute seule.
 */
export function useLive(initial: DeliveryAgent[], serverNow: number, enabled: boolean) {
  const router = useRouter();
  const [now, setNow] = useState(serverNow);
  const [live, setLive] = useState(false);
  const [positions, setPositions] = useState<Record<string, AgentPosition>>({});
  const later = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    if (!enabled) return;
    const supabase = createClient();
    const reload = () => { clearTimeout(later.current); later.current = setTimeout(() => router.refresh(), 700); };
    const channel = supabase.channel("livraisons")
      .on("postgres_changes", { event: "*", schema: "public", table: "delivery_agents" }, (change) => {
        const row = change.new as Partial<DeliveryAgent>;
        if (change.eventType !== "UPDATE" || !row.id) return reload();
        const { online = false, latitude = null, longitude = null, accuracy = null, heading = null, speed = null, seen_at = null } = row;
        setNow(Date.now());
        setPositions((all) => ({ ...all, [row.id!]: { online, latitude, longitude, accuracy, heading, speed, seen_at } }));
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, reload)
      .subscribe((status) => setLive(status === "SUBSCRIBED"));
    return () => { clearTimeout(later.current); void supabase.removeChannel(channel); };
  }, [enabled, router]);

  useEffect(() => {
    let turn = 0;
    const id = setInterval(() => {
      if (document.hidden) return;
      setNow(Date.now());
      if (++turn % (live ? 8 : 2) === 0) router.refresh();
    }, 10_000);
    return () => clearInterval(id);
  }, [live, router]);

  const agents = useMemo(() => initial.map((a) => {
    const fresh = positions[a.id];
    return fresh?.seen_at && (!a.seen_at || Date.parse(fresh.seen_at) >= Date.parse(a.seen_at)) ? { ...a, ...fresh } : a;
  }), [initial, positions]);
  return { agents, live, now };
}
