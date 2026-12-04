import Link from "next/link";
import { Bell, Search, ChevronDown, LogOut, User, Settings, LifeBuoy } from "lucide-react";
import { signOut } from "@/lib/actions/auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials } from "@/lib/utils";
import type { AppUser, Institution } from "@/types/database";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Admin",
  institution_owner: "Institution Owner",
  principal: "Principal",
  admin: "Administrator",
  hod: "Head of Department",
  teacher: "Teacher",
  accountant: "Accountant",
  admission_officer: "Admissions Officer",
  transport_manager: "Transport Manager",
  hostel_warden: "Hostel Warden",
  librarian: "Librarian",
  parent: "Parent",
  student: "Student",
};

export function Topbar({ user, institution, notifications = [] }: { user: AppUser; institution: Institution, notifications?: any[] }) {
  const unreadCount = notifications.length;

  return (
    <header className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 md:px-6 z-10 shadow-sm">
      <div className="flex-1 flex items-center">
        <div className="relative w-full max-w-md hidden sm:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search students, staff, invoices, etc..." 
            className="w-full h-10 pl-10 pr-12 rounded-full border border-slate-200 bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 transition-shadow"
          />
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-[10px] text-slate-400 font-medium bg-white px-1.5 py-0.5 rounded border border-slate-200 shadow-sm">
            <span>⌘</span><span>K</span>
          </div>
        </div>
      </div>
      
      <div className="flex items-center gap-4 lg:gap-6">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button suppressHydrationWarning className="relative text-slate-500 hover:text-slate-700 transition-colors outline-none">
              <Bell className="size-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white border-2 border-white">
                  {unreadCount}
                </span>
              )}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel>Notifications</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifications.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">No new notifications</div>
            ) : (
              <DropdownMenuGroup className="max-h-80 overflow-y-auto">
                {notifications.map((n) => (
                  <DropdownMenuItem key={n.id} className="flex flex-col items-start gap-1 p-3 cursor-pointer">
                    <p className="text-sm font-medium">{n.title}</p>
                    <p className="text-xs text-muted-foreground line-clamp-2">{n.description}</p>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="h-8 w-px bg-slate-200 hidden sm:block" />
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <div suppressHydrationWarning className="flex items-center gap-3 cursor-pointer group outline-none">
              <Avatar className="size-9 border border-slate-200 shadow-sm transition-transform group-hover:scale-105">
                <AvatarFallback className="bg-blue-50 text-blue-700">{initials(user.full_name)}</AvatarFallback>
              </Avatar>
              <div className="hidden text-sm leading-tight sm:block">
                <p className="font-semibold text-slate-900">{user.full_name}</p>
                <p className="text-[11px] text-slate-500 font-medium">{ROLE_LABELS[user.role] || user.role}</p>
              </div>
              <ChevronDown className="size-4 text-slate-400 group-hover:text-slate-600 transition-colors hidden sm:block" />
            </div>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56" forceMount>
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col space-y-1">
                <p className="text-sm font-medium leading-none">{user.full_name}</p>
                <p className="text-xs leading-none text-muted-foreground">
                  {ROLE_LABELS[user.role] || user.role}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem asChild className="cursor-pointer">
                <Link href="/dashboard/my-profile">
                  <User className="mr-2 size-4 text-slate-500" />
                  <span>My Profile</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="cursor-pointer">
                <Link href="/dashboard/settings">
                  <Settings className="mr-2 size-4 text-slate-500" />
                  <span>Account Settings</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild className="cursor-pointer">
                <Link href="/dashboard/communication">
                  <LifeBuoy className="mr-2 size-4 text-slate-500" />
                  <span>Support</span>
                </Link>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <form action={signOut}>
              <button type="submit" className="w-full">
                <DropdownMenuItem className="cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50">
                  <LogOut className="mr-2 size-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </button>
            </form>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className="h-8 w-px bg-slate-200 hidden lg:block" />

        <div className="hidden lg:flex items-center gap-3 cursor-pointer group">
          <Avatar className="size-9 border border-slate-200 shadow-sm transition-transform group-hover:scale-105 bg-white p-1">
            <AvatarImage src="/logo.png" className="object-contain" />
            <AvatarFallback className="bg-slate-50 text-slate-700">{initials(institution.name)}</AvatarFallback>
          </Avatar>
          <div className="text-sm leading-tight max-w-[160px]">
            <p className="font-semibold text-slate-900 truncate">{institution.name}</p>
            <p className="text-[11px] text-slate-500 font-medium">International School</p>
          </div>
          <ChevronDown className="size-4 text-slate-400 group-hover:text-slate-600 transition-colors" />
        </div>
      </div>
    </header>
  );
}
