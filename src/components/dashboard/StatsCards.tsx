import { Card, CardContent } from "@/components/ui/card";
import { Coins, FileText, TrendingUp, Calendar } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { formatCurrency } from "@/lib/currency";

interface MonthlyTotal {
  month_year: string;
  total: number;
  count: number;
}

interface StatsCardsProps {
  totalAmount: number;
  invoiceCount: number;
  monthlyTotals: MonthlyTotal[];
  loading: boolean;
  baseCurrency: string;
}

export function StatsCards({ totalAmount, invoiceCount, monthlyTotals, loading, baseCurrency }: StatsCardsProps) {
  const currentMonth = monthlyTotals[0];
  const previousMonth = monthlyTotals[1];
  
  const percentChange = previousMonth && previousMonth.total > 0
    ? ((currentMonth?.total || 0) - previousMonth.total) / previousMonth.total * 100
    : 0;

  const stats = [
    {
      title: "Total Invoices",
      value: invoiceCount,
      icon: FileText,
      description: "All time",
      color: "text-primary",
      bgColor: "bg-primary/10"
    },
    {
      title: "Total Amount",
      value: formatCurrency(totalAmount, baseCurrency),
      icon: Coins,
      description: "All time total",
      color: "text-success",
      bgColor: "bg-success/10"
    },
    {
      title: "This Month",
      value: formatCurrency(currentMonth?.total || 0, baseCurrency),
      icon: Calendar,
      description: `${currentMonth?.count || 0} invoices`,
      color: "text-accent",
      bgColor: "bg-accent/10"
    },
    {
      title: "Month Change",
      value: `${percentChange >= 0 ? "+" : ""}${percentChange.toFixed(1)}%`,
      icon: TrendingUp,
      description: "vs last month",
      color: percentChange >= 0 ? "text-success" : "text-destructive",
      bgColor: percentChange >= 0 ? "bg-success/10" : "bg-destructive/10"
    }
  ];

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="stat-card">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-10 w-10 rounded-xl" />
              </div>
              <Skeleton className="h-8 w-32 mt-4" />
              <Skeleton className="h-3 w-20 mt-2" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4 animate-fade-in">
      {stats.map((stat, index) => (
        <Card 
          key={stat.title} 
          className="stat-card"
          style={{ animationDelay: `${index * 100}ms` }}
        >
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-muted-foreground">{stat.title}</p>
              <div className={`p-2.5 rounded-xl ${stat.bgColor}`}>
                <stat.icon className={`h-5 w-5 ${stat.color}`} />
              </div>
            </div>
            <p className="text-2xl font-bold mt-4 text-foreground">{stat.value}</p>
            <p className="text-xs text-muted-foreground mt-1">{stat.description}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
