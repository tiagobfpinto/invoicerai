import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./useAuth";
import { useTeam } from "./useTeam";
import { toast } from "sonner";
import { format } from "date-fns";
import { convertToBase, normalizeCurrency } from "@/lib/currency";

export interface Invoice {
  id: string;
  team_id: string;
  uploaded_by: string;
  file_name: string;
  file_path: string;
  file_size: number | null;
  amount: number | null;
  currency: string | null;
  vendor_name: string | null;
  invoice_date: string | null;
  month_year: string;
  ai_extracted: boolean | null;
  ai_confidence: number | null;
  notes: string | null;
  created_at: string;
}

export interface MonthlyTotal {
  month_year: string;
  total: number;
  count: number;
  invoices: Invoice[];
}

interface UseInvoicesOptions {
  baseCurrency?: string | null;
  exchangeRates?: Record<string, number> | null;
}

export function useInvoices(options: UseInvoicesOptions = {}) {
  const { user } = useAuth();
  const { team } = useTeam();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const baseCurrency = normalizeCurrency(options.baseCurrency);
  const exchangeRates = options.exchangeRates ?? null;

  useEffect(() => {
    if (team) {
      fetchInvoices();
    }
  }, [team]);

  const fetchInvoices = async () => {
    if (!team) return;

    try {
      const { data, error } = await supabase
        .from("invoices")
        .select("*")
        .eq("team_id", team.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      setInvoices(data || []);
    } catch (error) {
      console.error("Error fetching invoices:", error);
      toast.error("Failed to load invoices");
    } finally {
      setLoading(false);
    }
  };

  const uploadInvoice = async (file: File) => {
    if (!user || !team) {
      toast.error("Please log in to upload invoices");
      return;
    }

    setUploading(true);

    try {
      const monthYear = format(new Date(), "yyyy-MM");
      const filePath = `${user.id}/${monthYear}/${Date.now()}-${file.name}`;

      // Upload file to storage
      const { error: uploadError } = await supabase.storage
        .from("invoices")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // Try to extract invoice data with AI
      let extractedData = {
        amount: null as number | null,
        currency: "USD",
        vendor_name: null as string | null,
        invoice_date: null as string | null,
        ai_extracted: false,
        ai_confidence: null as number | null
      };

      try {
        // Read file content for text-based files
        let fileContent = "";
        if (file.type.includes("text") || file.name.endsWith(".txt") || file.name.endsWith(".csv")) {
          fileContent = await file.text();
        }

        const { data: aiData, error: aiError } = await supabase.functions.invoke(
          "extract-invoice",
          {
            body: { 
              fileContent: fileContent || `File: ${file.name}, Type: ${file.type}, Size: ${file.size} bytes`,
              fileName: file.name
            }
          }
        );

        if (!aiError && aiData && !aiData.error) {
          extractedData = {
            amount: aiData.amount || null,
            currency: aiData.currency || "USD",
            vendor_name: aiData.vendor_name || null,
            invoice_date: aiData.invoice_date || null,
            ai_extracted: true,
            ai_confidence: aiData.confidence || null
          };
        }
      } catch (aiErr) {
        console.log("AI extraction failed, continuing without:", aiErr);
      }

      // Generate display name based on vendor (if extracted) or original file name
      const fileExtension = file.name.split('.').pop() || '';
      let displayName = file.name;
      
      if (extractedData.vendor_name && extractedData.invoice_date) {
        // Format: VendorName_YYYY-MM-DD.ext
        const sanitizedVendor = extractedData.vendor_name
          .replace(/[^a-zA-Z0-9\s]/g, '')
          .replace(/\s+/g, '_')
          .substring(0, 30);
        displayName = `${sanitizedVendor}_${extractedData.invoice_date}.${fileExtension}`;
      } else if (extractedData.vendor_name) {
        // Format: VendorName_timestamp.ext
        const sanitizedVendor = extractedData.vendor_name
          .replace(/[^a-zA-Z0-9\s]/g, '')
          .replace(/\s+/g, '_')
          .substring(0, 30);
        displayName = `${sanitizedVendor}_${format(new Date(), "yyyy-MM-dd")}.${fileExtension}`;
      }

      // Create invoice record with auto-generated display name
      const { data: invoice, error: insertError } = await supabase
        .from("invoices")
        .insert({
          team_id: team.id,
          uploaded_by: user.id,
          file_name: displayName,
          file_path: filePath,
          file_size: file.size,
          month_year: monthYear,
          ...extractedData
        })
        .select()
        .single();

      if (insertError) throw insertError;

      setInvoices([invoice, ...invoices]);
      
      if (extractedData.ai_extracted && extractedData.amount) {
        toast.success(`Invoice uploaded! AI detected: ${extractedData.currency} ${extractedData.amount.toFixed(2)} from ${extractedData.vendor_name || 'unknown vendor'}`);
      } else {
        toast.success("Invoice uploaded successfully");
      }
    } catch (error) {
      console.error("Error uploading invoice:", error);
      toast.error("Failed to upload invoice");
    } finally {
      setUploading(false);
    }
  };

  const updateInvoice = async (id: string, updates: Partial<Invoice>) => {
    try {
      const { data, error } = await supabase
        .from("invoices")
        .update(updates)
        .eq("id", id)
        .select()
        .single();

      if (error) throw error;

      setInvoices(invoices.map(inv => inv.id === id ? data : inv));
      toast.success("Invoice updated");
    } catch (error) {
      console.error("Error updating invoice:", error);
      toast.error("Failed to update invoice");
    }
  };

  const deleteInvoice = async (id: string) => {
    const invoice = invoices.find(inv => inv.id === id);
    if (!invoice) return;

    try {
      // Delete from storage
      await supabase.storage.from("invoices").remove([invoice.file_path]);

      // Delete from database
      const { error } = await supabase
        .from("invoices")
        .delete()
        .eq("id", id);

      if (error) throw error;

      setInvoices(invoices.filter(inv => inv.id !== id));
      toast.success("Invoice deleted");
    } catch (error) {
      console.error("Error deleting invoice:", error);
      toast.error("Failed to delete invoice");
    }
  };

  const downloadInvoice = async (invoice: Invoice) => {
    try {
      const { data, error } = await supabase.storage
        .from("invoices")
        .download(invoice.file_path);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement("a");
      a.href = url;
      a.download = invoice.file_name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error("Error downloading invoice:", error);
      toast.error("Failed to download invoice");
    }
  };

  // Calculate monthly totals
  const monthlyTotals: MonthlyTotal[] = invoices.reduce((acc, invoice) => {
    const existing = acc.find(m => m.month_year === invoice.month_year);
    const convertedAmount = convertToBase(
      invoice.amount,
      invoice.currency,
      baseCurrency,
      exchangeRates
    );
    const amountForTotals = convertedAmount ?? 0;
    if (existing) {
      existing.total += amountForTotals;
      existing.count += 1;
      existing.invoices.push(invoice);
    } else {
      acc.push({
        month_year: invoice.month_year,
        total: amountForTotals,
        count: 1,
        invoices: [invoice]
      });
    }
    return acc;
  }, [] as MonthlyTotal[]).sort((a, b) => b.month_year.localeCompare(a.month_year));

  const totalAmount = invoices.reduce((sum, inv) => {
    const converted = convertToBase(inv.amount, inv.currency, baseCurrency, exchangeRates);
    return sum + (converted ?? 0);
  }, 0);

  return {
    invoices,
    loading,
    uploading,
    uploadInvoice,
    updateInvoice,
    deleteInvoice,
    downloadInvoice,
    monthlyTotals,
    totalAmount,
    refetch: fetchInvoices
  };
}
