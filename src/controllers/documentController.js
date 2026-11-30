const pool = require('../db');

const VALID_DECISIONS = ['Approved', 'For Revision', 'Rejected'];

/**
 * GET /api/documents
 * List all uploaded documents joined with requirement, record, and uploader details.
 */
const getAllRecords = async (_req, res) => {
  try {
    const query = `
      SELECT
        d.document_id,
        d.record_id,
        d.uploaded_by,
        d.previous_version_id,
        d.file_name,
        d.file_path,
        d.file_type,
        d.file_size_bytes,
        d.version_number,
        d.status,
        d.uploaded_at,
        rr.record_name,
        r.requirement_id,
        r.requirement_name,
        r.category,
        r.program_id,
        COALESCE(p.program_name, u.program_name, 'Bachelor of Science in Information Technology') AS program_name,
        u.name AS uploader_name,
        u.role AS uploader_role,
        rev.comments AS latest_remark
      FROM copc_schema.documents d
      JOIN copc_schema.requirement_records rr ON rr.record_id = d.record_id
      JOIN copc_schema.requirements r ON r.requirement_id = rr.requirement_id
      LEFT JOIN copc_schema.programs p ON p.program_id = r.program_id
      JOIN copc_schema.users u ON u.user_id = d.uploaded_by
      LEFT JOIN LATERAL (
        SELECT comments
        FROM copc_schema.document_reviews dr
        WHERE dr.document_id = d.document_id
        ORDER BY dr.reviewed_at DESC
        LIMIT 1
      ) rev ON TRUE
      ORDER BY d.uploaded_at DESC;
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while fetching documents.' });
  }
};

/**
 * POST /api/documents/upload
 * Upload a document file for a requirement record.
 * If record_id is omitted, resolves or creates the requirement + record from requirement/document_name.
 */
const uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Please upload a valid document file.' });
    }

    let recordId = req.body.record_id;
    const uploadedBy = req.user?.user_id || req.body.uploaded_by;
    const uploaderRole = req.user?.role || req.body.role || 'Faculty';
    const documentName = (req.body.document_name || req.body.record || req.file.originalname).trim();
    const requirementName = (req.body.requirement || 'Other Requirements').trim();
    const programName = (req.body.program || req.body.program_name || '').trim();
    let programId = req.body.program_id || null;
    const notes = (req.body.notes || '').trim();

    if (!uploadedBy) {
      return res.status(400).json({ error: 'uploaded_by is required.' });
    }

    if (!programId && programName) {
      const progRow = await pool.query(
        'SELECT program_id FROM copc_schema.programs WHERE LOWER(program_name) = LOWER($1) LIMIT 1;',
        [programName]
      );
      if (progRow.rows.length > 0) {
        programId = progRow.rows[0].program_id;
      }
    }

    if (!recordId) {
      let reqRow = await pool.query(
        'SELECT requirement_id FROM copc_schema.requirements WHERE LOWER(requirement_name) = LOWER($1) LIMIT 1;',
        [requirementName]
      );
      let requirementId;
      if (reqRow.rows.length > 0) {
        requirementId = reqRow.rows[0].requirement_id;
      } else {
        const insertedReq = await pool.query(
          `INSERT INTO copc_schema.requirements (requirement_name, category, program_id)
           VALUES ($1, $2, $3)
           RETURNING requirement_id;`,
          [requirementName, 'Other', programId]
        );
        requirementId = insertedReq.rows[0].requirement_id;
      }

      const recRow = await pool.query(
        `SELECT record_id FROM copc_schema.requirement_records
         WHERE requirement_id = $1 AND LOWER(record_name) = LOWER($2) LIMIT 1;`,
        [requirementId, documentName]
      );
      if (recRow.rows.length > 0) {
        recordId = recRow.rows[0].record_id;
      } else {
        const insertedRec = await pool.query(
          `INSERT INTO copc_schema.requirement_records (requirement_id, record_name)
           VALUES ($1, $2)
           RETURNING record_id;`,
          [requirementId, documentName]
        );
        recordId = insertedRec.rows[0].record_id;
      }
    }

    let versionNumber = Number(req.body.version_number);
    let previousVersionId = req.body.previous_version_id || null;

    if (!versionNumber) {
      const latestResult = await pool.query(
        `SELECT document_id, version_number
         FROM copc_schema.documents
         WHERE record_id = $1
         ORDER BY version_number DESC
         LIMIT 1;`,
        [recordId]
      );
      if (latestResult.rows.length > 0) {
        versionNumber = latestResult.rows[0].version_number + 1;
        previousVersionId = previousVersionId || latestResult.rows[0].document_id;
      } else {
        versionNumber = 1;
      }
    }

    const normalizedPath = req.file.path.replace(/\\/g, '/');
    const safeFileType = (req.file.mimetype || 'application/octet-stream').slice(0, 50);
    const query = `
      INSERT INTO copc_schema.documents
      (record_id, uploaded_by, previous_version_id, document_name, notes, file_name, file_path, file_type, file_size_bytes, version_number, status)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *;
    `;
    const values = [
      recordId,
      uploadedBy,
      previousVersionId,
      documentName,
      notes || null,
      req.file.originalname,
      normalizedPath,
      safeFileType,
      req.file.size,
      versionNumber,
      'For Review',
    ];

    const result = await pool.query(query, values);
    const createdDoc = result.rows[0];

    try {
      await pool.query(
        `INSERT INTO copc_schema.activity_logs (user_id, action, description, related_document_id)
         VALUES ($1, $2, $3, $4);`,
        [
          uploadedBy,
          versionNumber > 1 ? 'uploaded a revised document' : 'uploaded a document',
          documentName,
          createdDoc.document_id,
        ]
      );

      // Automatically notify Program Head (for Faculty uploads) and COPC Coordinator
      const notifyRoles =
        uploaderRole === 'Faculty'
          ? ['Program Head', 'COPC Coordinator']
          : ['COPC Coordinator'];
      const recipients = await pool.query(
        `SELECT user_id FROM copc_schema.users
         WHERE role = ANY($1) AND account_status = 'Active' AND user_id <> $2;`,
        [notifyRoles, uploadedBy]
      );

      for (const recipient of recipients.rows) {
        await pool.query(
          `INSERT INTO copc_schema.notifications
            (user_id, title, message, notification_type, related_document_id)
           VALUES ($1, $2, $3, 'New Submission', $4);`,
          [
            recipient.user_id,
            versionNumber > 1 ? 'Revised Document Submitted' : 'New Document Submission',
            `${req.user?.name || 'A user'} uploaded ${documentName} (v${versionNumber}).`,
            createdDoc.document_id,
          ]
        );
      }
    } catch (sideEffectErr) {
      console.warn('Upload post-processing warning:', sideEffectErr.message);
    }

    res.status(201).json({ message: 'Document uploaded successfully', document: createdDoc });
  } catch (err) {
    console.error('Upload error:', err.message);
    res.status(500).json({ error: err.message || 'Server error while uploading document.' });
  }
};

/**
 * PATCH /api/documents/:id/review (and alias /:id/status)
 * Record a review decision and update the document status.
 */
const reviewDocument = async (req, res) => {
  try {
    const documentId = req.params.id;
    const reviewerId = req.user?.user_id || req.body.reviewer_id;
    const rawDecision = req.body.decision || req.body.status;
    const decision = rawDecision === 'Revision' ? 'For Revision' : rawDecision;
    const comments = req.body.comments ?? req.body.remarks ?? null;

    if (!reviewerId) {
      return res.status(400).json({ error: 'reviewer_id is required.' });
    }

    if (!VALID_DECISIONS.includes(decision)) {
      return res.status(400).json({
        error: `Invalid decision status value. Allowed: ${VALID_DECISIONS.join(', ')}`,
      });
    }

    const docCheck = await pool.query(
      'SELECT document_id FROM copc_schema.documents WHERE document_id = $1;',
      [documentId]
    );
    if (docCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    const reviewQuery = `
      INSERT INTO copc_schema.document_reviews (document_id, reviewer_id, decision, comments)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
    `;
    const reviewResult = await pool.query(reviewQuery, [documentId, reviewerId, decision, comments]);

    const updateDocQuery = `
      UPDATE copc_schema.documents
      SET status = $1, updated_at = CURRENT_TIMESTAMP
      WHERE document_id = $2
      RETURNING *;
    `;
    const updatedDoc = await pool.query(updateDocQuery, [decision, documentId]);
    const docRow = updatedDoc.rows[0];

    // Log review activity and notify the document uploader
    await pool.query(
      `INSERT INTO copc_schema.activity_logs (user_id, action, description, related_document_id)
       VALUES ($1, $2, $3, $4);`,
      [
        reviewerId,
        decision === 'Approved' ? 'approved a document' : 'requested a revision',
        docRow.document_name || docRow.file_name,
        docRow.document_id,
      ]
    );

    if (docRow.uploaded_by && docRow.uploaded_by !== reviewerId) {
      const notifType = decision === 'Approved' ? 'Document Approval' : 'Revision Request';
      const notifTitle = decision === 'Approved' ? 'Document Approved' : 'Revision Requested';
      const notifMsg =
        decision === 'Approved'
          ? `Your document "${docRow.document_name || docRow.file_name}" has been approved.`
          : `Revision requested for "${docRow.document_name || docRow.file_name}": ${comments || 'Please review and resubmit.'}`;
      await pool.query(
        `INSERT INTO copc_schema.notifications
          (user_id, title, message, notification_type, related_document_id)
         VALUES ($1, $2, $3, $4, $5);`,
        [docRow.uploaded_by, notifTitle, notifMsg, notifType, docRow.document_id]
      );
    }

    res.json({
      message: `Document status successfully updated to ${decision}`,
      document: docRow,
      review: reviewResult.rows[0],
    });
  } catch (err) {
    console.error(err.message);
    res.status(500).json({ error: 'Server error while reviewing document.' });
  }
};

module.exports = { getAllRecords, uploadDocument, reviewDocument };
