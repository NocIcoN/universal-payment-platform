type Listener = () => void;

const expiredListeners = new Set<Listener>();

/** Fired when a refresh fails and the user has to sign in again. */
export function onSessionExpired(listener: Listener): () => void {
  expiredListeners.add(listener);
  return () => expiredListeners.delete(listener);
}

export function emitSessionExpired(): void {
  expiredListeners.forEach((listener) => listener());
}
