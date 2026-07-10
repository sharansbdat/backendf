const { Client } = require('pg');
const pool = require('./src/config/db');
const bcrypt = require('bcryptjs');

async function ensureDatabaseExists() {
    const connectionString = process.env.DATABASE_URL || 'postgresql://postgres:admin123@localhost:5432/sidcms';
    // Replace database name in the connection string with 'postgres'
    const pgConnectionString = connectionString.replace(/\/([a-zA-Z0-9_-]+)(?:\?.*)?$/, '/postgres');
    const client = new Client({ connectionString: pgConnectionString });
    
    try {
        await client.connect();
        const res = await client.query("SELECT 1 FROM pg_database WHERE datname='sidcms'");
        if (res.rows.length === 0) {
            console.log('📦 Database "sidcms" not found. Creating database...');
            await client.query('CREATE DATABASE sidcms');
            console.log('✅ Database "sidcms" created successfully');
        } else {
            console.log('✅ Database "sidcms" already exists');
        }
    } catch (err) {
        console.error('⚠️ Error checking/creating database:', err.message);
    } finally {
        try {
            await client.end();
        } catch (e) {}
    }
}

async function createTables() {
    try {
        await ensureDatabaseExists();
        console.log('📋 Creating database tables...');

        // Create schools table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS schools (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                code VARCHAR(50) UNIQUE NOT NULL,
                address TEXT,
                phone VARCHAR(20),
                email VARCHAR(255),
                logo_url TEXT,
                logo_public_id TEXT,
                status VARCHAR(20) DEFAULT 'active',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Schools table created');

        // Create admins table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS admins (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                role VARCHAR(50) DEFAULT 'admin',
                school_id INTEGER REFERENCES schools(id) ON DELETE SET NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Admins table created');

        // Create students table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS students (
                id SERIAL PRIMARY KEY,
                school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                roll_no VARCHAR(50) NOT NULL,
                class VARCHAR(50) NOT NULL,
                section VARCHAR(10) DEFAULT 'A',
                father_name VARCHAR(255),
                mother_name VARCHAR(255),
                gender VARCHAR(20),
                dob DATE,
                email VARCHAR(255),
                phone VARCHAR(20),
                address TEXT,
                blood_group VARCHAR(10),
                photo_url TEXT,
                photo_public_id TEXT,
                student_id VARCHAR(50),
                enrollment_year VARCHAR(10),
                created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(roll_no, school_id)
            )
        `);
        console.log('✅ Students table created');

        // Create classes table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS classes (
                id SERIAL PRIMARY KEY,
                class_name VARCHAR(100) NOT NULL,
                class_teacher VARCHAR(255),
                room_number VARCHAR(50),
                academic_year VARCHAR(20) NOT NULL,
                description TEXT,
                sections TEXT[] DEFAULT '{A,B}',
                school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
                created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(class_name, academic_year, school_id)
            )
        `);
        console.log('✅ Classes table created');

        // Create staff sequence
        await pool.query(`
            CREATE SEQUENCE IF NOT EXISTS staff_emp_id_seq;
        `);

        // Create staff table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS staff (
                id SERIAL PRIMARY KEY,
                school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                emp_id VARCHAR(50) UNIQUE NOT NULL DEFAULT 'EMP-' || LPAD(nextval('staff_emp_id_seq')::TEXT, 5, '0'),
                type VARCHAR(50) NOT NULL,
                department VARCHAR(100),
                subject VARCHAR(100),
                phone VARCHAR(20),
                email VARCHAR(255),
                address TEXT,
                doj DATE,
                photo_url VARCHAR(255),
                photo_public_id VARCHAR(255),
                created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);
        console.log('✅ Staff table created');

        // Create forms table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS forms (
                id SERIAL PRIMARY KEY,
                form_id VARCHAR(100) UNIQUE NOT NULL,
                name VARCHAR(255) NOT NULL,
                description TEXT,
                has_photo BOOLEAN DEFAULT FALSE,
                field_data JSONB,
                status VARCHAR(50) DEFAULT 'Active',
                school_id INTEGER REFERENCES schools(id) ON DELETE CASCADE,
                created_by INTEGER REFERENCES admins(id) ON DELETE SET NULL,
                created_at TIMESTAMPTZ DEFAULT NOW(),
                updated_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ Forms table created');

        // Create form_submissions table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS form_submissions (
                id SERIAL PRIMARY KEY,
                form_id VARCHAR(100) REFERENCES forms(form_id) ON DELETE CASCADE,
                submission_data JSONB,
                photo_data TEXT,
                submitted_at TIMESTAMPTZ DEFAULT NOW()
            )
        `);
        console.log('✅ Form submissions table created');

        // Insert default school if not exists
        const schoolCheck = await pool.query(`SELECT * FROM schools WHERE id = 1`);
        if (schoolCheck.rows.length === 0) {
            await pool.query(`
                INSERT INTO schools (id, name, code, address, phone, email)
                VALUES (1, 'ABC School', 'ABC001', '123 Main Street, City', '+1234567890', 'admin@abcschool.com')
            `);
            console.log('✅ Default school created');
        }

        // Sync school ID sequence so SERIAL starts at 2
        await pool.query(`
            SELECT setval(pg_get_serial_sequence('schools', 'id'), COALESCE(MAX(id), 1)) FROM schools;
        `);

        // Insert default admin if not exists
        const adminCheck = await pool.query(`SELECT * FROM admins WHERE email = 'admin@abcschool.com'`);
        if (adminCheck.rows.length === 0) {
            const hashedAdminPass = await bcrypt.hash('admin123', 10);
            await pool.query(`
                INSERT INTO admins (name, email, password, role, school_id)
                VALUES ('Admin User', 'admin@abcschool.com', $1, 'admin', 1)
            `, [hashedAdminPass]);
            console.log('✅ Default admin created');
        }

        // Insert default Super Admin if not exists
        const superAdminCheck = await pool.query(`SELECT * FROM admins WHERE email = 'admin@sidcms.com'`);
        if (superAdminCheck.rows.length === 0) {
            const hashedSuperAdminPass = await bcrypt.hash('admin123', 10);
            await pool.query(`
                INSERT INTO admins (name, email, password, role, school_id)
                VALUES ('Super Admin', 'admin@sidcms.com', $1, 'super', NULL)
            `, [hashedSuperAdminPass]);
            console.log('✅ Default Super Admin created');
        }

        // Insert default staff user if not exists
        const staffUserCheck = await pool.query(`SELECT * FROM admins WHERE email = 'staff@school.com'`);
        if (staffUserCheck.rows.length === 0) {
            const hashedStaffPass = await bcrypt.hash('staff@123', 10);
            await pool.query(`
                INSERT INTO admins (name, email, password, role, school_id)
                VALUES ('School Staff', 'staff@school.com', $1, 'staff', 1)
            `, [hashedStaffPass]);
            console.log('✅ Default staff user created in admins table');
        }

        console.log('\n🎉 All tables created successfully!');
        console.log('🔑 Admin login: admin@abcschool.com / admin123');
        console.log('🔑 Staff login: staff@school.com / staff@123');
        console.log('🔑 Super Admin login: admin@sidcms.com / admin123');
        
        process.exit(0);
    } catch (error) {
        console.error('❌ Error creating tables:', error);
        process.exit(1);
    }
}

createTables();