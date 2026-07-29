import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Trees, Activity } from "lucide-react";

export const Route = createFileRoute("/_app/registered-trees")({
  head: () => ({ meta: [{ title: "Registered Trees — Timber Traceability" }] }),
  component: RegisteredTreesPage,
});

const mockData = [
  {
    uin: "050100010000000002",
    id: "45c8497e-2e76-4b81-ac...",
    treeName: "Apple",
    species: "Red Apple",
    height: "25",
    diameter: "35",
    health: "HEALTHY",
    lat: "28.41942",
    lng: "77.03822",
    timestamp: "17 Jul, 05:47 pm",
  },
  {
    uin: "050100010000000003",
    id: "d4a659e8-9fbd-4765-89...",
    treeName: "Mango Tress",
    species: "Aam",
    height: "35",
    diameter: "36",
    health: "HEALTHY",
    lat: "28.41935",
    lng: "77.03835",
    timestamp: "17 Jul, 06:44 pm",
  },
  {
    uin: "050100010000000004",
    id: "f60dc71e-1794-41d2-ac...",
    treeName: "Bamboo Tree",
    species: "Long",
    height: "28",
    diameter: "36",
    health: "HEALTHY",
    lat: "28.41936",
    lng: "77.03818",
    timestamp: "20 Jul, 10:40 am",
  },
  {
    uin: "050100010000000001",
    id: "deb180ee-2f13-4eb6-be...",
    treeName: "Mango",
    species: "Malda",
    height: "25",
    diameter: "65",
    health: "HEALTHY",
    lat: "28.41942",
    lng: "77.03822",
    timestamp: "17 Jul, 05:44 pm",
  },
];

function RegisteredTreesPage() {
  return (
    <div className="space-y-4 animate-in fade-in duration-300 pb-12">
      <PageHeader
        title="Registered Trees"
        description="View synchronized field registrations and telemetry logs captured via mobile operations."
      />

      <Card className="glass-card shadow-md border-border/80 overflow-hidden relative">
        <CardHeader className="bg-gradient-to-r from-emerald-500/10 via-teal-500/5 to-transparent border-b border-border/40 pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-sm font-extrabold flex items-center gap-2 text-foreground tracking-tight">
                <Trees className="h-4 w-4 text-emerald-500" />
                Synchronized Field Registrations
              </CardTitle>
              <p className="text-xs text-muted-foreground mt-1 font-medium">
                Showing <span className="font-bold text-foreground">{mockData.length}</span> telemetry logs captured via mobile operations.
              </p>
            </div>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-muted/30">
              <TableRow>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 pl-4">Transponder / UIN</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3">Asset Classification</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3">Physical Metrics</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3">Condition</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3">GPS Telemetry</TableHead>
                <TableHead className="font-extrabold text-[10px] uppercase tracking-wider text-muted-foreground py-3 text-right pr-4">Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y divide-border/40">
              {mockData.map((record, i) => (
                <TableRow key={i} className="hover:bg-emerald-500/5 transition-all duration-200">
                  <TableCell className="pl-4 py-3">
                    <div className="text-xs font-mono font-extrabold text-foreground flex items-center gap-1.5">
                      {record.uin}
                    </div>
                    <div className="text-[9px] text-muted-foreground mt-1 truncate max-w-[130px] font-mono bg-muted/50 px-1 py-0.5 rounded border border-border/40 inline-block">
                      {record.id}
                    </div>
                  </TableCell>
                  <TableCell className="py-3">
                    <div className="text-xs font-bold text-foreground">{record.treeName}</div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium mt-0.5">{record.species}</div>
                  </TableCell>
                  <TableCell className="py-3">
                    <div className="flex items-center gap-1.5">
                      <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 font-mono font-bold bg-muted/30">H: {record.height}m</Badge>
                      <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 font-mono font-bold bg-muted/30">D: {record.diameter}cm</Badge>
                    </div>
                  </TableCell>
                  <TableCell className="py-3">
                    <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-[9px] font-bold shadow-none px-2 py-0 h-5 flex items-center gap-1 w-max">
                      <Activity className="h-3 w-3" />
                      {record.health}
                    </Badge>
                  </TableCell>
                  <TableCell className="py-3">
                    <div className="text-[10px] font-mono font-semibold text-muted-foreground bg-muted/40 p-1 rounded inline-block border border-border/30">
                      {record.lat}, {record.lng}
                    </div>
                  </TableCell>
                  <TableCell className="py-3 text-[10px] text-muted-foreground font-medium text-right pr-4">
                    {record.timestamp}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
