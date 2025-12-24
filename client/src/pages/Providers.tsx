import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Zap, Settings, Trash2, Check, X, Eye, EyeOff } from "lucide-react";

const PROVIDER_TYPES = [
  { value: "openai", label: "OpenAI", description: "GPT-4, GPT-3.5, and more" },
  { value: "anthropic", label: "Anthropic", description: "Claude models" },
  { value: "openrouter", label: "OpenRouter", description: "Multi-model gateway" },
  { value: "ollama", label: "Ollama", description: "Local models" },
  { value: "custom", label: "Custom", description: "Custom API endpoint" },
];

export default function Providers() {
  const { data: workspace } = trpc.workspace.getPersonal.useQuery();
  const { data: providers, isLoading, refetch } = trpc.provider.list.useQuery(
    { workspaceId: workspace?.id ?? 0 },
    { enabled: !!workspace?.id }
  );

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [formData, setFormData] = useState<{
    name: string;
    type: "openai" | "anthropic" | "openrouter" | "ollama" | "custom";
    baseUrl: string;
    apiKey: string;
    priority: number;
  }>({
    name: "",
    type: "openai",
    baseUrl: "",
    apiKey: "",
    priority: 0,
  });

  const createMutation = trpc.provider.create.useMutation({
    onSuccess: () => {
      toast.success("Provider added");
      setIsDialogOpen(false);
      setFormData({ name: "", type: "openai", baseUrl: "", apiKey: "", priority: 0 });
      refetch();
    },
    onError: (error) => toast.error(error.message),
  });

  const updateMutation = trpc.provider.update.useMutation({
    onSuccess: () => {
      toast.success("Provider updated");
      refetch();
    },
    onError: (error) => toast.error(error.message),
  });

  const deleteMutation = trpc.provider.delete.useMutation({
    onSuccess: () => {
      toast.success("Provider deleted");
      refetch();
    },
    onError: (error) => toast.error(error.message),
  });

  const handleCreate = () => {
    createMutation.mutate({ ...formData, workspaceId: workspace?.id ?? 0 });
  };

  const toggleProvider = (id: number, isEnabled: boolean) => {
    updateMutation.mutate({ id, isEnabled: !isEnabled });
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">AI Providers</h1>
            <p className="text-muted-foreground">Configure your AI model providers</p>
          </div>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="w-4 h-4 mr-2" />Add Provider</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add AI Provider</DialogTitle>
                <DialogDescription>Connect a new AI provider to your workspace</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Provider Type</Label>
                  <Select value={formData.type} onValueChange={(v) => setFormData({ ...formData, type: v as typeof formData.type })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {PROVIDER_TYPES.map((p) => (
                        <SelectItem key={p.value} value={p.value}>
                          <div><div className="font-medium">{p.label}</div><div className="text-xs text-muted-foreground">{p.description}</div></div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Name</Label>
                  <Input placeholder="My OpenAI" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
                </div>
                {formData.type !== "ollama" && (
                  <div className="space-y-2">
                    <Label>API Key</Label>
                    <div className="relative">
                      <Input type={showApiKey ? "text" : "password"} placeholder="sk-..." value={formData.apiKey} onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })} className="pr-10" />
                      <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0" onClick={() => setShowApiKey(!showApiKey)}>
                        {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </Button>
                    </div>
                  </div>
                )}
                {(formData.type === "ollama" || formData.type === "custom") && (
                  <div className="space-y-2">
                    <Label>Base URL</Label>
                    <Input placeholder="http://localhost:11434" value={formData.baseUrl} onChange={(e) => setFormData({ ...formData, baseUrl: e.target.value })} />
                  </div>
                )}
                <div className="space-y-2">
                  <Label>Priority (higher = preferred)</Label>
                  <Input type="number" value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })} />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                <Button onClick={handleCreate} disabled={createMutation.isPending}>{createMutation.isPending ? "Adding..." : "Add Provider"}</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        {/* Built-in Provider */}
        <Card className="border-primary/50">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg gradient-primary flex items-center justify-center"><Zap className="w-5 h-5 text-white" /></div>
                <div>
                  <CardTitle className="text-lg">Built-in Provider</CardTitle>
                  <CardDescription>CogFlow's default AI provider</CardDescription>
                </div>
              </div>
              <Badge className="bg-green-500/20 text-green-500">Active</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">This provider is always available and requires no configuration. It uses CogFlow's managed AI infrastructure.</p>
          </CardContent>
        </Card>

        {/* User Providers */}
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((i) => <Card key={i}><CardHeader><div className="h-16 bg-secondary animate-pulse rounded" /></CardHeader></Card>)}
          </div>
        ) : !providers?.length ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Settings className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No custom providers</h3>
              <p className="text-muted-foreground mb-4 text-center">Add your own API keys to use specific models</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {providers.map((provider) => (
              <Card key={provider.id} className={!provider.isEnabled ? "opacity-60" : ""}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center">
                        <Zap className="w-5 h-5" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{provider.name}</CardTitle>
                        <CardDescription>{PROVIDER_TYPES.find(p => p.value === provider.type)?.label || provider.type}</CardDescription>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Switch checked={provider.isEnabled ?? true} onCheckedChange={() => toggleProvider(provider.id, provider.isEnabled ?? true)} />
                      <Button variant="ghost" size="icon" className="text-destructive" onClick={() => deleteMutation.mutate({ id: provider.id })}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <span>Priority: {provider.priority}</span>
                    {provider.baseUrl && <span>URL: {provider.baseUrl}</span>}
                    <span className="flex items-center gap-1">
                      {provider.isEnabled ? <Check className="w-4 h-4 text-green-500" /> : <X className="w-4 h-4 text-red-500" />}
                      {provider.isEnabled ? "Enabled" : "Disabled"}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
