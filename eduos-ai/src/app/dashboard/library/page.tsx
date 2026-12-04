import { Search } from "lucide-react";
import { getSession } from "@/lib/data/session";
import { getBooks, getActiveIssues } from "@/lib/data/library";
import { getStudents } from "@/lib/data/students";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";
import { IssueBookDialog } from "@/components/library/issue-book-dialog";
import { ReturnBookButton } from "@/components/library/return-book-button";
import { AddBookDialog } from "@/components/library/add-book-dialog";

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const session = await getSession();
  if (!session) return null;

  const { q } = await searchParams;
  const [books, issues, students] = await Promise.all([
    getBooks(session.institution.id, q),
    getActiveIssues(session.institution.id),
    getStudents(session.institution.id),
  ]);

  const studentOptions = students.map((s) => ({
    id: s.id,
    label: `${s.first_name} ${s.last_name || ""} (${s.student_number})`,
  }));

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold">Library</h1>
          <p className="text-sm text-muted-foreground">{books.length} titles in the catalog</p>
        </div>
        <AddBookDialog />
      </div>

      <Tabs defaultValue="catalog">
        <TabsList>
          <TabsTrigger value="catalog">Catalog</TabsTrigger>
          <TabsTrigger value="issues">Active issues</TabsTrigger>
        </TabsList>

        <TabsContent value="catalog" className="flex flex-col gap-4">
          <form className="max-w-sm">
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input name="q" placeholder="Search by title or author..." defaultValue={q} className="pl-8" />
            </div>
          </form>

          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Author</TableHead>
                    <TableHead>Available</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {books.map((book) => (
                    <TableRow key={book.id}>
                      <TableCell className="font-medium">{book.title}</TableCell>
                      <TableCell>{book.author || "—"}</TableCell>
                      <TableCell>
                        <Badge variant={book.available_count > 0 ? "success" : "secondary"}>
                          {book.available_count} / {book.copies.length}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {book.available_count > 0 ? (
                          <IssueBookDialog bookId={book.id} bookTitle={book.title} students={studentOptions} />
                        ) : null}
                      </TableCell>
                    </TableRow>
                  ))}
                  {books.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                        No books found.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="issues">
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Book</TableHead>
                    <TableHead>Borrower</TableHead>
                    <TableHead>Due date</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {issues.map((issue) => (
                    <TableRow key={issue.id}>
                      <TableCell className="font-medium">{issue.copy.book.title}</TableCell>
                      <TableCell>
                        {issue.student ? `${issue.student.first_name} ${issue.student.last_name || ""}` : "Staff"}
                      </TableCell>
                      <TableCell>
                        <span className={issue.due_date < today ? "text-destructive font-medium" : ""}>
                          {formatDate(issue.due_date)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <ReturnBookButton issueId={issue.id} />
                      </TableCell>
                    </TableRow>
                  ))}
                  {issues.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                        No books currently issued.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
