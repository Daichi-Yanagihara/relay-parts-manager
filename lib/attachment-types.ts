export const attachmentTypes = {
  "pdf": "application/pdf",
  "doc": "application/msword",
  "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "xls": "application/vnd.ms-excel",
  "xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "ppt": "application/vnd.ms-powerpoint",
  "pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "csv": "text/csv",
  "txt": "text/plain",
  "png": "image/png",
  "jpg": "image/jpeg",
  "jpeg": "image/jpeg"
} as const
export const attachmentLimit = 4 * 1024 * 1024
export const attachmentAccept = Object.keys(attachmentTypes).map(extension => '.' + extension).join(',')
export function attachmentExtension(name: string) {
  const extension = name.split('.').at(-1)?.toLowerCase() ?? ''
  return name.includes('.') && Object.hasOwn(attachmentTypes, extension) ? extension as keyof typeof attachmentTypes : null
}
