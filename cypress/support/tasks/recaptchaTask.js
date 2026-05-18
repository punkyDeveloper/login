/**
 * recaptchaTask.js
 * ----------------
 * Tarea Node.js ejecutada por Cypress via cy.task().
 *
 * Por qué Puppeteer y no Cypress directamente:
 *   El iframe del reCAPTCHA tiene atributo sandbox y es cross-origin (google.com).
 *   Cypress no puede acceder al DOM de estos iframes.
 *   Puppeteer sí puede, porque accede a los frames del browser de forma nativa.
 *
 * Flujo completo:
 *   1. Puppeteer abre el formulario
 *   2. Llena email y contraseña
 *   3. Hace clic en el checkbox del reCAPTCHA (dentro del iframe de Google)
 *   4. Si hay desafío → cambia a audio → obtiene la URL del .mp3
 *   5. Llama a la API de Whisper (OpenAI) con el audio descargado
 *   6. Ingresa la transcripción en el widget → reCAPTCHA resuelto
 *   7. Envía el formulario
 *   8. Devuelve el token y el contenido de la página a Cypress
 */

const puppeteer = require('puppeteer')
const axios     = require('axios')
const FormData  = require('form-data')
const fs        = require('fs')
const os        = require('os')
const path      = require('path')

// ─── Whisper: transcribir audio vía OpenAI API ───────────────────────────────

async function transcribeWithWhisper(audioUrl, apiKey) {
  console.log(`[Whisper] Descargando audio: ${audioUrl}`)

  // 1. Descargar el .mp3 del desafío de audio
  const audioResp = await axios.get(audioUrl, {
    responseType: 'arraybuffer',
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
    timeout: 15000,
  })

  // 2. Guardar en archivo temporal con extensión .mp3
  const tmpPath = path.join(os.tmpdir(), `rc-audio-${Date.now()}.mp3`)
  fs.writeFileSync(tmpPath, audioResp.data)
  console.log(`[Whisper] Audio guardado en: ${tmpPath}`)

  try {
    // 3. Construir multipart/form-data para la API de Whisper
    const form = new FormData()
    form.append('file', fs.createReadStream(tmpPath), {
      filename: 'audio.mp3',
      contentType: 'audio/mpeg',
    })
    form.append('model', 'whisper-1') // único modelo disponible en la API REST
    form.append('language', 'en')     // el reCAPTCHA de audio siempre habla inglés

    // 4. Llamar a la API de Whisper
    console.log('[Whisper] Transcribiendo con OpenAI Whisper API...')
    const whisperResp = await axios.post(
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

    const text = whisperResp.data.text.trim().toLowerCase()
    console.log(`[Whisper] Transcripción: "${text}"`)
    return text

  } finally {
    if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
  }
}

// ─── Tarea principal: llena el form + resuelve reCAPTCHA + envía ──────────────

/**
 * @param {Object} params
 * @param {string} params.url       - URL del formulario con reCAPTCHA
 * @param {string} params.email     - Valor para el campo ex-a (email)
 * @param {string} params.password  - Valor para el campo ex-b (contraseña)
 * @param {string} params.apiKey    - OpenAI API key para Whisper
 * @param {string} params.siteKey   - data-sitekey del div .g-recaptcha (para logs)
 * @returns {Promise<{token: string, pageContent: string, solved: boolean}>}
 */
async function loginWithRecaptcha({ url, email, password, apiKey, siteKey }) {
  console.log(`[Task] Iniciando navegador para: ${url}`)
  console.log(`[Task] Sitekey detectada: ${siteKey}`)

  const browser = await puppeteer.launch({
    headless: false,  // visible para ver la ejecución
    slowMo: 80,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 720 })

  try {
    // ── Step 1: Navegar al formulario ─────────────────────────────────────────
    console.log('[Task] Step 1: Navegando al formulario...')
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 })

    // ── Step 2: Ingresar email ────────────────────────────────────────────────
    console.log(`[Task] Step 2: Ingresando email: ${email}`)
    await page.waitForSelector('input[name="ex-a"]')
    await page.type('input[name="ex-a"]', email, { delay: 50 })

    // ── Step 3: Ingresar contraseña ───────────────────────────────────────────
    console.log('[Task] Step 3: Ingresando contraseña...')
    await page.type('input[name="ex-b"]', password, { delay: 50 })

    // ── Step 4: Hacer clic en el checkbox del reCAPTCHA ───────────────────────
    // Puppeteer accede a los iframes cross-origin de forma nativa
    console.log('[Task] Step 4: Buscando iframe del checkbox reCAPTCHA...')
    await page.waitForSelector('iframe[title="reCAPTCHA"]')

    // Esperamos a que el iframe del checkbox esté cargado
    const recaptchaFrame = await page.waitForFrame(
      (frame) => frame.url().includes('/recaptcha/') && frame.url().includes('anchor'),
      { timeout: 15000 }
    )

    console.log('[Task] Step 4: Haciendo clic en el checkbox...')
    await recaptchaFrame.waitForSelector('#recaptcha-anchor', { timeout: 10000 })
    await recaptchaFrame.click('#recaptcha-anchor')
    await new Promise(r => setTimeout(r, 2500)) // esperar evaluación de Google

    // ── Verificar si quedó resuelto directamente ──────────────────────────────
    const isSolved = await recaptchaFrame.evaluate(() => {
      const anchor = document.getElementById('recaptcha-anchor')
      return anchor && anchor.getAttribute('aria-checked') === 'true'
    })

    if (isSolved) {
      console.log('[Task] ✓ reCAPTCHA resuelto sin desafío')
    } else {
      // ── Step 4a: Buscar el iframe del desafío (bframe) ────────────────────
      console.log('[Task] Step 4a: Google mostró desafío, buscando iframe bframe...')

      const challengeFrame = await page.waitForFrame(
        (frame) => frame.url().includes('/recaptcha/') && frame.url().includes('bframe'),
        { timeout: 10000 }
      )

      // ── Step 4b: Cambiar al desafío de audio ──────────────────────────────
      console.log('[Task] Step 4b: Cambiando a desafío de audio...')
      await challengeFrame.waitForSelector('#recaptcha-audio-button', { timeout: 8000 })
      await challengeFrame.click('#recaptcha-audio-button')
      await new Promise(r => setTimeout(r, 1500))

      // ── Step 4c: Obtener la URL del audio del desafío ─────────────────────
      console.log('[Task] Step 4c: Obteniendo URL del audio...')
      const audioUrl = await challengeFrame.evaluate(() => {
        const link = document.querySelector('.rc-audiochallenge-tdownload-link')
        return link ? link.href : null
      })

      if (!audioUrl) throw new Error('No se encontró la URL del audio del desafío')
      console.log(`[Task] URL del audio: ${audioUrl}`)

      // ── Step 4d: Transcribir con Whisper ──────────────────────────────────
      console.log('[Task] Step 4d: Transcribiendo audio con Whisper...')
      const answer = await transcribeWithWhisper(audioUrl, apiKey)

      // ── Step 4e: Ingresar la respuesta en el widget ───────────────────────
      console.log(`[Task] Step 4e: Ingresando respuesta: "${answer}"`)
      await challengeFrame.waitForSelector('#audio-response')
      await challengeFrame.type('#audio-response', answer, { delay: 50 })
      await challengeFrame.click('#recaptcha-verify-button')
      await new Promise(r => setTimeout(r, 2500))
    }

    // ── Obtener el token generado por Google ──────────────────────────────────
    const token = await page.evaluate(() => {
      return document.getElementById('g-recaptcha-response').value
    })
    console.log(`[Task] Token obtenido: ${token ? token.substring(0, 40) + '...' : 'VACÍO'}`)

    // ── Step 5: Enviar el formulario ──────────────────────────────────────────
    console.log('[Task] Step 5: Enviando formulario...')
    await page.click('button[type="submit"]')
    await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15000 })

    const pageContent = await page.content()
    console.log('[Task] ✓ Formulario enviado')

    return {
      solved: token.length > 0,
      token,
      pageContent,
    }

  } finally {
    await browser.close()
  }
}

module.exports = { loginWithRecaptcha }
