import { useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { FileText, Upload, Users, Sparkles, ArrowRight, Loader2 } from "lucide-react";

export default function Index() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (user && !loading) {
      navigate("/dashboard");
    }
  }, [user, loading, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const features = [
    {
      icon: Upload,
      title: "Easy Upload",
      description: "Drag and drop invoices in any format - PDF, images, or documents"
    },
    {
      icon: Sparkles,
      title: "AI Extraction",
      description: "Our AI automatically detects amounts, dates, and vendor information"
    },
    {
      icon: Users,
      title: "Team Collaboration",
      description: "Invite team members to view and manage their own invoices"
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Hero Section */}
      <div className="gradient-hero text-primary-foreground">
        <div className="container mx-auto px-4 py-20 max-w-6xl">
          <div className="flex flex-col items-center text-center">
            <div className="flex items-center gap-3 mb-8 animate-fade-in">
              <div className="p-3 rounded-2xl bg-primary/20 backdrop-blur-sm">
                <FileText className="h-10 w-10" />
              </div>
            </div>
            
            <h1 className="text-4xl md:text-6xl font-bold mb-6 animate-slide-up">
              Invoice Tracking
              <br />
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                Powered by AI
              </span>
            </h1>
            
            <p className="text-lg md:text-xl text-primary-foreground/80 max-w-2xl mb-10 animate-slide-up" style={{ animationDelay: "100ms" }}>
              Upload your invoices and let AI extract the values automatically. 
              Organize by month, collaborate with your team, and never lose track of expenses.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 animate-slide-up" style={{ animationDelay: "200ms" }}>
              <Button 
                size="lg" 
                asChild
                className="gradient-primary text-primary-foreground shadow-glow hover:scale-105 transition-transform"
              >
                <Link to="/auth">
                  Get Started Free
                  <ArrowRight className="ml-2 h-5 w-5" />
                </Link>
              </Button>
            </div>
          </div>
        </div>

        {/* Wave Divider */}
        <div className="relative h-16">
          <svg 
            className="absolute bottom-0 w-full h-16 text-background" 
            preserveAspectRatio="none" 
            viewBox="0 0 1440 54"
          >
            <path 
              fill="currentColor" 
              d="M0 22L60 16.7C120 11 240 1 360 0.7C480 0 600 10 720 16.7C840 22 960 22 1080 18.7C1200 16 1320 10 1380 6.8L1440 4V54H1380C1320 54 1200 54 1080 54C960 54 840 54 720 54C600 54 480 54 360 54C240 54 120 54 60 54H0V22Z"
            />
          </svg>
        </div>
      </div>

      {/* Features Section */}
      <section className="container mx-auto px-4 py-20 max-w-6xl">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold text-foreground mb-4">
            Everything you need to manage invoices
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Streamline your invoice management with intelligent features designed for teams
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {features.map((feature, index) => (
            <div 
              key={feature.title}
              className="stat-card text-center animate-slide-up"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              <div className="inline-flex p-4 rounded-2xl gradient-primary mb-6">
                <feature.icon className="h-8 w-8 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-semibold text-foreground mb-3">{feature.title}</h3>
              <p className="text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="container mx-auto px-4 py-20 max-w-4xl">
        <div className="gradient-primary rounded-3xl p-10 md:p-16 text-center text-primary-foreground">
          <h2 className="text-3xl md:text-4xl font-bold mb-4">
            Ready to get started?
          </h2>
          <p className="text-lg opacity-90 mb-8 max-w-xl mx-auto">
            Join thousands of teams who trust InvoiceAI to manage their invoices efficiently.
          </p>
          <Button 
            size="lg" 
            variant="secondary"
            asChild
            className="hover:scale-105 transition-transform"
          >
            <Link to="/auth">
              Start Free Today
              <ArrowRight className="ml-2 h-5 w-5" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-8">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>&copy; {new Date().getFullYear()} InvoiceAI. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
