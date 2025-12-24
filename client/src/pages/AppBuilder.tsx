import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  Bot,
  Save,
  ArrowLeft,
  Sparkles,
  Settings,
  FileJson,
  Eye
} from "lucide-react";

const EMOJI_OPTIONS = ["🤖", "💬", "📝", "🔍", "📊", "🎨", "🧠", "⚡", "🔮", "🎯", "📚", "💡"];
const CATEGORY_OPTIONS = ["General", "Writing", "Analysis", "Code", "Creative", "Research", "Business", "Education"];

export default function AppBuilder() {
  const [, setLocation] = useLocation();
  const params = useParams<{ id: string }>();
  const isEditing = !!params.id;
  
  const { data: workspace } = trpc.workspace.getPersonal.useQuery();
  const { data: existingApp, isLoading: appLoading } = trpc.app.get.useQuery(
    { id: parseInt(params.id || "0") },
    { enabled: isEditing }
  );
  const { data: models } = trpc.model.list.useQuery(
    { workspaceId: workspace?.id ?? 0 },
    { enabled: !!workspace?.id }
  );

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    icon: "🤖",
    category: "General",
    systemPrompt: "",
    isPublic: false,
    isPublished: false,
    modelId: undefined as number | undefined,
    inputSchema: {} as Record<string, unknown>,
    outputSchema: {} as Record<string, unknown>,
    config: {} as Record<string, unknown>,
  });

  const [inputFields, setInputFields] = useState<Array<{ name: string; type: string; description: string; required: boolean }>>([
    { name: "input", type: "string", description: "User input", required: true }
  ]);

  useEffect(() => {
    if (existingApp) {
      setFormData({
        name: existingApp.name,
        description: existingApp.description || "",
        icon: existingApp.icon || "🤖",
        category: existingApp.category || "General",
        systemPrompt: existingApp.systemPrompt || "",
        isPublic: existingApp.isPublic || false,
        isPublished: existingApp.isPublished || false,
        modelId: existingApp.modelId || undefined,
        inputSchema: (existingApp.inputSchema as Record<string, unknown>) || {},
        outputSchema: (existingApp.outputSchema as Record<string, unknown>) || {},
        config: (existingApp.config as Record<string, unknown>) || {},
      });
      
      // Parse input schema to fields
      const schema = existingApp.inputSchema as { properties?: Record<string, { type: string; description?: string }>; required?: string[] } | null;
      if (schema?.properties) {
        const fields = Object.entries(schema.properties).map(([name, prop]) => ({
          name,
          type: prop.type || "string",
          description: prop.description || "",
          required: schema.required?.includes(name) || false,
        }));
        if (fields.length > 0) {
          setInputFields(fields);
        }
      }
    }
  }, [existingApp]);

  const createMutation = trpc.app.create.useMutation({
    onSuccess: (app) => {
      toast.success("App created successfully");
      setLocation(`/apps/${app?.id}/run`);
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = trpc.app.update.useMutation({
    onSuccess: () => {
      toast.success("App updated successfully");
      setLocation("/apps");
    },
    onError: (error) => {
      toast.error(error.message);
    },
  });

  const handleSave = () => {
    // Build input schema from fields
    const inputSchema = {
      type: "object",
      properties: inputFields.reduce((acc, field) => ({
        ...acc,
        [field.name]: {
          type: field.type,
          description: field.description,
        }
      }), {}),
      required: inputFields.filter(f => f.required).map(f => f.name),
    };

    const data = {
      ...formData,
      inputSchema,
      workspaceId: workspace?.id ?? 0,
    };

    if (isEditing) {
      updateMutation.mutate({ id: parseInt(params.id!), ...data });
    } else {
      createMutation.mutate(data);
    }
  };

  const addInputField = () => {
    setInputFields([...inputFields, { name: "", type: "string", description: "", required: false }]);
  };

  const removeInputField = (index: number) => {
    setInputFields(inputFields.filter((_, i) => i !== index));
  };

  const updateInputField = (index: number, field: Partial<typeof inputFields[0]>) => {
    setInputFields(inputFields.map((f, i) => i === index ? { ...f, ...field } : f));
  };

  if (isEditing && appLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/apps")}>
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div className="flex-1">
            <h1 className="text-3xl font-bold">
              {isEditing ? "Edit App" : "Create New App"}
            </h1>
            <p className="text-muted-foreground">
              {isEditing ? "Modify your AI application" : "Build a custom AI application"}
            </p>
          </div>
          <Button onClick={handleSave} disabled={createMutation.isPending || updateMutation.isPending}>
            <Save className="w-4 h-4 mr-2" />
            {createMutation.isPending || updateMutation.isPending ? "Saving..." : "Save App"}
          </Button>
        </div>

        <Tabs defaultValue="basic" className="space-y-6">
          <TabsList>
            <TabsTrigger value="basic" className="gap-2">
              <Bot className="w-4 h-4" />
              Basic Info
            </TabsTrigger>
            <TabsTrigger value="prompt" className="gap-2">
              <Sparkles className="w-4 h-4" />
              System Prompt
            </TabsTrigger>
            <TabsTrigger value="schema" className="gap-2">
              <FileJson className="w-4 h-4" />
              Input Schema
            </TabsTrigger>
            <TabsTrigger value="settings" className="gap-2">
              <Settings className="w-4 h-4" />
              Settings
            </TabsTrigger>
          </TabsList>

          {/* Basic Info Tab */}
          <TabsContent value="basic">
            <Card>
              <CardHeader>
                <CardTitle>Basic Information</CardTitle>
                <CardDescription>Set up the basic details of your app</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="name">App Name</Label>
                    <Input
                      id="name"
                      placeholder="My AI Assistant"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="category">Category</Label>
                    <Select
                      value={formData.category}
                      onValueChange={(value) => setFormData({ ...formData, category: value })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORY_OPTIONS.map((cat) => (
                          <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Icon</Label>
                  <div className="flex flex-wrap gap-2">
                    {EMOJI_OPTIONS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        className={`w-10 h-10 rounded-lg text-xl flex items-center justify-center transition-colors ${
                          formData.icon === emoji
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary hover:bg-secondary/80"
                        }`}
                        onClick={() => setFormData({ ...formData, icon: emoji })}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    placeholder="Describe what your app does..."
                    rows={3}
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* System Prompt Tab */}
          <TabsContent value="prompt">
            <Card>
              <CardHeader>
                <CardTitle>System Prompt</CardTitle>
                <CardDescription>
                  Define how the AI should behave and respond
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="You are a helpful assistant that..."
                  rows={12}
                  value={formData.systemPrompt}
                  onChange={(e) => setFormData({ ...formData, systemPrompt: e.target.value })}
                  className="font-mono text-sm"
                />
                <p className="text-sm text-muted-foreground mt-2">
                  Use {"{{input}}"} to reference user input in your prompt.
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Input Schema Tab */}
          <TabsContent value="schema">
            <Card>
              <CardHeader>
                <CardTitle>Input Schema</CardTitle>
                <CardDescription>
                  Define the input fields for your app
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {inputFields.map((field, index) => (
                  <div key={index} className="flex gap-4 items-start p-4 rounded-lg border border-border">
                    <div className="flex-1 grid gap-4 md:grid-cols-4">
                      <div className="space-y-2">
                        <Label>Field Name</Label>
                        <Input
                          placeholder="fieldName"
                          value={field.name}
                          onChange={(e) => updateInputField(index, { name: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Type</Label>
                        <Select
                          value={field.type}
                          onValueChange={(value) => updateInputField(index, { type: value })}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="string">String</SelectItem>
                            <SelectItem value="number">Number</SelectItem>
                            <SelectItem value="boolean">Boolean</SelectItem>
                            <SelectItem value="array">Array</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Description</Label>
                        <Input
                          placeholder="Field description"
                          value={field.description}
                          onChange={(e) => updateInputField(index, { description: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Required</Label>
                        <div className="pt-2">
                          <Switch
                            checked={field.required}
                            onCheckedChange={(checked) => updateInputField(index, { required: checked })}
                          />
                        </div>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive"
                      onClick={() => removeInputField(index)}
                      disabled={inputFields.length === 1}
                    >
                      ×
                    </Button>
                  </div>
                ))}
                <Button variant="outline" onClick={addInputField}>
                  Add Field
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings">
            <Card>
              <CardHeader>
                <CardTitle>App Settings</CardTitle>
                <CardDescription>
                  Configure visibility and model settings
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="model">AI Model</Label>
                  <Select
                    value={formData.modelId?.toString()}
                    onValueChange={(value) => setFormData({ ...formData, modelId: parseInt(value) })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Use default model" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Use default model</SelectItem>
                      {models?.map((model) => (
                        <SelectItem key={model.id} value={model.id.toString()}>
                          {model.displayName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg border border-border">
                  <div>
                    <p className="font-medium">Public App</p>
                    <p className="text-sm text-muted-foreground">
                      Make this app visible to everyone
                    </p>
                  </div>
                  <Switch
                    checked={formData.isPublic}
                    onCheckedChange={(checked) => setFormData({ ...formData, isPublic: checked })}
                  />
                </div>

                <div className="flex items-center justify-between p-4 rounded-lg border border-border">
                  <div>
                    <p className="font-medium">Published</p>
                    <p className="text-sm text-muted-foreground">
                      Enable this app for use
                    </p>
                  </div>
                  <Switch
                    checked={formData.isPublished}
                    onCheckedChange={(checked) => setFormData({ ...formData, isPublished: checked })}
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
