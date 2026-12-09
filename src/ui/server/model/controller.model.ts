import { Request, Response } from 'express';

export interface Controller {}

export interface ControllerFactory {
    getController(controllerName: string): unknown;
}

export interface VersionRootController extends Controller {
    getAPIDefinition(res: Response): Promise<void>;
}

export interface TokensController extends Controller {
    postTokens(req: Request, res: Response): Promise<void>;
}

export interface InstitutesController extends Controller {
    getInstitutes(req: Request, res: Response): Promise<void>;
}

export interface ClientDashboardController extends Controller {
    getDashboardInfo(req: Request, res: Response): Promise<void>;
}

export interface ZomoPlanFilesController extends Controller {
    getZomoPlanFileInfo(req: Request, res: Response): Promise<void>;
    downloadZomoPlanFile(req: Request, res: Response): Promise<void>;
}

export interface NRLsController extends Controller {
    getNRLs(req: Request, res: Response): Promise<void>;
}

export interface OrdersController extends Controller {
    getOrders(req: Request, res: Response): Promise<void>;
    getSamplesWithResults(req: Request, res: Response): Promise<void>;
    createSampleSheetLink(req: Request, res: Response): Promise<void>;
    getSampleSheet(linkName: string, req: Request, res: Response): Promise<void>;
    postResults(req: Request, res: Response): Promise<void>;
    deleteOrders(req: Request, res: Response): Promise<void>;
}

export interface UsersController extends Controller {
    putResetPasswordRequest(req: Request, res: Response): Promise<void>;
    patchResetPassword(
        token: string,
        req: Request,
        res: Response
    ): Promise<void>;
    postRegistration(req: Request, res: Response): void;
    patchVerification(token: string, res: Response): Promise<void>;
    patchActivation(token: string, res: Response): Promise<void>;
    postLogin(req: Request, res: Response): Promise<void>;
    patchConsent(req: Request, res: Response): Promise<void>;
    patchEmailNotificationSettings(req: Request, res: Response): Promise<void>;
}

export interface SystemInfoController extends Controller {
    getSystemInfo(res: Response): Promise<void>;
}

export interface KeycloakAuthController extends Controller {
    getLogin(req: Request, res: Response): Promise<void>;
    getCallback(req: Request, res: Response): Promise<void>;
    getMe(req: Request, res: Response): Promise<void>;
    postLogout(req: Request, res: Response): Promise<void>;
}

export interface KeycloakAdminController extends Controller {
    getPendingActors(req: Request, res: Response): Promise<void>;
    postEnableActor(req: Request, res: Response): Promise<void>;
    postDisableActor(req: Request, res: Response): Promise<void>;
}

export interface SamplesController extends Controller {
    putValidated(req: Request, res: Response): Promise<void>;
    postSubmitted(req: Request, res: Response): Promise<void>;
    putSamples(req: Request, res: Response): Promise<void>;
}
