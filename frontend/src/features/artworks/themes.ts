/** Chủ đề tranh, dùng chung cho form của nghệ nhân và bộ lọc công khai. */
export const ARTWORK_THEMES = [
  'Chúc tụng',
  'Sinh hoạt dân gian',
  'Châm biếm & Phê phán',
  'Lịch sử & Anh hùng',
  'Thờ cúng & Nghi lễ',
] as const

export const ALL_THEMES = 'Tất cả'
export const THEME_FILTERS = [ALL_THEMES, ...ARTWORK_THEMES] as const
