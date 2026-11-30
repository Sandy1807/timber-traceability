import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMemo, useState, useEffect } from "react";
import { format } from "date-fns";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/audit")({
  head: () => ({ meta: [{ title: "Audit Logs" }] }),
  component: Page,
});

function Page() {
  const [q, setQ] = useState("");
  const [mod, setMod] = useState("all");
  const [loading, setLoading] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [fetchedLogs, setFetchedLogs] = useState<any[]>([]);

  const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string) || "https://hirectx.com/evanya-dev";

  const getAuthToken = () => {
    try {
      const sessionToken = JSON.parse(localStorage.getItem("tts.session") || "{}")?.token;
      if (sessionToken) return sessionToken;
    } catch { }
    return (
      localStorage.getItem("adminToken") ||
      localStorage.getItem("token") ||
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiI3ZDI2ZTc2OS05YzNmLTQwMmYtYWE1Yy1jNWZkYTk4MzQ5NDkiLCJyb2xlIjoiQURNSU4iLCJpYXQiOjE3ODM1ODkyMTksImV4cCI6MTc4NDE5NDAxOX0.W3Avbz1WnoQ_8UPI2OnwnXLJ5Fn8q1RFiXQ4NhupEkw"
    );
  };

  const fetchAuditLogs = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.append("search", q);
      if (mod !== "all") params.append("module", mod);

      const extRes = await fetch(`${API_BASE_URL}/api/admin/audit-logs?${params.toString()}`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${getAuthToken()}`,
          "Content-Type": "application/json",
        },
      });

      if (extRes.ok) {
        const data = await extRes.json();
        const rawList = data?.logs || data?.data || (Array.isArray(data) ? data : null);
        if (rawList && Array.isArray(rawList) && rawList.length > 0) {
          setFetchedLogs(rawList);
          return;
        }
      }

      setFetchedLogs([]);
    } catch (err) {
      console.error("Audit API Error:", err);
      setFetchedLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
    const timer = setTimeout(() => {
      fetchAuditLogs();
    }, 500); // Debounce search
    return () => clearTimeout(timer);
  }, [q, mod, itemsPerPage]);

  const baseData = fetchedLogs;
  const modules = Array.from(new Set(baseData.map((a) => a.module || a.entity).filter(Boolean)));

  const filteredRows = useMemo(() => baseData.filter((a) => {
    const uName = typeof a.user === 'string' ? a.user : (a.user?.fullName || "");
    const action = a.action || "";
    const modName = a.module || a.entity || "";
    const ip = a.ip || "";

    return (mod === "all" || modName === mod) &&
      (!q || uName.toLowerCase().includes(q.toLowerCase()) || action.toLowerCase().includes(q.toLowerCase()) || ip.includes(q));
  }), [q, mod, baseData]);

  const totalPages = Math.ceil(filteredRows.length / itemsPerPage);
  const rows = filteredRows.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  return (
    <div>
      <PageHeader title="Audit Trail" description="Every action, user and IP" />
      <Card className="p-4">
        <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
          <Input placeholder="Search user, action or IP…" value={q} onChange={(e) => setQ(e.target.value)} />
          <Select value={mod} onValueChange={setMod}>
            <SelectTrigger className="min-w-[160px]"><SelectValue placeholder="Module" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All modules</SelectItem>
              {modules.map((m) => <SelectItem key={m} value={m}>{m}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="mt-4 overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader><TableRow>
              <TableHead>User</TableHead><TableHead>Action</TableHead><TableHead>Module</TableHead><TableHead>Date Time</TableHead><TableHead>IP Address</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {rows.map((a, i) => {
                const uName = typeof a.user === 'string' ? a.user : (a.user?.fullName || "System");
                const modName = a.module || a.entity || "General";
                const dateStr = a.at || a.createdAt || a.timestamp;
                return (
                  <TableRow key={a.id || i}>
                    <TableCell className="font-medium">{uName}</TableCell>
                    <TableCell>{a.action || "Unknown"}</TableCell>
                    <TableCell className="text-muted-foreground">{modName}</TableCell>
                    <TableCell className="text-xs">{dateStr ? format(new Date(dateStr), "PPp") : "N/A"}</TableCell>
                    <TableCell className="font-mono text-xs">{a.ip || "N/A"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        
        {/* Pagination Controls */}
        {filteredRows.length > 0 && (
          <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t bg-muted/10 mt-2 rounded-b-lg gap-3">
            <div className="flex items-center gap-3">
              <div className="text-sm text-muted-foreground">
                Showing {Math.min(filteredRows.length, (currentPage - 1) * itemsPerPage + 1)} to {Math.min(filteredRows.length, currentPage * itemsPerPage)} of {filteredRows.length} entries
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-sm text-muted-foreground">Show</span>
                <Select value={itemsPerPage.toString()} onValueChange={(v) => setItemsPerPage(Number(v))}>
                  <SelectTrigger className="h-8 text-sm w-[70px]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="20">20</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                    <SelectItem value="100">100</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                disabled={currentPage === 1}
              >
                Previous
              </Button>
              <div className="text-sm font-medium px-2">
                Page {currentPage} of {Math.max(1, totalPages)}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages || totalPages === 0}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}