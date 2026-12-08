// If one screen breaks, show a friendly message instead of a blank page,
// and keep the tabs working.
import { Component, type ReactNode } from 'react';
import { ErrorState } from '../design/v2';

export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false });
  }

  render() {
    if (this.state.failed) {
      return <ErrorState message="Something went wrong on this screen. Try again, or open another tab." onRetry={() => this.setState({ failed: false })} />;
    }
    return this.props.children;
  }
}
