import crypto from "crypto";
import CryptoJS from "crypto-js";

const ALGORITHM = "aes-256-gcm";
const SALT_LENGTH = 16;
const TAG_LENGTH = 16;
const IV_LENGTH = 12;

export const encryption = {
  encryptData: (plaintext: string, key?: string): string => {
    const encryptionKey = key || process.env.ENCRYPTION_KEY;
    if (!encryptionKey) {
      throw new Error("ENCRYPTION_KEY is not defined");
    }

    const iv = crypto.randomBytes(IV_LENGTH);
    const keyBuffer = crypto.scryptSync(encryptionKey, "salt", 32);

    const cipher = crypto.createCipheriv(ALGORITHM, keyBuffer, iv);
    let encrypted = cipher.update(plaintext, "utf-8", "hex");
    encrypted += cipher.final("hex");

    const tag = cipher.getAuthTag();

    return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted}`;
  },

  decryptData: (encrypted: string, key?: string): string => {
    const encryptionKey = key || process.env.ENCRYPTION_KEY;
    if (!encryptionKey) {
      throw new Error("ENCRYPTION_KEY is not defined");
    }

    const parts = encrypted.split(":");
    if (parts.length !== 3) {
      throw new Error("Invalid encrypted data format");
    }

    const iv = Buffer.from(parts[0], "hex");
    const tag = Buffer.from(parts[1], "hex");
    const encryptedData = parts[2];

    const keyBuffer = crypto.scryptSync(encryptionKey, "salt", 32);

    const decipher = crypto.createDecipheriv(ALGORITHM, keyBuffer, iv);
    decipher.setAuthTag(tag);

    let decrypted = decipher.update(encryptedData, "hex", "utf-8");
    decrypted += decipher.final("utf-8");

    return decrypted;
  },

  hashPassword: async (password: string): Promise<string> => {
    const bcrypt = require("bcryptjs");
    const salt = await bcrypt.genSalt(12);
    return bcrypt.hash(password, salt);
  },

  comparePassword: async (
    password: string,
    hash: string
  ): Promise<boolean> => {
    const bcrypt = require("bcryptjs");
    return bcrypt.compare(password, hash);
  },

  generateSecureToken: (length: number = 32): string => {
    return crypto.randomBytes(length).toString("hex");
  },

  hashString: (data: string): string => {
    return crypto.createHash("sha256").update(data).digest("hex");
  },

  encryptPDF: (pdfBuffer: Buffer, password: string): string => {
    const encrypted = CryptoJS.AES.encrypt(
      pdfBuffer.toString("base64"),
      password
    ).toString();
    return encrypted;
  },

  decryptPDF: (encrypted: string, password: string): Buffer => {
    const decrypted = CryptoJS.AES.decrypt(encrypted, password).toString(
      CryptoJS.enc.Utf8
    );
    return Buffer.from(decrypted, "base64");
  },

  generateApiKey: (): { key: string; hash: string } => {
    const key = crypto.randomBytes(32).toString("hex");
    const hash = crypto.createHash("sha256").update(key).digest("hex");
    return { key, hash };
  },
};
