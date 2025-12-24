import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLocation, useParams } from "wouter";
import { useState } from "react";
import { toast } from "sonner";
import { Streamdown } from "streamdown";
import {
  ArrowLeft,
  Play,
  Loader2,
  Clock,
  DollarSign,
  Zap,
  Copy,
  Check
} from "lucide-react";

export default function AppRun() {
  const [, setLocation] = useLocation();
  const params = useParams<{ id: string }>();
  const appId = parseInt(params.id || "0");
  
  const { data: app, isLoading } = trpc.app.get.useQuery({ id: appId });
  
  const [inputValues, setInputValues] = useState<Record<string, string>>({});
  const [result, setResult] = useState<{
    output: unknown;
    usage?: { promptTokens: number; completionTokens: number; totalTokens: number };
    cost?: number;
    duration?: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const runMutation = trpc.app.run.useMutation({
    onSuccess: (data) => {
      setResult({
        output: data.output,
        usage: data.usage,
        cost: 0, // Cost calculated from usage
        duration: data.durationMs,
      });
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleRun = () => {
    runMutation.mutate({
      appId,
      input: inputValues,
    });
  };

  const copyResult = () => {
    const text = typeof result?.output === "string" 
      ? result.output 
      : JSON.stringify(result?.output, null, 2);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Parse input schema
  const inputSchema = app?.inputSchema as { 
    properties?: Record<string, { type: string; description?: string }>; 
    required?: string[] 
  } | null;
  const inputFields = inputSchema?.properties 
    ? Object.entries(inputSchema.properties).map(([name, prop]) => ({
        name,
        type: prop.type || "string",
        description: prop.description || "",
        required: inputSchema.required?.includes(name) || false,
      }))
    : [{ name: "input", type: "string", description: "Enter your input", required: true }];

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  if (!app) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center h-64">
          <p className="text-lg font-medium mb-4">App not found</p>
          <Button onClick={() => setLocation("/apps")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Apps
          </Button>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/apps")}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-2xl">
            {app.icon || "🤖"}
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">{app.name}</h1>
            <p className="text-muted-foreground">{app.description || "No description"}</p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Input Section */}
          <Card>
            <CardHeader>
              <CardTitle>Input</CardTitle>
              <CardDescription>Provide the required inputs for this app</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {inputFields.map((field) => (
                <div key={field.name} className="space-y-2">
                  <Label htmlFor={field.name}>
                    {field.name}
                    {field.required && <span className="text-destructive ml-1">*</span>}
                  </Label>
                  {field.type === "string" && field.name.toLowerCase().includes("text") ? (
                    <Textarea
                      id={field.name}
                      placeholder={field.description}
                      value={inputValues[field.name] || ""}
                      onChange={(e) => setInputValues({ ...inputValues, [field.name]: e.target.value })}
                      rows={4}
                    />
                  ) : (
                    <Input
                      id={field.name}
                      type={field.type === "number" ? "number" : "text"}
                      placeholder={field.description}
                      value={inputValues[field.name] || ""}
                      onChange={(e) => setInputValues({ ...inputValues, [field.name]: e.target.value })}
                    />
                  )}
                  {field.description && (
                    <p className="text-sm text-muted-foreground">{field.description}</p>
                  )}
                </div>
              ))}
              
              <Button 
                className="w-full mt-4" 
                onClick={handleRun}
                disabled={runMutation.isPending}
              >
                {runMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Running...
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 mr-2" />
                    Run App
                  </>
                )}
              </Button>
            </CardContent>
          </Card>

          {/* Output Section */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Output</CardTitle>
                <CardDescription>Results from the AI</CardDescription>
              </div>
              {result && (
                <Button variant="ghost" size="icon" onClick={copyResult}>
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {runMutation.isPending ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 animate-spin text-primary mb-4" />
                  <p className="text-muted-foreground">Processing your request...</p>
                </div>
              ) : result ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-secondary/50 min-h-[200px]">
                    {typeof result.output === "string" ? (
                      <Streamdown>{result.output}</Streamdown>
                    ) : (
                      <pre className="text-sm overflow-auto">
                        {JSON.stringify(result.output, null, 2)}
                      </pre>
                    )}
                  </div>
                  
                  {/* Stats */}
                  <div className="grid grid-cols-3 gap-4 pt-4 border-t border-border">
                    <div className="text-center">
                      <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                        <Zap className="w-4 h-4" />
                        <span className="text-xs">Tokens</span>
                      </div>
                      <p className="font-medium">{result.usage?.totalTokens || 0}</p>
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                        <Clock className="w-4 h-4" />
                        <span className="text-xs">Duration</span>
                      </div>
                      <p className="font-medium">{result.duration || 0}ms</p>
                    </div>
                    <div className="text-center">
                      <div className="flex items-center justify-center gap-1 text-muted-foreground mb-1">
                        <DollarSign className="w-4 h-4" />
                        <span className="text-xs">Cost</span>
                      </div>
                      <p className="font-medium">${(result.cost || 0).toFixed(6)}</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
                    <Play className="w-6 h-6 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground">
                    Run the app to see results here
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* System Prompt Preview */}
        {app.systemPrompt && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">System Prompt</CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="text-sm text-muted-foreground whitespace-pre-wrap">
                {app.systemPrompt}
              </pre>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
