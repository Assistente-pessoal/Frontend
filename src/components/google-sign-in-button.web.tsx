import { useEffect, useRef } from 'react';
import { useAppSettings } from '@/context/app-settings';
import { mountGoogleSignInButton } from '@/services/google-identity-web';

type Props = {
  onPress(): void;
  onCredential?(idToken: string): void;
  onError?(message: string): void;
  disabled?: boolean;
};

export function GoogleSignInButton({ onCredential, onError, disabled }: Props) {
  const { resolvedTheme } = useAppSettings();
  const container = useRef<HTMLDivElement | null>(null);
  const callbacks = useRef({ onCredential, onError });

  useEffect(() => {
    callbacks.current = { onCredential, onError };
  }, [onCredential, onError]);

  useEffect(() => {
    if (!container.current) return undefined;
    return mountGoogleSignInButton(
      container.current,
      (idToken) => callbacks.current.onCredential?.(idToken),
      (message) => callbacks.current.onError?.(message),
      resolvedTheme === 'dark',
    );
  }, [resolvedTheme]);

  return (
    <div
      ref={container}
      aria-label="Continuar com o Google"
      aria-disabled={disabled || undefined}
      style={{
        width: '100%',
        minHeight: 44,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: disabled ? 'none' : 'auto',
        opacity: disabled ? 0.6 : 1,
      }}
    />
  );
}
