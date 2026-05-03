import { useEffect, useState } from 'react';
import axios from 'axios';
import { ENDPOINTS } from '../../config/api';
import { useTranslation } from 'react-i18next';
import { 
  Palette, 
  Globe, 
  Monitor,
  Sun,
  Moon,
  CheckCircle,
  AlertCircle
} from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';

interface Preferences {
  theme: 'light' | 'dark' | 'system';
  language: 'en' | 'fr';
}

const PreferencesPage = () => {
  const { i18n } = useTranslation();
  const [preferences, setPreferences] = useState<Preferences>({
    theme: 'system',
    language: 'en'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    fetchPreferences();
  }, []);

  const fetchPreferences = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(ENDPOINTS.USERS.PREFERENCES, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.data.success) {
        setPreferences(res.data.data);
        // Apply theme immediately after loading
        applyTheme(res.data.data.theme);
      }
    } catch (err: any) {
      console.error('Failed to load preferences:', err);
      setMessage({
        type: 'error',
        text: 'Failed to load preferences'
      });
    } finally {
      setLoading(false);
    }
  };

  const applyTheme = (theme: string) => {
    // Store in localStorage for persistence
    localStorage.setItem('theme', theme);

    // Apply theme class to document
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (theme === 'light') {
      document.documentElement.classList.remove('dark');
    } else {
      // System theme - check OS preference
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
  };

  const savePreferences = async (updates: Partial<Preferences>) => {
    const newPrefs = { ...preferences, ...updates };
    setPreferences(newPrefs);
    setMessage(null);
    setSaving(true);

    // Apply theme immediately if theme changed
    if (updates.theme) {
      applyTheme(updates.theme);
    }

    // Apply language immediately if language changed
    if (updates.language) {
      i18n.changeLanguage(updates.language);
    }

    try {
      const token = localStorage.getItem('token');
      const res = await axios.put(
        ENDPOINTS.USERS.PREFERENCES,
        updates,
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          }
        }
      );

      if (res.data.success) {
        setMessage({
          type: 'success',
          text: 'Preferences saved successfully'
        });
        
        // Auto-hide success message after 3 seconds
        setTimeout(() => setMessage(null), 3000);
      }
    } catch (err: any) {
      console.error('Failed to save preferences:', err);
      setMessage({
        type: 'error',
        text: err.response?.data?.message || 'Failed to save preferences'
      });
      
      // Revert on error
      setPreferences(preferences);
      if (updates.theme) {
        applyTheme(preferences.theme);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-neutral-muted">Loading preferences...</p>
      </div>
    );
  }

  const themeOptions = [
    {
      value: 'system',
      label: 'System',
      description: 'Follow system settings',
      icon: Monitor
    },
    {
      value: 'light',
      label: 'Light',
      description: 'Light theme always',
      icon: Sun
    },
    {
      value: 'dark',
      label: 'Dark',
      description: 'Dark theme always',
      icon: Moon
    }
  ];

  const languageOptions = [
    {
      value: 'en',
      label: 'English',
      description: 'English (US)'
    },
    {
      value: 'fr',
      label: 'Français',
      description: 'French'
    }
  ];

  return (
    <div>
      <PageHeader 
        title="Preferences" 
        subtitle="Customize your experience with theme and language settings"
      />

      <div className="max-w-3xl space-y-6">
        {/* Message Alert */}
        {message && (
          <div className={`flex items-center gap-2 p-4 rounded-lg border ${
            message.type === 'success' 
              ? 'bg-green-50 border-green-200' 
              : 'bg-red-50 border-red-200'
          }`}>
            {message.type === 'success' ? (
              <CheckCircle size={20} className="text-green-600 flex-shrink-0" />
            ) : (
              <AlertCircle size={20} className="text-red-600 flex-shrink-0" />
            )}
            <p className={`text-sm ${
              message.type === 'success' ? 'text-green-800' : 'text-red-800'
            }`}>
              {message.text}
            </p>
          </div>
        )}

        {/* Theme Settings */}
        <div className="bg-white rounded-lg shadow-soft border border-neutral-border p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center">
              <Palette size={20} className="text-purple-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-neutral-primary">Theme</h2>
              <p className="text-sm text-neutral-muted">Choose your visual theme preference</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {themeOptions.map((option) => {
              const Icon = option.icon;
              const isSelected = preferences.theme === option.value;
              
              return (
                <button
                  key={option.value}
                  onClick={() => savePreferences({ theme: option.value as Preferences['theme'] })}
                  disabled={saving}
                  className={`
                    relative p-6 rounded-lg border-2 transition-all text-left
                    ${isSelected 
                      ? 'border-chart-blue bg-blue-50' 
                      : 'border-neutral-border hover:border-chart-blue hover:bg-gray-50'
                    }
                    ${saving ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                  `}
                >
                  {isSelected && (
                    <div className="absolute top-3 right-3">
                      <CheckCircle size={20} className="text-chart-blue" />
                    </div>
                  )}
                  
                  <div className={`
                    h-12 w-12 rounded-full flex items-center justify-center mb-4
                    ${isSelected ? 'bg-chart-blue' : 'bg-gray-100'}
                  `}>
                    <Icon size={24} className={isSelected ? 'text-white' : 'text-neutral-muted'} />
                  </div>
                  
                  <h3 className={`text-lg font-bold mb-1 ${
                    isSelected ? 'text-chart-blue' : 'text-neutral-primary'
                  }`}>
                    {option.label}
                  </h3>
                  
                  <p className="text-sm text-neutral-muted">
                    {option.description}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <p className="text-xs text-blue-800">
              <strong>Note:</strong> System theme automatically matches your operating system's theme settings.
            </p>
          </div>
        </div>

        {/* Language Settings */}
        <div className="bg-white rounded-lg shadow-soft border border-neutral-border p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
              <Globe size={20} className="text-green-600" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-neutral-primary">Language</h2>
              <p className="text-sm text-neutral-muted">Select your preferred language</p>
            </div>
          </div>

          <div className="space-y-3">
            {languageOptions.map((option) => {
              const isSelected = preferences.language === option.value;
              
              return (
                <button
                  key={option.value}
                  onClick={() => savePreferences({ language: option.value as Preferences['language'] })}
                  disabled={saving}
                  className={`
                    w-full flex items-center justify-between p-4 rounded-lg border-2 transition-all
                    ${isSelected 
                      ? 'border-chart-blue bg-blue-50' 
                      : 'border-neutral-border hover:border-chart-blue hover:bg-gray-50'
                    }
                    ${saving ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                  `}
                >
                  <div>
                    <h3 className={`text-lg font-bold ${
                      isSelected ? 'text-chart-blue' : 'text-neutral-primary'
                    }`}>
                      {option.label}
                    </h3>
                    <p className="text-sm text-neutral-muted">
                      {option.description}
                    </p>
                  </div>
                  
                  {isSelected && (
                    <CheckCircle size={24} className="text-chart-blue flex-shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Info Section */}
        <div className="p-4 bg-gray-50 border border-neutral-border rounded-lg">
          <h3 className="text-sm font-semibold text-neutral-primary mb-2">About Preferences</h3>
          <ul className="text-sm text-neutral-muted space-y-1">
            <li>• Your preferences are automatically saved when you make changes</li>
            <li>• Theme changes apply immediately across the entire application</li>
            <li>• Preferences are synced across all your devices when you log in</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default PreferencesPage;
