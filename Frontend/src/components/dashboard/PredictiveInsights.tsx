import { useState, useEffect } from 'react';
import { TrendingUp, AlertTriangle, CheckCircle, Clock } from 'lucide-react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';

interface ProjectHealthData {
  id: string;
  name: string;
  status: string;
  progressMetrics: {
    milestoneCompletionPct: number;
    timeElapsedPct: number;
    totalMilestones: number;
    completedMilestones: number;
  };
  healthStatus: 'HEALTHY' | 'MEDIUM_RISK' | 'HIGH_RISK' | 'COMPLETED';
  riskIndicators: {
    isHighRisk: boolean;
    isMediumRisk: boolean;
    isHealthy: boolean;
  };
}

interface ProjectHealthMetrics {
  loading: boolean;
  data: ProjectHealthData | null;
  error: string | null;
}

interface InsightCard {
  title: string;
  metric: number;
  unit: string;
  status: 'healthy' | 'warning' | 'critical';
  description: string;
}

/**
 * Component that displays project health metrics and predictive insights
 */
export function PredictiveInsights({ projectId }: { projectId: string }) {
  const [health, setHealth] = useState<ProjectHealthMetrics>({
    loading: true,
    data: null,
    error: null
  });

  useEffect(() => {
    if (!projectId) return;

    const fetchProjectHealth = async () => {
      try {
        setHealth({ loading: true, data: null, error: null });
        
        const response = await axios.post(ENDPOINTS.AI.PROJECT_HEALTH, {
          projectId
        });

        if (response.data.success) {
          setHealth({
            loading: false,
            data: response.data.data,
            error: null
          });
        } else {
          setHealth({
            loading: false,
            data: null,
            error: 'Failed to fetch project health data'
          });
        }
      } catch (err: any) {
        console.error('Error fetching project health:', err);
        const errorMessage = typeof err.response?.data?.error === 'string'
          ? err.response.data.error
          : typeof err.response?.data?.message === 'string'
          ? err.response.data.message
          : err.message || 'Error fetching project health';
        setHealth({
          loading: false,
          data: null,
          error: errorMessage
        });
      }
    };

    fetchProjectHealth();
  }, [projectId]);

  if (health.loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-center h-32">
          <div className="text-gray-500">Loading project health...</div>
        </div>
      </div>
    );
  }

  if (health.error || !health.data) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="text-red-600 text-sm">
          {typeof health.error === 'string' 
            ? health.error 
            : 'Unable to load project health data'}
        </div>
      </div>
    );
  }

  const data = health.data;
  const riskLevel = data.healthStatus;
  
  // Generate insight cards based on metrics
  const insights: InsightCard[] = [];
  
  // Milestone Completion Insight
  insights.push({
    title: 'Milestone Progress',
    metric: data.progressMetrics.milestoneCompletionPct,
    unit: '%',
    status: data.progressMetrics.milestoneCompletionPct >= 50 ? 'healthy' : 'critical',
    description: `${data.progressMetrics.completedMilestones} of ${data.progressMetrics.totalMilestones} completed`
  });

  // Time Elapsed Insight
  insights.push({
    title: 'Timeline Progress',
    metric: data.progressMetrics.timeElapsedPct,
    unit: '%',
    status: data.progressMetrics.timeElapsedPct <= 80 ? 'healthy' : 'warning',
    description: 'Portion of project timeline consumed'
  });

  // Velocity Insight (how much work completed per time elapsed)
  const velocity = data.progressMetrics.timeElapsedPct > 0 
    ? (data.progressMetrics.milestoneCompletionPct / data.progressMetrics.timeElapsedPct * 100)
    : 100;
  
  insights.push({
    title: 'Project Velocity',
    metric: Math.round(velocity),
    unit: 'pts/wk',
    status: velocity >= 100 ? 'healthy' : velocity >= 80 ? 'warning' : 'critical',
    description: velocity >= 100 ? 'Ahead of schedule' : velocity >= 80 ? 'On schedule' : 'Behind schedule'
  });

  // Risk Assessment
  const riskMessage = {
    'HIGH_RISK': '⚠️ This project requires immediate attention',
    'MEDIUM_RISK': '⚠️ This project is at moderate risk',
    'HEALTHY': '✓ This project is on track',
    'COMPLETED': '✓ This project is complete'
  };

  const statusColor = {
    'HIGH_RISK': 'bg-red-50 border-red-200 text-red-900',
    'MEDIUM_RISK': 'bg-yellow-50 border-yellow-200 text-yellow-900',
    'HEALTHY': 'bg-green-50 border-green-200 text-green-900',
    'COMPLETED': 'bg-blue-50 border-blue-200 text-blue-900'
  };

  const statusIcon = {
    'HIGH_RISK': <AlertTriangle className="w-5 h-5 text-red-600" />,
    'MEDIUM_RISK': <Clock className="w-5 h-5 text-yellow-600" />,
    'HEALTHY': <CheckCircle className="w-5 h-5 text-green-600" />,
    'COMPLETED': <CheckCircle className="w-5 h-5 text-blue-600" />
  };

  return (
    <div className="space-y-6">
      {/* Project Header */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{data.name}</h2>
            <p className="text-sm text-gray-500 mt-1">Status: {data.status}</p>
          </div>
          <div className={`flex items-center gap-2 px-4 py-2 rounded-lg border ${statusColor[riskLevel]}`}>
            {statusIcon[riskLevel]}
            <span className="font-medium text-sm">{riskLevel}</span>
          </div>
        </div>

        {/* Risk Message */}
        <div className={`px-4 py-3 rounded-lg border ${statusColor[riskLevel]}`}>
          <p className="text-sm">{riskMessage[riskLevel]}</p>
        </div>
      </div>

      {/* Progress Visualization */}
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-6">Progress Overview</h3>
        
        <div className="space-y-6">
          {/* Milestone Progress Bar */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">Milestone Completion</label>
              <span className="text-lg font-bold text-gray-900">
                {data.progressMetrics.milestoneCompletionPct.toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  data.progressMetrics.milestoneCompletionPct >= 50
                    ? 'bg-green-500'
                    : 'bg-red-500'
                }`}
                style={{ width: `${Math.min(data.progressMetrics.milestoneCompletionPct, 100)}%` }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {data.progressMetrics.completedMilestones} of {data.progressMetrics.totalMilestones} milestones completed
            </p>
          </div>

          {/* Timeline Progress Bar */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700">Timeline Progress</label>
              <span className="text-lg font-bold text-gray-900">
                {data.progressMetrics.timeElapsedPct.toFixed(1)}%
              </span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
              <div
                className={`h-full transition-all ${
                  data.progressMetrics.timeElapsedPct <= 80
                    ? 'bg-blue-500'
                    : 'bg-orange-500'
                }`}
                style={{ width: `${Math.min(data.progressMetrics.timeElapsedPct, 100)}%` }}
              />
            </div>
            <p className="text-xs text-gray-500 mt-2">
              Time elapsed in project duration
            </p>
          </div>

          {/* Burn-down Rate Analysis */}
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="flex items-start gap-3">
              <TrendingUp className="w-5 h-5 text-blue-600 mt-1 flex-shrink-0" />
              <div>
                <p className="font-medium text-gray-900 text-sm">Burn-down Analysis</p>
                {velocity >= 100 ? (
                  <p className="text-xs text-green-600 mt-1">
                    ✓ Project is completing milestones faster than time is elapsing. Good pace!
                  </p>
                ) : velocity >= 80 ? (
                  <p className="text-xs text-yellow-600 mt-1">
                    ⚠️ Project is on pace but leave little room for delays.
                  </p>
                ) : (
                  <p className="text-xs text-red-600 mt-1">
                    ✗ Project is falling behind. Milestones are completing slower than timeline allows.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Insight Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {insights.map((insight, idx) => {
          const statusColors = {
            healthy: 'bg-green-50 border-green-200',
            warning: 'bg-yellow-50 border-yellow-200',
            critical: 'bg-red-50 border-red-200'
          };

          const textColors = {
            healthy: 'text-green-900',
            warning: 'text-yellow-900',
            critical: 'text-red-900'
          };

          return (
            <div
              key={idx}
              className={`rounded-lg border p-4 ${statusColors[insight.status]}`}
            >
              <p className={`text-xs font-medium ${textColors[insight.status]} uppercase tracking-wide`}>
                {insight.title}
              </p>
              <div className="flex items-baseline gap-1 mt-2">
                <span className={`text-2xl font-bold ${textColors[insight.status]}`}>
                  {insight.metric}
                </span>
                <span className={`text-sm ${textColors[insight.status]}`}>
                  {insight.unit}
                </span>
              </div>
              <p className={`text-xs mt-2 ${textColors[insight.status]}`}>
                {insight.description}
              </p>
            </div>
          );
        })}
      </div>

      {/* Risk Indicators */}
      {riskLevel === 'HIGH_RISK' && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-6">
          <div className="flex gap-4">
            <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0 mt-1" />
            <div>
              <h4 className="font-semibold text-red-900 mb-2">High Risk Alert</h4>
              <ul className="text-sm text-red-800 space-y-1">
                <li>✗ Less than 50% of milestones completed</li>
                <li>✗ More than 80% of timeline consumed</li>
                <li>→ Recommended action: Review scope, timeline, or resource allocation</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {riskLevel === 'MEDIUM_RISK' && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
          <div className="flex gap-4">
            <Clock className="w-6 h-6 text-yellow-600 flex-shrink-0 mt-1" />
            <div>
              <h4 className="font-semibold text-yellow-900 mb-2">Medium Risk Alert</h4>
              <ul className="text-sm text-yellow-800 space-y-1">
                <li>⚠️ Milestone completion is slower than timeline progress</li>
                <li>⚠️ Consider accelerating deliverables</li>
                <li>→ Recommended action: Monitor closely and adjust schedule if needed</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Export a simple hook for checking project health status
 */
export function useProjectHealth(projectId: string) {
  const [data, setData] = useState<ProjectHealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!projectId) return;

    const fetch = async () => {
      try {
        setLoading(true);
        const response = await axios.post(ENDPOINTS.AI.PROJECT_HEALTH, {
          projectId
        });
        if (response.data.success) {
          setData(response.data.data);
        }
      } catch (err: any) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetch();
  }, [projectId]);

  return { data, loading, error };
}
