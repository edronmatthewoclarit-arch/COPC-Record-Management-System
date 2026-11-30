const pool = require('../db');

const VALID_REQUEST_STATUSES = ['Open', 'Submitted', 'Completed', 'Cancelled'];

/**
 * GET /api/requests
 * List document requests filtered by the logged-in user's role:
 * - Faculty: sees requests assigned to them from Program Head
 * - Office Representative: sees requests assigned to them from COPC Coordinator
 * - Dean: sees requests assigned to them
 * - Program Head: sees requests they sent OR requests assigned to them
 * - COPC Coordinator: sees requests they sent
 */
const getAllRequests = async (req, res) => {
  try {
    const userId = req.user?.user_id;
    const userRole = req.user?.role;
    const userName = req.user?.name || '';

    let whereClause = '';
    const params = [];

    if (userRole === 'Faculty') {
      whereClause = `WHERE (dr.assigned_to = $1 OR LOWER(COALESCE(dr.assigned_to_name, '')) = LOWER($2))
                     AND req_user.role = 'Program Head'`;
      params.push(userId, userName);
    } else if (userRole === 'Office Representative') {
      whereClause = `WHERE (dr.assigned_to = $1 OR LOWER(COALESCE(dr.assigned_to_name, '')) = LOWER($2))
                     AND req_user.role = 'COPC Coordinator'`;
      params.push(userId, userName);
    } else if (userRole === 'Dean') {
      whereClause = `WHERE (dr.assigned_to = $1 OR LOWER(COALESCE(dr.assigned_to_name, '')) = LOWER($2))`;
      params.push(userId, userName);
    } else if (userRole === 'Program Head') {
      whereClause = `WHERE (dr.assigned_to = $1 OR LOWER(COALESCE(dr.assigned_to_name, '')) = LOWER($2))
                     AND req_user.role = 'COPC Coordinator'`;
      params.push(userId, userName);
    }

    const result = await pool.query(
      `SELECT
        dr.request_id AS id,
        dr.request_id,
        dr.requirement_id,
        dr.record_id,
        COALESCE(dr.document_name, rr.record_name, r.requirement_name, 'Document Request') AS document_name,
        dr.requested_by,
        req_user.name AS requested_by_name,
        req_user.role AS requested_by_role,
        dr.assigned_to,
        COALESCE(ass_user.name, dr.assigned_to_name, 'Unassigned') AS uploader,
        COALESCE(ass_user.position, ass_user.role, 'Faculty') AS role,
        dr.request_message AS details,
        dr.due_date,
        dr.status,
        dr.created_at,
        dr.updated_at
      FROM copc_schema.document_requests dr
      LEFT JOIN copc_schema.requirements r ON r.requirement_id = dr.requirement_id
      LEFT JOIN copc_schema.requirement_records rr ON rr.record_id = dr.record_id
      LEFT JOIN copc_schema.users req_user ON req_user.user_id = dr.requested_by
      LEFT JOIN copc_schema.users ass_user ON ass_user.user_id = dr.assigned_to
      ${whereClause}
      ORDER BY dr.created_at DESC;`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching requests.' });
  }
};

/**
 * GET /api/requests/:id
 * Fetch a single document request by ID.
 */
const getRequestById = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
        dr.request_id AS id,
        dr.*,
        COALESCE(dr.document_name, rr.record_name, r.requirement_name, 'Document Request') AS document_name,
        req_user.name AS requested_by_name,
        COALESCE(ass_user.name, dr.assigned_to_name, 'Unassigned') AS uploader,
        COALESCE(ass_user.position, ass_user.role, 'Faculty') AS role
      FROM copc_schema.document_requests dr
      LEFT JOIN copc_schema.requirements r ON r.requirement_id = dr.requirement_id
      LEFT JOIN copc_schema.requirement_records rr ON rr.record_id = dr.record_id
      LEFT JOIN copc_schema.users req_user ON req_user.user_id = dr.requested_by
      LEFT JOIN copc_schema.users ass_user ON ass_user.user_id = dr.assigned_to
      WHERE dr.request_id = $1;`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Request not found.' });
    }
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching request.' });
  }
};

/**
 * POST /api/requests
 * Create a new document request and notify the assigned user if matched.
 */
const createRequest = async (req, res) => {
  try {
    const requestedBy = req.user?.user_id || req.body.requested_by;
    const documentName = (req.body.document_name || req.body.documentName || '').trim();
    const requirementId = req.body.requirement_id || null;
    const recordId = req.body.record_id || null;
    const requestMessage = (req.body.request_message || req.body.details || '').trim();
    const dueDate = req.body.due_date || null;
    const rawAssignedName = (req.body.uploader || req.body.assigned_to_name || '').trim();
    const assignedToName = rawAssignedName.split(/\s+[—–-]\s+/)[0].trim();
    let assignedTo = req.body.assigned_to || null;

    if (!requestedBy) {
      return res.status(400).json({ error: 'requested_by is required.' });
    }
    if (!documentName && !requirementId) {
      return res.status(400).json({ error: 'document_name or requirement_id is required.' });
    }

    let targetRole = null;
    if (!assignedTo && assignedToName) {
      const userMatch = await pool.query(
        'SELECT user_id, role FROM copc_schema.users WHERE LOWER(name) = LOWER($1) LIMIT 1;',
        [assignedToName]
      );
      if (userMatch.rows.length > 0) {
        assignedTo = userMatch.rows[0].user_id;
        targetRole = userMatch.rows[0].role;
      }
    } else if (assignedTo) {
      const userMatch = await pool.query(
        'SELECT role FROM copc_schema.users WHERE user_id = $1 LIMIT 1;',
        [assignedTo]
      );
      targetRole = userMatch.rows[0]?.role || null;
    }

    // Restriction: COPC Coordinator cannot request directly from Faculty
    if (req.user?.role === 'COPC Coordinator' && targetRole === 'Faculty') {
      return res.status(403).json({
        error: 'COPC Coordinator cannot send requests directly to Faculty. Please request through the Program Head or Office Representative.',
      });
    }

    const result = await pool.query(
      `INSERT INTO copc_schema.document_requests
        (requirement_id, record_id, document_name, requested_by, assigned_to, assigned_to_name, request_message, due_date, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Open')
       RETURNING *;`,
      [
        requirementId,
        recordId,
        documentName || null,
        requestedBy,
        assignedTo,
        assignedToName || null,
        requestMessage || null,
        dueDate,
      ]
    );

    const created = result.rows[0];

    if (assignedTo) {
      await pool.query(
        `INSERT INTO copc_schema.notifications (user_id, title, message, notification_type, related_request_id)
         VALUES ($1, $2, $3, 'Document Request', $4);`,
        [
          assignedTo,
          'New Document Request',
          `You have a new document request: ${documentName || 'COPC Requirement'}.`,
          created.request_id,
        ]
      );
    }

    await pool.query(
      `INSERT INTO copc_schema.activity_logs (user_id, action, description)
       VALUES ($1, $2, $3);`,
      [requestedBy, 'sent a document request', documentName || 'Document Request']
    );

    res.status(201).json({ message: 'Document request created successfully', request: created });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while creating document request.' });
  }
};

/**
 * PATCH /api/requests/:id/status
 * Update a document request status.
 */
const updateRequestStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!VALID_REQUEST_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Invalid request status. Allowed: ${VALID_REQUEST_STATUSES.join(', ')}`,
      });
    }

    const result = await pool.query(
      `UPDATE copc_schema.document_requests
       SET status = $1, updated_at = CURRENT_TIMESTAMP
       WHERE request_id = $2
       RETURNING *;`,
      [status, req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Request not found.' });
    }
    res.json({ message: 'Request status updated', request: result.rows[0] });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while updating request status.' });
  }
};

module.exports = {
  getAllRequests,
  getRequestById,
  createRequest,
  updateRequestStatus,
};
