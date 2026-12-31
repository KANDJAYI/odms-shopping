import type { Metadata } from "next";
import { buildReports } from "@/lib/admin/reports";
import { getReportData } from "@/lib/supabase/queries";
import ReportView from "./ReportView";

export const metadata: Metadata = { title: "Rapports & Statistiques" };

export default async function AdminStatsPage() {
  return <ReportView data={buildReports(await getReportData())} />;
}
