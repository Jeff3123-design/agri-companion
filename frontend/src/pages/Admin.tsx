import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart3, Download, Leaf, Search, ShieldCheck, Users, Eye, Activity } from "lucide-react";

interface FarmerRow {
  id: string;
  full_name: string | null;
  farm_location: string | null;
  contact_info: string | null;
  created_at: string | null;
  last_active_at: string | null;
  email?: string;
}

interface SessionRow {
  id: string;
  user_id: string;
  crop_type: string | null;
  variety_type: string | null;
  current_stage: string | null;
  accumulated_gdu: number | null;
  planting_date: string | null;
  status: string | null;
}

interface PhotoRow { user_id: string }
interface VisitRow { id: string; user_id: string | null; path: string; device_type: string | null; location_region: string | null; created_at: string }

const downloadCsv = (filename: string, headers: string[], rows: Array<Array<string | number>>) => {
  const escape = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
  const csv = [headers, ...rows].map((row) => row.map(escape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
};

const cropLabel = (crop: string | null) => {
  if (crop === "common_beans") return "Common Beans";
  if (crop === "green_grams") return "Green Grams";
  return "Maize";
};

export default function Admin() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [search, setSearch] = useState("");
  const [farmers, setFarmers] = useState<FarmerRow[]>([]);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [photos, setPhotos] = useState<PhotoRow[]>([]);
  const [visits, setVisits] = useState<VisitRow[]>([]);

  useEffect(() => {
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        navigate("/auth", { replace: true });
        return;
      }

      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", session.user.id)
        .single();

      if (profile?.role !== "admin") {
        navigate("/dashboard", { replace: true });
        return;
      }

      setAuthorized(true);
      await Promise.all([
        supabase.from("profiles").select("id, full_name, farm_location, contact_info, created_at, last_active_at").order("created_at", { ascending: false }),
        supabase.from("farming_sessions").select("id, user_id, crop_type, variety_type, current_stage, accumulated_gdu, planting_date, status"),
        supabase.from("crop_photos").select("user_id"),
        supabase.from("page_visits").select("id, user_id, path, device_type, location_region, created_at").order("created_at", { ascending: false }).limit(500),
      ]).then(([farmersResult, sessionsResult, photosResult, visitsResult]) => {
        setFarmers((farmersResult.data || []) as FarmerRow[]);
        setSessions((sessionsResult.data || []) as SessionRow[]);
        setPhotos((photosResult.data || []) as PhotoRow[]);
        setVisits((visitsResult.data || []) as VisitRow[]);
        setLoading(false);
      });
    };
    load();
  }, [navigate]);

  const photoCountByUser = useMemo(() => {
    const counts = new Map<string, number>();
    photos.forEach((photo) => counts.set(photo.user_id, (counts.get(photo.user_id) || 0) + 1));
    return counts;
  }, [photos]);

  const sessionCountByUser = useMemo(() => {
    const counts = new Map<string, number>();
    sessions.filter((row) => row.status === "active").forEach((row) => counts.set(row.user_id, (counts.get(row.user_id) || 0) + 1));
    return counts;
  }, [sessions]);

  const filteredFarmers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return farmers;
    return farmers.filter((farmer) =>
      [farmer.full_name, farmer.farm_location, farmer.contact_info, farmer.id]
        .some((value) => value?.toLowerCase().includes(term)),
    );
  }, [farmers, search]);

  const activeSessions = sessions.filter((row) => row.status === "active");
  const uniqueVisitUsers = new Set(visits.map((visit) => visit.user_id).filter(Boolean)).size;
  const today = new Date();
  const activeSince = (days: number) => visits.filter((visit) => today.getTime() - new Date(visit.created_at).getTime() <= days * 86400000);

  const cropCounts = activeSessions.reduce<Record<string, number>>((counts, row) => {
    const label = cropLabel(row.crop_type);
    counts[label] = (counts[label] || 0) + 1;
    return counts;
  }, {});

  const exportUsers = () => {
    downloadCsv(
      "farmbuddy-farmers.csv",
      ["Name", "Email", "Phone", "Location", "Registered", "Last Active", "Active Crops", "Photo Count"],
      filteredFarmers.map((farmer) => [
        farmer.full_name || "",
        farmer.email || "",
        farmer.contact_info || "",
        farmer.farm_location || "",
        farmer.created_at ? new Date(farmer.created_at).toISOString() : "",
        farmer.last_active_at ? new Date(farmer.last_active_at).toISOString() : "",
        sessionCountByUser.get(farmer.id) || 0,
        photoCountByUser.get(farmer.id) || 0,
      ]),
    );
  };

  const exportCrops = () => {
    downloadCsv(
      "farmbuddy-crop-stage-report.csv",
      ["Farmer ID", "Crop", "Variety", "Stage", "Accumulated GDU", "Planting Date", "Status"],
      sessions.map((row) => [
        row.user_id,
        cropLabel(row.crop_type),
        row.variety_type || "",
        row.current_stage || "",
        Number(row.accumulated_gdu || 0),
        row.planting_date || "",
        row.status || "",
      ]),
    );
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center"><Activity className="h-8 w-8 animate-pulse text-primary" /></div>;
  if (!authorized) return null;

  return (
    <div className="min-h-screen bg-background pb-20 md:pb-8 md:pt-20">
      <div className="container mx-auto max-w-7xl px-4 py-6">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="mb-2 flex items-center gap-2 text-primary"><ShieldCheck className="h-5 w-5" /><span className="text-sm font-semibold uppercase tracking-wider">Admin</span></div>
            <h1 className="text-3xl font-bold">Platform Analytics</h1>
            <p className="mt-1 text-muted-foreground">Monitor farmer activity, crop progression, and regional adoption.</p>
          </div>
          <Button variant="outline" onClick={exportUsers}><Download className="mr-2 h-4 w-4" />Export Users</Button>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card><CardContent className="pt-6"><Eye className="mb-2 h-5 w-5 text-primary"/><p className="text-sm text-muted-foreground">Page Visits</p><p className="text-2xl font-bold">{visits.length}</p></CardContent></Card>
          <Card><CardContent className="pt-6"><Users className="mb-2 h-5 w-5 text-primary"/><p className="text-sm text-muted-foreground">Unique Visitors</p><p className="text-2xl font-bold">{uniqueVisitUsers}</p></CardContent></Card>
          <Card><CardContent className="pt-6"><Activity className="mb-2 h-5 w-5 text-primary"/><p className="text-sm text-muted-foreground">DAU / WAU / MAU</p><p className="text-lg font-bold">{activeSince(1).length} / {activeSince(7).length} / {activeSince(30).length}</p></CardContent></Card>
          <Card><CardContent className="pt-6"><Users className="mb-2 h-5 w-5 text-primary"/><p className="text-sm text-muted-foreground">Registered Farmers</p><p className="text-2xl font-bold">{farmers.length}</p></CardContent></Card>
          <Card><CardContent className="pt-6"><Leaf className="mb-2 h-5 w-5 text-primary"/><p className="text-sm text-muted-foreground">Active Crops</p><p className="text-2xl font-bold">{activeSessions.length}</p></CardContent></Card>
        </div>

        <div className="mb-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Leaf className="h-5 w-5 text-primary" />Active Crops</CardTitle><CardDescription>Distribution by crop type</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              {Object.entries(cropCounts).map(([crop, count]) => <div key={crop} className="space-y-1"><div className="flex justify-between text-sm"><span>{crop}</span><strong>{count}</strong></div><div className="h-2 rounded-full bg-muted"><div className="h-2 rounded-full bg-primary" style={{ width: `${activeSessions.length ? (count / activeSessions.length) * 100 : 0}%` }} /></div></div>)}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5 text-primary" />Crop Stage Distribution</CardTitle><CardDescription>Current growth stage across active plots</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              {activeSessions.reduce<string[]>((stages, row) => { if (row.current_stage && !stages.includes(row.current_stage)) stages.push(row.current_stage); return stages; }, []).map((stage) => { const count = activeSessions.filter((row) => row.current_stage === stage).length; return <div key={stage} className="flex items-center justify-between rounded-lg bg-muted p-3"><span className="font-medium">{stage}</span><Badge>{count} active</Badge></div>; })}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div><CardTitle>Registered Farmers</CardTitle><CardDescription>Search by name, location, phone, or user ID</CardDescription></div>
            <div className="flex gap-2"><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search farmers" /></div><Button variant="outline" onClick={exportCrops}><Download className="mr-2 h-4 w-4" />Crop CSV</Button></div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Farmer</TableHead><TableHead>Location</TableHead><TableHead>Registered</TableHead><TableHead>Last Active</TableHead><TableHead>Active Crops</TableHead><TableHead>Photos</TableHead></TableRow></TableHeader>
              <TableBody>{filteredFarmers.map((farmer) => <TableRow key={farmer.id}><TableCell><p className="font-medium">{farmer.full_name || "Unnamed farmer"}</p><p className="text-xs text-muted-foreground">{farmer.contact_info || "No contact"}</p></TableCell><TableCell>{farmer.farm_location || "—"}</TableCell><TableCell>{farmer.created_at ? new Date(farmer.created_at).toLocaleDateString() : "—"}</TableCell><TableCell>{farmer.last_active_at ? new Date(farmer.last_active_at).toLocaleString() : "—"}</TableCell><TableCell><Badge variant="secondary">{sessionCountByUser.get(farmer.id) || 0}</Badge></TableCell><TableCell>{photoCountByUser.get(farmer.id) || 0}</TableCell></TableRow>)}</TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
