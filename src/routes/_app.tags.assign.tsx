import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { PageHeader, StatusBadge } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { assignNewTag, trees, users, regions } from "@/lib/mock/data";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { 
  ArrowLeft, 
  Radio, 
  QrCode, 
  Cpu, 
  Trees as TreesIcon, 
  ShieldCheck, 
  Sparkles, 
  UserCheck, 
  CheckCircle2, 
  RefreshCw, 
  Zap, 
  Activity,
  Wrench,
  Lock
} from "lucide-react";

export const Route = createFileRoute("/_app/tags/assign")({
  head: () => ({ meta: [{ title: "Assign & Bind Tag — Timber Traceability" }] }),
  component: Page,
});

function Page() {
  const nav = useNavigate();
  const year = new Date().getFullYear();
  
  const generateId = () => `TAG-${year}-${String(Math.floor(100000 + Math.random() * 900000))}`;
  const [tagId, setTagId] = useState(generateId());
  const [tagType, setTagType] = useState<"UHF" | "RFID" | "QR">("UHF");
  const [encryption, setEncryption] = useState("256-bit AES Cryptographic EPC Bank");
  const [frequency, setFrequency] = useState("865-868 MHz (ISO/IEC 18000-63 Gen2)");
  const [selectedTreeTagId, setSelectedTreeTagId] = useState<string>(trees[0]?.tagId || "");
  const [mountingMethod, setMountingMethod] = useState("Stainless Steel Bark Anchor (1.3m Breast Height)");
  const [officer, setOfficer] = useState(
    users.find((u) => u.role === "Forest Officer")?.name || "Amit Rawat"
  );
  const [notes, setNotes] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [rssiSignal, setRssiSignal] = useState("-44 dBm (Excellent Signal Quality)");

  const selectedTree = useMemo(() => {
    return trees.find((t) => t.tagId === selectedTreeTagId) || trees[0];
  }, [selectedTreeTagId]);

  const treeRegion = useMemo(() => {
    return regions.find((r) => r.id === selectedTree?.regionId)?.name || "Dehradun Forest Division";
  }, [selectedTree]);

  const handleSimulateHardwareScan = () => {
    setIsScanning(true);
    toast.info("Activating Chainway C72 UHF Reader RF Pulse...");
    setTimeout(() => {
      const newId = generateId();
      setTagId(newId);
      const signals = [
        "-38 dBm (Ultra High Gain)",
        "-44 dBm (Excellent Signal Quality)",
        "-51 dBm (Optimal Reading Range)",
        "-47 dBm (Strong Transponder Response)"
      ];
      setRssiSignal(signals[Math.floor(Math.random() * signals.length)]);
      setIsScanning(false);
      toast.success(`Hardware trigger locked transponder: ${newId}`);
    }, 1200);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tagId.trim() || !selectedTree) {
      toast.error("Please verify tag transponder and target tree selection.");
      return;
    }

    assignNewTag({
      id: tagId.trim(),
      type: tagType,
      assignedTo: selectedTree.tagId,
      status: "Assigned",
    });

    toast.success(`Successfully bound ${tagId} to tree ${selectedTree.name} (${selectedTree.tagId})`);
    nav({ to: "/tags" });
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      <PageHeader
        title="Assign & Bind Transponder Tag"
        description="Pair physical RFID/UHF microchips or tamper-proof QR tags with registered forest assets."
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild className="hover:bg-muted/80">
              <Link to="/tags">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Back to Tags
              </Link>
            </Button>
            <StatusBadge status="Assigned" />
          </div>
        }
      />

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left Main Column */}
        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          {/* Hardware Specifications Card */}
          <Card className="border-border/60 shadow-sm transition-all hover:shadow-md">
            <CardHeader className="border-b bg-muted/20 pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                    <Cpu className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-semibold">Hardware Transponder Specifications</CardTitle>
                    <CardDescription className="text-xs">UHF RFID microchip & frequency parameters</CardDescription>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleSimulateHardwareScan}
                  disabled={isScanning}
                  className="h-8 text-xs border-indigo-500/30 text-indigo-600 hover:bg-indigo-500/10 dark:text-indigo-400"
                >
                  <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isScanning ? "animate-spin" : ""}`} />
                  {isScanning ? "Scanning RF..." : "Hardware Trigger Scan"}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid gap-5 pt-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label className="mb-2.5 block text-sm font-medium">Select Transponder Technology Type</Label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      id: "UHF",
                      label: "UHF Long-Range",
                      desc: "860–960 MHz · Up to 15m read distance in dense foliage.",
                      icon: Radio,
                      color: "border-indigo-500/50 bg-indigo-500/5 text-indigo-700 dark:text-indigo-300",
                    },
                    {
                      id: "RFID",
                      label: "Passive LF/HF RFID",
                      desc: "13.56 MHz · Near-field secure touch inventory verification.",
                      icon: Zap,
                      color: "border-emerald-500/50 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300",
                    },
                    {
                      id: "QR",
                      label: "Laser Engraved QR",
                      desc: "Optical matrix · Weather-sealed anodized aluminum tag.",
                      icon: QrCode,
                      color: "border-amber-500/50 bg-amber-500/5 text-amber-700 dark:text-amber-300",
                    },
                  ].map((t) => {
                    const Icon = t.icon;
                    const isSelected = tagType === t.id;
                    return (
                      <div
                        key={t.id}
                        onClick={() => setTagType(t.id as any)}
                        className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                          isSelected
                            ? `${t.color} ring-2 ring-indigo-500/40 shadow-sm font-medium`
                            : "border-border bg-card hover:bg-muted/40 text-muted-foreground"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1.5">
                          <div className="flex items-center gap-2 font-semibold text-sm">
                            <Icon className="h-4 w-4" />
                            {t.label}
                          </div>
                          {isSelected && <CheckCircle2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />}
                        </div>
                        <p className="text-[11px] leading-relaxed opacity-90">{t.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  Electronic Product Code (EPC / Tag ID) <span className="text-destructive">*</span>
                </Label>
                <div className="flex gap-2">
                  <Input
                    required
                    value={tagId}
                    onChange={(e) => setTagId(e.target.value)}
                    placeholder="e.g. TAG-2026-489201"
                    className="h-10 font-mono font-medium tracking-wide"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setTagId(generateId())}
                    className="h-10 px-3 shrink-0"
                    title="Generate random ID"
                  >
                    <RefreshCw className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div>
                <Label className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <Lock className="h-4 w-4 text-indigo-500" /> Memory Bank & Security Protocol
                </Label>
                <Select value={encryption} onValueChange={setEncryption}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="256-bit AES Cryptographic EPC Bank">256-bit AES Cryptographic EPC Bank</SelectItem>
                    <SelectItem value="Standard 96-bit ISO/IEC 18000-6C">Standard 96-bit ISO/IEC 18000-6C</SelectItem>
                    <SelectItem value="Locked User Memory + Password Access">Locked User Memory + Password Access</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-2">
                <Label className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  Operating Carrier Frequency & Standard Gain
                </Label>
                <Input
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value)}
                  className="h-10 font-mono text-sm"
                />
              </div>
            </CardContent>
          </Card>

          {/* Asset Allocation Card */}
          <Card className="border-border/60 shadow-sm transition-all hover:shadow-md">
            <CardHeader className="border-b bg-muted/20 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
                  <TreesIcon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Target Tree Asset & Mounting Protocol</CardTitle>
                  <CardDescription className="text-xs">Bind hardware transponder to registered forestry inventory</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-5 pt-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label className="mb-2 flex items-center justify-between text-sm font-medium">
                  <span>Select Target Tree Asset</span>
                  <span className="text-xs text-muted-foreground font-normal">
                    Showing top 30 un-bound or active trees
                  </span>
                </Label>
                <Select value={selectedTreeTagId} onValueChange={setSelectedTreeTagId}>
                  <SelectTrigger className="h-11 font-medium">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-80">
                    {trees.slice(0, 30).map((t) => (
                      <SelectItem key={t.tagId} value={t.tagId}>
                        <div className="flex items-center justify-between w-full pr-2">
                          <span className="font-semibold">{t.name}</span>
                          <span className="font-mono text-xs text-muted-foreground ml-2">[{t.tagId}]</span>
                          <span className="text-xs text-emerald-600 dark:text-emerald-400 ml-2">· {t.species.split(" ")[0]}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <Wrench className="h-4 w-4 text-emerald-600" /> Physical Mounting Method
                </Label>
                <Select value={mountingMethod} onValueChange={setMountingMethod}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Stainless Steel Bark Anchor (1.3m Breast Height)">Stainless Steel Bark Anchor (1.3m Breast Height)</SelectItem>
                    <SelectItem value="Epoxy Resin Core Injection (Heartwood Sealed)">Epoxy Resin Core Injection (Heartwood Sealed)</SelectItem>
                    <SelectItem value="Heavy Duty Weatherproof Cable Tie (Canopy Base)">Heavy Duty Weatherproof Cable Tie (Canopy Base)</SelectItem>
                    <SelectItem value="Anodized Aluminum Screw Bracket">Anodized Aluminum Screw Bracket</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <UserCheck className="h-4 w-4 text-emerald-600" /> Authorizing Field Officer
                </Label>
                <Select value={officer} onValueChange={setOfficer}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {users.map((u) => (
                      <SelectItem key={u.id} value={u.name}>
                        {u.name} <span className="text-xs text-muted-foreground">({u.role})</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-2">
                <Label className="mb-2 block text-sm font-medium">Field Binding & Calibration Verification Notes</Label>
                <Textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Record GPS accuracy checks, bark condition, transponder read test distance, or multi-tag redundancy details..."
                  className="resize-none"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Diagnostics & Binding Summary Column */}
        <div className="space-y-6 lg:col-span-5 xl:col-span-4">
          {/* Hardware Diagnostics Card */}
          <Card className="border-border/60 shadow-sm transition-all hover:shadow-md">
            <CardHeader className="border-b bg-muted/20 pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
                    <Activity className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-semibold">RF Telemetry & Diagnostics</CardTitle>
                    <CardDescription className="text-xs">Live Chainway hardware link</CardDescription>
                  </div>
                </div>
                <Badge variant="outline" className="text-emerald-600 border-emerald-500/30 bg-emerald-500/5 font-mono text-[10px]">
                  ONLINE
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="rounded-xl border border-border/80 bg-muted/30 p-3.5 space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">RSSI Return Strength:</span>
                  <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">{rssiSignal}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Carrier Modulation:</span>
                  <span className="font-mono text-foreground">PR-ASK / Miller-4</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Transponder Lifespan:</span>
                  <span className="font-medium text-foreground">Passive (15+ Years)</span>
                </div>
                <div className="flex items-center justify-between text-xs border-t pt-2 mt-1">
                  <span className="text-muted-foreground">Anti-Collision Protocol:</span>
                  <span className="font-medium text-emerald-600">Dynamic Q-Algorithm Active</span>
                </div>
              </div>

              <div className="bg-indigo-500/5 border border-indigo-500/20 rounded-xl p-3 text-xs text-indigo-950 dark:text-indigo-200 leading-relaxed">
                <div className="flex items-center gap-1.5 font-semibold text-indigo-800 dark:text-indigo-300 mb-1">
                  <ShieldCheck className="h-4 w-4" /> Cryptographic Binding Verified
                </div>
                Once bound, this EPC will be digitally signed by officer <strong>{officer}</strong> and permanently locked against unauthorized re-writes.
              </div>
            </CardContent>
          </Card>

          {/* Live Asset Binding Preview */}
          <Card className="border-border/60 shadow-sm overflow-hidden">
            <CardHeader className="border-b bg-muted/20 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Binding Record Summary</CardTitle>
                  <CardDescription className="text-xs">Previewing database ledger entry</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-3.5 text-sm">
              <div className="flex justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground text-xs">Transponder ID:</span>
                <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">{tagId}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground text-xs">Target Tree Asset:</span>
                <span className="font-medium text-right">{selectedTree?.name}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground text-xs">Species:</span>
                <span className="text-right text-muted-foreground text-xs">{selectedTree?.species}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground text-xs">Forest Division:</span>
                <span className="text-right font-medium text-xs truncate max-w-[180px]" title={treeRegion}>
                  {treeRegion}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-muted-foreground text-xs">Coordinates:</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {selectedTree?.lat.toFixed(4)}°N, {selectedTree?.lng.toFixed(4)}°E
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Actions Card */}
          <Card className="border-emerald-500/30 bg-gradient-to-b from-card to-emerald-500/5 shadow-md">
            <CardContent className="p-5 space-y-3">
              <Button
                type="submit"
                size="lg"
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-md transition-all h-11"
              >
                <ShieldCheck className="mr-2 h-4.5 w-4.5" />
                Confirm & Bind Transponder Tag
              </Button>
              <Button
                type="button"
                variant="outline"
                size="lg"
                asChild
                className="w-full h-10 hover:bg-muted"
              >
                <Link to="/tags">Cancel & Return to Inventory</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
