import { useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/hooks/useTeam";
import { useInvoices, type MonthlyTotal } from "@/hooks/useInvoices";
import { useExchangeRates } from "@/hooks/useExchangeRates";
import { Loader2 } from "lucide-react";
import { DashboardHeader } from "@/components/dashboard/DashboardHeader";
import { StatsCards } from "@/components/dashboard/StatsCards";
import { InvoiceUpload } from "@/components/dashboard/InvoiceUpload";
import { MonthlyBreakdown } from "@/components/dashboard/MonthlyBreakdown";
import { TeamSection } from "@/components/dashboard/TeamSection";
import { CurrencySettings } from "@/components/dashboard/CurrencySettings";
import { CURRENCY_OPTIONS, DEFAULT_CURRENCY, convertToBase, normalizeCurrency } from "@/lib/currency";

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, loading: authLoading, isEmailVerified } = useAuth();
  const { 
    team, 
    members, 
    loading: teamLoading, 
    inviteMember, 
    removeMember, 
    isOwner,
    updateTeamCurrency
  } = useTeam();
  const { 
    invoices, 
    loading: invoicesLoading, 
    uploading,
    uploadInvoice, 
    updateInvoice,
    deleteInvoice, 
    downloadInvoice
  } = useInvoices();

  const baseCurrency = normalizeCurrency(team?.base_currency || DEFAULT_CURRENCY);

  const invoiceCurrencies = useMemo(() => {
    const set = new Set<string>();
    invoices.forEach((invoice) => {
      if (invoice.currency) {
        set.add(normalizeCurrency(invoice.currency));
      }
    });
    return Array.from(set);
  }, [invoices]);

  const rateSymbols = useMemo(() => {
    const set = new Set<string>();
    CURRENCY_OPTIONS.forEach((option) => set.add(option.code));
    invoiceCurrencies.forEach((code) => set.add(code));
    set.delete(baseCurrency);
    return Array.from(set);
  }, [invoiceCurrencies, baseCurrency]);

  const { rates, loading: ratesLoading, date: ratesDate, error: ratesError } = useExchangeRates(
    baseCurrency,
    rateSymbols
  );

  const conversionReady = !ratesLoading;

  const totalAmount = useMemo(() => {
    return invoices.reduce((sum, invoice) => {
      const converted = convertToBase(invoice.amount, invoice.currency, baseCurrency, rates);
      return sum + (converted ?? 0);
    }, 0);
  }, [invoices, baseCurrency, rates]);

  const monthlyTotals = useMemo(() => {
    const totals: MonthlyTotal[] = [];
    invoices.forEach((invoice) => {
      const existing = totals.find((month) => month.month_year === invoice.month_year);
      const converted = convertToBase(invoice.amount, invoice.currency, baseCurrency, rates);
      const amountForTotals = converted ?? 0;

      if (existing) {
        existing.total += amountForTotals;
        existing.count += 1;
        existing.invoices.push(invoice);
      } else {
        totals.push({
          month_year: invoice.month_year,
          total: amountForTotals,
          count: 1,
          invoices: [invoice]
        });
      }
    });

    return totals.sort((a, b) => b.month_year.localeCompare(a.month_year));
  }, [invoices, baseCurrency, rates]);

  useEffect(() => {
    if (!authLoading && (!user || !isEmailVerified)) {
      navigate("/auth?mode=verify");
    }
  }, [user, isEmailVerified, authLoading, navigate]);

  if (authLoading || teamLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user || !isEmailVerified) return null;

  return (
    <div className="min-h-screen bg-background">
      <DashboardHeader user={user} teamName={team?.name} />
      
      <main className="container mx-auto px-4 py-8 max-w-7xl">
        <div className="space-y-8">
          {/* Stats Section */}
          <StatsCards
            totalAmount={totalAmount}
            invoiceCount={invoices.length}
            monthlyTotals={monthlyTotals}
            loading={invoicesLoading || ratesLoading}
            baseCurrency={baseCurrency}
          />

          <CurrencySettings
            baseCurrency={baseCurrency}
            isOwner={isOwner}
            onChange={updateTeamCurrency}
            ratesDate={ratesDate}
            ratesLoading={ratesLoading}
            ratesError={ratesError}
          />

          {/* Upload Section */}
          <InvoiceUpload 
            onUpload={uploadInvoice} 
            uploading={uploading} 
          />

          {/* Monthly Breakdown */}
          <MonthlyBreakdown
            monthlyTotals={monthlyTotals}
            onDownload={downloadInvoice}
            onDelete={deleteInvoice}
            onUpdate={updateInvoice}
            loading={invoicesLoading}
            baseCurrency={baseCurrency}
            exchangeRates={rates}
            conversionReady={conversionReady}
          />

          {/* Team Section */}
          <TeamSection
            members={members}
            isOwner={isOwner}
            onInvite={inviteMember}
            onRemove={removeMember}
          />
        </div>
      </main>
    </div>
  );
}
