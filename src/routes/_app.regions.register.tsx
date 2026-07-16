import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { PageHeader, StatusBadge } from "@/components/app-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { addRegion, regions, users } from "@/lib/mock/data";
import { useState, useMemo } from "react";
import { toast } from "sonner";
import { LeafletMap } from "@/components/leaflet-map";
import { 
  ArrowLeft, 
  MapPin, 
  ShieldCheck, 
  Trees, 
  Compass, 
  Sparkles, 
  UserCheck, 
  CheckCircle2, 
  Globe, 
  Building2, 
  Droplets, 
  Mountain
} from "lucide-react";

export const Route = createFileRoute("/_app/regions/register")({
  head: () => ({ meta: [{ title: "Create Forest Region — Timber Traceability" }] }),
  component: Page,
});

const PRESET_LOCATIONS = [
  { label: "Valley of Flowers Buffer", lat: 30.7280, lng: 79.5840, defaultArea: 3200 },
  { label: "Nanda Devi Sanctuary Zone", lat: 30.4167, lng: 79.9167, defaultArea: 4800 },
  { label: "Shivalik Elephant Corridor", lat: 30.1200, lng: 78.3100, defaultArea: 2500 },
  { label: "Askot Musk Deer Reserve", lat: 29.7800, lng: 80.3500, defaultArea: 3600 },
  { label: "Kumaon Sub-Alpine Range", lat: 29.6200, lng: 79.8200, defaultArea: 1800 },
];

const TERRAINS = [
  "Mountainous / High Alpine Ridge",
  "Foothills / Terai Deciduous Buffer",
  "Dense Moist Temperate Forest",
  "Dry Thorn & Scrub Forest Range",
  "Riverine Valley & Riparian Corridor",
];

function Page() {
  const nav = useNavigate();
  const nextId = `REG-${String(regions.length + 1).padStart(3, "0")}`;

  const [name, setName] = useState("");
  const [divisionCode, setDivisionCode] = useState("National Reserve Forest (NRF)");
  const [officer, setOfficer] = useState(
    users.find((u) => u.role === "Forest Officer")?.name || "Amit Rawat"
  );
  const [status, setStatus] = useState<"Active" | "Restricted" | "Protected">("Active");
  const [area, setArea] = useState<number>(2400);
  const [terrain, setTerrain] = useState(TERRAINS[0]);
  const [soil, setSoil] = useState("Alluvial & Mountain Loamy Soil");
  const [rainfall, setRainfall] = useState("1,400 – 2,200 mm/year");
  const [centerLat, setCenterLat] = useState<number>(30.3165);
  const [centerLng, setCenterLng] = useState<number>(78.0322);
  const [notes, setNotes] = useState("");

  const officersList = useMemo(() => {
    return users.filter((u) => u.role === "Forest Officer" || u.role === "Super Admin" || u.role === "Forest Administrator");
  }, []);

  const previewBounds = useMemo<[number, number][]>(() => {
    // Dynamically scale bounding box based on area (in ha)
    const d = Math.max(0.15, Math.min(0.65, Math.sqrt(area / 10000)));
    return [
      [centerLat + d, centerLng - d],
      [centerLat + d, centerLng + d],
      [centerLat - d, centerLng + d],
      [centerLat - d, centerLng - d],
    ];
  }, [centerLat, centerLng, area]);

  const previewRegion = useMemo(() => ({
    id: nextId,
    name: name || "New Forest Region",
    officer: officer,
    area: area,
    status: status,
    center: [centerLat, centerLng] as [number, number],
    bounds: previewBounds,
  }), [nextId, name, officer, area, status, centerLat, centerLng, previewBounds]);

  const handleApplyPreset = (preset: typeof PRESET_LOCATIONS[0]) => {
    setCenterLat(preset.lat);
    setCenterLng(preset.lng);
    setArea(preset.defaultArea);
    toast.info(`Preset applied: ${preset.label}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a valid Forest Region name.");
      return;
    }

    addRegion({
      name: `${name.trim()} (${divisionCode.split(" ")[0]})`,
      officer,
      area: Number(area) || 1500,
      status,
      center: [centerLat, centerLng],
    });

    toast.success(`Successfully established region ${nextId} — ${name}`);
    nav({ to: "/regions" });
  };

  return (
    <div className="space-y-6 pb-12 animate-in fade-in duration-300">
      <PageHeader
        title="Establish Forest Region"
        description="Configure territorial boundaries, assign administrative oversight, and register GIS perimeter zones."
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" asChild className="hover:bg-muted/80">
              <Link to="/regions">
                <ArrowLeft className="mr-1.5 h-4 w-4" />
                Back to Regions
              </Link>
            </Button>
            <StatusBadge status={status} />
          </div>
        }
      />

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-12">
        {/* Left / Main Configuration Column */}
        <div className="space-y-6 lg:col-span-7 xl:col-span-8">
          <Card className="border-border/60 shadow-sm transition-all hover:shadow-md">
            <CardHeader className="border-b bg-muted/20 pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
                    <Building2 className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-semibold">Territorial & Administrative Details</CardTitle>
                    <CardDescription className="text-xs">Primary identification and officer allocation</CardDescription>
                  </div>
                </div>
                <Badge variant="outline" className="font-mono text-xs bg-background/80">
                  {nextId}
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="grid gap-5 pt-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  Region Name <span className="text-destructive">*</span>
                </Label>
                <Input
                  required
                  placeholder="e.g. Kedarnath Wildlife Sanctuary Division"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 text-base font-medium shadow-sm"
                />
              </div>

              <div>
                <Label className="mb-2 block text-sm font-medium">Division & Zone Category</Label>
                <Select value={divisionCode} onValueChange={setDivisionCode}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="National Reserve Forest (NRF)">National Reserve Forest (NRF)</SelectItem>
                    <SelectItem value="Protected Forest Zone (PFZ)">Protected Forest Zone (PFZ)</SelectItem>
                    <SelectItem value="Tiger & Wildlife Sanctuary (TWS)">Tiger & Wildlife Sanctuary (TWS)</SelectItem>
                    <SelectItem value="Social Forestry & Buffer Division (SFD)">Social Forestry Division (SFD)</SelectItem>
                    <SelectItem value="Eco-Sensitive Restoration Zone (ESZ)">Eco-Sensitive Restoration Zone (ESZ)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                  Assigned Forest Officer
                </Label>
                <Select value={officer} onValueChange={setOfficer}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {officersList.map((u) => (
                      <SelectItem key={u.id} value={u.name}>
                        {u.name} <span className="text-xs text-muted-foreground">({u.role})</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="sm:col-span-2">
                <Label className="mb-2.5 block text-sm font-medium">Operational Status & Compliance Shield</Label>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    {
                      value: "Active",
                      title: "Active Zone",
                      desc: "Routine patrol, tag inventory & active logging permitted.",
                      color: "border-emerald-500/50 bg-emerald-500/5 text-emerald-700 dark:text-emerald-300",
                    },
                    {
                      value: "Restricted",
                      title: "Restricted Access",
                      desc: "Strict permit required. Timber transport strictly monitored.",
                      color: "border-amber-500/50 bg-amber-500/5 text-amber-700 dark:text-amber-300",
                    },
                    {
                      value: "Protected",
                      title: "Protected Reserve",
                      desc: "Zero commercial harvest. Pure conservation & bio-monitoring.",
                      color: "border-blue-500/50 bg-blue-500/5 text-blue-700 dark:text-blue-300",
                    },
                  ].map((s) => (
                    <div
                      key={s.value}
                      onClick={() => setStatus(s.value as any)}
                      className={`cursor-pointer rounded-xl border p-3.5 transition-all ${
                        status === s.value
                          ? `${s.color} ring-2 ring-emerald-500/40 shadow-sm font-medium`
                          : "border-border bg-card hover:bg-muted/40 text-muted-foreground"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-semibold">{s.title}</span>
                        {status === s.value && <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />}
                      </div>
                      <p className="text-[11px] leading-relaxed opacity-90">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-sm font-medium">Total Geographical Area (Hectares)</Label>
                  <span className="font-mono text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {area.toLocaleString()} ha ({((area * 2.47105) / 1000).toFixed(1)}k acres)
                  </span>
                </div>
                <Input
                  type="number"
                  min={100}
                  step={50}
                  value={area}
                  onChange={(e) => setArea(Number(e.target.value))}
                  className="h-10 font-mono"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[800, 1500, 2400, 3600, 5000, 8500].map((presetArea) => (
                    <Button
                      key={presetArea}
                      type="button"
                      size="sm"
                      variant={area === presetArea ? "default" : "outline"}
                      onClick={() => setArea(presetArea)}
                      className="h-7 text-xs px-2.5"
                    >
                      {presetArea.toLocaleString()} ha
                    </Button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Ecological Attributes Card */}
          <Card className="border-border/60 shadow-sm transition-all hover:shadow-md">
            <CardHeader className="border-b bg-muted/20 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-500/10 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400">
                  <Trees className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold">Ecological & Environmental Profile</CardTitle>
                  <CardDescription className="text-xs">Soil composition, climatic metrics, and topographical range</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-5 pt-5 sm:grid-cols-2">
              <div>
                <Label className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <Mountain className="h-4 w-4 text-teal-600" /> Topography & Terrain
                </Label>
                <Select value={terrain} onValueChange={setTerrain}>
                  <SelectTrigger className="h-10">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TERRAINS.map((t) => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="mb-2 flex items-center gap-1.5 text-sm font-medium">
                  <Droplets className="h-4 w-4 text-blue-500" /> Annual Precipitation Range
                </Label>
                <Input
                  value={rainfall}
                  onChange={(e) => setRainfall(e.target.value)}
                  placeholder="e.g. 1,400 – 2,200 mm/year"
                  className="h-10"
                />
              </div>

              <div className="sm:col-span-2">
                <Label className="mb-2 block text-sm font-medium">Dominant Soil Classification</Label>
                <Input
                  value={soil}
                  onChange={(e) => setSoil(e.target.value)}
                  placeholder="e.g. Alluvial, Laterite, Mountain Loamy Soil"
                  className="h-10"
                />
              </div>

              <div className="sm:col-span-2">
                <Label className="mb-2 block text-sm font-medium">Conservation Notes & Strategic Directives</Label>
                <Textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Mention critical bio-diversity markers, anti-poaching patrol towers, or timber traceability checkpoints located in this division..."
                  className="resize-none"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right / GIS Spatial & Preview Column */}
        <div className="space-y-6 lg:col-span-5 xl:col-span-4">
          <Card className="border-border/60 shadow-sm transition-all hover:shadow-md overflow-hidden">
            <CardHeader className="border-b bg-muted/20 pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400">
                    <Globe className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-semibold">Spatial GIS Coordinates</CardTitle>
                    <CardDescription className="text-xs">Live perimeter preview</CardDescription>
                  </div>
                </div>
                <Badge variant="secondary" className="text-[10px] uppercase font-mono">
                  WGS-84
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="mb-1.5 block text-xs font-medium text-muted-foreground">Latitude (°N)</Label>
                  <Input
                    type="number"
                    step="0.0001"
                    value={centerLat}
                    onChange={(e) => setCenterLat(Number(e.target.value))}
                    className="h-9 font-mono text-sm"
                  />
                </div>
                <div>
                  <Label className="mb-1.5 block text-xs font-medium text-muted-foreground">Longitude (°E)</Label>
                  <Input
                    type="number"
                    step="0.0001"
                    value={centerLng}
                    onChange={(e) => setCenterLng(Number(e.target.value))}
                    className="h-9 font-mono text-sm"
                  />
                </div>
              </div>

              {/* Preset Quick Selectors */}
              <div className="space-y-2 pt-1">
                <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Quick GIS Presets (Uttarakhand Range)
                </Label>
                <div className="grid grid-cols-1 gap-1.5">
                  {PRESET_LOCATIONS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleApplyPreset(preset)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        centerLat === preset.lat && centerLng === preset.lng
                          ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300 font-medium"
                          : "border-border/60 bg-muted/30 hover:bg-muted text-foreground/80"
                      }`}
                    >
                      <span className="truncate">{preset.label}</span>
                      <span className="font-mono text-[10px] text-muted-foreground ml-2">
                        {preset.lat.toFixed(2)}, {preset.lng.toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Interactive Map Preview */}
              <div className="pt-2 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                    <Compass className="h-3.5 w-3.5 animate-spin-slow" />
                    Live Bounding Polygon Preview
                  </span>
                  <span className="font-mono text-[11px] text-muted-foreground">Zoom: 9x</span>
                </div>
                <div className="rounded-xl border border-border/80 shadow-inner overflow-hidden">
                  <LeafletMap
                    trees={[]}
                    regions={[previewRegion]}
                    center={[centerLat, centerLng]}
                    zoom={9}
                    height="240px"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground text-center pt-1">
                  The green boundary polygon updates dynamically as you adjust area or center coordinates.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Action Card */}
          <Card className="border-emerald-500/30 bg-gradient-to-b from-card to-emerald-500/5 shadow-md">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/20 dark:text-emerald-400">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-foreground">Ready for Registry Integration</h4>
                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                    Once established, officers can immediately assign RFID-tagged timber records to this forest division.
                  </p>
                </div>
              </div>

              <div className="pt-2 space-y-2.5">
                <Button
                  type="submit"
                  size="lg"
                  className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-medium shadow-md transition-all h-11"
                >
                  <ShieldCheck className="mr-2 h-4 w-4" />
                  Establish Forest Region
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  asChild
                  className="w-full h-10 hover:bg-muted"
                >
                  <Link to="/regions">Cancel & Return</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
