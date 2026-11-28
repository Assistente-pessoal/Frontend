const SCRIPT_ID = 'synapse-google-identity-services';
const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

const configuredClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? '';

export type GoogleCredentialResponse = { credential?: string };
type GoogleIdentityApi = {
  accounts: {
    id: {
      initialize(options: {
        client_id: string;
        callback(response: GoogleCredentialResponse): void;
        ux_mode?: 'popup' | 'redirect';
        auto_select?: boolean;
      }): void;
      renderButton(container: HTMLElement, options: {
        type?: 'standard' | 'icon';
        theme?: 'outline' | 'filled_blue' | 'filled_black';
        size?: 'large' | 'medium' | 'small';
        text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
        shape?: 'rectangular' | 'pill' | 'circle' | 'square';
        width?: number;
        locale?: string;
        logo_alignment?: 'left' | 'center';
      }): void;
    };
  };
};

declare global {
  interface Window {
    google?: GoogleIdentityApi;
  }
}

let scriptLoad: Promise<GoogleIdentityApi> | null = null;
let initializedClientId: string | null = null;
let currentCredentialHandler: ((idToken: string) => void) | null = null;
let currentErrorHandler: ((message: string) => void) | null = null;

function loadGoogleIdentity(): Promise<GoogleIdentityApi> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.reject(new Error('O login Google pelo navegador só funciona em uma página web.'));
  }
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (scriptLoad) return scriptLoad;

  scriptLoad = new Promise<GoogleIdentityApi>((resolve, reject) => {
    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    const script = existing ?? document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.id) resolve(window.google);
      else {
        scriptLoad = null;
        reject(new Error('O Google carregou, mas o serviço de login não ficou disponível.'));
      }
    };
    script.onerror = () => {
      script.remove();
      scriptLoad = null;
      reject(new Error('Não foi possível carregar o login do Google. Confira sua internet ou bloqueadores do navegador.'));
    };
    if (!existing) document.head.appendChild(script);
  });

  return scriptLoad;
}

export function mountGoogleSignInButton(
  container: HTMLElement,
  onCredential: (idToken: string) => void,
  onError: (message: string) => void,
  dark = false,
): () => void {
  if (!configuredClientId) {
    onError('Login Google não configurado. Defina EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID no frontend.');
    return () => undefined;
  }

  const credentialHandler = onCredential;
  const errorHandler = onError;
  currentCredentialHandler = credentialHandler;
  currentErrorHandler = errorHandler;
  let active = true;

  void loadGoogleIdentity().then((google) => {
    if (!active) return;
    if (initializedClientId !== configuredClientId) {
      google.accounts.id.initialize({
        client_id: configuredClientId,
        ux_mode: 'popup',
        auto_select: false,
        callback: (response) => {
          const handleCredential = currentCredentialHandler;
          const handleError = currentErrorHandler;
          if (!response.credential) {
            handleError?.('O Google não retornou um token de identidade. Confira o Web Client ID e as origens autorizadas.');
            return;
          }
          handleCredential?.(response.credential);
        },
      });
      initializedClientId = configuredClientId;
    }
    google.accounts.id.renderButton(container, {
      type: 'standard',
      theme: dark ? 'filled_black' : 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      width: 312,
      locale: 'pt-BR',
      logo_alignment: 'left',
    });
  }).catch((error: unknown) => {
    if (!active) return;
    errorHandler(error instanceof Error ? error.message : 'Não foi possível iniciar o login do Google. Tente novamente.');
  });

  return () => {
    active = false;
    container.replaceChildren();
    if (currentCredentialHandler === credentialHandler) currentCredentialHandler = null;
    if (currentErrorHandler === errorHandler) currentErrorHandler = null;
  };
}

export const GOOGLE_WEB_CLIENT_ID = configuredClientId;
