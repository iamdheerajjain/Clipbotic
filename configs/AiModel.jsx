// This file should only be used on the server side
// Client-side components should call API endpoints instead

import { GoogleGenerativeAI } from "@google/generative-ai";

// Server-side only - this will throw an error if imported on client
if (typeof window !== "undefined") {
  throw new Error("AiModel.jsx cannot be imported on the client side");
}

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("GEMINI_API_KEY environment variable is required");
}

const genAI = new GoogleGenerativeAI(apiKey);

const MODEL_NAME = "gemini-2.5-flash";
const model = genAI.getGenerativeModel({
  model: MODEL_NAME,
});

const generationConfig = {
  temperature: 1,
  topP: 0.95,
  topK: 40,
  maxOutputTokens: 8192,
  responseMimeType: "application/json",
};

// Helper to delay execution
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Retries are bounded by total time, not just a count. Ten attempts at 8-35 s
 * apart meant one request could hold a server slot for over three minutes, which
 * turns a slow upstream into an outage here. Two retries with a short backoff
 * covers a genuine blip; anything past that is a real failure the user should be
 * told about rather than kept waiting for.
 */
const MAX_ATTEMPTS = 3;
const BACKOFF_BASE_MS = 1500;
const RETRY_BUDGET_MS = 20_000;

export const generateScript = {
  sendMessage: async (prompt) => {
    const startedAt = Date.now();
    let attempt = 0;

    while (attempt < MAX_ATTEMPTS) {
      try {
        console.log(
          `AiModel: Generation attempt ${attempt + 1}/${MAX_ATTEMPTS} (${MODEL_NAME})`,
        );

        const chatSession = model.startChat({
          generationConfig,
          history: [],
        });

        const result = await chatSession.sendMessage(prompt);
        return result;
      } catch (error) {
        // Broaden the check for rate limits (429) or Service Unavailable (503)
        const errorCode = error.status || error.response?.status;
        const errorMessage = error.message || "";

        const isTransient =
          errorCode === 429 ||
          errorCode === 503 ||
          errorMessage.includes("429") ||
          errorMessage.includes("Too Many Requests") ||
          errorMessage.includes("quota");

        const waitTime = BACKOFF_BASE_MS * 2 ** attempt;
        const budgetLeft = RETRY_BUDGET_MS - (Date.now() - startedAt);

        if (
          isTransient &&
          attempt < MAX_ATTEMPTS - 1 &&
          budgetLeft > waitTime
        ) {
          console.warn(
            `AiModel: Transient error (${errorCode || errorMessage}). Retrying in ${waitTime}ms...`,
          );
          await delay(waitTime);
          attempt++;
          continue;
        }

        // If not rate limit, out of budget, or max retries reached: give up
        console.error("AI Model error:", errorCode || error?.name);
        throw error;
      }
    }
  },
};
