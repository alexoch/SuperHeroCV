import { useState, useEffect } from 'react';
import { toast } from 'sonner@2.0.3';
import { projectId } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Target, TrendingUp, CheckCircle, XCircle, ExternalLink } from 'lucide-react';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface SkillAnalysisProps {
  session: any;
}

export function SkillAnalysis({ session }: SkillAnalysisProps) {
  const [resumes, setResumes] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [selectedResume, setSelectedResume] = useState('');
  const [selectedJob, setSelectedJob] = useState('');
  const [analysis, setAnalysis] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const token = session.access_token;

      const [resumesRes, jobsRes] = await Promise.all([
        fetch(`${API_BASE}/resumes`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE}/jobs`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);

      const resumesData = await resumesRes.json();
      const jobsData = await jobsRes.json();
      
      setResumes(Array.isArray(resumesData) ? resumesData : []);
      setJobs(Array.isArray(jobsData) ? jobsData : []);
    } catch (error) {
      console.error('Data load error:', error);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedResume || !selectedJob) {
      toast.error('Please select both a resume and a job posting');
      return;
    }

    setLoading(true);
    try {
      const token = session.access_token;
      const response = await fetch(`${API_BASE}/analyze-match`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          resumeId: selectedResume,
          jobId: selectedJob
        })
      });

      const data = await response.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setAnalysis(data);
      if (data.cached) {
        toast.success('Loaded cached analysis (no API calls needed)');
      } else {
        toast.success('Fresh skill analysis complete!');
      }
    } catch (error) {
      console.error('Analysis error:', error);
      toast.error('Failed to analyze skills');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 fade-in">
      <div className="max-w-5xl mx-auto">
        <div className="mb-8">
          <h1 className="text-foreground mb-2">Skill Match Analysis</h1>
          <p className="text-muted-foreground">Compare your skills against job requirements</p>
        </div>

        <Card className="p-6 mb-6 border-2 border-border" style={{backgroundColor: 'rgba(10, 14, 39, 0.8)', backdropFilter: 'blur(8px)'}}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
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
          </div>

          <div className="flex gap-3">
            <Button onClick={handleAnalyze} disabled={loading || !selectedResume || !selectedJob} className="hover:shadow-[0_0_20px_rgba(0,212,255,0.3)]">
              <Target className="size-4 mr-2" />
              {loading ? 'Analyzing...' : 'Analyze Match'}
            </Button>
            {analysis && (
              <Button
                variant="outline"
                onClick={() => {
                  setAnalysis(null);
                  handleAnalyze();
                }}
                disabled={loading || !selectedResume || !selectedJob}
                className="hover:shadow-[0_0_20px_rgba(0,212,255,0.3)]"
              >
                Refresh Analysis
              </Button>
            )}
          </div>
        </Card>

        {analysis && (
          <>
            {/* Cached indicator */}
            {analysis.cached && (
              <Card className="p-4 mb-6 border-2 border-secondary bg-secondary/10">
                <div className="flex items-center gap-2">
                  <CheckCircle className="size-5 text-secondary" />
                  <p className="text-foreground">
                    Using cached analysis - no API calls needed
                  </p>
                </div>
              </Card>
            )}

            {/* Match Score */}
            <Card className="p-6 mb-6 border-2 border-accent" style={{backgroundColor: 'rgba(10, 14, 39, 0.8)', backdropFilter: 'blur(8px)'}}>
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <h3 className="text-foreground mb-2">Overall Match Score</h3>
                  <p className="text-muted-foreground">Based on skill alignment with job requirements</p>
                </div>
                
                <div className="relative w-32 h-32">
                  <svg className="transform -rotate-90 w-32 h-32">
                    <circle
                      cx="64"
                      cy="64"
                      r="56"
                      stroke="#6b9aff"
                      strokeWidth="12"
                      fill="none"
                      opacity="0.2"
                    />
                    <circle
                      cx="64"
                      cy="64"
                      r="56"
                      stroke={analysis.matchPercentage >= 70 ? '#00d4ff' : analysis.matchPercentage >= 50 ? '#ffd700' : '#ff006e'}
                      strokeWidth="12"
                      fill="none"
                      strokeDasharray={`${(analysis.matchPercentage / 100) * 351.68} 351.68`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-foreground font-bold text-2xl">{analysis.matchPercentage}%</span>
                  </div>
                </div>
              </div>

              {/* Match Quality Explanation */}
              {analysis.matchExplanation && (
                <div
                  className="mt-4 p-5 rounded-lg border-2 flex items-start gap-3"
                  style={{
                    backgroundColor: analysis.matchPercentage >= 70
                      ? 'rgba(0, 212, 255, 0.15)'
                      : analysis.matchPercentage >= 50
                      ? 'rgba(255, 215, 0, 0.25)'
                      : 'rgba(255, 0, 110, 0.15)',
                    borderColor: analysis.matchPercentage >= 70
                      ? '#00d4ff'
                      : analysis.matchPercentage >= 50
                      ? '#ffd700'
                      : '#ff006e'
                  }}
                >
                  <TrendingUp
                    className="size-5 mt-0.5 flex-shrink-0"
                    style={{
                      color: analysis.matchPercentage >= 70
                        ? '#00d4ff'
                        : analysis.matchPercentage >= 50
                        ? '#ffd700'
                        : '#ff006e'
                    }}
                  />
                  <div>
                    <p
                      className="mb-2 font-bold text-lg"
                      style={{
                        color: analysis.matchPercentage >= 70
                          ? '#00d4ff'
                          : analysis.matchPercentage >= 50
                          ? '#ff0000'
                          : '#ff006e'
                      }}
                    >
                      {analysis.matchPercentage >= 70
                        ? '✨ Strong Match!'
                        : analysis.matchPercentage >= 50
                        ? '⭐ Fair Match'
                        : '⚠️ Weak Match'}
                    </p>
                    <p
                      className="leading-relaxed font-medium"
                      style={{
                        color: analysis.matchPercentage >= 70
                          ? '#e0e6ff'
                          : analysis.matchPercentage >= 50
                          ? '#ff0000'
                          : '#e0e6ff'
                      }}
                    >
                      {analysis.matchExplanation}
                    </p>
                  </div>
                </div>
              )}
            </Card>

            {/* Matching Skills */}
            <Card className="p-6 mb-6 border-2 border-secondary" style={{backgroundColor: 'rgba(10, 14, 39, 0.8)', backdropFilter: 'blur(8px)'}}>
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle className="size-6 text-secondary" />
                <h3 className="text-foreground">Matching Skills ({analysis.matchingSkills?.length || 0})</h3>
              </div>

              <div className="flex flex-wrap gap-2">
                {analysis.matchingSkills?.map((skill: string, idx: number) => (
                  <span
                    key={idx}
                    className="px-3 py-2 bg-secondary/20 text-foreground rounded-lg border border-secondary flex items-center gap-2"
                  >
                    <CheckCircle className="size-4 text-secondary" />
                    {skill}
                  </span>
                ))}
              </div>
            </Card>

            {/* Missing Skills */}
            {analysis.missingSkills?.length > 0 && (
              <Card className="p-6 mb-6 border-2 border-destructive" style={{backgroundColor: 'rgba(10, 14, 39, 0.8)', backdropFilter: 'blur(8px)'}}>
                <div className="flex items-center gap-2 mb-4">
                  <XCircle className="size-6 text-destructive" />
                  <h3 className="text-foreground">Missing Skills ({analysis.missingSkills.length})</h3>
                </div>

                <div className="space-y-3">
                  {analysis.missingSkills?.map((skill: string, idx: number) => (
                    <div key={idx} className="flex items-center justify-between p-3 bg-destructive/10 rounded-lg border border-destructive">
                      <div className="flex items-center gap-2">
                        <XCircle className="size-4 text-destructive" />
                        <span className="text-foreground">{skill}</span>
                      </div>
                      <a
                        href={`https://www.coursera.org/search?query=${encodeURIComponent(skill)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-secondary hover:underline flex items-center gap-1 hover:shadow-[0_0_15px_rgba(0,212,255,0.3)] transition-all px-2 py-1 rounded"
                      >
                        Learn on Coursera
                        <ExternalLink className="size-3" />
                      </a>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* AI Advice */}
            {analysis.advice && (
              <Card className="p-6 border-2 border-accent" style={{backgroundColor: 'rgba(10, 14, 39, 0.8)', backdropFilter: 'blur(8px)'}}>
                <h3 className="text-foreground mb-4">AI Recommendations</h3>
                <p className="text-muted-foreground leading-relaxed">{analysis.advice}</p>
              </Card>
            )}
          </>
        )}
      </div>
    </div>
  );
}