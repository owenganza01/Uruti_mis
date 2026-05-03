import axios from 'axios';
import { systemConfig } from '../config/config.service.js';

export const payrollService = {
  /**
   * Sends calculated stipends to the external payroll system
   */
  async syncStipends(payload: any[]) {
    const config = systemConfig.get() as any;
    const { payrollApiUrl, payrollApiKey } = config.integrations;

    if (!payrollApiUrl) {
      console.log('[Payroll Mock] Syncing data:', payload);
      return { success: true, message: 'Mock sync successful' };
    }

    try {
      const response = await axios.post(payrollApiUrl, { data: payload }, {
        headers: { 'X-API-KEY': payrollApiKey }
      });
      return response.data;
    } catch (error) {
      console.error('❌ Payroll Sync Failed:', error);
      throw new Error('External Payroll API unreachable');
    }
  }
};
