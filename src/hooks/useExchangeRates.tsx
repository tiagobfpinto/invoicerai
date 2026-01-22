import { useEffect, useMemo, useState } from "react";
import { normalizeCurrency } from "@/lib/currency";

interface ExchangeRatesState {
  base: string;
  rates: Record<string, number>;
  date: string | null;
  loading: boolean;
  error: string | null;
}

const CACHE_PREFIX = "invoiceai_fx_rates_";
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;

const readCache = (base: string) => {
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${base}`);
    if (!raw) return null;

    const cached = JSON.parse(raw) as {
      timestamp: number;
      date?: string | null;
      rates?: Record<string, number>;
    };

    if (!cached?.timestamp) return null;
    if (Date.now() - cached.timestamp > CACHE_TTL_MS) return null;

    return cached;
  } catch {
    return null;
  }
};

const writeCache = (base: string, payload: { rates: Record<string, number>; date?: string | null }) => {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(
      `${CACHE_PREFIX}${base}`,
      JSON.stringify({
        timestamp: Date.now(),
        date: payload.date ?? null,
        rates: payload.rates
      })
    );
  } catch {
    // Ignore cache write failures
  }
};

export const useExchangeRates = (baseCurrency?: string | null, symbols: string[] = []) => {
  const base = normalizeCurrency(baseCurrency);

  const normalizedSymbols = useMemo(() => {
    const set = new Set<string>();
    symbols.forEach((code) => {
      if (code) {
        set.add(normalizeCurrency(code));
      }
    });
    set.delete(base);
    return Array.from(set).sort();
  }, [base, symbols]);
  const symbolsKey = normalizedSymbols.join(",");

  const [state, setState] = useState<ExchangeRatesState>(() => {
    const cached = readCache(base);
    if (cached?.rates) {
      return {
        base,
        rates: { ...cached.rates, [base]: 1 },
        date: cached.date ?? null,
        loading: normalizedSymbols.length > 0,
        error: null
      };
    }

    return {
      base,
      rates: { [base]: 1 },
      date: null,
      loading: normalizedSymbols.length > 0,
      error: null
    };
  });

  useEffect(() => {
    const cached = readCache(base);
    if (cached?.rates) {
      setState({
        base,
        rates: { ...cached.rates, [base]: 1 },
        date: cached.date ?? null,
        loading: normalizedSymbols.length > 0,
        error: null
      });
    } else {
      setState((prev) => ({
        ...prev,
        base,
        rates: { [base]: 1 },
        date: null,
        loading: normalizedSymbols.length > 0,
        error: null
      }));
    }
  }, [base, symbolsKey]);

  useEffect(() => {
    if (normalizedSymbols.length === 0) {
      setState((prev) => ({
        ...prev,
        base,
        rates: { ...prev.rates, [base]: 1 },
        loading: false
      }));
      return;
    }

    const controller = new AbortController();

    const fetchRates = async () => {
      setState((prev) => ({ ...prev, loading: true, error: null, base }));

      try {
        const response = await fetch(
          `https://api.frankfurter.app/latest?from=${base}&to=${symbolsKey}`,
          { signal: controller.signal }
        );

        if (!response.ok) {
          throw new Error(`Exchange rate request failed (${response.status})`);
        }

        const data = await response.json();
        const rates = { ...(data?.rates ?? {}), [base]: 1 } as Record<string, number>;

        setState({
          base,
          rates,
          date: data?.date ?? null,
          loading: false,
          error: null
        });

        writeCache(base, { rates: data?.rates ?? {}, date: data?.date ?? null });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState((prev) => ({
          ...prev,
          loading: false,
          error: error instanceof Error ? error.message : "Failed to load exchange rates"
        }));
      }
    };

    fetchRates();

    return () => controller.abort();
  }, [base, symbolsKey]);

  return state;
};
