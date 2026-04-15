/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react";
import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Upload, 
  FileText, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Loader2,
  File as FileIcon,
  ChevronRight
} from "lucide-react";
import axios from "axios";
import { Toaster, toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB
const ALLOWED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain"
];

interface FileWithStatus {
  file: File;
  id: string;
  progress: number;
  status: "idle" | "uploading" | "processing" | "success" | "error";
  error?: string;
}

export default function App() {
  const [files, setFiles] = useState<FileWithStatus[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const webhookUrl = (import.meta as any).env.VITE_N8N_WEBHOOK_URL || "";

  const handleUpload = useCallback(async (fileWithStatus: FileWithStatus) => {
    if (!webhookUrl) {
      toast.error("Webhook URL not configured");
      setFiles(prev => prev.map(f => f.id === fileWithStatus.id ? { ...f, status: "error", error: "Webhook URL missing" } : f));
      return;
    }

    setFiles(prev => prev.map(f => f.id === fileWithStatus.id ? { ...f, status: "uploading" } : f));

    const formData = new FormData();
    formData.append("file", fileWithStatus.file);
    formData.append("filename", fileWithStatus.file.name);
    formData.append("timestamp", new Date().toISOString());

    try {
      const response = await axios.post(webhookUrl, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
          setFiles(prev => prev.map(f => f.id === fileWithStatus.id ? { ...f, progress: percentCompleted } : f));
          
          if (percentCompleted === 100) {
            setFiles(prev => prev.map(f => f.id === fileWithStatus.id ? { ...f, status: "processing" } : f));
          }
        },
      });

      if (response.status >= 200 && response.status < 300) {
        setFiles(prev => prev.map(f => f.id === fileWithStatus.id ? { ...f, status: "success" } : f));
        toast.success(`"${fileWithStatus.file.name}" uploaded successfully`);
      } else {
        throw new Error("Upload failed");
      }
    } catch (error) {
      console.error("Upload error:", error);
      setFiles(prev => prev.map(f => f.id === fileWithStatus.id ? { ...f, status: "error", error: "Upload failed" } : f));
      toast.error(`Failed to upload "${fileWithStatus.file.name}"`);
    }
  }, [webhookUrl]);

  const validateFile = (file: File) => {
    if (!ALLOWED_TYPES.includes(file.type) && !file.name.endsWith(".docx")) {
      toast.error(`"${file.name}" is not a supported file type`);
      return false;
    }
    if (file.size > MAX_FILE_SIZE) {
      toast.error(`"${file.name}" exceeds the 100MB size limit`);
      return false;
    }
    return true;
  };

  const onFilesAdded = (newFiles: FileList | null) => {
    if (!newFiles) return;

    const validFiles: FileWithStatus[] = Array.from(newFiles)
      .filter(validateFile)
      .map(file => ({
        file,
        id: Math.random().toString(36).substring(7),
        progress: 0,
        status: "idle"
      }));

    setFiles(prev => [...prev, ...validFiles]);
    validFiles.forEach(handleUpload);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    onFilesAdded(e.dataTransfer.files);
  };

  const removeFile = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-4 font-sans text-foreground antialiased">
      <Toaster position="top-center" richColors />
      
      {/* Navbar */}
      <nav className="absolute top-0 w-full p-8 md:px-12 flex justify-between items-center">
        <div className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <div className="w-2 h-2 bg-primary rounded-full" />
          DocuTalk AI
        </div>
        <div className="hidden md:flex gap-6 text-[13px] font-medium text-muted-foreground">
          <span className="cursor-pointer hover:text-foreground transition-colors">My Documents</span>
          <span className="cursor-pointer hover:text-foreground transition-colors">Settings</span>
          <span className="text-foreground cursor-pointer">Documentation</span>
        </div>
      </nav>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-[560px] z-10"
      >
        <Card className="border border-border bg-card p-10 shadow-[0_40px_80px_rgba(0,0,0,0.4)] rounded-[24px]">
          <div className="text-center mb-8">
            <h1 className="text-2xl font-semibold tracking-tight mb-2">Upload Document</h1>
            <p className="text-sm text-muted-foreground">Analyze your PDF, DOCX, or TXT files instantly.</p>
          </div>

          <CardContent className="p-0">
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={cn(
                "relative group cursor-pointer transition-all duration-200 ease-in-out border border-dashed rounded-2xl flex flex-col items-center justify-center py-12 px-6 bg-white/[0.02]",
                isDragging ? "border-primary bg-white/[0.05]" : "border-border hover:bg-white/[0.04]"
              )}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={(e) => onFilesAdded(e.target.files)}
                className="hidden"
                multiple
                accept=".pdf,.docx,.txt"
              />
              
              <div className="w-12 h-12 bg-[#1C1C1E] border border-border rounded-xl mb-4 flex items-center justify-center">
                <Upload className="w-5 h-5 text-foreground" />
              </div>
              
              <div className="text-sm font-medium mb-1">Drag and drop or click to upload</div>
              <div className="text-xs text-muted-foreground mb-6">PDF, DOCX, TXT (Max 100MB)</div>
              
              <Button variant="default" className="w-full bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg h-11 font-semibold text-sm">
                Select Files
              </Button>

              <AnimatePresence>
                {isDragging && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-0 bg-primary/5 backdrop-blur-[2px] rounded-2xl flex items-center justify-center z-10"
                  >
                    <div className="bg-card border border-border px-6 py-3 rounded-full shadow-lg flex items-center gap-2">
                      <Upload className="w-5 h-5 text-primary animate-bounce" />
                      <span className="font-medium text-primary">Drop to upload</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <AnimatePresence>
              {files.length > 0 && (
                <motion.div 
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="mt-8 pt-8 border-t border-border"
                >
                  <div className="space-y-6">
                    {files.map((fileStatus) => (
                      <motion.div
                        key={fileStatus.id}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 10 }}
                        className="group"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-[#1C1C1E]">
                              <FileText className="w-4 h-4 text-muted-foreground" />
                            </div>
                            <div>
                              <div className="text-[13px] font-medium truncate max-w-[200px]">
                                {fileStatus.file.name}
                              </div>
                              <div className="text-[11px] text-muted-foreground">
                                {(fileStatus.file.size / (1024 * 1024)).toFixed(2)} MB
                              </div>
                            </div>
                          </div>
                          
                          <div className="flex items-center gap-3">
                            {fileStatus.status === "success" && (
                              <span className="text-[11px] bg-success/10 text-success px-2 py-1 rounded font-bold uppercase tracking-wider">
                                Received
                              </span>
                            )}
                            {fileStatus.status === "error" && (
                              <span className="text-[11px] bg-destructive/10 text-destructive px-2 py-1 rounded font-bold uppercase tracking-wider">
                                Failed
                              </span>
                            )}
                            <button 
                              onClick={(e) => {
                                e.stopPropagation();
                                removeFile(fileStatus.id);
                              }}
                              className="text-muted-foreground hover:text-foreground transition-colors opacity-0 group-hover:opacity-100"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {(fileStatus.status === "uploading" || fileStatus.status === "processing") && (
                          <div className="space-y-3">
                            <div className="h-1.5 bg-[#1C1C1E] rounded-full overflow-hidden">
                              <motion.div 
                                className="h-full bg-primary"
                                initial={{ width: 0 }}
                                animate={{ width: `${fileStatus.progress}%` }}
                              />
                            </div>
                            <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                              <div className="w-1 h-1 bg-muted-foreground rounded-full animate-pulse" />
                              {fileStatus.status === "uploading" ? `Uploading ${fileStatus.progress}%` : "Document received. Processing content..."}
                            </div>
                          </div>
                        )}

                        {fileStatus.status === "success" && (
                          <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
                            <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                            Document successfully sent for processing.
                          </div>
                        )}

                        {fileStatus.status === "error" && (
                          <div className="flex items-center gap-2 text-[12px] text-destructive">
                            <AlertCircle className="w-3.5 h-3.5" />
                            {fileStatus.error || "Upload failed. Please try again."}
                          </div>
                        )}
                      </motion.div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </CardContent>
        </Card>
      </motion.div>

      <div className="absolute bottom-8 text-xs text-muted-foreground text-center px-4">
        Privacy guaranteed. Your documents are encrypted and deleted after 24 hours.
      </div>
    </div>
  );
}
