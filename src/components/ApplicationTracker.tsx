import { useState, useEffect } from 'react';
import { toast } from 'sonner@2.0.3';
import { projectId } from '../utils/supabase/info';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { Input } from './ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Plus, Search, Filter, Briefcase, Calendar, Trash2, Edit } from 'lucide-react';
import forestBackground from "figma:asset/361db553b72e5497a6985188e2d8f54574bc3e69.png";

const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

interface ApplicationTrackerProps {
  session: any;
  openDialog?: boolean;
  onDialogChange?: (open: boolean) => void;
}

export function ApplicationTracker({ session, openDialog, onDialogChange }: ApplicationTrackerProps) {
  const [applications, setApplications] = useState<any[]>([]);
  const [filteredApps, setFilteredApps] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedJobId, setSelectedJobId] = useState('');
  const [inputMode, setInputMode] = useState<'select' | 'manual'>('select');
  const [newApp, setNewApp] = useState({
    company: '',
    title: '',
    status: 'applied',
    followUpDate: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    filterApplications();
  }, [applications, searchTerm, statusFilter]);

  // Sync dialog state with parent component
  useEffect(() => {
    if (openDialog !== undefined) {
      setIsDialogOpen(openDialog);
    }
  }, [openDialog]);

  const loadData = async () => {
    try {
      const token = session.access_token;
      
      const [applicationsRes, jobsRes] = await Promise.all([
        fetch(`${API_BASE}/applications`, {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch(`${API_BASE}/jobs`, {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);
      
      const applicationsData = await applicationsRes.json();
      setApplications(Array.isArray(applicationsData) ? applicationsData : []);
      
      const jobsData = await jobsRes.json();
      setJobs(Array.isArray(jobsData) ? jobsData : []);
    } catch (error) {
      console.error('Data load error:', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  const loadApplications = async () => {
    try {
      const token = session.access_token;
      const response = await fetch(`${API_BASE}/applications`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      setApplications(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Applications load error:', error);
      toast.error('Failed to load applications');
    }
  };

  const filterApplications = () => {
    let filtered = applications;

    if (searchTerm) {
      filtered = filtered.filter(app =>
        app.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
        app.title.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(app => app.status === statusFilter);
    }

    setFilteredApps(filtered);
  };

  const handleJobSelect = (jobId: string) => {
    setSelectedJobId(jobId);
    const selectedJob = jobs.find(job => job.id === jobId);
    if (selectedJob) {
      setNewApp({
        ...newApp,
        company: selectedJob.company,
        title: selectedJob.title
      });
    }
  };

  const handleDialogClose = (open: boolean) => {
    setIsDialogOpen(open);
    onDialogChange?.(open); // Notify parent component
    if (!open) {
      // Reset form when closing
      setNewApp({ company: '', title: '', status: 'applied', followUpDate: '' });
      setSelectedJobId('');
      setInputMode('select');
    }
  };

  const handleCreateApp = async () => {
    if (!newApp.company || !newApp.title) {
      toast.error('Please fill in company and title');
      return;
    }

    try {
      const token = session.access_token;
      const response = await fetch(`${API_BASE}/application`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(newApp)
      });

      const data = await response.json();

      if (data.error) {
        toast.error(data.error);
        return;
      }

      toast.success('Application added!');
      setIsDialogOpen(false);
      onDialogChange?.(false); // Notify parent component
      setNewApp({ company: '', title: '', status: 'applied', followUpDate: '' });
      setSelectedJobId('');
      setInputMode('select');
      loadApplications();
    } catch (error) {
      console.error('Application creation error:', error);
      toast.error('Failed to create application');
    }
  };

  const handleUpdateStatus = async (appId: string, status: string) => {
    try {
      const token = session.access_token;
      await fetch(`${API_BASE}/application/${appId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ status })
      });

      toast.success('Status updated!');
      loadApplications();
    } catch (error) {
      console.error('Status update error:', error);
      toast.error('Failed to update status');
    }
  };

  const handleDelete = async (appId: string) => {
    if (!confirm('Are you sure you want to delete this application?')) return;

    try {
      const token = session.access_token;
      await fetch(`${API_BASE}/application/${appId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      toast.success('Application deleted');
      loadApplications();
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('Failed to delete application');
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
          <h1 className="page-title mb-2">Application Tracker</h1>
          <p className="page-subtitle">Manage and track all your job applications</p>
        </div>

        <Dialog open={isDialogOpen} onOpenChange={handleDialogClose}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="size-4 mr-2" />
              Add Application
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add New Application</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              {/* Mode Toggle */}
              <div className="flex gap-2 p-1 bg-background/50 border border-border rounded-lg">
                <button
                  onClick={() => setInputMode('select')}
                  className={`flex-1 px-4 py-2 rounded-md transition-all ${
                    inputMode === 'select'
                      ? 'bg-accent/20 text-accent shadow-[0_0_15px_rgba(107,154,255,0.3)] border border-accent'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Briefcase className="size-4 inline mr-2" />
                  Select Job
                </button>
                <button
                  onClick={() => {
                    setInputMode('manual');
                    setSelectedJobId('');
                    setNewApp({ ...newApp, company: '', title: '' });
                  }}
                  className={`flex-1 px-4 py-2 rounded-md transition-all ${
                    inputMode === 'manual'
                      ? 'bg-accent/20 text-accent shadow-[0_0_15px_rgba(107,154,255,0.3)] border border-accent'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Edit className="size-4 inline mr-2" />
                  Enter Manually
                </button>
              </div>

              {/* Select from Saved Jobs */}
              {inputMode === 'select' && (
                <>
                  <div>
                    <label className="block text-muted-foreground mb-2">Select Job Posting</label>
                    <Select value={selectedJobId} onValueChange={handleJobSelect}>
                      <SelectTrigger>
                        <SelectValue placeholder="Choose from saved jobs" />
                      </SelectTrigger>
                      <SelectContent>
                        {jobs.length === 0 ? (
                          <div className="px-2 py-6 text-center text-muted-foreground">
                            No saved job postings found
                          </div>
                        ) : (
                          jobs.map((job) => (
                            <SelectItem key={job.id} value={job.id}>
                              {job.company} - {job.title}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                    {jobs.length === 0 && (
                      <p className="text-muted-foreground mt-2">
                        Add job postings first or switch to manual entry
                      </p>
                    )}
                  </div>

                  {selectedJobId && (
                    <div className="bg-accent/10 border-2 border-accent rounded-lg p-3 glow-cyan">
                      <p className="text-foreground mb-1">Selected Job:</p>
                      <p className="text-muted-foreground">{newApp.company} - {newApp.title}</p>
                    </div>
                  )}
                </>
              )}

              {/* Manual Entry */}
              {inputMode === 'manual' && (
                <>
                  <div>
                    <label className="block text-muted-foreground mb-2">Company</label>
                    <Input
                      placeholder="e.g., Google"
                      value={newApp.company}
                      onChange={(e) => setNewApp({ ...newApp, company: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-muted-foreground mb-2">Job Title</label>
                    <Input
                      placeholder="e.g., Software Engineer"
                      value={newApp.title}
                      onChange={(e) => setNewApp({ ...newApp, title: e.target.value })}
                    />
                  </div>
                </>
              )}

              {/* Common Fields */}
              <div>
                <label className="block text-muted-foreground mb-2">Status</label>
                <Select value={newApp.status} onValueChange={(status) => setNewApp({ ...newApp, status })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="applied">Applied</SelectItem>
                    <SelectItem value="interview">Interview</SelectItem>
                    <SelectItem value="offer">Offer</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-muted-foreground mb-2">Follow-up Date (Optional)</label>
                <Input
                  type="date"
                  value={newApp.followUpDate}
                  onChange={(e) => setNewApp({ ...newApp, followUpDate: e.target.value })}
                />
              </div>
              <Button 
                onClick={handleCreateApp} 
                className="w-full"
                disabled={!newApp.company || !newApp.title}
              >
                Create Application
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card className="p-4 mb-6 border-2 border-border">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              placeholder="Search by company or position..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
            />
          </div>
          
          <div className="relative">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="pl-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="applied">Applied</SelectItem>
                <SelectItem value="interview">Interview</SelectItem>
                <SelectItem value="offer">Offer</SelectItem>
                <SelectItem value="rejected">Rejected</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

      {/* Applications Table */}
      {filteredApps.length === 0 ? (
        <Card className="p-12 text-center border-2 border-border">
          <Briefcase className="size-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-foreground mb-2">No applications found</h3>
          <p className="text-muted-foreground mb-6">
            {applications.length === 0
              ? 'Start tracking your job applications'
              : 'Try adjusting your filters'}
          </p>
          {applications.length === 0 && (
            <Button onClick={() => setIsDialogOpen(true)}>
              <Plus className="size-4 mr-2" />
              Add First Application
            </Button>
          )}
        </Card>
      ) : (
        <Card className="overflow-hidden border-2 border-border">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-card border-b-2 border-border">
                <tr>
                  <th className="px-6 py-3 text-left text-muted-foreground">Company</th>
                  <th className="px-6 py-3 text-left text-muted-foreground">Position</th>
                  <th className="px-6 py-3 text-left text-muted-foreground">Status</th>
                  <th className="px-6 py-3 text-left text-muted-foreground">Applied Date</th>
                  <th className="px-6 py-3 text-left text-muted-foreground">Follow-up</th>
                  <th className="px-6 py-3 text-left text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredApps.map((app) => (
                  <tr key={app.id} className="hover:bg-card/50 hover:border-l-4 hover:border-l-secondary transition-all">
                    <td className="px-6 py-4 text-foreground">{app.company}</td>
                    <td className="px-6 py-4 text-muted-foreground">{app.title}</td>
                    <td className="px-6 py-4">
                      <Select
                        value={app.status}
                        onValueChange={(status) => handleUpdateStatus(app.id, status)}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="applied">Applied</SelectItem>
                          <SelectItem value="interview">Interview</SelectItem>
                          <SelectItem value="offer">Offer</SelectItem>
                          <SelectItem value="rejected">Rejected</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                    <td className="px-6 py-4 text-muted-foreground">
                      {new Date(app.appliedDate).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      {app.followUpDate ? (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Calendar className="size-4" />
                          {new Date(app.followUpDate).toLocaleDateString()}
                        </div>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(app.id)}
                        className="text-destructive hover:bg-red-50"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      </div>
    </div>
  );
}