import { WorkloadInputSchema, type WorkloadInput } from './types';

export interface AiParseResult {
  workload: WorkloadInput;
  engine: 'huggingface' | 'heuristic-fallback';
  explanation: string;
}

/**
 * Deterministic local parser for plain-English workload descriptions.
 * Always produces a valid 24-hour WorkloadInput even when no external API token is set.
 */
function parseLocally(prompt: string): AiParseResult {
  const text = prompt.toLowerCase();

  // Extract users
  let users = 200;
  const userMatch = text.match(/(\d[\d,]*)\s*(?:users?|students?|people|employees?|customers?|members?|staff)/i);
  if (userMatch) {
    users = Math.max(1, Math.min(500000, parseInt(userMatch[1].replace(/,/g, ''), 10)));
  }

  // Extract storage GB (handle TB -> GB)
  let storageGb = 100;
  const tbStorage = text.match(/(\d+(?:\.\d+)?)\s*tb\s*(?:of\s*)?(?:storage|data|disk|files?|space|db|database)?/i);
  const gbStorage = text.match(/(\d+(?:\.\d+)?)\s*gb\s*(?:of\s*)?(?:storage|data|disk|files?|space|db|database)/i);
  if (tbStorage) {
    storageGb = Math.round(parseFloat(tbStorage[1]) * 1024);
  } else if (gbStorage) {
    storageGb = Math.round(parseFloat(gbStorage[1]));
  }

  // Extract egress/transfer GB
  let dataOutGb = 200;
  const egressMatch = text.match(/(\d+(?:\.\d+)?)\s*(tb|gb)\s*(?:of\s*)?(?:egress|transfer|bandwidth|outbound|data[- ]?out|traffic)/i);
  if (egressMatch) {
    const val = parseFloat(egressMatch[1]);
    dataOutGb = Math.round(egressMatch[2].toLowerCase() === 'tb' ? val * 1024 : val);
  }

  // Extract peak RPS if explicitly mentioned
  let explicitPeakRps: number | null = null;
  const rpsMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:req\/s|rps|requests?\s*(?:per|\/)\s*sec(?:ond)?)/i);
  if (rpsMatch) {
    explicitPeakRps = Math.max(1, Math.round(parseFloat(rpsMatch[1])));
  }

  // Flags
  const osControlNeeded =
    /\b(root|ssh|kernel|custom os|docker|linux admin|os[- ]level|custom drivers?|legacy|full control|gpu driver|bare metal)\b/i.test(
      text
    );
  const dataMustStayOnCampus =
    /\b(on[- ]?campus|on[- ]?prem|campus only|private data|confidential|sensitive|residency|must stay|local server|compliance|hospital|student records|grades)\b/i.test(
      text
    );
  const sharedConsortium =
    /\b(consortium|partner colleges?|multiple colleges?|inter[- ]?college|aktu|shared university|community cloud)\b/i.test(
      text
    );

  // Pick curve shape based on domain keywords
  let curveShape: 'food' | 'office' | 'event' | 'steady' = 'office';
  if (/\b(food|delivery|lunch|dinner|restaurant|canteen|order)\b/i.test(text)) {
    curveShape = 'food';
  } else if (/\b(hackathon|exam|result|flash sale|ticket|spike|deadline|burst)\b/i.test(text)) {
    curveShape = 'event';
  } else if (/\b(crm|internal|steady|constant|24\/7|flat|always[- ]?on)\b/i.test(text)) {
    curveShape = 'steady';
  }

  const baseShapes: Record<typeof curveShape, number[]> = {
    food: [0.05, 0.04, 0.03, 0.02, 0.03, 0.05, 0.08, 0.12, 0.18, 0.22, 0.32, 0.65, 0.92, 0.80, 0.42, 0.25, 0.30, 0.48, 0.78, 1.0, 0.90, 0.60, 0.30, 0.12],
    office: [0.04, 0.03, 0.02, 0.02, 0.03, 0.05, 0.10, 0.25, 0.55, 0.88, 1.0, 0.85, 0.65, 0.78, 0.92, 0.85, 0.68, 0.40, 0.25, 0.16, 0.12, 0.08, 0.06, 0.05],
    event: [0.04, 0.03, 0.02, 0.02, 0.03, 0.04, 0.06, 0.10, 0.18, 0.26, 0.30, 0.28, 0.22, 0.26, 0.30, 0.34, 0.38, 0.45, 0.58, 0.72, 0.84, 0.94, 1.0, 0.32],
    steady: [0.55, 0.50, 0.48, 0.48, 0.50, 0.58, 0.70, 0.82, 0.92, 1.0, 0.98, 0.95, 0.88, 0.94, 0.98, 0.96, 0.90, 0.80, 0.72, 0.68, 0.65, 0.60, 0.58, 0.56],
  };

  const inferredPeak = explicitPeakRps ?? Math.max(40, Math.min(2000, Math.round(users * 0.45)));
  const trafficCurve = baseShapes[curveShape].map((m) => Math.max(1, Math.round(m * inferredPeak)));

  // Build concise name
  const cleaned = prompt.trim().replace(/\s+/g, ' ');
  const name = cleaned.length > 44 ? `${cleaned.slice(0, 41)}...` : cleaned || 'AI Parsed Workload';

  const workload: WorkloadInput = {
    name,
    users,
    trafficCurve,
    storageGb,
    dataOutGb,
    osControlNeeded,
    dataMustStayOnCampus,
    sharedConsortium,
    preferredIaasSize: 'auto',
  };

  return {
    workload,
    engine: 'heuristic-fallback',
    explanation: `Parsed locally using CloudWise rule-based NLP (${users} users, ~${inferredPeak} peak req/s ${curveShape} profile, ${storageGb} GB storage, ${dataOutGb} GB egress${osControlNeeded ? ', OS control' : ''}${dataMustStayOnCampus ? ', on-campus data' : ''}${sharedConsortium ? ', consortium' : ''}). Set HF_API_TOKEN to use Hugging Face LLM extraction.`,
  };
}

/**
 * Optional AI Bonus: tries Hugging Face Router / Inference API if HF_API_TOKEN is set
 * (card-free free tier). Gracefully falls back to deterministic local parsing.
 */
export async function parseWorkloadDescription(description: string): Promise<AiParseResult> {
  const token = process.env.HF_API_TOKEN?.trim();
  if (!token) {
    return parseLocally(description);
  }

  try {
    const systemPrompt =
      'Extract a JSON object with keys: name (string), users (int), trafficCurve (array of 24 non-negative ints representing hourly req/s from 00:00 to 23:00), storageGb (number), dataOutGb (number), osControlNeeded (boolean), dataMustStayOnCampus (boolean), sharedConsortium (boolean), preferredIaasSize ("auto"). Return ONLY valid JSON, no markdown fences.';

    const response = await fetch('https://router.huggingface.co/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'Qwen/Qwen2.5-7B-Instruct',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: description },
        ],
        temperature: 0.1,
        max_tokens: 400,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return parseLocally(description);
    }

    const data = await response.json();
    const rawContent: string = data?.choices?.[0]?.message?.content ?? '';
    const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return parseLocally(description);
    }

    const parsed = WorkloadInputSchema.safeParse(JSON.parse(jsonMatch[0]));
    if (!parsed.success) {
      return parseLocally(description);
    }

    return {
      workload: parsed.data,
      engine: 'huggingface',
      explanation: 'Extracted automatically using Hugging Face Inference API (Qwen2.5-7B-Instruct).',
    };
  } catch {
    return parseLocally(description);
  }
}
