// ===== StarField — ท้องฟ้าดาวขยับได้สไตล์ Antigravity (เบา ไม่กินสเปก) =====
import { memo, useMemo } from 'react';

function StarFieldInner() {
  const stars = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => ({
        id: i,
        left: (i * 137.5) % 100, // กระจายแบบ golden ratio ดูเป็นธรรมชาติ
        top: (i * 89.7) % 100,
        size: i % 7 === 0 ? 3 : i % 3 === 0 ? 2 : 1.5,
        delay: (i % 11) * 0.45,
        big: i % 7 === 0,
      })),
    [],
  );
  return (
    <div className="starfield" aria-hidden>
      {stars.map((s) => (
        <span
          key={s.id}
          className={`star${s.big ? ' big' : ''}`}
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size, animationDelay: `${s.delay}s` }}
        />
      ))}
      <span className="shoot" style={{ left: '70%', top: '12%', animationDelay: '2s' }} />
      <span className="shoot" style={{ left: '30%', top: '30%', animationDelay: '6.5s' }} />
    </div>
  );
}

const StarField = memo(StarFieldInner);
export default StarField;
