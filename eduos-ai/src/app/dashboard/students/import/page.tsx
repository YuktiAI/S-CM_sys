"use client";

import { useState } from "react";
import Papa from "papaparse";
import { importStudents } from "@/lib/actions/students";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FileUp, Loader2, CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function StudentBulkImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{ imported: number; errors: string[] } | null>(null);
  const router = useRouter();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setResults(null);
    }
  };

  const handleImport = () => {
    if (!file) return;
    setLoading(true);
    setResults(null);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results: any) => {
        try {
          const validData = results.data.map((row: any) => ({
            first_name: row.first_name,
            last_name: row.last_name,
            parent_phone: row.parent_phone,
            parent_first_name: row.parent_first_name,
            class_id: row.class_id,
            academic_year_id: row.academic_year_id,
          }));

          const res = await importStudents(validData);
          if (res.error) {
            setResults({ imported: 0, errors: [res.error] });
          } else {
            setResults({ imported: res.imported || 0, errors: res.errors || [] });
          }
        } catch (err: any) {
          setResults({ imported: 0, errors: [err.message || "Parse failed"] });
        } finally {
          setLoading(false);
        }
      }
    });
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in zoom-in-95 duration-300 py-6">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href="/dashboard/students"><ArrowLeft className="size-4" /></Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bulk Import Students</h1>
          <p className="text-muted-foreground mt-1">Upload a CSV file to register multiple students at once.</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>CSV Format Guidelines</CardTitle>
          <CardDescription>Your CSV file must include the following headers exactly:</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="bg-muted p-4 rounded-md overflow-x-auto text-xs font-mono mb-4">
            first_name,last_name,parent_phone,parent_first_name,class_id,academic_year_id
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            - <strong className="text-foreground">first_name</strong>: Required<br/>
            - <strong className="text-foreground">parent_phone</strong>: Required (10 digits). This will be used for the Parent Portal login.<br/>
            - <strong className="text-foreground">class_id</strong>: Required (UUID of the class)<br/>
            - <strong className="text-foreground">academic_year_id</strong>: Required (UUID of the academic year)<br/>
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col items-center justify-center border-2 border-dashed border-border rounded-lg p-10 bg-muted/20">
            <FileUp className="h-10 w-10 text-muted-foreground mb-4" />
            <input
              type="file"
              accept=".csv"
              onChange={handleFileChange}
              className="mb-4 text-sm file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90"
            />
            <Button onClick={handleImport} disabled={!file || loading} className="w-full max-w-xs">
              {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing CSV...</> : "Start Import"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {results && (
        <Card className={results.errors.length > 0 ? "border-warning" : "border-success"}>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3 mb-4">
              {results.errors.length === 0 ? (
                <CheckCircle2 className="h-6 w-6 text-success" />
              ) : (
                <AlertCircle className="h-6 w-6 text-warning" />
              )}
              <h3 className="text-lg font-semibold">Import Complete</h3>
            </div>
            <p className="text-sm mb-4">
              Successfully imported <strong>{results.imported}</strong> students.
            </p>
            {results.errors.length > 0 && (
              <div className="bg-destructive/10 text-destructive p-4 rounded-md text-xs font-mono max-h-60 overflow-y-auto">
                <p className="font-semibold mb-2">Errors ({results.errors.length}):</p>
                <ul className="list-disc pl-4 space-y-1">
                  {results.errors.map((err, i) => (
                    <li key={i}>{err}</li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-4 flex justify-end">
              <Button asChild variant="outline">
                <Link href="/dashboard/students">Return to Directory</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
