export class ApiResponse {
  constructor({ message = "Success", data = null, meta = undefined } = {}) {
    this.success = true;
    this.message = message;
    this.data = data;
    if (meta !== undefined) {
      this.meta = meta;
    }
    this.timestamp = new Date().toISOString();
  }
}

export function sendSuccess(
  res,
  { statusCode = 200, message = "Success", data = null, meta = undefined } = {}
) {
  return res.status(statusCode).json(new ApiResponse({ message, data, meta }));
}
