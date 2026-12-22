// Reads GEMINI_API_KEY and calls out to Google: server runtime only
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";

import { generateScript } from "@/configs/AiModel";
import { BODY_LIMITS, withApi } from "@/lib/security";
import { validators } from "@/lib/validation";
import { ServiceUnavailableError, ValidationError } from "@/lib/error-handler";

const SCRIPT_PROMPT = `Write two different engaging scripts for 30 seconds on Topic: {topic}
Requirements:
- Each script should be exactly 30 seconds when read aloud (approximately 75-90 words)
- Make them engaging and suitable for YouTube shorts
- Use simple, clear language
- Include a hook at the beginning
- End with a call to action or thought-provoking statement
- Do not add scene descriptions or camera directions
- Do not add anything in brackets or parentheses
- Just return the plain story text

Return the response in this exact JSON format:
{
  "scripts": [
    { "content": "First script content here..." },
    { "content": "Second script content here..." }
  ]
}`;

/**
 * The topic is the only user-controlled text that reaches the model. Collapsing
 * whitespace and refusing line breaks means it cannot close the instruction block
 * and append its own, and the length cap keeps a prompt-cost DoS off the table.
 */
const TOPIC_MAX = 160;

function prepareTopic(rawTopic) {
  const topic = validators.string(rawTopic, "topic", {
    required: true,
    minLength: 2,
    maxLength: TOPIC_MAX,
  });

  if (/[\r\n]/.test(topic)) {
    throw new ValidationError("Topic must be a single line", "topic");
  }

  return topic.replace(/\s+/g, " ");
}

/** Strip markdown fences, then parse, tolerating prose around the JSON. */
function parseModelJson(rawText) {
  let cleaned = rawText.trim();

  if (cleaned.startsWith("```json")) cleaned = cleaned.slice(7);
  else if (cleaned.startsWith("```")) cleaned = cleaned.slice(3);

  const fenceEnd = cleaned.lastIndexOf("```");
  if (fenceEnd >= 0) cleaned = cleaned.slice(0, fenceEnd);

  cleaned = cleaned.trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("unparseable");
    return JSON.parse(match[0]);
  }
}

async function readModelText(result) {
  if (!result) throw new Error("no response");

  try {
    return result.response ? await result.response.text() : await result.text();
  } catch (textError) {
    console.error("Could not read model response:", textError?.message);
    throw new Error("unreadable response");
  }
}

// Body is a topic string; eight kilobytes is already generous
export const POST = withApi(
  {
    auth: "required",
    permission: "script:generate",
    body: BODY_LIMITS.tiny,
    methods: ["POST"],
  },
  async (req, { body, session }) => {
    const sanitizedTopic = prepareTopic(body?.topic);

    console.log("Generating script", {
      userId: session.userId,
      length: sanitizedTopic.length,
    });

    let result;
    try {
      result = await generateScript.sendMessage(
        SCRIPT_PROMPT.replace("{topic}", sanitizedTopic),
      );
    } catch (apiError) {
      // The upstream message can name models, keys or quotas — log it, don't send it
      console.error("Script model call failed:", {
        name: apiError?.name,
        message: apiError?.message,
      });
      throw new ServiceUnavailableError(
        "The script service is unavailable right now, try again shortly",
      );
    }

    const rawText = await readModelText(result);
    if (!rawText || !rawText.trim()) {
      throw new ServiceUnavailableError("The model returned no text");
    }

    let json;
    try {
      json = parseModelJson(rawText);
    } catch {
      console.error("Script response was not JSON:", rawText.slice(0, 400));
      throw new ServiceUnavailableError("The scripts came back unreadable");
    }

    if (!json || !Array.isArray(json.scripts)) {
      console.error("Script response had an unexpected shape");
      throw new ServiceUnavailableError(
        "The model returned an unexpected shape",
      );
    }

    const scripts = json.scripts
      .filter((script) => typeof script?.content === "string")
      .map((script) => ({ content: script.content.trim().slice(0, 4000) }))
      .filter((script) => script.content.length > 0)
      .slice(0, 5);

    if (scripts.length === 0) {
      throw new ServiceUnavailableError("No scripts came back");
    }

    return NextResponse.json({ scripts });
  },
);
