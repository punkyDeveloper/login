import LoginPage from '../pages/LoginPage'

// Login with credentials from fixture file
Cypress.Commands.add('loginWithCredentials', (userType = 'valid') => {
  cy.fixture('credentials').then((creds) => {
    const user = creds.users[userType]
    LoginPage.visit()
    LoginPage.login(user.email, user.password)
  })
})

// Login with explicit email/password
Cypress.Commands.add('loginWith', (email, password) => {
  LoginPage.visit()
  LoginPage.login(email, password)
})
