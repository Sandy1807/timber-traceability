import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Plus, Search, MapPin, Map, Navigation, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_app/masters")({
  head: () => ({ meta: [{ title: "Master Data Management" }] }),
  component: MastersPage,
});

interface LocationState {
  id: string;
  name: string;
  code: string;
  lgdCode: string;
  isActive: boolean;
}

interface LocationDistrict {
  id: string;
  name: string;
  code: string;
  lgdCode: string;
  stateId: string;
  isActive: boolean;
}

interface LocationAssignmentArea {
  id: string;
  name: string;
  type: string;
  stateId: string;
  districtId: string;
  parentId?: string | null;
}

function MastersPage() {
  const [activeTab, setActiveTab] = useState("states");
  const [searchQuery, setSearchQuery] = useState("");

  const [states, setStates] = useState<LocationState[]>([]);
  const [districts, setDistricts] = useState<LocationDistrict[]>([]);
  const [areas, setAreas] = useState<LocationAssignmentArea[]>([]);
  const [loading, setLoading] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [hierarchyData, setHierarchyData] = useState({
    stateName: "",
    stateCode: "",
    districtName: "",
    districtCode: "",
    divisionName: "",
    divisionType: "FOREST_DIVISION",
  });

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

  const fetchStates = async () => {
    setLoading(true);
    try {
      const extRes = await fetch(`${API_BASE_URL}/api/locations/states`, {
        headers: { "Authorization": `Bearer ${getAuthToken()}` }
      });
      if (extRes.ok) {
        const data = await extRes.json();
        if (data?.success) setStates(data.data || []);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load States");
    } finally {
      setLoading(false);
    }
  };

  const fetchDistricts = async () => {
    setLoading(true);
    try {
      const extRes = await fetch(`${API_BASE_URL}/api/locations/districts`, {
        headers: { "Authorization": `Bearer ${getAuthToken()}` }
      });
      if (extRes.ok) {
        const data = await extRes.json();
        if (data?.success) setDistricts(data.data || []);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load Districts");
    } finally {
      setLoading(false);
    }
  };

  const fetchAreas = async () => {
    setLoading(true);
    try {
      const extRes = await fetch(`${API_BASE_URL}/api/locations/assignment-areas`, {
        headers: { "Authorization": `Bearer ${getAuthToken()}` }
      });
      if (extRes.ok) {
        const data = await extRes.json();
        if (data?.success) setAreas(data.data || []);
      }
    } catch (err) {
      console.error(err);
      toast.error("Failed to load Assignment Areas");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === "states") fetchStates();
    if (activeTab === "districts") fetchDistricts();
    if (activeTab === "areas") fetchAreas();
  }, [activeTab]);

  const filteredStates = states.filter(s =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.code.toLowerCase().includes(searchQuery.toLowerCase())
  );
  console.log("Filtered States:", filteredStates);
  const filteredDistricts = districts.filter(d =>
    d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    d.code.toLowerCase().includes(searchQuery.toLowerCase())
  );
  console.log("Filtered Districts:", filteredDistricts);

  const filteredAreas = areas.filter(a =>
    a.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    a.type.toLowerCase().includes(searchQuery.toLowerCase())
  );
  console.log("Filtered Areas:", filteredAreas);

  const handleAddHierarchy = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!hierarchyData.stateName) return toast.error("State Name is required");
    if (!hierarchyData.districtName) return toast.error("District Name is required");
    if (!hierarchyData.divisionName) return toast.error("Division Name is required");

    setIsSaving(true);
    try {
      const headers = {
        "Authorization": `Bearer ${getAuthToken()}`,
        "Content-Type": "application/json"
      };

      // 1. Create State
      const statePayload = {
        name: hierarchyData.stateName,
        code: hierarchyData.stateCode || hierarchyData.stateName.substring(0, 2).toUpperCase(),
        lgdCode: "00",
        isActive: true,
      };
      
      const stateRes = await fetch(`${API_BASE_URL}/api/locations/states`, {
        method: "POST",
        headers,
        body: JSON.stringify(statePayload)
      });
      
      if (!stateRes.ok) throw new Error("Failed to create State");
      const stateData = await stateRes.json();
      const stateId = stateData?.data?.id || stateData?.id;
      if (!stateId) throw new Error("State creation did not return an ID");

      // 2. Create District
      const districtPayload = {
        name: hierarchyData.districtName,
        code: hierarchyData.districtCode || hierarchyData.districtName.substring(0, 3).toUpperCase(),
        lgdCode: "000",
        stateId: stateId,
        isActive: true,
      };

      const districtRes = await fetch(`${API_BASE_URL}/api/locations/districts`, {
        method: "POST",
        headers,
        body: JSON.stringify(districtPayload)
      });
      
      if (!districtRes.ok) throw new Error("Failed to create District");
      const districtData = await districtRes.json();
      const districtId = districtData?.data?.id || districtData?.id;
      if (!districtId) throw new Error("District creation did not return an ID");

      // 3. Create Division
      const divisionPayload = {
        name: hierarchyData.divisionName,
        type: hierarchyData.divisionType,
        stateId: stateId,
        districtId: districtId,
      };

      const divisionRes = await fetch(`${API_BASE_URL}/api/locations/assignment-areas`, {
        method: "POST",
        headers,
        body: JSON.stringify(divisionPayload)
      });
      
      if (!divisionRes.ok) throw new Error("Failed to create Division/Assignment Area");

      toast.success("Location Hierarchy successfully created!");
      setIsDialogOpen(false);
      setHierarchyData({
        stateName: "",
        stateCode: "",
        districtName: "",
        districtCode: "",
        divisionName: "",
        divisionType: "FOREST_DIVISION",
      });
      
      // Refresh all tabs
      fetchStates();
      fetchDistricts();
      fetchAreas();
    } catch (err: any) {
      console.error(err);
      toast.error(`Error: ${err.message || "An error occurred while creating hierarchy"}`);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <PageHeader
        title="Master Data Management"
        description="Manage system-wide structural data like States, Districts, and Assignment Areas."
        action={
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm font-medium transition-all">
                <Plus className="mr-1.5 h-4 w-4" />
                Add New Record
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[600px] overflow-hidden p-0 rounded-2xl flex flex-col max-h-[90vh]">
              <DialogHeader className="p-6 bg-gradient-to-br from-emerald-500/10 to-teal-500/5 border-b border-border/40 pb-4 shrink-0">
                <DialogTitle className="text-xl font-bold flex items-center gap-2">
                  <Map className="h-5 w-5 text-emerald-600" />
                  Add Location Hierarchy
                </DialogTitle>
                <DialogDescription>
                  Create a full geographical assignment path. A State, District, and Assignment Area will be created in sequence and linked automatically.
                </DialogDescription>
              </DialogHeader>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-muted/10">
                <form id="hierarchy-form" onSubmit={handleAddHierarchy} className="space-y-0 relative">
                  
                  {/* Step 1: State */}
                  <div className="relative pl-10 pb-8 border-l-2 border-emerald-500/30 ml-4">
                    <span className="absolute -left-[17px] top-0 flex items-center justify-center h-8 w-8 rounded-full border-4 border-background bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-bold text-xs shadow-sm ring-1 ring-emerald-500/30">
                      1
                    </span>
                    <div className="-mt-1.5 mb-3">
                      <h3 className="text-sm font-extrabold text-foreground tracking-tight">State Administration</h3>
                      <p className="text-[10px] font-medium text-muted-foreground">Top-level regional boundary</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4 bg-background p-4 rounded-xl border border-border/50 shadow-sm">
                      <div className="space-y-2">
                        <Label htmlFor="stateName" className="text-xs font-semibold">State Name <span className="text-rose-500">*</span></Label>
                        <Input id="stateName" value={hierarchyData.stateName} onChange={(e) => setHierarchyData({ ...hierarchyData, stateName: e.target.value })} placeholder="e.g. Uttarakhand" required className="h-9 text-xs bg-muted/30" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="stateCode" className="text-xs font-semibold">State Code <span className="text-muted-foreground font-normal">(Optional)</span></Label>
                        <Input id="stateCode" value={hierarchyData.stateCode} onChange={(e) => setHierarchyData({ ...hierarchyData, stateCode: e.target.value })} placeholder="e.g. UK" className="h-9 text-xs bg-muted/30" />
                      </div>
                    </div>
                  </div>

                  {/* Step 2: District */}
                  <div className="relative pl-10 pb-8 border-l-2 border-emerald-500/30 ml-4">
                    <span className="absolute -left-[17px] top-0 flex items-center justify-center h-8 w-8 rounded-full border-4 border-background bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-400 font-bold text-xs shadow-sm ring-1 ring-teal-500/30">
                      2
                    </span>
                    <div className="-mt-1.5 mb-3">
                      <h3 className="text-sm font-extrabold text-foreground tracking-tight">District Zone</h3>
                      <p className="text-[10px] font-medium text-muted-foreground">Secondary operational sector</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4 bg-background p-4 rounded-xl border border-border/50 shadow-sm">
                      <div className="space-y-2">
                        <Label htmlFor="districtName" className="text-xs font-semibold">District Name <span className="text-rose-500">*</span></Label>
                        <Input id="districtName" value={hierarchyData.districtName} onChange={(e) => setHierarchyData({ ...hierarchyData, districtName: e.target.value })} placeholder="e.g. Dehradun" required className="h-9 text-xs bg-muted/30" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="districtCode" className="text-xs font-semibold">District Code <span className="text-muted-foreground font-normal">(Optional)</span></Label>
                        <Input id="districtCode" value={hierarchyData.districtCode} onChange={(e) => setHierarchyData({ ...hierarchyData, districtCode: e.target.value })} placeholder="e.g. DDN" className="h-9 text-xs bg-muted/30" />
                      </div>
                    </div>
                  </div>

                  {/* Step 3: Assignment Area */}
                  <div className="relative pl-10 pb-2 ml-4 border-l-2 border-transparent">
                    <span className="absolute -left-[17px] top-0 flex items-center justify-center h-8 w-8 rounded-full border-4 border-background bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400 font-bold text-xs shadow-sm ring-1 ring-blue-500/30">
                      3
                    </span>
                    <div className="-mt-1.5 mb-3">
                      <h3 className="text-sm font-extrabold text-foreground tracking-tight">Assignment Area</h3>
                      <p className="text-[10px] font-medium text-muted-foreground">Specific operational division or reserve</p>
                    </div>
                    <div className="grid grid-cols-2 gap-4 bg-background p-4 rounded-xl border border-border/50 shadow-sm">
                      <div className="space-y-2">
                        <Label htmlFor="divisionName" className="text-xs font-semibold">Division Name <span className="text-rose-500">*</span></Label>
                        <Input id="divisionName" value={hierarchyData.divisionName} onChange={(e) => setHierarchyData({ ...hierarchyData, divisionName: e.target.value })} placeholder="e.g. Doon Valley Forest" required className="h-9 text-xs bg-muted/30" />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="type" className="text-xs font-semibold">Area Type</Label>
                        <Select value={hierarchyData.divisionType} onValueChange={(val) => setHierarchyData({ ...hierarchyData, divisionType: val })}>
                          <SelectTrigger className="h-9 text-xs bg-muted/30">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="FOREST_DIVISION">Forest Division</SelectItem>
                            <SelectItem value="FOREST_RANGE">Forest Range</SelectItem>
                            <SelectItem value="TIGER_RESERVE">Tiger Reserve</SelectItem>
                            <SelectItem value="WILDLIFE_SANCTUARY">Wildlife Sanctuary</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  </div>
                </form>
              </div>
              <DialogFooter className="p-6 pt-4 border-t border-border/40 bg-muted/10 shrink-0">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} disabled={isSaving}>Cancel</Button>
                <Button type="submit" form="hierarchy-form" className="bg-emerald-600 hover:bg-emerald-700 text-white min-w-[140px]" disabled={isSaving}>
                  {isSaving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...</> : "Save Hierarchy"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />

      <Card className="glass-card shadow-sm border-border/80 p-1">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-3 border-b border-border/40 bg-muted/20">
            <TabsList className="grid w-full sm:w-[400px] grid-cols-3 bg-muted/50 p-1">
              <TabsTrigger value="states" className="text-xs font-semibold data-[state=active]:bg-background data-[state=active]:shadow-sm">States</TabsTrigger>
              <TabsTrigger value="districts" className="text-xs font-semibold data-[state=active]:bg-background data-[state=active]:shadow-sm">Districts</TabsTrigger>
              <TabsTrigger value="areas" className="text-xs font-semibold data-[state=active]:bg-background data-[state=active]:shadow-sm">Divisions</TabsTrigger>
            </TabsList>

            <div className="relative w-full sm:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder={`Search ${activeTab}...`}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8.5 h-9 rounded-lg bg-background/90 text-xs font-medium"
              />
            </div>
          </div>

          <CardContent className="p-0">
            <TabsContent value="states" className="m-0 border-none outline-none">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow>
                      <TableHead className="font-semibold text-xs py-3 pl-4">State Name</TableHead>
                      <TableHead className="font-semibold text-xs py-3">Code</TableHead>
                      <TableHead className="font-semibold text-xs py-3">LGD Code</TableHead>
                      <TableHead className="font-semibold text-xs py-3 text-center">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto text-emerald-500" /></TableCell></TableRow>
                    ) : filteredStates.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No states found</TableCell></TableRow>
                    ) : (
                      filteredStates.map((s) => (
                        <TableRow key={s.id} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-4 font-medium text-sm">
                            <div className="flex items-center gap-2">
                              <Map className="h-4 w-4 text-emerald-600/70" />
                              {s.name}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs font-mono">{s.code}</TableCell>
                          <TableCell className="text-xs font-mono">{s.lgdCode}</TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className={s.isActive ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : "bg-muted text-muted-foreground"}>
                              {s.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="districts" className="m-0 border-none outline-none">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow>
                      <TableHead className="font-semibold text-xs py-3 pl-4">District Name</TableHead>
                      <TableHead className="font-semibold text-xs py-3">Code</TableHead>
                      <TableHead className="font-semibold text-xs py-3">State Ref</TableHead>
                      <TableHead className="font-semibold text-xs py-3 text-center">Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto text-emerald-500" /></TableCell></TableRow>
                    ) : filteredDistricts.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No districts found</TableCell></TableRow>
                    ) : (
                      filteredDistricts.map((d) => (
                        <TableRow key={d.id} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-4 font-medium text-sm">
                            <div className="flex items-center gap-2">
                              <MapPin className="h-4 w-4 text-amber-600/70" />
                              {d.name}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs font-mono">{d.code}</TableCell>
                          <TableCell className="text-xs text-muted-foreground truncate max-w-[150px]">{d.stateId}</TableCell>
                          <TableCell className="text-center">
                            <Badge variant="outline" className={d.isActive ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20" : "bg-muted text-muted-foreground"}>
                              {d.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>

            <TabsContent value="areas" className="m-0 border-none outline-none">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/30">
                    <TableRow>
                      <TableHead className="font-semibold text-xs py-3 pl-4">Assignment Area Name</TableHead>
                      <TableHead className="font-semibold text-xs py-3">Type</TableHead>
                      <TableHead className="font-semibold text-xs py-3">District / State Ref</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow><TableCell colSpan={3} className="text-center py-8"><Loader2 className="h-5 w-5 animate-spin mx-auto text-emerald-500" /></TableCell></TableRow>
                    ) : filteredAreas.length === 0 ? (
                      <TableRow><TableCell colSpan={3} className="text-center py-8 text-muted-foreground">No assignment areas found</TableCell></TableRow>
                    ) : (
                      filteredAreas.map((a) => (
                        <TableRow key={a.id} className="hover:bg-muted/50 transition-colors">
                          <TableCell className="pl-4 font-medium text-sm">
                            <div className="flex items-center gap-2">
                              <Navigation className="h-4 w-4 text-indigo-600/70" />
                              {a.name}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="bg-primary/5 text-[10px]">
                              {a.type.replace(/_/g, " ")}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            <div className="truncate max-w-[200px]" title={`State: ${a.stateId} | District: ${a.districtId}`}>
                              {a.districtId || a.stateId}
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </TabsContent>
          </CardContent>
        </Tabs>
      </Card>
    </div>
  );
}
