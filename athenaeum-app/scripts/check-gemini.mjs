import nextEnv from "@next/env";

const usesShellKey = Boolean(process.env.GEMINI_API_KEY?.trim());
nextEnv.loadEnvConfig(process.cwd(), true, { info() {}, error() {} });
const key = process.env.GEMINI_API_KEY?.trim();

if (!key) {
  console.error("GEMINI_API_KEY is missing. Set it in athenaeum-app/.env.local.");
  process.exitCode = 1;
} else {
  console.log(`Gemini key source: ${usesShellKey ? "process environment" : "Next.js environment files"}.`);
  const models = [
    ["gemini-3.5-flash-lite", "generateContent"],
    ["gemini-embedding-001", "embedContent"],
  ];

  for (const [model, operation] of models) {
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}`, {
        headers: { "x-goog-api-key": key },
        signal: AbortSignal.timeout(10_000),
        redirect: "error",
      });
      const data = await response.json();
      if (!response.ok || !data.supportedGenerationMethods?.includes(operation)) {
        const details = data?.error?.details;
        const invalidKey = response.status === 401 || (
          Array.isArray(details) && details.some((detail) => detail?.reason === "API_KEY_INVALID")
        );
        console.error(`${model}: ${invalidKey ? "API key rejected" : `model check failed (HTTP ${response.status})`}.`);
        process.exitCode = 1;
      } else {
        console.log(`${model}: ${operation} is available.`);
      }
    } catch {
      console.error(`${model}: could not reach Gemini to verify model access.`);
      process.exitCode = 1;
    }
  }
}
