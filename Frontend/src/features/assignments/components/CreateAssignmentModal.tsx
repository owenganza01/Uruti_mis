import { useEffect, useState } from "react";
import { X } from "lucide-react";
import axios from "axios";
import { ENDPOINTS } from "../../../config/api";
import { AIFormHelper } from "../../../components/ai/AIFormHelper";

type CreateAssignmentModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreated: () => void;
};

type Person = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
};

type Supervisor = {
  id: string;
  userId: string;
  email: string;
  role: string;
  firstName: string;
  lastName: string;
};

export const CreateAssignmentModal = ({
  isOpen,
  onClose,
  onCreated,
}: CreateAssignmentModalProps) => {
  const [people, setPeople] = useState<Person[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [personId, setPersonId] = useState("");
  const [supervisorId, setSupervisorId] = useState("");
  const [assignmentType, setAssignmentType] = useState("Internship");
  const [employmentType, setEmploymentType] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [hoursPerWeek, setHoursPerWeek] = useState("");
  const [stipendAmount, setStipendAmount] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const token = localStorage.getItem("token");
    const headers = {
      Authorization: `Bearer ${token}`,
    };

    setLoadingData(true);
    setError(null);

    // Fetch people and supervisors in parallel
    Promise.all([
      axios.get(ENDPOINTS.PERSONS.BASE, { headers }),
      axios.get(ENDPOINTS.USERS.SUPERVISORS, { headers })
    ])
      .then(([peopleRes, supervisorsRes]) => {
        setPeople(peopleRes.data.data || peopleRes.data || []);
        setSupervisors(supervisorsRes.data.data || supervisorsRes.data || []);
      })
      .catch((err) => {
        console.error('Failed to load data:', err);
        setError("Failed to load people or supervisors. Please try again.");
      })
      .finally(() => {
        setLoadingData(false);
      });
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!personId || !assignmentType || !startDate) {
      setError("Person, assignment type, and start date are required");
      return;
    }

    try {
      setLoading(true);

      await axios.post(
        ENDPOINTS.ASSIGNMENTS.BASE,
        {
          person_id: personId,
          supervisor_id: supervisorId || null,
          assignment_type: assignmentType,
          employment_type: employmentType || null,
          start_date: startDate,
          end_date: endDate || null,
          hours_per_week: hoursPerWeek ? parseFloat(hoursPerWeek) : null,
          stipend_amount: stipendAmount ? parseFloat(stipendAmount) : null,
        },
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );

      // Reset form
      setPersonId("");
      setSupervisorId("");
      setAssignmentType("Internship");
      setEmploymentType("");
      setStartDate("");
      setEndDate("");
      setHoursPerWeek("");
      setStipendAmount("");

      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to create assignment");
    } finally {
      setLoading(false);
    }
  };

  const handleAIExtractData = (data: Record<string, any>) => {
    // Try to find matching person by name
    if (data.personName) {
      const nameParts = data.personName.split(' ');
      const matching = people.find(p => 
        p.firstName.toLowerCase().includes(nameParts[0]?.toLowerCase() || '') ||
        p.lastName.toLowerCase().includes(nameParts[nameParts.length - 1]?.toLowerCase() || '')
      );
      if (matching) setPersonId(matching.id);
    }

    if (data.assignmentType || data.assignment_type) {
      setAssignmentType(data.assignmentType || data.assignment_type);
    }

    if (data.employmentType || data.employment_type) {
      setEmploymentType(data.employmentType || data.employment_type);
    }

    if (data.startDate || data.start_date) {
      setStartDate(data.startDate || data.start_date);
    }

    if (data.endDate || data.end_date) {
      setEndDate(data.endDate || data.end_date);
    }

    if (data.hoursPerWeek || data.hours_per_week) {
      setHoursPerWeek(String(data.hoursPerWeek || data.hours_per_week));
    }

    if (data.stipendAmount || data.stipend_amount) {
      setStipendAmount(String(data.stipendAmount || data.stipend_amount));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-neutral-primary">New Assignment</h2>
          <button
            onClick={onClose}
            className="text-neutral-muted hover:text-neutral-primary transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Loading State */}
          {loadingData && (
            <div className="text-center py-4 text-neutral-muted">
              Loading form data...
            </div>
          )}

          {/* Error Display */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          {/* AI Form Helper */}
          {!loadingData && (
            <AIFormHelper 
              formType="assignment"
              onExtractData={handleAIExtractData}
              helpText="Example: 'Assign John Doe to Website Redesign project as Lead Developer, 80% allocation, starting March 1'"
            />
          )}

          {/* Person */}
          <div>
            <label className="block text-sm font-semibold text-neutral-primary mb-2">
              Person <span className="text-red-500">*</span>
            </label>
            <select
              value={personId}
              onChange={(e) => setPersonId(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
              required
              disabled={loadingData}
            >
              <option value="">{loadingData ? "Loading..." : "Select person"}</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.firstName} {p.lastName}
                </option>
              ))}
            </select>
          </div>

          {/* Supervisor */}
          <div>
            <label className="block text-sm font-semibold text-neutral-primary mb-2">
              Supervisor
            </label>
            <select
              value={supervisorId}
              onChange={(e) => setSupervisorId(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
              disabled={loadingData}
            >
              <option value="">{loadingData ? "Loading..." : "None"}</option>
              {supervisors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.firstName} {s.lastName} ({s.role})
                </option>
              ))}
            </select>
          </div>

          {/* Assignment Type */}
          <div>
            <label className="block text-sm font-semibold text-neutral-primary mb-2">
              Assignment Type <span className="text-red-500">*</span>
            </label>
            <select
              value={assignmentType}
              onChange={(e) => setAssignmentType(e.target.value)}
              className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent"
              required
            >
              <option value="Internship">Internship</option>
              <option value="Mentorship">Mentorship</option>
              <option value="Employment">Employment</option>
            </select>
          </div>

          {/* Employment Type (show only if Employment selected) */}
          {assignmentType === "Employment" && (
            <div>
              <label className="block text-sm font-semibold text-neutral-primary mb-2">
                Employment Type
              </label>
              <select
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent"
              >
                <option value="">Select type</option>
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Short-term">Short-term</option>
              </select>
            </div>
          )}

          {/* Date Range */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-neutral-primary mb-2">
                Start Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-primary mb-2">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent"
              />
            </div>
          </div>

          {/* Hours & Stipend */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-neutral-primary mb-2">
                Hours per Week
              </label>
              <input
                type="number"
                step="0.5"
                min="0"
                max="168"
                value={hoursPerWeek}
                onChange={(e) => setHoursPerWeek(e.target.value)}
                placeholder="e.g., 40"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-neutral-primary mb-2">
                Stipend Amount ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={stipendAmount}
                onChange={(e) => setStipendAmount(e.target.value)}
                placeholder="e.g., 2000"
                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-chart-blue focus:border-transparent"
              />
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-neutral-secondary hover:bg-gray-100 rounded-lg font-medium transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2.5 bg-chart-blue text-white rounded-lg font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? "Creating..." : "Create Assignment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
