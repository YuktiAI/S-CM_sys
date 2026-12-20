"use client";

import { useState, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Loader2, UploadCloud, X, File as FileIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSession } from "@/lib/session-context";

interface FileUploadProps {
  onUploadSuccess: (url: string) => void;
  folder?: string;
  accept?: string;
  maxSizeMB?: number;
  className?: string;
  defaultUrl?: string;
}

export function FileUpload({ 
  onUploadSuccess, 
  folder = "general",
  accept = "*/*",
  maxSizeMB = 5,
  className,
  defaultUrl
}: FileUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(defaultUrl || null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const supabase = createClient();
  const { institution } = useSession();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`File size must be less than ${maxSizeMB}MB`);
      return;
    }

    setIsUploading(true);
    setError(null);

    try {
      const fileExt = (file.name.split('.').pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "");
      const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, "").replace(/\.\./g, "");
      const fileName = `${crypto.randomUUID()}.${fileExt}`;
      // Private bucket: files live under the institution's own folder and are
      // served through /api/files, which checks access and signs a short URL.
      const filePath = `${institution.id}/${safeFolder}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("eduos_documents")
        .upload(filePath, file, { cacheControl: "3600", upsert: false });

      if (uploadError) throw uploadError;

      const fileUrl = `/api/files/${filePath}`;
      setPreviewUrl(fileUrl);
      onUploadSuccess(fileUrl);
    } catch (err: any) {
      console.error("Upload failed", err);
      setError(err.message || "Failed to upload file");
    } finally {
      setIsUploading(false);
      // Reset input so the same file can be selected again if needed
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className={cn("space-y-2 w-full", className)}>
      {previewUrl ? (
        <div className="relative flex items-center gap-3 p-3 border rounded-md bg-muted/30">
          <div className="h-10 w-10 shrink-0 bg-primary/10 text-primary rounded flex items-center justify-center">
            {previewUrl.match(/\.(jpeg|jpg|gif|png)$/i) ? (
              <img src={previewUrl} alt="Preview" className="h-full w-full object-cover rounded" />
            ) : (
              <FileIcon className="h-5 w-5" />
            )}
          </div>
          <div className="flex-1 truncate pr-8">
            <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="text-sm font-medium hover:underline truncate inline-block max-w-full">
              {previewUrl.split('/').pop()}
            </a>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1 h-8 w-8 text-muted-foreground hover:text-destructive"
            onClick={() => {
              setPreviewUrl(null);
              onUploadSuccess(""); // clear the parent's form value
            }}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      ) : (
        <div 
          onClick={() => fileInputRef.current?.click()}
          className={cn(
            "flex flex-col items-center justify-center border-2 border-dashed rounded-lg p-6 cursor-pointer transition-colors",
            error ? "border-destructive/50 bg-destructive/5" : "hover:bg-muted/50 border-border/50",
            isUploading && "pointer-events-none opacity-50"
          )}
        >
          {isUploading ? (
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
          ) : (
            <UploadCloud className="h-8 w-8 text-muted-foreground mb-2" />
          )}
          <p className="text-sm font-medium">
            {isUploading ? "Uploading..." : "Click or drag to upload"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Max file size: {maxSizeMB}MB
          </p>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        className="hidden"
        onChange={handleFileChange}
      />

      {error && <p className="text-[10px] text-destructive font-medium">{error}</p>}
    </div>
  );
}
