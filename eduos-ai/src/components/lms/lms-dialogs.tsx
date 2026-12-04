"use client";

import { useState, useTransition } from "react";
import { Plus, BookOpen, Layers, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createCourse, addModule, addMaterial, createAssignment } from "@/lib/actions/lms";
import { FileUpload } from "@/components/ui/file-upload";

export function CreateCourseDialog() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      await createCourse(fd);
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2"><Plus className="size-4" /> New Course</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><BookOpen className="size-4" /> Create Course</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Course Title *</Label>
            <Input id="title" name="title" required placeholder="e.g. Advanced Mathematics" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              name="description"
              rows={3}
              placeholder="Course overview..."
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create Course"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddModuleDialog({ courseId }: { courseId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("course_id", courseId);
    startTransition(async () => {
      await addModule(fd);
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2"><Plus className="size-4" /> Add Module</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Layers className="size-4" /> Add Module</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Module Title *</Label>
            <Input id="title" name="title" required placeholder="e.g. Chapter 1: Introduction" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="sequence_number">Sequence Number</Label>
            <Input id="sequence_number" name="sequence_number" type="number" defaultValue="1" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add Module"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddMaterialDialog({ courseId, moduleId }: { courseId: string; moduleId: string }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [type, setType] = useState("document");
  const [fileUrl, setFileUrl] = useState("");

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("module_id", moduleId);
    fd.set("material_type", type);
    if (fileUrl) {
      fd.set("content", fileUrl);
    }
    startTransition(async () => {
      await addMaterial(fd);
      setOpen(false);
      setFileUrl("");
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost" className="h-8 gap-1.5 text-xs"><Plus className="size-3" /> Material</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><FileText className="size-4" /> Add Material</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Title *</Label>
            <Input id="title" name="title" required placeholder="e.g. Lecture Notes" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Material Type</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="document">Document (PDF/Doc URL)</SelectItem>
                <SelectItem value="video">Video (YouTube/MP4 URL)</SelectItem>
                <SelectItem value="link">Web Link</SelectItem>
                <SelectItem value="text">Text Content</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="content">{type === "text" ? "Content (Markdown allowed)" : "File or URL *"}</Label>
            {type === "text" ? (
              <textarea
                id="content"
                name="content"
                rows={4}
                required
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
              />
            ) : type === "document" || type === "video" ? (
              <div className="space-y-2">
                <FileUpload 
                  onUploadSuccess={setFileUrl} 
                  folder="lms-materials" 
                  accept={type === "video" ? "video/*" : ".pdf,.doc,.docx"} 
                  defaultUrl={fileUrl}
                />
                <div className="relative">
                  <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-border" /></div>
                  <div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground">Or paste URL</span></div>
                </div>
                <Input id="content" name="content" type="url" placeholder="https://..." value={fileUrl} onChange={(e) => setFileUrl(e.target.value)} required={!fileUrl} />
              </div>
            ) : (
              <Input id="content" name="content" type="url" required placeholder="https://..." />
            )}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Adding…" : "Add Material"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CreateAssignmentDialog({ courseId, modules }: { courseId: string; modules: { id: string; title: string }[] }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("course_id", courseId);
    startTransition(async () => {
      await createAssignment(fd);
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2"><Plus className="size-4" /> Add Assignment</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><BookOpen className="size-4" /> Create Assignment</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Title *</Label>
            <Input id="title" name="title" required placeholder="e.g. Midterm Essay" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="module_id">Module (Optional)</Label>
            <Select name="module_id">
              <SelectTrigger><SelectValue placeholder="Select module..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None</SelectItem>
                {modules.map(m => (
                  <SelectItem key={m.id} value={m.id}>{m.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              name="description"
              rows={3}
              placeholder="Assignment instructions..."
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="due_date">Due Date</Label>
              <Input id="due_date" name="due_date" type="datetime-local" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="max_marks">Max Marks</Label>
              <Input id="max_marks" name="max_marks" type="number" placeholder="e.g. 100" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create Assignment"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

