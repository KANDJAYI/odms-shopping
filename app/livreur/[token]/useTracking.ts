"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { distance, type LngLat } from "@/lib/delivery/geo";
import { createClient } from "@/lib/supabase/client";

export type Gps = "off" | "searching" | "on" | "denied" | "weak";
interface Fix { at: LngLat; accuracy: number; heading: number | null; speed: number | null }

/** GPS du téléphone : écran gardé allumé, envoi toutes les 8 secondes au plus en roulant, 25 à l'arrêt. */
export function useTracking(token: string) {
  const [on, setOn] = useState(false);
  const [gps, setGps] = useState<Gps>("off");
  const [at, setAt] = useState<LngLat | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [offline, setOffline] = useState(false);
  const last = useRef<Fix | null>(null), sent = useRef<{ time: number; at: LngLat } | null>(null), sending = useRef(false);

  const send = useCallback(async (fix: Fix) => {
    if (sending.current) return;
    sending.current = true;
    const { data, error } = await createClient().rpc("courier_ping", { p_token: token, p_lat: fix.at[1], p_lng: fix.at[0], p_accuracy: fix.accuracy, p_heading: fix.heading, p_speed: fix.speed });
    sending.current = false;
    if (!error && data) sent.current = { time: Date.now(), at: fix.at };
    setOffline(Boolean(error));
  }, [token]);

  useEffect(() => {
    if (!on) return;
    let lock: WakeLockSentinel | undefined, over = false;
    const awake = () => { if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").then((l) => { if (over) void l.release(); else lock = l; }).catch(() => {}); };
    awake();
    document.addEventListener("visibilitychange", awake);
    const watch = navigator.geolocation.watchPosition(({ coords: c }) => {
      const here: LngLat = [c.longitude, c.latitude], moving = (c.speed ?? 0) > 1;
      // Une mesure à plus de 500 m près placerait le livreur dans un autre quartier.
      if (c.accuracy > 500) { setGps((g) => (g === "on" ? g : "weak")); return; }
      last.current = { at: here, accuracy: c.accuracy, heading: moving && c.heading != null && !Number.isNaN(c.heading) ? c.heading : null, speed: c.speed };
      setGps("on"); setAt(here); setHeading(last.current.heading);
      const before = sent.current;
      if (!before || (Date.now() - before.time > 8000 && distance(before.at, here) > 0.015)) void send(last.current);
    }, (e) => setGps(e.code === e.PERMISSION_DENIED ? "denied" : "weak"), { enableHighAccuracy: true, maximumAge: 5000, timeout: 30_000 });
    const beat = setInterval(() => { if (last.current && Date.now() - (sent.current?.time ?? 0) > 25_000) void send(last.current); }, 5000);
    return () => { over = true; navigator.geolocation.clearWatch(watch); clearInterval(beat); document.removeEventListener("visibilitychange", awake); void lock?.release(); };
  }, [on, send]);

  const start = () => {
    if (!navigator.geolocation) return setGps("denied");
    setGps("searching");
    setOn(true);
  };
  const stop = async () => {
    setOn(false); setGps("off"); setAt(null); setOffline(false);
    last.current = null; sent.current = null;
    await createClient().rpc("courier_stop", { p_token: token });
  };
  return { on, gps, at, heading, offline, start, stop };
}
