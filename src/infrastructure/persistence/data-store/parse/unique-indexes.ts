import { logger } from './../../../../aspects';
import { SCHEMA_FIELDS as USER_FIELDS } from './entities/user.entity';

/**
 * The part of Parse Server's storage adapter (Mongo or Postgres) used here.
 * `ensureUniqueness` is internal Parse API, so keep the surface minimal.
 */
export interface UniquenessAdapter {
    ensureUniqueness(
        className: string,
        schema: { fields: Record<string, { type: string }> },
        fieldNames: string[]
    ): Promise<unknown>;
}

// Parse schema definitions (mibi-schema.json) cannot express unique indexes,
// so they are created through the storage adapter of the embedded Parse
// Server. This works on both databases:
// - Postgres: unique index "users_unique_email" (NULLs are distinct).
// - Mongo: sparse unique index "email_1". On an existing database the old
//   "email_idx" conflicts with it; the error is logged and "email_idx" keeps
//   enforcing uniqueness.
// The index is case-sensitive, as it has always been.
//
// A failure is logged, not fatal. The copy script refuses duplicate emails up
// front, and the migration verifier checks that the index exists.
export async function ensureUniqueIndexes(
    adapter: UniquenessAdapter
): Promise<void> {
    logger.info('Ensuring unique index on users.email');
    try {
        await adapter.ensureUniqueness(
            USER_FIELDS.className,
            { fields: { [USER_FIELDS.email]: { type: 'String' } } },
            [USER_FIELDS.email]
        );
        logger.info('Unique index on users.email is in place');
    } catch (error) {
        logger.error('Unable to ensure unique index on users.email', error);
    }
}
