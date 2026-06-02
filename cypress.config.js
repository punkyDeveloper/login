const { defineConfig } = require('cypress')
const { transcribeReCaptchaAudio } = require('./cypress/support/tasks/whisperTask')
const { loginWithRecaptcha }       = require('./cypress/support/tasks/recaptchaTask')

module.exports = defineConfig({
  e2e: {
    baseUrl: 'https://front-erp-ruby.vercel.app',
    specPattern: 'cypress/e2e/**/*.cy.{js,jsx}',
    supportFile: 'cypress/support/e2e.js',
    fixturesFolder: 'cypress/fixtures',
    chromeWebSecurity: false,
    viewportWidth: 1280,
    viewportHeight: 720,
    defaultCommandTimeout: 8000,
    pageLoadTimeout: 30000,
    video: false,
    screenshotOnRunFailure: true,
    screenshotsFolder: 'cypress/screenshots',

    setupNodeEvents(on, config) {
      on('task', {
        /**
         * Flujo completo: Puppeteer navega al form, llena email/password,
         * resuelve el reCAPTCHA usando Whisper (audio challenge),
         * envía el form y devuelve { token, pageContent, solved }.
         */
        loginWithRecaptcha,

        /**
         * Solo transcripción: recibe { audioUrl, apiKey }
         * y devuelve el texto transcrito por Whisper.
         */
        transcribeReCaptchaAudio,
      })
    },
  },
})
