"use client";

import { useState } from "react";
import Papa from "papaparse";
import { importEmployees } from "@/lib/actions/hr";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FileUp, Loader2, CheckCircle2, AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function EmployeeBulkImportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<{ imported: number; errors: string[]; credentials?: { label: string; login: string; password: string }[] } | null>(null);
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
            email: row.email,
            phone: row.phone,
            employee_number: row.employee_number,
            designation: row.designation,
            department_id: row.department_id,
          }));

          const res = await importEmployees(validData);
          if (res.error) {
            setResults({ imported: 0, errors: [res.error] });
          } else {
            setResults({ imported: res.imported || 0, errors: res.errors || [], credentials: res.credentials || [] });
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
          <Link href="/dashboard/hr"><ArrowLeft className="size-4" /></Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Bulk Import Employees</h1>
          <p className="text-muted-foreground mt-1">Upload a CSV file to onboard multiple staff members at once.</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>CSV Format Guidelines</CardTitle>
          <CardDescription>Your CSV file must include the following headers exactly:</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="bg-muted p-4 rounded-md overflow-x-auto text-xs font-mono mb-4">
            first_name,last_name,email,phone,employee_number,designation,department_id
          </div>
          <p className="text-sm text-muted-foreground mb-4">
            - <strong className="text-foreground">first_name</strong>: Required<br/>
            - <strong className="text-foreground">email</strong>: Required. They will log in using this email.<br/>
            - <strong className="text-foreground">employee_number</strong>: Required (e.g. EMP1001)<br/>
            - <strong className="text-foreground">designation</strong>: Required (e.g. Teacher, Admin)<br/>
            - <strong className="text-foreground">department_id</strong>: Optional (UUID of the department)<br/>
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
              Successfully imported <strong>{results.imported}</strong> employees.
            </p>
            {results.credentials && results.credentials.length > 0 && (
              <div className="mb-4 rounded-md border p-4 text-xs">
                <p className="font-semibold mb-2">
                  One-time passwords (shown once — copy and share privately; staff must change them at first sign-in):
                </p>
                <table className="w-full font-mono">
                  <tbody>
                    {results.credentials.map((c) => (
                      <tr key={c.login}>
                        <td className="pr-4">{c.label}</td>
                        <td className="pr-4">{c.login}</td>
                        <td>{c.password}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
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
                <Link href="/dashboard/hr">Return to Directory</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
