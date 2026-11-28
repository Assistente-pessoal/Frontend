export const GOOGLE_SIGN_IN_AVAILABLE = true;

export async function requestGoogleIdToken(): Promise<string | null> {
  throw new Error('Use o botão Google exibido nesta página para iniciar a autenticação no navegador.');
}

export async function signOutFromGoogle(): Promise<void> {}
