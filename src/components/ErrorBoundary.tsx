// ===== กันจอขาวทั้งแอป: ถ้ามีอะไรพัง ฮารุจะแสดงหน้ากู้คืนแทน ข้อมูลไม่หาย =====
import { Component, type ReactNode } from 'react';

interface State { hasError: boolean; msg: string }

export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, msg: '' };

  static getDerivedStateFromError(e: Error): State {
    return { hasError: true, msg: e.message };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center" style={{ background: 'var(--bg)', color: 'var(--text)' }}>
        <img src="./img/mascot.png" alt="" className="w-24 h-24 rounded-3xl mb-4 floaty" />
        <div className="text-lg font-bold mb-1">อุ๊ย! ฮารุสะดุดล้มนิดหน่อย</div>
        <div className="text-sm mb-3" style={{ color: 'var(--text2)' }}>ข้อมูลของคุณยังอยู่ครบ ไม่หายไปไหนนะครับ</div>
        <div className="text-[11px] mb-5 font-mono px-3 py-2 rounded-lg max-w-xs break-words" style={{ color: 'var(--text2)', background: 'var(--card)', border: '1px solid var(--border)' }}>
          {this.state.msg.slice(0, 200)}
        </div>
        <div className="flex gap-2">
          <button onClick={() => this.setState({ hasError: false, msg: '' })} className="btn-grad rounded-xl px-5 py-2.5 text-sm font-semibold">ลองอีกครั้ง</button>
          <button onClick={() => window.location.reload()} className="rounded-xl px-5 py-2.5 text-sm font-semibold glass press">โหลดแอปใหม่</button>
        </div>
      </div>
    );
  }
}
