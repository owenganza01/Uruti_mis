import { useEffect, useState } from "react";
import { CreateAssignmentModal } from "../../features/assignments/components/CreateAssignmentModal";
import { AssignmentDetailsModal } from "../../features/assignments/components/AssignmentDetailsModal";
import PageHeader from "../../components/layout/PageHeader";
import { Breadcrumbs } from "../../components";
import { usePermissions } from "../../hooks/usePermissions";
import { ClipboardList, Plus, Eye } from "lucide-react";
import { ENDPOINTS } from "../../config/api";

type RawAssignment = {
  id: string;
  personName: string;
  supervisorName: string;
  assignment_type: string;
  employment_type: string;
  status: string;
  start_date: string;
  end_date: string | null;
};

type GroupedAssignment = {
  supervisorName: string;
  assignment_type: string;
  status: string;
  start_date: string;
  end_date: string | null;
  people: Array<{
    id: string;
    personName: string;
    employment_type: string;
  }>;
};

export default function AssignmentsPage() {
  const [groupedAssignments, setGroupedAssignments] = useState<GroupedAssignment[]>([]);
  const [open, setOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<GroupedAssignment | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isAdmin, isManager } = usePermissions();

  const groupAssignmentsByKey = (data: RawAssignment[]): GroupedAssignment[] => {
    const grouped: { [key: string]: GroupedAssignment } = {};

    data.forEach((assignment) => {
      // Create a key combining supervisor and assignment type
      const key = `${assignment.supervisorName || 'Unassigned'}_${assignment.assignment_type}`;

      if (!grouped[key]) {
        grouped[key] = {
          supervisorName: assignment.supervisorName || 'Unassigned',
          assignment_type: assignment.assignment_type,
          status: assignment.status,
          start_date: assignment.start_date,
          end_date: assignment.end_date,
          people: [],
        };
      }

      grouped[key].people.push({
        id: assignment.id,
        personName: assignment.personName,
        employment_type: assignment.employment_type,
      });
    });

    return Object.values(grouped);
  };

  const fetchAssignments = async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetch(ENDPOINTS.ASSIGNMENTS.BASE, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (!res.ok) throw new Error("Failed to load assignments");

      const data = await res.json();
      const assignments = data.success ? data.data : data;
      setGroupedAssignments(groupAssignmentsByKey(assignments));
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAssignments();
  }, []);

  const formatDateRange = (start: string, end: string | null) => {
    const startDate = new Date(start).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
    
    if (!end) {
      return `From ${startDate}`;
    }
    
    const endDate = new Date(end).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric', 
      year: 'numeric' 
    });
    
    return `${startDate} - ${endDate}`;
  };

  const handleViewDetails = (assignment: GroupedAssignment) => {
    setSelectedAssignment(assignment);
    setDetailsOpen(true);
  };

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-[1600px] mx-auto px-8 py-12">
        <Breadcrumbs />
        <PageHeader
          title="Assignments"
          subtitle="Manage work assignments and allocations"
          actions={
            (isAdmin || isManager) && (
              <button
                onClick={() => setOpen(true)}
                className="flex items-center gap-2 bg-chart-blue text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                <Plus size={20} /> New Assignment
              </button>
            )
          }
        />

        {error && (
          <div className="mb-8 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
            {error}
          </div>
        )}

        {loading ? (
          <div className="text-center py-12">
            <div className="text-gray-500">Loading assignments...</div>
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
            {groupedAssignments.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                No assignments found
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Assignment Type
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Group In Charge
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Timeframe
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Count
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-semibold text-gray-600 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {groupedAssignments.map((assignment, idx) => (
                      <tr key={`${assignment.supervisorName}-${assignment.assignment_type}-${idx}`} className="hover:bg-gray-50 transition-colors">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-blue-100 text-chart-blue flex items-center justify-center">
                              <ClipboardList size={16} />
                            </div>
                            <div className="text-sm font-medium text-gray-900">
                              {assignment.assignment_type}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {assignment.supervisorName}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-3 py-1 text-xs font-semibold rounded-full ${
                            assignment.status === 'Active' 
                              ? 'bg-green-100 text-green-700' 
                              : assignment.status === 'Pending'
                              ? 'bg-yellow-100 text-yellow-700'
                              : assignment.status === 'Completed'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-gray-100 text-gray-700'
                          }`}>
                            {assignment.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                          {formatDateRange(assignment.start_date, assignment.end_date)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="inline-flex items-center justify-center w-6 h-6 bg-blue-50 text-chart-blue text-xs font-semibold rounded-full">
                            {assignment.people.length}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          <button
                            onClick={() => handleViewDetails(assignment)}
                            className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-chart-blue hover:bg-blue-50 rounded-lg transition-colors"
                            title="View assignment details"
                          >
                            <Eye size={16} />
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        <CreateAssignmentModal
          isOpen={open}
          onClose={() => setOpen(false)}
          onCreated={fetchAssignments}
        />

        <AssignmentDetailsModal
          isOpen={detailsOpen}
          onClose={() => setDetailsOpen(false)}
          assignment={selectedAssignment}
        />
      </div>
    </div>
  );
}
