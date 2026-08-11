import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { format } from "date-fns";
import { AlertTriangle, Clock, ShieldAlert, BadgeAlert } from "lucide-react";
import { useState, useEffect } from "react";

export const Route = createFileRoute("/_app/notifications")({
  head: () => ({ meta: [{ title: "Notifications" }] }),
  component: Page,
});

const ICONS = {
  "Missing Tag": BadgeAlert,
  "Overdue Inspection": Clock,
  "Unauthorized Movement": ShieldAlert,
  "Compliance": AlertTriangle,
} as const;

function Page() {
  const [notifications, setNotifications] = useState<any[]>([]);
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

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/admin/notifications`, {
          headers: { "Authorization": `Bearer ${getAuthToken()}` }
        });
        if (res.ok) {
          const data = await res.json();
          setNotifications(Array.isArray(data) ? data : (data.notifications || data.data || []));
        } else {
          setNotifications([]);
        }
      } catch (err) {
        console.error("Failed to fetch notifications:", err);
        setNotifications([]);
      }
    };
    fetchNotifications();
  }, []);

  return (
    <div>
      <PageHeader title="Alerts & Notifications" description={`${notifications.filter((n) => !n.read).length} unread`} />
      <div className="space-y-3">
        {notifications.map((n) => {
          const Icon = ICONS[n.kind as keyof typeof ICONS] || AlertTriangle;
          return (
            <Card key={n.id} className={!n.read ? "border-primary/40" : undefined}>
              <CardContent className="flex items-start gap-3 p-4">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Icon className="h-5 w-5" /></div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-primary">{n.kind}</div>
                  <div className="text-sm">{n.message}</div>
                  <div className="text-xs text-muted-foreground">{n.at ? format(new Date(n.at), "PPp") : ""}</div>
                </div>
                {!n.read && <span className="mt-1 h-2 w-2 rounded-full bg-primary" />}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}