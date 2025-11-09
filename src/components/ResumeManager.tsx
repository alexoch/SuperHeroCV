import { useState, useEffect } from 'react';
import { toast } from 'sonner@2.0.3';
import { projectId } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Upload, FileText, Trash2, User, Mail, Phone, Briefcase } from 'lucide-react';
import forestBackground from "figma:asset/361db553b72e5497a6985188e2d8f54574bc3e69.png";

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface ResumeManagerProps {
  session: any;
}

export function ResumeManager({ session }: ResumeManagerProps) {
  const [resumes, setResumes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadResumes();
  }, []);

  const loadResumes = async () => {
    try {
      const token = session.access_token;
      const response = await fetch(`${API_BASE}/resumes`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setResumes(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Resumes load error:', error);
      toast.error('Failed to load resumes');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.match(/\.(pdf|docx)$/i)) {
      toast.error('Please upload a PDF or DOCX file');
      return;
    }

    setUploading(true);
    try {
      const token = session.access_token;
      const formData = new FormData();
      formData.append('file', file);
      formData.append('fileName', file.name);

      const response = await fetch(`${API_BASE}/upload-resume`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      const data = await response.json();
      
      if (data.error) {
        toast.error(data.error);
        return;
      }

      toast.success('Resume uploaded successfully!');
      loadResumes();
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload resume');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (resumeId: string) => {
    if (!confirm('Are you sure you want to delete this resume?')) return;

    try {
      const token = session.access_token;
      await fetch(`${API_BASE}/resume/${resumeId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      toast.success('Resume deleted');
      loadResumes();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Failed to delete resume');
    }
  };

  if (loading) {
    return (
      <div className="relative min-h-screen">
        {/* Background Image */}
        <div 
          className="fixed inset-0 opacity-35 pointer-events-none z-0"
          style={{
            backgroundImage: `url(${forestBackground})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat'
          }}
        />
        <div className="p-8 relative z-10">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-border rounded w-1/4"></div>
            <div className="grid grid-cols-2 gap-6">
              <div className="h-64 bg-border rounded"></div>
              <div className="h-64 bg-border rounded"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen">
      {/* Background Image */}
      <div 
        className="fixed inset-0 opacity-35 pointer-events-none z-0"
        style={{
          backgroundImage: `url(${forestBackground})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat'
        }}
      />
      <div className="p-8 fade-in relative z-10">
        <div className="max-w-6xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="page-title mb-2">Resume Manager</h1>
            <p className="page-subtitle">Upload and manage your resumes</p>
          </div>

          <div>
            <input
              type="file"
              id="resume-upload"
              className="hidden"
              accept=".pdf,.docx"
              onChange={handleFileUpload}
              disabled={uploading}
            />
            <label htmlFor="resume-upload">
              <Button asChild disabled={uploading} className="hover:shadow-[0_0_20px_rgba(0,212,255,0.3)]">
                <span className="cursor-pointer">
                  <Upload className="size-4 mr-2" />
                  {uploading ? 'Uploading...' : 'Upload Resume'}
                </span>
              </Button>
            </label>
          </div>
        </div>

        {resumes.length === 0 ? (
          <Card className="p-12 text-center border-2 border-border" style={{backgroundColor: 'rgba(10, 14, 39, 0.8)', backdropFilter: 'blur(8px)'}}>
            <FileText className="size-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-foreground mb-2">No resumes yet</h3>
            <p className="text-muted-foreground mb-6">Upload your first resume to get started</p>
            <label htmlFor="resume-upload">
              <Button asChild>
                <span className="cursor-pointer">
                  <Upload className="size-4 mr-2" />
                  Upload Resume
                </span>
              </Button>
            </label>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {resumes.map((resume) => (
              <Card key={resume.id} className="p-6 border-2 border-accent hover:shadow-[0_0_20px_rgba(107,154,255,0.3)] transition-all" style={{backgroundColor: 'rgba(10, 14, 39, 0.8)', backdropFilter: 'blur(8px)'}}>
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-accent rounded-lg flex items-center justify-center glow-intense">
                      <FileText className="size-6 text-background" />
                    </div>
                    <div>
                      <h3 className="text-foreground font-semibold">{resume.fileName}</h3>
                      <p className="text-muted-foreground text-sm">
                        {new Date(resume.uploadedAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(resume.id)}
                    className="text-destructive hover:bg-destructive/20 hover:shadow-[0_0_15px_rgba(255,0,110,0.3)]"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>

                <div className="space-y-3 pt-4 border-t-2 border-border/50">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <User className="size-4 text-muted-foreground" />
                    <span>{resume.name}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mail className="size-4 text-muted-foreground" />
                    <span>{resume.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="size-4 text-muted-foreground" />
                    <span>{resume.phone}</span>
                  </div>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Briefcase className="size-4 text-muted-foreground" />
                    <span>{resume.experience?.[0]?.title || 'No experience listed'}</span>
                  </div>
                </div>

                <div className="mt-4 pt-4 border-t-2 border-border/50">
                  <p className="text-muted-foreground mb-3 font-semibold text-sm">Skills ({resume.skills?.length || 0})</p>
                  <div className="flex flex-wrap gap-2">
                    {resume.skills?.slice(0, 5).map((skill: string, idx: number) => (
                      <span
                        key={idx}
                        className="px-3 py-1 bg-secondary/20 text-foreground rounded-full border border-secondary text-xs font-medium hover:bg-secondary/30 transition-all"
                      >
                        {skill}
                      </span>
                    ))}
                    {resume.skills?.length > 5 && (
                      <span className="px-3 py-1 text-muted-foreground text-xs font-medium">
                        +{resume.skills.length - 5} more
                      </span>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
        </div>
      </div>
    </div>
  );
}