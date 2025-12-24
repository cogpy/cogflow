import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { getLoginUrl } from "@/const";
import { useLocation } from "wouter";
import { 
  Sparkles, 
  Workflow, 
  Layers, 
  Users, 
  BarChart3, 
  Zap,
  ArrowRight,
  Bot,
  GitBranch,
  Brain
} from "lucide-react";

export default function Home() {
  const { user, loading, isAuthenticated } = useAuth();
  const [, setLocation] = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (isAuthenticated) {
    setLocation("/dashboard");
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <header className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-purple-500/10" />
        <div className="absolute inset-0">
          <div className="absolute top-20 left-10 w-72 h-72 bg-primary/20 rounded-full blur-3xl" />
          <div className="absolute bottom-20 right-10 w-96 h-96 bg-purple-500/20 rounded-full blur-3xl" />
        </div>
        
        <nav className="relative z-10 container py-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-lg gradient-primary flex items-center justify-center">
              <Brain className="w-6 h-6 text-white" />
            </div>
            <span className="text-xl font-bold">CogFlow</span>
          </div>
          <Button asChild>
            <a href={getLoginUrl()}>Sign In</a>
          </Button>
        </nav>

        <div className="relative z-10 container py-24 md:py-32">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm mb-6">
              <Sparkles className="w-4 h-4" />
              <span>Self-Aware AI Platform</span>
            </div>
            <h1 className="text-4xl md:text-6xl font-bold mb-6 leading-tight">
              Build, Automate, and Evolve
              <span className="text-primary"> AI Applications</span>
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-8 leading-relaxed">
              CogFlow is a comprehensive AI platform that unifies multiple providers, 
              enables no-code app building, and features self-aware telemetry for 
              continuous optimization.
            </p>
            <div className="flex flex-wrap gap-4">
              <Button size="lg" className="gradient-primary" asChild>
                <a href={getLoginUrl()}>
                  Get Started
                  <ArrowRight className="ml-2 w-4 h-4" />
                </a>
              </Button>
              <Button size="lg" variant="outline">
                View Documentation
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Features Grid */}
      <section className="py-24 bg-card/50">
        <div className="container">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              Everything You Need to Build AI
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              From simple chatbots to complex multi-step workflows, CogFlow provides 
              the tools to create, deploy, and optimize AI applications.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={<Layers className="w-6 h-6" />}
              title="Multi-Provider Integration"
              description="Connect to OpenAI, Anthropic, OpenRouter, and local models with automatic failover and cost optimization."
            />
            <FeatureCard
              icon={<Bot className="w-6 h-6" />}
              title="No-Code App Builder"
              description="Create custom AI applications with a visual interface. Define inputs, outputs, and system prompts without writing code."
            />
            <FeatureCard
              icon={<Workflow className="w-6 h-6" />}
              title="Workflow Automation"
              description="Build complex AI pipelines with conditional logic, loops, and parallel execution using our visual designer."
            />
            <FeatureCard
              icon={<Users className="w-6 h-6" />}
              title="Team Collaboration"
              description="Share apps and workflows with your team. Role-based access control keeps everything secure."
            />
            <FeatureCard
              icon={<Brain className="w-6 h-6" />}
              title="AUTOGNOSIS Telemetry"
              description="Self-aware monitoring that learns from usage patterns and provides optimization recommendations."
            />
            <FeatureCard
              icon={<GitBranch className="w-6 h-6" />}
              title="Evolution Kernel"
              description="A/B testing and experiment framework for continuous improvement of your AI applications."
            />
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-24">
        <div className="container">
          <div className="grid md:grid-cols-4 gap-8 text-center">
            <StatCard value="5+" label="AI Providers" />
            <StatCard value="100+" label="App Templates" />
            <StatCard value="L0-L3" label="Self-Awareness Levels" />
            <StatCard value="∞" label="Possibilities" />
          </div>
        </div>
      </section>

      {/* Architecture Section */}
      <section className="py-24 bg-card/50">
        <div className="container">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl md:text-4xl font-bold mb-6">
                Built on AUTOGNOSIS Architecture
              </h2>
              <p className="text-lg text-muted-foreground mb-6">
                CogFlow implements a hierarchical self-awareness system inspired by 
                cognitive architectures. From basic telemetry to optimization advice, 
                the platform continuously learns and improves.
              </p>
              <div className="space-y-4">
                <LevelCard level="L0" title="Telemetry Emission" description="Raw event capture from all system components" />
                <LevelCard level="L1" title="Pattern Recognition" description="Identifying trends and anomalies in usage data" />
                <LevelCard level="L2" title="Self-Image Modeling" description="Building a dynamic model of system behavior" />
                <LevelCard level="L3" title="Optimization Advice" description="Actionable recommendations for improvement" />
              </div>
            </div>
            <div className="relative">
              <div className="aspect-square rounded-2xl bg-gradient-to-br from-primary/20 to-purple-500/20 p-8 flex items-center justify-center">
                <div className="w-full h-full rounded-xl border border-border/50 bg-card/50 backdrop-blur flex items-center justify-center">
                  <div className="text-center">
                    <Brain className="w-24 h-24 text-primary mx-auto mb-4 animate-pulse-glow" />
                    <p className="text-xl font-semibold">Self-Aware AI</p>
                    <p className="text-muted-foreground">Continuously Learning</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24">
        <div className="container">
          <div className="relative rounded-2xl overflow-hidden">
            <div className="absolute inset-0 gradient-primary opacity-90" />
            <div className="relative z-10 py-16 px-8 text-center">
              <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
                Ready to Build Intelligent Applications?
              </h2>
              <p className="text-lg text-white/80 mb-8 max-w-2xl mx-auto">
                Join CogFlow today and start creating AI-powered applications 
                that learn, adapt, and evolve.
              </p>
              <Button size="lg" variant="secondary" asChild>
                <a href={getLoginUrl()}>
                  Start Building
                  <Zap className="ml-2 w-4 h-4" />
                </a>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 border-t border-border">
        <div className="container">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center">
                <Brain className="w-5 h-5 text-white" />
              </div>
              <span className="font-semibold">CogFlow</span>
            </div>
            <p className="text-sm text-muted-foreground">
              © 2024 CogFlow. Built with AUTOGNOSIS architecture.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode; title: string; description: string }) {
  return (
    <div className="p-6 rounded-xl border border-border bg-card hover:border-primary/50 transition-colors">
      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      <p className="text-muted-foreground">{description}</p>
    </div>
  );
}

function StatCard({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <div className="text-4xl md:text-5xl font-bold text-primary mb-2">{value}</div>
      <div className="text-muted-foreground">{label}</div>
    </div>
  );
}

function LevelCard({ level, title, description }: { level: string; title: string; description: string }) {
  return (
    <div className="flex gap-4 items-start">
      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-mono font-bold shrink-0">
        {level}
      </div>
      <div>
        <h4 className="font-semibold">{title}</h4>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
  );
}
