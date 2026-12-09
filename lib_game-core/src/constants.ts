/** Hằng số luật chơi – client và server PHẢI dùng chung để mô phỏng giống nhau. */
export const TPS = 25;
export const DT = 1 / TPS;
export const LANES = 5;
export const TRACK_LENGTH = 5200;
export const MAX_SPEED = 185;
export const MAX_PLAYERS = 6;
export const TEAM_SIZE = 3;
/** Điểm theo thứ hạng 1..6. */
export const RANK_POINTS = [10, 8, 6, 5, 4, 3] as const;
export const NAME_MIN = 3;
export const NAME_MAX = 16;
export const BOT_NAMES = ['Quackzilla', 'Vịt Xiêm', 'Mỏ Vàng', 'DuckNorris', 'Gà Mờ', 'Cá Rô Phi', 'Bé Vịt Bầu', 'Kwak'] as const;
export const CHAR_IDS = ['pilot', 'robot', 'wizard', 'chef'] as const;
export const KART_IDS = ['yellow', 'blue', 'red', 'purple', 'green'] as const;
/** Vật phẩm tăng tốc: hệ số tốc độ tối đa và thời gian hiệu lực (giây). */
export const BOOST = { banana: { mult: 1.3, secs: 1.4 }, corn: { mult: 1.45, secs: 2.2 } } as const;
/** Trượt (vỏ chuối / râu bắp): thời gian (giây), số vòng xoay, hệ số giữ lại tốc độ khi bị trúng. */
export const SLIP = { secs: 3, spins: 3, speedKeep: 0.5, vmaxMul: 0.6 } as const;
/** Đụng thùng/đá/vịt cao su: giảm tốc trong 3s (vẫn giữ lái). */
export const SLOW = { secs: 3, mul: 0.6, speedKeep: 0.35 } as const;
/** Đấu đội: nút buff chỉ mở cho cả phòng theo từng đợt; vịt bấm nhanh nhất nhận buff, những vịt còn lại trễ. */
export const BUFF = { first: 4, every: 12, window: 4, secs: 1.4, mult: 1.6, botReactMin: 0.5, botReactMax: 2.2 } as const;
