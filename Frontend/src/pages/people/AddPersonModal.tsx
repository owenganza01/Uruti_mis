import React, { useState } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { AIFormHelper } from '../../components/ai/AIFormHelper';

interface AddPersonModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const AddPersonModal: React.FC<AddPersonModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    onboardingDate: new Date().toISOString().split('T')[0]
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = localStorage.getItem('token');
      await axios.post(ENDPOINTS.PERSONS.BASE, formData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      onSuccess();
      onClose();
    } catch (err) {
      alert("Error creating person. Check if email is unique.");
    }
  };

  const handleAIExtractData = (data: Record<string, any>) => {
    setFormData(prev => ({
      ...prev,
      firstName: data.firstName || data.first_name || prev.firstName,
      lastName: data.lastName || data.last_name || prev.lastName,
      email: data.email || prev.email,
      phone: data.phone || prev.phone
    }));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg p-6 max-w-md w-full">
        <h2 className="text-xl font-bold mb-4">Add New Person</h2>
        
        {/* AI Form Helper */}
        <AIFormHelper 
          formType="person"
          onExtractData={handleAIExtractData}
          helpText="Example: 'Add John Doe, Senior React Developer, john@company.com, +1234567890'"
        />
        
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">First Name</label>
            <input 
              value={formData.firstName}
              required className="w-full border p-2 rounded"
              onChange={e => setFormData({...formData, firstName: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Last Name</label>
            <input 
              value={formData.lastName}
              required className="w-full border p-2 rounded"
              onChange={e => setFormData({...formData, lastName: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input 
              type="email"
              value={formData.email}
              required className="w-full border p-2 rounded"
              onChange={e => setFormData({...formData, email: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone</label>
            <input 
              value={formData.phone}
              className="w-full border p-2 rounded"
              onChange={e => setFormData({...formData, phone: e.target.value})}
            />
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-600">Cancel</button>
            <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">Create Person</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddPersonModal;
