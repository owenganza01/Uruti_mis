import { useState, useEffect, useRef } from 'react';
import { Search, User, Briefcase, ChevronRight, Loader2 } from 'lucide-react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { ENDPOINTS, buildUrl } from '../../config/api';

const GlobalSearch = () => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<{ people: any[], projects: any[] }>({ people: [], projects: [] });
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const delayDebounceFn = setTimeout(async () => {
      if (query.length < 2) {
        setResults({ people: [], projects: [] });
        return;
      }

      setLoading(true);
      try {
        const token = localStorage.getItem('token');
        const headers = { Authorization: `Bearer ${token}` };

        // Query both People and Projects in parallel
        const [peopleRes, projectsRes] = await Promise.all([
          axios.get(buildUrl(ENDPOINTS.PERSONS.BASE, { search: query, limit: 5 }), { headers }),
          axios.get(buildUrl(ENDPOINTS.PROJECTS.BASE, { search: query }), { headers })
        ]);

        setResults({
          people: peopleRes.data.data || [],
          projects: projectsRes.data.data || []
        });
        setIsOpen(true);
      } catch (err) {
        console.error("Search failed", err);
      } finally {
        setLoading(false);
      }
    }, 300); // 300ms debounce

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  const handleNavigate = (path: string) => {
    navigate(path);
    setIsOpen(false);
    setQuery('');
  };

  return (
    <div className="relative w-full max-w-md" ref={searchRef}>
      <div className="flex items-center bg-neutral-bg px-4 py-2 rounded-lg border border-neutral-border focus-within:border-chart-blue focus-within:ring-1 focus-within:ring-chart-blue transition-all">
        {loading ? <Loader2 size={18} className="text-chart-blue animate-spin" /> : <Search size={18} className="text-neutral-muted" />}
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query.length >= 2 && setIsOpen(true)}
          placeholder="Search people or projects..."
          className="bg-transparent border-none focus:ring-0 focus:outline-none text-sm ml-2 w-full text-neutral-primary placeholder-neutral-muted"
        />
      </div>

      {isOpen && (query.length >= 2) && (
        <div className="absolute top-full mt-2 w-full bg-white rounded-xl shadow-soft border border-neutral-border z-50 overflow-hidden">
          {results.people.length === 0 && results.projects.length === 0 ? (
            <div className="p-4 text-xs font-bold text-neutral-muted uppercase text-center">No results found</div>
          ) : (
            <div className="max-h-[400px] overflow-y-auto">
              {/* People Section */}
              {results.people.length > 0 && (
                <div className="p-2">
                  <p className="px-3 py-1 text-[10px] font-bold text-neutral-muted uppercase tracking-widest">People</p>
                  {results.people.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => handleNavigate(`/people/${p.id}`)}
                      className="w-full flex items-center justify-between px-3 py-2 hover:bg-neutral-bg rounded-lg transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-blue-50 text-chart-blue flex items-center justify-center"><User size={14} /></div>
                        <div className="text-left">
                          <p className="text-sm font-semibold text-neutral-primary">{p.firstName} {p.lastName}</p>
                          <p className="text-[11px] text-neutral-secondary">{p.email}</p>
                        </div>
                      </div>
                      <ChevronRight size={14} className="text-neutral-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              )}

              {/* Projects Section */}
              {results.projects.length > 0 && (
                <div className="p-2 border-t border-neutral-border">
                  <p className="px-3 py-1 text-[10px] font-bold text-neutral-muted uppercase tracking-widest">Projects</p>
                  {results.projects.map((pr) => (
                    <button
                      key={pr.id}
                      onClick={() => handleNavigate(`/projects`)}
                      className="w-full flex items-center justify-between px-3 py-2 hover:bg-neutral-bg rounded-lg transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-chart-green flex items-center justify-center"><Briefcase size={14} /></div>
                        <div className="text-left">
                          <p className="text-sm font-semibold text-neutral-primary">{pr.name}</p>
                          <p className="text-[11px] text-neutral-secondary capitalize">{pr.status}</p>
                        </div>
                      </div>
                      <ChevronRight size={14} className="text-neutral-muted opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default GlobalSearch;
