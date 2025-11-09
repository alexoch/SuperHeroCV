import { useState, useEffect } from "react";
import { supabase } from "./utils/supabase/client";
import { AuthPage } from "./components/AuthPage";
import { Dashboard } from "./components/Dashboard";
import { ResumeManager } from "./components/ResumeManager";
import { JobPostings } from "./components/JobPostings";
import { CoverLetterGenerator } from "./components/CoverLetterGenerator";
import { ApplicationTracker } from "./components/ApplicationTracker";
import { FeedbackPage } from "./components/FeedbackPage";
import { TokenManager } from "./components/TokenManager";
import { PersonalDevelopment } from "./components/PersonalDevelopment";
import { Sidebar } from "./components/Sidebar";
import { Toaster } from "./components/ui/sonner";
import forestBackground from "figma:asset/361db553b72e5497a6985188e2d8f54574bc3e69.png";

export type Page =
  | "dashboard"
  | "resumes"
  | "job-postings"
  | "cover-letter"
  | "applications"
  | "feedback"
  | "tokens"
  | "personal-development";

export default function App() {
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] =
    useState<Page>("dashboard");
  const [openApplicationDialog, setOpenApplicationDialog] = useState(false);

  useEffect(() => {
    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setCurrentPage("dashboard");
  };

  const handleNavigateToApplications = () => {
    setCurrentPage("applications");
    setOpenApplicationDialog(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 relative overflow-hidden">
        {/* Background Image */}
        <div 
          className="absolute inset-0 opacity-30 pointer-events-none"
          style={{
            backgroundImage: `url(${forestBackground})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat'
          }}
        />
        <div className="text-center relative z-10">
          <div className="w-16 h-16 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="relative min-h-screen overflow-hidden">
        {/* Background Image */}
        <div 
          className="fixed inset-0 opacity-30 pointer-events-none z-0"
          style={{
            backgroundImage: `url(${forestBackground})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat'
          }}
        />
        <div className="relative z-10">
          <AuthPage
            onAuthSuccess={(session) => setSession(session)}
          />
        </div>
        <Toaster />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      {/* Background Image */}
      <div 
        className="fixed inset-0 opacity-30 pointer-events-none z-0"
        style={{
          backgroundImage: `url(${forestBackground})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat'
        }}
      />
      
      <div className="flex min-h-screen bg-gray-50/90 relative z-10">
        <Sidebar
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 overflow-auto">
          {currentPage === "dashboard" && (
            <Dashboard
              session={session}
              onNavigate={setCurrentPage}
              onNavigateToApplications={handleNavigateToApplications}
            />
          )}
          {currentPage === "resumes" && (
            <ResumeManager session={session} />
          )}
          {currentPage === "job-postings" && (
            <JobPostings
              session={session}
              onNavigate={setCurrentPage}
            />
          )}
          {currentPage === "cover-letter" && (
            <CoverLetterGenerator session={session} />
          )}
          {currentPage === "applications" && (
            <ApplicationTracker 
              session={session}
              openDialog={openApplicationDialog}
              onDialogChange={setOpenApplicationDialog}
            />
          )}
          {currentPage === "feedback" && (
            <FeedbackPage session={session} />
          )}
          {currentPage === "tokens" && (
            <TokenManager session={session} />
          )}
          {currentPage === "personal-development" && (
            <PersonalDevelopment session={session} />
          )}
        </main>
      </div>
      <Toaster />
    </div>
  );
}