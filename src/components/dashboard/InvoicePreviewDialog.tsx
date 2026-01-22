import { useMemo, useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, Loader2, FileText, ExternalLink, Pencil, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { convertToBase, formatCurrency, getCurrencyOptions, normalizeCurrency } from "@/lib/currency";
import type { Invoice } from "@/hooks/useInvoices";
import { toast } from "sonner";

interface InvoicePreviewDialogProps {
  invoice: Invoice | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDownload: (invoice: Invoice) => void;
  onUpdate: (id: string, updates: Partial<Invoice>) => Promise<void>;
  baseCurrency: string;
  exchangeRates: Record<string, number> | null;
  conversionReady: boolean;
}

export function InvoicePreviewDialog({ 
  invoice, 
  open, 
  onOpenChange, 
  onDownload,
  onUpdate,
  baseCurrency,
  exchangeRates,
  conversionReady
}: InvoicePreviewDialogProps) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [fileType, setFileType] = useState<"image" | "pdf" | "other">("other");
  const [isEditing, setIsEditing] = useState(false);
  const [amountInput, setAmountInput] = useState("");
  const [currencyInput, setCurrencyInput] = useState(baseCurrency);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && invoice) {
      loadPreview();
    } else {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
    }

    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [open, invoice?.id]);

  useEffect(() => {
    if (!invoice || !open) return;
    setAmountInput(
      invoice.amount !== null && invoice.amount !== undefined
        ? invoice.amount.toFixed(2)
        : ""
    );
    setCurrencyInput(normalizeCurrency(invoice.currency || baseCurrency));
    setIsEditing(false);
  }, [invoice?.id, baseCurrency, open]);

  const loadPreview = async () => {
    if (!invoice) return;
    
    setLoading(true);
    try {
      const { data, error } = await supabase.storage
        .from("invoices")
        .download(invoice.file_path);

      if (error) throw error;

      const url = URL.createObjectURL(data);
      setPreviewUrl(url);

      const fileName = invoice.file_name.toLowerCase();
      if (fileName.match(/\.(jpg|jpeg|png|gif|webp|bmp)$/)) {
        setFileType("image");
      } else if (fileName.endsWith(".pdf")) {
        setFileType("pdf");
      } else {
        setFileType("other");
      }
    } catch (error) {
      console.error("Error loading preview:", error);
    } finally {
      setLoading(false);
    }
  };

  const openInNewTab = () => {
    if (previewUrl) {
      window.open(previewUrl, "_blank");
    }
  };

  const parsedAmount = amountInput.trim() === "" ? null : Number(amountInput);
  const amountInvalid = amountInput.trim() !== "" && (Number.isNaN(parsedAmount) || parsedAmount < 0);
  const normalizedCurrency = normalizeCurrency(currencyInput || baseCurrency);
  const invoiceCurrency = normalizeCurrency(invoice?.currency || baseCurrency);

  const previewConverted = invoice?.amount !== null
    ? convertToBase(invoice.amount, invoiceCurrency, baseCurrency, exchangeRates)
    : null;

  const convertedAmount = useMemo(() => {
    if (!invoice || parsedAmount === null) return null;
    return convertToBase(parsedAmount, normalizedCurrency, baseCurrency, exchangeRates);
  }, [invoice?.id, parsedAmount, normalizedCurrency, baseCurrency, exchangeRates]);

  const currencyOptions = useMemo(
    () => getCurrencyOptions([invoiceCurrency, baseCurrency, currencyInput]),
    [invoiceCurrency, baseCurrency, currencyInput]
  );

  const handleSave = async () => {
    if (!invoice) return;
    if (amountInvalid) {
      toast.error("Please enter a valid amount");
      return;
    }

    setSaving(true);
    try {
      await onUpdate(invoice.id, {
        amount: parsedAmount,
        currency: normalizedCurrency
      });
      setIsEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <div className="flex items-center justify-between pr-8">
            <DialogTitle className="text-lg truncate">
              {invoice?.vendor_name || invoice?.file_name}
            </DialogTitle>
            <div className="flex items-center gap-2">
              {invoice && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setIsEditing((prev) => !prev)}
                  className="gap-2"
                >
                  <Pencil className="h-4 w-4" />
                  {isEditing ? "Cancel" : "Edit"}
                </Button>
              )}
              {previewUrl && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={openInNewTab}
                  className="gap-2"
                >
                  <ExternalLink className="h-4 w-4" />
                  Open
                </Button>
              )}
              {invoice && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onDownload(invoice)}
                  className="gap-2"
                >
                  <Download className="h-4 w-4" />
                  Download
                </Button>
              )}
            </div>
          </div>
          {invoice?.amount !== null && invoice?.amount !== undefined && (
            <p className="text-sm text-muted-foreground">
              {formatCurrency(invoice.amount, invoiceCurrency)}
              {conversionReady && invoiceCurrency !== normalizeCurrency(baseCurrency) && previewConverted !== null && (
                <span className="ml-2 text-muted-foreground/70">
                  {formatCurrency(previewConverted, baseCurrency)}
                </span>
              )}
              {invoice.invoice_date && ` - ${invoice.invoice_date}`}
            </p>
          )}
        </DialogHeader>

        {invoice && isEditing && (
          <div className="border border-border rounded-xl p-4 bg-secondary/20 space-y-4">
            <div className="grid gap-4 sm:grid-cols-[1fr_200px] items-start">
              <div className="space-y-2">
                <Label htmlFor="invoice-amount">Amount</Label>
                <Input
                  id="invoice-amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0.00"
                />
                {amountInvalid && (
                  <p className="text-xs text-destructive">Enter a valid amount</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="invoice-currency">Currency</Label>
                <Select value={normalizedCurrency} onValueChange={setCurrencyInput}>
                  <SelectTrigger id="invoice-currency">
                    <SelectValue placeholder="Select currency" />
                  </SelectTrigger>
                  <SelectContent>
                    {currencyOptions.map((option) => (
                      <SelectItem key={option.code} value={option.code}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {parsedAmount !== null && normalizedCurrency !== normalizeCurrency(baseCurrency) && (
              <p className="text-xs text-muted-foreground">
                {conversionReady && convertedAmount !== null
                  ? `Converted: ${formatCurrency(convertedAmount, baseCurrency)}`
                  : "Conversion unavailable"}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setIsEditing(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={saving || amountInvalid}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                <span className="ml-2">Save</span>
              </Button>
            </div>
          </div>
        )}

        <div className="flex-1 min-h-0 overflow-auto rounded-lg bg-secondary/30 border border-border">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : previewUrl ? (
            <>
              {fileType === "image" && (
                <div className="flex items-center justify-center p-4">
                  <img
                    src={previewUrl}
                    alt={invoice?.file_name}
                    className="max-w-full max-h-[70vh] object-contain rounded-lg"
                  />
                </div>
              )}
              {fileType === "pdf" && (
                <iframe
                  src={previewUrl}
                  className="w-full h-[70vh] rounded-lg"
                  title={invoice?.file_name}
                />
              )}
              {fileType === "other" && (
                <div className="flex flex-col items-center justify-center h-96 text-center p-8">
                  <div className="p-4 rounded-2xl bg-secondary mb-4">
                    <FileText className="h-12 w-12 text-muted-foreground" />
                  </div>
                  <p className="text-lg font-medium text-foreground mb-2">
                    Preview not available
                  </p>
                  <p className="text-sm text-muted-foreground mb-4">
                    This file type cannot be previewed in the browser.
                  </p>
                  {invoice && (
                    <Button onClick={() => onDownload(invoice)} className="gap-2">
                      <Download className="h-4 w-4" />
                      Download to view
                    </Button>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="flex items-center justify-center h-96">
              <p className="text-muted-foreground">Failed to load preview</p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
