# Database Migration Guide

## Prerequisites

1. Ensure your database is backed up
2. Make sure you're in the backend directory: `cd apps/backend`
3. Verify your DATABASE_URL is set in `.env`

## Step-by-Step Migration

### Step 1: Check Current Database Status

```bash
npx prisma migrate status
```

This shows which migrations have been applied.

### Step 2: Apply the Migration

**For Development:**
```bash
npx prisma migrate dev --name add_composite_indexes
```

**For Production/Staging:**
```bash
npx prisma migrate deploy
```

### Step 3: Verify Migration

```bash
# Check migration status again
npx prisma migrate status

# Verify indexes were created (PostgreSQL)
npx prisma db execute --stdin <<EOF
SELECT 
    tablename,
    indexname,
    indexdef
FROM pg_indexes
WHERE schemaname = 'public'
AND indexname LIKE '%_idx'
ORDER BY tablename, indexname;
EOF
```

### Step 4: Regenerate Prisma Client

```bash
npx prisma generate
```

### Step 5: Restart Your Application

```bash
# If using Docker
docker-compose restart backend worker

# If running locally
npm run build
npm start
```

## Rollback (If Needed)

If something goes wrong:

```bash
# See migration history
npx prisma migrate status

# Rollback is not directly supported, but you can:
# 1. Manually drop the indexes
npx prisma db execute --stdin <<EOF
DROP INDEX IF EXISTS "forms_tenantId_userId_deletedAt_idx";
DROP INDEX IF EXISTS "form_submissions_formId_status_submittedAt_idx";
DROP INDEX IF EXISTS "approvals_submissionId_status_idx";
EOF

# 2. Or restore from backup
```

## Verify Performance Improvement

After migration, you can check if indexes are being used:

```sql
-- Example query to check index usage
EXPLAIN ANALYZE 
SELECT * FROM forms 
WHERE "tenantId" = 'some-id' 
  AND "userId" = 'some-user-id' 
  AND "deletedAt" IS NULL;
```

Look for "Index Scan" in the output instead of "Seq Scan".

## Troubleshooting

### Error: "Migration already applied"
This is fine - the migration is already in your database.

### Error: "Database connection failed"
Check your DATABASE_URL in `.env` file.

### Error: "Index already exists"
The indexes might already be in your database. You can safely ignore this or drop and recreate them.

### Performance Issues After Migration
Indexes take up space and can slow down writes slightly. If you notice issues:
1. Check index usage with `pg_stat_user_indexes`
2. Consider dropping unused indexes
3. Run `ANALYZE` on affected tables

## Docker Environment

If you're using Docker Compose:

```bash
# Apply migration in running container
docker-compose exec backend npx prisma migrate deploy

# Or rebuild and restart
docker-compose down
docker-compose up -d --build
```

## CI/CD Integration

Add to your deployment pipeline:

```yaml
# Example GitHub Actions
- name: Run Database Migrations
  run: |
    cd apps/backend
    npx prisma migrate deploy
  env:
    DATABASE_URL: ${{ secrets.DATABASE_URL }}
```

## Expected Results

After successful migration, you should have 3 new indexes:
1. `forms_tenantId_userId_deletedAt_idx` on the `forms` table
2. `form_submissions_formId_status_submittedAt_idx` on the `form_submissions` table
3. `approvals_submissionId_status_idx` on the `approvals` table

These will improve query performance for:
- Fetching forms by tenant and user
- Filtering submissions by status and date
- Looking up approvals by submission and status
