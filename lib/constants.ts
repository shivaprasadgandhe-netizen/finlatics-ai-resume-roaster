export const APP_NAME = "Finlatics AI Resume Roaster";
export const APP_DESCRIPTION = "Enterprise-grade AI Resume Analysis with Document RAG";
export const APP_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";

export const SECURITY = {
  MAX_LOGIN_ATTEMPTS: 5,
  LOCK_DURATION_MS: 30 * 60 * 1000, // 30 minutes
  SESSION_EXPIRY_HOURS: 24,
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_SALT_ROUNDS: 12,
};

export const FILE_LIMITS = {
  MAX_FILE_SIZE_MB: 50,
  MAX_FILE_SIZE_BYTES: 50 * 1024 * 1024,
  ALLOWED_MIMETYPES: ["application/pdf"],
};

export const EMBEDDINGS = {
  MODEL: "text-embedding-3-small",
  DIMENSION: 1536,
  CHUNK_SIZE: 500,
  CHUNK_OVERLAP: 50,
  TOP_K: 5,
};

export const RATE_LIMITING = {
  WINDOW_MS: 15 * 60 * 1000, // 15 minutes
  MAX_REQUESTS: 100,
};

export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 10,
  MAX_PAGE_SIZE: 100,
};

export const ERROR_MESSAGES = {
  UNAUTHORIZED: "Unauthorized access",
  FORBIDDEN: "Access forbidden",
  NOT_FOUND: "Resource not found",
  INVALID_INPUT: "Invalid input provided",
  SERVER_ERROR: "Internal server error",
  RATE_LIMIT: "Too many requests. Please try again later.",
  FILE_TOO_LARGE: "File size exceeds maximum limit",
  INVALID_FILE_TYPE: "Invalid file type",
  PROCESSING_FAILED: "Failed to process file",
};

export const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: "Login successful",
  LOGOUT_SUCCESS: "Logout successful",
  SIGNUP_SUCCESS: "Account created successfully",
  UPLOAD_SUCCESS: "File uploaded successfully",
  DELETE_SUCCESS: "Resource deleted successfully",
};

export const USER_ROLES = {
  ADMIN: "admin",
  USER: "user",
  ANALYST: "analyst",
};

export const AUDIT_ACTIONS = {
  LOGIN: "LOGIN",
  LOGOUT: "LOGOUT",
  SIGNUP: "SIGNUP",
  UPLOAD: "UPLOAD",
  DELETE: "DELETE",
  UPDATE: "UPDATE",
  QUERY: "QUERY",
  DOWNLOAD: "DOWNLOAD",
};

export const PROCESSING_STATUS = {
  PENDING: "pending",
  PROCESSING: "processing",
  COMPLETED: "completed",
  FAILED: "failed",
};
