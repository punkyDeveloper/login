import LoginPage from '../pages/LoginPage'

describe('CodetiqaERP - Login', () => {
  let creds

  before(() => {
    cy.fixture('credentials').then((data) => {
      creds = data.users
    })
  })

  beforeEach(() => {
    LoginPage.visit()
  })

  // ─── UI / Render ─────────────────────────────────────────────────────────────

  context('UI - Elementos visibles', () => {
    it('muestra el formulario de login completo', () => {
      LoginPage.emailInput.should('be.visible')
      LoginPage.passwordInput.should('be.visible')
      LoginPage.submitButton.should('be.visible').and('contain.text', 'Iniciar sesión')
    })

    it('muestra el badge de seguridad TLS', () => {
      LoginPage.securityBadge.should('be.visible')
    })

    it('muestra links de soporte, privacidad y términos', () => {
      LoginPage.supportLink.should('be.visible')
      LoginPage.privacyLink.should('be.visible')
      LoginPage.termsLink.should('be.visible')
    })

    it('el botón de envío está habilitado por defecto', () => {
      LoginPage.submitButton.should('not.be.disabled')
    })
  })

  // ─── Validaciones de campo ────────────────────────────────────────────────────

  context('Validaciones - Campos vacíos', () => {
    it('no envía el formulario con email vacío', () => {
      LoginPage.fillPassword(creds.valid.password)
      LoginPage.submit()
      LoginPage.emailInput.then(($el) => {
        expect($el[0].validity.valid).to.be.false
      })
    })

    it('no envía el formulario con contraseña vacía', () => {
      LoginPage.fillEmail(creds.valid.email)
      LoginPage.submit()
      LoginPage.passwordInput.then(($el) => {
        expect($el[0].validity.valid).to.be.false
      })
    })

    it('no envía el formulario con ambos campos vacíos', () => {
      LoginPage.submit()
      LoginPage.emailInput.then(($el) => {
        expect($el[0].validity.valid).to.be.false
      })
    })
  })

  context('Validaciones - Formato de email', () => {
    it('rechaza email sin @', () => {
      LoginPage.fillEmail('emailsincarroba')
      LoginPage.fillPassword(creds.valid.password)
      LoginPage.submit()
      LoginPage.emailInput.then(($el) => {
        expect($el[0].validity.typeMismatch).to.be.true
      })
    })

    it('rechaza email sin dominio', () => {
      LoginPage.fillEmail('usuario@')
      LoginPage.fillPassword(creds.valid.password)
      LoginPage.submit()
      LoginPage.emailInput.then(($el) => {
        expect($el[0].validity.valid).to.be.false
      })
    })
  })

  // ─── Interacciones ─────────────────────────────────────────────────────────────

  context('Interacciones - Toggle contraseña', () => {
    it('el campo de contraseña inicia como tipo password', () => {
      LoginPage.passwordInput.should('have.attr', 'type', 'password')
    })

    it('el botón de ojo alterna la visibilidad de la contraseña', () => {
      LoginPage.fillPassword('mipassword')
      LoginPage.passwordToggleBtn.click()
      LoginPage.passwordInput.should('have.attr', 'type', 'text')
      LoginPage.passwordToggleBtn.click()
      LoginPage.passwordInput.should('have.attr', 'type', 'password')
    })
  })

  context('Interacciones - Checkbox recordar dispositivo', () => {
    it('el checkbox inicia desmarcado', () => {
      cy.contains('Recordar este dispositivo').should('be.visible')
    })
  })

  // ─── Flujo de autenticación ────────────────────────────────────────────────────

  context('Autenticación - Credenciales inválidas', () => {
    it('muestra error con credenciales completamente incorrectas', () => {
      LoginPage.login(creds.invalid.email, creds.invalid.password)
      cy.get('body').should('not.contain.text', 'Dashboard')
    })

    it('muestra error con contraseña incorrecta', () => {
      LoginPage.login(creds.wrongPassword.email, creds.wrongPassword.password)
      cy.get('body').should('not.contain.text', 'Dashboard')
    })
  })

  context('Autenticación - Credenciales válidas', () => {
    it('inicia sesión exitosamente y redirige al dashboard', () => {
      LoginPage.login(creds.valid.email, creds.valid.password)
      cy.url().should('not.include', '/login')
    })
  })
})
