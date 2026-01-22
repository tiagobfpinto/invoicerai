import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";
import { getCurrencyOptions } from "@/lib/currency";

interface CurrencySettingsProps {
  baseCurrency: string;
  isOwner: boolean;
  onChange: (currency: string) => Promise<void>;
  ratesDate?: string | null;
  ratesLoading?: boolean;
  ratesError?: string | null;
}

export function CurrencySettings({
  baseCurrency,
  isOwner,
  onChange,
  ratesDate,
  ratesLoading = false,
  ratesError
}: CurrencySettingsProps) {
  const [updating, setUpdating] = useState(false);
  const currencyOptions = getCurrencyOptions([baseCurrency]);

  const handleChange = async (value: string) => {
    if (!value || value === baseCurrency) return;
    setUpdating(true);
    try {
      await onChange(value);
    } finally {
      setUpdating(false);
    }
  };

  const ratesStatus = ratesLoading
    ? "Loading exchange rates"
    : ratesError
      ? "Exchange rates unavailable"
      : ratesDate
        ? `Rates as of ${ratesDate}`
        : "Exchange rates ready";

  return (
    <Card className="animate-slide-up" style={{ animationDelay: "150ms" }}>
      <CardHeader>
        <CardTitle className="text-lg">Currency Settings</CardTitle>
        <CardDescription>
          Set the base currency used for totals and conversions.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[220px_1fr] items-center">
          <Label htmlFor="base-currency" className="text-sm text-muted-foreground">
            Base currency
          </Label>
          <Select
            value={baseCurrency}
            onValueChange={handleChange}
            disabled={!isOwner || updating}
          >
            <SelectTrigger id="base-currency">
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

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          {ratesLoading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>{ratesStatus}</span>
        </div>

        {!isOwner && (
          <p className="text-xs text-muted-foreground">
            Only the team owner can change this setting.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
