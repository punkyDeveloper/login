class LoginPage {
  // Selectors
  get emailInput()        { return cy.get('input[type="email"]') }
  get passwordInput()     { return cy.get('input[type="password"]') }
  get submitButton()      { return cy.get('button[type="submit"]') }
  get rememberCheckbox()  { return cy.contains('Recordar este dispositivo') }
  get forgotPasswordBtn() { return cy.contains('¿Olvidaste tu contraseña?') }
  get passwordToggleBtn() { return cy.get('input[type="password"]').siblings('div').find('button') }
  get securityBadge()     { return cy.contains('Conexión cifrada TLS') }
  get supportLink()       { return cy.contains('a', 'Soporte') }
  get privacyLink()       { return cy.contains('a', 'Privacidad') }
  get termsLink()         { return cy.contains('a', 'Términos') }

  visit() {
    cy.visit('/')
  }

  fillEmail(email) {
    this.emailInput.clear().type(email)
  }

  fillPassword(password) {
    this.passwordInput.clear().type(password)
  }

  submit() {
    this.submitButton.click()
  }

  login(email, password) {
    this.fillEmail(email)
    this.fillPassword(password)
    this.submit()
  }
}

export default new LoginPage()
