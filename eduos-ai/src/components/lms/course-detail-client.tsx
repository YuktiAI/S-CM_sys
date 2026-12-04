"use client";

import { useTransition, useState } from "react";
import Link from "next/link";
import { BookOpen, Video, Link as LinkIcon, FileText, FileDown, Layers, Users, Calendar, PlayCircle, PauseCircle, SkipForward, Maximize, Volume2, MessageSquare, Sparkles, ChevronLeft, Trophy } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";
import { updateCourseStatus } from "@/lib/actions/lms";
import { AddModuleDialog, AddMaterialDialog, CreateAssignmentDialog } from "./lms-dialogs";
import { AiChatPanel } from "@/components/ai/ai-chat-panel";
import type { Course, CourseModule, Assignment } from "@/lib/data/lms";

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700",
  published: "bg-green-100 text-green-700",
  archived: "bg-red-100 text-red-700",
};

const MATERIAL_ICON: Record<string, React.ReactNode> = {
  document: <FileDown className="size-4 text-blue-500" />,
  video: <Video className="size-4 text-red-500" />,
  link: <LinkIcon className="size-4 text-purple-500" />,
  text: <FileText className="size-4 text-slate-500" />,
};

export function CourseDetailClient({
  course,
  modules,
  assignments,
  role,
}: {
  course: Course;
  modules: CourseModule[];
  assignments: Assignment[];
  role: string;
}) {
  const isStaff = role !== "student";
  const [pending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState("curriculum");

  const handleStatusToggle = () => {
    const newStatus = course.status === "published" ? "draft" : "published";
    startTransition(() => {
      void updateCourseStatus(course.id, newStatus);
    });
  };

  return (
    <div className="flex flex-col h-[calc(100vh-100px)] -mt-2 -mx-2">
      {/* Immersive Header */}
      <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between shrink-0 shadow-md z-10">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/lms">
            <Button variant="ghost" size="icon" className="text-slate-300 hover:text-white hover:bg-slate-800 rounded-full">
              <ChevronLeft className="size-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-xl font-bold leading-tight">{course.title}</h1>
            <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
              <span>{course.subject?.name} ({course.subject?.code})</span>
              <span className="w-1 h-1 rounded-full bg-slate-600"></span>
              <span>Instructor: {course.teacher?.full_name || "Unassigned"}</span>
            </div>
          </div>
        </div>
        
        {isStaff && (
          <div className="flex items-center gap-3">
            <Badge variant="outline" className={`${STATUS_BADGE[course.status]} border-none`}>
              {course.status}
            </Badge>
            <Button
              variant={course.status === "published" ? "secondary" : "default"}
              size="sm"
              disabled={pending}
              onClick={handleStatusToggle}
              className="bg-indigo-600 hover:bg-indigo-700 text-white border-none"
            >
              {pending ? "Updating..." : course.status === "published" ? "Unpublish" : "Publish"}
            </Button>
          </div>
        )}
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Side: Video Player & Curriculum */}
        <div className="flex-1 flex flex-col overflow-y-auto bg-slate-50">
          
          {/* Mock Video Player */}
          <div className="w-full bg-black aspect-video relative group flex shrink-0">
            {/* Fake Video Thumbnail/Background */}
            <div className="absolute inset-0 bg-gradient-to-br from-indigo-900 to-slate-900 flex flex-col items-center justify-center">
              <div className="size-20 rounded-full bg-white/10 flex items-center justify-center backdrop-blur-sm group-hover:scale-110 transition-transform cursor-pointer border border-white/20">
                <PlayCircle className="size-10 text-white ml-1" />
              </div>
              <h2 className="text-white font-bold text-2xl mt-6 drop-shadow-md">{modules[0]?.title || "Introduction to Course"}</h2>
              <p className="text-indigo-200 mt-2">Lesson 1.1</p>
            </div>
            
            {/* Video Controls Overlay */}
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
              <div className="w-full h-1 bg-white/30 rounded-full mb-4 cursor-pointer">
                <div className="h-full bg-indigo-500 w-[35%] rounded-full relative">
                  <div className="absolute right-0 top-1/2 -translate-y-1/2 size-3 bg-white rounded-full shadow"></div>
                </div>
              </div>
              <div className="flex items-center justify-between text-white">
                <div className="flex items-center gap-4">
                  <PlayCircle className="size-6 cursor-pointer hover:text-indigo-400" />
                  <SkipForward className="size-5 cursor-pointer hover:text-indigo-400" />
                  <Volume2 className="size-5 cursor-pointer hover:text-indigo-400" />
                  <span className="text-sm font-medium">12:04 / 35:20</span>
                </div>
                <Maximize className="size-5 cursor-pointer hover:text-indigo-400" />
              </div>
            </div>
          </div>

          {/* Curriculum Content below video */}
          <div className="p-8 max-w-5xl mx-auto w-full">
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <div className="flex items-center justify-between mb-6">
                <TabsList className="bg-slate-200/50">
                  <TabsTrigger value="curriculum" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">Course Content</TabsTrigger>
                  <TabsTrigger value="assignments" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">Assignments</TabsTrigger>
                  <TabsTrigger value="overview" className="data-[state=active]:bg-white data-[state=active]:shadow-sm">Overview</TabsTrigger>
                </TabsList>
                
                {!isStaff && (
                  <div className="flex items-center gap-3 bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200/60">
                    <Trophy className="size-4 text-amber-500" />
                    <div className="h-2 w-24 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-amber-400 w-[35%] rounded-full"></div>
                    </div>
                    <span className="text-xs font-bold text-slate-600">35% Complete</span>
                  </div>
                )}
              </div>

              <TabsContent value="curriculum" className="mt-0 outline-none">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-lg text-slate-800">Curriculum</h3>
                  {isStaff && <AddModuleDialog courseId={course.id} />}
                </div>

                <div className="flex flex-col gap-4">
                  {modules.map((mod, index) => (
                    <Card key={mod.id} className="border-slate-200/60 shadow-sm overflow-hidden">
                      <CardHeader className="bg-slate-50/50 pb-3 flex flex-row items-center justify-between border-b border-slate-100">
                        <div>
                          <CardTitle className="text-base text-slate-800 flex items-center gap-2">
                            <span className="flex items-center justify-center size-6 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold">{index + 1}</span>
                            {mod.title}
                          </CardTitle>
                        </div>
                        {isStaff && <AddMaterialDialog courseId={course.id} moduleId={mod.id} />}
                      </CardHeader>
                      <CardContent className="pt-4">
                        <div className="flex flex-col gap-2">
                          {mod.materials
                            .sort((a, b) => a.sequence_number - b.sequence_number)
                            .map((mat) => (
                              <div
                                key={mat.id}
                                className="flex items-center justify-between p-3 rounded-xl border border-transparent hover:border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer group"
                              >
                                <div className="flex items-center gap-3">
                                  <div className="size-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 group-hover:bg-white group-hover:text-indigo-600 group-hover:shadow-sm transition-all">
                                    {MATERIAL_ICON[mat.material_type] || MATERIAL_ICON.document}
                                  </div>
                                  <div>
                                    <p className="text-sm font-semibold text-slate-700 group-hover:text-indigo-700">{mat.title}</p>
                                    <p className="text-xs text-slate-400">{mat.material_type === 'video' ? 'Video • 12 mins' : 'Reading • 5 mins'}</p>
                                  </div>
                                </div>
                                {!isStaff && (
                                  <Button variant="ghost" size="sm" className="opacity-0 group-hover:opacity-100 rounded-full h-8 px-4 bg-indigo-50 text-indigo-700 hover:bg-indigo-100">
                                    Start
                                  </Button>
                                )}
                              </div>
                            ))}
                          {mod.materials.length === 0 && (
                            <p className="text-xs text-muted-foreground italic py-2 px-2">No materials added to this module yet.</p>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {modules.length === 0 && (
                    <div className="py-12 text-center text-sm text-muted-foreground bg-white rounded-xl border border-dashed border-slate-200">
                      No modules found. {isStaff && "Click 'Add Module' to start building your course."}
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="assignments" className="mt-0 outline-none">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-bold text-lg text-slate-800">Assignments & Quizzes</h3>
                  {isStaff && <CreateAssignmentDialog courseId={course.id} modules={modules.map(m => ({ id: m.id, title: m.title }))} />}
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {assignments.map((assignment) => (
                    <Card key={assignment.id} className="hover:shadow-md transition-shadow border-slate-200/60">
                      <CardContent className="p-5 flex flex-col h-full">
                        <div className="flex justify-between items-start mb-4">
                          <div className="size-10 rounded-xl bg-purple-100 text-purple-600 flex items-center justify-center shrink-0">
                            <FileText className="size-5" />
                          </div>
                          {assignment.due_date && (
                            <Badge variant="outline" className={new Date(assignment.due_date) < new Date() ? "text-red-600 bg-red-50 border-red-200" : "text-slate-600"}>
                              Due {new Date(assignment.due_date).toLocaleDateString()}
                            </Badge>
                          )}
                        </div>
                        <h3 className="font-bold text-slate-800 mb-1">{assignment.title}</h3>
                        <p className="text-sm text-slate-500 line-clamp-2 mb-4 flex-1">
                          {assignment.description || "No description provided."}
                        </p>
                        <div className="flex items-center justify-between mt-auto pt-4 border-t border-slate-100">
                          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                            {assignment.max_marks ? `${assignment.max_marks} Points` : "Ungraded"}
                          </span>
                          {!isStaff && (
                            <Button size="sm" className="bg-slate-900 hover:bg-slate-800 text-white rounded-full h-8">
                              Start Quiz
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {assignments.length === 0 && (
                    <div className="col-span-full py-12 text-center text-sm text-muted-foreground bg-white rounded-xl border border-dashed border-slate-200">
                      No assignments posted.
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="overview" className="mt-0 outline-none">
                <Card className="border-slate-200/60 shadow-sm">
                  <CardContent className="p-6 prose prose-slate max-w-none">
                    <h3 className="font-bold text-lg text-slate-800 mb-4">About this course</h3>
                    <p className="text-slate-600 leading-relaxed">
                      {course.description || "No detailed description provided for this course."}
                    </p>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>

        {/* Right Side: AI Study Buddy */}
        <div className="w-[380px] shrink-0 border-l border-slate-200/60 bg-white flex flex-col">
          <div className="p-4 border-b border-slate-100 flex items-center gap-3 bg-gradient-to-r from-violet-50 to-fuchsia-50">
            <div className="size-10 rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shadow-md">
              <Sparkles className="size-5 text-white" />
            </div>
            <div>
              <h2 className="font-bold text-slate-800">AI Study Buddy</h2>
              <p className="text-xs text-slate-500 font-medium">Ask questions about this course</p>
            </div>
          </div>
          <div className="flex-1 overflow-hidden relative">
            <AiChatPanel institutionName="EduOS" userRole={role} userName="Student" />
            {/* Masking out the quick prompts from AiChatPanel if needed, but they are useful. */}
          </div>
        </div>
      </div>
    </div>
  );
}
