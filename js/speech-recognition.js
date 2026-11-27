export function createRecognition({ lang, continuous = false, onInterim, onFinal, onError, onEnd, onStart, onSpeechStart, onSoundStart, onNoSpeech }) {
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition
  if (!Recognition) return null
  const recognition = new Recognition()
  recognition.lang = lang
  recognition.interimResults = true
  recognition.continuous = continuous
  recognition.maxAlternatives = 1
  recognition.onstart = () => onStart?.()
  recognition.onspeechstart = () => onSpeechStart?.()
  recognition.onsoundstart = () => onSoundStart?.()
  recognition.onnomatch = () => onNoSpeech?.()
  recognition.onresult = (event) => {
    let interim = ''
    let final = ''
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const text = event.results[index][0]?.transcript || ''
      if (event.results[index].isFinal) final += text
      else interim += text
    }
    if (interim) onInterim?.(interim)
    if (final.trim()) onFinal?.(final.trim())
  }
  recognition.onerror = (event) => {
    const error = event.error || 'unknown'
    if (error === 'no-speech') onNoSpeech?.()
    onError?.(error)
  }
  recognition.onend = () => onEnd?.()
  return recognition
}

export function recognitionSupported() { return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition) }

