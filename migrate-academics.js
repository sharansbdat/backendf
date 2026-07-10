// migrate-academics.js
// Run with: node migrate-academics.js
// Creates: grades, attendance, progress_remarks tables

require('dotenv').config();
const pool = require('./src/config/db');

async function migrate() {
  try {
    console.log('📋 Running academics migration...\n');

    // ── grades table ──────────────────────────────────────────────────────
    await pool.query(`
      CREATE TABLE IF NOT EXISTS grades (
        id SERIAL PRIMARY KEY,
        student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        class VARCHAR(50) NOT NULL,
        section VARCHAR(10) DEFAULT 'A',
        subject VARCHAR(100) NOT NULL,
        test_marks INTEGER DEFAULT 0,
        exam_marks INTEGER DEFAULT 0,
        total_marks INTEGER DEFAULT 0,
        percentage DECIMAL(5,2) DEFAULT 0,
        grade VARCHAR(5),
        academic_year VARCHAR(10) NOT NULL,
        school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
        created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(student_id, class, section, subject, academic_year)
      )
    `);
    console.log('✅ grades table ready');

    // ── attendance table ──────────────────────────────────────────────────
    await pool.query(`
      CREATE TABLE IF NOT EXISTS attendance (
        id SERIAL PRIMARY KEY,
        student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        class VARCHAR(50) NOT NULL,
        section VARCHAR(10) DEFAULT 'A',
        date DATE NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'present',
        reason TEXT,
        academic_year VARCHAR(10) NOT NULL,
        school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
        marked_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(student_id, date)
      )
    `);
    console.log('✅ attendance table ready');

    // ── progress_remarks table ─────────────────────────────────────────────
    await pool.query(`
      CREATE TABLE IF NOT EXISTS progress_remarks (
        id SERIAL PRIMARY KEY,
        student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
        academic_year VARCHAR(10) NOT NULL,
        remarks TEXT,
        class_teacher_sign VARCHAR(255),
        principal_sign VARCHAR(255),
        school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
        updated_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(student_id, academic_year)
      )
    `);
    console.log('✅ progress_remarks table ready');

    // ── Indexes for performance ────────────────────────────────────────────
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_grades_student ON grades(student_id);
      CREATE INDEX IF NOT EXISTS idx_grades_class_section ON grades(class, section, academic_year);
      CREATE INDEX IF NOT EXISTS idx_grades_school ON grades(school_id);

      CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id);
      CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
      CREATE INDEX IF NOT EXISTS idx_attendance_class_section ON attendance(class, section);
      CREATE INDEX IF NOT EXISTS idx_attendance_school ON attendance(school_id);

      CREATE INDEX IF NOT EXISTS idx_progress_remarks_student ON progress_remarks(student_id);
    `);
    console.log('✅ Indexes created');

    console.log('\n🎉 Academics migration completed successfully!');
    console.log('   Tables created: grades, attendance, progress_remarks');
    console.log('\n📡 Available API endpoints:');
    console.log('   GET    /api/grades               → List grades (filter by class/section/subject)');
    console.log('   POST   /api/grades               → Save single grade (upsert)');
    console.log('   POST   /api/grades/bulk          → Bulk save grades for class');
    console.log('   DELETE /api/grades/:id           → Delete grade');
    console.log('   GET    /api/attendance           → List attendance records');
    console.log('   GET    /api/attendance/summary   → Attendance summary per student');
    console.log('   POST   /api/attendance           → Mark single student attendance');
    console.log('   POST   /api/attendance/bulk      → Mark attendance for entire class');
    console.log('   DELETE /api/attendance/:id       → Delete attendance record');
    console.log('   GET    /api/progress/student/:id → Full progress card for student');
    console.log('   GET    /api/progress/class/:class→ Progress cards for entire class');
    console.log('   POST   /api/progress/remarks     → Save/update teacher remarks\n');

    process.exit(0);
  } catch (error) {
    console.error('❌ Migration failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

migrate();
