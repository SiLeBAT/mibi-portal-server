import { EmailNotificationSettings } from '../../../app/ports';
import {
    OrderDTO,
    ResultDataValueDTO,
    SampleDataDTO,
    SampleMetaDTO
} from './shared-dto.model';

interface ExcelFileInfo {
    data: string;
    fileName: string;
    type: string;
}

export interface RegistrationRequestResponseDTO {
    registerRequest: boolean;
    email: string;
}

export interface PasswordResetRequestResponseDTO {
    passwordResetRequest: boolean;
    email: string;
}

export interface PasswordResetResponseDTO {
    passwordReset: boolean;
}

export interface ActivationResponseDTO {
    activation: boolean;
    username: string;
}

export interface TokenRefreshConfirmationResponseDTO {
    refresh: boolean;
    token: string;
}

export interface PutSamplesXLSXResponseDTO extends ExcelFileInfo {}

export interface PutSamplesJSONResponseDTO {
    order: OrderDTO;
}

export interface PutValidatedResponseDTO {
    order: OrderDTO;
}

export interface PostSubmittedResponseDTO {
    order: OrderDTO;
}

interface ErrorDTO {
    code: number;
    message: string;
}

export interface DefaultServerErrorDTO extends ErrorDTO {}

export interface InvalidExcelVersionErrorDTO extends DefaultServerErrorDTO {
    version: string;
}

export interface InvalidInputErrorDTO extends DefaultServerErrorDTO {
    order: OrderDTO;
}

export interface AutoCorrectedInputErrorDTO extends DefaultServerErrorDTO {
    order: OrderDTO;
}

export interface FailedLoginErrorDTO extends ErrorDTO {
    waitTime?: number;
}

export interface TokenizedUserDTO {
    firstName: string;
    lastName: string;
    email: string;
    token: string;
    instituteId: string;
    dataSaveAgreed: boolean;
    dataSaveViewed: boolean;
    emailNotificationSettings: EmailNotificationSettings;
}

export interface UserConsentResponseDTO {
    dataSaveAgreed: boolean;
    dataSaveViewed: boolean;
}

export type UserEmailNotificationResponseDTO = EmailNotificationSettings;

export interface MeResponseDTO {
    sub: string;
    email: string;
    preferred_username: string;
    dataSaveAgreed: boolean;
    dataSaveViewed: boolean;
    emailNotificationSettings: EmailNotificationSettings;
}

export interface SystemInformationDTO {
    version: string;
    lastChange: string;
    supportContact: string;
    // Version of the client bundle deployed with this server. A tab that was
    // opened before a release still runs the old client; comparing its own
    // version against this one is how it detects that it has to reload. Empty
    // when no bundle is deployed (development), which disables the check.
    clientVersion: string;
    // Mirrors the server's keycloak.enabled flag so the SPA can pick the legacy
    // login form vs. the Keycloak SSO redirect at runtime, without a rebuild.
    keycloakEnabled: boolean;
}

export interface ZomoPlanFileCollectionDTO {
    zomoPlanFiles: ZomoPlanFileInfoDTO[];
}

export interface ZomoPlanFileInfoDTO {
    id: string;
    year: string;
}

export interface NRLCollectionDTO {
    nrls: NRLDTO[];
}
export interface NRLDTO {
    id: string;
    selector: string[];
    full_name: string;
    pathogen: string;
    standardProcedures: AnalysisProcedureDTO[];
    optionalProcedures: AnalysisProcedureDTO[];
}

interface AnalysisProcedureDTO {
    value: string;
    key: number;
}
export interface InstituteCollectionDTO {
    institutes: InstituteDTO[];
}
export interface InstituteDTO {
    id: string;
    short: string;
    name: string;
    addendum: string;
    city: string;
    zip: string;
    phone: string;
    fax: string;
    email: string[];
}

export interface OrderCollectionDTO {
    orders: OrderEntryDTO[];
}

export interface OrderEntryDTO {
    id: string;
    createdAt: Date;
    sampleCount: number;
    version: string;
    fileName: string;
    nrls: string[];
    pathogens: string[];
    sampleIds: string[];
    sampleIdsAVV: string[];
    results: string;
    // When BfR results last arrived for a sample of this order; null while no
    // results have arrived yet.
    lastResultsReceived: Date | null;
}

export type ResultDataDTO = Record<string, ResultDataValueDTO>;

export interface ResultDTO {
    id: string;
    position: number;
    resultData: ResultDataDTO;
}

export interface SampleWithResultsDTO {
    id: string;
    position: number;
    sampleData: SampleDataDTO;
    sampleMeta: SampleMetaDTO;
    results: ResultDTO[];
}

export interface SamplesWithResultsCollectionDTO {
    orderId: string;
    samples: SampleWithResultsDTO[];
}

// The Probenbegleitschein as answered by the createSampleSheetPdf cloud
// function: the PDF travels base64 encoded inside the JSON result.
export interface SampleSheetPdfDTO {
    fileName: string;
    type: string;
    data: string;
}

export interface OrderDeletionResultDTO {
    deletedOrderCount: number;
}

/** One Result row created by POST /v2/orders/results. */
export interface StoredResultDTO {
    objectId: string;
    sampleObjectId: string;
    position: number;
}

/** Counter of an order affected by an import, as shown in the order list. */
export interface StoredResultsOrderDTO {
    orderId: string;
    results: string;
}

export interface StoreResultsCollectionDTO {
    storedResultCount: number;
    orders: StoredResultsOrderDTO[];
    // Every row created, so a caller can report exactly what it inserted and
    // remove it again by objectId while the data is still hand-made.
    created: StoredResultDTO[];
}
