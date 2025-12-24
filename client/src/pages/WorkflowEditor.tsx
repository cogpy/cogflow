import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import { ArrowLeft, Save, Plus, Play, Trash2, GitBranch, Bot, Code, Globe, Repeat, ArrowRight } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type NodeType = "start" | "end" | "ai" | "condition" | "loop" | "transform" | "http" | "code";

interface WorkflowNode {
  id: string;
  type: NodeType;
  position: { x: number; y: number };
  data: Record<string, unknown>;
}

interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  condition?: string;
}

const NODE_TYPES: { type: NodeType; label: string; icon: React.ReactNode; color: string }[] = [
  { type: "start", label: "Start", icon: <Play className="w-4 h-4" />, color: "bg-green-500/20 text-green-500" },
  { type: "ai", label: "AI", icon: <Bot className="w-4 h-4" />, color: "bg-primary/20 text-primary" },
  { type: "condition", label: "Condition", icon: <GitBranch className="w-4 h-4" />, color: "bg-yellow-500/20 text-yellow-500" },
  { type: "loop", label: "Loop", icon: <Repeat className="w-4 h-4" />, color: "bg-purple-500/20 text-purple-500" },
  { type: "transform", label: "Transform", icon: <Code className="w-4 h-4" />, color: "bg-orange-500/20 text-orange-500" },
  { type: "http", label: "HTTP", icon: <Globe className="w-4 h-4" />, color: "bg-blue-500/20 text-blue-500" },
  { type: "code", label: "Code", icon: <Code className="w-4 h-4" />, color: "bg-pink-500/20 text-pink-500" },
  { type: "end", label: "End", icon: <ArrowRight className="w-4 h-4" />, color: "bg-red-500/20 text-red-500" },
];

export default function WorkflowEditor() {
  const [, setLocation] = useLocation();
  const params = useParams<{ id: string }>();
  const isEditing = !!params.id;
  
  const { data: workspace } = trpc.workspace.getPersonal.useQuery();
  const { data: existingWorkflow, isLoading } = trpc.workflow.get.useQuery(
    { id: parseInt(params.id || "0") },
    { enabled: isEditing }
  );

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [nodes, setNodes] = useState<WorkflowNode[]>([
    { id: "start-1", type: "start", position: { x: 100, y: 100 }, data: { label: "Start" } },
    { id: "end-1", type: "end", position: { x: 100, y: 400 }, data: { label: "End" } },
  ]);
  const [edges, setEdges] = useState<WorkflowEdge[]>([]);
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  useEffect(() => {
    if (existingWorkflow) {
      setName(existingWorkflow.name);
      setDescription(existingWorkflow.description || "");
      if (existingWorkflow.nodes) setNodes(existingWorkflow.nodes as WorkflowNode[]);
      if (existingWorkflow.edges) setEdges(existingWorkflow.edges as WorkflowEdge[]);
    }
  }, [existingWorkflow]);

  const createMutation = trpc.workflow.create.useMutation({
    onSuccess: () => {
      toast.success("Workflow created");
      setLocation("/workflows");
    },
    onError: (error) => toast.error(error.message),
  });

  const updateMutation = trpc.workflow.update.useMutation({
    onSuccess: () => {
      toast.success("Workflow updated");
      setLocation("/workflows");
    },
    onError: (error) => toast.error(error.message),
  });

  const handleSave = () => {
    const data = { name, description, nodes, edges, workspaceId: workspace?.id ?? 0 };
    if (isEditing) {
      updateMutation.mutate({ id: parseInt(params.id!), ...data });
    } else {
      createMutation.mutate(data);
    }
  };

  const addNode = (type: NodeType) => {
    const id = `${type}-${Date.now()}`;
    const newNode: WorkflowNode = {
      id,
      type,
      position: { x: 200 + Math.random() * 100, y: 200 + Math.random() * 100 },
      data: { label: NODE_TYPES.find(n => n.type === type)?.label || type },
    };
    setNodes([...nodes, newNode]);
    setSelectedNode(id);
  };

  const deleteNode = (id: string) => {
    if (id.startsWith("start") || id.startsWith("end")) {
      toast.error("Cannot delete start or end nodes");
      return;
    }
    setNodes(nodes.filter(n => n.id !== id));
    setEdges(edges.filter(e => e.source !== id && e.target !== id));
    setSelectedNode(null);
  };

  const updateNodeData = (id: string, data: Record<string, unknown>) => {
    setNodes(nodes.map(n => n.id === id ? { ...n, data: { ...n.data, ...data } } : n));
  };

  const connectNodes = (source: string, target: string) => {
    const edgeId = `${source}-${target}`;
    if (!edges.find(e => e.id === edgeId)) {
      setEdges([...edges, { id: edgeId, source, target }]);
    }
  };

  const selectedNodeData = nodes.find(n => n.id === selectedNode);

  if (isEditing && isLoading) {
    return <DashboardLayout><div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div></DashboardLayout>;
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/workflows")}><ArrowLeft className="w-4 h-4" /></Button>
          <div className="flex-1">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Workflow name" className="text-xl font-bold bg-transparent border-none p-0 h-auto focus-visible:ring-0" />
          </div>
          <Button onClick={handleSave} disabled={createMutation.isPending || updateMutation.isPending}>
            <Save className="w-4 h-4 mr-2" />Save
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-4">
          {/* Node Palette */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Add Nodes</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {NODE_TYPES.filter(n => n.type !== "start" && n.type !== "end").map((nodeType) => (
                <Button key={nodeType.type} variant="outline" className="w-full justify-start gap-2" onClick={() => addNode(nodeType.type)}>
                  <div className={`p-1 rounded ${nodeType.color}`}>{nodeType.icon}</div>
                  {nodeType.label}
                </Button>
              ))}
            </CardContent>
          </Card>

          {/* Canvas */}
          <Card className="lg:col-span-2">
            <CardHeader><CardTitle className="text-sm">Workflow Canvas</CardTitle></CardHeader>
            <CardContent>
              <div className="relative h-[500px] bg-secondary/30 rounded-lg overflow-hidden">
                <div className="absolute inset-0 bg-[radial-gradient(circle,_rgba(255,255,255,0.05)_1px,_transparent_1px)] bg-[size:20px_20px]" />
                {nodes.map((node) => {
                  const nodeType = NODE_TYPES.find(n => n.type === node.type);
                  return (
                    <div
                      key={node.id}
                      className={`absolute p-3 rounded-lg border cursor-pointer transition-all ${
                        selectedNode === node.id ? "ring-2 ring-primary" : ""
                      } ${nodeType?.color || "bg-card"} bg-card border-border`}
                      style={{ left: node.position.x, top: node.position.y }}
                      onClick={() => setSelectedNode(node.id)}
                    >
                      <div className="flex items-center gap-2">
                        <div className={`p-1 rounded ${nodeType?.color}`}>{nodeType?.icon}</div>
                        <span className="text-sm font-medium">{(node.data.label as string) || node.type}</span>
                      </div>
                    </div>
                  );
                })}
                {/* Connection lines */}
                <svg className="absolute inset-0 pointer-events-none">
                  {edges.map((edge) => {
                    const source = nodes.find(n => n.id === edge.source);
                    const target = nodes.find(n => n.id === edge.target);
                    if (!source || !target) return null;
                    return (
                      <line
                        key={edge.id}
                        x1={source.position.x + 75}
                        y1={source.position.y + 25}
                        x2={target.position.x + 75}
                        y2={target.position.y + 25}
                        stroke="currentColor"
                        strokeWidth="2"
                        className="text-primary/50"
                      />
                    );
                  })}
                </svg>
              </div>
            </CardContent>
          </Card>

          {/* Node Properties */}
          <Card>
            <CardHeader><CardTitle className="text-sm">Properties</CardTitle></CardHeader>
            <CardContent>
              {selectedNodeData ? (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Label</Label>
                    <Input value={(selectedNodeData.data.label as string) || ""} onChange={(e) => updateNodeData(selectedNode!, { label: e.target.value })} />
                  </div>
                  {selectedNodeData.type === "ai" && (
                    <>
                      <div className="space-y-2">
                        <Label>System Prompt</Label>
                        <Textarea value={(selectedNodeData.data.systemPrompt as string) || ""} onChange={(e) => updateNodeData(selectedNode!, { systemPrompt: e.target.value })} rows={4} />
                      </div>
                    </>
                  )}
                  {selectedNodeData.type === "condition" && (
                    <div className="space-y-2">
                      <Label>Condition</Label>
                      <Input placeholder="{{input}} === 'yes'" value={(selectedNodeData.data.condition as string) || ""} onChange={(e) => updateNodeData(selectedNode!, { condition: e.target.value })} />
                    </div>
                  )}
                  {selectedNodeData.type === "http" && (
                    <>
                      <div className="space-y-2">
                        <Label>URL</Label>
                        <Input placeholder="https://api.example.com" value={(selectedNodeData.data.url as string) || ""} onChange={(e) => updateNodeData(selectedNode!, { url: e.target.value })} />
                      </div>
                      <div className="space-y-2">
                        <Label>Method</Label>
                        <Select value={(selectedNodeData.data.method as string) || "GET"} onValueChange={(v) => updateNodeData(selectedNode!, { method: v })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="GET">GET</SelectItem>
                            <SelectItem value="POST">POST</SelectItem>
                            <SelectItem value="PUT">PUT</SelectItem>
                            <SelectItem value="DELETE">DELETE</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </>
                  )}
                  {selectedNodeData.type === "code" && (
                    <div className="space-y-2">
                      <Label>Code</Label>
                      <Textarea className="font-mono text-sm" rows={6} placeholder="return input;" value={(selectedNodeData.data.code as string) || ""} onChange={(e) => updateNodeData(selectedNode!, { code: e.target.value })} />
                    </div>
                  )}
                  <div className="space-y-2">
                    <Label>Connect To</Label>
                    <Select onValueChange={(v) => connectNodes(selectedNode!, v)}>
                      <SelectTrigger><SelectValue placeholder="Select node" /></SelectTrigger>
                      <SelectContent>
                        {nodes.filter(n => n.id !== selectedNode).map((n) => (
                          <SelectItem key={n.id} value={n.id}>{(n.data.label as string) || n.type}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {!selectedNode?.startsWith("start") && !selectedNode?.startsWith("end") && (
                    <Button variant="destructive" className="w-full" onClick={() => deleteNode(selectedNode!)}>
                      <Trash2 className="w-4 h-4 mr-2" />Delete Node
                    </Button>
                  )}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground text-center py-8">Select a node to edit its properties</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}
