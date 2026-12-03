/** Error carrying an HTTP status so API handlers can return it directly. */
export class ApiError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
