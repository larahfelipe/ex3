import { renderToStaticMarkup } from 'react-dom/server';

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { ErrorBoundary, type ErrorFallbackProps } from './error-boundary';

const CONTENT = 'content';
const FALLBACK = 'fallback';

const boundaryWith = (onReset?: VoidFunction) => {
  const fallbacks: Array<ErrorFallbackProps> = [];
  const boundary = new ErrorBoundary({
    children: <p>{CONTENT}</p>,
    fallbackRender: (props) => {
      fallbacks.push(props);

      return <p>{FALLBACK}</p>;
    },
    onReset
  });

  return { boundary, fallbacks };
};

const caught = (boundary: ErrorBoundary, error: unknown) => {
  boundary.state = ErrorBoundary.getDerivedStateFromError(error);
};

describe('ErrorBoundary', () => {
  it('renders its children while nothing has thrown', () => {
    const { boundary, fallbacks } = boundaryWith();

    assert.equal(
      renderToStaticMarkup(<>{boundary.render()}</>),
      '<p>content</p>'
    );
    assert.equal(fallbacks.length, 0);
  });

  it('renders the fallback with what was thrown, undefined included', () => {
    const { boundary, fallbacks } = boundaryWith();

    caught(boundary, undefined);

    assert.equal(
      renderToStaticMarkup(<>{boundary.render()}</>),
      '<p>fallback</p>'
    );
    assert.equal(fallbacks.length, 1);
    assert.equal(fallbacks[0].error, undefined);
    assert.equal(fallbacks[0].resetErrorBoundary, boundary.resetErrorBoundary);
  });

  it('resets: tells its owner, then renders its children again', () => {
    const events: Array<string> = [];
    const { boundary } = boundaryWith(() => events.push('reset'));
    const error = new Error('render failed');

    boundary.setState = (state) => {
      events.push('cleared');
      boundary.state = state as typeof boundary.state;
    };
    caught(boundary, error);
    boundary.resetErrorBoundary();

    assert.deepEqual(events, ['reset', 'cleared']);
    assert.equal(
      renderToStaticMarkup(<>{boundary.render()}</>),
      '<p>content</p>'
    );
  });
});
