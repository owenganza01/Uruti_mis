import { useEffect, useState } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import PageHeader from '../../components/layout/PageHeader';
import { Breadcrumbs } from '../../components';
import { Calendar } from 'lucide-react';

export default function CapacityPlanningPage() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  // Define the timeline window: 1 month ago to 3 months ahead
  const now = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const endDate = new Date(now.getFullYear(), now.getMonth() + 3, 0);
  const totalDays = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);

  useEffect(() => {
    const fetchTimeline = async () => {
      try {
        const token = localStorage.getItem('token');
        const res = await axios.get(`${ENDPOINTS.PROJECTS.BASE}/timeline`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        setData(res.data.data);
      } catch (err) {
        console.error('Failed to fetch timeline', err);
      } finally {
        setLoading(false);
      }
    };
    fetchTimeline();
  }, []);

  // Helper to calculate bar position and width
  const getBarStyles = (itemStart: string, itemEnd: string | null) => {
    const start = new Date(itemStart);
    const end = itemEnd ? new Date(itemEnd) : new Date(now.getFullYear(), now.getMonth() + 6, 1); // Mock far future for ongoing

    // Calculate left offset
    const offsetDays = (start.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
    const left = Math.max(0, (offsetDays / totalDays) * 100);

    // Calculate width
    const durationDays = (end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24);
    let width = (durationDays / totalDays) * 100;
    
    // Constraints to keep bars inside the view
    if (left + width > 100) width = 100 - left;
    if (left >= 100) return { display: 'none' };

    return {
      left: `${left}%`,
      width: `${Math.max(width, 2)}%`, // Minimum 2% width so it's visible
    };
  };

  // Generate Month Labels for the Header
  const renderMonthLabels = () => {
    const labels = [];
    const tempDate = new Date(startDate);
    while (tempDate < endDate) {
      labels.push(new Date(tempDate));
      tempDate.setMonth(tempDate.getMonth() + 1);
    }
    return labels;
  };

  if (loading) return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50 flex items-center justify-center">
      <div className="text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4 animate-pulse">
          <div className="w-8 h-8 bg-blue-500 rounded-full"></div>
        </div>
        <p className="text-slate-600 font-medium">Loading capacity data...</p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-50">
      <div className="max-w-[1600px] mx-auto px-6 py-10">
        <Breadcrumbs />
        
        <div className="mb-8 pt-6">
          <PageHeader 
            title="Capacity Planning" 
            subtitle="Real-time visualization of workforce allocation and utilization across time" 
          />
        </div>

        {/* Timeline View */}
        <div className="animate-fadeIn">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden">
              {/* Legend & Period Info */}
              <div className="flex flex-col md:flex-row justify-between gap-6 px-8 py-6 bg-gradient-to-r from-slate-50 to-white border-b border-slate-100">
                <div className="flex flex-wrap gap-6">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-chart-blue rounded-full"></span>
                    <span className="text-sm font-medium text-slate-700">Normal (≤80%)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-orange-500 rounded-full"></span>
                    <span className="text-sm font-medium text-slate-700">Over-Allocated (&gt;80%)</span>
                  </div>
                </div>
                <div className="text-sm font-semibold text-slate-600 flex items-center gap-2 whitespace-nowrap">
                  <Calendar size={16} className="text-blue-500"/>
                  {startDate.toLocaleDateString(undefined, {month: 'short', year: 'numeric'})} — {endDate.toLocaleDateString(undefined, {month: 'short', year: 'numeric'})}
                </div>
              </div>

              <div className="relative border-t border-slate-100 overflow-x-auto">
                {/* Timeline Header (Months) */}
                <div className="flex bg-gradient-to-r from-slate-50 to-white sticky top-0 z-10">
                  <div className="w-48 shrink-0 px-6 py-4 border-r border-slate-100 text-xs font-black text-slate-600 uppercase bg-slate-50">Team Member</div>
                  <div className="flex flex-1 relative">
                     {renderMonthLabels().map((month, idx) => (
                       <div key={idx} className="flex-1 px-4 py-4 text-xs font-black text-slate-600 uppercase border-r last:border-0 border-slate-100 text-center bg-gradient-to-b from-slate-50 to-white">
                         {month.toLocaleDateString(undefined, { month: 'short' })}
                       </div>
                     ))}
                  </div>
                </div>

                {/* Timeline Body */}
                <div className="divide-y divide-slate-100">
                  {data.length === 0 ? (
                    <div className="p-16 text-center text-slate-400">
                      <svg className="w-12 h-12 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                      </svg>
                      <p className="text-sm font-medium">No active allocations found in this period</p>
                    </div>
                  ) : (
                    data.map((item: any) => (
                      <div key={item.id} className="flex hover:bg-blue-50/50 transition-colors group">
                        {/* Name Column */}
                        <div className="w-48 shrink-0 px-6 py-4 border-r border-slate-100 bg-white group-hover:bg-blue-50/30">
                          <p className="text-sm font-bold text-slate-900 truncate">{item.personName}</p>
                          <p className="text-xs text-slate-500 truncate font-medium mt-1">{item.projectName}</p>
                        </div>

                        {/* Chart Column */}
                        <div className="flex-1 relative px-4 py-4 bg-white group-hover:bg-blue-50/20">
                          {/* Vertical Grid Lines (Matches Months) */}
                          <div className="absolute inset-0 flex">
                            {renderMonthLabels().map((_, i) => <div key={i} className="flex-1 border-r border-slate-50 last:border-0" />)}
                          </div>

                          {/* The Bar */}
                          <div 
                            className={`h-8 rounded-lg relative z-10 shadow-sm flex items-center px-3 transition-all group-hover:shadow-md
                              ${item.percent > 80 ? 'bg-gradient-to-r from-orange-400 to-orange-500' : 'bg-gradient-to-r from-blue-400 to-blue-500'}`}
                            style={getBarStyles(item.start, item.end)}
                          >
                            <span className="text-xs font-bold text-white uppercase whitespace-nowrap overflow-hidden drop-shadow-sm">
                              {item.percent}% • {new Date(item.start).toLocaleDateString(undefined, {month: 'short', day: 'numeric'})}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
      </div>
    </div>
  );
}
