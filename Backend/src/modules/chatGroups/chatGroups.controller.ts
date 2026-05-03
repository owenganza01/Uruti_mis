import { Response, NextFunction } from 'express';
import { pool } from '../../config/db.js';
import { AppError } from '../../utils/AppError.js';
import { AuthRequest } from '../../types/AuthRequest.js';
import { logger } from '../../utils/logger.js';

/**
 * Create a new chat group (managers only)
 */
export const createGroup = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { name, description } = req.body;

    // Validation
    if (!name || !name.trim()) {
      return next(new AppError('Group name is required', 400));
    }

    if (name.trim().length > 255) {
      return next(new AppError('Group name must be less than 255 characters', 400));
    }

    // Check if user is a manager or admin
    const userCheck = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );

    if (userCheck.rows.length === 0) {
      return next(new AppError('User not found', 404));
    }

    const userRole = userCheck.rows[0].role;
    if (!['manager', 'admin'].includes(userRole)) {
      return next(new AppError('Only managers and admins can create groups', 403));
    }

    // Create group
    const result = await pool.query(
      `INSERT INTO chat_groups (name, description, created_by)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, created_by, is_active, created_at`,
      [name.trim(), description?.trim() || null, userId]
    );

    const group = result.rows[0];

    // Add creator as member
    await pool.query(
      `INSERT INTO group_members (group_id, user_id)
       VALUES ($1, $2)`,
      [group.id, userId]
    );

    logger.info(`Group created: ${group.id} by user ${userId}`);

    res.status(201).json({
      success: true,
      message: 'Group created successfully',
      data: group
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get all groups for the current user
 */
export const getUserGroups = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;

    const result = await pool.query(
      `SELECT 
        cg.id,
        cg.name,
        cg.description,
        cg.created_by,
        cg.is_active,
        cg.created_at,
        COUNT(DISTINCT gm.user_id) as member_count,
        COUNT(DISTINCT gm2.user_id) FILTER (WHERE gm2.is_active = TRUE) as active_member_count,
        MAX(gm3.created_at) as last_message_at
       FROM chat_groups cg
       LEFT JOIN group_members gm ON cg.id = gm.group_id
       LEFT JOIN group_members gm2 ON cg.id = gm2.group_id
       LEFT JOIN group_messages gm3 ON cg.id = gm3.group_id
       WHERE cg.id IN (
         SELECT group_id FROM group_members 
         WHERE user_id = $1 AND is_active = TRUE AND left_at IS NULL
       )
       GROUP BY cg.id
       ORDER BY MAX(gm3.created_at) DESC NULLS LAST`,
      [userId]
    );

    res.json({
      success: true,
      data: result.rows,
      count: result.rows.length
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get group details with members
 */
export const getGroupDetails = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { groupId } = req.params;

    // Check if user is member of group
    const memberCheck = await pool.query(
      `SELECT id FROM group_members 
       WHERE group_id = $1 AND user_id = $2 AND is_active = TRUE AND left_at IS NULL`,
      [groupId, userId]
    );

    if (memberCheck.rows.length === 0) {
      return next(new AppError('You are not a member of this group', 403));
    }

    // Get group details
    const groupResult = await pool.query(
      `SELECT id, name, description, created_by, is_active, created_at
       FROM chat_groups
       WHERE id = $1`,
      [groupId]
    );

    if (groupResult.rows.length === 0) {
      return next(new AppError('Group not found', 404));
    }

    const group = groupResult.rows[0];

    // Get group members
    const membersResult = await pool.query(
      `SELECT 
        p.id,
        u.id as user_id,
        u.email,
        p.first_name,
        p.last_name,
        gm.joined_at,
        gm.is_active
       FROM group_members gm
       JOIN users u ON gm.user_id = u.id
       JOIN persons p ON u.person_id = p.id
       WHERE gm.group_id = $1 AND gm.is_active = TRUE AND gm.left_at IS NULL
       ORDER BY gm.joined_at ASC`,
      [groupId]
    );

    res.json({
      success: true,
      data: {
        ...group,
        members: membersResult.rows,
        member_count: membersResult.rows.length
      }
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Add member to group (managers only)
 */
export const addMember = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { groupId } = req.params;
    const { memberId } = req.body;

    if (!memberId) {
      return next(new AppError('Member ID is required', 400));
    }

    // Check if user is manager/admin
    const userCheck = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );

    if (userCheck.rows.length === 0) {
      return next(new AppError('User not found', 404));
    }

    if (!['manager', 'admin'].includes(userCheck.rows[0].role)) {
      return next(new AppError('Only managers and admins can add members', 403));
    }

    // Check if user is group creator or admin
    const groupCheck = await pool.query(
      'SELECT created_by FROM chat_groups WHERE id = $1',
      [groupId]
    );

    if (groupCheck.rows.length === 0) {
      return next(new AppError('Group not found', 404));
    }

    if (groupCheck.rows[0].created_by !== userId && userCheck.rows[0].role !== 'admin') {
      return next(new AppError('You do not have permission to modify this group', 403));
    }

    // Check if member user exists
    const memberCheck = await pool.query(
      'SELECT id FROM users WHERE id = $1 OR person_id = $1',
      [memberId]
    );

    if (memberCheck.rows.length === 0) {
      return next(new AppError('Member user not found', 404));
    }

    const actualUserId = memberCheck.rows[0].id;

    // Check if already a member
    const existingMember = await pool.query(
      `SELECT id FROM group_members 
       WHERE group_id = $1 AND user_id = $2 AND is_active = TRUE`,
      [groupId, actualUserId]
    );

    if (existingMember.rows.length > 0) {
      return next(new AppError('User is already a member of this group', 409));
    }

    // Add member
    await pool.query(
      `INSERT INTO group_members (group_id, user_id, is_active)
       VALUES ($1, $2, TRUE)
       ON CONFLICT (group_id, user_id) DO UPDATE
       SET is_active = TRUE, left_at = NULL`,
      [groupId, actualUserId]
    );

    logger.info(`Member ${memberId} added to group ${groupId} by ${userId}`);

    res.json({
      success: true,
      message: 'Member added successfully'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Remove member from group (managers only)
 */
export const removeMember = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { groupId } = req.params;
    const { memberId } = req.body;

    if (!memberId) {
      return next(new AppError('Member ID is required', 400));
    }

    // Check if user is manager/admin
    const userCheck = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );

    if (userCheck.rows.length === 0) {
      return next(new AppError('User not found', 404));
    }

    if (!['manager', 'admin'].includes(userCheck.rows[0].role)) {
      return next(new AppError('Only managers and admins can remove members', 403));
    }

    // Check if user is group creator or admin
    const groupCheck = await pool.query(
      'SELECT created_by FROM chat_groups WHERE id = $1',
      [groupId]
    );

    if (groupCheck.rows.length === 0) {
      return next(new AppError('Group not found', 404));
    }

    if (groupCheck.rows[0].created_by !== userId && userCheck.rows[0].role !== 'admin') {
      return next(new AppError('You do not have permission to modify this group', 403));
    }

    // Look up the actual user_id
    const userLookup = await pool.query(
      'SELECT id FROM users WHERE id = $1 OR person_id = $1',
      [memberId]
    );
    if (userLookup.rows.length === 0) {
      return next(new AppError('Member user not found', 404));
    }
    const actualUserId = userLookup.rows[0].id;

    // Remove member (soft delete)
    const result = await pool.query(
      `UPDATE group_members 
       SET is_active = FALSE, left_at = CURRENT_TIMESTAMP
       WHERE group_id = $1 AND user_id = $2
       RETURNING id`,
      [groupId, actualUserId]
    );

    if (result.rows.length === 0) {
      return next(new AppError('Member not found in this group', 404));
    }

    logger.info(`Member ${memberId} removed from group ${groupId} by ${userId}`);

    res.json({
      success: true,
      message: 'Member removed successfully'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Send a message to group
 */
export const sendGroupMessage = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { groupId } = req.params;
    const { content } = req.body;

    if (!content || !content.trim()) {
      return next(new AppError('Message content is required', 400));
    }

    // Check if user is member of group
    const memberCheck = await pool.query(
      `SELECT id FROM group_members 
       WHERE group_id = $1 AND user_id = $2 AND is_active = TRUE AND left_at IS NULL`,
      [groupId, userId]
    );

    if (memberCheck.rows.length === 0) {
      return next(new AppError('You are not a member of this group', 403));
    }

  // Create message
    const result = await pool.query(
      `WITH new_message AS (
         INSERT INTO group_messages (group_id, sender_id, content)
         VALUES ($1, $2, $3)
         RETURNING id, group_id, sender_id, content, created_at
       )
       SELECT 
         nm.id,
         nm.group_id,
         nm.sender_id,
         u.email,
         p.first_name,
         p.last_name,
         nm.content,
         nm.created_at,
         1 as read_count,
         TRUE as is_read_by_current_user
       FROM new_message nm
       JOIN users u ON nm.sender_id = u.id
       JOIN persons p ON u.person_id = p.id`,
      [groupId, userId, content.trim()]
    );

    const message = result.rows[0];

    // Auto mark as read for sender
    await pool.query(
      `INSERT INTO group_message_reads (message_id, user_id)
       VALUES ($1, $2)`,
      [message.id, userId]
    );

    logger.info(`Message sent to group ${groupId} by user ${userId}`);

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: message
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Get group messages
 */
export const getGroupMessages = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { groupId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    // Check if user is member of group
    const memberCheck = await pool.query(
      `SELECT id FROM group_members 
       WHERE group_id = $1 AND user_id = $2 AND is_active = TRUE AND left_at IS NULL`,
      [groupId, userId]
    );

    if (memberCheck.rows.length === 0) {
      return next(new AppError('You are not a member of this group', 403));
    }

    // Get messages with sender info and read status
    const result = await pool.query(
      `SELECT 
        gm.id,
        gm.group_id,
        gm.sender_id,
        u.email,
        p.first_name,
        p.last_name,
        gm.content,
        gm.created_at,
        COUNT(DISTINCT gmr.user_id) as read_count,
        CASE WHEN gmr2.user_id IS NOT NULL THEN TRUE ELSE FALSE END as is_read_by_current_user
       FROM group_messages gm
       JOIN users u ON gm.sender_id = u.id
       JOIN persons p ON u.person_id = p.id
       LEFT JOIN group_message_reads gmr ON gm.id = gmr.message_id
       LEFT JOIN group_message_reads gmr2 ON gm.id = gmr2.message_id AND gmr2.user_id = $2
       WHERE gm.group_id = $1 AND gm.deleted_at IS NULL
       GROUP BY gm.id, u.id, p.id, gmr2.user_id
       ORDER BY gm.created_at DESC
       LIMIT $3 OFFSET $4`,
      [groupId, userId, limit, offset]
    );

    res.json({
      success: true,
      data: result.rows.reverse(),
      count: result.rows.length
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Mark message as read
 */
export const markMessageAsRead = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const userId = req.user!.id;
    const { messageId } = req.params;

    // Verify message belongs to a group the user is in
    const messageCheck = await pool.query(
      `SELECT gm.group_id FROM group_messages gm
       WHERE gm.id = $1`,
      [messageId]
    );

    if (messageCheck.rows.length === 0) {
      return next(new AppError('Message not found', 404));
    }

    const groupId = messageCheck.rows[0].group_id;

    // Check if user is member of group
    const memberCheck = await pool.query(
      `SELECT id FROM group_members 
       WHERE group_id = $1 AND user_id = $2 AND is_active = TRUE AND left_at IS NULL`,
      [groupId, userId]
    );

    if (memberCheck.rows.length === 0) {
      return next(new AppError('You are not a member of this group', 403));
    }

    // Mark as read
    await pool.query(
      `INSERT INTO group_message_reads (message_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (message_id, user_id) DO NOTHING`,
      [messageId, userId]
    );

    res.json({
      success: true,
      message: 'Message marked as read'
    });
  } catch (err) {
    next(err);
  }
};
