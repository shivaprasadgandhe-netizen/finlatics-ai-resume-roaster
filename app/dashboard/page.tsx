"use client";

import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, LogOut, Upload, FileText, MessageSquare, Shield } from "lucide-react";

interface Document {
  id: string;
  originalName: string;
  fileSize: number;
  pageCount: number;
  processingStatus: string;
  createdAt: string;
  chatCount: number;
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingFile, setUploadingFile] = useState<File | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/signin");
    } else if (status === "authenticated") {
      fetchDocuments();
    }
  }, [status, router]);

  const fetchDocuments = async () => {
    try {
      const response = await fetch("/api/documents/list");
      if (response.ok) {
        const data = await response.json();
        setDocuments(data.documents);
      }
    } catch (error) {
      console.error("Failed to fetch documents", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(file);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const response = await fetch("/api/documents/upload", {
        method: "POST",
        body: formData,
      });

      if (response.ok) {
        const data = await response.json();
        setDocuments([...documents, data.document]);
        setUploadingFile(null);
      } else {
        const error = await response.json();
        alert(error.error || "Upload failed");
      }
    } catch (error) {
      console.error("Upload failed", error);
      alert("Upload failed");
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + " " + sizes[i];
  };

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen bg-brand-dark flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-brand-accent"></div>
          <p className="mt-4 text-gray-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-brand-dark">
      {/* Header */}
      <header className="border-b border-gray-800/50 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">
          <div>
            <h1 className="heading-lg">Finlatics AI Resume Roaster</h1>
            <p className="text-gray-400 text-sm">Enterprise Resume Analysis & Career Insights</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-gray-100">{session?.user?.name}</p>
              <p className="text-xs text-gray-400">{session?.user?.email}</p>
            </div>
            <button
              onClick={() => signOut()}
              className="btn-secondary flex items-center gap-2"
            >
              <LogOut size={18} />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Upload Section */}
        <div className="mb-12">
          <div className="card">
            <div className="flex items-center gap-3 mb-6">
              <Shield className="text-brand-accent" size={24} />
              <h2 className="heading-md">Upload Resume</h2>
            </div>
            <p className="text-gray-400 mb-6">
              Upload your resume for AI-powered analysis. Files are encrypted and securely processed.
            </p>
            <label className="block">
              <input
                type="file"
                accept="application/pdf"
                onChange={handleFileUpload}
                disabled={uploadingFile !== null}
                className="hidden"
              />
              <div className="border-2 border-dashed border-gray-700/50 rounded-lg p-8 text-center cursor-pointer hover:border-brand-accent/50 transition-colors duration-200">
                <Upload className="mx-auto mb-4 text-brand-accent" size={32} />
                <p className="font-semibold text-gray-100">
                  {uploadingFile ? `Uploading ${uploadingFile.name}...` : "Click to upload PDF resume"}
                </p>
                <p className="text-sm text-gray-400 mt-2">Maximum file size: 50MB</p>
              </div>
            </label>
          </div>
        </div>

        {/* Documents Grid */}
        <div>
          <div className="flex items-center gap-3 mb-6">
            <FileText className="text-brand-accent" size={24} />
            <h2 className="heading-md">Your Documents</h2>
            <span className="badge">{documents.length}</span>
          </div>

          {documents.length === 0 ? (
            <div className="card text-center py-12">
              <FileText className="mx-auto text-gray-600 mb-4" size={48} />
              <p className="text-gray-400">No documents uploaded yet. Upload your first resume to get started.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {documents.map((doc) => (
                <div key={doc.id} className="card group cursor-pointer hover:border-brand-accent/50">
                  <div className="flex items-start justify-between mb-3">
                    <FileText className="text-brand-accent" size={24} />
                    <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                      doc.processingStatus === "completed"
                        ? "bg-green-500/10 text-green-400"
                        : doc.processingStatus === "processing"
                        ? "bg-yellow-500/10 text-yellow-400"
                        : "bg-red-500/10 text-red-400"
                    }`}>
                      {doc.processingStatus}
                    </span>
                  </div>
                  <h3 className="font-semibold text-gray-100 mb-2 truncate">{doc.originalName}</h3>
                  <div className="text-sm text-gray-400 space-y-1 mb-4">
                    <p>Size: {formatBytes(doc.fileSize)}</p>
                    <p>Pages: {doc.pageCount}</p>
                    <p className="flex items-center gap-1">
                      <MessageSquare size={14} />
                      {doc.chatCount} conversation{doc.chatCount !== 1 ? "s" : ""}
                    </p>
                  </div>
                  <button
                    onClick={() => router.push(`/chat/${doc.id}`)}
                    className="w-full btn-primary flex items-center justify-center gap-2 group-hover:gap-3 transition-all"
                  >
                    Analyze Resume
                    <ArrowRight size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
