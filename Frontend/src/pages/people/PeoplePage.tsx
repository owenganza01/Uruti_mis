import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import * as XLSX from 'xlsx';
import { ENDPOINTS, buildUrl } from '../../config/api';
import BulkImportCSV from '../../components/people/BulkImportCSV';
import { usePermissions } from '../../hooks/usePermissions';
import { EDUCATION_LEVELS } from '../../utils/education';
import PageHeader from '../../components/layout/PageHeader';
import { Breadcrumbs, TableSkeleton } from '../../components';
import StatusBadge from '../../components/ui/StatusBadge';
import ContextMenu from '../../components/ui/ContextMenu';
import AIFormHelper from '../../components/ai/AIFormHelper';
import { Download, Upload, UserPlus, Filter, Search, Eye, Edit2, Trash2 } from 'lucide-react';

interface Person {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  address?: string;
  education?: string;
  portfolioUrl?: string;
  status: 'Active' | 'Inactive';
  onboardingDate?: string;
  offboardingDate?: string;
  createdAt?: string;
  updatedAt?: string;
  role?: string;
  assignmentType?: string;
}

interface EditFormData {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  address: string;
  education: string;
  portfolioUrl: string;
  status: 'Active' | 'Inactive';
  onboardingDate: string;
  offboardingDate: string;
}

const PeoplePage = () => {
  const navigate = useNavigate();
  const { canManagePeople } = usePermissions();
  const [people, setPeople] = useState<Person[]>([]);
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<Person | null>(null);
  const [isAddMode, setIsAddMode] = useState(false);
  const [formData, setFormData] = useState<EditFormData>({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: '',
    education: '',
    portfolioUrl: '',
    status: 'Active',
    onboardingDate: '',
    offboardingDate: ''
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
  const [showReactivateConfirm, setShowReactivateConfirm] = useState(false);
  const [personToDeactivate, setPersonToDeactivate] = useState<Person | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);

  // Search and filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');
  const [sortBy] = useState('createdAt');
  const [sortOrder] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageLimit] = useState(10);
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    fetchPeople();
  }, [searchQuery, statusFilter, startDateFilter, endDateFilter, sortBy, sortOrder, currentPage, pageLimit]);

  const fetchPeople = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      // Build query parameters
      const queryParams: Record<string, any> = {
        sortBy,
        order: sortOrder,
        page: currentPage,
        limit: pageLimit
      };
      if (searchQuery) queryParams.search = searchQuery;
      if (statusFilter) queryParams.status = statusFilter;
      if (startDateFilter) queryParams.startDate = startDateFilter;
      if (endDateFilter) queryParams.endDate = endDateFilter;

      const response = await axios.get(
        buildUrl(ENDPOINTS.PERSONS.BASE, queryParams),
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      
      if (response.data.success) {
        setPeople(response.data.data);
      }
    } catch (err: any) {
      console.error(err.response?.data?.message || 'Failed to fetch people');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (value: string) => {
    setSearchQuery(value);
    setCurrentPage(1); // Reset to first page on new search
  };

  const handleStatusFilterChange = (value: string) => {
    setStatusFilter(value);
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setSearchQuery('');
    setStatusFilter('');
    setStartDateFilter('');
    setEndDateFilter('');
    setCurrentPage(1);
  };


  const openAddPersonModal = () => {
    setIsAddMode(true);
    setEditingPerson(null);
    setFormData({
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      address: '',
      education: '',
      portfolioUrl: '',
      status: 'Active',
      onboardingDate: '',
      offboardingDate: ''
    });
    setFormErrors({});
    setSubmitError('');
    setIsEditModalOpen(true);
  };

  const openEditModal = (person: Person) => {
    setIsAddMode(false);
    setEditingPerson(person);
    setFormData({
      firstName: person.firstName,
      lastName: person.lastName,
      email: person.email,
      phone: person.phone || '',
      address: person.address || '',
      education: person.education || '',
      portfolioUrl: person.portfolioUrl || '',
      status: person.status,
      onboardingDate: person.onboardingDate || '',
      offboardingDate: person.offboardingDate || ''
    });
    setFormErrors({});
    setSubmitError('');
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    setIsEditModalOpen(false);
    setEditingPerson(null);
    setIsAddMode(false);
    setFormErrors({});
    setSubmitError('');
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    // Clear error for this field when user starts typing
    if (formErrors[name]) {
      setFormErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[name];
        return newErrors;
      });
    }
  };

  const handleAIExtractData = (extractedData: Record<string, any>) => {
    // Map AI-extracted data to form fields
    const updates: Partial<EditFormData> = {};
    
    if (extractedData.firstName) updates.firstName = extractedData.firstName;
    if (extractedData.lastName) updates.lastName = extractedData.lastName;
    if (extractedData.email) updates.email = extractedData.email;
    if (extractedData.phone) updates.phone = extractedData.phone;
    if (extractedData.address) updates.address = extractedData.address;
    if (extractedData.education) updates.education = extractedData.education;
    if (extractedData.portfolioUrl) updates.portfolioUrl = extractedData.portfolioUrl;
    
    setFormData(prev => ({ ...prev, ...updates }));
    // Clear errors for updated fields
    setFormErrors(prev => {
      const newErrors = { ...prev };
      Object.keys(updates).forEach(key => delete newErrors[key as keyof typeof newErrors]);
      return newErrors;
    });
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!formData.firstName.trim()) {
      errors.firstName = 'First name is required';
    }

    if (!formData.lastName.trim()) {
      errors.lastName = 'Last name is required';
    }

    if (!formData.email.trim()) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors.email = 'Invalid email format';
    }

    if (formData.portfolioUrl && formData.portfolioUrl.trim()) {
      try {
        new URL(formData.portfolioUrl);
      } catch {
        errors.portfolioUrl = 'Invalid URL format';
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    // For edit mode, ensure we have an editingPerson
    if (!isAddMode && !editingPerson) {
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const token = localStorage.getItem('token');
      
      // Prepare data - only send non-empty fields
      const data: any = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        email: formData.email,
        status: formData.status
      };

      if (formData.phone.trim()) data.phone = formData.phone;
      if (formData.address.trim()) data.address = formData.address;
      if (formData.education.trim()) data.education = formData.education;
      if (formData.portfolioUrl.trim()) data.portfolioUrl = formData.portfolioUrl;
      if (formData.onboardingDate) data.onboardingDate = formData.onboardingDate;
      if (formData.offboardingDate) data.offboardingDate = formData.offboardingDate;

      let response: any;

      if (isAddMode) {
        // CREATE new person
        response = await axios.post(
          ENDPOINTS.PERSONS.BASE,
          data,
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );

        if (response.data.success) {
          // Add new person to the beginning of the list
          setPeople(prev => [response.data.data, ...prev]);
          closeEditModal();
        }
      } else {
        // UPDATE existing person
        response = await axios.patch(
          `${ENDPOINTS.PERSONS.BASE}/${editingPerson!.id}`,
          data,
          {
            headers: { Authorization: `Bearer ${token}` }
          }
        );

        if (response.data.success) {
          // Update the person in the list
          setPeople(prev => 
            prev.map(p => p.id === editingPerson!.id ? response.data.data : p)
          );
          closeEditModal();
        }
      }
    } catch (err: any) {
      setSubmitError(err.response?.data?.message || (isAddMode ? 'Failed to create person' : 'Failed to update person'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const openDeactivateConfirm = (person: Person) => {
    setPersonToDeactivate(person);
    if (person.status === 'Active') {
      setShowDeactivateConfirm(true);
    } else {
      setShowReactivateConfirm(true);
    }
  };

  const closeDeactivateConfirm = () => {
    setShowDeactivateConfirm(false);
    setShowReactivateConfirm(false);
    setPersonToDeactivate(null);
  };

  const handleDeactivate = async () => {
    if (!personToDeactivate) return;

    setActionLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.patch(
        `${ENDPOINTS.PERSONS.BASE}/${personToDeactivate.id}/deactivate`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (response.data.success) {
        // Update the person in the list
        setPeople(prev => 
          prev.map(p => p.id === personToDeactivate.id ? response.data.data : p)
        );
        closeDeactivateConfirm();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to deactivate person');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivate = async () => {
    if (!personToDeactivate) return;

    setActionLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.patch(
        `${ENDPOINTS.PERSONS.BASE}/${personToDeactivate.id}/reactivate`,
        {},
        {
          headers: { Authorization: `Bearer ${token}` }
        }
      );

      if (response.data.success) {
        // Update the person in the list
        setPeople(prev => 
          prev.map(p => p.id === personToDeactivate.id ? response.data.data : p)
        );
        closeDeactivateConfirm();
      }
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to reactivate person');
    } finally {
      setActionLoading(false);
    }
  };

  const handleBulkImportSuccess = () => {
    // Refresh the people list after successful import
    fetchPeople();
    setShowBulkImportModal(false);
  };

  const handleExportExcel = async () => {
    try {
      // Prepare data for Excel export
      const exportData = people.map(person => ({
        'First Name': person.firstName,
        'Last Name': person.lastName,
        'Email': person.email,
        'Phone': person.phone || '—',
        'Address': person.address || '',
        'Education': person.education || '',
        'Portfolio URL': person.portfolioUrl || '',
        'Status': person.status,
        'Onboarding Date': person.onboardingDate 
          ? new Date(person.onboardingDate).toLocaleDateString('en-ZA') 
          : '',
        'Offboarding Date': person.offboardingDate 
          ? new Date(person.offboardingDate).toLocaleDateString('en-ZA') 
          : '',
        'Created At': person.createdAt 
          ? new Date(person.createdAt).toLocaleDateString('en-ZA') 
          : ''
      }));

      // Create workbook and worksheet
      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'People');

      // Set column widths
      const columnWidths = [
        { wch: 12 }, // First Name
        { wch: 12 }, // Last Name
        { wch: 25 }, // Email
        { wch: 15 }, // Phone
        { wch: 25 }, // Address
        { wch: 20 }, // Education
        { wch: 25 }, // Portfolio URL
        { wch: 10 }, // Status
        { wch: 18 }, // Onboarding Date
        { wch: 18 }, // Offboarding Date
        { wch: 18 }  // Created At
      ];
      worksheet['!cols'] = columnWidths;

      // Style header row (row 1)
      const headerStyle = {
        font: { bold: true, color: { rgb: 'FFFFFF' } },
        fill: { fgColor: { rgb: '1F2937' } }, // Dark gray
        alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
        border: {
          top: { style: 'thin' },
          bottom: { style: 'thin' },
          left: { style: 'thin' },
          right: { style: 'thin' }
        }
      };

      // Apply header styling
      const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1');
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col });
        if (worksheet[cellAddress]) {
          worksheet[cellAddress].s = headerStyle;
        }
      }

      // Freeze the header row
      worksheet['!freeze'] = { xSplit: 0, ySplit: 1 };

      // Add borders and alternating row colors
      for (let row = range.s.r + 1; row <= range.e.r; row++) {
        for (let col = range.s.c; col <= range.e.c; col++) {
          const cellAddress = XLSX.utils.encode_cell({ r: row, c: col });
          if (worksheet[cellAddress]) {
            worksheet[cellAddress].s = {
              border: {
                top: { style: 'thin', color: { rgb: 'E5E7EB' } },
                bottom: { style: 'thin', color: { rgb: 'E5E7EB' } },
                left: { style: 'thin', color: { rgb: 'E5E7EB' } },
                right: { style: 'thin', color: { rgb: 'E5E7EB' } }
              },
              alignment: { vertical: 'center' },
              // Alternating row background colors
              fill: row % 2 === 0 
                ? { fgColor: { rgb: 'F9FAFB' } } 
                : { fgColor: { rgb: 'FFFFFF' } }
            };
          }
        }
      }

      // Generate Excel file and download
      XLSX.writeFile(workbook, `people_export_${Date.now()}.xlsx`);
    } catch (err: any) {
      alert(err.message || 'Failed to export Excel');
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-[1600px] mx-auto px-8 py-8">
        <Breadcrumbs />
        <PageHeader 
          title="Workforce" 
          subtitle="Manage employee profiles and document compliance" 
        />
        <div className="mt-12">
          <TableSkeleton rows={8} columns={5} />
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-50">
      <div className="max-w-[1600px] mx-auto px-8 py-12">
      <Breadcrumbs />
      <PageHeader 
        title="Workforce" 
        subtitle="Manage employee profiles and document compliance" 
        actions={
          canManagePeople && (
            <div className="flex items-center gap-3">
              <button onClick={handleExportExcel} className="btn-secondary flex items-center gap-2">
                <Download className="w-4 h-4" /> <span>Export</span>
              </button>
              <button onClick={() => setShowBulkImportModal(true)} className="btn-secondary flex items-center gap-2">
                <Upload className="w-4 h-4" /> <span>Bulk Import</span>
              </button>
              <button onClick={openAddPersonModal} className="btn-primary flex items-center gap-2">
                <UserPlus className="w-4 h-4" /> <span>Add Person</span>
              </button>
            </div>
          )
        } 
      />

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-xl border border-surface-200 shadow-soft p-6 mb-8 flex flex-col md:flex-row items-stretch gap-4">
        <div className="relative flex-1 min-w-[300px]">
          <Search className="absolute left-4 top-3.5 text-primary-soft w-5 h-5" />
          <input 
            type="text" 
            placeholder="Search by name or email..." 
            value={searchQuery}
            className="w-full pl-12 pr-4 py-3 bg-surface-50 border border-surface-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>
        <button 
          onClick={() => setShowFilters(!showFilters)} 
          className="btn-secondary py-3 px-4 flex items-center gap-2 whitespace-nowrap"
        >
          <Filter className="w-4 h-4" /> Filters
        </button>
        {(searchQuery || statusFilter || startDateFilter || endDateFilter) && (
          <button
            onClick={handleClearFilters}
            className="text-primary-soft hover:text-primary text-xs font-bold uppercase transition-colors"
          >
            ✕ Clear All
          </button>
        )}
      </div>

      {/* Advanced Filters (Collapsible) */}
      {showFilters && (
        <div className="bg-white rounded-xl border border-surface-200 shadow-soft p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-bold text-primary-soft uppercase tracking-wider mb-3">
                Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => handleStatusFilterChange(e.target.value)}
                className="w-full px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                <option value="">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-primary-soft uppercase tracking-wider mb-3">
                Onboarding From
              </label>
              <input
                type="date"
                value={startDateFilter}
                onChange={(e) => {
                  setStartDateFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-primary-soft uppercase tracking-wider mb-3">
                Onboarding To
              </label>
              <input
                type="date"
                value={endDateFilter}
                onChange={(e) => {
                  setEndDateFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-4 py-2.5 bg-surface-50 border border-surface-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>
          </div>
        </div>
      )}

      {/* Data Table Card */}
      <div className="bg-white rounded-xl border border-surface-200 shadow-soft overflow-hidden">
        <table className="w-full">
          <thead className="sticky top-0 bg-surface-50 border-b border-surface-200">
            <tr className="text-xs font-bold text-primary-soft uppercase tracking-wider">
              <th className="px-6 py-4 text-left">Full Name</th>
              <th className="px-6 py-4 text-left">Role / Type</th>
              <th className="px-6 py-4 text-left">Phone</th>
              <th className="px-6 py-4 text-left">Status</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-200">
            {people.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-8 py-16 text-center">
                  <p className="text-sm text-primary-light font-medium mb-2">No people found</p>
                  <p className="text-xs text-primary-soft">Try adjusting your search or filters</p>
                </td>
              </tr>
            ) : (
              people.map((person) => (
                <tr key={person.id} className="hover:bg-surface-50 transition-colors duration-100 group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                        {person.firstName[0]}{person.lastName[0]}
                      </div>
                      <div>
                        <p className="font-semibold text-primary text-sm">
                          {person.firstName} {person.lastName}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-primary capitalize">
                        {person.assignmentType || 'Unassigned'}
                      </span>
                      {person.role && (
                        <span className="text-xs text-gray-500 capitalize">
                          System Role: {person.role}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-sm text-primary-light">{person.phone || '—'}</span>
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge 
                      variant={person.status === 'Active' ? 'active' : 'inactive'}
                      label={person.status}
                      size="sm"
                    />
                  </td>
                  <td className="px-8 py-5 text-right">
                    <ContextMenu items={[
                      {
                        icon: Eye,
                        label: 'View Profile',
                        onClick: () => navigate(`/people/${person.id}`)
                      },
                      ...(canManagePeople ? [
                        {
                          icon: Edit2,
                          label: 'Edit',
                          onClick: () => openEditModal(person)
                        },
                        {
                          icon: Trash2,
                          label: person.status === 'Active' ? 'Deactivate' : 'Reactivate',
                          onClick: () => openDeactivateConfirm(person),
                          variant: person.status === 'Active' ? 'danger' : 'default' as 'danger' | 'default'
                        }
                      ] : [])
                    ]} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      {isEditModalOpen && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-8 border w-full max-w-2xl shadow-lg rounded-lg bg-white">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-gray-900">
                {isAddMode ? 'Add New Person' : `Edit Person: ${editingPerson?.firstName} ${editingPerson?.lastName}`}
              </h3>
              <button
                onClick={closeEditModal}
                className="text-gray-400 hover:text-gray-600 text-2xl"
              >
                &times;
              </button>
            </div>

            {submitError && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* AI Form Helper */}
              <AIFormHelper
                formType="person"
                onExtractData={handleAIExtractData}
              />

              {/* Name Row */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    First Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 ${
                      formErrors.firstName 
                        ? 'border-red-300 focus:ring-red-500' 
                        : 'border-gray-300 focus:ring-blue-500'
                    }`}
                  />
                  {formErrors.firstName && (
                    <p className="mt-1 text-sm text-red-600">{formErrors.firstName}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Last Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 ${
                      formErrors.lastName 
                        ? 'border-red-300 focus:ring-red-500' 
                        : 'border-gray-300 focus:ring-blue-500'
                    }`}
                  />
                  {formErrors.lastName && (
                    <p className="mt-1 text-sm text-red-600">{formErrors.lastName}</p>
                  )}
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleInputChange}
                  className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 ${
                    formErrors.email 
                      ? 'border-red-300 focus:ring-red-500' 
                      : 'border-gray-300 focus:ring-blue-500'
                  }`}
                />
                {formErrors.email && (
                  <p className="mt-1 text-sm text-red-600">{formErrors.email}</p>
                )}
              </div>

              {/* Phone */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Phone
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Address */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Address
                </label>
                <textarea
                  name="address"
                  value={formData.address}
                  onChange={handleInputChange}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Education */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Education Level <span className="text-red-500">*</span>
                </label>
                <select
                  name="education"
                  value={formData.education}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select education level...</option>
                  {EDUCATION_LEVELS.map(edu => (
                    <option key={edu.value} value={edu.value}>
                      {edu.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Portfolio URL */}
              <div>

      {/* Deactivate Confirmation Modal */}
      {showDeactivateConfirm && personToDeactivate && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-1/3 mx-auto p-6 border w-full max-w-md shadow-lg rounded-md bg-white">
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-100 mb-4">
                <svg className="h-6 w-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                Deactivate Person
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                Are you sure you want to deactivate{' '}
                <span className="font-semibold">
                  {personToDeactivate.firstName} {personToDeactivate.lastName}
                </span>
                ? This will set their status to Inactive and record the offboarding date.
              </p>
              <div className="flex justify-center space-x-3">
                <button
                  onClick={closeDeactivateConfirm}
                  disabled={actionLoading}
                  className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeactivate}
                  disabled={actionLoading}
                  className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
                >
                  {actionLoading ? 'Deactivating...' : 'Deactivate'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reactivate Confirmation Modal */}
      {showReactivateConfirm && personToDeactivate && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-1/3 mx-auto p-6 border w-full max-w-md shadow-lg rounded-md bg-white">
            <div className="text-center">
              <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-green-100 mb-4">
                <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">
                Reactivate Person
              </h3>
              <p className="text-sm text-gray-600 mb-6">
                Are you sure you want to reactivate{' '}
                <span className="font-semibold">
                  {personToDeactivate.firstName} {personToDeactivate.lastName}
                </span>
                ? This will set their status to Active and clear the offboarding date.
              </p>
              <div className="flex justify-center space-x-3">
                <button
                  onClick={closeDeactivateConfirm}
                  disabled={actionLoading}
                  className="px-4 py-2 bg-gray-200 text-gray-800 rounded-md hover:bg-gray-300 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  onClick={handleReactivate}
                  disabled={actionLoading}
                  className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                >
                  {actionLoading ? 'Reactivating...' : 'Reactivate'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Portfolio URL
                </label>
                <input
                  type="url"
                  name="portfolioUrl"
                  value={formData.portfolioUrl}
                  onChange={handleInputChange}
                  placeholder="https://example.com"
                  className={`w-full px-3 py-2 border rounded-md focus:outline-none focus:ring-2 ${
                    formErrors.portfolioUrl 
                      ? 'border-red-300 focus:ring-red-500' 
                      : 'border-gray-300 focus:ring-blue-500'
                  }`}
                />
                {formErrors.portfolioUrl && (
                  <p className="mt-1 text-sm text-red-600">{formErrors.portfolioUrl}</p>
                )}
              </div>

              {/* Status and Dates Row */}
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Onboarding Date
                  </label>
                  <input
                    type="date"
                    name="onboardingDate"
                    value={formData.onboardingDate}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Offboarding Date
                  </label>
                  <input
                    type="date"
                    name="offboardingDate"
                    value={formData.offboardingDate}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex justify-end space-x-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={closeEditModal}
                  disabled={isSubmitting}
                  className="px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (isAddMode ? 'Creating...' : 'Saving...') : (isAddMode ? 'Create Person' : 'Save Changes')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showBulkImportModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50 flex items-center justify-center">
          <div className="relative bg-white rounded-lg shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-center">
              <h3 className="text-xl font-semibold text-gray-900">
                Bulk Import People
              </h3>
              <button
                onClick={() => setShowBulkImportModal(false)}
                className="text-gray-400 hover:text-gray-500"
              >
                <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="px-6 py-4">
              <BulkImportCSV onImportComplete={handleBulkImportSuccess} />
            </div>
          </div>
        </div>
      )}
    </div>
    </div>
  );
};

export default PeoplePage;
