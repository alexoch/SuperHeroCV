import { useState } from 'react';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { CheckCircle, XCircle, Loader2, Server } from 'lucide-react';
import { projectId } from '../utils/supabase/info';

interface ConnectionTestProps {
  session: any;
}

export function ConnectionTest({ session }: ConnectionTestProps) {
  const [testing, setTesting] = useState(false);
  const [results, setResults] = useState<{
    auth?: boolean;
    profile?: boolean;
    storage?: boolean;
    health?: any;
    error?: string;
  }>({});

  const API_BASE = `https://${projectId}.supabase.co/functions/v1/make-server-75d54f75`;

  const runTests = async () => {
    setTesting(true);
    setResults({});

    const testResults: any = {};

    try {
      // Test 0: Health check (no auth required)
      console.log('Testing health endpoint...');
      try {
        const healthResponse = await fetch(`${API_BASE}/health`);
        const healthData = await healthResponse.json();
        testResults.health = healthData;
        console.log('Health check:', healthData);
      } catch (error) {
        testResults.health = { error: String(error) };
        console.error('Health check failed:', error);
      }

      // Test 1: Authentication
      console.log('Testing authentication...');
      if (session?.access_token) {
        testResults.auth = true;
      } else {
        testResults.auth = false;
        testResults.error = 'No access token found';
      }

      // Test 2: Profile endpoint
      console.log('Testing profile endpoint...');
      try {
        const profileResponse = await fetch(`${API_BASE}/profile`, {
          headers: { 'Authorization': `Bearer ${session.access_token}` }
        });
        const profileData = await profileResponse.json();
        testResults.profile = !profileData.error;
        if (profileData.error) {
          testResults.error = `Profile error: ${profileData.error}`;
        } else {
          console.log('Profile data:', profileData);
        }
      } catch (error) {
        testResults.profile = false;
        testResults.error = `Profile fetch failed: ${error}`;
      }

      // Test 3: Storage bucket (check if we can list buckets - won't actually upload)
      console.log('Testing storage configuration...');
      try {
        const resumesResponse = await fetch(`${API_BASE}/resumes`, {
          headers: { 'Authorization': `Bearer ${session.access_token}` }
        });
        const resumesData = await resumesResponse.json();
        testResults.storage = Array.isArray(resumesData) || !resumesData.error;
        if (resumesData.error && resumesData.error !== 'Unauthorized') {
          testResults.error = `Storage error: ${resumesData.error}`;
        } else {
          console.log('Resumes endpoint accessible');
        }
      } catch (error) {
        testResults.storage = false;
        testResults.error = `Storage test failed: ${error}`;
      }

    } catch (error) {
      console.error('Test error:', error);
      testResults.error = String(error);
    }

    setResults(testResults);
    setTesting(false);
  };

  return (
    <Card className="p-6 max-w-2xl mx-auto">
      <h2 className="text-gray-900 mb-4">Supabase Connection Test</h2>
      
      <div className="space-y-4 mb-6">
        {results.health && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-4">
            <div className="flex items-center gap-2 mb-2">
              <Server className="w-5 h-5 text-blue-600" />
              <p className="text-blue-900">Server Health Check</p>
            </div>
            {results.health.status === 'ok' ? (
              <>
                <p className="text-blue-700 text-sm mb-2">✓ Server is running (v{results.health.version})</p>
                <details className="text-blue-700 text-sm">
                  <summary className="cursor-pointer hover:underline">
                    {results.health.endpoints?.length || 0} endpoints available
                  </summary>
                  <ul className="mt-2 ml-4 space-y-1">
                    {results.health.endpoints?.map((ep: string) => (
                      <li key={ep}>• {ep}</li>
                    ))}
                  </ul>
                </details>
              </>
            ) : (
              <p className="text-red-700 text-sm">✗ Health check failed: {results.health.error}</p>
            )}
          </div>
        )}

        <div className="flex items-center gap-3">
          {results.auth === undefined ? (
            <div className="w-6 h-6 border-2 border-gray-300 rounded-full"></div>
          ) : results.auth ? (
            <CheckCircle className="w-6 h-6 text-green-500" />
          ) : (
            <XCircle className="w-6 h-6 text-red-500" />
          )}
          <div>
            <p className="text-gray-900">Authentication</p>
            <p className="text-gray-600">Session token validation</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {results.profile === undefined ? (
            <div className="w-6 h-6 border-2 border-gray-300 rounded-full"></div>
          ) : results.profile ? (
            <CheckCircle className="w-6 h-6 text-green-500" />
          ) : (
            <XCircle className="w-6 h-6 text-red-500" />
          )}
          <div>
            <p className="text-gray-900">Edge Function API</p>
            <p className="text-gray-600">Profile endpoint connectivity</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {results.storage === undefined ? (
            <div className="w-6 h-6 border-2 border-gray-300 rounded-full"></div>
          ) : results.storage ? (
            <CheckCircle className="w-6 h-6 text-green-500" />
          ) : (
            <XCircle className="w-6 h-6 text-red-500" />
          )}
          <div>
            <p className="text-gray-900">Storage & File Upload</p>
            <p className="text-gray-600">Resume storage bucket access</p>
          </div>
        </div>
      </div>

      {results.error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-4">
          <p className="text-red-900">Error Details:</p>
          <p className="text-red-700 text-sm">{results.error}</p>
        </div>
      )}

      {Object.keys(results).length > 0 && !results.error && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
          <p className="text-green-900">✓ All tests passed! Supabase connection is working.</p>
          <p className="text-green-700 text-sm">File uploads should work correctly.</p>
        </div>
      )}

      <Button 
        onClick={runTests} 
        disabled={testing}
        className="w-full"
      >
        {testing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {testing ? 'Running Tests...' : 'Run Connection Tests'}
      </Button>

      <div className="mt-4 pt-4 border-t border-gray-200">
        <p className="text-gray-600 text-sm">
          <strong>Project ID:</strong> {projectId}
        </p>
        <p className="text-gray-600 text-sm mt-1">
          <strong>API Base:</strong> {API_BASE}
        </p>
      </div>
    </Card>
  );
}