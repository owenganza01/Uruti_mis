import { pool } from '../../config/db.js';
import { logger } from '../../utils/logger.js';

// Define the shape of our configuration
export interface SystemConfig {
  general: {
    companyName: string;
    supportEmail: string;
  };
  timeTracking: {
    maxRetroactiveDays: number;
    minHoursPerDay: number;
    maxHoursPerDay: number;
    workingDaysPerWeek: number;
    escalationThresholdDays: number;
  };
  documents: {
    maxFileSizeMB: number;
    allowedMimeTypes: string[];
  };
  ui: {
    departments: string[];
    jobTitles: string[];
  };
  integrations: {
    slackWebhookUrl: string;
    githubToken: string;
    googleDomain: string;
    googleAdminEmail: string;
    googleClientEmail: string;
    googlePrivateKey: string;
    payrollApiUrl: string;
    payrollApiKey: string;
  };
}

// Default config structure to fall back on if DB fails critically
const DEFAULT_CONFIG: SystemConfig = {
  general: { companyName: 'Uruti Hub', supportEmail: 'support@urutihub.com' },
  timeTracking: { maxRetroactiveDays: 14, minHoursPerDay: 0.25, maxHoursPerDay: 24, workingDaysPerWeek: 5, escalationThresholdDays: 7 },
  documents: { maxFileSizeMB: 5, allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'] },
  ui: { departments: ['Engineering'], jobTitles: ['Developer'] },
  integrations: { slackWebhookUrl: '', githubToken: '', googleDomain: '', googleAdminEmail: '', googleClientEmail: '', googlePrivateKey: '', payrollApiUrl: '', payrollApiKey: '' }
};

class ConfigService {
  private configCache: SystemConfig;
  private isInitialized: boolean = false;

  constructor() {
    this.configCache = { ...DEFAULT_CONFIG };
  }

  /**
   * Loads configuration from PostgreSQL into memory.
   * Should be called at server startup.
   */
  public async initialize(): Promise<void> {
    try {
      const result = await pool.query('SELECT key, value FROM system_config');
      
      if (result.rows.length > 0) {
        // Map rows back to the config object
        result.rows.forEach(row => {
          if (row.key in this.configCache) {
            (this.configCache as any)[row.key] = row.value;
          }
        });
        // Silent - configuration loaded successfully
      } else {
        // Silent - using default configuration
        // Optional: Auto-seed DB here if empty, but migration handles this.
      }
      
      this.isInitialized = true;
    } catch (error) {
      logger.error({ error }, 'Failed to load system configuration');
      // We do not throw here to allow the app to start with DEFAULT_CONFIG in worst-case scenarios
      // but in production, you might want to fail hard.
    }
  }

  /**
   * Returns the cached configuration synchronously.
   * This ensures high performance for read operations.
   */
  public get(): SystemConfig {
    if (!this.isInitialized) {
      // Silent - will use defaults
    }
    return this.configCache;
  }

  /**
   * Updates configuration in Database and updates the Cache.
   * Supports partial updates.
   */
  public async update(updates: Partial<SystemConfig>, userId?: string): Promise<SystemConfig> {
    const client = await pool.connect();
    
    try {
      await client.query('BEGIN');

      const keys = Object.keys(updates) as Array<keyof SystemConfig>;

      for (const key of keys) {
        if (updates[key]) {
          // Merge with existing section to prevent overwriting nested keys if partial object provided
          // However, for simplicity and safety, we usually replace the whole section JSON
          // or we perform a deep merge in memory first.
          
          const currentSection = this.configCache[key];
          const updatedSection = { ...currentSection, ...updates[key] } as any;

          await client.query(
            `INSERT INTO system_config (key, value, updated_by, updated_at) 
             VALUES ($1, $2, $3, NOW())
             ON CONFLICT (key) 
             DO UPDATE SET value = $2, updated_by = $3, updated_at = NOW()`,
            [key, JSON.stringify(updatedSection), userId || null]
          );

          // Update memory cache
          (this.configCache as any)[key] = updatedSection;
        }
      }

      await client.query('COMMIT');
      return this.configCache;

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error({ error }, 'Failed to update configuration');
      throw new Error('Failed to update system configuration');
    } finally {
      client.release();
    }
  }
}

export const systemConfig = new ConfigService();
