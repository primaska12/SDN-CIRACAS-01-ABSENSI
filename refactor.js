import fs from 'fs';

let code = fs.readFileSync('server.ts', 'utf-8');

// Replace better-sqlite3 with pg
code = code.replace('import Database from "better-sqlite3";', `import pkg from 'pg';
const { Pool } = pkg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/absensi'
});

const db = {
  prepare: (sql) => {
    let paramIndex = 1;
    let pgSql = sql.replace(/\\?/g, () => \`$\${paramIndex++}\`);
    
    // Fix SQLite specific syntax for PostgreSQL
    pgSql = pgSql.replace(/AUTOINCREMENT/g, 'SERIAL');
    pgSql = pgSql.replace(/DATETIME DEFAULT CURRENT_TIMESTAMP/g, 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
    pgSql = pgSql.replace(/strftime\\('%m', (.*?)\\)/g, 'EXTRACT(MONTH FROM $1)');
    pgSql = pgSql.replace(/strftime\\('%Y', (.*?)\\)/g, 'EXTRACT(YEAR FROM $1)');
    pgSql = pgSql.replace(/INSERT OR REPLACE INTO/g, 'INSERT INTO'); // Simplified, might need ON CONFLICT
    
    return {
      all: async (...params) => {
        const res = await pool.query(pgSql, params);
        return res.rows;
      },
      get: async (...params) => {
        const res = await pool.query(pgSql, params);
        return res.rows[0];
      },
      run: async (...params) => {
        let runSql = pgSql;
        if (runSql.trim().toUpperCase().startsWith('INSERT') && !runSql.includes('RETURNING')) {
          runSql += ' RETURNING *';
        }
        const res = await pool.query(runSql, params);
        let lastInsertRowid = null;
        if (res.rows.length > 0) {
          const firstRow = res.rows[0];
          const keys = Object.keys(firstRow);
          if (keys.length > 0) {
            lastInsertRowid = firstRow[keys[0]];
          }
        }
        return { changes: res.rowCount, lastInsertRowid };
      }
    };
  },
  exec: async (sql) => {
    let pgSql = sql.replace(/AUTOINCREMENT/g, 'SERIAL');
    pgSql = pgSql.replace(/DATETIME DEFAULT CURRENT_TIMESTAMP/g, 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
    await pool.query(pgSql);
  },
  transaction: (fn) => {
    return async (...args) => {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const result = await fn(...args);
        await client.query('COMMIT');
        return result;
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    };
  }
};`);

code = code.replace('const db = new Database("absensi.db");', '');

// We need to make all route handlers async
code = code.replace(/app\.(get|post|put|delete)\("(.*?)", \((req, res)\) => {/g, 'app.$1("$2", async (req, res) => {');

// We need to add await to db.prepare().all/get/run
// This regex handles db.prepare(...).all(...)
code = code.replace(/db\.prepare\((.*?)\)\.(all|get|run)\((.*?)\)/g, 'await db.prepare($1).$2($3)');

// Handle cases without arguments: db.prepare(...).all()
code = code.replace(/db\.prepare\((.*?)\)\.(all|get|run)\(\)/g, 'await db.prepare($1).$2()');

// Handle cases where db.prepare is assigned to a variable
// const stmt = db.prepare(...)
// stmt.run(...) -> await stmt.run(...)
code = code.replace(/stmt\.run\(/g, 'await stmt.run(');
code = code.replace(/stmtUpdate\.run\(/g, 'await stmtUpdate.run(');
code = code.replace(/stmtInsert\.run\(/g, 'await stmtInsert.run(');
code = code.replace(/stmtUpdateStatus\.run\(/g, 'await stmtUpdateStatus.run(');

// Add await to db.exec
code = code.replace(/db\.exec\(/g, 'await db.exec(');

// Add await to transaction calls
code = code.replace(/const id = transaction\(\);/g, 'const id = await transaction();');
code = code.replace(/transaction\((.*?)\);/g, 'await transaction($1);');

// Wrap initialization in an async function
code = code.replace(/\/\/ Initialize Database([\s\S]*?)\/\/ Seed initial data if empty/m, `// Initialize Database
async function initDB() {
$1
// Seed initial data if empty`);

// Close initDB function before app.listen
code = code.replace(/app\.listen\(/, `}
initDB().catch(console.error);

app.listen(`);

fs.writeFileSync('server.ts', code);
console.log('Refactored server.ts');
