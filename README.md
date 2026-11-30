
# Equipo

**A church media team management platform.**

Equipo helps church media teams coordinate services, schedules, tasks, team members and shared resources.

## Technology

- React 18
- Vite
- Supabase
- Lucide React
- Progressive Web App foundation

## Main features

- Secure member sign-in
- Account approval checks
- Personal task list
- Task completion tracking
- Schedule workspace
- Team workspace
- Shared resource library
- Responsive mobile-first interface
- Initial offline app-shell support

## Design

Equipo uses a premium visual identity built around midnight graphite, indigo, sapphire, muted plum and champagne gold.

## Requirements

- Node.js 20 or later
- npm
- Supabase project

## Local installation

Clone the repository:

```bash
git clone https://github.com/benamijranvyowalz-png/Equipo-.git
cd Equipo-
```

Install dependencies:

```bash
npm install
```

Create a `.env` file using `.env.example` as a reference.

Configure:

```env
VITE_SUPABASE_URL=YOUR_SUPABASE_URL
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Start the development server:

```bash
npm run dev
```

Create a production build:

```bash
npm run build
```

## Deployment

The application can be deployed using Vercel or another static hosting provider.

Configure the two Supabase environment variables in the hosting provider's project settings.

## Security

Supabase Row Level Security (RLS) must remain enabled.

Never expose service-role keys or other private credentials in frontend code.

## Development status

This is an actively developed project. Some sections are currently interface placeholders and require further implementation and testing.

## License

Private project. All rights reserved.
