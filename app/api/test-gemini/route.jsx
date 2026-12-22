// Uses GEMINI_API_KEY directly: server runtime only
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import {
  GoogleGenerativeAI,
  HarmCategory,
  HarmBlockThreshold,
} from "@google/generative-ai";

import { withApi } from "@/lib/security";
import { ServiceUnavailableError } from "@/lib/error-handler";

/**
 * A connectivity probe, not a feature. It spends API quota and reports which
 * model answered, so it is dev-only (404 in production) and still needs a signed
 * in session.
 */
export const GET = withApi(
  {
    auth: "required",
    body: false,
    methods: ["GET"],
    devOnly: true,
    rateLimit: { limit: 5, windowMs: 60_000 },
  },
  async () => {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return NextResponse.json({
        success: false,
        configured: false,
        message: "GEMINI_API_KEY is not configured",
        model: "gemini-1.5-flash",
      });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash",
      safetySettings: [
        {
          category: HarmCategory.HARM_CATEGORY_HARASSMENT,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
        {
          category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
          threshold: HarmBlockThreshold.BLOCK_NONE,
        },
      ],
    });

    try {
      const result = await model.generateContent("Hello, can you hear me?");
      return NextResponse.json({
        success: true,
        text: result.response.text(),
        model: "gemini-1.5-flash",
      });
    } catch (error) {
      // Upstream text can contain the API key's project name or quota detail
      console.error("Gemini probe failed:", error?.message);
      throw new ServiceUnavailableError("The model did not answer");
    }
  },
);
