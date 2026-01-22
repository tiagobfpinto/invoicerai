import { useCallback, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, FileText, Loader2, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface InvoiceUploadProps {
  onUpload: (file: File) => Promise<void>;
  uploading: boolean;
}

export function InvoiceUpload({ onUpload, uploading }: InvoiceUploadProps) {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      onUpload(files[0]);
    }
  }, [onUpload]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onUpload(files[0]);
    }
    e.target.value = "";
  }, [onUpload]);

  return (
    <Card className="animate-slide-up border-dashed" style={{ animationDelay: "200ms" }}>
      <CardHeader>
        <div className="flex items-center gap-2">
          <CardTitle className="text-lg">Upload Invoice</CardTitle>
          <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-accent/10 text-accent text-xs font-medium">
            <Sparkles className="h-3 w-3" />
            AI-Powered
          </div>
        </div>
        <CardDescription>
          Drop your invoice here and our AI will automatically extract the amount
        </CardDescription>
      </CardHeader>
      <CardContent>
        <label
          htmlFor="invoice-upload"
          className={cn(
            "relative flex flex-col items-center justify-center w-full h-40 border-2 border-dashed rounded-xl cursor-pointer transition-all duration-300",
            isDragging 
              ? "border-primary bg-primary/5 shadow-glow" 
              : "border-border hover:border-primary/50 hover:bg-secondary/50",
            uploading && "pointer-events-none opacity-60"
          )}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="flex flex-col items-center justify-center pt-5 pb-6">
            {uploading ? (
              <>
                <Loader2 className="h-10 w-10 mb-3 text-primary animate-spin" />
                <p className="text-sm text-muted-foreground">Processing with AI...</p>
              </>
            ) : (
              <>
                <div className={cn(
                  "p-3 rounded-xl mb-3 transition-colors",
                  isDragging ? "bg-primary text-primary-foreground" : "bg-secondary"
                )}>
                  {isDragging ? (
                    <FileText className="h-8 w-8" />
                  ) : (
                    <Upload className="h-8 w-8 text-muted-foreground" />
                  )}
                </div>
                <p className="mb-1 text-sm text-foreground font-medium">
                  {isDragging ? "Drop to upload" : "Click to upload or drag and drop"}
                </p>
                <p className="text-xs text-muted-foreground">
                  PDF, PNG, JPG, or any document format
                </p>
              </>
            )}
          </div>
          <input
            id="invoice-upload"
            type="file"
            className="hidden"
            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx,.xls,.xlsx,.csv,.txt"
            onChange={handleFileChange}
            disabled={uploading}
          />
        </label>
      </CardContent>
    </Card>
  );
}
