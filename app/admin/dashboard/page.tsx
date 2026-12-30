import type { Metadata } from "next";
import Dashboard from "@/components/admin/dashboard/Dashboard";
import { buildDashboard } from "@/lib/admin/dashboard";
import { getDashboardData } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Tableau de bord" };
export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  return <Dashboard data={buildDashboard(await getDashboardData())} />;
}
