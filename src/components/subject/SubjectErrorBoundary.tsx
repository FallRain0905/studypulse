import { Component, type ReactNode } from 'react';

interface Props {
  name: string;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** 科目懒加载失败时不整页白屏，给出可读错误与刷新入口。 */
export class SubjectErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return <div className="yc-panel space-y-3" role="alert">
      <h2 className="text-lg font-bold">{this.props.name}加载失败</h2>
      <p className="yc-meta">{this.state.error.message || '模块加载出错，可能正在更新数据，稍后重试。'}</p>
      <button className="yc-btn primary" onClick={() => window.location.reload()}>刷新页面重试</button>
    </div>;
  }
}
