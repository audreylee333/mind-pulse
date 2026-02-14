const BEM_BASE_URL = "https://api.bem.ai";
const BEM_API_KEY = process.env.BEM_API_KEY || "";

const FUNCTION_NAME = "journal-sentiment-analyzer";
const WORKFLOW_NAME = "journal-sentiment-workflow";

const SENTIMENT_SCHEMA = {
  type: "object",
  required: ["sentiment", "confidence"],
  properties: {
    sentiment: {
      type: "string",
      description:
        "The emotional tone of the journal entry. Must be exactly one of: THRIVING, POSITIVE, HOPEFUL, NEUTRAL, COULD BE BETTER, STRUGGLING, DIFFICULT. Use THRIVING for exceptionally positive entries. Use POSITIVE for generally good entries. Use HOPEFUL for entries that show optimism despite challenges. Use NEUTRAL for entries that are neither clearly positive nor negative. Use COULD BE BETTER for entries that lean negative but aren't deeply distressed. Use STRUGGLING for clearly difficult emotions. Use DIFFICULT for entries expressing severe distress or crisis.",
    },
    confidence: {
      type: "number",
      description: "Confidence score between 0 and 1",
    },
    summary: {
      type: "string",
      description: "A brief 5-10 word summary of the emotional tone",
    },
  },
};

const VALID_SENTIMENTS = [
  "THRIVING",
  "POSITIVE",
  "HOPEFUL",
  "NEUTRAL",
  "COULD BE BETTER",
  "STRUGGLING",
  "DIFFICULT",
];

let setupComplete = false;

async function bemFetch(path: string, options: RequestInit = {}) {
  return fetch(`${BEM_BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      "x-api-key": BEM_API_KEY,
      ...options.headers,
    },
  });
}

async function ensureFunctionExists(): Promise<boolean> {
  const checkRes = await bemFetch(`/v2/functions/${FUNCTION_NAME}`);
  if (checkRes.ok) return true;

  const createRes = await bemFetch("/v2/functions", {
    method: "POST",
    body: JSON.stringify({
      functionName: FUNCTION_NAME,
      type: "transform",
      displayName: "Journal Sentiment Analyzer",
      outputSchemaName: "JournalSentiment",
      outputSchema: SENTIMENT_SCHEMA,
      tags: ["sentiment", "journal", "wellness"],
    }),
  });

  if (!createRes.ok) {
    const err = await createRes.text();
    console.error("BEM: Failed to create function:", err);
    return false;
  }
  console.log("BEM: Created sentiment analysis function");
  return true;
}

async function ensureWorkflowExists(): Promise<boolean> {
  const checkRes = await bemFetch(`/v2/workflows/${WORKFLOW_NAME}`);
  if (checkRes.ok) return true;

  const createRes = await bemFetch("/v2/workflows", {
    method: "POST",
    body: JSON.stringify({
      name: WORKFLOW_NAME,
      displayName: "Journal Sentiment Workflow",
      tags: ["sentiment", "journal"],
      mainFunction: { name: FUNCTION_NAME },
    }),
  });

  if (!createRes.ok) {
    const err = await createRes.text();
    console.error("BEM: Failed to create workflow:", err);
    return false;
  }
  console.log("BEM: Created sentiment analysis workflow");
  return true;
}

async function setupBem(): Promise<boolean> {
  if (setupComplete) return true;
  if (!BEM_API_KEY) {
    console.warn("BEM: No API key configured, skipping setup");
    return false;
  }

  try {
    const fnOk = await ensureFunctionExists();
    if (!fnOk) return false;
    const wfOk = await ensureWorkflowExists();
    if (!wfOk) return false;
    setupComplete = true;
    console.log("BEM: Setup complete");
    return true;
  } catch (err) {
    console.error("BEM: Setup failed:", err);
    return false;
  }
}

async function pollForCompletion(callId: string, maxAttempts = 30, intervalMs = 2000): Promise<void> {
  for (let i = 0; i < maxAttempts; i++) {
    const res = await bemFetch(`/v2/calls/${callId}`);
    if (!res.ok) throw new Error(`BEM: Failed to poll call ${callId}`);

    const data = await res.json();
    const status = data.call?.status;

    if (status === "completed") return;
    if (status === "failed" || status === "error") {
      throw new Error(`BEM: Call ${callId} failed`);
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error(`BEM: Timed out waiting for call ${callId}`);
}

async function getEventResult(referenceId: string): Promise<any> {
  const res = await bemFetch(
    `/v1-alpha/events?functionName=${FUNCTION_NAME}&referenceIDs=${referenceId}&limit=1`
  );
  if (!res.ok) throw new Error("BEM: Failed to fetch events");

  const data = await res.json();
  return data.events?.[0]?.transformedContent || null;
}

export async function analyzeSentiment(journalText: string): Promise<string> {
  const ready = await setupBem();
  if (!ready) return "NEUTRAL";

  try {
    const base64Content = Buffer.from(journalText).toString("base64");
    const referenceId = `journal-${Date.now()}`;

    const callRes = await bemFetch("/v2/calls", {
      method: "POST",
      body: JSON.stringify({
        calls: [
          {
            workflowName: WORKFLOW_NAME,
            callReferenceID: referenceId,
            input: {
              singleFile: {
                inputType: "text",
                inputContent: base64Content,
              },
            },
          },
        ],
      }),
    });

    if (!callRes.ok) {
      const err = await callRes.text();
      console.error("BEM: Failed to create call:", err);
      return "NEUTRAL";
    }

    const callData = await callRes.json();
    const callId = callData.calls?.[0]?.callID;
    if (!callId) {
      console.error("BEM: No call ID returned");
      return "NEUTRAL";
    }

    console.log(`BEM: Submitted journal for analysis, callID: ${callId}`);

    await pollForCompletion(callId);

    const transformedContent = await getEventResult(referenceId);

    if (transformedContent?.sentiment) {
      const sentiment = transformedContent.sentiment.toUpperCase().trim();
      if (VALID_SENTIMENTS.includes(sentiment)) {
        console.log(`BEM: Sentiment result: ${sentiment} (confidence: ${transformedContent.confidence})`);
        return sentiment;
      }
    }

    console.warn("BEM: Could not extract valid sentiment, defaulting to NEUTRAL");
    return "NEUTRAL";
  } catch (err) {
    console.error("BEM: Sentiment analysis failed:", err);
    return "NEUTRAL";
  }
}
