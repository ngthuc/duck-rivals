import { useApp } from '../app/context';

export function About() {
  const { go } = useApp();
  return (
    <section className="scr framed">
      <div className="dots" />
      <button className="back" onClick={() => go('settings')}>‹</button>
      <h1 className="t" style={{ fontSize: 26 }}>Giới thiệu</h1>
      <div className="scroll">
        <div className="card"><h3>🦆 Duck Rivals</h3><p>Game đua vịt nhiều người chơi, xây dựng để học mô hình <b>Authoritative Game Server</b>: client chỉ gửi ý định (đổi làn, bấm buff), server quyết định vị trí, va chạm và người thắng.</p></div>
        <div className="card"><h3>Cách chơi</h3><ul><li><b>Đấu đơn:</b> né chướng ngại vật để giữ tốc độ, về đích sớm nhất.</li><li><b>Đấu đội 3v3:</b> tông vào đối thủ để kìm chân họ, tạo điều kiện cho đồng đội bứt phá. Điểm đội là tổng điểm thứ hạng.</li><li><b>Nút buff (đấu đội):</b> cứ mỗi đợt nút sáng lên cho cả phòng, chỉ <b>1 vịt nhanh tay nhất</b> giành được buff, xe nổ lửa ở đuôi và tăng tốc ngắn. Máy chủ phân xử ai bấm trước.</li><li>Chạm nửa trái/phải màn hình hoặc vuốt ngang để đổi làn.</li></ul></div>
        <div className="card"><h3>Vật phẩm</h3><ul><li><b>🍌 Chuối</b> và <b>🌽 bắp:</b> nhặt để tăng tốc (bắp mạnh và lâu hơn).</li><li><b>Vỏ chuối</b> và <b>râu bắp:</b> dẫm phải sẽ bị trơn, xe xoay 3 vòng, mất lái 3 giây và chậm lại.</li><li><b>Thùng, đá, vịt cao su:</b> đâm vào bị giảm tốc trong 3 giây.</li></ul></div>
        <div className="card"><h3>Chế độ standalone</h3>
          <p>Nếu không kết nối được máy chủ, game vẫn chạy bình thường ngay trên thiết bị của bạn: ván đua được mô phỏng cục bộ bằng cùng bộ luật với máy chủ, và kết quả được lưu vào <b>IndexedDB</b> của trình duyệt.</p>
          <p style={{ marginTop: 6 }}>Khi kết nối được lại (lúc khởi động, sau mỗi trận, hoặc khi bạn bấm đồng bộ trong Cài đặt), dữ liệu chưa đồng bộ sẽ được gửi lên máy chủ.</p>
          <p style={{ marginTop: 6 }}>Dữ liệu trong IndexedDB có thể mất nếu trình duyệt xoá (hết hạn, dọn dữ liệu, chế độ riêng tư…). Đây là đánh đổi chấp nhận được của chế độ standalone.</p>
        </div>
        <div className="card"><h3>Công nghệ</h3><ul><li>Client: React + Vite, HTML5 Canvas (nhân vật dạng chồng lớp 2D)</li><li>Server: Node.js + WebSocket, game loop 25 TPS</li><li>Mono-repo Nx: <code>lib_game-core</code> dùng chung giữa client và server</li></ul></div>
        <div className="card"><div className="kv"><span>Phiên bản</span><b>0.1.0</b></div></div>
      </div>
    </section>
  );
}
