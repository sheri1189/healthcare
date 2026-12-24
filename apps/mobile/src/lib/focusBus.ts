type Listener = () => void;

const listeners = new Set<Listener>();

export const subscribeToInputFocus = (listener: Listener): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const announceInputFocus = (): void => {
  listeners.forEach((listener) => listener());
};
