export class LabError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

export function account(value) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_.-]{2,32}$/.test(value.trim())) {
    throw new LabError(400, '帳號限 2 至 32 碼，可使用英文字母、數字、底線、連字號及句點。')
  }
  return value.trim().toLowerCase()
}
