import pdfParse from "pdf-parse";
import crypto from "crypto";
import { logger } from "@/lib/logger";

const MAX_CHUNK_SIZE = 500; // tokens
const CHUNK_OVERLAP = 50; // tokens

export const pdfProcessor = {
  extractText: async (buffer: Buffer): Promise<string> => {
    try {
      const data = await pdfParse(buffer);
      return data.text || "";
    } catch (error) {
      logger.error("PDF extraction failed", error);
      throw new Error("Failed to extract text from PDF");
    }
  },

  getPageCount: async (buffer: Buffer): Promise<number> => {
    try {
      const data = await pdfParse(buffer);
      return data.numpages || 0;
    } catch (error) {
      logger.error("Failed to get page count", error);
      return 0;
    }
  },

  calculateHash: (buffer: Buffer): string => {
    return crypto.createHash("sha256").update(buffer).digest("hex");
  },

  validatePDF: (buffer: Buffer): boolean => {
    const header = buffer.toString("latin1", 0, 5);
    return header === "%PDF-";
  },

  chunkText: (text: string): string[] => {
    const words = text.split(/\s+/);
    const chunks: string[] = [];
    let currentChunk: string[] = [];
    let currentTokenCount = 0;

    for (const word of words) {
      const wordTokens = Math.ceil(word.length / 4);

      if (currentTokenCount + wordTokens > MAX_CHUNK_SIZE) {
        if (currentChunk.length > 0) {
          chunks.push(currentChunk.join(" "));
        }

        currentChunk = [word];
        currentTokenCount = wordTokens;
      } else {
        currentChunk.push(word);
        currentTokenCount += wordTokens;
      }
    }

    if (currentChunk.length > 0) {
      chunks.push(currentChunk.join(" "));
    }

    return chunks;
  },

  validateFileSize: (fileSize: number, maxSizeMB: number = 50): boolean => {
    const maxSizeBytes = maxSizeMB * 1024 * 1024;
    return fileSize <= maxSizeBytes;
  },

  validateMimeType: (mimeType: string): boolean => {
    const allowed = ["application/pdf"];
    return allowed.includes(mimeType);
  },

  estimateTokenCount: (text: string): number => {
    return Math.ceil(text.length / 4);
  },
};
