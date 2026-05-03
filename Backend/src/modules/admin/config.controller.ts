import { Request, Response, NextFunction } from 'express';
import { systemConfig } from '../../services/config/config.service.js';
import { AppError } from '../../utils/AppError.js';

export const getSystemConfig = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // Reading is synchronous from memory cache
    const config = systemConfig.get();
    res.json({
      success: true,
      data: config
    });
  } catch (error) {
    next(error);
  }
};

export const updateSystemConfig = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const updates = req.body;
    const userId = req.user?.personId; // Auditing who changed it

    // Writing is asynchronous to DB
    const newConfig = await systemConfig.update(updates, userId);
    
    res.json({
      success: true,
      message: 'System configuration updated',
      data: newConfig
    });
  } catch (error) {
    next(new AppError('Failed to update configuration', 500));
  }
};
