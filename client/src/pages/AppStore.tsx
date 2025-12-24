import DashboardLayout from "@/components/DashboardLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocation } from "wouter";
import { useState } from "react";
import { toast } from "sonner";
import { Search, Star, Download, Play, Sparkles, FileText, Code, BarChart, Palette, BookOpen, Briefcase, GraduationCap } from "lucide-react";

const CATEGORIES = [
  { id: "all", label: "All", icon: <Sparkles className="w-4 h-4" /> },
  { id: "writing", label: "Writing", icon: <FileText className="w-4 h-4" /> },
  { id: "code", label: "Code", icon: <Code className="w-4 h-4" /> },
  { id: "analysis", label: "Analysis", icon: <BarChart className="w-4 h-4" /> },
  { id: "creative", label: "Creative", icon: <Palette className="w-4 h-4" /> },
  { id: "research", label: "Research", icon: <BookOpen className="w-4 h-4" /> },
  { id: "business", label: "Business", icon: <Briefcase className="w-4 h-4" /> },
  { id: "education", label: "Education", icon: <GraduationCap className="w-4 h-4" /> },
];

// Sample templates for the store
const SAMPLE_TEMPLATES = [
  { id: 1, name: "Blog Post Writer", description: "Generate engaging blog posts on any topic", icon: "✍️", category: "writing", rating: 4.8, downloads: 1234 },
  { id: 2, name: "Code Reviewer", description: "Get detailed code reviews and suggestions", icon: "🔍", category: "code", rating: 4.9, downloads: 2345 },
  { id: 3, name: "Data Analyst", description: "Analyze data and generate insights", icon: "📊", category: "analysis", rating: 4.7, downloads: 987 },
  { id: 4, name: "Story Generator", description: "Create creative stories and narratives", icon: "📖", category: "creative", rating: 4.6, downloads: 1567 },
  { id: 5, name: "Research Assistant", description: "Help with academic research and citations", icon: "🎓", category: "research", rating: 4.8, downloads: 876 },
  { id: 6, name: "Email Composer", description: "Write professional emails quickly", icon: "📧", category: "business", rating: 4.5, downloads: 3456 },
  { id: 7, name: "Quiz Generator", description: "Create educational quizzes and tests", icon: "❓", category: "education", rating: 4.4, downloads: 654 },
  { id: 8, name: "SQL Query Builder", description: "Generate SQL queries from natural language", icon: "🗃️", category: "code", rating: 4.9, downloads: 1890 },
  { id: 9, name: "Marketing Copy", description: "Create compelling marketing content", icon: "📢", category: "business", rating: 4.7, downloads: 2134 },
  { id: 10, name: "Image Prompt Generator", description: "Create prompts for AI image generation", icon: "🎨", category: "creative", rating: 4.6, downloads: 1456 },
  { id: 11, name: "Meeting Summarizer", description: "Summarize meeting notes and action items", icon: "📝", category: "business", rating: 4.8, downloads: 1789 },
  { id: 12, name: "Language Translator", description: "Translate text between languages", icon: "🌍", category: "writing", rating: 4.5, downloads: 2567 },
];

export default function AppStore() {
  const [, setLocation] = useLocation();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  
  const { data: workspace } = trpc.workspace.getPersonal.useQuery();
  const { data: publicApps } = trpc.app.listPublic.useQuery();
  const { data: templates } = trpc.template.list.useQuery();

  const createFromTemplateMutation = trpc.template.createFromTemplate.useMutation({
    onSuccess: (app) => {
      toast.success("App created from template");
      setLocation(`/apps/${app?.id}/edit`);
    },
    onError: (error) => toast.error(error.message),
  });

  const filteredTemplates = SAMPLE_TEMPLATES.filter(t => {
    const matchesSearch = t.name.toLowerCase().includes(search.toLowerCase()) || t.description.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = category === "all" || t.category === category;
    return matchesSearch && matchesCategory;
  });

  const handleUseTemplate = (templateId: number, name: string) => {
    if (!workspace?.id) {
      toast.error("Workspace not found");
      return;
    }
    // For sample templates, create a new app directly
    setLocation(`/apps/new?template=${templateId}`);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">App Store</h1>
          <p className="text-muted-foreground">Discover and use pre-built AI applications</p>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search apps and templates..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>

        {/* Categories */}
        <Tabs value={category} onValueChange={setCategory}>
          <TabsList className="flex-wrap h-auto gap-2 bg-transparent p-0">
            {CATEGORIES.map((cat) => (
              <TabsTrigger key={cat.id} value={cat.id} className="gap-2 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                {cat.icon}
                {cat.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        {/* Featured Section */}
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Featured Templates</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredTemplates.map((template) => (
              <Card key={template.id} className="group hover:border-primary/50 transition-colors">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-2xl">
                      {template.icon}
                    </div>
                    <div className="flex items-center gap-1 text-yellow-500">
                      <Star className="w-4 h-4 fill-current" />
                      <span className="text-sm">{template.rating}</span>
                    </div>
                  </div>
                  <CardTitle className="text-lg mt-2">{template.name}</CardTitle>
                  <CardDescription className="line-clamp-2">{template.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between mb-4">
                    <Badge variant="secondary">{CATEGORIES.find(c => c.id === template.category)?.label}</Badge>
                    <span className="text-sm text-muted-foreground flex items-center gap-1">
                      <Download className="w-3 h-3" />
                      {template.downloads}
                    </span>
                  </div>
                  <Button className="w-full" onClick={() => handleUseTemplate(template.id, template.name)}>
                    <Play className="w-4 h-4 mr-2" />
                    Use Template
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Community Apps */}
        {publicApps && publicApps.length > 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-semibold">Community Apps</h2>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {publicApps.map((app) => (
                <Card key={app.id} className="group hover:border-primary/50 transition-colors">
                  <CardHeader className="pb-3">
                    <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-2xl">
                      {app.icon || "🤖"}
                    </div>
                    <CardTitle className="text-lg mt-2">{app.name}</CardTitle>
                    <CardDescription className="line-clamp-2">{app.description || "No description"}</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between mb-4">
                      {app.category && <Badge variant="secondary">{app.category}</Badge>}
                      <span className="text-sm text-muted-foreground">{app.runCount} runs</span>
                    </div>
                    <Button className="w-full" variant="outline" onClick={() => setLocation(`/apps/${app.id}/run`)}>
                      <Play className="w-4 h-4 mr-2" />
                      Try App
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
