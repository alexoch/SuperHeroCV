import { useState, useEffect } from "react";
import { Page } from "../App";
import { projectId } from "../utils/supabase/info";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import {
  Coins,
  Plus,
  Briefcase,
  TrendingUp,
  Target,
  Calendar,
  Wifi,
} from "lucide-react";
import { ConnectionTest } from "./ConnectionTest";
import forestBackground from "figma:asset/361db553b72e5497a6985188e2d8f54574bc3e69.png";

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface DashboardProps {
  session: any;
  onNavigate: (page: Page) => void;
  onNavigateToApplications: () => void;
}

export function Dashboard({
  session,
  onNavigate,
  onNavigateToApplications,
}: DashboardProps) {
  const [profile, setProfile] = useState<any>(null);
  const [applications, setApplications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showConnectionTest, setShowConnectionTest] =
    useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const token = session?.access_token;

      if (!token) {
        console.error("No access token available");
        setLoading(false);
        return;
      }

      // Load profile
      const profileRes = await fetch(`${API_BASE}/profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!profileRes.ok) {
        console.error(
          "Profile fetch failed:",
          await profileRes.text(),
        );
        setLoading(false);
        return;
      }

      const profileData = await profileRes.json();
      setProfile(profileData);

      // Load applications
      const appsRes = await fetch(`${API_BASE}/applications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const appsData = await appsRes.json();
      setApplications(Array.isArray(appsData) ? appsData : []);
    } catch (error) {
      console.error("Dashboard load error:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="relative min-h-screen">
        {/* Background Image */}
        <div
          className="fixed inset-0 opacity-35 pointer-events-none z-0"
          style={{
            backgroundImage: `url(${forestBackground})`,
            backgroundSize: "cover",
            backgroundPosition: "center",
            backgroundRepeat: "no-repeat",
          }}
        />
        <div className="p-8 relative z-10">
          <div className="animate-pulse space-y-4 fade-in">
            <div className="h-8 bg-secondary/20 rounded w-1/4"></div>
            <div className="grid grid-cols-3 gap-6">
              <div className="h-32 bg-secondary/20 rounded"></div>
              <div className="h-32 bg-secondary/20 rounded"></div>
              <div className="h-32 bg-secondary/20 rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const totalApps = applications.length;
  const avgMatch =
    applications.length > 0
      ? Math.round(
          applications.reduce(
            (acc: number, app: any) =>
              acc + (app.matchPercentage || 75),
            0,
          ) / applications.length,
        )
      : 0;
  const upcomingInterviews = applications.filter(
    (app: any) =>
      app.status === "interview" && app.followUpDate,
  ).length;

  return (
    <div className="relative min-h-screen">
      {/* Background Image */}
      <div
        className="fixed inset-0 opacity-35 pointer-events-none z-0"
        style={{
          backgroundImage: `url(${forestBackground})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat",
        }}
      />
      <div className="p-8 fade-in relative z-10">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="page-title mb-2 text-2xl font-bold">
              Welcome back, {profile?.name || "User"}!
            </h1>
            <p className="page-subtitle">
              Here's your job search overview
            </p>
          </div>

          <div className="flex items-center gap-4">
            <button
              onClick={() => onNavigate("tokens")}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary to-secondary text-primary-foreground rounded-lg hover:shadow-[0_0_20px_rgba(255,215,0,0.5)] transition-all"
            >
              <Coins className="size-5" />
              <span>{profile?.tokens || 0} Tokens</span>
            </button>

            <Button onClick={onNavigateToApplications}>
              <Plus className="size-4 mr-2" />
              New Application
            </Button>
          </div>
        </div>

        {/* Connection Test */}
        {showConnectionTest && (
          <div className="mb-8">
            <ConnectionTest session={session} />
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="p-6 border-2 border-border">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-secondary/20 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(0,212,255,0.3)]">
                <Briefcase className="size-6 text-secondary" />
              </div>
              <TrendingUp className="size-5 text-secondary" />
            </div>
            <h3 className="text-foreground text-2xl font-bold">
              {totalApps}
            </h3>
            <p className="text-foreground/60">
              Total Applications
            </p>
          </Card>

          <Card className="p-6 border-2 border-border">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-primary/20 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(255,215,0,0.3)]">
                <Target className="size-6 text-primary" />
              </div>
              <TrendingUp className="size-5 text-primary" />
            </div>
            <h3 className="text-foreground text-2xl font-bold">
              {avgMatch}%
            </h3>
            <p className="text-foreground/60">Avg Match Rate</p>
          </Card>

          <Card className="p-6 border-2 border-border">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-accent/20 rounded-lg flex items-center justify-center shadow-[0_0_15px_rgba(107,154,255,0.3)]">
                <Calendar className="size-6 text-accent" />
              </div>
              <TrendingUp className="size-5 text-accent" />
            </div>
            <h3 className="text-foreground text-2xl font-bold">
              {upcomingInterviews}
            </h3>
            <p className="text-foreground/60">
              Upcoming Interviews
            </p>
          </Card>
        </div>

        {/* Recent Applications */}
        <Card className="overflow-hidden border-2 border-border">
          <div className="p-6 border-b-2 border-secondary flex justify-between items-center">
            <h2 className="text-foreground font-bold text-lg">
              Recent Applications
            </h2>
            <Button
              variant="ghost"
              onClick={() => onNavigate("applications")}
            >
              View All
            </Button>
          </div>

          {applications.length === 0 ? (
            <div className="p-12 text-center">
              <Briefcase className="size-12 text-foreground/30 mx-auto mb-4" />
              <h3 className="text-foreground mb-2 font-bold">
                No applications yet
              </h3>
              <p className="text-foreground/60 mb-6">
                Start your job search journey by adding your
                first application
              </p>
              <Button onClick={onNavigateToApplications}>
                <Plus className="size-4 mr-2" />
                Create First Application
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-secondary/10 border-b-2 border-secondary">
                  <tr>
                    <th className="px-6 py-3 text-left text-secondary font-semibold">
                      Company
                    </th>
                    <th className="px-6 py-3 text-left text-secondary font-semibold">
                      Position
                    </th>
                    <th className="px-6 py-3 text-left text-secondary font-semibold">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-secondary font-semibold">
                      Date
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-secondary/20">
                  {applications.slice(0, 5).map((app: any) => (
                    <tr
                      key={app.id}
                      className="hover:bg-secondary/5 transition-colors"
                    >
                      <td className="px-6 py-4 text-foreground">
                        {app.company}
                      </td>
                      <td className="px-6 py-4 text-foreground/80">
                        {app.title}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex px-2 py-1 rounded-full text-xs font-semibold ${
                            app.status === "interview"
                              ? "bg-accent/20 text-accent shadow-[0_0_10px_rgba(107,154,255,0.3)]"
                              : app.status === "offer"
                                ? "bg-primary/20 text-primary shadow-[0_0_10px_rgba(255,215,0,0.3)]"
                                : app.status === "rejected"
                                  ? "bg-destructive/20 text-destructive shadow-[0_0_10px_rgba(255,0,110,0.3)]"
                                  : "bg-secondary/20 text-secondary shadow-[0_0_10px_rgba(0,212,255,0.3)]"
                          }`}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-foreground/60">
                        {new Date(
                          app.appliedDate,
                        ).toLocaleDateString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}