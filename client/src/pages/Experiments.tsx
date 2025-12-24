import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Play, Pause, BarChart2, GitBranch, Beaker, TrendingUp, CheckCircle, XCircle } from "lucide-react";

export default function Experiments() {
  const { data: workspace } = trpc.workspace.getPersonal.useQuery();
  const { data: experiments, isLoading, refetch } = trpc.experiment.list.useQuery(
    { workspaceId: workspace?.id },
    { enabled: !!workspace?.id }
  );

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    hypothesis: "",
    targetKernel: "",
  });

  const createMutation = trpc.experiment.create.useMutation({
    onSuccess: () => {
      toast.success("Experiment created");
      setIsDialogOpen(false);
      setFormData({ name: "", description: "", hypothesis: "", targetKernel: "" });
      refetch();
    },
    onError: (error) => toast.error(error.message),
  });

  const startMutation = trpc.experiment.start.useMutation({
    onSuccess: () => {
      toast.success("Experiment started");
      refetch();
    },
    onError: (error) => toast.error(error.message),
  });

  const stopMutation = trpc.experiment.stop.useMutation({
    onSuccess: () => {
      toast.success("Experiment stopped");
      refetch();
    },
    onError: (error) => toast.error(error.message),
  });

  const handleCreate = () => {
    createMutation.mutate({ ...formData, workspaceId: workspace?.id });
  };

  // Sample experiments for display
  const sampleExperiments = [
    {
      id: 1,
      name: "Model Comparison: GPT-4 vs Claude",
      description: "Compare response quality between models",
      hypothesis: "Claude will perform better on creative tasks",
      status: "running",
      variants: [
        { id: "control", name: "GPT-4", isControl: true, metrics: { quality: 4.2, latency: 1200 } },
        { id: "treatment", name: "Claude", isControl: false, metrics: { quality: 4.5, latency: 980 } },
      ],
      startedAt: new Date(Date.now() - 86400000),
      sampleSize: 1250,
    },
    {
      id: 2,
      name: "Prompt Optimization",
      description: "Test different system prompt structures",
      hypothesis: "Structured prompts improve accuracy",
      status: "completed",
      variants: [
        { id: "control", name: "Basic Prompt", isControl: true, metrics: { accuracy: 0.82, tokens: 450 } },
        { id: "treatment", name: "Structured Prompt", isControl: false, metrics: { accuracy: 0.91, tokens: 520 } },
      ],
      startedAt: new Date(Date.now() - 172800000),
      completedAt: new Date(Date.now() - 86400000),
      sampleSize: 5000,
      winner: "treatment",
    },
  ];

  const displayExperiments = experiments?.length ? experiments.map(e => ({
    id: e.id,
    name: e.name,
    status: e.status,
    description: e.description ?? undefined,
    hypothesis: e.hypothesis ?? undefined,
    variants: e.variants as Array<{ id: string; name: string; isControl: boolean; metrics?: Record<string, number> }> | undefined,
    startedAt: e.startedAt ?? undefined,
    completedAt: e.completedAt ?? undefined,
    sampleSize: undefined as number | undefined,
    winner: undefined as string | undefined,
  })) : sampleExperiments;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">K5-Evo Experiments</h1>
            <p className="text-muted-foreground">A/B testing and continuous improvement</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" />New Experiment</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Experiment</DialogTitle>
                <DialogDescription>Set up a new A/B test or experiment</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input placeholder="Model Comparison Test" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Description</Label>
                  <Textarea placeholder="What are you testing?" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Hypothesis</Label>
                  <Textarea placeholder="What do you expect to happen?" value={formData.hypothesis} onChange={(e) => setFormData({ ...formData, hypothesis: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Target Kernel (optional)</Label>
                  <Input placeholder="K1-Core, K2-Adapt, etc." value={formData.targetKernel} onChange={(e) => setFormData({ ...formData, targetKernel: e.target.value })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleCreate} disabled={createMutation.isPending}>{createMutation.isPending ? "Creating..." : "Create"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Stats Overview */}
        <div className="grid gap-4 md:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Active Experiments</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{displayExperiments.filter((e: { status: string }) => e.status === "running").length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Completed</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{displayExperiments.filter((e: { status: string }) => e.status === "completed").length}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Total Samples</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{displayExperiments.reduce((acc: number, e: { sampleSize?: number }) => acc + (e.sampleSize || 0), 0).toLocaleString()}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Improvement Rate</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-500">+12%</div>
            </CardContent>
          </Card>
        </div>

        {/* Experiments List */}
        <div className="space-y-4">
          {isLoading ? (
            <Card><CardContent className="py-8"><div className="animate-pulse h-20 bg-secondary rounded" /></CardContent></Card>
          ) : displayExperiments.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16">
                <Beaker className="w-12 h-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No experiments yet</h3>
                <p className="text-muted-foreground mb-4">Create your first experiment to start optimizing</p>
              </CardContent>
            </Card>
          ) : (
            displayExperiments.map((experiment: {
              id: number;
              name: string;
              description?: string;
              hypothesis?: string;
              status: string;
              variants?: Array<{ id: string; name: string; isControl: boolean; metrics?: Record<string, number> }>;
              startedAt?: Date;
              completedAt?: Date;
              sampleSize?: number;
              winner?: string;
            }) => (
              <Card key={experiment.id}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                        experiment.status === "running" ? "bg-green-500/20 text-green-500" :
                        experiment.status === "completed" ? "bg-primary/20 text-primary" :
                        "bg-secondary text-muted-foreground"
                      }`}>
                        {experiment.status === "running" ? <Play className="w-5 h-5" /> :
                         experiment.status === "completed" ? <CheckCircle className="w-5 h-5" /> :
                         <Beaker className="w-5 h-5" />}
                      </div>
                      <div>
                        <CardTitle className="text-lg">{experiment.name}</CardTitle>
                        <CardDescription>{experiment.description}</CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={
                        experiment.status === "running" ? "default" :
                        experiment.status === "completed" ? "secondary" :
                        "outline"
                      }>
                        {experiment.status}
                      </Badge>
                      {experiment.status === "draft" && (
                        <Button size="sm" onClick={() => startMutation.mutate({ id: experiment.id })}>
                          <Play className="w-4 h-4 mr-1" />Start
                        </Button>
                      )}
                      {experiment.status === "running" && (
                        <Button size="sm" variant="outline" onClick={() => stopMutation.mutate({ id: experiment.id })}>
                          <Pause className="w-4 h-4 mr-1" />Stop
                        </Button>
                      )}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {experiment.hypothesis && (
                    <div className="mb-4 p-3 rounded-lg bg-secondary/50">
                      <p className="text-sm"><span className="font-medium">Hypothesis:</span> {experiment.hypothesis}</p>
                    </div>
                  )}
                  
                  {experiment.variants && experiment.variants.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-sm font-medium flex items-center gap-2"><GitBranch className="w-4 h-4" />Variants</h4>
                      <div className="grid gap-3 md:grid-cols-2">
                        {experiment.variants.map((variant) => (
                          <div key={variant.id} className={`p-3 rounded-lg border ${
                            experiment.winner === variant.id ? "border-green-500 bg-green-500/5" : "border-border"
                          }`}>
                            <div className="flex items-center justify-between mb-2">
                              <span className="font-medium">{variant.name}</span>
                              <div className="flex items-center gap-2">
                                {variant.isControl && <Badge variant="outline">Control</Badge>}
                                {experiment.winner === variant.id && <Badge className="bg-green-500">Winner</Badge>}
                              </div>
                            </div>
                            {variant.metrics && (
                              <div className="grid grid-cols-2 gap-2 text-sm">
                                {Object.entries(variant.metrics).map(([key, value]) => (
                                  <div key={key} className="flex justify-between">
                                    <span className="text-muted-foreground capitalize">{key}</span>
                                    <span>{typeof value === "number" ? value.toLocaleString() : value}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex items-center gap-6 mt-4 pt-4 border-t border-border text-sm text-muted-foreground">
                    {experiment.sampleSize && (
                      <span className="flex items-center gap-1"><BarChart2 className="w-4 h-4" />{experiment.sampleSize.toLocaleString()} samples</span>
                    )}
                    {experiment.startedAt && (
                      <span>Started {new Date(experiment.startedAt).toLocaleDateString()}</span>
                    )}
                    {experiment.completedAt && (
                      <span>Completed {new Date(experiment.completedAt).toLocaleDateString()}</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
