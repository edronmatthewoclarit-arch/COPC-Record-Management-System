const pool = require('../db');

/**
 * GET /api/requirements
 * List all COPC requirements with record counts and approved counts.
 */
const getAllRequirements = async (_req, res) => {
  try {
    const query = `
      SELECT
        r.requirement_id,
        r.requirement_name,
        r.description,
        r.category,
        r.is_required,
        r.is_active,
        r.created_at,
        COUNT(DISTINCT rr.record_id)::INT AS record_count,
        COUNT(DISTINCT CASE WHEN d.status = 'Approved' THEN rr.record_id END)::INT AS approved_count
      FROM copc_schema.requirements r
      LEFT JOIN copc_schema.requirement_records rr
        ON rr.requirement_id = r.requirement_id
      LEFT JOIN LATERAL (
        SELECT status
        FROM copc_schema.documents doc
        WHERE doc.record_id = rr.record_id
        ORDER BY doc.version_number DESC
        LIMIT 1
      ) d ON TRUE
      GROUP BY r.requirement_id
      ORDER BY r.requirement_id ASC;
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching requirements.' });
  }
};

/**
 * GET /api/requirements/:id
 * Fetch a single requirement with its required records and latest document status.
 */
const getRequirementById = async (req, res) => {
  try {
    const { id } = req.params;
    const reqResult = await pool.query(
      'SELECT * FROM copc_schema.requirements WHERE requirement_id = $1;',
      [id]
    );

    if (reqResult.rows.length === 0) {
      return res.status(404).json({ error: 'Requirement not found.' });
    }

    const recordsResult = await pool.query(
      `SELECT
        rr.record_id,
        rr.requirement_id,
        rr.record_name,
        rr.description,
        rr.target_count,
        rr.created_at,
        d.document_id,
        d.file_name,
        d.file_size_bytes,
        d.version_number,
        COALESCE(d.status, 'Requested') AS status,
        d.uploaded_at,
        u.name AS uploader_name,
        u.role AS uploader_role
      FROM copc_schema.requirement_records rr
      LEFT JOIN LATERAL (
        SELECT *
        FROM copc_schema.documents doc
        WHERE doc.record_id = rr.record_id
        ORDER BY doc.version_number DESC
        LIMIT 1
      ) d ON TRUE
      LEFT JOIN copc_schema.users u ON u.user_id = d.uploaded_by
      WHERE rr.requirement_id = $1
      ORDER BY rr.record_id ASC;`,
      [id]
    );

    res.json({
      ...reqResult.rows[0],
      records: recordsResult.rows,
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching requirement details.' });
  }
};

/**
 * POST /api/requirements
 * Create a new COPC requirement.
 */
const createRequirement = async (req, res) => {
  try {
    const requirementName = (req.body.requirement_name || req.body.name || '').trim();
    const category = (req.body.category || '').trim();
    const description = (req.body.description || '').trim();
    const isRequired = req.body.is_required !== undefined ? Boolean(req.body.is_required) : true;

    if (!requirementName || !category) {
      return res.status(400).json({ error: 'Requirement name and category are required.' });
    }

    const existing = await pool.query(
      'SELECT requirement_id FROM copc_schema.requirements WHERE LOWER(requirement_name) = LOWER($1);',
      [requirementName]
    );
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'A requirement with this name already exists.' });
    }

    const result = await pool.query(
      `INSERT INTO copc_schema.requirements (requirement_name, description, category, is_required)
       VALUES ($1, $2, $3, $4)
       RETURNING *;`,
      [requirementName, description || null, category, isRequired]
    );

    res.status(201).json({
      message: 'Requirement created successfully',
      requirement: result.rows[0],
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while creating requirement.' });
  }
};

/**
 * POST /api/requirements/:id/records
 * Add a required record under a COPC requirement.
 */
const createRequirementRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const recordName = (req.body.record_name || req.body.name || '').trim();
    const description = (req.body.description || '').trim();
    const targetCount = Number(req.body.target_count) || 1;

    if (!recordName) {
      return res.status(400).json({ error: 'Record name is required.' });
    }

    const result = await pool.query(
      `INSERT INTO copc_schema.requirement_records (requirement_id, record_name, description, target_count)
       VALUES ($1, $2, $3, $4)
       RETURNING *;`,
      [id, recordName, description || null, targetCount]
    );

    res.status(201).json({
      message: 'Required record added successfully',
      record: result.rows[0],
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while adding required record.' });
  }
};

module.exports = {
  getAllRequirements,
  getRequirementById,
  createRequirement,
  createRequirementRecord,
};
