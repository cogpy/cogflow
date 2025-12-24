import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Activity, Brain, Lightbulb, TrendingUp, AlertTriangle, CheckCircle, Clock, Zap } from "lucide-react";

export default function Telemetry() {
  const { data: workspace } = trpc.workspace.getPersonal.useQuery();
  const { data: events } = trpc.telemetry.getEvents.useQuery(
    { workspaceId: workspace?.id, limit: 50 },
    { enabled: !!workspace?.id }
  );
  const { data: selfImage } = trpc.telemetry.getSelfImage.useQuery(
    { workspaceId: workspace?.id },
    { enabled: !!workspace?.id }
  );
  const { data: advice } = trpc.telemetry.getAdvice.useQuery(
    { workspaceId: workspace?.id },
    { enabled: !!workspace?.id }
  );

  // Sample data for visualization
  const sampleMetrics = {
    totalEvents: events?.length || 0,
    avgLatency: 245,
    successRate: 98.5,
    activeKernels: 4,
  };

  const samplePatterns = [
    { id: 1, name: "Peak Usage Pattern", description: "High activity detected between 2-4 PM", confidence: 0.92, type: "usage" },
    { id: 2, name: "Model Preference", description: "GPT-4 preferred for complex tasks", confidence: 0.87, type: "preference" },
    { id: 3, name: "Error Cluster", description: "Rate limit errors on provider A", confidence: 0.95, type: "error" },
  ];

  const sampleAdvice: Array<{ id: number; title: string; description: string; priority: string; status: string }> = [
    { id: 1, title: "Optimize Provider Routing", description: "Consider enabling failover to reduce latency spikes", priority: "high", status: "pending" },
    { id: 2, title: "Cache Frequent Queries", description: "20% of queries are repeated - enable caching", priority: "medium", status: "pending" },
    { id: 3, title: "Upgrade Model for Task X", description: "Task X shows better results with GPT-4", priority: "low", status: "applied" },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">AUTOGNOSIS Telemetry</h1>
          <p className="text-muted-foreground">Self-aware monitoring and optimization system</p>
        </div>

        {/* AUTOGNOSIS Levels */}
        <div className="grid gap-4 md:grid-cols-4">
          <LevelCard level="L0" title="Telemetry" description="Raw event capture" value={sampleMetrics.totalEvents} unit="events" icon={<Activity className="w-5 h-5" />} active />
          <LevelCard level="L1" title="Patterns" description="Trend detection" value={samplePatterns.length} unit="patterns" icon={<TrendingUp className="w-5 h-5" />} active />
          <LevelCard level="L2" title="Self-Image" description="System model" value={selfImage?.length || 3} unit="nodes" icon={<Brain className="w-5 h-5" />} active />
          <LevelCard level="L3" title="Advice" description="Optimization" value={sampleAdvice.length} unit="suggestions" icon={<Lightbulb className="w-5 h-5" />} active />
        </div>

        <Tabs defaultValue="events" className="space-y-4">
          <TabsList>
            <TabsTrigger value="events" className="gap-2"><Activity className="w-4 h-4" />Events</TabsTrigger>
            <TabsTrigger value="patterns" className="gap-2"><TrendingUp className="w-4 h-4" />Patterns</TabsTrigger>
            <TabsTrigger value="selfimage" className="gap-2"><Brain className="w-4 h-4" />Self-Image</TabsTrigger>
            <TabsTrigger value="advice" className="gap-2"><Lightbulb className="w-4 h-4" />Advice</TabsTrigger>
          </TabsList>

          <TabsContent value="events">
            <Card>
              <CardHeader>
                <CardTitle>Recent Events (L0)</CardTitle>
                <CardDescription>Raw telemetry data from system components</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {(events || []).slice(0, 10).map((event, i) => (
                    <div key={event.id || i} className="flex items-center justify-between p-3 rounded-lg border border-border">
                      <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-green-500" />
                        <div>
                          <p className="font-medium">{event.eventType}</p>
                          <p className="text-sm text-muted-foreground">{event.kernelId}</p>
                        </div>
                      </div>
                      <div className="text-right text-sm text-muted-foreground">
                        <div className="flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(event.createdAt).toLocaleTimeString()}</div>
                      </div>
                    </div>
                  ))}
                  {(!events || events.length === 0) && (
                    <div className="text-center py-8 text-muted-foreground">
                      <Activity className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      <p>No events recorded yet</p>
                      <p className="text-sm">Events will appear here as you use the system</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="patterns">
            <Card>
              <CardHeader>
                <CardTitle>Detected Patterns (L1)</CardTitle>
                <CardDescription>Trends and anomalies identified from telemetry</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {samplePatterns.map((pattern) => (
                    <div key={pattern.id} className="p-4 rounded-lg border border-border">
                      <div className="flex items-start justify-between mb-2">
                        <div>
                          <h4 className="font-medium">{pattern.name}</h4>
                          <p className="text-sm text-muted-foreground">{pattern.description}</p>
                        </div>
                        <Badge variant={pattern.type === "error" ? "destructive" : "secondary"}>{pattern.type}</Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-secondary rounded-full overflow-hidden">
                          <div className="h-full bg-primary" style={{ width: `${pattern.confidence * 100}%` }} />
                        </div>
                        <span className="text-sm text-muted-foreground">{(pattern.confidence * 100).toFixed(0)}% confidence</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="selfimage">
            <Card>
              <CardHeader>
                <CardTitle>System Self-Image (L2)</CardTitle>
                <CardDescription>Dynamic model of system behavior and capabilities</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="p-4 rounded-lg border border-border">
                    <h4 className="font-medium mb-2 flex items-center gap-2"><Zap className="w-4 h-4 text-primary" />Performance Profile</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-muted-foreground">Avg Response Time</span><span>{sampleMetrics.avgLatency}ms</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Success Rate</span><span>{sampleMetrics.successRate}%</span></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Active Kernels</span><span>{sampleMetrics.activeKernels}</span></div>
                    </div>
                  </div>
                  <div className="p-4 rounded-lg border border-border">
                    <h4 className="font-medium mb-2 flex items-center gap-2"><Brain className="w-4 h-4 text-purple-500" />Capability Map</h4>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between"><span className="text-muted-foreground">Text Generation</span><Badge variant="secondary">Strong</Badge></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Code Analysis</span><Badge variant="secondary">Strong</Badge></div>
                      <div className="flex justify-between"><span className="text-muted-foreground">Data Processing</span><Badge variant="outline">Moderate</Badge></div>
                    </div>
                  </div>
                </div>
                <div className="mt-4 p-4 rounded-lg bg-primary/5 border border-primary/20">
                  <h4 className="font-medium mb-2">Self-Assessment</h4>
                  <p className="text-sm text-muted-foreground">
                    The system is operating within normal parameters. Provider routing is optimized for latency. 
                    Recommend enabling caching for frequently repeated queries to improve efficiency.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="advice">
            <Card>
              <CardHeader>
                <CardTitle>Optimization Advice (L3)</CardTitle>
                <CardDescription>Actionable recommendations for improvement</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {sampleAdvice.map((item) => (
                    <div key={item.id} className={`p-4 rounded-lg border ${item.status === "applied" ? "border-green-500/50 bg-green-500/5" : "border-border"}`}>
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-start gap-3">
                          {item.status === "applied" ? (
                            <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
                          ) : item.priority === "high" ? (
                            <AlertTriangle className="w-5 h-5 text-yellow-500 mt-0.5" />
                          ) : (
                            <Lightbulb className="w-5 h-5 text-primary mt-0.5" />
                          )}
                          <div>
                            <h4 className="font-medium">{item.title}</h4>
                            <p className="text-sm text-muted-foreground">{item.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={item.priority === "high" ? "destructive" : item.priority === "medium" ? "secondary" : "outline"}>
                            {item.priority}
                          </Badge>
                          <Badge variant={item.status === "applied" ? "default" : "outline"}>
                            {item.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}

function LevelCard({ level, title, description, value, unit, icon, active }: { level: string; title: string; description: string; value: number; unit: string; icon: React.ReactNode; active?: boolean }) {
  return (
    <Card className={active ? "border-primary/50" : "opacity-60"}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <Badge variant={active ? "default" : "outline"} className="font-mono">{level}</Badge>
          <div className={active ? "text-primary" : "text-muted-foreground"}>{icon}</div>
        </div>
        <CardTitle className="text-lg">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value} <span className="text-sm font-normal text-muted-foreground">{unit}</span></div>
      </CardContent>
    </Card>
  );
}
