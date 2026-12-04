"use client";

import { useState } from "react";
import { AppUser } from "@/types/database";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Shield, MoreHorizontal, CheckCircle2, XCircle } from "lucide-react";
import { updateUserStatus } from "@/lib/actions/users";

interface UsersTableProps {
  users: AppUser[];
  currentUserRole: string;
}

export function UsersTable({ users, currentUserRole }: UsersTableProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [loadingId, setLoadingId] = useState<string | null>(null);

  const filteredUsers = users.filter((u) => 
    u.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) || 
    u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.role.toLowerCase().includes(searchTerm.toLowerCase())
  );

  async function handleToggleStatus(userId: string, currentStatus: string) {
    setLoadingId(userId);
    const newStatus = currentStatus === "active" ? "inactive" : "active";
    const res = await updateUserStatus(userId, newStatus);
    if (res?.error) {
      alert(res.error);
    }
    setLoadingId(null);
  }

  const roleColors: Record<string, string> = {
    super_admin: "bg-red-500/10 text-red-500 hover:bg-red-500/20",
    institution_owner: "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20",
    principal: "bg-blue-500/10 text-blue-500 hover:bg-blue-500/20",
    admin: "bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20",
    teacher: "bg-green-500/10 text-green-500 hover:bg-green-500/20",
    student: "bg-orange-500/10 text-orange-500 hover:bg-orange-500/20",
    parent: "bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20",
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center w-full max-w-sm space-x-2">
        <Input 
          placeholder="Search users..." 
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="bg-background"
        />
      </div>
      
      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredUsers.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="h-24 text-center text-muted-foreground">
                  No users found.
                </TableCell>
              </TableRow>
            ) : (
              filteredUsers.map((user) => (
                <TableRow key={user.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-9 w-9">
                        <AvatarImage src={user.avatar_url || ""} />
                        <AvatarFallback>{user.full_name?.charAt(0) || "U"}</AvatarFallback>
                      </Avatar>
                      <div className="flex flex-col">
                        <span className="font-medium">{user.full_name}</span>
                        <span className="text-xs text-muted-foreground">{user.email}</span>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary" className={roleColors[user.role] || "bg-secondary"}>
                      {user.role.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {user.status === "active" ? (
                      <Badge variant="outline" className="text-green-500 border-green-500/20 bg-green-500/10">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground border-border bg-muted">
                        Inactive
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button 
                      variant="ghost" 
                      size="sm"
                      disabled={loadingId === user.id || (user.role === "super_admin" && currentUserRole !== "super_admin")}
                      onClick={() => handleToggleStatus(user.id, user.status)}
                    >
                      {user.status === "active" ? <XCircle className="w-4 h-4 mr-2" /> : <CheckCircle2 className="w-4 h-4 mr-2" />}
                      {user.status === "active" ? "Deactivate" : "Activate"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
