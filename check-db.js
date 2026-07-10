const pool = require('./src/config/db');

async function checkDatabase() {
  try {
    console.log('Checking database...');

    const schools = await pool.query('SELECT * FROM schools');
    console.log('Schools:', schools.rows);

    const students = await pool.query('SELECT COUNT(*) FROM students');
    console.log('Total students:', students.rows[0].count);

    const feeData = await pool.query(`
      SELECT id, name, "feeTotal", "amountPaid", outstanding, status 
      FROM students 
      LIMIT 5
    `);
    console.log('Sample students with fee data:');
    console.table(feeData.rows);

    process.exit(0);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}

checkDatabase();
