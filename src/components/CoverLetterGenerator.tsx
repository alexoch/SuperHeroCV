import { useState, useEffect } from 'react';
import { toast } from 'sonner@2.0.3';
import { projectId } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Textarea } from './ui/textarea';
import { Coins, Sparkles, Copy, Download, FileEdit } from 'lucide-react';
import forestBackground from "figma:asset/361db553b72e5497a6985188e2d8f54574bc3e69.png";

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface CoverLetterGeneratorProps {
  session: any;
}

export function CoverLetterGenerator({ session }: CoverLetterGeneratorProps) {
  const [resumes, setResumes] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [selectedResume, setSelectedResume] = useState('');
  const [selectedJob, setSelectedJob] = useState('');
  const [tone, setTone] = useState('professional');
  const [coverLetter, setCoverLetter] = useState('');
  const [loading, setLoading] = useState(false);
  const [tokenBalance, setTokenBalance] = useState(0);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const token = session.access_token;

      const [resumesRes, jobsRes, profileRes] = await Promise.all([
        fetch(`${API_BASE}/resumes`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE}/jobs`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE}/profile`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      const resumesData = await resumesRes.json();
      setResumes(Array.isArray(resumesData) ? resumesData : []);

      const jobsData = await jobsRes.json();
      setJobs(Array.isArray(jobsData) ? jobsData : []);

      const profileData = await profileRes.json();
      setTokenBalance(profileData.tokens || 0);
    } catch (error) {
      console.error('Data load error:', error);
    }
  };

  const handleGenerate = async () => {
    if (!selectedResume || !selectedJob) {
      toast.error('Please select both a resume and a job posting');
      return;
    }

    if (tokenBalance < 5) {
      toast.error('Insufficient tokens. Purchase more to continue.');
      return;
    }

    setLoading(true);
    try {
      const token = session.access_token;
      const response = await fetch(`${API_BASE}/generate-cover-letter`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          resumeId: selectedResume,
          jobId: selectedJob,
          tone
        })
      });

      if (!response.ok) {
        const data = await response.json();
        console.error('API error response:', data);
        toast.error(data.error || 'Failed to generate cover letter');
        return;
      }

      const data = await response.json();

      if (data.error) {
        console.error('Cover letter error:', data.error);
        toast.error(data.error);
        return;
      }

      if (!data.coverLetter) {
        console.error('No cover letter in response:', data);
        toast.error('No cover letter was generated');
        return;
      }

      setCoverLetter(data.coverLetter);
      setTokenBalance(data.remainingTokens);
      toast.success('Cover letter generated! 5 tokens used.');
    } catch (error) {
      console.error('Generation error:', error);
      toast.error('Failed to generate cover letter');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(coverLetter);
    toast.success('Copied to clipboard!');
  };

  const handleDownload = () => {
    const blob = new Blob([coverLetter], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cover-letter.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast.success('Downloaded!');
  };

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
            <h1 className="page-title mb-2">Cover Letter Generator</h1>
            <p className="page-subtitle">AI-powered personalized cover letters</p>
          </div>
          
          <div className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary to-secondary text-white rounded-lg hover:shadow-[0_0_20px_rgba(255,215,0,0.5)] transition-all">
            <Coins className="size-5" />
            <span>{tokenBalance} Tokens</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Left Column - Settings */}
          <div className="space-y-6">
            <Card className="p-6 border-2 border-border">
              <h3 className="text-foreground mb-4">Configuration</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-muted-foreground mb-2">Select Resume</label>
                  <Select value={selectedResume} onValueChange={setSelectedResume}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a resume" />
                    </SelectTrigger>
                    <SelectContent>
                      {resumes.map((resume) => (
                        <SelectItem key={resume.id} value={resume.id}>
                          {resume.fileName}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-muted-foreground mb-2">Select Job Posting</label>
                  <Select value={selectedJob} onValueChange={setSelectedJob}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a job" />
                    </SelectTrigger>
                    <SelectContent>
                      {jobs.map((job) => (
                        <SelectItem key={job.id} value={job.id}>
                          {job.company} - {job.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-muted-foreground mb-2">Cover Letter Tone</label>
                  <Select value={tone} onValueChange={setTone}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="professional">Professional</SelectItem>
                      <SelectItem value="casual">Casual</SelectItem>
                      <SelectItem value="ats-optimized">ATS-Optimized</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="pt-4">
                  <Button
                    onClick={handleGenerate}
                    disabled={loading || !selectedResume || !selectedJob || tokenBalance < 5}
                    className="w-full hover:shadow-[0_0_20px_rgba(0,212,255,0.3)]"
                  >
                    <Sparkles className="size-4 mr-2" />
                    {loading ? 'Generating...' : 'Generate (5 Tokens)'}
                  </Button>
                  {tokenBalance < 5 && (
                    <p className="text-destructive mt-2">Insufficient tokens</p>
                  )}
                </div>
              </div>
            </Card>

            {coverLetter && (
              <Card className="p-6 border-2 border-border">
                <h3 className="text-foreground mb-4">Actions</h3>
                <div className="space-y-2">
                  <Button variant="outline" className="w-full hover:shadow-[0_0_20px_rgba(0,212,255,0.3)]" onClick={handleCopy}>
                    <Copy className="size-4 mr-2" />
                    Copy to Clipboard
                  </Button>
                  <Button variant="outline" className="w-full hover:shadow-[0_0_20px_rgba(0,212,255,0.3)]" onClick={handleDownload}>
                    <Download className="size-4 mr-2" />
                    Download as TXT
                  </Button>
                </div>
              </Card>
            )}
          </div>

          {/* Right Column - Preview */}
          <Card className="p-6 border-2 border-border">
            <div className="flex items-center gap-2 mb-4">
              <FileEdit className="size-5 text-accent" />
              <h3 className="text-foreground">Cover Letter Preview</h3>
            </div>

            {coverLetter ? (
              <Textarea
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                rows={20}
                className="font-mono"
              />
            ) : (
              <div className="h-96 flex items-center justify-center border-2 border-dashed border-border rounded-lg glow-cyan">
                <div className="text-center">
                  <FileEdit className="size-12 text-muted-foreground mx-auto mb-4" />
                  <p className="text-muted-foreground">Your generated cover letter will appear here</p>
                  <p className="text-muted-foreground mt-2">Select a resume and job, then click Generate</p>
                </div>
              </div>
            )}
          </Card>
        </div>
        </div>
      </div>
    </div>
  );
}