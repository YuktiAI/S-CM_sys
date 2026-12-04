import { Suspense } from "react";
import { getSession } from "@/lib/data/session";
import { getEnquiries, ENQUIRY_STAGES } from "@/lib/data/admissions";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { NewEnquiryDialog } from "@/components/admissions/new-enquiry-dialog";
import { StageMover } from "@/components/admissions/stage-mover";
import { ConvertStudentButton } from "@/components/admissions/convert-student-button";
import { EnquiryEditDialog } from "@/components/admissions/enquiry-edit-dialog";
import { Loader2 } from "lucide-react";

const SOURCE_LABEL: Record<string, string> = {
  website: "Website",
  walk_in: "Walk-in",
  referral: "Referral",
  phone: "Phone",
  social_media: "Social media",
  other: "Other",
};

async function AdmissionsBoard({ institutionId }: { institutionId: string }) {
  const enquiries = await getEnquiries(institutionId);
  const byStage = ENQUIRY_STAGES.map((stage) => ({
    ...stage,
    items: enquiries.filter((e) => e.status === stage.status),
  }));

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {byStage.map((stage) => (
        <Card key={stage.status} className="flex flex-col bg-card/50 backdrop-blur-sm border-border/50 shadow-sm hover:shadow-md transition-shadow">
          <CardHeader className="pb-3 border-b border-border/50 bg-muted/30">
            <CardTitle className="flex items-center justify-between text-sm font-semibold tracking-tight">
              {stage.label}
              <Badge variant="secondary" className="font-mono text-xs">{stage.items.length}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col gap-3 pt-3 bg-muted/10">
            {stage.items.map((enquiry) => (
              <div key={enquiry.id} className="relative rounded-lg border border-border/50 bg-background p-3 shadow-sm hover:border-primary/30 transition-colors group">
                <div className="absolute top-2 right-2">
                  <EnquiryEditDialog enquiry={enquiry} />
                </div>
                <p className="text-sm font-semibold pr-6">{enquiry.student_name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{enquiry.parent_name || "—"}</p>
                <p className="text-xs text-muted-foreground">{enquiry.phone}</p>
                <div className="mt-3 flex items-center justify-between">
                  <Badge variant="outline" className="text-[10px] bg-secondary/50">
                    {SOURCE_LABEL[enquiry.source || "other"]}
                  </Badge>
                  <div className="opacity-70 group-hover:opacity-100 transition-opacity">
                    <StageMover enquiryId={enquiry.id} currentStatus={enquiry.status} />
                  </div>
                </div>
                {enquiry.status === "converted" && (
                  <ConvertStudentButton enquiryId={enquiry.id} />
                )}
              </div>
            ))}
            {stage.items.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center text-muted-foreground border-2 border-dashed border-border/50 rounded-lg">
                <p className="text-xs font-medium">No enquiries</p>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default async function AdmissionsPage() {
  const session = await getSession();
  if (!session) return null;

  return (
    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Admissions Pipeline</h1>
          <p className="text-muted-foreground mt-1">Manage and track student admission enquiries through stages.</p>
        </div>
        <NewEnquiryDialog />
      </div>

      <Suspense fallback={
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border">
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Loading admission pipeline...</p>
          </div>
        </div>
      }>
        <AdmissionsBoard institutionId={session.institution.id} />
      </Suspense>
    </div>
  );
}
