/**
 * whisperTask.js
 * --------------
 * Tarea de Node.js ejecutada por Cypress via cy.task().
 * Descarga el audio del desafío de reCAPTCHA y lo transcribe
 * usando la API de Whisper de OpenAI.
 *
 * Por qué cy.task() y no cy.request():
 *   - cy.request() corre en el browser y no puede escribir archivos ni
 *     construir multipart/form-data binario.
 *   - cy.task() corre en Node.js (proceso de Cypress) donde sí podemos
 *     usar axios, fs y form-data sin restricciones de CORS.
 */

const axios    = require('axios')
const FormData = require('form-data')
const fs       = require('fs')
const os       = require('os')
const path     = require('path')

/**
 * Descarga y transcribe el audio del reCAPTCHA.
 *
 * @param {Object} params
 * @param {string} params.audioUrl  - URL directa al .mp3 del desafío de audio
 * @param {string} params.apiKey    - OpenAI API key (desde credentials.json)
 * @returns {Promise<string>}       - Texto transcrito listo para pegar en el widget
 */
async function transcribeReCaptchaAudio({ audioUrl, apiKey }) {
  // ── Step 1: Descargar el archivo de audio ────────────────────────────────
  console.log(`[WhisperTask] Descargando audio: ${audioUrl}`)
  const audioResponse = await axios.get(audioUrl, {
    responseType: 'arraybuffer',
    // User-Agent de navegador para evitar bloqueos por parte de Google
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    timeout: 15000,
  })

  // ── Step 2: Guardar en archivo temporal ──────────────────────────────────
  const tmpPath = path.join(os.tmpdir(), `recaptcha-audio-${Date.now()}.mp3`)
  fs.writeFileSync(tmpPath, audioResponse.data)
  console.log(`[WhisperTask] Audio guardado en: ${tmpPath}`)

  try {
    // ── Step 3: Construir multipart/form-data para la API de Whisper ────────
    const form = new FormData()
    form.append('file', fs.createReadStream(tmpPath), {
      filename: 'audio.mp3',
      contentType: 'audio/mpeg',
    })
    form.append('model', 'whisper-1') // único modelo disponible vía API REST
    form.append('language', 'en')     // reCAPTCHA de audio siempre en inglés

    // ── Step 4: Llamar a la API de Whisper de OpenAI ────────────────────────
    console.log('[WhisperTask] Enviando audio a OpenAI Whisper API...')
    const whisperRes = await axios.post(
      'https://api.openai.com/v1/audio/transcriptions',
      form,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          ...form.getHeaders(),
        },
        timeout: 30000,
      }
    )

    // ── Step 5: Limpiar y devolver la transcripción ──────────────────────────
    const transcription = whisperRes.data.text.trim().toLowerCase()
    console.log(`[WhisperTask] Transcripción: "${transcription}"`)
    return transcription

  } finally {
    // Siempre borrar el archivo temporal, incluso si hubo error
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
  }
}

module.exports = { transcribeReCaptchaAudio }
