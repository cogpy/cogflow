import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Route, Switch, Redirect } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { useAuth } from "@/_core/hooks/useAuth";

// Pages
import Home from "./pages/Home";
import Dashboard from "./pages/Dashboard";
import Apps from "./pages/Apps";
import AppBuilder from "./pages/AppBuilder";
import AppRun from "./pages/AppRun";
import Workflows from "./pages/Workflows";
import WorkflowEditor from "./pages/WorkflowEditor";
import Providers from "./pages/Providers";
import AppStore from "./pages/AppStore";
import Telemetry from "./pages/Telemetry";
import Experiments from "./pages/Experiments";
import Settings from "./pages/Settings";
import NotFound from "@/pages/NotFound";

function ProtectedRoute({ component: Component, ...rest }: { component: React.ComponentType; path?: string }) {
  const { isAuthenticated, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }
  
  if (!isAuthenticated) {
    return <Redirect to="/" />;
  }
  
  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/dashboard">
        {() => <ProtectedRoute component={Dashboard} />}
      </Route>
      <Route path="/apps">
        {() => <ProtectedRoute component={Apps} />}
      </Route>
      <Route path="/apps/new">
        {() => <ProtectedRoute component={AppBuilder} />}
      </Route>
      <Route path="/apps/:id/edit">
        {() => <ProtectedRoute component={AppBuilder} />}
      </Route>
      <Route path="/apps/:id/run">
        {() => <ProtectedRoute component={AppRun} />}
      </Route>
      <Route path="/workflows">
        {() => <ProtectedRoute component={Workflows} />}
      </Route>
      <Route path="/workflows/new">
        {() => <ProtectedRoute component={WorkflowEditor} />}
      </Route>
      <Route path="/workflows/:id/edit">
        {() => <ProtectedRoute component={WorkflowEditor} />}
      </Route>
      <Route path="/providers">
        {() => <ProtectedRoute component={Providers} />}
      </Route>
      <Route path="/store">
        {() => <ProtectedRoute component={AppStore} />}
      </Route>
      <Route path="/telemetry">
        {() => <ProtectedRoute component={Telemetry} />}
      </Route>
      <Route path="/experiments">
        {() => <ProtectedRoute component={Experiments} />}
      </Route>
      <Route path="/settings">
        {() => <ProtectedRoute component={Settings} />}
      </Route>
      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="dark">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
