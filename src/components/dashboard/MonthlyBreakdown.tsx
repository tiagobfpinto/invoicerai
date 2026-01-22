import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  ChevronDown, 
  ChevronRight, 
  Download, 
  Trash2, 
  FileText,
  Calendar,
  Coins,
  Sparkles,
  Eye
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { format, parse } from "date-fns";
import { cn } from "@/lib/utils";
import { convertToBase, formatCurrency, normalizeCurrency } from "@/lib/currency";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { InvoicePreviewDialog } from "./InvoicePreviewDialog";
import type { Invoice, MonthlyTotal } from "@/hooks/useInvoices";

interface MonthlyBreakdownProps {
  monthlyTotals: MonthlyTotal[];
  onDownload: (invoice: Invoice) => void;
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Invoice>) => Promise<void>;
  loading: boolean;
  baseCurrency: string;
  exchangeRates: Record<string, number> | null;
  conversionReady: boolean;
}

export function MonthlyBreakdown({ 
  monthlyTotals, 
  onDownload, 
  onDelete, 
  onUpdate,
  loading,
  baseCurrency,
  exchangeRates,
  conversionReady
}: MonthlyBreakdownProps) {
  const [expandedMonths, setExpandedMonths] = useState<Set<string>>(new Set([monthlyTotals[0]?.month_year]));
  const [previewInvoice, setPreviewInvoice] = useState<Invoice | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const toggleMonth = (monthYear: string) => {
    const newExpanded = new Set(expandedMonths);
    if (newExpanded.has(monthYear)) {
      newExpanded.delete(monthYear);
    } else {
      newExpanded.add(monthYear);
    }
    setExpandedMonths(newExpanded);
  };

  const openPreview = (invoice: Invoice) => {
    setPreviewInvoice(invoice);
    setPreviewOpen(true);
  };

  useEffect(() => {
    if (!previewInvoice) return;
    const updatedInvoice = monthlyTotals
      .flatMap((month) => month.invoices)
      .find((inv) => inv.id === previewInvoice.id);
    if (updatedInvoice) {
      setPreviewInvoice(updatedInvoice);
    }
  }, [monthlyTotals, previewInvoice?.id]);

  const formatMonthYear = (monthYear: string) => {
    try {
      const date = parse(monthYear, "yyyy-MM", new Date());
      return format(date, "MMMM yyyy");
    } catch {
      return monthYear;
    }
  };

  if (loading) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "300ms" }}>
        <CardHeader>
          <CardTitle className="text-lg">Monthly Breakdown</CardTitle>
          <CardDescription>View your invoices organized by month</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </CardContent>
      </Card>
    );
  }

  if (monthlyTotals.length === 0) {
    return (
      <Card className="animate-slide-up" style={{ animationDelay: "300ms" }}>
        <CardHeader>
          <CardTitle className="text-lg">Monthly Breakdown</CardTitle>
          <CardDescription>View your invoices organized by month</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <div className="p-4 rounded-2xl bg-secondary mb-4">
              <FileText className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground">No invoices yet</p>
            <p className="text-sm text-muted-foreground mt-1">Upload your first invoice above</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="animate-slide-up" style={{ animationDelay: "300ms" }}>
      <CardHeader>
        <CardTitle className="text-lg">Monthly Breakdown</CardTitle>
        <CardDescription>View your invoices organized by month</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {monthlyTotals.map((month, index) => {
          const isExpanded = expandedMonths.has(month.month_year);
          
          return (
            <div
              key={month.month_year}
              className="border border-border rounded-xl overflow-hidden transition-all duration-200"
              style={{ animationDelay: `${index * 50}ms` }}
            >
              <button
                onClick={() => toggleMonth(month.month_year)}
                className="w-full flex items-center justify-between p-4 hover:bg-secondary/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-primary/10">
                    <Calendar className="h-4 w-4 text-primary" />
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-foreground">{formatMonthYear(month.month_year)}</p>
                    <p className="text-sm text-muted-foreground">{month.count} invoice{month.count !== 1 ? "s" : ""}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-semibold text-foreground">
                      {conversionReady ? formatCurrency(month.total, baseCurrency) : "--"}
                    </p>
                  </div>
                  {isExpanded ? (
                    <ChevronDown className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-border bg-secondary/20">
                  {month.invoices.map((invoice) => (
                    <div
                      key={invoice.id}
                      className="invoice-card flex items-center justify-between p-4 border-b border-border last:border-b-0"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="p-2 rounded-lg bg-secondary shrink-0">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-foreground truncate">{invoice.file_name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {invoice.vendor_name && (
                              <span className="text-sm text-muted-foreground truncate">{invoice.vendor_name}</span>
                            )}
                            {invoice.ai_extracted && (
                              <Badge variant="secondary" className="text-xs gap-1">
                                <Sparkles className="h-3 w-3" />
                                AI
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        {invoice.amount !== null && (
                          <div className="flex items-center gap-2 text-right">
                            <Coins className="h-4 w-4 text-success" />
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-sm font-medium text-foreground">
                                {formatCurrency(
                                  invoice.amount,
                                  normalizeCurrency(invoice.currency || baseCurrency)
                                )}
                              </span>
                              {conversionReady && invoice.currency && normalizeCurrency(invoice.currency) !== normalizeCurrency(baseCurrency) && (
                                <span className="text-xs text-muted-foreground/70">
                                  {(() => {
                                    const converted = convertToBase(
                                      invoice.amount,
                                      invoice.currency,
                                      baseCurrency,
                                      exchangeRates
                                    );
                                    return converted !== null
                                      ? formatCurrency(converted, baseCurrency)
                                      : "--";
                                  })()}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                        
                        <div className="flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openPreview(invoice)}
                            className="h-8 w-8"
                            title="Preview"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => onDownload(invoice)}
                            className="h-8 w-8"
                            title="Download"
                          >
                            <Download className="h-4 w-4" />
                          </Button>

                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Invoice</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete "{invoice.file_name}"? This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => onDelete(invoice.id)}
                                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                >
                                  Delete
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>

      <InvoicePreviewDialog
        invoice={previewInvoice}
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        onDownload={onDownload}
        onUpdate={onUpdate}
        baseCurrency={baseCurrency}
        exchangeRates={exchangeRates}
        conversionReady={conversionReady}
      />
    </Card>
  );
}
