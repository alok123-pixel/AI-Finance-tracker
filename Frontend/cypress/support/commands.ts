/// <reference types="cypress" />

declare global {
  namespace Cypress {
    interface Chainable {
      loginByApi(email: string, password: string): Chainable<void>;
      adminLoginByApi(email: string, password: string): Chainable<void>;
      clearAuthStorage(): Chainable<void>;
    }
  }
}

const apiUrl = (): string => 'http://localhost:5000';

Cypress.Commands.add('clearAuthStorage', () => {
  cy.window().then((win) => {
    win.localStorage.removeItem('fintrack_access_token');
    win.localStorage.removeItem('fintrack_refresh_token');
    win.localStorage.removeItem('fintrack_user');
    win.localStorage.removeItem('fintrack_admin_access_token');
    win.localStorage.removeItem('fintrack_admin_refresh_token');
    win.localStorage.removeItem('fintrack_admin_user');
  });
});

Cypress.Commands.add('loginByApi', (email: string, password: string) => {
  cy.request({
    method: 'POST',
    url: `${apiUrl()}/api/auth/login`,
    body: { email, password },
  }).then((res) => {
    expect(res.status).to.eq(200);
    const { accessToken, refreshToken, user } = res.body.data;
    cy.visit('/', {
      onBeforeLoad(win) {
        win.localStorage.setItem('fintrack_access_token', accessToken);
        win.localStorage.setItem('fintrack_refresh_token', refreshToken);
        win.localStorage.setItem('fintrack_user', JSON.stringify(user));
      },
    });
  });
});

Cypress.Commands.add('adminLoginByApi', (email: string, password: string) => {
  cy.request({
    method: 'POST',
    url: `${apiUrl()}/api/auth/admin/login`,
    body: { email, password },
  }).then((res) => {
    expect(res.status).to.eq(200);
    const { accessToken, refreshToken, user } = res.body.data;
    cy.visit('/admin/login', {
      onBeforeLoad(win) {
        win.localStorage.setItem('fintrack_admin_access_token', accessToken);
        win.localStorage.setItem('fintrack_admin_refresh_token', refreshToken);
        win.localStorage.setItem('fintrack_admin_user', JSON.stringify(user));
      },
    });
  });
});

export {};
