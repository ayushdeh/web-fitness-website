// A stand-in for @neondatabase/serverless's `neon()` backed by PGlite: real Postgres, in process.
// It mirrors the three things src/lib/store.ts uses: the tagged template (a lazy thenable),
// `.transaction([...])` and `.query(text, params)`.

let dbPromise;
function db() {
  dbPromise ??= import("@electric-sql/pglite").then((m) => new m.PGlite());
  return dbPromise;
}

// Neon's client sends arrays as Postgres array literals, as node-postgres does. Do the same here.
function literal(value) {
  if (value === null || value === undefined) return "NULL";
  if (Array.isArray(value)) return `{${value.map(literal).join(",")}}`;
  return `"${String(value).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function prepare(value) {
  if (Array.isArray(value)) return `{${value.map(literal).join(",")}}`;
  if (value instanceof Date) return value.toISOString();
  return value;
}

function neon() {
  const sql = (strings, ...values) => {
    let text = strings[0];
    values.forEach((_, i) => (text += `$${i + 1}${strings[i + 1]}`));
    const params = values.map(prepare);
    let promise;
    const run = () => (promise ??= db().then((d) => d.query(text, params)).then((result) => result.rows));
    return { text, params, then: (ok, fail) => run().then(ok, fail), catch: (fail) => run().catch(fail) };
  };
  sql.transaction = async (queries) => {
    const d = await db();
    return d.transaction(async (tx) => {
      const out = [];
      for (const query of queries) out.push((await tx.query(query.text, query.params)).rows);
      return out;
    });
  };
  sql.query = async (text, params = []) => (await (await db()).query(text, params.map(prepare))).rows;
  return sql;
}

module.exports = { neon };
