import Anthropic from "@anthropic-ai/sdk";
import { config } from "../config.js";

const client = new Anthropic({
  apiKey: config.anthropicApiKey,
  maxRetries: 3, // SDK-Retry bei 429/5xx
});

// Läuft mit, damit wir am Ende wissen, was der Run gekostet hat
export const usageTracker = { inputTokens: 0, outputTokens: 0, searches: 0 };

/**
 * Ein Claude-Call, optional mit Websuche.
 * Behandelt "pause_turn" (Server-Tools können den Turn unterbrechen)
 * und sammelt Token-/Such-Verbrauch für die Kostenübersicht.
 */
export async function ask({ system, prompt, maxTokens = 4096, webSearch = false, maxSearches = 5 }) {
  const tools = webSearch
    ? [
        {
          type: "web_search_20250305",
          name: "web_search",
          max_uses: maxSearches,
          user_location: {
            type: "approximate",
            country: "DE",
            timezone: "Europe/Berlin",
          },
        },
      ]
    : undefined;

  let messages = [{ role: "user", content: prompt }];
  let response;

  // pause_turn-Schleife: max. 5 Fortsetzungen
  for (let i = 0; i < 5; i++) {
    response = await client.messages.create({
      model: config.model,
      max_tokens: maxTokens,
      system,
      messages,
      ...(tools ? { tools } : {}),
    });

    usageTracker.inputTokens += response.usage?.input_tokens ?? 0;
    usageTracker.outputTokens += response.usage?.output_tokens ?? 0;
    usageTracker.searches +=
      response.usage?.server_tool_use?.web_search_requests ?? 0;

    if (response.stop_reason === "pause_turn") {
      messages = [...messages, { role: "assistant", content: response.content }];
      continue;
    }
    break;
  }

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");

  return text;
}
