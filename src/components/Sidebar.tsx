import { Page } from '../App';
import { Button } from './ui/button';
import { 
  LayoutDashboard, 
  FileText, 
  Sword, 
  FolderOpen,
  FileEdit, 
  ListChecks,
  MessageSquare,
  Coins,
  TrendingUp,
  LogOut
} from 'lucide-react';

interface SidebarProps {
  currentPage: Page;
  onPageChange: (page: Page) => void;
  onSignOut: () => void;
}

export function Sidebar({ currentPage, onPageChange, onSignOut }: SidebarProps) {
  const menuItems = [
    { id: 'dashboard' as Page, label: 'Dashboard', icon: LayoutDashboard },
    { id: 'resumes' as Page, label: 'Resumes', icon: FileText },
    { id: 'job-postings' as Page, label: 'Job Postings', icon: FolderOpen },
    { id: 'cover-letter' as Page, label: 'Cover Letter', icon: FileEdit },
    { id: 'applications' as Page, label: 'Applications', icon: ListChecks },
    { id: 'personal-development' as Page, label: 'Personal Development', icon: TrendingUp },
    { id: 'feedback' as Page, label: 'Feedback', icon: MessageSquare },
    { id: 'tokens' as Page, label: 'Tokens', icon: Coins },
  ];

  return (
    <aside className="w-64 bg-sidebar border-r-2 border-secondary shadow-[4px_0_20px_rgba(0,212,255,0.2)] flex flex-col">
      <div className="p-6 border-b-2 border-secondary bg-background/95 backdrop-blur-sm shadow-lg">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 bg-gradient-to-br from-secondary via-primary to-accent rounded-lg flex items-center justify-center glow-intense transition-all hover:scale-110 hover:shadow-[0_0_25px_rgba(0,212,255,0.8)]">
            <Sword className="size-6 text-background font-bold animate-pulse rotate-180" />
          </div>
          <div className="flex-1">
            <h2 className="text-primary font-bold text-lg leading-tight drop-shadow-lg">SuperHeroCV</h2>
            <p className="text-secondary text-xs font-semibold tracking-wide drop-shadow-md">AI Career Assistant</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentPage === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onPageChange(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${
                isActive
                  ? 'bg-primary text-primary-foreground shadow-[0_0_15px_rgba(255,215,0,0.4)]'
                  : 'text-sidebar-foreground hover:bg-secondary/20 hover:text-secondary'
              }`}
            >
              <Icon className="size-5" />
              <span className="font-medium">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t-2 border-secondary">
        <Button
          variant="destructive"
          className="w-full justify-start shadow-[0_0_15px_rgba(255,0,110,0.3)]"
          onClick={onSignOut}
        >
          <LogOut className="size-5 mr-3" />
          Sign Out
        </Button>
      </div>
    </aside>
  );
}
