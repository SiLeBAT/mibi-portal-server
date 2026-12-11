import ParseDefault, * as Parse from 'parse/node';
import { DataStore } from '../../model/data-store.model';
import { logger } from './../../../../aspects';
import { registerEntities } from './entities';
import { ensureUniqueIndexes, UniquenessAdapter } from './unique-indexes';

export interface ParseConnectionInfo {
    serverURL: string;
    appId: string;
    masterKey: string;
}

class ParseDataStore implements DataStore {
    constructor(parseConnectionInfo: ParseConnectionInfo) {
        const logString = `{ "serverURL":"${parseConnectionInfo.serverURL}" }`;

        ParseDefault.initialize(
            parseConnectionInfo.appId,
            undefined,
            parseConnectionInfo.masterKey
        );
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (ParseDefault as any).serverURL = parseConnectionInfo.serverURL;

        Parse.Schema.all()
            .then(() => {
                logger.info('Connected to Parse Server', logString);
                return;
            })
            .catch((error: Parse.Error) => {
                throw new Error(
                    `Unable to connect to Parse Server. ${logString} error=${error.message}`
                );
            });
    }
}

export async function createDataStore(
    parseConnectionInfo: ParseConnectionInfo,
    storageAdapter: UniquenessAdapter
): Promise<DataStore> {
    logger.info('Creating parse datastore');
    const dataStore = new ParseDataStore(parseConnectionInfo);
    registerEntities();
    await ensureUniqueIndexes(storageAdapter);
    return dataStore;
}
