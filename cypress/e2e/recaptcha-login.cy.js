/**
 * recaptcha-login.cy.js
 * ----------------------
 * Suite E2E para formulario de LOGIN protegido con reCAPTCHA v2 Enterprise.
 *
 * URL: https://recaptcha-demo.appspot.com/recaptcha-v2-checkbox.php
 * Sitekey: 6LfW6wATAAAAAHLqO2pb8bDBahxlMxNdo9g947u9
 *
 * Por qué usamos cy.task() y no Cypress directamente:
 *   El div .g-recaptcha genera un <iframe> cross-origin con atributo sandbox.
 *   Cypress no puede acceder al DOM de iframes sandboxed de google.com.
 *   cy.task() ejecuta código Node.js/Puppeteer que sí tiene acceso nativo
 *   a los frames cross-origin del navegador.
 *
 * Arquitectura:
 *   Cypress (test runner) → cy.task() → Puppeteer (maneja reCAPTCHA)
 *                                     → OpenAI Whisper API (transcribe audio)
 *                       ← resultado (token + pageContent)
 *   Cypress verifica el resultado con assertions.
 */

describe('Login con reCAPTCHA v2 Enterprise', () => {
  // Datos extraídos del HTML: data-sitekey del div .g-recaptcha
  const SITE_KEY  = '6LfW6wATAAAAAHLqO2pb8bDBahxlMxNdo9g947u9'
  const FORM_URL  = 'https://recaptcha-demo.appspot.com/recaptcha-v2-checkbox.php'

  let creds

  before(() => {
    cy.fixture('credentials').then((data) => {
      creds = data
    })
  })

  // ── Grupo 1: verificar que el formulario con reCAPTCHA carga correctamente ──

  context('UI — Verificar formulario con reCAPTCHA', () => {
    beforeEach(() => cy.visit(FORM_URL))

    it('el div .g-recaptcha existe con el sitekey correcto', () => {
      // Verificamos que el HTML usa el sitekey de la prueba
      cy.get('.g-recaptcha')
        .should('exist')
        .and('have.attr', 'data-sitekey', SITE_KEY)
    })

    it('el iframe del reCAPTCHA está presente y visible', () => {
      cy.get('iframe[title="reCAPTCHA"]')
        .should('be.visible')
        .and('have.attr', 'sandbox')
    })

    it('el campo textarea g-recaptcha-response existe vacío', () => {
      cy.get('textarea#g-recaptcha-response')
        .should('exist')
        .and('have.value', '')
    })

    it('los campos del formulario están presentes', () => {
      cy.get('input[name="ex-a"]').should('be.visible')
      cy.get('input[name="ex-b"]').should('be.visible')
      cy.get('button[type="submit"]').should('be.visible').and('contain.text', 'Submit')
    })

    it('enviar sin resolver reCAPTCHA devuelve error del servidor', () => {
      // Llenamos el form pero NO tocamos el reCAPTCHA
      cy.get('input[name="ex-a"]').type(creds.users.valid.email)
      cy.get('input[name="ex-b"]').type(creds.users.valid.password)
      cy.get('button[type="submit"]').click()

      // El servidor de la demo devuelve "missing-input-response" cuando no hay token
      cy.get('body').should('contain.text', 'missing-input-response')
    })
  })

  // ── Grupo 2: flujo completo login + reCAPTCHA via Puppeteer + Whisper ────────

  context('Login — Flujo completo con reCAPTCHA resuelto por Whisper', () => {
    it('completa el login paso a paso: email → password → reCAPTCHA → submit', () => {
      /**
       * cy.task() invoca recaptchaTask.js (Node.js + Puppeteer) que ejecuta:
       *
       * Step 1: Navegar al formulario
       * Step 2: Ingresar email en input[name="ex-a"]
       * Step 3: Ingresar contraseña en input[name="ex-b"]
       * Step 4: Clic en el checkbox dentro del iframe del .g-recaptcha
       *    Step 4a: Si hay desafío → buscar iframe bframe
       *    Step 4b: Clic en botón audio (#recaptcha-audio-button)
       *    Step 4c: Obtener URL del .mp3 (.rc-audiochallenge-tdownload-link)
       *    Step 4d: Transcribir con OpenAI Whisper API
       *    Step 4e: Ingresar respuesta en #audio-response → clic Verify
       * Step 5: Enviar formulario con button[type="submit"]
       */
      cy.task(
        'loginWithRecaptcha',
        {
          url:      FORM_URL,
          siteKey:  SITE_KEY,
          email:    creds.users.valid.email,
          password: creds.users.valid.password,
          apiKey:   creds.openai.apiKey,
        },
        { timeout: 120000 } // Whisper + reCAPTCHA pueden tardar hasta 2 min
      ).then((result) => {
        // ── Verificación 1: el token fue generado ────────────────────────────
        expect(result.solved, 'El reCAPTCHA debe estar resuelto').to.be.true
        expect(result.token, 'El token g-recaptcha-response no debe estar vacío').to.not.be.empty

        // ── Verificación 2: el servidor aceptó el formulario ─────────────────
        const content = result.pageContent.toLowerCase()
        expect(
          content.includes('score') || content.includes('success'),
          'La respuesta del servidor debe indicar éxito'
        ).to.be.true

        cy.log(`✓ Login completado — Token: ${result.token.substring(0, 30)}...`)
      })
    })
  })
})
