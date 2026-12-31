export function isDeveloperIdApplicationSignature(codesignOutput: string): boolean {
  if (/not signed at all/i.test(codesignOutput) || /Signature=adhoc/i.test(codesignOutput)) {
    return false
  }
  return /Authority=Developer ID Application/i.test(codesignOutput)
}

export function isMacSignatureError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error)
  return /code signature|not signed|Could not get code signature|signature validation|SQRLCodeSignatureError|did not pass validation/i.test(
    raw
  )
}
