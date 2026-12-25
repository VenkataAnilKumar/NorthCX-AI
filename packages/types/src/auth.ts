export interface ClientSecretPayload {
  /**
   * Represents the user's API key
   */
  apiKey?: string;
  awsAccessKeyId?: string;

  awsRegion?: string;

  awsSecretAccessKey?: string;
  awsSessionToken?: string;
  azureApiVersion?: string;
  /**
   * Represents the endpoint of provider
   */
  baseURL?: string;

  bearerToken?: string;

  bearerTokenExpiresAt?: number;

  /**
   * ChatGPT account identifier associated with an OAuth access token.
   */
  chatgptAccountId?: string;
  cloudflareBaseURLOrAccountID?: string;
  /**
   * Doubao Speech legacy console credentials (App ID + Access Token)
   */
  doubaoSpeechAccessToken?: string;
  doubaoSpeechAppId?: string;
  /**
   * GitHub Copilot OAuth fields
   */
  oauthAccessToken?: string;

  runtimeProvider?: string;
  /**
   * user id
   * in client db mode it's a uuid
   * in server db mode it's a user id
   */
  userId?: string;

  vertexAIRegion?: string;
}
