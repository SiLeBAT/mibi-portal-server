import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { Request, Response } from 'express';
import { logger } from '../../../aspects';
import { OrdersController } from '../model/controller.model';
import { SERVER_ERROR_CODE } from '../model/enums';
import {
    RedirectedCreateOrderListRequestDTO,
    RedirectedCreateSampleSheetPdfRequestDTO,
    RedirectedDeleteOrdersRequestDTO,
    RedirectedGetSamplesWithResultsRequestDTO,
    RedirectedStoreResultsRequestDTO,
    StoreResultsRequestDTO
} from '../model/request.model';
import {
    DefaultServerErrorDTO,
    OrderCollectionDTO,
    OrderDeletionResultDTO,
    SampleSheetPdfDTO,
    SamplesWithResultsCollectionDTO,
    StoreResultsCollectionDTO
} from '../model/response.model';
import { MalformedRequestError } from '../model/domain.error';
import { AppServerConfiguration } from '../ports';
import { AbstractController, ParseSingleResponse } from './abstract.controller';
import {
    TokenPayload,
    TokenPort
} from '../../../app/authentication/model/token.model';
import { User, UserPort } from '../../../app/authentication/model/user.model';
import { getTokenFromHeader } from '../middleware/token-validator.middleware';
import '../middleware/session.augment';
import {
    SAMPLE_SHEET_LINK_VALIDITY_MS,
    SampleSheetLinkClaims,
    createSampleSheetLinkToken,
    isLinkName,
    isOrderId,
    sampleSheetCookieName,
    verifySampleSheetLinkToken
} from './sample-sheet-link';

// RFC 6266: a plain ASCII name for old clients plus the exact UTF-8 name.
function contentDisposition(type: string, fileName: string): string {
    const asciiName = fileName.replace(/[^\x20-\x7e]|["\\]/g, '_');
    const utf8Name = encodeURIComponent(fileName).replace(
        /['()*]/g,
        c => '%' + c.charCodeAt(0).toString(16).toUpperCase()
    );
    return `${type}; filename="${asciiName}"; filename*=UTF-8''${utf8Name}`;
}

export class DefaultOrdersController
    extends AbstractController
    implements OrdersController
{
    private redirectionTarget!: AxiosInstance;
    private jwtSecret: string;
    constructor(
        private tokenService: TokenPort,
        private userService: UserPort,
        configuration: AppServerConfiguration
    ) {
        super();
        this.jwtSecret = configuration.jwtSecret;
        this.redirectionTarget = axios.create({
            baseURL: configuration.parseAPI,
            headers: { 'X-Parse-Application-Id': configuration.appId }
        });
    }
    async getOrders(req: Request, res: Response) {
        await this.handleRequest(res, this.getOrders.name, async () => {
            const token = getTokenFromHeader(req);
            if (!token) {
                this.unauthorized(res, {
                    code: SERVER_ERROR_CODE.AUTHORIZATION_ERROR,
                    message: 'Not authenticated'
                });
                return;
            }
            const user: User = await this.getUserFromToken(token);

            const parseResponse = await this.redirectionTarget.post<
                ParseSingleResponse<OrderCollectionDTO>,
                AxiosResponse<ParseSingleResponse<OrderCollectionDTO>>,
                RedirectedCreateOrderListRequestDTO
            >('functions/createOrderList', {
                userEmail: user.email
            });

            this.ok(res, parseResponse.data.result);
        });
    }

    async getSamplesWithResults(req: Request, res: Response) {
        await this.handleRequest(
            res,
            this.getSamplesWithResults.name,
            async () => {
                const token = getTokenFromHeader(req);
                if (!token) {
                    this.unauthorized(res, {
                        code: SERVER_ERROR_CODE.AUTHORIZATION_ERROR,
                        message: 'Not authenticated'
                    });
                    return;
                }
                const user: User = await this.getUserFromToken(token);
                const orderId = String(req.body.orderId);

                const parseResponse = await this.redirectionTarget.post<
                    ParseSingleResponse<SamplesWithResultsCollectionDTO>,
                    AxiosResponse<
                        ParseSingleResponse<SamplesWithResultsCollectionDTO>
                    >,
                    RedirectedGetSamplesWithResultsRequestDTO
                >('functions/getSamplesWithResults', {
                    orderId,
                    userEmail: user.email
                });

                // Not through ok(): result values are passed on untouched.
                this.jsonResponse(res, 200, parseResponse.data.result);
            }
        );
    }

    /**
     * MPC-926, step 1: allows the logged-in user's browser to open the
     * Probenbegleitschein of one order. The permission travels in an HttpOnly
     * cookie for the address the PDF is opened under, not in the link, so the
     * address the user sees holds only the file name, and the token never
     * reaches the browser history or access logs. Whether the order is the
     * user's is checked when the PDF is fetched.
     */
    async createSampleSheetLink(req: Request, res: Response) {
        await this.handleRequest(
            res,
            this.createSampleSheetLink.name,
            async () => {
                const token = getTokenFromHeader(req);
                if (!token) {
                    this.unauthorized(res, {
                        code: SERVER_ERROR_CODE.AUTHORIZATION_ERROR,
                        message: 'Not authenticated'
                    });
                    return;
                }
                const user: User = await this.getUserFromToken(token);
                const orderId = String(req.body.orderId ?? '');
                const linkName = String(req.body.linkName ?? '');
                if (!isOrderId(orderId) || !isLinkName(linkName)) {
                    this.clientError(res);
                    return;
                }

                const linkToken = createSampleSheetLinkToken(this.jwtSecret, {
                    userId: user.uniqueId,
                    orderId
                });
                res.cookie(sampleSheetCookieName(linkName), linkToken, {
                    httpOnly: true,
                    sameSite: 'lax',
                    secure: process.env.NODE_ENV === 'production',
                    maxAge: SAMPLE_SHEET_LINK_VALIDITY_MS,
                    path: '/'
                });
                this.ok(res, { orderId });
            }
        );
    }

    /**
     * MPC-926, step 2: answers the Probenbegleitschein as PDF for the link the
     * browser opens in a new tab. Shown inline under its real file name, so
     * the user can view, print or save it. The address names the file for the
     * user; the cookie set for it tells which order it is. The name sent here
     * is authoritative.
     *
     * Answers in plain text when it fails: the user sees this in the tab.
     */
    async getSampleSheet(linkName: string, req: Request, res: Response) {
        logger.info(
            `${this.constructor.name}.${this.getSampleSheet.name}, Request received`
        );
        let claims: SampleSheetLinkClaims | undefined;
        try {
            const linkToken = isLinkName(linkName)
                ? req.cookies?.[sampleSheetCookieName(linkName)]
                : undefined;
            if (typeof linkToken === 'string') {
                claims = verifySampleSheetLinkToken(this.jwtSecret, linkToken);
            }
        } catch (error) {
            logger.info(
                `${this.constructor.name}.${this.getSampleSheet.name}, invalid link. ${error}`
            );
        }
        if (!claims) {
            this.sampleSheetFailure(
                res,
                401,
                'Dieser Link ist abgelaufen oder ungültig. Bitte öffnen Sie den Probenbegleitschein erneut über das MiBi-Portal.'
            );
            return;
        }

        try {
            const user: User = await this.userService.getUserById(
                claims.userId
            );
            const parseResponse = await this.redirectionTarget.post<
                ParseSingleResponse<SampleSheetPdfDTO | DefaultServerErrorDTO>,
                AxiosResponse<
                    ParseSingleResponse<
                        SampleSheetPdfDTO | DefaultServerErrorDTO
                    >
                >,
                RedirectedCreateSampleSheetPdfRequestDTO
            >('functions/createSampleSheetPdf', {
                orderId: claims.orderId,
                userEmail: user.email
            });

            // Unknown order or one of another user: the cloud function
            // returns an error DTO inside a 200.
            const result = parseResponse.data.result;
            if (this.isSampleSheetErrorDTO(result)) {
                this.sampleSheetFailure(
                    res,
                    404,
                    'Der Auftrag wurde nicht gefunden.'
                );
                return;
            }

            const pdf = Buffer.from(result.data, 'base64');
            res.status(200);
            res.setHeader('Content-Type', result.type);
            res.setHeader(
                'Content-Disposition',
                contentDisposition('inline', result.fileName)
            );
            res.setHeader('Content-Length', pdf.length);
            // The link carries a token: keep it out of shared caches.
            res.setHeader('Cache-Control', 'private, no-store');
            res.end(pdf);
            logger.info(
                `${this.constructor.name}.${this.getSampleSheet.name}, Response sent`
            );
        } catch (error) {
            logger.info(
                `${this.constructor.name}.${this.getSampleSheet.name} has thrown an error. ${error}`
            );
            this.sampleSheetFailure(
                res,
                500,
                'Der Probenbegleitschein konnte nicht erstellt werden. Bitte versuchen Sie es später erneut.'
            );
        }
    }

    private sampleSheetFailure(res: Response, status: number, text: string) {
        res.status(status);
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.setHeader('Cache-Control', 'private, no-store');
        res.end(text);
    }

    private isSampleSheetErrorDTO(
        result: SampleSheetPdfDTO | DefaultServerErrorDTO
    ): result is DefaultServerErrorDTO {
        return result != null && 'code' in result && 'message' in result;
    }

    /**
     * Stores BfR analysis results.
     *
     * Unlike the other methods here this one does no authentication of its
     * own: the route is guarded by requireApiKey, so by the time the request
     * arrives the caller is already vouched for. Keeping that out of the
     * controller is what lets the auth scheme be swapped without touching this
     * code.
     */
    async postResults(req: Request, res: Response) {
        logger.info(
            `${this.constructor.name}.${this.postResults.name}, Request received`
        );

        try {
            const results = this.parseResultsBody(req.body);

            const parseResponse = await this.redirectionTarget.post<
                ParseSingleResponse<StoreResultsCollectionDTO>,
                AxiosResponse<ParseSingleResponse<StoreResultsCollectionDTO>>,
                RedirectedStoreResultsRequestDTO
            >('functions/storeResults', { results });

            logger.info(
                `${this.constructor.name}.${this.postResults.name}, Response sent`
            );

            // The cloud function reports a rejected import by *returning* an
            // error DTO, which Parse hands back inside a 200. Relaying that as
            // a 200 would make a refused import look successful; answer 422 as
            // the sample endpoints do.
            const result = parseResponse.data
                .result as unknown as DefaultServerErrorDTO;
            if (this.isDefaultServerErrorDTO(result)) {
                this.axiosError(res, result);
                return;
            }
            this.ok(res, parseResponse.data.result);
        } catch (error) {
            logger.info(
                `${this.constructor.name}.${this.postResults.name} has thrown an error. ${error}`
            );
            this.handleError(res, error as Error);
        }
    }

    /**
     * Cheap shape guard so obvious nonsense is refused without a round trip to
     * Parse. The per-element validation lives in the cloud function, which is
     * the only place that can check the sample objectIds actually exist.
     */
    private parseResultsBody(body: unknown): StoreResultsRequestDTO {
        if (!Array.isArray(body)) {
            throw new MalformedRequestError(
                'The request body must be an array of result objects.'
            );
        }
        if (body.length === 0) {
            throw new MalformedRequestError(
                'The request body contains no results.'
            );
        }
        return body as StoreResultsRequestDTO;
    }

    protected handleError(res: Response, error: unknown) {
        if (error instanceof MalformedRequestError) {
            this.clientError(res);
        } else {
            this.fail(res);
        }
    }

    async deleteOrders(req: Request, res: Response) {
        await this.handleRequest(res, this.deleteOrders.name, async () => {
            const token = getTokenFromHeader(req);
            if (!token) {
                this.unauthorized(res, {
                    code: SERVER_ERROR_CODE.AUTHORIZATION_ERROR,
                    message: 'Not authenticated'
                });
                return;
            }
            const user: User = await this.getUserFromToken(token);

            const parseResponse = await this.redirectionTarget.post<
                ParseSingleResponse<OrderDeletionResultDTO>,
                AxiosResponse<ParseSingleResponse<OrderDeletionResultDTO>>,
                RedirectedDeleteOrdersRequestDTO
            >('functions/deleteOrdersByUser', {
                userEmail: user.email
            });

            this.ok(res, parseResponse.data.result);
        });
    }

    private async getUserFromToken(token: string): Promise<User> {
        const payload: TokenPayload = this.tokenService.verifyToken(token);
        const userId = payload.sub;
        return this.userService.getUserById(userId);
    }
}
