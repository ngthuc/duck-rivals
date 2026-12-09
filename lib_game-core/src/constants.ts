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
