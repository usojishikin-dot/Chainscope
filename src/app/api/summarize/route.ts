import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';

export async function POST(request: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'AI summary unavailable: GEMINI_API_KEY not configured.' },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { transactions, address } = body;

    if (!transactions || !Array.isArray(transactions)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    // Sanitize transactions (up to 15)
    const recent = transactions.slice(0, 15).map((tx: any) => ({
      date:      tx.blockTime
        ? new Date(tx.blockTime * 1000).toISOString().split('T')[0]
        : 'Unknown',
      type:      String(tx.type      || 'Unknown').substring(0, 50),
      direction: String(tx.direction || 'Unknown').substring(0, 20),
      amount:    String(tx.amountStr || 'N/A').substring(0, 40),
      protocols: Array.isArray(tx.labels) && tx.labels.length > 0
        ? tx.labels.map((l: any) => String(l).substring(0, 30)).join(', ')
        : 'None',
      status:    String(tx.status || 'Unknown').substring(0, 20),
    }));

    // Pre-compute stats
    const sentCount       = recent.filter(t => t.direction === 'Sent').length;
    const receivedCount   = recent.filter(t => t.direction === 'Received').length;
    const interactedCount = recent.filter(t => t.direction === 'Interacted' || t.direction === 'Unknown').length;
    const failedCount     = recent.filter(t => t.status !== 'Success').length;
    const protocols       = [...new Set(
      recent.flatMap(t => t.protocols !== 'None' ? t.protocols.split(', ') : [])
    )];
    const dates          = recent.map(t => t.date).filter(d => d !== 'Unknown').sort();
    const firstActivity  = dates[0]               ?? 'Unknown';
    const latestActivity = dates[dates.length - 1] ?? 'Unknown';
    const activeDays     = new Set(dates).size;

    const truncatedAddress = String(address || '').replace(/[^a-zA-Z0-9]/g, '').substring(0, 44);

    // -------------------------------------------------------------------------
    // System instruction — punchy analyst persona
    // -------------------------------------------------------------------------
    const systemInstruction =
      `You are a sharp Solana on-chain intelligence analyst. Be direct, specific, and concise — no filler.

Rules:
- "Unknown"/"Interacted" direction = smart contract call (swap, vote, NFT). Use type + protocol to describe it. Never call it a data gap.
- State explicitly if the wallet only sends, only receives, or has all-failed txs.
- Base every conclusion on the data. Flag uncertainty when evidence is thin.
- Output ONLY valid markdown using this exact structure — no extra sections, no preamble:

## Wallet Summary
[2–3 punchy sentences]

## Activity Statistics
* Total transactions: 
* First activity: 
* Latest activity: 
* Active days: 
* Incoming transactions: 
* Outgoing transactions: 

## Behavioral Classification
[One sentence label + one sentence rationale]

## Notable Findings
* [Finding 1]
* [Finding 2]
* [Finding 3]

## Unusual Activity
[Bullet anomalies, or: None detected]

## Counterparty Analysis
[Key counterparty patterns, or: Insufficient data]

## Risk Assessment
[Low / Medium / High — one sentence justification]`;

    // -------------------------------------------------------------------------
    // User prompt — stats + raw log
    // -------------------------------------------------------------------------
    const flags = [
      sentCount === 0 && receivedCount > 0 ? '⚠️ RECEIVER-ONLY — no outgoing transfers' : null,
      receivedCount === 0 && sentCount > 0 ? '⚠️ SENDER-ONLY — no incoming transfers'   : null,
      failedCount === recent.length        ? '⚠️ ALL TRANSACTIONS FAILED'               : null,
      failedCount > 0 && failedCount < recent.length ? `⚠️ ${failedCount} failed txs`  : null,
    ].filter(Boolean);

    const prompt =
      `Wallet: ${truncatedAddress}\n\n` +
      `Stats: sent=${sentCount} received=${receivedCount} interactions=${interactedCount} failed=${failedCount} active_days=${activeDays}\n` +
      `Period: ${firstActivity} → ${latestActivity}\n` +
      `Protocols: ${protocols.length > 0 ? protocols.join(', ') : 'none'}\n` +
      (flags.length > 0 ? `Flags: ${flags.join(' | ')}\n` : '') +
      `\nTransactions (newest first):\n${JSON.stringify(recent, null, 2)}\n\n` +
      `Write the report now.`;

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      systemInstruction,
    });

    const result  = await model.generateContent(prompt);
    const summary = result.response.text().trim();

    return NextResponse.json({ summary });
  } catch {
    return NextResponse.json(
      { error: 'Failed to generate AI summary.' },
      { status: 500 }
    );
  }
}
