import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "@/lib/prisma";
import { embeddingsService } from "@/lib/embeddings";
import { logger } from "@/lib/logger";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

// Configurable via env so the model can be upgraded/downgraded without a code change.
// claude-sonnet-5 offers the best balance of quality and cost for document Q&A/RAG.
const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5";
const CONTEXT_TOKENS = 6000;

export const ragService = {
  analyzeResume: async (
    documentId: string,
    userQuery: string
  ): Promise<{
    answer: string;
    citations: Array<{ id: string; content: string; page?: number }>;
    tokensUsed: number;
  }> => {
    try {
      const queryEmbedding = await embeddingsService.generateEmbedding(userQuery);

      const contextChunks = await embeddingsService.searchSimilar(
        queryEmbedding,
        documentId,
        5
      );

      if (contextChunks.length === 0) {
        return {
          answer:
            "I could not find relevant information in the document to answer your question.",
          citations: [],
          tokensUsed: 0,
        };
      }

      const contextText = contextChunks
        .map(
          (chunk, idx) =>
            `[Source ${idx + 1}, Page ${chunk.page || "N/A"}]: ${chunk.content}`
        )
        .join("\n\n");

      const systemPrompt = `You are an expert resume analyzer and career consultant with 40+ years of professional experience. 
Your role is to:
1. Analyze resumes with corporate precision
2. Identify key qualifications, experiences, and achievements
3. Assess career progression and technical competencies
4. Provide actionable insights for career development
5. Highlight strengths and areas for improvement

Always cite specific sections from the document using [Source X] references.
Maintain professional, corporate tone suitable for HR departments and executive reviews.
Be concise but comprehensive in your analysis.`;

      const userPrompt = `Based on the provided resume content, please answer the following question:

Question: ${userQuery}

Document Context:
${contextText}

Please provide a detailed, professional analysis with specific references to the document using [Source X] citations.`;

      let fullResponse = "";
      let tokensUsed = 0;

      const stream = await client.messages.create({
        model: MODEL,
        max_tokens: 2000,
        system: systemPrompt,
        messages: [
          {
            role: "user",
            content: userPrompt,
          },
        ],
        stream: true,
      });

      for await (const event of stream) {
        if (
          event.type === "content_block_delta" &&
          event.delta.type === "text_delta"
        ) {
          fullResponse += event.delta.text;
        }
        if (event.type === "message_delta" && event.usage) {
          tokensUsed = event.usage.output_tokens;
        }
      }

      return {
        answer: fullResponse,
        citations: contextChunks,
        tokensUsed,
      };
    } catch (error) {
      logger.error("RAG analysis failed", error);
      throw new Error("Failed to analyze document");
    }
  },

  generateResumeSummary: async (documentId: string): Promise<string> => {
    try {
      const chunks = await prisma.documentChunk.findMany({
        where: { documentId },
        orderBy: { chunkIndex: "asc" },
        take: 10,
      });

      const fullText = chunks.map((c) => c.content).join("\n");

      const response = await client.messages.create({
        model: MODEL,
        max_tokens: 500,
        system:
          "You are a professional resume analyst. Create a concise executive summary of the resume in 3-4 sentences.",
        messages: [
          {
            role: "user",
            content: `Summarize this resume:\n\n${fullText}`,
          },
        ],
      });

      const content = response.content[0];
      if (content.type === "text") {
        return content.text;
      }

      return "";
    } catch (error) {
      logger.error("Summary generation failed", error);
      throw error;
    }
  },

  extractSkills: async (documentId: string): Promise<string[]> => {
    try {
      const chunks = await prisma.documentChunk.findMany({
        where: { documentId },
        orderBy: { chunkIndex: "asc" },
        take: 15,
      });

      const fullText = chunks.map((c) => c.content).join("\n");

      const response = await client.messages.create({
        model: MODEL,
        max_tokens: 1000,
        system:
          "Extract a JSON array of professional skills from the resume. Return ONLY valid JSON.",
        messages: [
          {
            role: "user",
            content: `Extract skills from this resume and return as JSON array:\n\n${fullText}`,
          },
        ],
      });

      const content = response.content[0];
      if (content.type === "text") {
        try {
          const jsonMatch = content.text.match(/\[.*\]/s);
          if (jsonMatch) {
            return JSON.parse(jsonMatch[0]);
          }
        } catch (parseError) {
          logger.warn("Failed to parse skills JSON", parseError);
        }
      }

      return [];
    } catch (error) {
      logger.error("Skill extraction failed", error);
      throw error;
    }
  },
};
