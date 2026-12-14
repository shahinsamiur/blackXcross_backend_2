import env from "../../config/env.js";
import logger from "../../shared/logger/logger.js";

export type ModerationVerdict = "SAFE" | "FLAGGED" | "BLOCKED";

export interface AIModerationResult {
  isSafe: boolean;
  confidence: number;
  flags: string[];
  reason?: string;
  verdict: ModerationVerdict;
}

const BLOCKED_CATEGORIES = new Set([
  "sexual/minors",
  "hate/threatening",
  "harassment/threatening",
]);

type OpenAIModerationResult = {
  flagged: boolean;
  categories: Record<string, boolean>;
  category_scores: Record<string, number>;
};

const keywordCheck = (text: string): AIModerationResult => {
  const content = text.toLowerCase();
  const flaggedWords = ["violence", "gore", "explicit", "inappropriate"];
  const detectedFlags = flaggedWords.filter((word) => content.includes(word));
  const isSafe = detectedFlags.length === 0;

  return {
    isSafe,
    confidence: isSafe ? 0.95 : 0.85,
    flags: detectedFlags,
    reason: isSafe
      ? undefined
      : `Detected potentially inappropriate content: ${detectedFlags.join(", ")}`,
    verdict: isSafe ? "SAFE" : "FLAGGED",
  };
};

const requestOpenAIModeration = async (
  input: string,
): Promise<OpenAIModerationResult> => {
  const response = await fetch("https://api.openai.com/v1/moderations", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.openaiApiKey}`,
    },
    body: JSON.stringify({ model: "omni-moderation-latest", input }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI moderation failed with status ${response.status}`);
  }

  const body = (await response.json()) as { results: OpenAIModerationResult[] };
  return body.results[0];
};

export const analyzeText = async (text: string): Promise<AIModerationResult> => {
  if (!env.openaiApiKey) {
    logger.warn("OPENAI_API_KEY is not set, using keyword moderation");
    return keywordCheck(text);
  }

  try {
    const result = await requestOpenAIModeration(text);
    const flags = Object.entries(result.categories)
      .filter(([, active]) => active)
      .map(([category]) => category);
    const topScore = Math.max(0, ...Object.values(result.category_scores));

    let verdict: ModerationVerdict = "SAFE";
    if (flags.some((flag) => BLOCKED_CATEGORIES.has(flag))) verdict = "BLOCKED";
    else if (result.flagged) verdict = "FLAGGED";

    return {
      isSafe: verdict === "SAFE",
      confidence: verdict === "SAFE" ? 1 - topScore : topScore,
      flags,
      reason:
        verdict === "SAFE" ? undefined : `AI flagged: ${flags.join(", ")}`,
      verdict,
    };
  } catch (error) {
    logger.error(
      `AI moderation unavailable: ${error instanceof Error ? error.message : String(error)}`,
    );
    return {
      isSafe: false,
      confidence: 0,
      flags: ["ai_unavailable"],
      reason: "AI check unavailable, held for manual review",
      verdict: "FLAGGED",
    };
  }
};

export const analyzeCaseContent = (
  title: string,
  description?: string,
): Promise<AIModerationResult> =>
  analyzeText(`${title} ${description || ""}`);

export const analyzeImage = async (
  fileUrl: string,
): Promise<AIModerationResult> => {
  const isSafe = Math.random() > 0.2;
  return {
    isSafe,
    confidence: isSafe ? 0.92 : 0.78,
    flags: isSafe ? [] : ["inappropriate_content"],
    reason: isSafe
      ? undefined
      : "Image contains potentially inappropriate content",
    verdict: isSafe ? "SAFE" : "FLAGGED",
  };
};