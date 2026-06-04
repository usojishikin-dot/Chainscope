import { NextResponse } from 'next/server';
import { Connection, PublicKey, LAMPORTS_PER_SOL } from '@solana/web3.js';

const TOKEN_PROGRAM_ID = new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA');
const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const BONK_MINT = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263';
const JUP_MINT = 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN';
const RAY_MINT = '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R';

// ---------------------------------------------------------------------------
// Module-level constants — built once, not on every transaction
// ---------------------------------------------------------------------------

/** Well-known Solana program IDs → human-readable label */
const KNOWN_PROGRAMS: Record<string, string> = {
  // DEXes & Aggregators
  'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4': 'Jupiter',
  'JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB':  'Jupiter v3',
  '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8': 'Raydium',
  '5Q544fKrFoe6tsEbD7S8EmxjmR1kYqE8aXN9uRzV7qQy':  'Raydium AMM',
  'CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK':  'Raydium CLMM',
  'whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc':   'Orca',
  '9W959DqEETiGZocYWCQPaJ6sBmUzgfxXfqGeTEdp3aQP':  'Orca v1',
  'srmqPvymJeFKQ4zGQed1GFppgkRHL9kaELCbyksJtPX':   'OpenBook',
  '9xQeWvG816bUx9EPjHmaT23yvVM2ZWbrrpZb9PusVFin':  'Serum DEX',
  'EewxydAPCCVuNEyrVN68PuSYdQ7wKn27V9Gjeoi8dy3':   'Lifinity',
  'PhoeNiXZ8ByJGLkxNfZRnkUfjvmuYqLR89jjFHGi5QF':  'Phoenix',
  'LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo':  'Meteora DLMM',
  // Launchpads
  '6EF8rrecthR5Dkzon8Nwu78hRvfX9PNQMBk7Vj8eWxtw': 'Pump.fun',
  // NFT Marketplaces
  'metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s':  'Metaplex',
  'M2mx93ekt1fmXSVkTrUL9xVFHkmME8HTUi5Cyc5aF7K':  'Magic Eden',
  'MEisE1HaHh3vWPTqPVndc45DXRUhKhnubsh7YmSeuZF':  'Magic Eden v1',
  'TSWAPaqyCSx2KABk68Shruf4rp7CxcAi9LVkP4W5Kbp':  'Tensor',
  'HYPERfwdTjyJ2SCaKHmpF2MtrXqWxrsotYDsTrshHWq8': 'Hyperspace',
  // Staking & Liquid Staking
  'MarBmsSgKXdrN1egZf5sqe1TMai9K1rChYNDJgjq7aD':  'Marinade',
  'J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn': 'Jito',
  'CrX7kMhLC3cSsXJdT7JDgqrRVWGnUpX3gfEfxxU2NVLi': 'Lido',
  // Lending
  'So1endDq2YkqhipRh3WViPa8hdiSpxWy6z3Z6tMCpAo':  'Solend',
  'mv3ekLzLbnVPNxjSKvqBpU3ZeZXPQdEC3bp5MDEBG68':  'Mango',
  'dRiftyHA39MWEi3m9aunc5MzRF1JYuBsbn6VPcn33UH':  'Drift',
  '4MangoMjqJ2firMokCjjGgoK8d4MXcrgL7XJaL3w6fVg': 'Mango v4',
  // Perps
  'ZETAxsqkgO3m8jfxsgzLEzEbSvMOPbGEFBNfZaE2D6X':  'Zeta',
  // Infrastructure (used for type detection only; excluded from visible badges)
  'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJe1bS8': 'ATA Program',
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA':  'Token Program',
  '11111111111111111111111111111111':               'System Program',
  'ComputeBudget111111111111111111111111111111':    'Compute Budget',
};

/** These program labels are shown for type classification only — not as UI badges */
const INFRA_PROGRAM_IDS = new Set([
  'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJe1bS8',
  'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA',
  '11111111111111111111111111111111',
  'ComputeBudget111111111111111111111111111111',
]);

const DEX_LABELS    = new Set(['Jupiter','Jupiter v3','Raydium','Raydium AMM','Raydium CLMM','Orca','Orca v1','OpenBook','Serum DEX','Lifinity','Phoenix','Meteora DLMM']);
const NFT_LABELS    = new Set(['Magic Eden','Magic Eden v1','Tensor','Hyperspace','Metaplex']);
const STAKE_LABELS  = new Set(['Marinade','Jito','Lido']);
const LEND_LABELS   = new Set(['Solend','Mango','Drift','Mango v4','Zeta']);

// ---------------------------------------------------------------------------
// Wallet Health Score (0–100)
// Three equally-weighted pillars, each scored independently then summed.
// ---------------------------------------------------------------------------

interface HealthBreakdown {
  protocolDiversity: { score: number; max: number; detail: string };
  tokenDiversity:    { score: number; max: number; detail: string };
  activityRecency:   { score: number; max: number; detail: string };
  concentratedRisk:  { isRisk: boolean; token?: string; percentage?: number; detail?: string };
}

function calculateHealthScore(params: {
  transactions:  { labels: string[]; blockTime?: number | null }[];
  balanceInSol:  number;
  usdcBalance:   number;
  bonkBalance:   number;
  jupBalance:    number;
  rayBalance:    number;
  portfolioPercentages: {
    sol: number;
    usdc: number;
    bonk: number;
    jup: number;
    ray: number;
  };
}): { score: number; breakdown: HealthBreakdown } {
  const { transactions, balanceInSol, usdcBalance, bonkBalance, jupBalance, rayBalance, portfolioPercentages } = params;

  // ── 1. Protocol Diversity (0–40 pts) ──────────────────────────────────────
  // Each unique non-infra protocol label contributes up to 10 pts, capped at 40.
  const uniqueProtocols = new Set(transactions.flatMap(tx => tx.labels));
  const protocolScore   = Math.min(40, uniqueProtocols.size * 10);
  const protocolDetail  = uniqueProtocols.size > 0
    ? `${uniqueProtocols.size} protocol${uniqueProtocols.size > 1 ? 's' : ''} used`
    : 'No protocols detected';

  // ── 2. Token Diversity (0–30 pts) ─────────────────────────────────────────
  // 10 pts per token held with a non-zero balance, max 3 tokens tracked.
  const tokenCount =
    (balanceInSol > 0 ? 1 : 0) +
    (usdcBalance  > 0 ? 1 : 0) +
    (bonkBalance  > 0 ? 1 : 0) +
    (jupBalance   > 0 ? 1 : 0) +
    (rayBalance   > 0 ? 1 : 0);
  const tokenScore  = tokenCount * 10;

  // ── Concentrated Risk Detection ──────────────────────────────────────────
  let isRisk = false;
  let concentratedToken = '';
  let concentratedPercentage = 0;
  let riskDetail = 'Portfolio is diversified';

  const tokens = [
    { name: 'SOL', pct: portfolioPercentages.sol },
    { name: 'USDC', pct: portfolioPercentages.usdc },
    { name: 'BONK', pct: portfolioPercentages.bonk },
    { name: 'JUP', pct: portfolioPercentages.jup },
    { name: 'RAY', pct: portfolioPercentages.ray },
  ];

  const highestToken = tokens.reduce((max, token) => token.pct > max.pct ? token : max, tokens[0]);

  if (highestToken.pct > 50) {
    isRisk = true;
    concentratedToken = highestToken.name;
    concentratedPercentage = highestToken.pct;
    riskDetail = `${highestToken.name} makes up ${Math.round(highestToken.pct)}% of your tracked portfolio (>50%). Consider diversifying to reduce risk.`;
  }

  const tokenDetail = isRisk
    ? `${tokenCount} token${tokenCount > 1 ? 's' : ''} held (Concentrated Risk: ${concentratedToken} > 50%)`
    : (tokenCount > 0
      ? `${tokenCount} token${tokenCount > 1 ? 's' : ''} held`
      : 'No token balances');

  // ── 3. Activity Recency (0–30 pts) ────────────────────────────────────────
  // Based on how recently the latest transaction occurred.
  const latestBlockTime = transactions
    .map(tx => tx.blockTime ?? 0)
    .filter(t => t > 0)
    .sort((a, b) => b - a)[0] ?? 0;

  let recencyScore  = 0;
  let recencyDetail = 'No recent activity';
  if (latestBlockTime > 0) {
    const daysSince = (Date.now() / 1000 - latestBlockTime) / 86_400;
    if      (daysSince <=   1) { recencyScore = 30; recencyDetail = 'Active today'; }
    else if (daysSince <=   7) { recencyScore = 25; recencyDetail = 'Active this week'; }
    else if (daysSince <=  30) { recencyScore = 20; recencyDetail = 'Active this month'; }
    else if (daysSince <=  90) { recencyScore = 10; recencyDetail = 'Active this quarter'; }
    else if (daysSince <= 365) { recencyScore =  5; recencyDetail = 'Active this year'; }
    else                       {                    recencyDetail = 'Inactive > 1 year'; }
  }

  return {
    score: protocolScore + tokenScore + recencyScore,
    breakdown: {
      protocolDiversity: { score: protocolScore, max: 40, detail: protocolDetail },
      tokenDiversity:    { score: tokenScore,    max: 30, detail: tokenDetail    },
      activityRecency:   { score: recencyScore,  max: 30, detail: recencyDetail  },
      concentratedRisk:  { isRisk, token: concentratedToken, percentage: concentratedPercentage, detail: riskDetail },
    },
  };
}

// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { address } = body;

    // Input validation
    if (!address || typeof address !== 'string') {
      return NextResponse.json(
        { error: 'Invalid Solana address provided' },
        { status: 400 }
      );
    }

    let pubKey: PublicKey;
    try {
      pubKey = new PublicKey(address);
    } catch {
      return NextResponse.json(
        { error: 'Invalid Solana address format' },
        { status: 400 }
      );
    }

    // Require HELIUS_RPC_URL — do NOT fall back to the rate-limited public RPC
    const rpcUrl = process.env.HELIUS_RPC_URL;
    if (!rpcUrl) {
      return NextResponse.json(
        { error: 'RPC service is not configured. Set HELIUS_RPC_URL in your environment.' },
        { status: 503 }
      );
    }

    const connection = new Connection(rpcUrl, 'confirmed');

    // Fetch token prices in USD in parallel with blockchain queries (Option 1 Fallbacks)
    const fetchPrices = async () => {
      const prices = {
        sol: 150,
        usdc: 1,
        bonk: 0.00002,
        jup: 1.0,
        ray: 1.5
      };
      try {
        const res = await fetch(
          `https://api.jup.ag/price/v3?ids=So11111111111111111111111111111111111111112,EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v,DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263,JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN,4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R`
        );
        if (res.ok) {
          const data = await res.json();
          prices.sol = data['So11111111111111111111111111111111111111112']?.usdPrice ?? prices.sol;
          prices.usdc = data[USDC_MINT]?.usdPrice ?? prices.usdc;
          prices.bonk = data[BONK_MINT]?.usdPrice ?? prices.bonk;
          prices.jup = data[JUP_MINT]?.usdPrice ?? prices.jup;
          prices.ray = data[RAY_MINT]?.usdPrice ?? prices.ray;
        }
      } catch {
        // Silently use fallback prices
      }
      return prices;
    };

    // Parallelise independent RPC calls and price fetch
    const [balanceInLamports, tokenAccounts, signatures, prices] = await Promise.all([
      connection.getBalance(pubKey).catch(() => 0),
      connection.getParsedTokenAccountsByOwner(pubKey, {
        programId: TOKEN_PROGRAM_ID,
      }).catch(() => ({ value: [] })),
      connection.getSignaturesForAddress(pubKey, { limit: 15 }).catch(() => {
        return [];
      }),
      fetchPrices(),
    ]);

    const balanceInSol = balanceInLamports / LAMPORTS_PER_SOL;

    // Extract balances for tracked tokens
    let usdcBalance = 0;
    let bonkBalance = 0;
    let jupBalance = 0;
    let rayBalance = 0;

    tokenAccounts.value.forEach((accountInfo) => {
      const mint = accountInfo.account.data.parsed.info.mint;
      if (mint === USDC_MINT) {
        usdcBalance = accountInfo.account.data.parsed.info.tokenAmount.uiAmount || 0;
      } else if (mint === BONK_MINT) {
        bonkBalance = accountInfo.account.data.parsed.info.tokenAmount.uiAmount || 0;
      } else if (mint === JUP_MINT) {
        jupBalance = accountInfo.account.data.parsed.info.tokenAmount.uiAmount || 0;
      } else if (mint === RAY_MINT) {
        rayBalance = accountInfo.account.data.parsed.info.tokenAmount.uiAmount || 0;
      }
    });

    // Fetch parsed transactions one-by-one to avoid 413 Payload Too Large
    const parsedTransactions: any[] = [];
    for (const sig of signatures) {
      try {
        const tx = await connection.getParsedTransaction(sig.signature, {
          maxSupportedTransactionVersion: 0,
        });
        parsedTransactions.push(tx);
      } catch {
        parsedTransactions.push(null);
      }
    }

    // Map raw RPC data into clean, typed transaction objects
    const transactions = signatures.map((sig, index) => {
      const raw = parsedTransactions[index];
      let type      = 'Unknown';
      let direction = 'Unknown';
      let amountStr = '';
      let labels: string[] = [];

      if (raw?.transaction?.message?.instructions) {
        const programIds: string[] = raw.transaction.message.instructions.map(
          (ix: any) => ix.programId?.toString() ?? ''
        );

        // Visible protocol badges (infrastructure programs excluded)
        labels = [
          ...new Set(
            programIds
              .filter((id) => !INFRA_PROGRAM_IDS.has(id))
              .map((id) => KNOWN_PROGRAMS[id])
              .filter((label): label is string => !!label)
          ),
        ];

        // Transaction type — ordered from most to least specific
        const hasLabel = (set: Set<string>) => labels.some((l) => set.has(l));
        const hasProgramId = (id: string) => programIds.includes(id);
        const hasCandyMachine = programIds.some((id) => id.toLowerCase().includes('cndy'));

        if (hasLabel(DEX_LABELS))                 type = 'Token Swap';
        else if (labels.includes('Pump.fun'))      type = 'Token Launch';
        else if (hasCandyMachine)                  type = 'NFT Mint';
        else if (hasLabel(NFT_LABELS))             type = 'NFT Trade';
        else if (hasLabel(STAKE_LABELS))           type = 'Staking';
        else if (hasLabel(LEND_LABELS))            type = 'Lending';
        else if (hasProgramId('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA')) type = 'SPL Transfer';
        else if (hasProgramId('11111111111111111111111111111111'))              type = 'SOL Transfer';

        // Determine direction from SOL balance delta
        if (raw.meta?.preBalances && raw.transaction.message.accountKeys) {
          const targetIndex = raw.transaction.message.accountKeys.findIndex(
            (acc: any) => acc.pubkey === pubKey.toString()
          );

          if (targetIndex !== -1) {
            const solDifference = raw.meta.postBalances[targetIndex] - raw.meta.preBalances[targetIndex];
            const fee = raw.meta.fee ?? 0;

            if (solDifference > 0) {
              direction = 'Received';
              amountStr = `+${(solDifference / LAMPORTS_PER_SOL).toFixed(4)} SOL`;
            } else if (solDifference < 0 && Math.abs(solDifference) > fee) {
              direction = 'Sent';
              amountStr = `-${((Math.abs(solDifference) - fee) / LAMPORTS_PER_SOL).toFixed(4)} SOL`;
            }

            // Fall back to token balance changes (catches swaps & SPL transfers)
            if (direction === 'Unknown' && raw.meta.preTokenBalances && raw.meta.postTokenBalances) {
              const allMints = new Set([
                ...raw.meta.preTokenBalances.map((t: any) => t.mint as string),
                ...raw.meta.postTokenBalances.map((t: any) => t.mint as string),
              ]);

              const changes: string[] = [];
              allMints.forEach((mint) => {
                const walletPubkey = pubKey.toString();
                const pre  = raw.meta.preTokenBalances.find((t: any)  => t.mint === mint && t.owner === walletPubkey);
                const post = raw.meta.postTokenBalances.find((t: any) => t.mint === mint && t.owner === walletPubkey);
                if (!pre && !post) return; // not this wallet's token account

                const symbol  = mint === USDC_MINT ? 'USDC' : mint === BONK_MINT ? 'BONK' : 'Token';
                const preAmt  = parseFloat(pre?.uiTokenAmount?.uiAmountString  ?? '0');
                const postAmt = parseFloat(post?.uiTokenAmount?.uiAmountString ?? '0');
                const diff    = postAmt - preAmt;

                if (Math.abs(diff) > 0.000001) {
                  changes.push(`${diff > 0 ? '+' : ''}${diff.toFixed(4)} ${symbol}`);
                }
              });

              if (changes.length > 0) {
                amountStr = changes.join(' / ');
                const allPositive = changes.every((c) => c.startsWith('+'));
                const allNegative = changes.every((c) => !c.startsWith('+'));
                if (allPositive)      direction = 'Received';
                else if (allNegative) direction = 'Sent';
                // Mixed signs = swap — direction correctly stays 'Unknown'
              }
            }

            // Last resort: fee-only contract call
            if (direction === 'Unknown' && solDifference < 0 && Math.abs(solDifference) <= fee) {
              direction = 'Interacted';
              amountStr = amountStr || `-${(fee / LAMPORTS_PER_SOL).toFixed(5)} SOL (Fee)`;
            }
          }
        }
      }

      return {
        signature:  sig.signature,
        blockTime:  sig.blockTime,
        status:     sig.err ? 'Failed' : 'Success',
        type,
        direction,
        amountStr,
        labels,
      };
    });

    // Derive wallet status from real on-chain data
    const hasActivity  = signatures.length > 0;
    const hasBalance   = balanceInSol > 0 || usdcBalance > 0 || bonkBalance > 0 || jupBalance > 0 || rayBalance > 0;
    const walletStatus = hasActivity || hasBalance ? 'Active' : 'Empty';

    // Detect network from the RPC URL (not hardcoded)
    const network = rpcUrl.includes('devnet') ? 'devnet' : 'mainnet-beta';

    // Compute portfolio value and percentages
    const solValue = balanceInSol * prices.sol;
    const usdcValue = usdcBalance * prices.usdc;
    const bonkValue = bonkBalance * prices.bonk;
    const jupValue = jupBalance * prices.jup;
    const rayValue = rayBalance * prices.ray;

    const totalPortfolioValue = solValue + usdcValue + bonkValue + jupValue + rayValue;

    const portfolioPercentages = {
      sol: totalPortfolioValue > 0 ? (solValue / totalPortfolioValue) * 100 : 0,
      usdc: totalPortfolioValue > 0 ? (usdcValue / totalPortfolioValue) * 100 : 0,
      bonk: totalPortfolioValue > 0 ? (bonkValue / totalPortfolioValue) * 100 : 0,
      jup: totalPortfolioValue > 0 ? (jupValue / totalPortfolioValue) * 100 : 0,
      ray: totalPortfolioValue > 0 ? (rayValue / totalPortfolioValue) * 100 : 0,
    };

    // Wallet Health Score
    const { score: healthScore, breakdown: healthBreakdown } = calculateHealthScore({
      transactions,
      balanceInSol,
      usdcBalance,
      bonkBalance,
      jupBalance,
      rayBalance,
      portfolioPercentages,
    });

    return NextResponse.json({
      address:      pubKey.toString(),
      balance:      balanceInSol,
      usdcBalance,
      bonkBalance,
      jupBalance,
      rayBalance,
      network,
      status:       walletStatus,
      transactions,
      healthScore,
      healthBreakdown,
      portfolioPercentages,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Internal server error processing the request' },
      { status: 500 }
    );
  }
}
