export async function copyText(value) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return
    }
  } catch {
    // A local HTTP phone preview may not have the secure Clipboard API.
  }
  const previous = document.activeElement
  const field = document.createElement('textarea')
  field.value = value
  field.readOnly = true
  field.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px'
  document.body.append(field)
  field.select()
  field.setSelectionRange(0, value.length)
  const copied = document.execCommand('copy')
  field.remove()
  previous?.focus({ preventScroll: true })
  if (!copied) throw new Error('Clipboard unavailable in this browser.')
}
