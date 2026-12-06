# Pedwork

Pedwork is a modern, stylish personal profile web app built with Next.js and React. It's designed to be your digital identity card—showcasing who you are, your projects, achievements, and unique personality in a confident, visually engaging way.

## Features

- **Profile Card UI**: Inspired by a lanyard name badge, with avatar, name, and contact links.
- **Contact Links**: Supports GitHub, TikTok, LinkedIn, Twitter, Facebook, Email, and more.
- **Dark/Light Mode**: Toggle between dark and light themes, with smooth transitions.
- **Animated Lanyard**: Interactive swing animation on the profile card.
- **Customizable Background**: Colorful geometric SVG pattern for a playful, modern look.
- **Responsive Design**: Looks great on both desktop and mobile.
- **Easy Customization**: Update your avatar, name, and links in the code.

## Demo

![Pedwork Screenshot](public/images/og-thumbnail.png)

## Getting Started

### Prerequisites

- Node.js 20.18.1 or newer (22+ recommended)
- npm

### Installation

```bash
git clone https://github.com/yourusername/pedwork.git
cd pedwork
npm install
```

### Development

```bash
npm run dev
```
Open [http://localhost:3002](http://localhost:3002) in your browser.

### Build for Production

```bash
npm run build
npm start
```

## Search API for LYLA

Set `PEDWORK_SEARCH_API_KEY` in the deployment's server environment and redeploy.
Generate a key with `openssl rand -hex 32`. For local development, set the
variable in `.env.local` before starting Next.js. Keep the key in LYLA's native
backend when making requests.

`GET /api/search?q=<query>` accepts a single query of 1–500 characters. Send the
key as a Bearer token over HTTPS.

```bash
curl --get 'https://YOUR-PEDWORK-DOMAIN/api/search' \
  --header "Authorization: Bearer ${PEDWORK_SEARCH_API_KEY}" \
  --data-urlencode 'q=ประวัติกรุงเทพมหานคร'
```

The response contains `provider` (`brave`, `bing`, or `wikipedia`) and up to
five `results`. Each result has `title`, `link`, and `snippet` fields.
An empty search returns `200` with an empty `results` array.

The API reads public Brave and Bing result pages and falls back to Thai and
English Wikipedia. No upstream API key is needed. Web results depend on whether
the providers serve their result pages to your deployment and on their current
HTML structure. An invalid query returns `400`, a missing or invalid token
returns `401`, an unavailable search returns `502`, and a missing server key
returns `503`. All error responses contain an `error` code.

Filter Vercel Runtime Logs for `pedwork.search` to see status, duration, and
provider or error code. The response header `X-Pedwork-Request-Id` identifies
the same entry. Application logs omit the query and API key.

## Customization

- **Profile Info**: Edit `src/app/page.tsx` to change your name, avatar, and contact links.
- **Avatar**: Replace `public/images/avatar.png` with your own image.
- **Background Pattern**: Edit or replace `public/images/background-pattern.svg` for a different look.
- **Meta Tags**: Update `src/app/layout.tsx` for SEO and social sharing.

## Tech Stack

- [Next.js](https://nextjs.org/)
- [React](https://react.dev/)
- [lucide-react](https://lucide.dev/) (icon set)
- CSS Modules

## License

MIT
