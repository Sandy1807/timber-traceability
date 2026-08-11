import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileBarChart, FileSpreadsheet, FileText, Download } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";

export const Route = createFileRoute("/_app/reports")({
  head: () => ({ meta: [{ title: "Reports" }] }),
  component: Page,
});

const REPORTS = [
  { name: "Tree Inventory Report", desc: "Counts and species mix across all regions", icon: FileBarChart },
  { name: "Region Report", desc: "Officer-wise area, coverage and compliance", icon: FileText },
  { name: "Inspection Report", desc: "All inspections in a date range", icon: FileSpreadsheet },
  { name: "Timber Movement Report", desc: "Dispatch, transit and delivery ledger", icon: FileBarChart },
  { name: "Tag Utilization Report", desc: "Assigned vs unassigned vs deactivated", icon: FileSpreadsheet },
];

function Page() {
  const [loadingReport, setLoadingReport] = useState<string | null>(null);
  const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string) || "https://hirectx.com/evanya-dev";

  const getAuthToken = () => {
    try {
      const sessionToken = JSON.parse(localStorage.getItem("tts.session") || "{}")?.token;
      if (sessionToken) return sessionToken;
    } catch { }
    return (
      localStorage.getItem("adminToken") ||
      localStorage.getItem("token") ||
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
    );
  };

  const gen = async (n: string, f: string) => {
    const reportKey = `${n}-${f}`;
    setLoadingReport(reportKey);
    try {
      const params = new URLSearchParams({
        reportName: n,
        format: f.toLowerCase()
      });
      const res = await fetch(`${API_BASE_URL}/api/admin/reports/generate?${params.toString()}`, {
        headers: { "Authorization": `Bearer ${getAuthToken()}` }
      });
      if (!res.ok) throw new Error("Failed to generate report");
      
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.style.display = "none";
      a.href = url;
      a.download = `${n.replace(/\s+/g, '_')}_Report.${f.toLowerCase()}`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      toast.success(`${n} generated (${f}) successfully!`);
    } catch (err) {
      console.error(err);
      toast.error(`Failed to generate ${n} (${f})`);
    } finally {
      setLoadingReport(null);
    }
  };

  return (
    <div>
      <PageHeader title="Reports" description="Generate and export operational reports" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {REPORTS.map((r) => (
          <Card key={r.name}>
            <CardHeader className="flex flex-row items-start gap-3 space-y-0">
              <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary"><r.icon className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1">
                <CardTitle className="text-base">{r.name}</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">{r.desc}</p>
              </div>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" disabled={loadingReport === `${r.name}-PDF`} onClick={() => gen(r.name, "PDF")}><Download className="mr-1 h-4 w-4" />PDF</Button>
              <Button size="sm" variant="outline" disabled={loadingReport === `${r.name}-Excel`} onClick={() => gen(r.name, "Excel")}><Download className="mr-1 h-4 w-4" />Excel</Button>
              <Button size="sm" variant="outline" disabled={loadingReport === `${r.name}-CSV`} onClick={() => gen(r.name, "CSV")}><Download className="mr-1 h-4 w-4" />CSV</Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}