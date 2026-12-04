"use client";

import { useState, useRef, useEffect } from "react";
import { Sparkles, Loader2, Copy, Check, FileDown, Layers, Plus, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface QDistribution {
  id: string;
  noQs: number;
  marksPerQ: number;
  difficulty: string;
  type: string;
}

export function AiQuestionGeneratorDialog() {
  const [open, setOpen] = useState(false);
  const [board, setBoard] = useState("");
  const [standard, setStandard] = useState("");
  const [subject, setSubject] = useState("");
  const [topics, setTopics] = useState("");
  const [timeAllowed, setTimeAllowed] = useState("45");
  
  const [distributions, setDistributions] = useState<QDistribution[]>([
    { id: "1", noQs: 5, marksPerQ: 1, difficulty: "Easy", type: "MCQ" },
    { id: "2", noQs: 3, marksPerQ: 2, difficulty: "Medium", type: "Short Answer" },
    { id: "3", noQs: 2, marksPerQ: 5, difficulty: "Hard", type: "Long Answer" },
  ]);
  
  const totalMarks = distributions.reduce((acc, curr) => acc + (curr.noQs * curr.marksPerQ), 0);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isThinking, setIsThinking] = useState(false);
  const [generatedContent, setGeneratedContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [generatedContent]);

  const addDistribution = () => {
    setDistributions([...distributions, { id: Date.now().toString(), noQs: 1, marksPerQ: 1, difficulty: "Medium", type: "Mixed" }]);
  };

  const removeDistribution = (id: string) => {
    setDistributions(distributions.filter(d => d.id !== id));
  };

  const updateDistribution = (id: string, field: keyof QDistribution, value: string | number) => {
    setDistributions(distributions.map(d => d.id === id ? { ...d, [field]: value } : d));
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!board || !standard || !subject || !topics) return;

    setIsGenerating(true);
    setIsThinking(true);
    setError(null);
    setGeneratedContent("");

    const sectionSpecs = distributions
      .map(
        (dist, index) =>
          `Section ${String.fromCharCode(65 + index)}: ${dist.noQs} ${dist.type} questions (${dist.difficulty} difficulty), ${dist.marksPerQ} mark(s) each`
      )
      .join("\n");

    const prompt = `Generate a complete, board-standard exam question paper in clean Markdown.
Details:
- Board: ${board}
- Standard / Grade: ${standard}
- Subject: ${subject}
- Topics: ${topics}
- Total Marks: ${totalMarks}
- Time Allowed: ${timeAllowed} Minutes

Sections to include:
${sectionSpecs}

Format rules:
1. Start with a Markdown header (## ${board}) and metadata line (Subject, Standard, Topic, Total Marks, Time Allowed).
2. Number all questions sequentially across sections.
3. For MCQ questions, provide 4 options (A, B, C, D).
4. Show marks at the end of each question like **(2)**.
5. Output ONLY the question paper in Markdown.`;

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          institutionName: board,
          messages: [{ role: "user", parts: [{ text: prompt }] }],
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        setError(data.error || "Failed to generate question paper.");
        setIsThinking(false);
        setIsGenerating(false);
        return;
      }
      setIsThinking(false);
      setGeneratedContent(data.text);
    } catch {
      setError("Network error while contacting AI Question Generator.");
      setIsThinking(false);
    } finally {
      setIsGenerating(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPdf = () => {
    const printContent = document.getElementById("printable-question-paper");
    if (!printContent) return;

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("Please allow popups to download the PDF");
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>Question Paper - ${subject}</title>
          <style>
            body {
              font-family: system-ui, -apple-system, sans-serif;
              padding: 2cm 2.5cm;
              color: #000;
              line-height: 1.6;
            }
            .prose { max-width: 100%; font-size: 12pt; }
            h2 { text-align: center; border-bottom: 1px solid #000; padding-bottom: 10px; margin-bottom: 20px; font-size: 18pt; font-weight: bold; }
            h3 { font-size: 14pt; font-weight: bold; margin-top: 25px; margin-bottom: 15px; }
            p { margin-bottom: 10px; }
            ol, ul { margin-bottom: 15px; padding-left: 20px; }
            li { margin-bottom: 8px; }
            hr { border: none; border-top: 1px solid #ccc; margin: 30px 0; }
            em { font-style: italic; color: #555; font-size: 10pt; }
            @page { size: A4; margin: 0; }
          </style>
        </head>
        <body>
          <div class="prose">
            ${printContent.querySelector('.prose')?.innerHTML || printContent.innerHTML}
          </div>
          <script>
            setTimeout(() => {
              window.print();
              window.close();
            }, 250);
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200">
          <Sparkles className="size-4" /> Generate with AI
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-[1200px] h-[90vh] flex flex-col p-0 overflow-hidden bg-slate-50">
        <DialogHeader className="p-4 border-b shrink-0 bg-white">
          <DialogTitle className="flex items-center gap-2 text-xl text-indigo-900">
            <div className="bg-indigo-100 p-1.5 rounded-md text-indigo-600">
              <Sparkles className="size-5" />
            </div>
            AI Question Paper Generator
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 flex overflow-hidden">
          {/* Configuration Form */}
          <div className="w-[500px] border-r overflow-y-auto bg-white flex flex-col shrink-0">
            <form onSubmit={handleGenerate} className="flex flex-col h-full">
              <ScrollArea className="flex-1 p-6">
                <div className="flex flex-col gap-6">
                  {/* Left Column Settings */}
                  <div className="space-y-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="board" className="text-muted-foreground font-semibold">Board / University / Entrance Exam</Label>
                      <Input id="board" required value={board} onChange={(e) => setBoard(e.target.value)} placeholder="Start typing to search or enter manually..." />
                    </div>
                    
                    <div className="space-y-1.5">
                      <Label htmlFor="standard" className="text-muted-foreground font-semibold">Course / Standard</Label>
                      <Select value={standard} onValueChange={setStandard} required>
                        <SelectTrigger id="standard">
                          <SelectValue placeholder="Select a Course or Standard" />
                        </SelectTrigger>
                        <SelectContent>
                          {Array.from({length: 12}).map((_, i) => (
                            <SelectItem key={i} value={`Class ${i + 1}`}>Class {i + 1}</SelectItem>
                          ))}
                          <SelectItem value="Class 11 - Science">Class 11 - Science</SelectItem>
                          <SelectItem value="Class 11 - Commerce">Class 11 - Commerce</SelectItem>
                          <SelectItem value="Class 12 - Science">Class 12 - Science</SelectItem>
                          <SelectItem value="Class 12 - Commerce">Class 12 - Commerce</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="space-y-1.5">
                      <Label htmlFor="subject" className="text-muted-foreground font-semibold">Subject</Label>
                      <Select value={subject} onValueChange={setSubject} required>
                        <SelectTrigger id="subject">
                          <SelectValue placeholder="Select a Subject" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Mathematics">Mathematics</SelectItem>
                          <SelectItem value="Science">Science</SelectItem>
                          <SelectItem value="Social Science">Social Science</SelectItem>
                          <SelectItem value="English">English</SelectItem>
                          <SelectItem value="Hindi">Hindi</SelectItem>
                          <SelectItem value="Computer Science">Computer Science</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="topics" className="text-muted-foreground font-semibold">Topics / Chapters</Label>
                      <Textarea id="topics" required value={topics} onChange={(e) => setTopics(e.target.value)} placeholder="e.g. Chemical Reactions and Equations" rows={3} className="resize-none" />
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-muted-foreground font-semibold">Upload Textbook or Topic PDF (Optional)</Label>
                      <div className="border-2 border-dashed rounded-lg p-6 flex flex-col items-center justify-center text-muted-foreground bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer">
                        <UploadCloud className="size-8 mb-2 opacity-50" />
                        <span className="text-sm">Click or drag to Upload PDF</span>
                        <span className="text-xs opacity-70">Max 5MB</span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column Settings (Moved to stack vertically in this layout) */}
                  <div className="space-y-4 pt-4 border-t">
                    <div className="flex gap-4">
                      <div className="flex-1 space-y-1.5 bg-indigo-50/50 p-3 rounded-lg border border-indigo-100 text-center">
                        <Label className="text-indigo-900 font-semibold text-xs uppercase tracking-wider">Total Marks</Label>
                        <div className="text-2xl font-bold text-indigo-700">{totalMarks}</div>
                      </div>
                      <div className="flex-1 space-y-1.5 bg-blue-50/50 p-3 rounded-lg border border-blue-100 text-center">
                        <Label className="text-blue-900 font-semibold text-xs uppercase tracking-wider">Time (Mins)</Label>
                        <Input type="number" value={timeAllowed} onChange={(e) => setTimeAllowed(e.target.value)} className="h-8 text-center font-bold text-lg bg-transparent border-none shadow-none focus-visible:ring-0" />
                      </div>
                    </div>

                    <div className="space-y-3">
                      <Label className="text-muted-foreground font-semibold">Question & Marks Distribution</Label>
                      
                      <div className="flex flex-col gap-2">
                        <div className="grid grid-cols-[1fr_1fr_1.5fr_1.5fr_auto] gap-2 px-1 text-[10px] font-semibold text-muted-foreground uppercase">
                          <div>No. Qs</div>
                          <div>Marks/Q</div>
                          <div>Difficulty</div>
                          <div>Type</div>
                          <div className="w-8"></div>
                        </div>
                        
                        {distributions.map((dist, idx) => (
                          <div key={dist.id} className="grid grid-cols-[1fr_1fr_1.5fr_1.5fr_auto] gap-2 items-center bg-slate-50 p-2 rounded-md border">
                            <Input type="number" min="1" value={dist.noQs} onChange={(e) => updateDistribution(dist.id, "noQs", parseInt(e.target.value) || 0)} className="h-8 px-2" />
                            <Input type="number" min="1" value={dist.marksPerQ} onChange={(e) => updateDistribution(dist.id, "marksPerQ", parseInt(e.target.value) || 0)} className="h-8 px-2" />
                            
                            <Select value={dist.difficulty} onValueChange={(v) => updateDistribution(dist.id, "difficulty", v)}>
                              <SelectTrigger className="h-8 px-2 text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="Easy">Easy</SelectItem>
                                <SelectItem value="Medium">Medium</SelectItem>
                                <SelectItem value="Hard">Hard</SelectItem>
                              </SelectContent>
                            </Select>

                            <Select value={dist.type} onValueChange={(v) => updateDistribution(dist.id, "type", v)}>
                              <SelectTrigger className="h-8 px-2 text-xs"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                <SelectItem value="MCQ">MCQ</SelectItem>
                                <SelectItem value="Short Answer">Short Answer</SelectItem>
                                <SelectItem value="Long Answer">Long Answer</SelectItem>
                                <SelectItem value="Mixed">Mixed</SelectItem>
                              </SelectContent>
                            </Select>

                            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => removeDistribution(dist.id)} disabled={distributions.length === 1}>
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        ))}
                      </div>

                      <Button type="button" variant="outline" className="w-full border-dashed text-blue-600 bg-blue-50/50 hover:bg-blue-50" onClick={addDistribution}>
                        <Plus className="size-4 mr-2" /> Add more questions
                      </Button>
                    </div>
                  </div>
                </div>
              </ScrollArea>

              <div className="p-6 border-t bg-slate-50 mt-auto space-y-2">
                {error ? <p className="text-sm text-destructive">{error}</p> : null}
                <Button type="submit" size="lg" className="w-full gap-2 bg-blue-600 hover:bg-blue-700 text-white shadow-md text-base" disabled={isGenerating || distributions.length === 0}>
                  {isGenerating ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" />}
                  {isGenerating ? "Generating..." : "Generate Question Paper"}
                </Button>
              </div>
            </form>
          </div>

          {/* Preview Area */}
          <div className="flex-1 flex flex-col relative bg-slate-100/50">
            <div className="flex items-center justify-between px-6 py-3 border-b bg-white shrink-0">
              <h3 className="font-semibold text-sm text-slate-700 flex items-center gap-2">
                <FileDown className="size-4" /> Preview
              </h3>
              <div className="flex gap-2">
                {generatedContent && (
                  <>
                    <Button variant="outline" size="sm" className="h-8 gap-1 bg-white" onClick={copyToClipboard}>
                      {copied ? <Check className="size-3.5 text-green-600" /> : <Copy className="size-3.5" />}
                      {copied ? "Copied" : "Copy"}
                    </Button>
                    <Button size="sm" className="h-8 gap-1 bg-red-600 hover:bg-red-700 text-white" onClick={handleDownloadPdf}>
                      PDF
                    </Button>
                  </>
                )}
              </div>
            </div>
            
            <ScrollArea className="flex-1 p-8" ref={scrollRef}>
              {!generatedContent && !isGenerating && !isThinking ? (
                <div className="h-full flex flex-col items-center justify-center text-muted-foreground opacity-60">
                  <Layers className="size-16 mb-4 stroke-[1]" />
                  <p>Fill out the parameters and click Generate.</p>
                </div>
              ) : isThinking ? (
                <div className="h-full flex flex-col items-center justify-center">
                  <div className="relative flex items-center justify-center size-24 mb-6">
                    <div className="absolute inset-0 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
                    <Sparkles className="size-8 text-indigo-600 animate-pulse" />
                  </div>
                  <h3 className="text-xl font-semibold text-indigo-900 mb-2">Analyzing Topic...</h3>
                  <p className="text-muted-foreground animate-pulse">Searching curriculum and generating cognitive questions.</p>
                </div>
              ) : (
                <div id="printable-question-paper" className="bg-white p-12 rounded-sm shadow-sm border max-w-[850px] mx-auto min-h-[800px] relative overflow-hidden">
                  {isGenerating && (
                    <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 animate-pulse"></div>
                  )}
                  <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-headings:text-black prose-headings:font-semibold prose-a:text-blue-600 prose-p:my-2 prose-ol:my-2">
                    <ReactMarkdown 
                      remarkPlugins={[remarkGfm]}
                      components={{
                        h2: ({node, ...props}) => <h2 className="text-center mb-6 border-b pb-4" {...props} />,
                      }}
                    >
                      {generatedContent}
                    </ReactMarkdown>
                    {isGenerating && (
                      <span className="inline-block size-2 bg-blue-500 rounded-full animate-pulse ml-1 align-middle"></span>
                    )}
                  </div>
                </div>
              )}
            </ScrollArea>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
