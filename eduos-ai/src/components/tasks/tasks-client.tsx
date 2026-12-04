"use client";

import { useState, useTransition } from "react";
import { ClipboardList, Plus, CheckCircle2, Circle, Clock, XCircle, AlertTriangle, User, Calendar } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { createTask, updateTaskStatus, deleteTask } from "@/lib/actions/tasks-payroll";
import type { Task } from "@/lib/data/tasks";

const PRIORITY_COLORS: Record<string, string> = {
  low: "bg-slate-100 text-slate-700",
  medium: "bg-blue-100 text-blue-700",
  high: "bg-orange-100 text-orange-700",
  urgent: "bg-red-100 text-red-700",
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  open: <Circle className="size-4 text-slate-400" />,
  in_progress: <Clock className="size-4 text-blue-500" />,
  completed: <CheckCircle2 className="size-4 text-green-500" />,
  cancelled: <XCircle className="size-4 text-red-400" />,
};

function CreateTaskDialog({ onCreated }: { onCreated?: () => void }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [priority, setPriority] = useState("medium");
  const [taskType, setTaskType] = useState("general");

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("priority", priority);
    fd.set("task_type", taskType);
    startTransition(async () => {
      await createTask(fd);
      setOpen(false);
      onCreated?.();
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="size-4" /> New Task
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create Task</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Title *</Label>
            <Input id="title" name="title" required placeholder="e.g. Follow up with Ananya's parents" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              name="description"
              rows={3}
              placeholder="Optional details..."
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Type</Label>
              <Select value={taskType} onValueChange={setTaskType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="general">General</SelectItem>
                  <SelectItem value="counselling">Counselling</SelectItem>
                  <SelectItem value="follow_up">Follow Up</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="due_date">Due Date</Label>
            <Input id="due_date" name="due_date" type="date" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Creating…" : "Create Task"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TasksClient({
  tasks,
  counts,
}: {
  tasks: Task[];
  counts: { open: number; in_progress: number; completed: number; cancelled: number };
  userId: string;
}) {
  const [filter, setFilter] = useState<string>("all");
  const [, startTransition] = useTransition();

  const filtered = filter === "all" ? tasks : tasks.filter((t) => t.status === filter);

  const handleStatusChange = (id: string, status: string) => {
    startTransition(() => { void updateTaskStatus(id, status); });
  };

  const handleDelete = (id: string) => {
    if (confirm("Delete this task?")) startTransition(() => { void deleteTask(id); });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <ClipboardList className="size-5" /> Tasks
          </h1>
          <p className="text-sm text-muted-foreground">{tasks.length} total tasks</p>
        </div>
        <CreateTaskDialog />
      </div>

      {/* Count cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Open", key: "open", color: "text-slate-600", icon: <Circle className="size-4" /> },
          { label: "In Progress", key: "in_progress", color: "text-blue-600", icon: <Clock className="size-4" /> },
          { label: "Completed", key: "completed", color: "text-green-600", icon: <CheckCircle2 className="size-4" /> },
          { label: "Cancelled", key: "cancelled", color: "text-red-500", icon: <XCircle className="size-4" /> },
        ].map((s) => (
          <button
            key={s.key}
            onClick={() => setFilter(filter === s.key ? "all" : s.key)}
            className={cn(
              "rounded-lg border p-4 text-left transition-all hover:shadow-sm",
              filter === s.key ? "border-primary bg-primary/5" : "border-border bg-card"
            )}
          >
            <div className={cn("flex items-center gap-1.5 text-xs font-medium mb-1", s.color)}>
              {s.icon} {s.label}
            </div>
            <p className="text-2xl font-bold">{counts[s.key as keyof typeof counts]}</p>
          </button>
        ))}
      </div>

      {/* Tasks list */}
      <div className="flex flex-col gap-2">
        {filtered.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              No tasks found.
            </CardContent>
          </Card>
        )}
        {filtered.map((task) => (
          <Card key={task.id} className={cn("transition-opacity", task.status === "completed" && "opacity-60")}>
            <CardContent className="flex items-start gap-3 py-4">
              {/* Status toggle */}
              <button
                className="mt-0.5 shrink-0"
                onClick={() =>
                  handleStatusChange(
                    task.id,
                    task.status === "open" ? "in_progress" : task.status === "in_progress" ? "completed" : "open"
                  )
                }
                title="Cycle status"
              >
                {STATUS_ICONS[task.status]}
              </button>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <span className={cn("font-medium text-sm", task.status === "completed" && "line-through text-muted-foreground")}>
                    {task.title}
                  </span>
                  <span className={cn("text-xs px-1.5 py-0.5 rounded-full font-medium", PRIORITY_COLORS[task.priority])}>
                    {task.priority}
                  </span>
                  <Badge variant="outline" className="text-xs">{task.task_type.replace("_", " ")}</Badge>
                </div>
                {task.description && (
                  <p className="text-xs text-muted-foreground mb-2">{task.description}</p>
                )}
                <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {task.assignee && (
                    <span className="flex items-center gap-1">
                      <User className="size-3" /> {task.assignee.full_name}
                    </span>
                  )}
                  {task.student && (
                    <span className="flex items-center gap-1">
                      <AlertTriangle className="size-3" />
                      {task.student.first_name} {task.student.last_name} ({task.student.student_number})
                    </span>
                  )}
                  {task.due_date && (
                    <span className="flex items-center gap-1" suppressHydrationWarning>
                      <Calendar className="size-3" />
                      Due {new Date(task.due_date).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>

              {/* Delete */}
              <button
                onClick={() => handleDelete(task.id)}
                className="shrink-0 text-muted-foreground hover:text-destructive transition-colors text-xs"
              >
                ✕
              </button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
