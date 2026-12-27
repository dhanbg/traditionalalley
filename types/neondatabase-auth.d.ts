declare module "@neondatabase/auth/next" {
  export function createAuthClient(): {
    signIn: {
      social(args: { provider: string; callbackURL?: string }): Promise<any>;
      [key: string]: any;
    };
    signOut(): Promise<any>;
    [key: string]: any;
  };
}

declare module "@neondatabase/auth/next/server" {
  export function createNeonAuth(config: {
    baseUrl: string;
    cookies: { secret: string; sessionDataTtl?: number };
    [key: string]: any;
  }): {
    getSession(): Promise<{ data: any; error: any }>;
    handler(): {
      GET: (...args: any[]) => Promise<Response>;
      POST: (...args: any[]) => Promise<Response>;
      PUT: (...args: any[]) => Promise<Response>;
      DELETE: (...args: any[]) => Promise<Response>;
      PATCH: (...args: any[]) => Promise<Response>;
    };
    [key: string]: any;
  };
}
