import { useState, useEffect } from 'react';
import { toast } from 'sonner@2.0.3';
import { projectId } from '../utils/supabase/info';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Progress } from './ui/progress';
import { Target, TrendingUp, BookOpen, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import forestBackground from "figma:asset/361db553b72e5497a6985188e2d8f54574bc3e69.png";

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface PersonalDevelopmentProps {
  session: any;
}

interface SkillGap {
  skill: string;
  frequency: number;
  jobs: string[]; // Job titles where this skill is missing
}

export function PersonalDevelopment({ session }: PersonalDevelopmentProps) {
  const [loading, setLoading] = useState(false);
  const [skillGaps, setSkillGaps] = useState<SkillGap[]>([]);
  const [totalJobs, setTotalJobs] = useState(0);
  const [isCached, setIsCached] = useState(false);
  const [lastCalculated, setLastCalculated] = useState<number | null>(null);

  useEffect(() => {
    loadSkillGaps(false); // Try to load from cache first
  }, []);

  const loadSkillGaps = async (forceRefresh = false) => {
    setLoading(true);
    try {
      const token = session.access_token;

      // Try to load cached data first unless forced refresh
      if (!forceRefresh) {
        const cacheRes = await fetch(`${API_BASE}/skill-gaps`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        
        if (cacheRes.ok) {
          const cacheData = await cacheRes.json();
          
          if (cacheData.cached && cacheData.data) {
            // Use cached data
            setSkillGaps(cacheData.data.skillGaps);
            setTotalJobs(cacheData.data.totalJobs);
            setIsCached(true);
            setLastCalculated(cacheData.data.calculatedAt);
            setLoading(false);
            toast.success('Loaded cached skill analysis');
            return;
          }
        }
      }

      // If no cache or forced refresh, recalculate
      setIsCached(false);
      await calculateSkillGaps(token);
    } catch (error) {
      console.error('Error loading skill gaps:', error);
      toast.error('Failed to load skill gaps');
      setLoading(false);
    }
  };

  const calculateSkillGaps = async (token: string) => {
    try {
      // Load all jobs
      const jobsRes = await fetch(`${API_BASE}/jobs`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const jobs = await jobsRes.json();
      
      if (!Array.isArray(jobs) || jobs.length === 0) {
        setSkillGaps([]);
        setTotalJobs(0);
        setLoading(false);
        return;
      }

      setTotalJobs(jobs.length);

      // Load all resumes to get the primary/first one
      const resumesRes = await fetch(`${API_BASE}/resumes`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const resumes = await resumesRes.json();
      
      if (!Array.isArray(resumes) || resumes.length === 0) {
        toast.error('Please upload a resume first to see skill gaps');
        setLoading(false);
        return;
      }

      // Use the first resume for analysis
      const primaryResume = resumes[0];

      // Aggregate missing skills from all jobs
      const skillMap = new Map<string, { count: number; jobs: string[] }>();

      // Analyze each job
      for (const job of jobs) {
        try {
          const analysisRes = await fetch(`${API_BASE}/analyze-match`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              resumeId: primaryResume.id,
              jobId: job.id
            })
          });

          const analysis = await analysisRes.json();

          if (analysis.missingSkills && Array.isArray(analysis.missingSkills)) {
            analysis.missingSkills.forEach((skill: string) => {
              const existing = skillMap.get(skill);
              if (existing) {
                existing.count++;
                existing.jobs.push(`${job.company} - ${job.title}`);
              } else {
                skillMap.set(skill, {
                  count: 1,
                  jobs: [`${job.company} - ${job.title}`]
                });
              }
            });
          }
        } catch (error) {
          console.error(`Error analyzing job ${job.id}:`, error);
        }
      }

      // Convert map to sorted array
      const gaps: SkillGap[] = Array.from(skillMap.entries())
        .map(([skill, data]) => ({
          skill,
          frequency: data.count,
          jobs: data.jobs
        }))
        .sort((a, b) => b.frequency - a.frequency);

      setSkillGaps(gaps);
      setLastCalculated(Date.now());
      
      // Save to cache
      await fetch(`${API_BASE}/skill-gaps`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          skillGaps: gaps,
          totalJobs: jobs.length,
          resumeId: primaryResume.id
        })
      });
      
      if (gaps.length > 0) {
        toast.success(`Found ${gaps.length} skill gaps to work on`);
      } else {
        toast.success('Great! No major skill gaps identified');
      }
    } catch (error) {
      console.error('Error calculating skill gaps:', error);
      toast.error('Failed to calculate skill gaps');
    } finally {
      setLoading(false);
    }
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
        <div className="max-w-5xl mx-auto">
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="page-title mb-2">Personal Development</h1>
            <p className="page-subtitle">
              Skills to improve based on your job applications
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            {isCached && lastCalculated && (
              <div className="text-muted-foreground">
                Last updated: {new Date(lastCalculated).toLocaleDateString()} at {new Date(lastCalculated).toLocaleTimeString()}
              </div>
            )}
            <Button onClick={() => loadSkillGaps(true)} disabled={loading}>
              <RefreshCw className={`size-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Analyzing...' : 'Refresh Analysis'}
            </Button>
          </div>
        </div>

        {loading && (
          <Card className="p-12 text-center border-2 border-border">
            <div className="w-16 h-16 border-4 border-accent border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-muted-foreground">Analyzing your skill gaps across all applications...</p>
          </Card>
        )}

        {!loading && totalJobs === 0 && (
          <Card className="p-12 text-center border-2 border-border">
            <AlertCircle className="size-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-foreground mb-2">No Job Postings Yet</h3>
            <p className="text-muted-foreground mb-6">
              Add some job postings to see which skills you should develop
            </p>
          </Card>
        )}

        {!loading && totalJobs > 0 && skillGaps.length === 0 && (
          <Card className="p-12 text-center border-2 border-border">
            <Target className="size-12 text-secondary mx-auto mb-4" />
            <h3 className="text-foreground mb-2">Excellent Profile Match!</h3>
            <p className="text-muted-foreground">
              Your resume matches all the requirements across {totalJobs} job posting{totalJobs > 1 ? 's' : ''}.
              Keep applying!
            </p>
          </Card>
        )}

        {!loading && skillGaps.length > 0 && (
          <>
            {isCached && (
              <Card className="p-4 mb-4 bg-accent/10 border-2 border-accent">
                <div className="flex items-center gap-2">
                  <AlertCircle className="size-5 text-accent" />
                  <p className="text-foreground">
                    Showing cached analysis - click "Refresh Analysis" to recalculate based on current data
                  </p>
                </div>
              </Card>
            )}
            
            {(() => {
              // Filter out low priority skills (< 25%)
              const prioritySkills = skillGaps.filter(gap => {
                const percentage = Math.round((gap.frequency / totalJobs) * 100);
                return percentage >= 25; // Only show medium and high priority
              });

              if (prioritySkills.length === 0) {
                return (
                  <Card className="p-12 text-center border-2 border-border">
                    <Target className="size-12 text-secondary mx-auto mb-4" />
                    <h3 className="text-foreground mb-2">Great Skills Coverage!</h3>
                    <p className="text-muted-foreground">
                      No high-priority skill gaps found. All missing skills appear in less than 25% of your target jobs.
                    </p>
                  </Card>
                );
              }

              return (
                <>
                  {/* Summary Card */}
                  <Card className="p-6 mb-6 bg-gradient-to-r from-accent/10 to-primary/10 border-2 border-accent">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 bg-accent rounded-lg flex items-center justify-center flex-shrink-0">
                        <TrendingUp className="size-6 text-white" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-foreground mb-2">Development Roadmap</h3>
                        <p className="text-muted-foreground mb-3">
                          We analyzed {totalJobs} job posting{totalJobs > 1 ? 's' : ''} and identified {prioritySkills.length} high-impact skill{prioritySkills.length > 1 ? 's' : ''}
                          to focus on. Learning these skills will improve your match rate significantly.
                        </p>
                        <div className="flex items-center gap-2">
                          <BookOpen className="size-4 text-accent" />
                          <span className="text-muted-foreground">
                            Showing only medium and high priority skills (appearing in 25%+ of jobs)
                          </span>
                        </div>
                      </div>
                    </div>
                  </Card>

                  {/* Skill Gap List */}
                  <div className="space-y-4">
                    {prioritySkills.map((gap, idx) => {
                      const percentage = Math.round((gap.frequency / totalJobs) * 100);
                      const isHighPriority = percentage >= 50;
                      const isMediumPriority = percentage >= 25 && percentage < 50;

                        return (
                        <Card key={idx} className="overflow-hidden border-2 border-border">
                          <div className="p-6">
                            {/* Header */}
                            <div className="flex items-start justify-between mb-4">
                              <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                  <h3 className="text-foreground">{gap.skill}</h3>
                                  <span className={`px-2 py-1 rounded-full text-white ${
                                    isHighPriority
                                      ? 'bg-destructive'
                                      : 'bg-amber-500'
                                  }`}>
                                    {isHighPriority ? 'High Priority' : 'Medium Priority'}
                                  </span>
                                </div>
                                <p className="text-muted-foreground">
                                  Required in {gap.frequency} of {totalJobs} job posting{totalJobs > 1 ? 's' : ''} ({percentage}%)
                                </p>
                              </div>
                            </div>

                            {/* Progress Bar */}
                            <div className="mb-4">
                              <Progress 
                                value={percentage} 
                                className="h-2"
                              />
                            </div>

                            {/* Job List */}
                            <div className="mb-4">
                              <p className="text-muted-foreground mb-2">Required for:</p>
                              <div className="space-y-1">
                                {gap.jobs.slice(0, 3).map((job, jobIdx) => (
                                  <div key={jobIdx} className="text-muted-foreground pl-4">
                                    • {job}
                                  </div>
                                ))}
                                {gap.jobs.length > 3 && (
                                  <div className="text-muted-foreground pl-4">
                                    + {gap.jobs.length - 3} more
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Learning Resources */}
                            <div className="flex flex-wrap gap-2">
                              <a
                                href={`https://www.coursera.org/search?query=${encodeURIComponent(gap.skill)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-2 bg-accent text-white rounded-lg hover:shadow-[0_0_20px_rgba(107,154,255,0.3)] transition-all"
                              >
                                <BookOpen className="size-4" />
                                Learn on Coursera
                                <ExternalLink className="size-3" />
                              </a>
                              <a
                                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(gap.skill + ' tutorial')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-2 bg-destructive text-white rounded-lg hover:shadow-[0_0_20px_rgba(255,0,110,0.3)] transition-all"
                              >
                                <BookOpen className="size-4" />
                                YouTube Tutorials
                                <ExternalLink className="size-3" />
                              </a>
                              <a
                                href={`https://www.udemy.com/courses/search/?q=${encodeURIComponent(gap.skill)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-2 bg-accent text-white rounded-lg hover:shadow-[0_0_20px_rgba(107,154,255,0.3)] transition-all"
                              >
                                <BookOpen className="size-4" />
                                Udemy Courses
                                <ExternalLink className="size-3" />
                              </a>
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </>
              );
            })()}
          </>
        )}
        </div>
      </div>
    </div>
  );
}
