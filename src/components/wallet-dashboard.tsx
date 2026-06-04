"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";

// ---------------------------------------------------------------------------
// Lightweight markdown renderer for the AI report
// Handles: ## headings, * bullet points, risk-level badges
// No external dependency needed — we control the exact output format.
// ---------------------------------------------------------------------------
function renderMarkdownReport(text: string) {
  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];
  let key = 0;

  const RISK_COLORS: Record<string, string> = {
    Low:    'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/20',
    Medium: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20',
    High:   'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/20',
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();

    if (!line) { i++; continue; }

    // ## Section heading
    if (line.startsWith('## ')) {
      const heading = line.slice(3);
      elements.push(
        <h5 key={key++} className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-widest mt-5 mb-2 first:mt-0">
          {heading}
        </h5>
      );
      i++;
      continue;
    }

    // * Bullet point
    if (line.startsWith('* ')) {
      const bullets: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('* ')) {
        bullets.push(lines[i].trim().slice(2));
        i++;
      }
      elements.push(
        <ul key={key++} className="space-y-1 mb-1">
          {bullets.map((b, bi) => {
            // Detect risk level lines and badge them
            const riskMatch = b.match(/^(Low|Medium|High)(\s*[—-].*)?$/i);
            if (riskMatch) {
              const level = riskMatch[1] as 'Low' | 'Medium' | 'High';
              const rest  = riskMatch[2] ? riskMatch[2].replace(/^\s*[—-]\s*/, '') : '';
              return (
                <li key={bi} className="flex items-start gap-2">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${RISK_COLORS[level] ?? ''}`}>
                    {level.toUpperCase()}
                  </span>
                  {rest && <span className="text-[13px] text-slate-700 dark:text-slate-300 leading-6">{rest}</span>}
                </li>
              );
            }
            // Colon-split stat lines (e.g. "Total transactions: 10")
            const colonIdx = b.indexOf(':');
            if (colonIdx !== -1) {
              const label = b.slice(0, colonIdx).trim();
              const value = b.slice(colonIdx + 1).trim();
              return (
                <li key={bi} className="flex items-baseline gap-1.5 text-[13px]">
                  <span className="text-slate-500 dark:text-slate-400 shrink-0">{label}:</span>
                  <span className="text-slate-800 dark:text-slate-200 font-medium">{value || '—'}</span>
                </li>
              );
            }
            return (
              <li key={bi} className="flex items-start gap-2 text-[13px] text-slate-700 dark:text-slate-300 leading-6">
                <span className="mt-2 w-1 h-1 rounded-full bg-indigo-400 dark:bg-indigo-500 shrink-0" />
                <span>{b}</span>
              </li>
            );
          })}
        </ul>
      );
      continue;
    }

    // Risk Assessment standalone line (Low / Medium / High)
    const riskStandalone = line.match(/^(Low|Medium|High)(\s*[—-].*)?$/i);
    if (riskStandalone) {
      const level = riskStandalone[1] as 'Low' | 'Medium' | 'High';
      const rest  = riskStandalone[2] ? riskStandalone[2].replace(/^\s*[—-]\s*/, '') : '';
      elements.push(
        <div key={key++} className="flex items-center gap-2 mt-1 mb-1">
          <span className={`inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold border ${RISK_COLORS[level] ?? ''}`}>
            {level.toUpperCase()}
          </span>
          {rest && <span className="text-[13px] text-slate-700 dark:text-slate-300 leading-6">{rest}</span>}
        </div>
      );
      i++;
      continue;
    }

    // Plain paragraph
    elements.push(
      <p key={key++} className="text-[13px] text-slate-700 dark:text-slate-300 leading-6 mb-1">
        {line}
      </p>
    );
    i++;
  }

  return <div className="space-y-0.5">{elements}</div>;
}

export function WalletDashboard({ defaultAddress }: { defaultAddress?: string }) {
  const router = useRouter();
  const [address, setAddress] = useState(defaultAddress || "");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<null | {
    address: string;
    balance: number;
    usdcBalance: number;
    bonkBalance: number;
    jupBalance: number;
    rayBalance: number;
    network: string;
    status: string;
    transactions?: any[];
    healthScore?: number;
    healthBreakdown?: {
      protocolDiversity: { score: number; max: number; detail: string };
      tokenDiversity:    { score: number; max: number; detail: string };
      activityRecency:   { score: number; max: number; detail: string };
      concentratedRisk:  { isRisk: boolean; token?: string; percentage?: number; detail?: string };
    };
    portfolioPercentages?: {
      sol: number;
      usdc: number;
      bonk: number;
      jup: number;
      ray: number;
    };
  }>(null);
  const [error, setError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiSummaryError, setAiSummaryError] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);

  const copyToClipboard = useCallback(async () => {
    if (!aiSummary) return;
    try {
      await navigator.clipboard.writeText(aiSummary);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
    } catch {
      // Clipboard API unavailable — silently ignore
    }
  }, [aiSummary]);

  const fetchAiSummary = async (transactions: any[], walletAddress: string) => {
    setAiSummary(null);
    setAiSummaryError(null);
    setIsSummarizing(true);
    try {
      const summaryRes = await fetch("/api/summarize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          address: walletAddress,
          transactions: transactions.slice(0, 10),
        }),
      });
      const summaryData = await summaryRes.json();
      if (summaryRes.ok && summaryData.summary) {
        setAiSummary(summaryData.summary);
      } else {
        setAiSummaryError(summaryData.error || "The AI summary could not be generated.");
      }
    } catch {
      setAiSummaryError("Network error — could not reach the AI summary service.");
    } finally {
      setIsSummarizing(false);
    }
  };

  /** Map raw API/network errors into friendly UI messages */
  const friendlyError = (status: number, serverMessage: string): { title: string; detail: string; suggestion: string } => {
    if (status === 400) {
      return {
        title: 'Invalid Address',
        detail: 'That doesn\'t look like a valid Solana wallet address.',
        suggestion: 'Double-check the address — it should be 32–44 base58 characters with no spaces.',
      };
    }
    if (status === 503) {
      return {
        title: 'RPC Service Unavailable',
        detail: serverMessage || 'Could not connect to the Solana RPC endpoint.',
        suggestion: 'The Helius RPC may be down or rate-limited. Try again in a moment.',
      };
    }
    if (status >= 500) {
      return {
        title: 'Server Error',
        detail: serverMessage || 'An unexpected error occurred on the server.',
        suggestion: 'This is likely temporary. Please try again.',
      };
    }
    return {
      title: 'Something Went Wrong',
      detail: serverMessage || 'An unknown error occurred.',
      suggestion: 'Please try again or check your connection.',
    };
  };

  const performFetch = async (addressToFetch: string) => {
    setIsLoading(true);
    setError(null);
    setResult(null);
    setAiSummary(null);
    setAiSummaryError(null);
    setIsSummarizing(false);
    setIsReportOpen(false);

    try {
      const res = await fetch('/api/balance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address: addressToFetch }),
      });

      const data = await res.json();

      if (!res.ok) {
        const { title, detail, suggestion } = friendlyError(res.status, data.error);
        setError(JSON.stringify({ title, detail, suggestion }));
        return;
      }

      setResult(data);

      if (data.transactions && data.transactions.length > 0) {
        await fetchAiSummary(data.transactions, data.address);
      }
    } catch (err: any) {
      setError(JSON.stringify({
        title: 'Network Error',
        detail: 'Could not reach the server.',
        suggestion: 'Check your internet connection and try again.',
      }));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (defaultAddress) {
      const decoded = decodeURIComponent(defaultAddress);
      setAddress(decoded);
      performFetch(decoded);
    }
  }, [defaultAddress]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = address.trim();

    // Client-side format check before hitting the server
    const BASE58_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
    if (!trimmed) {
      setError(JSON.stringify({ title: 'Address Required', detail: 'Please enter a Solana wallet address.', suggestion: 'Paste the full public key — it should be 32–44 characters long.' }));
      return;
    }
    if (!BASE58_RE.test(trimmed)) {
      setError(JSON.stringify({ title: 'Invalid Format', detail: `"${trimmed.slice(0, 20)}${trimmed.length > 20 ? '…' : ''}" is not a valid Solana address.`, suggestion: 'Solana addresses are base58-encoded and 32–44 characters long. No spaces or special characters allowed.' }));
      return;
    }

    // Show instant loading feedback while Next.js handles the route transition
    setIsLoading(true);
    setError(null);

    // If the user searches for the exact same address they are currently viewing,
    // router.push is a no-op. We must manually trigger the fetch.
    if (defaultAddress && trimmed === decodeURIComponent(defaultAddress)) {
      performFetch(trimmed);
      return;
    }

    // Otherwise, push to the dynamic route
    router.push(`/wallet/${trimmed}`);
  };

  /** Parse the structured error stored as JSON, or fall back to a plain string */
  const parsedError = (() => {
    if (!error) return null;
    try { return JSON.parse(error) as { title: string; detail: string; suggestion: string }; }
    catch { return { title: 'Error', detail: error, suggestion: '' }; }
  })();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#060b14] transition-colors duration-300" style={{ backgroundImage: 'radial-gradient(circle, rgba(99,102,241,0.04) 1px, transparent 1px)', backgroundSize: '28px 28px' }}>

      {/* ── Sticky Nav ── */}
      <header className="sticky top-0 z-40 border-b border-slate-200/60 dark:border-slate-800/60 bg-white/80 dark:bg-[#060b14]/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/30">
              <svg className="w-4.5 h-4.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15M14.25 3.104c.251.023.501.05.75.082M19.8 15l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23-.607L5 14.5m14.8.5l-1.5 7M5 14.5l-1.5 7" />
              </svg>
            </div>
            <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">Chain<span className="text-blue-500">Scope</span></span>
          </div>
          {/* Right side */}
          <div className="flex items-center justify-end gap-3 flex-1">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 px-2.5 py-1 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Mainnet
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* ── Top Progress Bar ── */}
      <div className={`fixed top-0 left-0 right-0 h-1 z-50 overflow-hidden transition-opacity duration-300 ${isLoading ? 'opacity-100' : 'opacity-0 pointer-events-none'}`}>
        <div className="absolute inset-0 bg-blue-500/10 dark:bg-blue-500/20"></div>
        <div className="h-full bg-blue-600 dark:bg-blue-500 rounded-r-full w-1/2 animate-progress"></div>
      </div>

      {/* ── Hero ── */}
      <section className="relative pt-16 pb-12 px-4 text-center overflow-hidden">
        {/* Glow blobs */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[600px] h-[400px] bg-blue-500/10 dark:bg-blue-500/5 rounded-full blur-3xl" />
          <div className="absolute top-10 left-1/4 w-64 h-64 bg-indigo-500/8 dark:bg-indigo-500/4 rounded-full blur-3xl" />
        </div>
        <div className="relative max-w-2xl mx-auto">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-extrabold tracking-tight mb-4">
            <span className="bg-gradient-to-r from-blue-500 via-indigo-500 to-violet-500 bg-clip-text text-transparent">Wallet</span>
            <span className="text-slate-900 dark:text-white"> Intelligence</span>
          </h1>
          <p className="text-base sm:text-lg text-slate-500 dark:text-slate-400 leading-relaxed mb-8 px-2 sm:px-0">
            Paste any Solana address and get instant on-chain analytics,
            an AI-powered intelligence report, and a wallet health score.
          </p>
          {/* Feature pills */}
          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {['AI Analysis', 'Health Score', 'Protocol Detection', 'Token Balances', 'Tx History'].map(f => (
              <span key={f} className="text-xs font-medium px-3 py-1.5 rounded-full bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 shadow-sm">{f}</span>
            ))}
          </div>
        </div>
      </section>

      {/* ── Main content ── */}
      <main className="flex-1 flex flex-col items-center px-4 pb-16 gap-6">

      {/* Search card */}
      <div className="w-full max-w-xl p-6 sm:p-8 rounded-3xl bg-white dark:bg-slate-900/80 shadow-2xl shadow-slate-200/50 dark:shadow-black/50 border border-slate-100 dark:border-slate-800 transition-all duration-300 backdrop-blur-xl">

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <input
            type="text"
            className="w-full px-4 py-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-all duration-200"
            placeholder="e.g. HN7cABq...LsHHe4YWrH"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            disabled={isLoading}
          />
          <button 
            type="submit" 
            className="w-full py-3.5 px-4 flex items-center justify-center rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-all duration-200 disabled:opacity-70 disabled:cursor-not-allowed hover:-translate-y-0.5 active:translate-y-0 shadow-lg shadow-blue-600/20"
            disabled={isLoading}
          >
            {isLoading ? (
              <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
            ) : (
              "Read Wallet"
            )}
          </button>
        </form>

        {parsedError && (
          <div className="mt-6 rounded-2xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 overflow-hidden">
            <div className="flex items-start gap-3 p-4">
              {/* Icon */}
              <div className="shrink-0 mt-0.5 w-9 h-9 rounded-full bg-red-100 dark:bg-red-500/20 flex items-center justify-center">
                <svg className="w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              {/* Text */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-red-700 dark:text-red-400">{parsedError.title}</p>
                <p className="text-sm text-red-600 dark:text-red-300 mt-0.5 leading-snug">{parsedError.detail}</p>
                {parsedError.suggestion && (
                  <p className="text-xs text-red-500/80 dark:text-red-400/70 mt-1.5 leading-snug">{parsedError.suggestion}</p>
                )}
              </div>
            </div>
            {/* Retry strip */}
            <div className="border-t border-red-200 dark:border-red-500/20 px-4 py-2.5 flex justify-end">
              <button
                type="button"
                onClick={() => handleSubmit({ preventDefault: () => {} } as React.FormEvent)}
                className="text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-200 transition-colors"
              >
                Try again →
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Empty wallet state — shown instead of the full results card */}
      {result && result.status === 'Empty' && !isLoading && (
        <div className="w-full max-w-lg">
          <div className="rounded-2xl border border-amber-200 dark:border-amber-500/20 bg-amber-50 dark:bg-amber-500/5 p-6 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-amber-100 dark:bg-amber-500/10 flex items-center justify-center">
              <svg className="w-6 h-6 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold text-amber-700 dark:text-amber-400">Empty Wallet</p>
              <p className="text-sm text-amber-600 dark:text-amber-300/80 mt-1">
                This address exists on-chain but has no SOL balance, no tokens, and no transaction history.
              </p>
              <p className="text-xs text-amber-500/70 dark:text-amber-400/50 mt-2 font-mono break-all">{result.address}</p>
            </div>
          </div>
        </div>
      )}

      {(result && result.status !== 'Empty' || isLoading) && (
        <div className="w-full max-w-6xl p-6 sm:p-8 rounded-3xl bg-white dark:bg-[#0b1120] shadow-2xl shadow-slate-200/50 dark:shadow-black/50 border border-slate-200 dark:border-slate-800/80 transition-all duration-300 backdrop-blur-xl animate-fade-in-up">
            <div className="flex items-center gap-3 mb-6">
              <div className={`w-2.5 h-2.5 rounded-full ${isLoading ? 'bg-blue-500 animate-pulse' : 'bg-emerald-500'}`}></div>
              <h3 className="text-xl font-bold text-slate-800 dark:text-slate-100">
                {isLoading ? "Analyzing Wallet..." : "Wallet Analysis Complete"}
              </h3>
              {isLoading && (
                <svg className="animate-spin ml-auto h-5 w-5 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
              )}
            </div>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 transition-opacity duration-300">
              
              {/* Status */}
              <div className="bg-slate-50 dark:bg-[#111827] rounded-xl p-4 border border-slate-200 dark:border-slate-800/60">
                <div className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Status</div>
                {isLoading ? (
                  <div className="h-6 w-24 bg-slate-200 dark:bg-slate-800 rounded animate-pulse"></div>
                ) : (
                  <div className={`text-base sm:text-lg font-medium ${result ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`}>
                    {result ? result.status : "Checking..."}
                  </div>
                )}
              </div>

              {/* Network */}
              <div className="bg-slate-50 dark:bg-[#111827] rounded-xl p-4 border border-slate-200 dark:border-slate-800/60">
                <div className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Network</div>
                {isLoading ? (
                  <div className="h-6 w-28 bg-slate-200 dark:bg-slate-800 rounded animate-pulse"></div>
                ) : (
                  <div className="text-base sm:text-lg font-medium text-slate-800 dark:text-slate-100 capitalize">
                    {result ? result.network : "..."}
                  </div>
                )}
              </div>
              
              {/* Address */}
              <div className="bg-slate-50 dark:bg-[#111827] rounded-xl p-4 border border-slate-200 dark:border-slate-800/60">
                <div className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Address</div>
                {isLoading ? (
                  <div className="h-6 w-32 bg-slate-200 dark:bg-slate-800 rounded animate-pulse"></div>
                ) : (
                  <div className="text-base sm:text-lg font-mono text-slate-800 dark:text-slate-100 truncate">
                    {result ? `${result.address.substring(0, 6)}...${result.address.substring(result.address.length - 4)}` : (address.length > 8 ? `${address.substring(0, 6)}...` : "...")}
                  </div>
                )}
              </div>

              {/* SOL Balance */}
              <div className="relative bg-slate-50 dark:bg-[#111827] rounded-xl p-4 border border-slate-200 dark:border-slate-800/60 overflow-hidden">
                {result && result.portfolioPercentages && result.portfolioPercentages.sol > 50 && (
                  <span className="absolute top-0 right-0 bg-red-500 dark:bg-red-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-bl uppercase tracking-wider z-10">
                    Highest Risk
                  </span>
                )}
                <div className="flex items-center gap-2 mb-2">
                  <img src="https://assets.coingecko.com/coins/images/4128/standard/solana.png" alt="SOL" className="w-4 h-4 rounded-full" />
                  <div className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">SOL Balance</div>
                </div>
                <div className="flex items-baseline justify-between gap-1.5 truncate">
                  {isLoading ? (
                    <div className="h-7 w-20 bg-slate-200 dark:bg-slate-800 rounded animate-pulse"></div>
                  ) : (
                    <div className="flex items-baseline gap-1.5 truncate">
                      <span className="text-lg sm:text-xl font-bold text-emerald-600 dark:text-emerald-400 tracking-tight">
                        {result ? result.balance.toLocaleString('en-US', { maximumFractionDigits: 4 }) : "0"}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-500">SOL</span>
                    </div>
                  )}
                  {!isLoading && result && result.portfolioPercentages && (
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                      {result.portfolioPercentages.sol.toFixed(0)}%
                    </span>
                  )}
                </div>
              </div>

              {/* USDC Balance */}
              <div className="relative bg-slate-50 dark:bg-[#111827] rounded-xl p-4 border border-slate-200 dark:border-slate-800/60 overflow-hidden">
                {result && result.portfolioPercentages && result.portfolioPercentages.usdc > 50 && (
                  <span className="absolute top-0 right-0 bg-red-500 dark:bg-red-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-bl uppercase tracking-wider z-10">
                    Highest Risk
                  </span>
                )}
                <div className="flex items-center gap-2 mb-2">
                  <img src="https://assets.coingecko.com/coins/images/6319/standard/usdc.png" alt="USDC" className="w-4 h-4 rounded-full" />
                  <div className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">USDC Balance</div>
                </div>
                <div className="flex items-baseline justify-between gap-1.5 truncate">
                  {isLoading ? (
                    <div className="h-7 w-24 bg-slate-200 dark:bg-slate-800 rounded animate-pulse"></div>
                  ) : (
                    <div className="flex items-baseline gap-1.5 truncate">
                      <span className="text-lg sm:text-xl font-bold text-blue-500 dark:text-blue-400 tracking-tight">
                        {result && result.usdcBalance !== undefined ? result.usdcBalance.toLocaleString('en-US', { maximumFractionDigits: 2 }) : "0"}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-500">USDC</span>
                    </div>
                  )}
                  {!isLoading && result && result.portfolioPercentages && (
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                      {result.portfolioPercentages.usdc.toFixed(0)}%
                    </span>
                  )}
                </div>
              </div>

              {/* BONK Balance */}
              <div className="relative bg-slate-50 dark:bg-[#111827] rounded-xl p-4 border border-slate-200 dark:border-slate-800/60 overflow-hidden">
                {result && result.portfolioPercentages && result.portfolioPercentages.bonk > 50 && (
                  <span className="absolute top-0 right-0 bg-red-500 dark:bg-red-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-bl uppercase tracking-wider z-10">
                    Highest Risk
                  </span>
                )}
                <div className="flex items-center gap-2 mb-2">
                  <img src="https://assets.coingecko.com/coins/images/28600/standard/bonk.jpg" alt="BONK" className="w-4 h-4 rounded-full" />
                  <div className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">BONK Balance</div>
                </div>
                <div className="flex items-baseline justify-between gap-1.5 truncate">
                  {isLoading ? (
                    <div className="h-7 w-28 bg-slate-200 dark:bg-slate-800 rounded animate-pulse"></div>
                  ) : (
                    <div className="flex items-baseline gap-1.5 truncate">
                      <span className="text-lg sm:text-xl font-bold text-amber-500 dark:text-amber-400 tracking-tight">
                        {result && result.bonkBalance !== undefined ? result.bonkBalance.toLocaleString('en-US', { maximumFractionDigits: 0 }) : "0"}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-500">BONK</span>
                    </div>
                  )}
                  {!isLoading && result && result.portfolioPercentages && (
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                      {result.portfolioPercentages.bonk.toFixed(0)}%
                    </span>
                  )}
                </div>
              </div>

              {/* JUP Balance */}
              <div className="relative bg-slate-50 dark:bg-[#111827] rounded-xl p-4 border border-slate-200 dark:border-slate-800/60 overflow-hidden">
                {result && result.portfolioPercentages && result.portfolioPercentages.jup > 50 && (
                  <span className="absolute top-0 right-0 bg-red-500 dark:bg-red-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-bl uppercase tracking-wider z-10">
                    Highest Risk
                  </span>
                )}
                <div className="flex items-center gap-2 mb-2">
                  <img src="https://static.jup.ag/jup/icon.png" alt="JUP" className="w-4 h-4 rounded-full" />
                  <div className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">JUP Balance</div>
                </div>
                <div className="flex items-baseline justify-between gap-1.5 truncate">
                  {isLoading ? (
                    <div className="h-7 w-20 bg-slate-200 dark:bg-slate-800 rounded animate-pulse"></div>
                  ) : (
                    <div className="flex items-baseline gap-1.5 truncate">
                      <span className="text-lg sm:text-xl font-bold text-emerald-500 dark:text-emerald-400 tracking-tight">
                        {result && result.jupBalance !== undefined ? result.jupBalance.toLocaleString('en-US', { maximumFractionDigits: 2 }) : "0"}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-500">JUP</span>
                    </div>
                  )}
                  {!isLoading && result && result.portfolioPercentages && (
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                      {result.portfolioPercentages.jup.toFixed(0)}%
                    </span>
                  )}
                </div>
              </div>

              {/* RAY Balance */}
              <div className="relative bg-slate-50 dark:bg-[#111827] rounded-xl p-4 border border-slate-200 dark:border-slate-800/60 overflow-hidden">
                {result && result.portfolioPercentages && result.portfolioPercentages.ray > 50 && (
                  <span className="absolute top-0 right-0 bg-red-500 dark:bg-red-600 text-white text-[9px] font-bold px-2 py-0.5 rounded-bl uppercase tracking-wider z-10">
                    Highest Risk
                  </span>
                )}
                <div className="flex items-center gap-2 mb-2">
                  <img src="https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R/logo.png" alt="RAY" className="w-4 h-4 rounded-full bg-slate-900" />
                  <div className="text-[10px] sm:text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">RAY Balance</div>
                </div>
                <div className="flex items-baseline justify-between gap-1.5 truncate">
                  {isLoading ? (
                    <div className="h-7 w-24 bg-slate-200 dark:bg-slate-800 rounded animate-pulse"></div>
                  ) : (
                    <div className="flex items-baseline gap-1.5 truncate">
                      <span className="text-lg sm:text-xl font-bold text-violet-500 dark:text-violet-400 tracking-tight">
                        {result && result.rayBalance !== undefined ? result.rayBalance.toLocaleString('en-US', { maximumFractionDigits: 2 }) : "0"}
                      </span>
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-500">RAY</span>
                    </div>
                  )}
                  {!isLoading && result && result.portfolioPercentages && (
                    <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0">
                      {result.portfolioPercentages.ray.toFixed(0)}%
                    </span>
                  )}
                </div>
              </div>

            </div>

            {/* Wallet Health Score */}
            {result && result.healthScore !== undefined && (
              (() => {
                const score = result.healthScore!;
                const bd    = result.healthBreakdown!;
                // Grade and colour — red <30, amber 30–70, green >70
                const grade =
                  score > 70 ? 'Excellent' :
                  score >= 30 ? 'Fair'     : 'Poor';
                const gradeColor =
                  score > 70  ? 'text-emerald-500 dark:text-emerald-400' :
                  score >= 30 ? 'text-amber-500 dark:text-amber-400'     :
                                'text-red-500 dark:text-red-400';
                const arcColor =
                  score > 70  ? '#10b981' :
                  score >= 30 ? '#f59e0b' : '#ef4444';
                // SVG arc: r=42, full circle circumference = 2π×42 ≈ 263.9
                // We use 75% of the circle (270°) as the gauge arc.
                const C = 2 * Math.PI * 42;
                const arcLen = C * 0.75;
                const filled = arcLen * (score / 100);
                const pillars = [
                  { label: 'Protocol Diversity', ...bd.protocolDiversity },
                  { label: 'Token Diversity',    ...bd.tokenDiversity    },
                  { label: 'Activity Recency',   ...bd.activityRecency   },
                ];
                return (
                  <div className="mt-6 p-5 rounded-2xl border border-slate-200 dark:border-slate-800/60 bg-white dark:bg-[#111827]">
                    <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-5">
                      {/* Gauge */}
                      <div className="relative shrink-0 flex items-center justify-center w-full sm:w-auto">
                        <svg width="100" height="80" viewBox="-4 -4 108 90">
                          {/* Track */}
                          <circle
                            cx="50" cy="54" r="42"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="10"
                            strokeDasharray={`${arcLen} ${C}`}
                            strokeDashoffset={C * 0.125}
                            strokeLinecap="round"
                            className="text-slate-100 dark:text-slate-800"
                            style={{ transform: 'rotate(-225deg)', transformOrigin: '50px 54px' }}
                          />
                          {/* Fill */}
                          <circle
                            cx="50" cy="54" r="42"
                            fill="none"
                            stroke={arcColor}
                            strokeWidth="10"
                            strokeDasharray={`${filled} ${C}`}
                            strokeDashoffset={C * 0.125}
                            strokeLinecap="round"
                            style={{ transform: 'rotate(-225deg)', transformOrigin: '50px 54px', transition: 'stroke-dasharray 0.8s ease' }}
                          />
                        </svg>
                        {/* Score text overlaid on gauge */}
                        <div className="absolute inset-0 flex flex-col items-center justify-end pb-0.5">
                          <span className={`text-2xl font-extrabold leading-none ${gradeColor}`}>{score}</span>
                          <span className="text-[9px] text-slate-400 uppercase tracking-widest mt-0.5">/ 100</span>
                        </div>
                      </div>

                      {/* Right side */}
                      <div className="flex-1 min-w-0 w-full">
                        <div className="flex items-center gap-2 mb-3">
                          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Wallet Health</h4>
                          <span className={`text-xs font-bold ${gradeColor}`}>{grade}</span>
                          {bd.concentratedRisk?.isRisk && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold bg-red-500 text-white animate-pulse shadow-md shadow-red-500/30">
                              ⚠️ CONCENTRATED RISK
                            </span>
                          )}
                          {/* Tooltip trigger */}
                          <div className="relative ml-auto group">
                            <button
                              type="button"
                              aria-label="How is this score calculated?"
                              className="flex items-center justify-center w-4 h-4 rounded-full text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 transition-colors"
                            >
                              <svg fill="currentColor" viewBox="0 0 20 20" className="w-4 h-4">
                                <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-3a1 1 0 00-.867.5 1 1 0 11-1.731-1A3 3 0 0113 8a3.001 3.001 0 01-2 2.83V11a1 1 0 11-2 0v-1a1 1 0 011-1 1 1 0 100-2zm0 8a1 1 0 100-2 1 1 0 000 2z" clipRule="evenodd" />
                              </svg>
                            </button>
                            {/* Tooltip panel — shown on hover via group */}
                            <div className="pointer-events-none opacity-0 group-hover:opacity-100 group-hover:pointer-events-auto transition-opacity duration-150 absolute right-0 top-6 z-50 w-64 rounded-xl bg-slate-900 dark:bg-slate-800 text-white shadow-xl p-3.5 text-[11px] leading-relaxed">
                              <p className="font-semibold text-slate-100 mb-2">How is this calculated?</p>
                              <ul className="space-y-1.5 text-slate-300">
                                <li><span className="font-medium text-white">Protocol Diversity</span> — up to 40 pts. +10 per unique DeFi/NFT/staking protocol used (Jupiter, Raydium, Magic Eden…).</li>
                                <li><span className="font-medium text-white">Token Diversity</span> — up to 30 pts. +10 for each token held with a non-zero balance (SOL, USDC, BONK). <span className="text-amber-400 font-semibold">(Concentrated Risk is flagged if one token constitutes &gt;50% of the portfolio)</span></li>
                                <li><span className="font-medium text-white">Activity Recency</span> — up to 30 pts. Today=30, this week=25, this month=20, this quarter=10, this year=5, dormant=0.</li>
                              </ul>
                              <div className="mt-2.5 pt-2 border-t border-slate-700 flex gap-3 text-[10px]">
                                <span className="text-red-400 font-semibold">&lt;30 Poor</span>
                                <span className="text-amber-400 font-semibold">30–70 Fair</span>
                                <span className="text-emerald-400 font-semibold">&gt;70 Excellent</span>
                              </div>
                              {/* Caret */}
                              <div className="absolute -top-1.5 right-1.5 w-3 h-3 bg-slate-900 dark:bg-slate-800 rotate-45 rounded-sm" />
                            </div>
                          </div>
                        </div>
                        <div className="space-y-2.5">
                          {pillars.map(p => (
                            <div key={p.label}>
                              <div className="flex justify-between text-[11px] mb-1">
                                <span className="text-slate-500 dark:text-slate-400">{p.label}</span>
                                <span className="font-semibold text-slate-700 dark:text-slate-300">{p.score}<span className="text-slate-400 dark:text-slate-500 font-normal">/{p.max}</span></span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all duration-700"
                                  style={{
                                    width: `${(p.score / p.max) * 100}%`,
                                    backgroundColor: arcColor,
                                  }}
                                />
                              </div>
                              <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{p.detail}</p>
                            </div>
                          ))}
                          {bd.concentratedRisk?.isRisk && (
                            <div className="mt-3 p-3 rounded-xl bg-red-500/10 dark:bg-red-500/20 border border-red-500/30 flex items-start gap-3 shadow-sm shadow-red-500/10">
                              <div className="shrink-0 w-6 h-6 rounded-full bg-red-500/20 dark:bg-red-500/30 flex items-center justify-center mt-0.5">
                                <span className="text-red-600 dark:text-red-400 text-xs">⚠️</span>
                              </div>
                              <div>
                                <p className="text-xs font-bold text-red-700 dark:text-red-400">High Concentration Risk</p>
                                <p className="text-[11px] text-red-600 dark:text-red-300 mt-0.5 leading-relaxed">{bd.concentratedRisk.detail}</p>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()
            )}

            {(isSummarizing || aiSummary || aiSummaryError) && result && (
              <div className="mt-6 rounded-2xl border border-indigo-200 dark:border-indigo-500/20 bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-950/40 dark:to-purple-950/30 overflow-hidden">

                {/* Accordion header — div to avoid nested <button> HTML violation */}
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={isReportOpen}
                  onClick={() => setIsReportOpen(o => !o)}
                  onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && setIsReportOpen(o => !o)}
                  className="w-full flex items-center gap-2 px-5 py-4 cursor-pointer hover:bg-indigo-50/50 dark:hover:bg-indigo-500/5 transition-colors duration-150 select-none"
                >
                  <span className="text-base">✨</span>
                  <h4 className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
                    AI Intelligence Report
                  </h4>
                  {isSummarizing && (
                    <svg className="animate-spin ml-1 h-3.5 w-3.5 text-indigo-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                  )}
                  {/* Action buttons — stop propagation so they don't toggle the accordion */}
                  {!isSummarizing && (
                    <div className="ml-auto flex flex-wrap items-center justify-end gap-2" onClick={e => e.stopPropagation()}>
                      {aiSummary && (
                        <button
                          onClick={copyToClipboard}
                          title="Copy summary to clipboard"
                          className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 sm:py-1.5 min-h-[36px] sm:min-h-[auto] rounded-xl border transition-all duration-150 ${
                            isCopied
                              ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/25'
                              : 'text-indigo-500 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-200 bg-indigo-100/60 dark:bg-indigo-500/10 hover:bg-indigo-200/60 dark:hover:bg-indigo-500/20 border-indigo-200 dark:border-indigo-500/25'
                          }`}
                        >
                          {isCopied ? (
                            <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>Copied!</>
                          ) : (
                            <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>Copy</>
                          )}
                        </button>
                      )}
                      <button
                        onClick={() => fetchAiSummary(result.transactions ?? [], result.address)}
                        title="Regenerate summary"
                        className="flex items-center gap-1.5 text-xs font-semibold text-indigo-500 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-200 bg-indigo-100/60 dark:bg-indigo-500/10 hover:bg-indigo-200/60 dark:hover:bg-indigo-500/20 border border-indigo-200 dark:border-indigo-500/25 px-3 py-2 sm:py-1.5 min-h-[36px] sm:min-h-[auto] rounded-xl transition-all duration-150"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                        Regenerate
                      </button>
                    </div>
                  )}
                  {/* Chevron */}
                  <svg
                    className={`w-4 h-4 text-indigo-400 shrink-0 transition-transform duration-300 ${isReportOpen ? 'rotate-180' : ''} ${isSummarizing ? 'hidden' : ''}`}
                    fill="none" viewBox="0 0 24 24" stroke="currentColor"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>

                {/* Collapsible body */}
                <div
                  className="overflow-hidden transition-all duration-300 ease-in-out"
                  style={{ maxHeight: isReportOpen ? '9999px' : '0px' }}
                >
                  <div className="px-5 pb-5">
                    {isSummarizing ? (
                      <div className="space-y-4 animate-pulse">
                        {[80, 60, 100, 70, 90, 55].map((w, i) => (
                          <div key={i} className="space-y-2">
                            <div className="h-2.5 bg-indigo-300/50 dark:bg-indigo-700/40 rounded-full w-1/4 mb-3" />
                            <div className={`h-2.5 bg-indigo-200/60 dark:bg-indigo-700/30 rounded-full w-${w > 85 ? 'full' : w > 70 ? '5/6' : w > 55 ? '4/6' : '3/6'}`} />
                            <div className="h-2.5 bg-indigo-200/60 dark:bg-indigo-700/30 rounded-full w-4/6" />
                          </div>
                        ))}
                      </div>
                    ) : aiSummaryError ? (
                      <div className="flex items-start gap-3 p-3 rounded-xl bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20">
                        <svg className="w-4 h-4 shrink-0 mt-0.5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <p className="text-sm text-red-600 dark:text-red-400 leading-relaxed">{aiSummaryError}</p>
                      </div>
                    ) : (
                      <div className="divide-y divide-indigo-100 dark:divide-indigo-500/10">
                        {renderMarkdownReport(aiSummary ?? '')}
                      </div>
                    )}
                  </div>
                </div>

              </div>
            )}

            {/* Recent Transactions */}
            <div className={`mt-8 pt-8 border-t border-slate-200/60 dark:border-slate-800/80 ${isLoading ? 'opacity-50' : 'opacity-100'} transition-opacity duration-300`}>
              <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-4 uppercase tracking-wider">Recent Transactions</h4>
              
              {!result || !result.transactions || result.transactions.length === 0 ? (
                <div className="text-center py-6 text-sm text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800/60">
                  {isLoading ? "Fetching transactions..." : "No transactions found for this wallet."}
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-slate-200 dark:[&::-webkit-scrollbar-thumb]:bg-slate-700 [&::-webkit-scrollbar-thumb]:rounded-full">
                  {result.transactions.map((tx: any, idx: number) => (
                    <details key={idx} className="bg-slate-50 dark:bg-[#111827] rounded-xl border border-slate-200 dark:border-slate-800/60 overflow-hidden group shrink-0">
                      <summary className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer hover:bg-slate-100 dark:hover:bg-[#1f2937] transition-colors list-none">
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2">
                            <svg className="w-4 h-4 text-slate-400 group-open:rotate-90 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                            <span className="font-mono text-sm font-medium text-blue-600 dark:text-blue-400">
                              {tx.signature.substring(0, 16)}...{tx.signature.substring(tx.signature.length - 8)}
                            </span>
                          </div>
                          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 sm:ml-6">
                            {tx.blockTime ? new Date(tx.blockTime * 1000).toLocaleString() : 'Unknown Date'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 sm:gap-3 sm:ml-auto">
                          {tx.amountStr && (
                            <span className={`text-xs font-bold ${tx.direction === 'Received' ? 'text-emerald-500' : tx.direction === 'Sent' ? 'text-red-500' : 'text-slate-500'}`}>
                              {tx.amountStr}
                            </span>
                          )}
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md ${tx.direction === 'Received' ? 'bg-emerald-500/10 text-emerald-500' : tx.direction === 'Sent' ? 'bg-red-500/10 text-red-500' : 'bg-slate-200 dark:bg-slate-800 text-slate-500'}`}>
                            {tx.direction || "Unknown"}
                          </span>
                          <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400">
                            {tx.type || "Unknown"}
                          </span>
                          {tx.labels && tx.labels.map((label: string, lIdx: number) => {
                            let icon = '🏷️';
                            if (label === 'Jupiter') icon = '🪐';
                            if (label === 'Raydium') icon = '⚡';
                            if (label === 'Pump.fun') icon = '💊';
                            if (label === 'Orca') icon = '🐋';
                            if (label === 'Metaplex') icon = '🖼️';
                            
                            return (
                              <span key={lIdx} className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-md bg-purple-50 dark:bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-200 dark:border-purple-500/20 shadow-sm">
                                <span className="text-xs">{icon}</span>
                                <span>{label}</span>
                              </span>
                            );
                          })}
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded-full ${tx.status === 'Success' ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10' : 'text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10'}`}>
                            {tx.status}
                          </span>
                        </div>
                      </summary>
                      <div className="border-t border-slate-200 dark:border-slate-800/60 bg-slate-100 dark:bg-[#0b1120]">
                        <a
                          href={`https://solscan.io/tx/${tx.signature}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full text-xs text-blue-500 hover:text-blue-600 dark:text-blue-400 dark:hover:text-blue-300 font-medium flex items-center justify-center sm:justify-start gap-1.5 p-4 sm:p-3 transition-colors active:bg-slate-200 dark:active:bg-[#161e2e]"
                        >
                          View on Solscan
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                        </a>
                      </div>
                    </details>
                  ))}
                </div>
              )}
            </div>

          </div>
        )}
      </main>

      {/* ── Footer ── */}
      <footer className="border-t border-slate-200/60 dark:border-slate-800/60 bg-white/60 dark:bg-[#060b14]/60 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            {/* Brand */}
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-md bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center">
                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}><path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3.104v5.714a2.25 2.25 0 01-.659 1.591L5 14.5M9.75 3.104c-.251.023-.501.05-.75.082m.75-.082a24.301 24.301 0 014.5 0m0 0v5.714c0 .597.237 1.17.659 1.591L19.8 15M14.25 3.104c.251.023.501.05.75.082M19.8 15l-1.57.393A9.065 9.065 0 0112 15a9.065 9.065 0 00-6.23-.607L5 14.5m14.8.5l-1.5 7M5 14.5l-1.5 7" /></svg>
              </div>
              <span className="text-sm font-bold text-slate-700 dark:text-slate-300">Chain<span className="text-blue-500">Scope</span></span>
            </div>
            {/* Links */}
            <div className="flex items-center gap-5 text-xs text-slate-400 dark:text-slate-500">
              <a href="https://solscan.io" target="_blank" rel="noopener noreferrer" className="hover:text-blue-500 transition-colors">Solscan</a>
              <a href="https://helius.dev" target="_blank" rel="noopener noreferrer" className="hover:text-blue-500 transition-colors">Helius RPC</a>
              <a href="https://aistudio.google.com" target="_blank" rel="noopener noreferrer" className="hover:text-blue-500 transition-colors">Gemini AI</a>
            </div>
            {/* Disclaimer */}
            <p className="text-xs text-slate-400 dark:text-slate-600 text-center sm:text-right max-w-xs">
              For informational purposes only. Not financial advice.
            </p>
          </div>
          <div className="mt-6 pt-6 border-t border-slate-100 dark:border-slate-800/60 text-center">
            <p className="text-xs text-slate-400 dark:text-slate-600">
              &copy; {new Date().getFullYear()} ChainScope. Data sourced from Solana mainnet via Helius.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
