'use client';

import { Component, type ReactNode } from 'react';

export type ErrorFallbackProps = Record<'error', unknown> &
  Record<'resetErrorBoundary', VoidFunction>;

type ErrorBoundaryProps = {
  children: ReactNode;
  fallbackRender: (props: ErrorFallbackProps) => ReactNode;
  onReset?: VoidFunction;
};

type ErrorBoundaryState =
  | Record<'didCatch', false>
  | (Record<'didCatch', true> & Record<'error', unknown>);

/**
 * Renders the fallback in place of a subtree that threw while rendering, until
 * the fallback resets it. `didCatch` is kept apart from the error, since a
 * component may throw `undefined`.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { didCatch: false };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { didCatch: true, error };
  }

  resetErrorBoundary = () => {
    this.props.onReset?.();
    this.setState({ didCatch: false });
  };

  override render() {
    return this.state.didCatch
      ? this.props.fallbackRender({
          error: this.state.error,
          resetErrorBoundary: this.resetErrorBoundary
        })
      : this.props.children;
  }
}
