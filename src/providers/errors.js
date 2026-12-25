export class CloudProviderError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'CloudProviderError';
    this.code = code;
  }
}
