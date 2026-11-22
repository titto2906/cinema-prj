import { useEffect, useState } from 'react'

// Trang tạm: gọi /api/v1/health để kiểm tra Frontend -> Backend -> DB đã thông.
// Xóa/thay bằng router + các trang thật khi làm thẻ W1-F2.
export default function App() {
  const [state, setState] = useState('đang kiểm tra...')
  useEffect(() => {
    fetch('/api/v1/health')
      .then((r) => r.json())
      .then((d) => setState(`backend: ${d.status}, database: ${d.database}`))
      .catch((e) => setState('LỖI: ' + e.message))
  }, [])
  return <div style={{ padding: 24, fontFamily: 'system-ui' }}><h1>🎬 Cinema Star</h1><p>{state}</p></div>
}
