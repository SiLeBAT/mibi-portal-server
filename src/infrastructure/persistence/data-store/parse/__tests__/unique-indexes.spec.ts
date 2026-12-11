import { logger } from '../../../../../aspects';
import { ensureUniqueIndexes, UniquenessAdapter } from '../unique-indexes';

jest.mock('../../../../../aspects', () => ({
    logger: {
        info: jest.fn(),
        error: jest.fn()
    }
}));

describe('ensureUniqueIndexes', () => {
    beforeEach(() => jest.clearAllMocks());

    it('makes users.email unique through the storage adapter', async () => {
        const adapter: UniquenessAdapter = {
            ensureUniqueness: jest.fn().mockResolvedValue(undefined)
        };

        await ensureUniqueIndexes(adapter);

        expect(adapter.ensureUniqueness).toHaveBeenCalledTimes(1);
        expect(adapter.ensureUniqueness).toHaveBeenCalledWith(
            'users',
            { fields: { email: { type: 'String' } } },
            ['email']
        );
    });

    it('logs a failure instead of failing the boot', async () => {
        const failure = new Error('duplicate value');
        const adapter: UniquenessAdapter = {
            ensureUniqueness: jest.fn().mockRejectedValue(failure)
        };

        await expect(ensureUniqueIndexes(adapter)).resolves.toBeUndefined();

        expect(logger.error).toHaveBeenCalledWith(
            expect.stringContaining('users.email'),
            failure
        );
    });
});
