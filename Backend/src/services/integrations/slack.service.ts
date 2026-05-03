import axios from 'axios';
import { systemConfig } from '../config/config.service.js';

export const slackService = {
  /**
   * Sends a message to Slack via Webhook
   */
  async sendMessage(text: string, title?: string) {
    const config = systemConfig.get();
    const webhookUrl = (config as any).integrations?.slackWebhookUrl;

    if (!webhookUrl) {
      console.log('[Slack Mock] No webhook configured. Message:', text);
      return;
    }

    try {
      await axios.post(webhookUrl, {
        text: title ? `*${title}*\n${text}` : text,
      });
      console.log('✅ Slack notification sent');
    } catch (error) {
      console.error('❌ Slack notification failed:', error);
    }
  }
};
