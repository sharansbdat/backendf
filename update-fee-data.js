const pool = require('./src/config/db');

async function updateFeeData() {
  try {
    console.log('Updating fee data...');

    const schoolResult = await pool.query('SELECT id FROM schools LIMIT 1');
    let schoolId = schoolResult.rows[0]?.id;

    if (!schoolId) {
      console.log('No school found. Creating one...');
      const insertSchool = await pool.query(`
        INSERT INTO schools (name, email, phone, address)
        VALUES ('ABC School', 'school@example.com', '+91 98765 43210', '123 Main Street')
        RETURNING id
      `);
      schoolId = insertSchool.rows[0].id;
      console.log('School created with ID:', schoolId);
    } else {
      console.log('Using school ID:', schoolId);
    }

    const result = await pool.query(`
      UPDATE students 
      SET 
        "feeTotal" = 30000,
        outstanding = 30000 - COALESCE("amountPaid", 0),
        status = CASE 
          WHEN (30000 - COALESCE("amountPaid", 0)) <= 0 THEN 'Paid'
          WHEN COALESCE("amountPaid", 0) > 0 THEN 'Partial'
          ELSE 'Pending'
        END
      WHERE "school_id" = $1 AND ("feeTotal" IS NULL OR "feeTotal" = 0)
    `, [schoolId]);

    console.log('Fee data updated for students');

    const verify = await pool.query(`
      SELECT id, name, "feeTotal", "amountPaid", outstanding, status 
      FROM students 
      LIMIT 5
    `);
    console.log('Updated student data:');
    console.table(verify.rows);

    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    console.error('Stack:', error.stack);
    process.exit(1);
  }
}

updateFeeData();
