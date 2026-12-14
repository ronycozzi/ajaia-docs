export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
export const notFound = () => new HttpError(404, 'Document not found');
export const forbidden = (msg = 'You do not have permission to do that') => new HttpError(403, msg);
export const badRequest = (msg: string) => new HttpError(400, msg);
export class ConflictError extends HttpError {
  constructor(public latest: unknown) {
    super(409, 'Someone else saved a newer version of this document');
  }
}
