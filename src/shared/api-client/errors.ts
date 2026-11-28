import { ERROR_HTTP_STATUS, type ErrorCode } from '@/contracts';

export class ApiClientError extends Error {
  public readonly code: ErrorCode;
  public readonly httpStatus: number;
  public readonly fields: Record<string, string[]> | undefined;
  public readonly requestId: string;

  public constructor(params: {
    code: ErrorCode;
    message: string;
    httpStatus?: number;
    fields?: Record<string, string[]>;
    requestId?: string;
  }) {
    super(params.message);
    this.name = 'ApiClientError';
    this.code = params.code;
    this.httpStatus = params.httpStatus ?? ERROR_HTTP_STATUS[params.code];
    this.fields = params.fields;
    this.requestId = params.requestId ?? 'mock-request';
  }
}
