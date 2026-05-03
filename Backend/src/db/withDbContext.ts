import { pool } from './pool.js';

export async function withDbContext<T>(
  params: {
    personId: string;
  },
  fn: (client: any) => Promise<T>
): Promise<T> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // SET LOCAL doesn't support parameterized queries, so we use quote_literal for safety
    await client.query(
      `SET LOCAL app.current_person_id = '${params.personId.replace(/'/g, "''")}'`
    );

    const result = await fn(client);

    await client.query('COMMIT');
    return result;

  } catch (err) {
    await client.query('ROLLBACK');
    throw err;

  } finally {
    client.release();
  }
}
