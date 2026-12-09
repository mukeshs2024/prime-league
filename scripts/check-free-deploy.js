// Fail closed: never deploy an ephemeral SQLite database as production storage.
throw new Error('Free deployment blocked: complete and verify the Supabase PostgreSQL migration and reference-data restoration first.');
