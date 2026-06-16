# Contributing to uptime-telegram

We welcome contributions! Here's how to get started.

## Setup

```bash
git clone https://github.com/yourusername/uptime-telegram.git
cd uptime-telegram
npm install
cp .env.example .env
# Fill in your Telegram credentials for manual testing
```

## Development

```bash
npm run build:watch  # Watch mode TypeScript compilation
npm test             # Run all tests
npm run test:unit    # Unit tests only
npm run lint         # ESLint
npm run typecheck    # TypeScript type check
```

## Pull Request Guidelines

1. **Tests**: Add tests for new features or bug fixes
2. **TypeScript**: All code must be fully typed
3. **Docs**: Update README or docs/ for new features
4. **CHANGELOG**: Add an entry under [Unreleased]
5. **Commits**: Use conventional commit format: `feat:`, `fix:`, `docs:`, `test:`

## Reporting Issues

Include:
- Node.js version (`node --version`)
- uptime-telegram version
- Minimal reproduction code
- Expected vs actual behavior

## License

By contributing, you agree your code will be licensed under MIT.
