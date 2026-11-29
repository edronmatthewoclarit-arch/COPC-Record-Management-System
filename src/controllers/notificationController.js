const pool = require('../db');

/**
 * GET /api/notifications
 * List notifications for the currently authenticated user.
 */
const getNotifications = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        notification_id AS id,
        title,
        message AS description,
        notification_type AS type,
        related_document_id,
        related_request_id,
        is_read AS read,
        TO_CHAR(created_at, 'Mon DD, YYYY • HH12:MI AM') AS date
       FROM copc_schema.notifications
       WHERE user_id = $1
       ORDER BY created_at DESC;`,
      [req.user.user_id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching notifications.' });
  }
};

/**
 * PATCH /api/notifications/read-all
 * Mark all notifications for the current user as read.
 */
const markAllRead = async (req, res) => {
  try {
    await pool.query(
      'UPDATE copc_schema.notifications SET is_read = TRUE WHERE user_id = $1;',
      [req.user.user_id]
    );
    res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while updating notifications.' });
  }
};

/**
 * PATCH /api/notifications/:id/read
 * Mark a single notification as read.
 */
const markOneRead = async (req, res) => {
  try {
    const result = await pool.query(
      `UPDATE copc_schema.notifications
       SET is_read = TRUE
       WHERE notification_id = $1 AND user_id = $2
       RETURNING *;`,
      [req.params.id, req.user.user_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    res.json({ message: 'Notification marked as read', notification: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while updating notification.' });
  }
};

module.exports = { getNotifications, markAllRead, markOneRead };
