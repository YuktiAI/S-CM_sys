"use client";

import Link from "next/link";
import { BookOpen, Users, Clock, PlayCircle, Star, Trophy, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { CreateCourseDialog } from "./lms-dialogs";
import type { Course } from "@/lib/data/lms";

// Generate deterministic random colors/images for thumbnails
const THUMBNAIL_COLORS = [
  "from-violet-600 to-indigo-900",
  "from-emerald-600 to-teal-900",
  "from-rose-600 to-pink-900",
  "from-amber-600 to-orange-900",
  "from-blue-600 to-cyan-900",
];

export function CoursesClient({ courses, role }: { courses: Course[]; role: string }) {
  const isStaff = role !== "student";

  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader
        badge="LEARNING MANAGEMENT"
        title="Courses & Curriculum"
        description="Interactive courses, learning modules, and assignments powered by EduOS AI."
        icon={<BookOpen className="size-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <Button asChild variant="outline">
              <Link href="/dashboard/lms/assignments">Assignments</Link>
            </Button>
            {isStaff ? <CreateCourseDialog /> : null}
          </div>
        }
      />

      {/* Course Grid */}
      <div>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <BookOpen className="size-6 text-indigo-600" /> My Courses
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {courses.map((course, idx) => {
            const colorClass = THUMBNAIL_COLORS[idx % THUMBNAIL_COLORS.length];
            // Mock progress for demo
            const progress = [35, 82, 14, 100, 60][idx % 5];
            
            return (
              <Link href={`/dashboard/lms/courses/${course.id}`} key={course.id} className="group outline-none">
                <Card className="flex flex-col h-full overflow-hidden hover:shadow-2xl transition-all duration-300 border-slate-200/60 bg-white group-hover:-translate-y-1 group-focus-visible:ring-2 ring-indigo-500">
                  {/* Thumbnail */}
                  <div className={`h-40 w-full bg-gradient-to-br ${colorClass} relative p-5 flex flex-col justify-end group-hover:scale-[1.02] transition-transform duration-500`}>
                    <div className="absolute top-3 right-3">
                      <Badge className="bg-black/40 backdrop-blur-md text-white border-none shadow-sm hover:bg-black/50">
                        {course.subject?.code || "GEN"}
                      </Badge>
                    </div>
                    <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors duration-500"></div>
                    <h3 className="text-white font-bold text-xl leading-tight relative z-10 drop-shadow-md line-clamp-2">
                      {course.title}
                    </h3>
                  </div>
                  
                  {/* Content */}
                  <CardContent className="flex-1 p-5 flex flex-col justify-between">
                    <div>
                      <p className="text-sm text-slate-500 line-clamp-2 mb-4 leading-relaxed">
                        {course.description || "Embark on a journey to master the core concepts of this subject with interactive lessons and AI-guided tutorials."}
                      </p>
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-600 bg-slate-50 w-fit px-2 py-1 rounded-md mb-4">
                        <Users className="size-3.5 text-slate-400" />
                        {course.teacher?.full_name || "Unassigned"}
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="mt-auto">
                      <div className="flex justify-between items-end mb-1.5">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Progress</span>
                        <span className="text-xs font-bold text-indigo-600">{progress}%</span>
                      </div>
                      <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className={`h-full rounded-full ${progress === 100 ? 'bg-emerald-500' : 'bg-indigo-500'} transition-all duration-1000 ease-out`} 
                          style={{ width: `${progress}%` }}
                        ></div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>

        {courses.length === 0 && (
          <div className="py-20 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-slate-50 mt-6">
            <BookOpen className="size-12 mx-auto text-slate-300 mb-4" />
            <h3 className="text-lg font-bold text-slate-700">No Courses Enrolled</h3>
            <p className="text-sm text-slate-500 mt-2 max-w-sm mx-auto">
              You haven't been assigned to any courses yet. {isStaff && "Click 'New Course' to create one."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
