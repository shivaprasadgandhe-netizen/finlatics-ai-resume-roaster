import { OpenAI } from "openai";
import { prisma } from "@/lib/prisma";
import { logger } from "@/lib/logger";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

const EMBEDDING_MODEL = "text-embedding-3-small";
const EMBEDDING_DIMENSION = 1536;

export const embeddingsService = {
  generateEmbedding: async (text: string): Promise<number[]> => {
    try {
      const response = await openai.embeddings.create({
        model: EMBEDDING_MODEL,
        input: text,
      });

      if (!response.data || response.data.length === 0) {
        throw new Error("No embedding returned");
      }

      return response.data[0].embedding;
    } catch (error) {
      logger.error("Failed to generate embedding", error);
      throw new Error("Failed to generate embedding");
    }
  },

  storeEmbedding: async (
    chunkId: string,
    documentId: string,
    embedding: number[]
  ) => {
    try {
      await prisma.documentEmbedding.create({
        data: {
          chunkId,
          documentId,
          embedding: JSON.stringify(embedding),
          model: EMBEDDING_MODEL,
          tokens: Math.ceil(embedding.length / 4),
        },
      });
    } catch (error) {
      logger.error("Failed to store embedding", error);
      throw error;
    }
  },

  cosineSimilarity: (a: number[], b: number[]): number => {
    if (a.length !== b.length) {
      throw new Error("Vectors must have the same dimension");
    }

    let dotProduct = 0;
    let magnitudeA = 0;
    let magnitudeB = 0;

    for (let i = 0; i < a.length; i++) {
      dotProduct += a[i] * b[i];
      magnitudeA += a[i] * a[i];
      magnitudeB += b[i] * b[i];
    }

    magnitudeA = Math.sqrt(magnitudeA);
    magnitudeB = Math.sqrt(magnitudeB);

    if (magnitudeA === 0 || magnitudeB === 0) {
      return 0;
    }

    return dotProduct / (magnitudeA * magnitudeB);
  },

  searchSimilar: async (
    queryEmbedding: number[],
    documentId: string,
    topK: number = 5
  ): Promise<
    Array<{
      id: string;
      content: string;
      similarity: number;
      page?: number;
    }>
  > => {
    try {
      const embeddings = await prisma.documentEmbedding.findMany({
        where: { documentId },
        include: {
          chunk: {
            select: {
              id: true,
              content: true,
              startPage: true,
              endPage: true,
            },
          },
        },
      });

      const scored = embeddings.map((emb) => {
        const storedEmbedding = JSON.parse(emb.embedding);
        const similarity = embeddingsService.cosineSimilarity(
          queryEmbedding,
          storedEmbedding
        );
        return {
          id: emb.chunk.id,
          content: emb.chunk.content,
          similarity,
          page: emb.chunk.startPage,
        };
      });

      return scored.sort((a, b) => b.similarity - a.similarity).slice(0, topK);
    } catch (error) {
      logger.error("Search failed", error);
      throw error;
    }
  },

  processDocumentChunks: async (
    documentId: string,
    chunks: string[]
  ): Promise<void> => {
    try {
      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        const embedding = await embeddingsService.generateEmbedding(chunk);

        const dbChunk = await prisma.documentChunk.create({
          data: {
            documentId,
            chunkIndex: i,
            content: chunk,
            tokens: Math.ceil(chunk.length / 4),
          },
        });

        await embeddingsService.storeEmbedding(
          dbChunk.id,
          documentId,
          embedding
        );
      }

      logger.info("Document chunks processed", { documentId, count: chunks.length });
    } catch (error) {
      logger.error("Failed to process document chunks", error);
      throw error;
    }
  },
};
