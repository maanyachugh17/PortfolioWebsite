import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the name', () => {
  render(<App />);
  expect(screen.getByRole('heading', { level: 1, name: /Maanya/i })).toBeInTheDocument();
});
