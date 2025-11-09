import { useState, useEffect } from 'react';
import { projectId } from '../utils/supabase/info';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Badge } from './ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import forestBackground from "figma:asset/361db553b72e5497a6985188e2d8f54574bc3e69.png";
import { 
  Briefcase, 
  Search, 
  Trash2, 
  Eye, 
  ExternalLink,
  Calendar,
  Plus,
  Sparkles,
  LinkIcon,
  CheckCircle2,
  TrendingUp,
  CheckCircle,
  XCircle
} from 'lucide-react';
import { toast } from 'sonner@2.0.3';
import { Page } from '../App';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface JobPostingsProps {
  session: any;
  onNavigate: (page: Page) => void;
}

interface Job {
  id: string;
  userId: string;
  company: string;
  title: string;
  description: string;
  url?: string;
  requiredSkills: string[];
  createdAt: number;
  matchPercentage?: number;
  matchingSkills?: string[];
  missingSkills?: string[];
  matchExplanation?: string;
  matchQuality?: string;
  advice?: string;
  analyzedResumeId?: string;
  analyzedAt?: number;
}

export function JobPostings({ session, onNavigate }: JobPostingsProps) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [filteredJobs, setFilteredJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [activeResume, setActiveResume] = useState<any>(null);
  const [analyzingMatches, setAnalyzingMatches] = useState(false);

  // Add Job Dialog State
  const [isAddJobOpen, setIsAddJobOpen] = useState(false);
  const [company, setCompany] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [extractedJob, setExtractedJob] = useState<any>(null);

  useEffect(() => {
    loadJobsAndResume();
  }, []);

  useEffect(() => {
    filterJobs();
  }, [jobs, searchTerm]);

  const loadJobsAndResume = async () => {
    const startTime = performance.now();
    try {
      const token = session.access_token;
      
      // Load jobs and resumes in parallel
      const [jobsResponse, resumesResponse] = await Promise.all([
        fetch(`${API_BASE}/jobs`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE}/resumes`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);
      
      const jobsData = await jobsResponse.json();
      const resumesData = await resumesResponse.json();
      
      const jobsList = Array.isArray(jobsData) ? jobsData : [];
      const resumesList = Array.isArray(resumesData) ? resumesData : [];
      
      console.log('=== JOBS LOADED FROM API ===');
      console.log('Total jobs:', jobsList.length);
      jobsList.forEach((job, idx) => {
        console.log(`Job ${idx + 1}:`, {
          company: job.company,
          title: job.title,
          hasMatchPercentage: job.matchPercentage !== undefined,
          matchPercentage: job.matchPercentage,
          hasAnalyzedResumeId: !!job.analyzedResumeId,
          analyzedResumeId: job.analyzedResumeId
        });
      });
      
      // Get the most recent resume
      const latestResume = resumesList.length > 0 
        ? resumesList.sort((a, b) => b.createdAt - a.createdAt)[0]
        : null;
      
      if (latestResume) {
        console.log('Latest resume:', latestResume.id);
      } else {
        console.log('No resume found');
      }
      
      setActiveResume(latestResume);
      
      // Always set jobs immediately
      setJobs(jobsList);
      
      // Check if any jobs need analysis (only if we have a resume)
      if (latestResume && jobsList.length > 0) {
        const jobsNeedingAnalysis = jobsList.filter(job => 
          !job.analyzedResumeId || 
          job.analyzedResumeId !== latestResume.id || 
          job.matchPercentage === undefined
        );
        
        console.log('=== ANALYSIS CHECK ===');
        console.log('Jobs needing analysis:', jobsNeedingAnalysis.length);
        console.log('Jobs with cached analysis:', jobsList.length - jobsNeedingAnalysis.length);
        
        if (jobsNeedingAnalysis.length > 0) {
          console.log('Calling calculateMatchPercentages for', jobsNeedingAnalysis.length, 'jobs');
          // Calculate in background without blocking
          calculateMatchPercentages(jobsList, latestResume);
        } else {
          console.log('✅ All jobs have cached analysis - skipping API calls');
        }
      } else {
        console.log('No resume or no jobs - skipping analysis');
      }
      
      const loadTime = performance.now() - startTime;
      console.log(`Page loaded in ${(loadTime / 1000).toFixed(2)}s`);
    } catch (error) {
      console.error('Jobs load error:', error);
      toast.error('Failed to load job postings');
    } finally {
      setLoading(false);
    }
  };

  const calculateMatchPercentages = async (jobsList: Job[], resume: any, forceRecalculate = false) => {
    // Separate jobs that need analysis from those with cached results
    const jobsNeedingAnalysis: Job[] = [];
    const jobsWithCachedAnalysis: Job[] = [];
    
    jobsList.forEach(job => {
      if (forceRecalculate || !job.analyzedResumeId || job.analyzedResumeId !== resume.id || job.matchPercentage === undefined) {
        jobsNeedingAnalysis.push(job);
      } else {
        jobsWithCachedAnalysis.push(job);
      }
    });
    
    console.log(`✅ Using cached analysis for ${jobsWithCachedAnalysis.length} jobs (from KV store)`);
    console.log(`🔄 Calculating fresh analysis for ${jobsNeedingAnalysis.length} jobs (will call OpenAI)`);
    
    // If no jobs need analysis, just use the cached data
    if (jobsNeedingAnalysis.length === 0) {
      console.log('✅ All jobs have cached analysis - NO OpenAI API calls needed!');
      setJobs(jobsList);
      return;
    }
    
    setAnalyzingMatches(true);
    
    try {
      const token = session.access_token;
      
      // Process jobs in batches of 3 to avoid overwhelming the API
      const BATCH_SIZE = 3;
      const updatedJobs = [...jobsWithCachedAnalysis];
      
      for (let i = 0; i < jobsNeedingAnalysis.length; i += BATCH_SIZE) {
        const batch = jobsNeedingAnalysis.slice(i, i + BATCH_SIZE);
        console.log(`🔄 Processing batch ${Math.floor(i / BATCH_SIZE) + 1} (${batch.length} jobs) - calling OpenAI...`);
        
        // Process batch in parallel
        const batchResults = await Promise.all(
          batch.map(async (job) => {
            try {
              console.log(`📡 Calling /analyze-match for job: ${job.company} - ${job.title}`);
              const response = await fetch(`${API_BASE}/analyze-match`, {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${token}`,
                  'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                  resumeId: resume.id,
                  jobId: job.id,
                  forceRecalculate
                })
              });
              
              const data = await response.json();
              
              console.log(`✅ Analysis complete for ${job.company}:`, {
                cached: data.cached,
                matchPercentage: data.matchPercentage
              });
              
              return {
                ...job,
                matchPercentage: data.matchPercentage || 0,
                matchingSkills: data.matchingSkills || [],
                missingSkills: data.missingSkills || [],
                matchExplanation: data.matchExplanation || '',
                matchQuality: data.matchQuality || '',
                advice: data.advice || '',
                analyzedResumeId: resume.id,
                analyzedAt: Date.now()
              };
            } catch (error) {
              console.error(`❌ Match calculation error for job ${job.id}:`, error);
              return { ...job, matchPercentage: 0 };
            }
          })
        );
        
        // Add batch results and update UI immediately
        updatedJobs.push(...batchResults);
        setJobs([...updatedJobs]);
        
        console.log(`✅ Batch complete. ${updatedJobs.length}/${jobsList.length} jobs processed.`);
      }
      
      console.log('✅ All analysis complete! Data saved to KV store.');
    } catch (error) {
      console.error('Match percentage calculation error:', error);
    } finally {
      setAnalyzingMatches(false);
    }
  };

  const filterJobs = () => {
    if (!searchTerm) {
      setFilteredJobs(jobs);
      return;
    }

    const filtered = jobs.filter(job =>
      job.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      job.description?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    setFilteredJobs(filtered);
  };

  const handleDelete = async (jobId: string) => {
    if (!confirm('Are you sure you want to delete this job posting?')) return;

    try {
      const token = session.access_token;
      await fetch(`${API_BASE}/job/${jobId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      toast.success('Job posting deleted');
      loadJobsAndResume();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Failed to delete job posting');
    }
  };

  const handleSubmitJob = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const token = session.access_token;
      const response = await fetch(`${API_BASE}/parse-job`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          company,
          title,
          description,
          url
        })
      });

      const data = await response.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setExtractedJob(data.job);
      toast.success('Job posting saved successfully!');
      
      // Reload jobs to show the new one
      await loadJobsAndResume();
      
      // Reset form after a delay
      setTimeout(() => {
        handleResetJobForm();
        setIsAddJobOpen(false);
      }, 2000);
    } catch (error) {
      console.error('Job parsing error:', error);
      toast.error('Failed to parse job posting');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetJobForm = () => {
    setCompany('');
    setTitle('');
    setDescription('');
    setUrl('');
    setExtractedJob(null);
  };

  const getMatchColor = (percentage: number) => {
    if (percentage >= 75) return 'text-secondary bg-green-50 border-green-200';
    if (percentage >= 50) return 'text-amber-600 bg-amber-50 border-amber-200';
    return 'text-destructive bg-red-50 border-red-200';
  };

  const getMatchLabel = (percentage: number) => {
    if (percentage >= 75) return 'Excellent Match';
    if (percentage >= 50) return 'Good Match';
    return 'Fair Match';
  };

  const handleViewDetails = (job: Job) => {
    setSelectedJob(job);
    setIsDetailOpen(true);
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
            <div className="h-64 bg-border rounded"></div>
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
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="page-title mb-2">Job Postings</h1>
          <p className="page-subtitle">View and manage all saved job postings</p>
        </div>

        <Button onClick={() => setIsAddJobOpen(true)}>
          <Plus className="size-4 mr-2" />
          Add Job Posting
        </Button>
      </div>

      {/* Search and Refresh */}
      <Card className="p-4 mb-6 border-2 border-border">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search by company, title, or description..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          {activeResume && jobs.length > 0 && (
            <Button
              variant="outline"
              onClick={() => calculateMatchPercentages(jobs, activeResume, true)}
              disabled={analyzingMatches}
            >
              <TrendingUp className="size-4 mr-2" />
              {analyzingMatches ? 'Analyzing...' : 'Refresh Analysis'}
            </Button>
          )}
        </div>
      </Card>

      {/* Resume Status */}
      {!activeResume && jobs.length > 0 && (
        <Card className="p-4 mb-6 bg-amber-50 border-amber-200">
          <p className="text-amber-800">
            Upload a resume to see automatic skill match analysis for each job posting
          </p>
        </Card>
      )}

      {analyzingMatches && (
        <Card className="p-4 mb-6 bg-accent/10 border-2 border-accent">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-accent"></div>
              <div>
                <p className="text-accent">Analyzing skill matches with AI...</p>
                <p className="text-accent">
                  {jobs.filter(j => j.matchPercentage !== undefined).length} / {jobs.length} jobs analyzed
                </p>
              </div>
            </div>
            <div className="text-accent">
              {Math.round((jobs.filter(j => j.matchPercentage !== undefined).length / jobs.length) * 100)}%
            </div>
          </div>
        </Card>
      )}

      {activeResume && jobs.length > 0 && !analyzingMatches && jobs.some(j => j.matchPercentage !== undefined) && (
        <Card className="p-4 mb-6 bg-green-50 border-green-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CheckCircle2 className="size-5 text-green-600" />
              <div>
                <p className="text-green-800">
                  Skill match analysis complete for {activeResume.fileName}
                </p>
                <p className="text-green-600">
                  {jobs.filter(j => j.analyzedResumeId === activeResume.id).length} of {jobs.length} jobs analyzed • Using cached results (no API calls)
                </p>
              </div>
            </div>
            {jobs.some(job => job.analyzedAt) && (
              <p className="text-green-600">
                {new Date(Math.max(...jobs.filter(j => j.analyzedAt).map(j => j.analyzedAt!))).toLocaleString()}
              </p>
            )}
          </div>
        </Card>
      )}

      {/* Jobs Grid */}
      {filteredJobs.length === 0 ? (
        <Card className="p-12 text-center border-2 border-border">
          <Briefcase className="size-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-foreground mb-2">No job postings found</h3>
          <p className="text-muted-foreground mb-6">
            {jobs.length === 0
              ? 'Start by adding your first job posting'
              : 'Try adjusting your search'}
          </p>
          {jobs.length === 0 && (
            <Button onClick={() => setIsAddJobOpen(true)}>
              <Plus className="size-4 mr-2" />
              Add Job Posting
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredJobs.map((job) => (
            <Card key={job.id} className="p-6 border-2 border-border hover:shadow-[0_0_20px_rgba(0,212,255,0.3)] transition-all fade-in">
              {/* Match Percentage Badge */}
              {job.matchPercentage !== undefined && activeResume && (
                <div className="mb-4">
                  <div className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border ${getMatchColor(job.matchPercentage)}`}>
                    <div className="relative w-8 h-8">
                      <svg className="transform -rotate-90 w-8 h-8">
                        <circle
                          cx="16"
                          cy="16"
                          r="14"
                          stroke="currentColor"
                          strokeWidth="3"
                          fill="none"
                          className="opacity-20"
                        />
                        <circle
                          cx="16"
                          cy="16"
                          r="14"
                          stroke="currentColor"
                          strokeWidth="3"
                          fill="none"
                          strokeDasharray={`${(job.matchPercentage / 100) * 87.96} 87.96`}
                          strokeLinecap="round"
                        />
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-[10px]">{job.matchPercentage}%</span>
                      </div>
                    </div>
                    <div>
                      <p className="text-xs">{getMatchLabel(job.matchPercentage)}</p>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-gradient-to-br from-accent to-primary rounded-lg flex items-center justify-center">
                    <Briefcase className="size-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-foreground mb-1">{job.company}</h3>
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <Calendar className="size-3" />
                      <span>
                        {new Date(job.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <h4 className="text-foreground mb-3">{job.title}</h4>

              <p className="text-muted-foreground mb-4 line-clamp-3">
                {job.description || 'No description available'}
              </p>

              {/* Skills */}
              {job.requiredSkills && job.requiredSkills.length > 0 && (
                <div className="mb-4">
                  <p className="text-muted-foreground mb-2">Required Skills</p>
                  <div className="flex flex-wrap gap-2">
                    {job.requiredSkills.slice(0, 4).map((skill, idx) => (
                      <Badge key={idx} variant="secondary">
                        {skill}
                      </Badge>
                    ))}
                    {job.requiredSkills.length > 4 && (
                      <Badge variant="outline">
                        +{job.requiredSkills.length - 4} more
                      </Badge>
                    )}
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2 pt-4 border-t border-border">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleViewDetails(job)}
                  className="flex-1"
                >
                  <Eye className="size-4 mr-2" />
                  View
                </Button>
                {job.url && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => window.open(job.url, '_blank')}
                  >
                    <ExternalLink className="size-4" />
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleDelete(job.id)}
                  className="text-destructive hover:bg-red-50"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Add Job Dialog */}
      <Dialog open={isAddJobOpen} onOpenChange={setIsAddJobOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Job Posting</DialogTitle>
          </DialogHeader>

          <div className="pt-4">
            <Tabs defaultValue="paste">
              <TabsList className="mb-6">
                <TabsTrigger value="paste">Paste Job Description</TabsTrigger>
                <TabsTrigger value="url">Enter Job URL</TabsTrigger>
              </TabsList>

              <TabsContent value="paste">
                <form onSubmit={handleSubmitJob} className="space-y-4">
                  <div>
                    <label className="block text-muted-foreground mb-2">Company Name</label>
                    <Input
                      placeholder="e.g., Google"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-muted-foreground mb-2">Job Title</label>
                    <Input
                      placeholder="e.g., Senior Frontend Developer"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-muted-foreground mb-2">Job Description</label>
                    <Textarea
                      placeholder="Paste the full job description here..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={12}
                      required
                    />
                  </div>

                  <div className="flex gap-3">
                    <Button type="submit" disabled={submitting}>
                      <Sparkles className="size-4 mr-2" />
                      {submitting ? 'Saving...' : 'Save & Analyze Job'}
                    </Button>
                    {extractedJob && (
                      <Button type="button" variant="outline" onClick={handleResetJobForm}>
                        Add Another
                      </Button>
                    )}
                  </div>
                </form>
              </TabsContent>

              <TabsContent value="url">
                <form onSubmit={handleSubmitJob} className="space-y-4">
                  <div>
                    <label className="block text-muted-foreground mb-2">Job URL</label>
                    <div className="flex gap-2">
                      <Input
                        type="url"
                        placeholder="https://linkedin.com/jobs/..."
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        required
                      />
                      <Button type="submit" disabled={submitting}>
                        <LinkIcon className="size-4 mr-2" />
                        Fetch
                      </Button>
                    </div>
                    <p className="text-muted-foreground mt-2">
                      Supports LinkedIn, Indeed, and other job boards
                    </p>
                  </div>

                  {url && (
                    <>
                      <div>
                        <label className="block text-muted-foreground mb-2">Company Name</label>
                        <Input
                          placeholder="Auto-filled from URL"
                          value={company}
                          onChange={(e) => setCompany(e.target.value)}
                        />
                      </div>

                      <div>
                        <label className="block text-muted-foreground mb-2">Job Title</label>
                        <Input
                          placeholder="Auto-filled from URL"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                        />
                      </div>
                    </>
                  )}
                </form>
              </TabsContent>
            </Tabs>

            {extractedJob && (
              <Card className="p-6 border-2 border-green-200 bg-green-50/50 mt-6">
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                    <CheckCircle2 className="size-5 text-green-600" />
                  </div>
                  <div>
                    <h3 className="text-foreground">Job Posting Saved!</h3>
                    <p className="text-muted-foreground">Successfully saved and analyzed job requirements</p>
                  </div>
                </div>

                <div className="space-y-4 pt-4 border-t border-border">
                  <div>
                    <p className="text-muted-foreground mb-2">Company</p>
                    <p className="text-foreground">{extractedJob.company}</p>
                  </div>

                  <div>
                    <p className="text-muted-foreground mb-2">Position</p>
                    <p className="text-foreground">{extractedJob.title}</p>
                  </div>

                  <div>
                    <p className="text-muted-foreground mb-2">Required Skills</p>
                    <div className="flex flex-wrap gap-2">
                      {extractedJob.requiredSkills?.map((skill: string, idx: number) => (
                        <span
                          key={idx}
                          className="px-3 py-1 bg-accent/10 text-accent rounded-full border-2 border-accent"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Job Detail Dialog */}
      <Dialog open={isDetailOpen} onOpenChange={setIsDetailOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Job Posting Details</DialogTitle>
          </DialogHeader>
          
          {selectedJob && (
            <div className="space-y-6 pt-4">
              {/* Match Analysis */}
              {selectedJob.matchPercentage !== undefined && activeResume && (
                <>
                  {/* Match Score */}
                  <div className={`p-4 rounded-lg border ${getMatchColor(selectedJob.matchPercentage)}`}>
                    <div className="flex items-center gap-4">
                      <div className="relative w-16 h-16">
                        <svg className="transform -rotate-90 w-16 h-16">
                          <circle
                            cx="32"
                            cy="32"
                            r="28"
                            stroke="currentColor"
                            strokeWidth="6"
                            fill="none"
                            className="opacity-20"
                          />
                          <circle
                            cx="32"
                            cy="32"
                            r="28"
                            stroke="currentColor"
                            strokeWidth="6"
                            fill="none"
                            strokeDasharray={`${(selectedJob.matchPercentage / 100) * 175.93} 175.93`}
                            strokeLinecap="round"
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span>{selectedJob.matchPercentage}%</span>
                        </div>
                      </div>
                      <div>
                        <p>Skill Match</p>
                        <p className="text-xs opacity-75">{getMatchLabel(selectedJob.matchPercentage)}</p>
                      </div>
                    </div>
                  </div>

                  {/* AI Match Explanation */}
                  {selectedJob.matchExplanation && (
                    <div className={`p-4 rounded-lg border flex items-start gap-3 ${
                      selectedJob.matchPercentage >= 70 
                        ? 'bg-green-50 border-green-200' 
                        : selectedJob.matchPercentage >= 50 
                        ? 'bg-amber-50 border-amber-200' 
                        : 'bg-red-50 border-red-200'
                    }`}>
                      <TrendingUp className={`size-5 mt-0.5 flex-shrink-0 ${
                        selectedJob.matchPercentage >= 70 
                          ? 'text-green-600' 
                          : selectedJob.matchPercentage >= 50 
                          ? 'text-amber-600' 
                          : 'text-red-600'
                      }`} />
                      <div>
                        <p className={`mb-1 ${
                          selectedJob.matchPercentage >= 70 
                            ? 'text-green-800' 
                            : selectedJob.matchPercentage >= 50 
                            ? 'text-amber-800' 
                            : 'text-red-800'
                        }`}>
                          {selectedJob.matchPercentage >= 70 
                            ? 'Strong Match!' 
                            : selectedJob.matchPercentage >= 50 
                            ? 'Fair Match' 
                            : 'Weak Match'}
                        </p>
                        <p className={`leading-relaxed ${
                          selectedJob.matchPercentage >= 70 
                            ? 'text-green-700' 
                            : selectedJob.matchPercentage >= 50 
                            ? 'text-amber-700' 
                            : 'text-red-700'
                        }`}>
                          {selectedJob.matchExplanation}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Matching Skills */}
                  {selectedJob.matchingSkills && selectedJob.matchingSkills.length > 0 && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <CheckCircle className="size-5 text-green-600" />
                        <p className="text-green-800">Matching Skills ({selectedJob.matchingSkills.length})</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedJob.matchingSkills.map((skill, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1.5 bg-green-100 text-green-700 rounded-lg border border-green-300 flex items-center gap-2"
                          >
                            <CheckCircle className="size-3.5" />
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Missing Skills */}
                  {selectedJob.missingSkills && selectedJob.missingSkills.length > 0 && (
                    <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <XCircle className="size-5 text-red-600" />
                        <p className="text-red-800">Missing Skills ({selectedJob.missingSkills.length})</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {selectedJob.missingSkills.map((skill, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1.5 bg-red-100 text-red-700 rounded-lg border border-red-300 flex items-center gap-2"
                          >
                            <XCircle className="size-3.5" />
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}

              <div className="flex items-center gap-4 pb-4 border-b border-border">
                <div className="w-16 h-16 bg-gradient-to-br from-accent to-primary rounded-lg flex items-center justify-center">
                  <Briefcase className="size-8 text-white" />
                </div>
                <div className="flex-1">
                  <h2 className="text-foreground mb-1">{selectedJob.company}</h2>
                  <p className="text-muted-foreground">{selectedJob.title}</p>
                  <div className="flex items-center gap-2 text-muted-foreground mt-1">
                    <Calendar className="size-4" />
                    <span>
                      Added on {new Date(selectedJob.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </div>

              {selectedJob.url && (
                <div>
                  <p className="text-muted-foreground mb-2">Job URL</p>
                  <a
                    href={selectedJob.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-accent hover:text-blue-700"
                  >
                    {selectedJob.url}
                    <ExternalLink className="size-4" />
                  </a>
                </div>
              )}

              <div>
                <p className="text-muted-foreground mb-2">Description</p>
                <div className="bg-card rounded-lg p-4">
                  <p className="text-muted-foreground whitespace-pre-wrap">
                    {selectedJob.description || 'No description available'}
                  </p>
                </div>
              </div>

              {selectedJob.requiredSkills && selectedJob.requiredSkills.length > 0 && (
                <div>
                  <p className="text-muted-foreground mb-3">Required Skills ({selectedJob.requiredSkills.length})</p>
                  <div className="flex flex-wrap gap-2">
                    {selectedJob.requiredSkills.map((skill, idx) => (
                      <Badge key={idx} variant="secondary" className="px-3 py-1">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-3 pt-4 border-t border-border">
                <Button 
                  onClick={() => onNavigate('cover-letter')}
                  className="flex-1"
                >
                  Generate Cover Letter
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
}