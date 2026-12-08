# Alpha Kappa Psi USC Website

A modern, responsive website for Alpha Kappa Psi, USC's professional business fraternity. Built with Next.js 16, TypeScript, and Tailwind CSS 4.

## Tech Stack

- **Framework**: Next.js 16+ (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS 4
- **Fonts**: Playfair Display (headings) + Outfit (body) via `next/font`
- **Images**: local files in `public/images/`; member photos are served from pre-optimized WebP (see below)

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd alphazeta
```

2. Install dependencies:
```bash
npm install
```

3. Run the development server:
```bash
npm run dev
```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

### Build for Production

```bash
npm run build
npm start
```

## Project Structure

```
alphazeta/
├── app/                    # Next.js App Router pages
│   ├── layout.tsx          # Root layout with nav/footer
│   ├── page.tsx            # Home page
│   ├── about/
│   ├── recruitment/
│   ├── careers/
│   └── members/
├── components/
│   ├── navigation/         # Navbar, Footer
│   ├── home/               # Home page sections
│   ├── recruitment/        # Recruitment page sections
│   ├── members/            # Members page sections
│   └── ui/                 # Reusable UI components
├── content/                # All editable site content (JSON, one file per member)
│   ├── members/            # One file per member; exec board = isExec + execOrder
│   ├── mentors/            # One file per AZ group mentor
│   ├── az-groups/          # One file per AZ group (careers page)
│   ├── recruitment.json    # Semester, form link, deadline, events, FAQ, …
│   ├── settings.json       # Hero/about text, stats, footer, contact info
│   └── home.json, careers.json, companies.json, gallery.json
├── lib/content.ts          # Loads and validates content/ at build time
├── types/                  # TypeScript interfaces
└── public/images/          # Static images (add your own)
```

## Pages

- **Home** (`/`): Hero, About, Company Carousel, Values, Executive Board, Photo Grid, CTA
- **About** (`/about`): Extended about content with values and team
- **Recruitment** (`/recruitment`): Rush timeline, testimonials, FAQ, application CTA
- **Careers** (`/careers`): AZ Groups, career resources, company placements
- **Members** (`/members`): Executive board, active members, alumni spotlight

## Customization

### Editing content

Everything the site says lives in `content/`; components never hardcode copy.
`lib/content.ts` reads it at build time and fails the build with the file name
if a required field is missing.

- **Add a member:** create `content/members/<first-last>.json` (copy an existing
  one). `order` sets position in the list; exec members also need `isExec: true`
  and `execOrder`.
- **Rush:** edit `content/recruitment.json`. Leaving `applicationFormUrl` or
  `applicationDeadline` empty hides the apply buttons and the countdown.
- **Icons** used by cards are named keys from `lib/icons.tsx`.

### Colors

Customize colors in `app/globals.css` under `@theme`:
```css
@theme {
  --color-primary: #0a0a0a;
  --color-accent: #3b82f6;
  /* ... */
}
```

## Adding or Updating Member Photos

1. Drop the source photo in `assets/member-photos/<name>.png` (any size)
2. Reference it in `content/members/<slug>.json` or `content/mentors/<slug>.json` as `/images/members/<name>.png`
3. Run `./scripts/optimize-member-images.sh` (needs `brew install imagemagick webp`)

The site only renders the generated `public/images/members/optimized/webp/<name>.webp`
(the JSON path is just used for its `<name>`), so a photo won't appear until step 3 has run.
Originals stay out of `public/` so they aren't deployed.

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm start` - Start production server
- `npm run lint` - Run ESLint

## License

Private - Alpha Kappa Psi USC
