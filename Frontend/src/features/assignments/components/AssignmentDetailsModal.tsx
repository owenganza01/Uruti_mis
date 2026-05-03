import { X, Users, Calendar, User, Briefcase } from "lucide-react";

type Person = {
  id: string;
  personName: string;
  employment_type: string;
};

type Assignment = {
  supervisorName: string;
  assignment_type: string;
  status: string;
  start_date: string;
  end_date: string | null;
  people: Person[];
};

type AssignmentDetailsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  assignment: Assignment | null;
};

export const AssignmentDetailsModal = ({
  isOpen,
  onClose,
  assignment,
}: AssignmentDetailsModalProps) => {
  if (!isOpen || !assignment) return null;

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Active':
        return 'bg-green-100 text-green-700';
      case 'Pending':
        return 'bg-yellow-100 text-yellow-700';
      case 'Completed':
        return 'bg-blue-100 text-blue-700';
      case 'Cancelled':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getEmploymentTypeColor = (type: string) => {
    switch (type) {
      case 'Full-time':
        return 'bg-blue-50 text-blue-700 border border-blue-200';
      case 'Part-time':
        return 'bg-purple-50 text-purple-700 border border-purple-200';
      case 'Contract':
        return 'bg-orange-50 text-orange-700 border border-orange-200';
      case 'Short-term':
        return 'bg-green-50 text-green-700 border border-green-200';
      default:
        return 'bg-gray-50 text-gray-700 border border-gray-200';
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-40"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
          {/* Header */}
          <div className="flex items-center justify-between p-6 border-b border-gray-200 bg-gradient-to-r from-blue-50 to-purple-50">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">
                {assignment.assignment_type} Assignment
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                Managed by {assignment.supervisorName}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X size={24} />
            </button>
          </div>

          {/* Content */}
          <div className="p-6 space-y-6">
            {/* Assignment Summary */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-gray-600 mb-2">
                  <User size={16} />
                  <span className="text-xs font-semibold uppercase">Group Leader</span>
                </div>
                <p className="text-lg font-bold text-gray-900">
                  {assignment.supervisorName}
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-gray-600 mb-2">
                  <Briefcase size={16} />
                  <span className="text-xs font-semibold uppercase">Status</span>
                </div>
                <span className={`inline-block px-3 py-1 text-sm font-semibold rounded-full ${getStatusColor(assignment.status)}`}>
                  {assignment.status}
                </span>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-gray-600 mb-2">
                  <Calendar size={16} />
                  <span className="text-xs font-semibold uppercase">Start Date</span>
                </div>
                <p className="text-lg font-bold text-gray-900">
                  {formatDate(assignment.start_date)}
                </p>
              </div>

              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center gap-2 text-gray-600 mb-2">
                  <Calendar size={16} />
                  <span className="text-xs font-semibold uppercase">End Date</span>
                </div>
                <p className="text-lg font-bold text-gray-900">
                  {assignment.end_date ? formatDate(assignment.end_date) : 'Ongoing'}
                </p>
              </div>
            </div>

            {/* Assigned People */}
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Users size={20} className="text-chart-blue" />
                <h3 className="text-lg font-bold text-gray-900">
                  Assigned People ({assignment.people.length})
                </h3>
              </div>

              <div className="bg-gray-50 rounded-lg overflow-hidden">
                {assignment.people.length === 0 ? (
                  <div className="p-6 text-center text-gray-500">
                    No people assigned yet
                  </div>
                ) : (
                  <div className="divide-y divide-gray-200">
                    {assignment.people.map((person) => (
                      <div
                        key={person.id}
                        className="p-4 flex items-center justify-between hover:bg-white transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-blue-100 text-chart-blue flex items-center justify-center font-semibold">
                            {person.personName.charAt(0)}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">
                              {person.personName}
                            </p>
                          </div>
                        </div>
                        <span className={`px-3 py-1 text-xs font-semibold rounded-full ${getEmploymentTypeColor(person.employment_type || '')}`}>
                          {person.employment_type || 'N/A'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-3 p-6 border-t border-gray-200 bg-gray-50">
            <button
              onClick={onClose}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
