import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { YoutubeTranscript } from "youtube-transcript";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  }),
);
app.use(express.json({ limit: "2mb" }));

const MODE_INSTRUCTIONS = {
  summary:
    "Write concise, high-signal study notes with: # Title, ## Overview (2-3 sentences), ## Key Concepts (bullet points), and ## Quick Takeaways (3-5 bullets).",
  detailed:
    "Write thorough, well-structured study notes with: # Title, ## Summary, ## Core Sections (using ### subheadings, clear explanations, examples, and definitions), and ## Revision Questions (3-5 questions).",
  cheatsheet:
    "Write a compact exam cheat sheet with: # Title, ## Must-Know Definitions, ## Key Rules / Formulas / Patterns, and ## Common Pitfalls. Keep every bullet short and scannable.",
};

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.post("/api/ai-notes", async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: "Server is missing GEMINI_API_KEY in server/.env.",
    });
  }

  const { videoId = "", videoTitle = "", mode = "detailed", extraText = "" } = req.body || {};
  const cleanExtra = String(extraText || "").trim();
  const cleanVideoId = String(videoId || "").trim();

  let transcriptText = "";
  let transcriptWarning = "";

  if (cleanVideoId && /^[\w-]{11}$/.test(cleanVideoId)) {
    try {
      const items = await YoutubeTranscript.fetchTranscript(cleanVideoId);
      transcriptText = items
        .map((item) => item.text.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .join(" ");
    } catch {
      transcriptWarning =
        "Could not fetch captions automatically for this video.";
    }
  }

  if (!transcriptText && !cleanExtra) {
    return res.status(400).json({
      error: transcriptWarning
        ? `${transcriptWarning} Paste a transcript, rough notes, or topic below and try again.`
        : "Load a YouTube video or paste a transcript/topic to generate notes.",
    });
  }

  // Keep prompt payload bounded so long lectures stay fast and reliable.
  const combinedSource = [
    transcriptText ? `VIDEO TRANSCRIPT:\n${transcriptText.slice(0, 45000)}` : "",
    cleanExtra ? `ADDITIONAL NOTES / INPUT:\n${cleanExtra.slice(0, 15000)}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const styleGuide = MODE_INSTRUCTIONS[mode] || MODE_INSTRUCTIONS.detailed;

  const prompt = [
    "You are an expert study assistant inside FocusLearn.",
    "Convert the provided source into clean, accurate Markdown study notes.",
    "Do not invent facts that aren't supported by the source or standard definitions of the named concepts.",
    styleGuide,
    videoTitle ? `Lesson title: ${videoTitle}` : "",
    "",
    combinedSource,
  ]
    .filter(Boolean)
    .join("\n");

 const MODELS = [
    "gemini-3.8-flash",
    "gemini-3.6-flash",
    "gemini-3.5-flash-lite",
    "gemini-3.1-flash-lite",
  ];

  const ai = new GoogleGenAI({ apiKey });
  let lastError = null;

  for (const model of MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
      });

      const notes = response.text?.trim();
      if (notes) {
        return res.json({
          notes,
          model,
          usedTranscript: Boolean(transcriptText),
          warning: transcriptWarning || undefined,
        });
      }
    } catch (err) {
      lastError = err;
      console.warn(`Model ${model} failed (${err?.status || "error"}), trying next...`);
    }
  }

  console.error("AI Notes error (all models failed):", lastError);
  const status = lastError?.status === 503 || lastError?.status === 429 ? lastError.status : 500;
  return res.status(status).json({
    error:
      status === 503
        ? "Gemini is temporarily overloaded. Please wait a few seconds and try again."
        : status === 429
          ? "Rate limit reached on the free tier. Wait a minute and try again."
          : "Failed to generate notes from Gemini API. Check your API key and server logs.",
  });
});
app.listen(PORT, () => {
  console.log(`FocusLearn server running on http://localhost:${PORT}`);
});