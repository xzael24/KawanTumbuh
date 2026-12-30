import { AppController } from './app.controller.js';

describe('AppController', () => {
  it('mengenalkan nama API', () => {
    expect(new AppController().getRoot().name).toBe('KAWANTUMBUH API');
  });
});
