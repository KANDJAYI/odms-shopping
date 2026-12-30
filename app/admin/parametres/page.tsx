import type { Metadata } from "next";
import SettingsForm from "@/components/admin/SettingsForm";
import { getSettings } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Paramètres" };

export default async function AdminParametresPage() {
  const settings = await getSettings();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight mb-6">Paramètres de la boutique</h1>
      <SettingsForm values={Object.fromEntries(Object.entries(settings).map(([k, v]) => [k, String(v ?? "")]))} />
    </>
  );
}
