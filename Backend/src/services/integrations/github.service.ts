import axios from 'axios';
import { systemConfig } from '../config/config.service.js';

export const githubService = {
  /**
   * Helper to get GitHub Headers
   */
  getHeaders() {
    const token = (systemConfig.get() as any).integrations?.githubToken;
    return token ? { Authorization: `token ${token}` } : {};
  },

  /**
   * Extracts owner and repo name from a URL
   */
  parseUrl(url: string) {
    try {
      const parts = url.replace('https://github.com/', '').split('/');
      return { owner: parts[0], repo: parts[1] };
    } catch {
      return null;
    }
  },

  /**
   * Fetches repository information and collaborators
   */
  async getRepoData(repoUrl: string) {
    const info = this.parseUrl(repoUrl);
    if (!info) throw new Error('Invalid GitHub URL');

    const headers = this.getHeaders();
    if (!headers.Authorization) return { mock: true, status: 'Token Missing' };

    try {
      const [repoRes, collabsRes] = await Promise.all([
        axios.get(`https://api.github.com/repos/${info.owner}/${info.repo}`, { headers }),
        axios.get(`https://api.github.com/repos/${info.owner}/${info.repo}/collaborators`, { headers })
      ]);

      return {
        id: repoRes.data.id,
        fullName: repoRes.data.full_name,
        private: repoRes.data.private,
        collaborators: collabsRes.data.map((c: any) => c.login)
      };
    } catch (error: any) {
      console.error('GitHub API Error:', error.response?.data || error.message);
      throw new Error('Could not fetch GitHub data');
    }
  }
};
