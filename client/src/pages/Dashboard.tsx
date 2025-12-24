import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useLocation } from "wouter";
import {
  Bot,
  Workflow,
  Layers,
  Activity,
  DollarSign,
  Zap,
  Plus,
  ArrowRight,
  TrendingUp,
  Clock
} from "lucide-react";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { data: workspace, isLoading: workspaceLoading } = trpc.workspace.getPersonal.useQuery();
  const { data: stats, isLoading: statsLoading } = trpc.workspace.getStats.useQuery(
    { workspaceId: workspace?.id ?? 0 },
    { enabled: !!workspace?.id }
  );
  const { data: recentRuns } = trpc.app.getRuns.useQuery(
    { workspaceId: workspace?.id ?? 0, limit: 5 },
    { enabled: !!workspace?.id }
  );
  const { data: apps } = trpc.app.list.useQuery(
    { workspaceId: workspace?.id ?? 0 },
    { enabled: !!workspace?.id }
  );
  const { data: workflows } = trpc.workflow.list.useQuery(
    { workspaceId: workspace?.id ?? 0 },
    { enabled: !!workspace?.id }
  );

  const isLoading = workspaceLoading || statsLoading;

  return (
    <DashboardLayout>
      <div className="space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <p className="text-muted-foreground">
              Welcome to your CogFlow workspace
            </p>
          </div>
          <div className="flex gap-3">
            <Button onClick={() => setLocation("/apps/new")}>
              <Plus className="w-4 h-4 mr-2" />
              New App
            </Button>
            <Button variant="outline" onClick={() => setLocation("/workflows/new")}>
              <Plus className="w-4 h-4 mr-2" />
              New Workflow
            </Button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <StatsCard
            title="Total Apps"
            value={stats?.apps ?? 0}
            icon={<Bot className="w-4 h-4" />}
            loading={isLoading}
          />
          <StatsCard
            title="Workflows"
            value={stats?.workflows ?? 0}
            icon={<Workflow className="w-4 h-4" />}
            loading={isLoading}
          />
          <StatsCard
            title="Total Runs"
            value={stats?.totalRuns ?? 0}
            icon={<Activity className="w-4 h-4" />}
            loading={isLoading}
          />
          <StatsCard
            title="Total Cost"
            value={`$${(stats?.totalCost ?? 0).toFixed(4)}`}
            icon={<DollarSign className="w-4 h-4" />}
            loading={isLoading}
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Recent Apps */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">Your Apps</CardTitle>
                <CardDescription>Recently created AI applications</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setLocation("/apps")}>
                View All
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </CardHeader>
            <CardContent>
              {!apps || apps.length === 0 ? (
                <EmptyState
                  icon={<Bot className="w-8 h-8" />}
                  title="No apps yet"
                  description="Create your first AI app to get started"
                  action={
                    <Button size="sm" onClick={() => setLocation("/apps/new")}>
                      <Plus className="w-4 h-4 mr-2" />
                      Create App
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {apps.slice(0, 4).map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-accent/50 cursor-pointer transition-colors"
                      onClick={() => setLocation(`/apps/${app.id}/run`)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                          <span className="text-lg">{app.icon || "🤖"}</span>
                        </div>
                        <div>
                          <p className="font-medium">{app.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {app.runCount} runs
                          </p>
                        </div>
                      </div>
                      <Zap className="w-4 h-4 text-muted-foreground" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Workflows */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">Your Workflows</CardTitle>
                <CardDescription>Automated AI pipelines</CardDescription>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setLocation("/workflows")}>
                View All
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </CardHeader>
            <CardContent>
              {!workflows || workflows.length === 0 ? (
                <EmptyState
                  icon={<Workflow className="w-8 h-8" />}
                  title="No workflows yet"
                  description="Create automated AI pipelines"
                  action={
                    <Button size="sm" onClick={() => setLocation("/workflows/new")}>
                      <Plus className="w-4 h-4 mr-2" />
                      Create Workflow
                    </Button>
                  }
                />
              ) : (
                <div className="space-y-3">
                  {workflows.slice(0, 4).map((workflow) => (
                    <div
                      key={workflow.id}
                      className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-accent/50 cursor-pointer transition-colors"
                      onClick={() => setLocation(`/workflows/${workflow.id}/edit`)}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-purple-500/10 flex items-center justify-center">
                          <span className="text-lg">{workflow.icon || "⚡"}</span>
                        </div>
                        <div>
                          <p className="font-medium">{workflow.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {workflow.nodes?.length || 0} nodes
                          </p>
                        </div>
                      </div>
                      <Workflow className="w-4 h-4 text-muted-foreground" />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Recent Activity</CardTitle>
            <CardDescription>Latest app executions</CardDescription>
          </CardHeader>
          <CardContent>
            {!recentRuns || recentRuns.length === 0 ? (
              <EmptyState
                icon={<Activity className="w-8 h-8" />}
                title="No activity yet"
                description="Run an app to see activity here"
              />
            ) : (
              <div className="space-y-3">
                {recentRuns.map((run) => (
                  <div
                    key={run.id}
                    className="flex items-center justify-between p-3 rounded-lg border border-border"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-2 h-2 rounded-full ${
                        run.status === "completed" ? "bg-green-500" :
                        run.status === "failed" ? "bg-red-500" :
                        run.status === "running" ? "bg-yellow-500 animate-pulse" :
                        "bg-gray-500"
                      }`} />
                      <div>
                        <p className="font-medium">App #{run.appId}</p>
                        <p className="text-sm text-muted-foreground">
                          {run.status} • {run.tokensUsed || 0} tokens
                        </p>
                      </div>
                    </div>
                    <div className="text-right text-sm text-muted-foreground">
                      <div className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {run.durationMs ? `${run.durationMs}ms` : "-"}
                      </div>
                      <div>${parseFloat(run.costUsd?.toString() || "0").toFixed(6)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="grid gap-4 md:grid-cols-3">
          <QuickActionCard
            title="Browse App Store"
            description="Discover pre-built AI applications"
            icon={<Layers className="w-5 h-5" />}
            onClick={() => setLocation("/store")}
          />
          <QuickActionCard
            title="Configure Providers"
            description="Connect your AI API keys"
            icon={<Zap className="w-5 h-5" />}
            onClick={() => setLocation("/providers")}
          />
          <QuickActionCard
            title="View Telemetry"
            description="Monitor system health and patterns"
            icon={<TrendingUp className="w-5 h-5" />}
            onClick={() => setLocation("/telemetry")}
          />
        </div>
      </div>
    </DashboardLayout>
  );
}

function StatsCard({ title, value, icon, loading }: { title: string; value: string | number; icon: React.ReactNode; loading?: boolean }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <div className="text-muted-foreground">{icon}</div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <Skeleton className="h-8 w-24" />
        ) : (
          <div className="text-2xl font-bold">{value}</div>
        )}
      </CardContent>
    </Card>
  );
}

function EmptyState({ icon, title, description, action }: { icon: React.ReactNode; title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center">
      <div className="text-muted-foreground mb-3">{icon}</div>
      <p className="font-medium mb-1">{title}</p>
      <p className="text-sm text-muted-foreground mb-4">{description}</p>
      {action}
    </div>
  );
}

function QuickActionCard({ title, description, icon, onClick }: { title: string; description: string; icon: React.ReactNode; onClick: () => void }) {
  return (
    <Card className="cursor-pointer hover:border-primary/50 transition-colors" onClick={onClick}>
      <CardContent className="pt-6">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            {icon}
          </div>
          <div>
            <p className="font-medium">{title}</p>
            <p className="text-sm text-muted-foreground">{description}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
