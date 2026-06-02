describe('Nuaio - Inyección de sesión', () => {
  it('entra al app sin login inyectando sesión en localStorage', () => {
    cy.fixture('nuaio-session').then((session) => {
      cy.visit('https://testing.nuaio.com/', {
        failOnStatusCode: false,
        onBeforeLoad(win) {
          // Sesión del usuario: tokens JWT, info del área y datos del perfil
          win.localStorage.setItem('nuaio/auth', JSON.stringify(session))
          // Idioma seleccionado por el usuario en el modal de configuración
          win.localStorage.setItem('nuaio/lang', 'es')
          // Indica que el usuario ya pasó el modal de selección de idioma
          win.localStorage.setItem('nuaio/lang-selected', 'true')
          // Idioma usado por la librería i18next para las traducciones del app
          win.localStorage.setItem('i18nextLng', 'es')
          // Evita que aparezca el toast de bienvenida del área al entrar
          win.localStorage.setItem('areaToastShown', 'true')
          // Flag que activa el módulo SendCCM en el app
          win.localStorage.setItem('SendCCM', 'Active')
          // Token de validación de reCAPTCHA generado en la sesión real
          win.localStorage.setItem('_grecaptcha', '09AKhCRwhHDVpg_lqIXO9Tehsb-xxGu5crrMcVBCtpjNgci20dxC8TlJq9yDfF6au5NmlZ5GEgit2VNTMMKsL3nYYJB3bJzbbSxPhNTl9H1AsDrI-tNry6Lr_nXWLdg1_n')
        },
      })

      cy.url().should('not.include', '/login')
    })
  })
})
