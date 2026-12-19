const shortcuts = {
  簽到: 'check-in',
  簽退: 'check-out',
  休息: 'break',
  移動: 'movement',
  取消移動: 'cancel-movement',
  請假: 'leave',
  補卡: 'correction',
  出勤: 'history',
} as const

/** A shortcut never submits a request or embeds a viewer identity. */
export function privateAttendanceEntries(
  url: (action: (typeof shortcuts)[keyof typeof shortcuts]) => string,
) {
  return Object.entries(shortcuts).map(
    ([text, action]) =>
      ({
        inlineReply: true,
        conversations: ['user'],
        text,
        publicReply:
          (action === 'history' ? '查看本人出勤紀錄' : '開啟 MINI App 辦理' + text) +
          '\n' +
          url(action),
      }) as const,
  )
}
