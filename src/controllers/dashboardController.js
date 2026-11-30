const pool = require('../db');

/**
 * GET /api/copc/dashboard
 * Aggregated progress, recent activities, and document updates for COPC Coordinator.
 */
const getCoordinatorDashboard = async (_req, res) => {
  try {
    const reqCountResult = await pool.query(
      'SELECT COUNT(*)::INT AS total FROM copc_schema.requirements WHERE is_active = TRUE;'
    );
    const docStatsResult = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE status = 'Approved')::INT AS approved,
        COUNT(*) FILTER (WHERE status IN ('For Review', 'Requested'))::INT AS pending,
        COUNT(*) FILTER (WHERE status = 'For Revision')::INT AS for_revision,
        COUNT(*)::INT AS total_docs
      FROM copc_schema.documents;
    `);

    const activitiesResult = await pool.query(`
      SELECT
        COALESCE(u.name, 'System') AS name,
        al.action,
        COALESCE(u.role, 'System') || ' • ' || COALESCE(al.description, 'COPC') AS meta,
        TO_CHAR(al.created_at, 'HH12:MI AM') AS time,
        CASE
          WHEN al.action ILIKE '%upload%' THEN 'upload'
          WHEN al.action ILIKE '%revision%' THEN 'revision'
          WHEN al.action ILIKE '%approv%' THEN 'approval'
          ELSE 'request'
        END AS tone
      FROM copc_schema.activity_logs al
      LEFT JOIN copc_schema.users u ON u.user_id = al.user_id
      WHERE u.role IN ('COPC Coordinator', 'Office Representative', 'Dean')
         OR (u.role = 'Program Head' AND al.action NOT ILIKE '%Faculty%')
      ORDER BY al.created_at DESC
      LIMIT 8;
    `);

    const updatesResult = await pool.query(`
      SELECT
        u.name,
        CASE
          WHEN d.status = 'Approved' THEN 'approved a document'
          WHEN d.status = 'For Revision' THEN 'needs revision on ' || d.file_name
          ELSE 'uploaded ' || d.file_name
        END AS action,
        u.role || ' • ' || r.requirement_name AS meta,
        TO_CHAR(d.uploaded_at, 'HH12:MI AM') AS time,
        CASE
          WHEN d.status = 'Approved' THEN 'approval'
          WHEN d.status = 'For Revision' THEN 'revision'
          ELSE 'upload'
        END AS tone
      FROM copc_schema.documents d
      JOIN copc_schema.users u ON u.user_id = d.uploaded_by
      JOIN copc_schema.requirement_records rr ON rr.record_id = d.record_id
      JOIN copc_schema.requirements r ON r.requirement_id = rr.requirement_id
      WHERE u.role IN ('Program Head', 'Office Representative', 'Dean', 'COPC Coordinator')
      ORDER BY d.uploaded_at DESC
      LIMIT 8;
    `);

    let recentActivities = activitiesResult.rows;
    if (recentActivities.length === 0) {
      const fallbackResult = await pool.query(`
        SELECT
          'COPC Coordinator' AS name,
          'added a COPC requirement' AS action,
          category || ' • ' || requirement_name AS meta,
          TO_CHAR(created_at, 'HH12:MI AM') AS time,
          'request' AS tone
        FROM copc_schema.requirements
        ORDER BY created_at DESC
        LIMIT 8;
      `);
      recentActivities = fallbackResult.rows;
    }

    const totalRequirements = reqCountResult.rows[0]?.total || 0;
    const stats = docStatsResult.rows[0] || { approved: 0, pending: 0, for_revision: 0, total_docs: 0 };
    const completionPercentage = stats.total_docs > 0
      ? Math.round((stats.approved / stats.total_docs) * 100)
      : 0;

    res.json({
      progress: {
        completionPercentage,
        totalRequirements,
        approved: stats.approved,
        pending: stats.pending,
        forRevision: stats.for_revision,
      },
      recentActivities,
      documentUpdates: updatesResult.rows,
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while loading coordinator dashboard.' });
  }
};

/**
 * GET /api/program-head/dashboard
 * Summary metrics and action items for Program Head and submitter roles.
 */
const getProgramHeadDashboard = async (req, res) => {
  try {
    const userId = req.user?.user_id;
    const reqStats = await pool.query(
      `SELECT COUNT(*) FILTER (WHERE dr.status = 'Open')::INT AS pending_requests
       FROM copc_schema.document_requests dr
       JOIN copc_schema.users req_u ON req_u.user_id = dr.requested_by
       WHERE dr.assigned_to = $1 AND req_u.role = 'COPC Coordinator';`,
      [userId]
    );
    const docStats = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE d.status = 'For Review')::INT AS submitted,
        COUNT(*) FILTER (WHERE d.status = 'For Revision')::INT AS for_revision,
        COUNT(*) FILTER (WHERE d.status = 'Approved')::INT AS approved
      FROM copc_schema.documents d
      JOIN copc_schema.users u ON u.user_id = d.uploaded_by
      WHERE u.role IN ('Faculty', 'Program Head');
    `);

    const openRequests = await pool.query(
      `SELECT
        dr.request_id AS id,
        COALESCE(dr.document_name, r.requirement_name, 'Document Request') AS name,
        dr.status,
        dr.due_date
      FROM copc_schema.document_requests dr
      LEFT JOIN copc_schema.requirements r ON r.requirement_id = dr.requirement_id
      JOIN copc_schema.users req_u ON req_u.user_id = dr.requested_by
      WHERE dr.assigned_to = $1 AND req_u.role = 'COPC Coordinator' AND dr.status = 'Open'
      ORDER BY dr.created_at DESC
      LIMIT 5;`,
      [userId]
    );

    const phActivities = await pool.query(
      `SELECT
        COALESCE(u.name, 'System') AS name,
        al.action,
        COALESCE(u.role, 'Program Head') || ' • ' || COALESCE(al.description, 'Program') AS meta,
        TO_CHAR(al.created_at, 'HH12:MI AM') AS time,
        CASE
          WHEN al.action ILIKE '%upload%' THEN 'upload'
          WHEN al.action ILIKE '%revision%' THEN 'revision'
          WHEN al.action ILIKE '%approv%' THEN 'approval'
          ELSE 'request'
        END AS tone
      FROM copc_schema.activity_logs al
      LEFT JOIN copc_schema.users u ON u.user_id = al.user_id
      WHERE al.user_id = $1 OR u.role = 'Faculty'
      ORDER BY al.created_at DESC
      LIMIT 8;`,
      [userId]
    );

    const phDocUpdates = await pool.query(`
      SELECT
        u.name,
        CASE
          WHEN d.status = 'Approved' THEN 'approved a document'
          WHEN d.status = 'For Revision' THEN 'needs revision on ' || d.file_name
          ELSE 'uploaded ' || d.file_name
        END AS action,
        u.role || ' • ' || r.requirement_name AS meta,
        TO_CHAR(d.uploaded_at, 'HH12:MI AM') AS time,
        CASE
          WHEN d.status = 'Approved' THEN 'approval'
          WHEN d.status = 'For Revision' THEN 'revision'
          ELSE 'upload'
        END AS tone
      FROM copc_schema.documents d
      JOIN copc_schema.users u ON u.user_id = d.uploaded_by
      JOIN copc_schema.requirement_records rr ON rr.record_id = d.record_id
      JOIN copc_schema.requirements r ON r.requirement_id = rr.requirement_id
      WHERE u.role IN ('Faculty', 'Program Head')
      ORDER BY d.uploaded_at DESC
      LIMIT 8;
    `);

    res.json({
      stats: {
        pendingRequests: reqStats.rows[0]?.pending_requests || 0,
        submitted: docStats.rows[0]?.submitted || 0,
        forRevision: docStats.rows[0]?.for_revision || 0,
        approved: docStats.rows[0]?.approved || 0,
      },
      requestsRequiringAction: openRequests.rows,
      recentActivities: phActivities.rows,
      documentUpdates: phDocUpdates.rows,
      recentSubmissionActivity: phActivities.rows,
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while loading program head dashboard.' });
  }
};

module.exports = { getCoordinatorDashboard, getProgramHeadDashboard };
